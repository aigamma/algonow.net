"""Property checks and measurements behind the lesson page.

Seeded random shared indexes compare both orders of the two steps with an
independent ranking and check what must always hold: filtering first returns
every chunk it can, what shipped is always the front of that list, and the
searches of all workspaces share the same k slots. The last group measures
what shipped on the lesson's own ten chunks. The random indexes are
reproducible, so every expectation here is stable."""
import random
import unittest

from lesson_support import WORKSPACES, id_list, random_index, select_best
from filtered_search import practice_answer
from filtered_search.solution import CHUNKS, K, filter_then_rank, in_workspace, rank_then_filter, top_k


class Properties(unittest.TestCase):
    def test_filtering_first_matches_an_independent_selection_on_seeded_random_indexes(self):
        rng = random.Random(17)
        for _ in range(300):
            chunks = random_index(rng)
            k = rng.randint(1, 6)
            for name in WORKSPACES:
                found = filter_then_rank(chunks, name, k)
                self.assertEqual(found, select_best(chunks, k, name))
                self.assertEqual(len(found), min(k, len(in_workspace(chunks, name))), "every chunk it can return")
                scores = [chunk["score"] for chunk in found]
                self.assertEqual(scores, sorted(scores, reverse=True))

    def test_what_shipped_is_always_the_front_of_filtering_first(self):
        rng = random.Random(29)
        for _ in range(300):
            chunks = random_index(rng)
            k = rng.randint(1, 6)
            for name in WORKSPACES:
                shipped = rank_then_filter(chunks, name, k)
                first = filter_then_rank(chunks, name, k)
                self.assertEqual(shipped, first[:len(shipped)], "never a wrong chunk, only too few")
                self.assertEqual(shipped, [chunk for chunk in select_best(chunks, k) if chunk["workspace"] == name])

    def test_the_searches_of_every_workspace_share_the_same_k_slots(self):
        rng = random.Random(41)
        for _ in range(300):
            chunks = random_index(rng)
            k = rng.randint(1, 6)
            filled = sum(len(rank_then_filter(chunks, name, k)) for name in WORKSPACES)
            self.assertEqual(filled, min(k, len(chunks)), "what shipped hands out k chunks in all, however many workspaces ask")

    def test_fetching_more_only_ever_adds_to_the_end_until_it_matches_filtering_first(self):
        rng = random.Random(53)
        for _ in range(200):
            chunks = random_index(rng)
            k = rng.randint(1, 4)
            for name in WORKSPACES:
                first = filter_then_rank(chunks, name, k)
                previous = []
                for factor in range(1, len(chunks) // k + 2):
                    found = practice_answer.overfetch_then_filter(chunks, name, k, factor)
                    self.assertEqual(found[:len(previous)], previous)
                    self.assertEqual(found, first[:len(found)])
                    previous = found
                self.assertEqual(previous, first, "once the whole index is fetched, nothing is missing")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two orders, on the lesson's own ten chunks."""

    def test_what_shipped_returns_three_of_the_eight_chunks_that_filtering_first_returns(self):
        first = sum(len(filter_then_rank(CHUNKS, name, K)) for name in WORKSPACES)
        shipped = sum(len(rank_then_filter(CHUNKS, name, K)) for name in WORKSPACES)
        self.assertEqual((first, shipped), (8, 3))
        self.assertEqual([len(rank_then_filter(CHUNKS, name, K)) for name in WORKSPACES], [1, 2, 0])
        self.assertEqual([len(filter_then_rank(CHUNKS, name, K)) for name in WORKSPACES], [3, 3, 2])

    def test_a_workspace_with_two_chunks_gets_nothing_from_what_shipped(self):
        self.assertEqual(len(in_workspace(CHUNKS, "initech")), 2)
        self.assertEqual(rank_then_filter(CHUNKS, "initech", K), [])
        ranks = [id_list(top_k(CHUNKS, 10)).index(name) + 1 for name in ("i2", "i1")]
        self.assertEqual(ranks, [4, 8], "its chunks rank fourth and eighth, just outside the best three")

    def test_even_the_largest_workspace_comes_back_short(self):
        for name in WORKSPACES:
            self.assertLess(len(rank_then_filter(CHUNKS, name, K)), len(filter_then_rank(CHUNKS, name, K)))

    def test_how_often_what_shipped_comes_back_short_on_seeded_random_indexes(self):
        rng = random.Random(53)
        searches = short = empty = indexes_hit = 0
        for _ in range(300):
            chunks = random_index(rng)
            hit = False
            for name in WORKSPACES:
                first = filter_then_rank(chunks, name, 3)
                if not first:
                    continue
                shipped = rank_then_filter(chunks, name, 3)
                searches += 1
                short += len(shipped) < len(first)
                empty += not shipped
                hit = hit or len(shipped) < len(first)
            indexes_hit += hit
        self.assertEqual((searches, short, empty, indexes_hit), (864, 781, 255, 299))

    def test_the_factor_that_overfetching_needs_depends_on_the_index(self):
        def smallest_factor(chunks, name, k):
            for factor in range(1, len(chunks) // k + 2):       # the last one fetches the whole index
                if practice_answer.overfetch_then_filter(chunks, name, k, factor) == filter_then_rank(chunks, name, k):
                    return factor
            self.fail(f"fetching the whole index did not match filtering first for {name}")

        self.assertEqual([smallest_factor(CHUNKS, name, K) for name in WORKSPACES], [3, 2, 3])
        crowd = [{"id": f"g{number:02d}", "workspace": "globex", "score": 0.9 - number / 1000} for number in range(59)]
        rare = crowd + [{"id": "i01", "workspace": "initech", "score": 0.1}]
        self.assertEqual(smallest_factor(rare, "initech", 3), 20, "one chunk ranked last of sixty needs the whole index fetched")


if __name__ == "__main__":
    unittest.main()
