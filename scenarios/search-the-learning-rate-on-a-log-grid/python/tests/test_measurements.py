"""What the two grids of the lesson find on two hundred seeded problems.

The problems are made up (lesson_support.py says how): each is a small real
fit by gradient descent whose best learning rate is not known to a power of
ten. The numbers below were read off a run and are pinned here, so that a
change to the grid functions of the lesson that changes what a sweep finds
is seen. The grids come from equal_steps and equal_factors of solution.py,
and the random draws from the drawn function of the two practice files."""
import math
import random
import unittest

from lesson_support import RUN, drawn_sweeps, fit, loss_of, problem, swept
from log_grid import solution


class Measurements(unittest.TestCase):
    def test_the_seeded_problems_are_200_small_fits_whose_scale_spans_nearly_three_powers_of_ten(self):
        rng = random.Random(1531)
        a, b, c = problem(rng, RUN["powers"])
        losses = [fit(rate, a, b, c, RUN["steps"]) for rate in solution.equal_factors(RUN["low"], RUN["high"], RUN["trials"])]
        self.assertEqual([RUN, len(a), len(a[0]), len(b), round(c, 4), round(loss_of([0.0, 0.0, 0.0], a, b, c), 4), [round(loss, 4) for loss in losses[:2]], losses[2] > 1e12, losses[-1], fit(0.0, a, b, c, 30) == c,
                          a[0][1] == a[1][0], sum(swept()[grid][count] for grid in ("steps", "factors") for count in ("half", "tenth")) > 0, swept()["factors better"] + swept()["steps better"] + swept()["same"]],
                         [{"seed": 15301, "problems": 200, "trials": 6, "steps": 30, "low": 0.00001, "high": 1.0, "powers": (-0.4, 2.4)}, 3, 3, 3, 2.3238, 2.3238, [0.9316, 0.0064], True, math.inf, True, True, True, 200],
                         "a problem is a bowl in three weights; in this one a rate of 0.0001 takes the loss from 2.32 to 0.01 in thirty steps, and a rate of 0.001 blows up")

    def test_with_equal_steps_the_best_trial_gets_the_loss_to_a_tenth_in_81_of_200_problems(self):
        steps = swept()["steps"]
        self.assertEqual([steps["tenth"], steps["half"], steps["above"]], [81, 106, 816],
                         "81 of 200 problems to a tenth of the loss at the start, and 106 to a half; 816 of the 1,200 trials end no lower than they began")

    def test_with_equal_steps_in_the_power_of_ten_it_does_so_in_198_of_200_problems(self):
        factors = swept()["factors"]
        self.assertEqual([factors["tenth"], factors["half"], factors["above"]], [198, 200, 474], "198 of 200 problems to a tenth, and all 200 to a half; 474 of the 1,200 trials end no lower than they began")

    def test_the_grid_of_the_rule_finds_the_lower_loss_in_131_problems_and_the_grid_that_shipped_in_20(self):
        found = swept()
        self.assertEqual([found["factors better"], found["steps better"], found["same"]], [131, 20, 49],
                         "the grid that shipped wins where the best rate lies between 0.1 and 1, where it has five trials; the two grids share their lowest and their highest rate, and in 49 problems one of those is the best of both")

    def test_more_trials_do_not_repair_equal_steps(self):
        self.assertEqual([[swept(trials=trials)["steps"]["tenth"] for trials in (3, 6, 11, 16)], [swept(trials=trials)["factors"]["tenth"] for trials in (3, 6, 11, 16)], swept(trials=16)["steps"]["above"], swept(trials=16)["factors"]["above"]],
                         [[70, 81, 90, 102], [135, 198, 198, 198], 2408, 1235],
                         "with 3, 6, 11 and 16 trials equal steps reach a tenth in 70, 81, 90 and 102 problems; equal steps in the power of ten in 135, 198, 198 and 198")

    def test_when_the_range_is_one_power_of_ten_the_two_grids_find_the_same(self):
        found = swept(low=0.1, high=1.0, powers=(-0.4, 0.1))
        self.assertEqual([found["steps"]["tenth"], found["factors"]["tenth"], found["same"], found["steps better"], found["factors better"], found["steps"]["above"], found["factors"]["above"]], [198, 198, 168, 28, 4, 12, 9],
                         "between 0.1 and 1, on problems whose best rate lies there, both grids reach a tenth in 198 of 200 problems, and equal steps find the slightly lower loss more often than not")

    def test_rates_drawn_at_random_find_the_low_loss_in_996_of_1000_sweeps_when_the_power_is_what_is_drawn(self):
        shipped, answer = drawn_sweeps("starter"), drawn_sweeps("practice_answer")
        self.assertEqual([shipped["under"], shipped["top"], shipped["rates"], answer["under"], answer["top"], answer["rates"]], [277, 18035, 20000, 996, 4000, 20000],
                         "of a thousand sweeps of twenty rates, the draw that shipped gets the loss under 1 in 277 and the draw of the power in 996; 18,035 of its 20,000 rates lie between 0.1 and 1, where the answer has 4,000")

    def test_another_seed_tells_the_same_story(self):
        found = swept(seed=15302)
        self.assertEqual([found["steps"]["tenth"], found["factors"]["tenth"], found["steps"]["above"], found["factors"]["above"], found["factors better"], found["steps better"], found["same"]], [102, 196, 760, 454, 116, 25, 59])


if __name__ == "__main__":
    unittest.main()
