"""Property checks and measurements behind the lesson page.

Seeded random probability rows compare every average with the same mean taken
over exact fractions and the vote with a second implementation; the last group
measures one teacher alone, a vote of top labels, and the averaged rows on the
lesson's own six tickets. The random rows are reproducible, so every
expectation here is stable."""
import random
import unittest
from fractions import Fraction

from lesson_support import counted_vote, exact_average, exact_top, random_rows
from teacher_ensemble import practice_answer
from teacher_ensemble.solution import LABELS, TICKETS, average_rows, spaced, top_label, vote

ALL_LABELS = ["refund", "cancel", "upgrade", "billing", "other"]


class Properties(unittest.TestCase):
    def test_averages_match_exact_fractions_on_seeded_random_rows(self):
        rng = random.Random(17)
        for _ in range(200):
            rows = random_rows(rng, rng.randint(1, 5), rng.randint(2, 5))
            averaged = average_rows(rows)
            for index, (got, want) in enumerate(zip(averaged, exact_average(rows), strict=True)):
                self.assertAlmostEqual(got, float(want), places=12)
                column = [row[index] for row in rows]
                self.assertTrue(min(column) - 1e-12 <= got <= max(column) + 1e-12, "a mean lies between the smallest and the largest value")
            self.assertAlmostEqual(sum(averaged), 1.0, places=12)
            shuffled = rows[:]
            rng.shuffle(shuffled)
            for got, same in zip(average_rows(shuffled), averaged, strict=True):
                self.assertAlmostEqual(got, same, places=12, msg="the order of the teachers does not matter")

    def test_weighted_averages_match_exact_fractions_on_seeded_random_rows(self):
        rng = random.Random(29)
        for _ in range(200):
            rows = random_rows(rng, rng.randint(2, 5), rng.randint(2, 5))
            weights = [rng.randint(0, 4) for _ in rows]
            if sum(weights) == 0:
                weights[0] = 1
            weighted = practice_answer.average_rows(rows, weights=weights)
            for got, want in zip(weighted, exact_average(rows, weights), strict=True):
                self.assertAlmostEqual(got, float(want), places=12)
            self.assertAlmostEqual(sum(weighted), 1.0, places=12)
            kept = [row for row, weight in zip(rows, weights) if weight > 0]
            kept_weights = [weight for weight in weights if weight > 0]
            for got, same in zip(practice_answer.average_rows(kept, weights=kept_weights), weighted, strict=True):
                self.assertAlmostEqual(got, same, places=12, msg="a weight of zero removes that teacher")

    def test_votes_match_a_second_implementation_on_seeded_random_rows(self):
        rng = random.Random(41)
        ties = 0
        for _ in range(300):
            classes = rng.randint(2, 5)
            labels = ALL_LABELS[:classes]
            rows = random_rows(rng, rng.randint(1, 5), classes)
            self.assertEqual(vote(rows, labels), counted_vote(rows, labels))
            for row in rows:
                self.assertEqual(top_label(row, labels), exact_top([Fraction(str(value)) for value in row], labels))
            tops = [top_label(row, labels) for row in rows]
            counts = sorted((tops.count(label) for label in labels), reverse=True)
            ties += len(counts) > 1 and counts[0] == counts[1]
        self.assertGreater(ties, 20, "the seeded rows do include tied votes")


class OneTeacherAVoteAndTheAverage(unittest.TestCase):
    """The evaluation that separates the three ways to label a ticket, on the
    lesson's own six tickets."""

    def right_answers(self, choose):
        return sum(1 for ticket in TICKETS if choose(ticket["teachers"]) == ticket["gold"])

    def test_each_teacher_alone_gets_four_a_vote_gets_four_and_the_average_gets_five(self):
        for index in range(3):
            self.assertEqual(self.right_answers(lambda rows: top_label(rows[index], LABELS)), 4)
        self.assertEqual(self.right_answers(lambda rows: vote(rows, LABELS)), 4)
        self.assertEqual(self.right_answers(lambda rows: top_label(average_rows(rows), LABELS)), 5)

    def test_a_mistake_only_one_teacher_makes_is_corrected(self):
        alone = [ticket for ticket in TICKETS
                 if sum(1 for row in ticket["teachers"] if top_label(row, LABELS) != ticket["gold"]) == 1]
        self.assertEqual([ticket["id"] for ticket in alone], ["t2", "t3"])
        for ticket in alone:
            self.assertEqual(top_label(average_rows(ticket["teachers"]), LABELS), ticket["gold"])
            self.assertEqual(vote(ticket["teachers"], LABELS), ticket["gold"])

    def test_one_sure_teacher_outweighs_two_unsure_ones_in_the_average_but_not_in_the_vote(self):
        ticket = TICKETS[3]
        self.assertEqual((ticket["id"], ticket["gold"]), ("t4", "cancel"))
        self.assertEqual([row[LABELS.index("cancel")] for row in ticket["teachers"]], [0.90, 0.40, 0.40])
        self.assertEqual([row[LABELS.index("refund")] for row in ticket["teachers"]], [0.05, 0.50, 0.45])
        self.assertEqual(vote(ticket["teachers"], LABELS), "refund", "two of three top labels say refund")
        averaged = average_rows(ticket["teachers"])
        self.assertEqual(top_label(averaged, LABELS), "cancel")
        self.assertAlmostEqual(averaged[1] - averaged[0], 7 / 30, places=12)

    def test_a_mistake_two_teachers_share_survives_and_does_not_look_unsure(self):
        ticket = TICKETS[5]
        self.assertEqual((ticket["id"], ticket["gold"]), ("t6", "upgrade"))
        averaged = average_rows(ticket["teachers"])
        self.assertEqual(top_label(averaged, LABELS), "cancel")
        self.assertEqual(spaced(averaged), "0.08 0.62 0.30")
        fourth = average_rows(TICKETS[3]["teachers"])
        self.assertGreater(max(averaged), max(fourth), "the wrong label on t6 is held more firmly than the right one on t4")

    def test_the_weights_help_where_teacher_a_is_right_and_hurt_where_it_is_wrong(self):
        weights = practice_answer.WEIGHTS
        self.assertEqual(self.right_answers(lambda rows: top_label(practice_answer.average_rows(rows, weights=weights), LABELS)), 5)
        cancel = LABELS.index("cancel")
        second = practice_answer.average_rows(TICKETS[1]["teachers"], weights=weights)
        fourth = practice_answer.average_rows(TICKETS[3]["teachers"], weights=weights)
        sixth = practice_answer.average_rows(TICKETS[5]["teachers"], weights=weights)
        self.assertAlmostEqual(fourth[cancel], 0.70, places=12)
        self.assertAlmostEqual(second[cancel], 0.50, places=12)
        self.assertAlmostEqual(second[LABELS.index("refund")], 0.40, places=12)
        self.assertAlmostEqual(sixth[cancel], 0.69, places=12)
        self.assertLess(second[cancel], average_rows(TICKETS[1]["teachers"])[cancel])
        self.assertGreater(sixth[cancel], average_rows(TICKETS[5]["teachers"])[cancel], "the shared mistake gets firmer")

    def test_no_printed_probability_sits_on_a_rounding_tie(self):
        """Two decimals are printed; a value such as 0.125 could print as 0.12 or
        0.13 depending on the last bit, so the lesson's numbers stay clear of ties."""
        for ticket in TICKETS:
            for values in (exact_average(ticket["teachers"]), exact_average(ticket["teachers"], practice_answer.WEIGHTS)):
                for value in values:
                    hundredths = value * 100
                    distance = abs(hundredths - (hundredths.numerator // hundredths.denominator) - Fraction(1, 2))
                    self.assertGreater(distance, Fraction(1, 10), f"{ticket['id']}: {float(value)}")


if __name__ == "__main__":
    unittest.main()
