"""The measurement of what shipped, on seeded sets of summaries.

Seeded worlds (lesson_support.py): 1,000 sets of 12 summaries for each kind of
metric. Every summary has a quality, and three raters give it 1 to 5 points
each, with some disagreement. An "unrelated" metric has nothing to do with the
quality; "broken" is the same with one empty summary among the twelve, which
the metric and the raters both put at the bottom; "line" and "curve" are
metrics that do follow the quality. The relation is known here, which it is
not for a real metric. The kinds and the noise are made up, so the numbers
show how the two correlations behave in these worlds, and no more. Every
number below was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, by_rank_another_way, correlation_another_way, pairs_alike, sets
from rank_agreement import practice_answer
from rank_agreement.solution import by_rank, correlation

KINDS = ("broken", "unrelated", "curve", "line")
SETS = {kind: sets(kind) for kind in KINDS}
VALUES = {kind: [correlation(metric, people) for metric, people in SETS[kind]] for kind in KINDS}
RANKS = {kind: [by_rank(metric, people) for metric, people in SETS[kind]] for kind in KINDS}


def mean(values):
    return sum(values) / len(values)


def summary(results):
    """The mean of the results, and how many are 0.5 or more."""
    return [round(mean(results), 3), sum(1 for result in results if result >= 0.5)]


class Measurements(unittest.TestCase):
    def test_the_worlds_are_1000_seeded_sets_of_twelve_summaries_of_four_kinds(self):
        self.assertEqual([RUN["seed"], [len(SETS[kind]) for kind in KINDS], {len(metric) for kind in KINDS for metric, people in SETS[kind]}, sum(1 for metric, people in SETS["broken"] if metric[-1] <= 10 and people[-1] == 3)], [10901, [1000] * 4, {12}, 1000])
        self.assertTrue(sets("broken") == SETS["broken"] and sets("broken", seed=10902) != SETS["broken"], "the same seed gives the same sets")
        self.assertTrue(all(3 <= points <= 15 for kind in KINDS for metric, people in SETS[kind] for points in people))
        self.assertEqual(sum(1 for kind in KINDS for result in VALUES[kind] + RANKS[kind] if result is None), 0, "in every set both lists vary")

    def test_on_the_seeded_sets_both_numbers_are_the_ones_made_another_way(self):
        for kind in KINDS:
            for (metric, people), value, rank in zip(SETS[kind], VALUES[kind], RANKS[kind]):
                self.assertAlmostEqual(value, correlation_another_way(metric, people), places=9)
                self.assertAlmostEqual(rank, by_rank_another_way(metric, people), places=9)

    def test_one_broken_summary_makes_unrelated_numbers_look_related_by_value(self):
        self.assertEqual([summary(VALUES["broken"]), summary(RANKS["broken"])], [[0.723, 978], [0.237, 156]],
                         "a metric that has nothing to do with the quality, and one empty summary among twelve: the correlation of the values is 0.72 on average and at least 0.5 in 978 of 1,000 sets; that of the ranks is 0.24 on average and at least 0.5 in 156")

    def test_without_a_broken_summary_both_say_nothing_and_twelve_summaries_are_few(self):
        self.assertEqual([summary(VALUES["unrelated"]), summary(RANKS["unrelated"]), sum(1 for result in RANKS["unrelated"] if abs(result) >= 0.5)], [[-0.002, 50], [-0.002, 47], 94],
                         "with nothing broken both are 0 on average; and still, by luck alone, the correlation of the ranks is 0.5 or more in 47 of 1,000 sets, and that far from 0 either way in 94")
        fifty = sets("unrelated", size=50)
        self.assertEqual([sum(1 for metric, people in fifty if abs(by_rank(metric, people)) >= 0.5), sum(1 for metric, people in fifty if abs(correlation(metric, people)) >= 0.5)], [0, 0], "with 50 summaries neither comes that far from 0 in any of 1,000 sets")

    def test_where_the_metric_does_follow_the_quality_the_ranks_lose_little(self):
        self.assertEqual([summary(VALUES["line"]), summary(RANKS["line"]), summary(VALUES["curve"]), summary(RANKS["curve"])], [[0.802, 985], [0.779, 974], [0.803, 994], [0.829, 990]],
                         "for a metric that follows the quality in a straight line the correlation of the ranks is 0.78 where that of the values is 0.80; for one that follows it on a curve, 0.83 against 0.80")

    def test_leaving_one_summary_out_shows_what_hangs_on_it(self):
        lowest = practice_answer.lowest
        rows = []
        for kind in ("broken", "unrelated"):
            by_value = [(value - lowest(metric, people, correlation)[0], lowest(metric, people, correlation)[1]) for (metric, people), value in zip(SETS[kind], VALUES[kind])]
            by_ranks = [(rank - lowest(metric, people, by_rank)[0], lowest(metric, people, by_rank)[1]) for (metric, people), rank in zip(SETS[kind], RANKS[kind])]
            rows.append([sum(1 for fall, place in by_value if fall >= 0.5), sum(1 for fall, place in by_ranks if fall >= 0.5), round(mean([fall for fall, place in by_value]), 3), round(mean([fall for fall, place in by_ranks]), 3),
                         sum(1 for fall, place in by_value if place == 11), round(max(fall for fall, place in by_ranks), 3)])
        self.assertEqual(rows, [[797, 0, 0.727, 0.236, 1000, 0.445], [2, 0, 0.18, 0.181, 94, 0.438]],
                         "with one broken summary the correlation of the values falls by 0.5 or more in 797 of 1,000 sets when one summary is left out, always the broken one; the correlation of the ranks never falls by more than 0.45")

    def test_with_fifty_summaries_one_broken_one_weighs_less(self):
        fifty = sets("broken", size=50)
        self.assertEqual([summary([correlation(metric, people) for metric, people in fifty]), summary([by_rank(metric, people) for metric, people in fifty])], [[0.37, 78], [0.061, 0]],
                         "one empty summary among 50: the correlation of the values is still 0.37 on average and at least 0.5 in 78 of 1,000 sets; that of the ranks is 0.06, and never that high")

    def test_the_share_of_pairs_that_both_order_alike_is_as_steady_as_the_ranks(self):
        rows = []
        for kind in KINDS:
            counted = [pairs_alike(metric, people) for metric, people in SETS[kind]]
            rows.append([round(mean([alike / usable for alike, usable in counted]), 3), round(mean([usable for alike, usable in counted]), 1)])
        self.assertEqual(rows, [[0.597, 56.7], [0.498, 54.8], [0.884, 55.3], [0.856, 54.8]],
                         "of the 66 pairs of twelve summaries about 55 are tied in neither list; both lists order 60 in 100 of them alike with one broken summary, 50 with none, and 86 to 88 where the metric follows the quality")


if __name__ == "__main__":
    unittest.main()
