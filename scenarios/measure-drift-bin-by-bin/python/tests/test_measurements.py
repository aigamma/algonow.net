"""Seeded checks and the measurement of what shipped.

The lengths of 5,000 training prompts, a bell around 220 tokens, and seeded
days of 200 live prompts of three kinds (lesson_support.py): like the training
data, two groups of short and long prompts with the same mean, and every
prompt 30 tokens longer. Every number below was produced by running the
lesson's own functions on those days. The largest gap between the two
cumulative distributions, a rival of the index, is measured on the same
days."""
import random
import statistics
import unittest

from lesson_support import RUN, counts_of, day, gap_limit, largest_gap, length, nearest_rank, psi_another_way, shares_another_way, training
from bin_drift.solution import EDGES, LIVE, MEAN_LIMIT, PSI_LIMIT, TRAINING, mean, means_apart, psi, shares


def days_of(kind, size, days, before, counts, ordered):
    """For seeded days of one kind: the index, how far the means are apart,
    the largest gap, and the number of days with an empty bin."""
    rng = random.Random(RUN["seed"] + size + len(kind))
    index, apart, gap, empty = [], [], [], 0
    for _ in range(days):
        live = day(rng, kind, size)
        now = shares(counts_of(live), EDGES)
        empty += 1 if min(now) == 0 else 0
        index.append(psi(before, now))
        apart.append(means_apart(counts, counts_of(live)))
        gap.append(largest_gap(ordered, live))
    return {"index": index, "apart": apart, "gap": gap, "empty": empty}


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lengths = training()
        cls.counts = counts_of(cls.lengths)
        cls.ordered = sorted(cls.lengths)
        cls.before = shares(cls.counts, EDGES)
        cls.days = {kind: days_of(kind, RUN["day"], RUN["days"], cls.before, cls.counts, cls.ordered) for kind in ("same", "two_groups", "longer")}

    def over(self, kind, what, limit):
        return sum(1 for value in self.days[kind][what] if value > limit)

    def test_the_training_data_is_5000_lengths_and_a_day_is_200(self):
        self.assertEqual([RUN, len(self.lengths), round(mean(self.counts), 2), [round(share, 4) for share in self.before], [len(self.days[kind]["index"]) for kind in self.days]],
                         [{"seed": 8801, "training": 5000, "day": 200, "days": 1000, "center": 220, "spread": 100}, 5000, 218.85, [0.1158, 0.3134, 0.3544, 0.1842, 0.0322], [1000, 1000, 1000]])
        self.assertTrue(training() == self.lengths, "the same seed gives the same lengths")

    def test_the_shares_and_the_index_are_the_ones_made_another_way(self):
        self.assertEqual(self.before, shares_another_way(self.lengths, EDGES))
        rng = random.Random(8802)
        for kind in ("same", "two_groups", "longer"):
            for _ in range(30):
                live = day(rng, kind)
                now = shares(counts_of(live), EDGES)
                self.assertEqual(now, shares_another_way(live, EDGES))
                self.assertAlmostEqual(psi(self.before, now), psi_another_way(self.before, now), places=12)
                self.assertAlmostEqual(mean(counts_of(live)), sum(live) / len(live), places=9)

    def test_on_days_like_the_training_data_the_index_is_not_zero(self):
        index = self.days["same"]["index"]
        self.assertEqual([round(statistics.mean(index), 4), round(nearest_rank(index, 95), 4), round(max(index), 4), self.over("same", "index", PSI_LIMIT), self.over("same", "index", 0.1), self.over("same", "apart", MEAN_LIMIT), self.days["same"]["empty"]],
                         [0.0227, 0.0534, 0.1513, 0, 6, 1, 1], "with 200 prompts a day the index of unchanged data is 0.023 on average and up to 0.151; a limit of 0.25 never fires, and a limit of 0.1 fires on 6 days of 1,000")

    def test_with_2000_prompts_a_day_the_index_wanders_six_times_less(self):
        more = days_of("same", 2000, 200, self.before, self.counts, self.ordered)
        self.assertEqual([round(statistics.mean(more["index"]), 4), round(max(more["index"]), 4), sum(1 for value in more["index"] if value > 0.1)], [0.0036, 0.0109, 0])

    def test_two_groups_with_the_same_mean_pass_the_mean_and_not_the_index(self):
        index = self.days["two_groups"]["index"]
        self.assertEqual([self.over("two_groups", "apart", MEAN_LIMIT), self.over("two_groups", "index", PSI_LIMIT), round(statistics.mean(index), 4), round(statistics.mean(self.days["two_groups"]["apart"]), 4)], [18, 995, 0.4664, 0.0337],
                         "short questions and long ones: what shipped alerts on 18 days of 1,000, and the index on 995")

    def test_every_prompt_30_tokens_longer_passes_the_index_and_not_the_mean(self):
        index = self.days["longer"]["index"]
        self.assertEqual([self.over("longer", "apart", MEAN_LIMIT), self.over("longer", "index", PSI_LIMIT), self.over("longer", "index", 0.1), round(statistics.mean(index), 4), round(statistics.mean(self.days["longer"]["apart"]), 4)], [913, 9, 600, 0.1148, 0.1443],
                         "a move of the whole feature: what shipped alerts on 913 days of 1,000, and the index on 9")

    def test_the_largest_gap_between_the_cumulative_distributions_sees_both(self):
        limit = gap_limit(RUN["training"], RUN["day"])
        self.assertEqual([round(limit, 4), [self.over(kind, "gap", limit) for kind in ("same", "two_groups", "longer")], [round(statistics.mean(self.days[kind]["gap"]), 4) for kind in ("same", "two_groups", "longer")]],
                         [0.0981, [47, 1000, 969], [0.0611, 0.2174, 0.1538]], "the gap alerts on both kinds of change, and on 47 unchanged days of 1,000")

    def test_twenty_prompts_are_too_few_to_act_on(self):
        rng = random.Random(8899)
        index = []
        for _ in range(1000):
            one = counts_of([length(rng, RUN["center"], RUN["spread"]) for _ in range(20)])
            other = counts_of([length(rng, RUN["center"], RUN["spread"]) for _ in range(20)])
            index.append(psi(shares(one, EDGES), shares(other, EDGES)))
        self.assertEqual([round(statistics.mean(index), 3), sum(1 for value in index if value > PSI_LIMIT)], [0.571, 737], "two sets of twenty prompts from the same data are over the limit 737 times in 1,000")
        self.assertEqual([sum(TRAINING.values()), sum(LIVE.values()), round(psi(shares(TRAINING, EDGES), shares(LIVE, EDGES)), 3), round(means_apart(TRAINING, LIVE), 4)], [2000, 200, 1.301, 0.0095], "the lesson has 2,000 and 200 prompts, and its index is 1.301")


if __name__ == "__main__":
    unittest.main()
