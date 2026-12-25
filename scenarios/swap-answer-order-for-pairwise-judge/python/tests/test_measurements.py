"""Property checks and measurements behind the lesson page.

Seeded random verdicts check what must always hold: every tally agrees with
an independent count of the four kinds of question, a prompt never wins more
questions in both orders than in either pass alone, and naming the prompts
the other way round mirrors every number. The last group measures what
shipped, on the lesson's verdicts and on a simulated judge whose preference
and whose taste for the first position are known. Everything is seeded, so
every expectation here is stable."""
import random
import unittest

from lesson_support import counted, simulated
from judge_orders import practice_answer
from judge_orders.solution import VERDICTS, both_orders, first_picks, one_order


def random_verdicts(rng):
    return [(f"r{number}", rng.choice(["first", "second"]), rng.choice(["first", "second"])) for number in range(rng.randint(0, 30))]


def tally(counter):
    return (counter["A"], counter["B"], counter["tie"])


class Properties(unittest.TestCase):
    def test_every_tally_matches_an_independent_count_on_seeded_random_verdicts(self):
        rng = random.Random(631)
        for _ in range(300):
            verdicts = random_verdicts(rng)
            numbers = counted(verdicts)
            self.assertEqual(tally(one_order(verdicts, "AB"))[:2], numbers["a_first_pass"])
            self.assertEqual(tally(one_order(verdicts, "BA"))[:2], numbers["b_first_pass"])
            self.assertEqual(tally(both_orders(verdicts)), numbers["both"])
            self.assertEqual(first_picks(verdicts), numbers["first"])
            self.assertEqual(sum(both_orders(verdicts).values()), len(verdicts))

    def test_a_prompt_never_wins_more_in_both_orders_than_in_either_pass(self):
        rng = random.Random(641)
        for _ in range(300):
            verdicts = random_verdicts(rng)
            fair = both_orders(verdicts)
            for prompt in ("A", "B"):
                self.assertLessEqual(fair[prompt], one_order(verdicts, "AB")[prompt])
                self.assertLessEqual(fair[prompt], one_order(verdicts, "BA")[prompt])
            self.assertEqual(one_order(verdicts, "AB")["A"] - fair["A"], one_order(verdicts, "BA")["B"] - fair["B"], "what one pass adds to A, the other pass adds to B: the questions decided by position")

    def test_naming_the_prompts_the_other_way_round_mirrors_every_number(self):
        rng = random.Random(643)
        for _ in range(300):
            verdicts = random_verdicts(rng)
            renamed = [(question, b_first, a_first) for question, a_first, b_first in verdicts]
            fair, mirrored = both_orders(verdicts), both_orders(renamed)
            self.assertEqual(tally(mirrored), (fair["B"], fair["A"], fair["tie"]))
            self.assertEqual(first_picks(renamed), first_picks(verdicts))
            points, other = practice_answer.half_points(verdicts), practice_answer.half_points(renamed)
            self.assertEqual((other["A"], other["B"]), (points["B"], points["A"]))

    def test_half_points_are_the_wins_and_half_of_every_tie(self):
        rng = random.Random(647)
        for _ in range(300):
            verdicts = random_verdicts(rng)
            fair, points = both_orders(verdicts), practice_answer.half_points(verdicts)
            self.assertEqual(points, {"A": fair["A"] + fair["tie"] / 2, "B": fair["B"] + fair["tie"] / 2})
            self.assertEqual(points["A"] + points["B"], len(verdicts))
            self.assertEqual(points["A"] - points["B"], fair["A"] - fair["B"], "the lead is the same by either rule")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates one pass from two, on the lesson's verdicts and on a simulated judge."""

    def test_one_pass_says_nine_to_three_and_the_other_pass_four_to_eight(self):
        self.assertEqual(tally(one_order(VERDICTS, "AB")), (9, 3, 0))
        self.assertEqual(tally(one_order(VERDICTS, "BA")), (4, 8, 0))
        self.assertEqual(tally(both_orders(VERDICTS)), (4, 3, 5))
        self.assertEqual((first_picks(VERDICTS), 2 * len(VERDICTS)), (17, 24))

    def test_equal_prompts_and_a_judge_that_favors_the_first_answer(self):
        verdicts = simulated(random.Random(601), 1000, 0.0, 0.2)
        self.assertEqual(tally(one_order(verdicts, "AB")), (710, 290, 0), "one pass reports a clear winner where there is none")
        self.assertEqual(tally(one_order(verdicts, "BA")), (318, 682, 0))
        self.assertEqual(tally(both_orders(verdicts)), (228, 200, 572))
        self.assertEqual(first_picks(verdicts), 1392, "the first answer in 69.6% of 2,000 judgments")
        self.assertEqual(practice_answer.half_points(verdicts), {"A": 514.0, "B": 486.0})

    def test_a_better_prompt_still_wins_when_both_orders_are_asked(self):
        verdicts = simulated(random.Random(607), 1000, 0.15, 0.2)
        self.assertEqual(tally(one_order(verdicts, "AB")), (851, 149, 0))
        self.assertEqual(tally(one_order(verdicts, "BA")), (438, 562, 0), "shown second, the better prompt loses the pass")
        self.assertEqual(tally(both_orders(verdicts)), (369, 80, 551))

    def test_a_fair_judge_also_produces_ties_so_ties_alone_do_not_prove_a_bias(self):
        verdicts = simulated(random.Random(613), 1000, 0.0, 0.0)
        self.assertEqual(tally(both_orders(verdicts)), (233, 262, 505))
        self.assertEqual(first_picks(verdicts), 1003, "the first answer in 50.2% of judgments: that share is the sign of a bias, not the ties")

    def test_how_often_twelve_questions_show_a_false_lead(self):
        rng = random.Random(617)
        one_pass = both = 0
        for _ in range(300):
            verdicts = simulated(rng, 12, 0.0, 0.2)
            one_pass += one_order(verdicts, "AB")["A"] >= 9
            fair = both_orders(verdicts)
            both += fair["A"] - fair["B"] >= 3
        self.assertEqual((one_pass, both), (140, 38), "with equal prompts, one pass shows A ahead 9 to 3 or better in 140 of 300 evaluations")


if __name__ == "__main__":
    unittest.main()
