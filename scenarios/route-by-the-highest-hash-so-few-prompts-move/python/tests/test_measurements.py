"""Seeded checks and the measurement of what shipped.

10,000 seeded prompt names (lesson_support.py), routed to four replicas and
then to five; a seeded stream of 30,000 requests for 2,000 prompts, of which
a few are asked for far more often than the rest; a ring of hashes with
several points for each replica, a rival of the highest hash; and the
built-in hash of a text as other Python processes see it. Every number below
was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, builtin_places, by_highest_another_way, by_remainder_another_way, by_ring, names, ring, seen_before, stream
from highest_hash.solution import ADDED, PROMPTS, REPLICAS, by_highest, by_remainder, moved, number_of


def nodes(count):
    return [f"node{number}" for number in range(1, count + 1)]


def loads(prompts, replicas, choose):
    load = {}
    for prompt in prompts:
        replica = choose(prompt, replicas)
        load[replica] = load.get(replica, 0) + 1
    return sorted(load.values())


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prompts = names()

    def test_the_prompts_are_10000_names_and_the_requests_30000(self):
        requests = stream()
        self.assertEqual([RUN, len(self.prompts), len(set(self.prompts)), len(requests), len(set(requests))], [{"seed": 9201, "prompts": 10000, "requests": 30000, "warm": 20000, "distinct": 2000}, 10000, 10000, 30000, 1968],
                         "the 30,000 requests ask for 1,968 of 2,000 prompts")
        self.assertTrue(names() == self.prompts and stream() == requests, "the same seed gives the same names and requests")

    def test_both_ways_to_route_are_the_ones_made_another_way(self):
        for prompt in self.prompts[::25]:
            for replicas in (nodes(4), nodes(5), nodes(9)):
                self.assertEqual(by_remainder(prompt, replicas), by_remainder_another_way(prompt, replicas))
                self.assertEqual(by_highest(prompt, replicas), by_highest_another_way(prompt, replicas))

    def test_by_remainder_four_prompts_in_five_move_when_a_fifth_replica_is_added(self):
        self.assertEqual([len(moved(self.prompts, nodes(before), nodes(after), by_remainder)) for before, after in ((4, 5), (8, 9), (16, 17), (4, 3))], [7979, 8894, 9451, 7471],
                         "of 10,000 prompts 7,979 move from four replicas to five, and the more replicas there are, the more move")

    def test_by_highest_one_prompt_in_five_moves_and_only_to_the_new_replica(self):
        rows = []
        for before, after in ((4, 5), (8, 9), (16, 17)):
            gone = moved(self.prompts, nodes(before), nodes(after), by_highest)
            rows.append([len(gone), sum(1 for prompt in gone if by_highest(prompt, nodes(after)) == f"node{after}")])
        self.assertEqual(rows, [[1967, 1967], [1058, 1058], [592, 592]], "1,967 of 10,000 from four to five, 1,058 from eight to nine, and 592 from sixteen to seventeen, every one of them to the replica that was added")
        left = moved(self.prompts, nodes(4), nodes(3), by_highest)
        self.assertEqual([len(left), sum(1 for prompt in left if by_highest(prompt, nodes(4)) == "node4")], [2515, 2515], "without the fourth replica only its own 2,515 prompts move")

    def test_the_prompts_fall_evenly_and_a_new_name_for_a_replica_moves_four_in_ten(self):
        renamed = ["node1", "node2", "node7", "node4"]
        gone = moved(self.prompts, nodes(4), renamed, by_highest)
        own = sum(1 for prompt in gone if by_highest(prompt, nodes(4)) == "node3")
        self.assertEqual([loads(self.prompts, nodes(4), by_highest), loads(self.prompts, nodes(4), by_remainder), len(gone), own, len(gone) - own], [[2435, 2501, 2515, 2549], [2449, 2490, 2530, 2531], 3919, 2435, 1484],
                         "each of four replicas gets 2,435 to 2,549 of 10,000 prompts; a replica that comes back under another name moves 3,919: its own 2,435, and 1,484 that the new name takes from the others")

    def test_after_the_change_the_replicas_have_seen_fewer_prompts_by_remainder(self):
        requests = stream()
        warm = RUN["warm"]
        rows = []
        for choose in (by_remainder, by_highest):
            hits = seen_before(requests, lambda number: nodes(4) if number < warm else nodes(5), choose)
            rows.append([sum(hits[warm - 5000:warm]), sum(hits[warm:warm + 2000]), sum(hits[warm:warm + 5000])])
        steady = seen_before(requests, lambda number: nodes(4), by_highest)
        self.assertEqual([rows, [sum(steady[warm:warm + 2000]), sum(steady[warm:warm + 5000])]], [[[4932, 1370, 3982], [4932, 1840, 4741]], [1984, 4974]],
                         "of the first 2,000 requests after the fifth replica is added, 1,370 reach a replica that has seen their prompt by remainder, and 1,840 by highest hash; with no change it is 1,984")

    def test_a_ring_of_hashes_needs_many_points_to_be_even(self):
        rows = []
        for points in (1, 10, 100):
            before, after = ring(nodes(4), points), ring(nodes(5), points)
            rows.append([sum(1 for prompt in self.prompts if by_ring(prompt, before) != by_ring(prompt, after)), loads(self.prompts, before, by_ring)])
        self.assertEqual(rows, [[515, [553, 1046, 4004, 4397]], [1343, [2180, 2272, 2637, 2911]], [1826, [2282, 2327, 2657, 2734]]],
                         "with one point for each replica one replica gets 553 prompts and another 4,397; with 100 points it is 2,282 to 2,734")

    def test_the_built_in_hash_of_a_text_is_another_number_in_another_process(self):
        places = builtin_places("support-bot", 4, range(1, 9))
        self.assertEqual([len(places), len(set(places)) > 1, number_of("support-bot") % 4], [8, True, 3], "eight Python processes with eight seeds do not agree on the place of one prompt, and SHA-256 gives 3 in every one")
        self.assertEqual([len(moved(PROMPTS, REPLICAS, REPLICAS + [ADDED], by_remainder)), len(moved(PROMPTS, REPLICAS, REPLICAS + [ADDED], by_highest))], [9, 2], "and the twelve prompts of the lesson: 9 and 2")


if __name__ == "__main__":
    unittest.main()
