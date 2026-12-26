"""Seeded checks and the measurement of what shipped.

1,000 seeded training runs of 200 steps each (lesson_support.py): runs that
stay healthy, runs in which a bad batch makes the loss NaN in one step, and
runs whose loss doubles with every step; 1,000 seeded lists of twenty losses
with one NaN in each; and two rivals, the comparison turned around and
clipping a gradient by its global norm. Every number below was produced by
running the lesson's own functions."""
import math
import unittest

from lesson_support import INF, NAN, RUN, best_another_way, clip, first_bad_another_way, global_norm, gradients, one_nan_somewhere, running_average, runs, turned_around
from finite_loss import practice_answer, starter
from finite_loss.solution import LIMIT, first_bad, is_bad, last_good, over_limit


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.runs = runs()
        cls.lists = one_nan_somewhere(9302)

    def of_kind(self, kind):
        return [losses for losses, found in self.runs if found == kind]

    def test_the_runs_are_1000_seeded_runs_of_three_kinds(self):
        self.assertEqual([RUN, len(self.runs), {len(losses) for losses, kind in self.runs}, [len(self.of_kind(kind)) for kind in ("healthy", "bad batch", "blow up")]],
                         [{"seed": 9301, "runs": 1000, "steps": 200, "bad_batch": 0.002, "blow_up": 0.001}, 1000, {200}, [542, 327, 131]])
        again = runs()
        self.assertTrue(all(kind == other and [str(loss) for loss in losses] == [str(loss) for loss in more] for (losses, kind), (more, other) in zip(self.runs, again)), "the same seed gives the same runs")
        self.assertEqual([all(math.isnan(losses[-1]) for losses in self.of_kind("bad batch")), any(math.isinf(loss) for losses, kind in self.runs for loss in losses), round(max(max(losses) for losses in self.of_kind("healthy")), 3)], [True, False, 2.388],
                         "a healthy loss is never over 2.4, and no loss of these runs is infinite")

    def test_the_rule_is_the_one_made_another_way_on_every_run(self):
        for losses, kind in self.runs:
            self.assertEqual(first_bad(losses, LIMIT, is_bad), first_bad_another_way(losses, LIMIT))

    def test_what_shipped_never_stops_a_run_whose_loss_is_not_a_number(self):
        bad = self.of_kind("bad batch")
        wasted = [len(losses) - first_bad(losses, LIMIT, is_bad) + 1 for losses in bad]
        self.assertEqual([sum(1 for losses in bad if first_bad(losses, LIMIT, over_limit) is not None), sum(wasted), round(sum(wasted) / len(bad), 1), min(wasted), max(wasted)], [0, 35164, 107.5, 1, 200],
                         "as shipped none of the 327 runs is stopped, and 35,164 steps run on a loss that is not a number: 107.5 a run")

    def test_the_rule_stops_every_such_run_at_its_first_bad_step_and_no_healthy_run(self):
        bad = self.of_kind("bad batch")
        first_nan = [[math.isnan(loss) for loss in losses].index(True) + 1 for losses in bad]
        self.assertEqual([[first_bad(losses, LIMIT, is_bad) for losses in bad] == first_nan, sum(1 for losses in bad if last_good(losses, LIMIT) is None), sum(1 for losses in bad if last_good(losses, LIMIT) is not None and math.isfinite(losses[last_good(losses, LIMIT) - 1]))], [True, 2, 325],
                         "all 327 runs are stopped at their first NaN; in 2 of them that is step 1, with no checkpoint to keep")
        healthy = self.of_kind("healthy")
        self.assertEqual([sum(1 for losses in healthy if first_bad(losses, LIMIT, is_bad) is not None), sum(1 for losses in healthy if first_bad(losses, LIMIT, over_limit) is not None), {last_good(losses, LIMIT) for losses in healthy}], [0, 0, {200}],
                         "neither check stops any of the 542 healthy runs")

    def test_a_loss_that_grows_stops_both_checks_at_the_same_step(self):
        blow = self.of_kind("blow up")
        pairs = [[first_bad(losses, LIMIT, over_limit), first_bad(losses, LIMIT, is_bad)] for losses in blow]
        self.assertEqual([sum(1 for shipped, ruled in pairs if shipped is not None and shipped == ruled), sum(1 for shipped, ruled in pairs if shipped is None and ruled is None), [round(max(losses), 2) for losses in blow if first_bad(losses, LIMIT, is_bad) is None]], [129, 2, [4.27, 3.97]],
                         "129 of the 131 runs are stopped by both checks at the same step; in 2 the loss began to grow in the last step and is not over the limit yet")

    def test_one_nan_hides_from_min_and_takes_the_order_out_of_sorted(self):
        lowest = [min(loss for loss in losses if loss == loss) for losses in self.lists]
        in_order = sum(1 for losses in self.lists if [loss for loss in sorted(losses) if loss == loss] == sorted(loss for loss in losses if loss == loss))
        self.assertEqual([len(self.lists), {len(losses) for losses in self.lists}, sum(1 for losses in self.lists if math.isnan(losses[0])), sum(1 for losses in self.lists if math.isnan(min(losses))), sum(1 for losses, right in zip(self.lists, lowest) if min(losses) == right),
                          sum(1 for losses in self.lists if math.isnan(max(losses))), sum(1 for losses, right in zip(self.lists, lowest) if sorted(losses)[0] == right), in_order, sum(1 for losses in self.lists if math.isnan(sum(losses) / len(losses)))],
                         [1000, {20}, 52, 52, 948, 52, 895, 701, 1000],
                         "of 1,000 lists with one NaN, min gives the NaN in the 52 where it comes first; sorted leaves the numbers in order in 701; and the mean is NaN in all 1,000")
        average = [running_average(losses) for losses in self.lists]
        numbers = [running_average(losses, numbers_only=True) for losses in self.lists]
        self.assertEqual([sum(1 for row in average if math.isnan(row[-1])), sum(1 for row in average for value in row if value != value), sum(1 for row in numbers if math.isfinite(row[-1]))], [1000, 10449, 1000],
                         "a running average that takes the NaN in is NaN from there to the end: 10,449 of 20,000 values")
        self.assertEqual([sum(1 for losses, right in zip(self.lists, lowest) if losses[practice_answer.best(losses) - 1] == right and practice_answer.best(losses) == best_another_way(losses)), sum(1 for losses, right in zip(self.lists, lowest) if losses[starter.best(losses) - 1] == right)], [1000, 948],
                         "the practice answer finds the lowest loss in all 1,000 lists, and min as shipped in 948")

    def test_the_comparison_turned_around_stops_on_nan_and_lets_minus_infinity_pass(self):
        self.assertEqual([sum(1 for losses, kind in self.runs if first_bad(losses, LIMIT, turned_around) == first_bad(losses, LIMIT, is_bad)), turned_around(NAN, LIMIT), turned_around(INF, LIMIT), turned_around(-INF, LIMIT), is_bad(-INF, LIMIT), turned_around(10.0, 10.0), turned_around(10.5, 10.0)],
                         [1000, True, True, False, True, False, True], "on all 1,000 runs it stops where the rule stops; a loss of minus infinity passes it")

    def test_clipping_a_gradient_does_not_take_a_nan_out_of_it(self):
        huge = gradients(9303, "huge")
        broken = gradients(9303, "nan")
        self.assertEqual([len(huge), sum(1 for gradient in huge if global_norm(gradient) > 900), sum(1 for gradient in huge if global_norm(clip(gradient, 1.0)) <= 1.0 + 1e-9)], [1000, 1000, 1000], "a huge gradient is brought down to a length of at most 1, in all 1,000")
        clipped = [clip(gradient, 1.0) for gradient in broken]
        self.assertEqual([sum(1 for gradient in broken if math.isnan(global_norm(gradient))), sum(1 for gradient in clipped if any(value != value for value in gradient)), sum(1 for gradient in clipped if any(math.isnan(0.5 - 0.1 * value) for value in gradient))], [1000, 1000, 1000],
                         "the length of a gradient with a NaN in it is NaN, the NaN is still there after clipping, and the weight it is taken from is NaN after the update")


if __name__ == "__main__":
    unittest.main()
