"""The measurement of the rule, on seeded tickets.

2,000 seeded tickets, of which 711 are urgent, and two seeded detectors
(lesson_support.py). Both see the same signal through noise. Detector A
has more noise, and its scores are spread around one half. Detector B has
less noise, and every one of its scores is multiplied by 0.55. All of it is
made up. So the numbers below show what a count at one threshold and a
count of pairs each see, and not how any real detector scores. Every number
was produced by running the lesson's own functions."""
import functools
import random
import unittest

from lesson_support import RUN, auc_by_ranks, best_another_way, queued, right_another_way, tickets, within_another_way
from count_pairs import practice_answer, starter
from count_pairs.solution import auc, best_threshold, ordered, right_at, scored


@functools.lru_cache(maxsize=None)
def pairs_of(column, seed=RUN["seed"]):
    return tuple(scored(tickets(seed), column))


@functools.lru_cache(maxsize=None)
def counted(column, seed=RUN["seed"]):
    return ordered(pairs_of(column, seed))


class Measurements(unittest.TestCase):
    def test_the_run_is_2000_seeded_tickets_and_711_are_urgent(self):
        rows = tickets()
        self.assertEqual([RUN, len(rows), sum(1 for row in rows if row[1]), rows[0], max(row[3] for row in rows) < 0.55, sum(1 for row in rows if row[3] >= 0.5), sum(1 for row in rows if row[2] >= 0.5)],
                         [{"seed": 13301, "tickets": 2000, "urgent": 0.35}, 2000, 711, ("k0001", False, 0.2045, 0.1037), True, 2, 834], "no score of detector B is above 0.55, and 2 of them reach one half, where 834 scores of detector A do")
        self.assertTrue(tickets() is tickets() and tickets(RUN["seed"] + 1)[0] != rows[0], "the same seed gives the same tickets")

    def test_at_one_threshold_detector_a_looks_better_by_198_tickets(self):
        a, b = pairs_of(2), pairs_of(3)
        self.assertEqual([right_at(a, 0.5), right_at(b, 0.5), len(a) - 711, sum(1 for urgent, score in a if urgent and score >= 0.5), sum(1 for urgent, score in b if urgent and score >= 0.5)], [1489, 1291, 1289, 517, 2],
                         "at 0.50 detector A is right for 1,489 tickets and B for 1,291, two more than a detector that flags nothing: B catches 2 of 711 urgent tickets there")

    def test_by_pairs_detector_b_orders_the_tickets_better(self):
        self.assertEqual([counted(2), counted(3), round(counted(2)[0] / counted(2)[1], 4), round(counted(3)[0] / counted(3)[1], 4), 711 * 1289], [(752584.5, 916479), (879770.0, 916479), 0.8212, 0.9599, 916479],
                         "of 916,479 pairs detector A has 0.82 in the right order and detector B 0.96")

    def test_with_a_threshold_chosen_on_other_tickets_detector_b_gets_more_right(self):
        got = []
        for column in (2, 3):
            pairs = pairs_of(column)
            threshold, right = best_threshold(pairs[:1000])
            got.append([threshold, right, right_at(pairs[1000:], threshold), right_at(pairs[1000:], 0.5)])
        self.assertEqual(got, [[0.7116, 778, 735, 738], [0.3038, 899, 893, 633]],
                         "each threshold chosen on the first 1,000 tickets and used on the other 1,000: detector B is right for 893 and detector A for 735. The order decides what a threshold can reach")

    def test_a_change_that_keeps_the_order_changes_the_count_at_a_threshold_and_not_the_pairs(self):
        a = pairs_of(2)
        squared, halved = [(urgent, score * score) for urgent, score in a], [(urgent, score / 2) for urgent, score in a]
        self.assertEqual([ordered(squared) == counted(2), ordered(halved) == counted(2), right_at(a, 0.5), right_at(squared, 0.5), right_at(halved, 0.5)], [True, True, 1489, 1510, 1289],
                         "square every score of detector A, or halve it: the same pairs, and 1,510 or 1,289 tickets right at 0.50 where there were 1,489")

    def test_one_score_for_every_ticket_is_a_half_and_the_order_upside_down_is_the_rest(self):
        b = pairs_of(3)
        self.assertEqual([auc([(urgent, 0.3) for urgent, score in b]), auc([(urgent, 1.0 if urgent else 0.0) for urgent, score in b]), round(auc([(urgent, -score) for urgent, score in b]), 4), round(1 - counted(3)[0] / counted(3)[1], 4)],
                         [0.5, 1.0, 0.0401, 0.0401])
        by_chance = []
        for seed in (1, 2, 3, 4, 5, 13301):
            rng = random.Random(seed)
            by_chance.append(round(auc([(urgent, rng.random()) for urgent, score in b]), 4))
        self.assertEqual(by_chance, [0.4909, 0.5131, 0.5045, 0.5014, 0.501, 0.5098], "scores drawn by chance give about one half: between 0.49 and 0.51 on six seeds")

    def test_on_forty_tickets_the_share_of_pairs_moves_by_a_tenth(self):
        a, b = pairs_of(2), pairs_of(3)
        rng = random.Random(7)
        spread, behind, behind_at_threshold = [], 0, 0
        for _ in range(300):
            places = [int(rng.random() * len(b)) for _ in range(40)]
            one, other = [a[place] for place in places], [b[place] for place in places]
            spread.append(auc(other))
            behind += auc(other) < auc(one)
            behind_at_threshold += right_at(other, 0.5) < right_at(one, 0.5)
        spread.sort()
        self.assertEqual([round(spread[0], 3), round(spread[15], 3), round(spread[150], 3), round(spread[285], 3), behind, behind_at_threshold], [0.835, 0.904, 0.963, 0.997, 4, 262],
                         "on 300 samples of 40 tickets the share of pairs of detector B lies between 0.90 and 1.00 in 9 samples of 10, and it is behind detector A in 4 of them; at 0.50 it is behind in 262 of the 300")

    def test_with_few_urgent_tickets_a_high_share_of_pairs_still_means_many_false_alarms(self):
        got = []
        for share in (0.35, 0.01):
            many = tickets(RUN["seed"], 20000, share)
            by_score = sorted(((score, urgent) for urgent, score in scored(many, 3)), reverse=True)
            total, caught, flagged = sum(1 for score, urgent in by_score if urgent), 0, 0
            for score, urgent in by_score:
                flagged += 1
                caught += urgent
                if caught >= 0.8 * total:
                    break
            got.append([total, round(auc(scored(many[:4000], 3)), 4), flagged, caught, round(caught / flagged, 3)])
        self.assertEqual(got, [[7012, 0.9587, 6402, 5610, 0.876], [199, 0.9761, 1442, 160, 0.111]],
                         "with 1 urgent ticket in 100 the share of pairs is 0.98, and to catch 8 urgent tickets in 10 the detector flags 1,442 tickets, of which 160 are urgent")

    def test_pairs_across_queues_make_a_detector_look_better_than_it_is_in_any_queue(self):
        rows = list(queued())
        every, within = starter.ordered(rows), practice_answer.ordered(rows)
        each = [practice_answer.ordered([row for row in rows if row[1] == name]) for name in ("returns", "support", "billing")]
        self.assertEqual([every, round(every[0] / every[1], 4), within, round(within[0] / within[1], 4), [round(wins / count, 4) for wins, count in each], [sum(1 for row in rows if row[1] == name and row[2]) for name in ("returns", "support", "billing")]],
                         [(300641.5, 374144), 0.8035, (66764.5, 101588), 0.6572, [0.6625, 0.6109, 0.6769], [31, 63, 222]],
                         "1,500 tickets in three queues: 0.80 over every pair, and 0.66 over the pairs inside a queue, with no queue above 0.68. The pairs across queues only say that the billing queue scores higher")

    def test_other_seeded_runs_tell_the_same_story(self):
        self.assertEqual([[right_at(pairs_of(2, seed), 0.5), right_at(pairs_of(3, seed), 0.5), round(counted(2, seed)[0] / counted(2, seed)[1], 4), round(counted(3, seed)[0] / counted(3, seed)[1], 4)] for seed in (13302, 13303)],
                         [[1430, 1307, 0.8135, 0.962], [1491, 1272, 0.83, 0.9628]])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way (lesson_support.py), on seeded samples."""

    def test_the_share_of_pairs_is_the_one_made_from_ranks(self):
        rows = tickets()
        rng = random.Random(1331)
        for round_ in range(200):
            sample = [rows[int(rng.random() * len(rows))] for _ in range(5 + int(rng.random() * 60))]
            for digits in (4, 1):
                pairs = [(urgent, round(b, digits)) for name, urgent, a, b in sample]
                if 0 < sum(1 for urgent, score in pairs if urgent) < len(pairs):
                    self.assertAlmostEqual(auc(pairs), auc_by_ranks(pairs), places=12, msg=f"round {round_}, scores to {digits} places")
        self.assertAlmostEqual(counted(3)[0] / counted(3)[1], auc_by_ranks(pairs_of(3)), places=12)

    def test_right_at_and_best_threshold_are_those_made_another_way(self):
        rows = tickets()
        rng = random.Random(1332)
        for round_ in range(200):
            sample = [rows[int(rng.random() * len(rows))] for _ in range(1 + int(rng.random() * 50))]
            pairs = [(urgent, round(a, 1 + round_ % 3)) for name, urgent, a, b in sample]
            threshold = round(rng.random(), 2)
            self.assertEqual(right_at(pairs, threshold), right_another_way(pairs, threshold), f"round {round_}")
            self.assertEqual(best_threshold(pairs), best_another_way(pairs), f"round {round_}")

    def test_the_practice_answer_is_the_count_made_another_way(self):
        rows = queued()
        rng = random.Random(1333)
        for round_ in range(200):
            sample = [(name, queue, urgent, round(score, 1 + round_ % 3)) for name, queue, urgent, score in (rows[int(rng.random() * len(rows))] for _ in range(int(rng.random() * 60)))]
            self.assertEqual(practice_answer.ordered(sample), within_another_way(sample), f"round {round_}")
            one = [(name, "all", urgent, score) for name, queue, urgent, score in sample]
            self.assertEqual(practice_answer.ordered(one), starter.ordered(sample), "with one queue for all, the answer counts what the practice file counted as shipped")


if __name__ == "__main__":
    unittest.main()
