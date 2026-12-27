"""The measurement of the rule, on a seeded index.

A seeded index (lesson_support.py): 1,500 vectors of 8 numbers in 8 wide
clumps, sorted into 40 cells around centers that were found from the
vectors, and 200 queries from the same clumps. A search asks for the 10
nearest vectors. Exact search measures all 1,500; the approximate search
of the lesson measures the cells of the nearest centers, as many cells as
there are probes. The index is made up: its clumps, its sizes, its
queries. So the numbers below show how recall and the work of a search
trade against each other here, and not what any real index will do. Every
number was produced by running the lesson's own functions."""
import functools
import math
import random
import statistics
import unittest

from lesson_support import RUN, cells_another_way, clump_middles, draw, exact_another_way, train_centers, world
from approximate_index import practice_answer
from approximate_index.solution import approximate, cells_of, exact, probes_for, recall

K = RUN["k"]


@functools.lru_cache(maxsize=None)
def index():
    """The chunks, the centers, the queries, the cells, and for every query its 20 true neighbors, nearest first:
    the first k of them are its k nearest."""
    chunks, centers, queries, middles = world()
    return chunks, centers, queries, cells_of(chunks, centers), {name: exact(query, chunks, 20) for name, query in queries}


def found(queries, centers, cells, truth, probes, k=K):
    """For every query: how many of its k true neighbors a search finds, how many chunks it measures, and
    whether its nearest neighbor comes first."""
    out = []
    for name, query in queries:
        got, count = approximate(query, centers, cells, probes, k)
        out.append((len(set(got) & set(truth[name][:k])), count, got[:1] == truth[name][:1]))
    return out


def share(hits, k=K):
    return round(sum(hit for hit, count, first in hits) / (k * len(hits)), 4)


@functools.lru_cache(maxsize=None)
def curve():
    """For 1 to 16 probes: the recall, and the mean number of chunks that a search measures."""
    chunks, centers, queries, cells, truth = index()
    out = {}
    for probes in range(1, 17):
        hits = found(queries, centers, cells, truth, probes)
        out[probes] = (share(hits), statistics.mean(count for hit, count, first in hits))
    return out


class Measurements(unittest.TestCase):
    def test_the_index_is_1500_seeded_vectors_in_40_cells_with_200_queries(self):
        chunks, centers, queries, cells, truth = index()
        sizes = [len(cell) for cell in cells]
        self.assertEqual([RUN["seed"], len(chunks), len(chunks[0][1]), len(centers), min(sizes), max(sizes), sum(sizes), len(queries), cells == cells_another_way(chunks, centers)], [12001, 1500, 8, 40, 14, 99, 1500, 200, True],
                         "the cells hold 14 to 99 vectors")
        self.assertTrue(all(truth[name][:K] == exact_another_way(query, chunks, K) for name, query in queries[:60]), "exact search finds what a search made another way finds")
        self.assertTrue(world() is world() and world(12002)[0][0] != chunks[0], "the same seed gives the same index")

    def test_as_shipped_one_probe_finds_under_half_of_the_ten_nearest(self):
        chunks, centers, queries, cells, truth = index()
        hits = found(queries, centers, cells, truth, 1)
        self.assertEqual([share(hits), sum(1 for hit, count, first in hits if hit == K), sum(1 for hit, count, first in hits if first), round(statistics.mean(count for hit, count, first in hits), 1), round(100 * statistics.mean(count for hit, count, first in hits) / 1500, 1)],
                         [0.4675, 2, 123, 43.6, 2.9], "a recall of 0.4675: all ten are found for 2 of 200 queries, and the nearest one for 123, with 2.9 percent of the vectors measured")
        self.assertEqual(recall(queries, chunks, centers, cells, 1, K), (0.4675, 43.615), "recall of the lesson gives the same numbers")

    def test_recall_rises_with_the_probes_and_so_does_the_work(self):
        shares = curve()
        self.assertEqual([[shares[probes][0] for probes in (1, 2, 3, 4, 6, 8, 12, 16)], [round(100 * shares[probes][1] / 1500, 1) for probes in (1, 2, 3, 4, 6, 8, 12, 16)]],
                         [[0.4675, 0.698, 0.8275, 0.893, 0.9555, 0.985, 0.998, 1.0], [2.9, 5.7, 8.3, 10.8, 15.4, 20.1, 29.5, 39.0]], "with 16 probes every neighbor is found, for 39 percent of the work of exact search")
        self.assertTrue(all(shares[probes + 1][0] >= shares[probes][0] and shares[probes + 1][1] > shares[probes][1] for probes in range(1, 16)))

    def test_the_rule_chooses_6_probes_for_a_recall_of_95_in_100(self):
        chunks, centers, queries, cells, truth = index()
        shares = curve()
        chosen = [min(probes for probes in shares if shares[probes][0] >= target) for target in (0.9, 0.95, 0.99)]
        self.assertEqual([chosen, round(1500 / shares[6][1], 1), probes_for(queries[:50], chunks, centers, cells, 0.95, K)], [[5, 6, 9], 6.5, 6], "6 probes reach 0.9555 and measure 231 vectors, 6.5 times fewer than exact search; the first 50 queries alone choose 6 as well")

    def test_one_probe_loses_most_near_a_border(self):
        chunks, centers, queries, cells, truth = index()
        hits = found(queries, centers, cells, truth, 1)
        by_border = []
        for (name, query), (hit, count, first) in zip(queries, hits):
            two = sorted(math.dist(query, center) for center in centers)[:2]
            by_border.append((two[0] / two[1], hit / K))
        by_border.sort()
        self.assertEqual([round(statistics.mean(part for ratio, part in by_border[start:start + 50]), 3) for start in (0, 50, 100, 150)], [0.654, 0.46, 0.41, 0.346],
                         "the quarter of the queries that lie deepest in their cell get 0.654, and the quarter nearest to a border 0.346")

    def test_fifty_queries_give_the_recall_to_about_a_hundredth(self):
        chunks, centers, queries, cells, truth = index()
        self.assertEqual([[share(found(queries[start:start + 50], centers, cells, truth, probes)) for start in (0, 50, 100, 150)] for probes in (1, 6)], [[0.438, 0.518, 0.488, 0.426], [0.96, 0.96, 0.944, 0.958]],
                         "four samples of 50 queries put the recall with 6 probes between 0.944 and 0.960, where all 200 give 0.9555")

    def test_the_more_neighbors_are_asked_for_the_more_are_lost(self):
        chunks, centers, queries, cells, truth = index()
        self.assertEqual([[share(found(queries, centers, cells, truth, probes, k), k) for probes in (1, 6)] for k in (1, 3, 10, 20)], [[0.615, 1.0], [0.5767, 0.9933], [0.4675, 0.9555], [0.4263, 0.9377]],
                         "one probe finds the nearest vector for 61.5 percent of the queries, and 42.6 percent of the 20 nearest")
        self.assertEqual([min(len(cell) for cell in cells) >= K, practice_answer.recall(queries[:40], chunks, centers, cells, 1, K) == recall(queries[:40], chunks, centers, cells, 1, K)], [True, True], "no cell here holds fewer than 10 vectors, so the practice variation changes nothing in this index")

    def test_new_vectors_with_the_old_centers_cost_recall_and_work(self):
        chunks, centers, queries, cells, truth = index()
        rng = random.Random(RUN["seed"] + 1)
        fresh = clump_middles(rng, 4, RUN["width"])
        grown = chunks + [(f"n{number + 1}", vector) for number, vector in enumerate(draw(rng, fresh, 750, RUN["spread"]))]
        asked = queries[:100] + [(f"x{number + 1}", vector) for number, vector in enumerate(draw(rng, fresh, 100, RUN["spread"]))]
        grown_truth = {name: exact(query, grown, K) for name, query in asked}
        old_cells = cells_of(grown, centers)
        old = found(asked, centers, old_cells, grown_truth, 6)
        new_centers = train_centers(random.Random(RUN["seed"] + 2), [vector for name, vector in grown], RUN["cells"], RUN["rounds"])
        new = found(asked, new_centers, cells_of(grown, new_centers), grown_truth, 6)
        self.assertEqual([len(grown), max(len(cell) for cell in old_cells), share(old[:100]), share(old[100:]), share(old), round(statistics.mean(count for hit, count, first in old), 1), round(curve()[6][1], 1), share(new), round(statistics.mean(count for hit, count, first in new), 1)],
                         [2250, 141, 0.961, 0.911, 0.936, 406.4, 230.9, 0.982, 335.8],
                         "after 750 vectors of a new kind, 6 probes find 0.911 of the neighbors of queries about them and measure 406 vectors where they measured 231; with centers found again, 0.982 and 336")


if __name__ == "__main__":
    unittest.main()
