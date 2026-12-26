"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's counts with the same counts found another
way (lesson_support.py) on thousands of seeded sets of tickets. The
measurement draws 24 tickets from a known model of scores 5,000 times, lets
each way choose a threshold and report its accuracy, and compares the report
with the accuracy that the threshold really has under the model, and pins
what the lesson page reports."""
import random
import statistics
import unittest

from lesson_support import MODEL, RUNS, draw, kinds, truth
from threshold_choice import practice_answer
from threshold_choice.solution import CANDIDATES, SPLIT, TICKETS, accuracy, best_threshold, report, report_shipped, right


class Properties(unittest.TestCase):
    def test_right_is_the_hits_and_the_passes_for_random_tickets(self):
        rng = random.Random(6702)
        total = 0
        for _ in range(5_000):
            tickets = draw(rng, rng.randint(0, 30))
            threshold = rng.choice(CANDIDATES + [0.0, 1.0, 0.55])
            hits, misses, alarms, passes = kinds(tickets, threshold)
            self.assertEqual(right(tickets, threshold), hits + passes)
            self.assertEqual(hits + misses + alarms + passes, len(tickets))
            self.assertEqual(practice_answer.worth(tickets, threshold), -(practice_answer.MISS * misses + practice_answer.ALARM * alarms))
            total += hits + passes
        self.assertEqual(total, 46_182, "right decisions in all, over the 5,000 sets")

    def test_the_best_threshold_is_the_first_with_the_most_right_decisions(self):
        rng = random.Random(6703)
        ties = 0
        for _ in range(3_000):
            tickets = draw(rng, rng.randint(1, 16))
            candidates = rng.sample(CANDIDATES, rng.randint(1, 9))
            counts = [right(tickets, threshold) for threshold in candidates]
            chosen = best_threshold(tickets, candidates)
            self.assertEqual(chosen, candidates[counts.index(max(counts))], (tickets, candidates))
            ties += counts.count(max(counts)) > 1
        self.assertEqual(ties, 1_360, "in 1,360 of the 3,000 sets more than one candidate is best, and the first of them is taken")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        rng = random.Random(RUNS["seed"])
        cls.shipped, cls.rule = [], []
        for _ in range(RUNS["draws"]):
            tickets = draw(rng, RUNS["tickets"])
            threshold, reported = report_shipped(tickets, CANDIDATES)
            cls.shipped.append((reported, truth(threshold)))
            threshold, seen, unseen = report(tickets[:SPLIT], tickets[SPLIT:], CANDIDATES)
            cls.rule.append((seen, unseen, truth(threshold)))

    def test_the_model_and_what_a_threshold_is_really_worth_under_it(self):
        self.assertEqual(MODEL, {"urgent_share": 0.4, "urgent_mean": 0.64, "other_mean": 0.40, "spread": 0.17})
        self.assertEqual(RUNS, {"seed": 6701, "draws": 5000, "tickets": 24, "lesson_seed": 2470})
        self.assertEqual([round(truth(threshold), 3) for threshold in CANDIDATES], [0.422, 0.467, 0.553, 0.663, 0.748, 0.766, 0.724, 0.666, 0.626], "0.6 is the best threshold there is, and it is right for 76.6 percent of the tickets")
        sample = draw(random.Random(6704), 200_000)
        for threshold in CANDIDATES:
            self.assertAlmostEqual(accuracy(sample, threshold), truth(threshold), delta=0.004, msg=f"at {threshold}: a sample of 200,000 agrees with the model")

    def test_what_shipped_reports_seven_points_more_than_the_threshold_is_worth(self):
        reported = statistics.mean(one for one, real in self.shipped)
        real = statistics.mean(real for one, real in self.shipped)
        self.assertEqual([round(reported, 4), round(real, 4), round(reported - real, 4)], [0.8068, 0.7346, 0.0723])
        self.assertEqual(sum(1 for one, real in self.shipped if one > real), 4_259, "too high in 4,259 of the 5,000 draws")

    def test_the_rule_reports_what_the_threshold_is_worth_on_average(self):
        seen = statistics.mean(seen for seen, unseen, real in self.rule)
        unseen = statistics.mean(unseen for seen, unseen, real in self.rule)
        real = statistics.mean(real for seen, unseen, real in self.rule)
        self.assertEqual([round(seen, 4), round(unseen, 4), round(real, 4), round(unseen - real, 4)], [0.8353, 0.7179, 0.7159, 0.002])
        self.assertEqual(sum(1 for seen, unseen, real in self.rule if unseen > real), 2_841, "too high in 2,841 of the 5,000 draws, and too low in the others")

    def test_the_price_of_the_rule_is_a_wider_report_and_a_slightly_worse_threshold(self):
        spread = statistics.pstdev(unseen for seen, unseen, real in self.rule)
        self.assertEqual(round(spread, 4), 0.1466, "a report on twelve tickets moves by nearly fifteen points from draw to draw")
        worth_all = statistics.mean(real for one, real in self.shipped)
        worth_half = statistics.mean(real for seen, unseen, real in self.rule)
        self.assertEqual(round(worth_all - worth_half, 4), 0.0187, "a threshold chosen on 12 tickets is worth nearly two points less than one chosen on 24")

    def test_the_24_tickets_of_the_lesson_in_numbers(self):
        self.assertEqual(report_shipped(TICKETS, CANDIDATES), (0.5, 20 / 24))
        self.assertEqual(report(TICKETS[:SPLIT], TICKETS[SPLIT:], CANDIDATES), (0.7, 11 / 12, 8 / 12))
        self.assertEqual([round(truth(0.5), 3), round(truth(0.7), 3)], [0.748, 0.724], "what the two thresholds are really worth under the model")


if __name__ == "__main__":
    unittest.main()
