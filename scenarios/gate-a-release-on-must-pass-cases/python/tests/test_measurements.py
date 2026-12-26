"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's gate with a gate written another way
(lesson_support.py) on 5,000 seeded candidates. The measurement counts what
the average releases and what the gate releases, counts the verdicts that a
gate written with two rates gets wrong at the edge of its tolerance, and pins
what the lesson page reports."""
import unittest

from lesson_support import RUN, candidates, gate_another_way, gate_by_rates, shipped_another_way
from release_gate.solution import ALLOWED, FAILED, MUST, OTHER, flips, gate, gate_shipped, passes


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.must, cls.other, cls.baseline, cls.runs = candidates()
        cls.cases = cls.must + cls.other
        cls.reasons = [gate(cls.baseline, run, cls.must, cls.other, RUN["allowed"]) for run in cls.runs]
        cls.shipped = [gate_shipped(cls.baseline, run, cls.cases) for run in cls.runs]

    def test_the_candidates_are_5000_runs_of_120_cases(self):
        self.assertEqual(RUN, {"seed": 7301, "candidates": 5000, "must": 20, "other": 100, "baseline_fails": 20, "fixed": 0.30, "broken": 0.03, "must_broken": 0.02, "allowed": 2})
        self.assertEqual([len(self.runs), len(self.must), len(self.other), len(self.baseline), passes(self.baseline, self.must)], [5_000, 20, 100, 20, 20])
        self.assertEqual(candidates()[3][:3], self.runs[:3], "the same seed gives the same candidates")
        broken = sum(len(flips(self.baseline, run, self.other)[0]) for run in self.runs)
        fixed = sum(len(flips(self.baseline, run, self.other)[1]) for run in self.runs)
        self.assertEqual([broken, fixed], [11_917, 30_187], "a candidate breaks 2.4 of the other cases and repairs 6.0, on average")

    def test_every_verdict_is_the_one_that_a_gate_written_another_way_gives(self):
        for run, reasons, shipped in zip(self.runs, self.reasons, self.shipped):
            self.assertEqual(reasons, gate_another_way(self.baseline, run, self.must, self.other, RUN["allowed"]))
            self.assertEqual(shipped, shipped_another_way(self.baseline, run, self.cases))

    def test_the_average_releases_1362_candidates_that_fail_a_must_pass_case(self):
        released = [run for run, shipped in zip(self.runs, self.shipped) if shipped]
        bad = [run for run in released if passes(run, self.must) < len(self.must)]
        self.assertEqual([len(released), len(bad), round(100 * len(bad) / len(released), 1)], [4_615, 1_362, 29.5])

    def test_the_gate_releases_3412_and_none_of_them_fails_a_must_pass_case(self):
        released = [run for run, reasons in zip(self.runs, self.reasons) if not reasons]
        self.assertEqual([len(released), sum(1 for run in released if passes(run, self.must) < len(self.must))], [3_412, 0])
        for_must = sum(1 for reasons in self.reasons if reasons and reasons[0].startswith("must-pass"))
        for_other = sum(1 for reasons in self.reasons if reasons and reasons[-1].startswith("the other cases"))
        both = sum(1 for reasons in self.reasons if len(reasons) > 1 and reasons[0].startswith("must-pass") and reasons[-1].startswith("the other cases"))
        self.assertEqual([for_must, for_other, both, for_must + for_other - both], [1_569, 31, 12, 1_588])
        self.assertEqual(sum(1 for reasons, shipped in zip(self.reasons, self.shipped) if not reasons and not shipped), 159, "released by the gate, and blocked by the average")

    def test_a_third_of_the_candidates_fail_a_must_pass_case_at_two_in_a_hundred(self):
        self.assertEqual([1_569 / 5_000, round(100 * (1 - 0.98 ** 20), 1)], [0.3138, 33.2], "20 cases that each fail one run in fifty block a third of the runs, whether the failures mean anything or not")

    def test_a_gate_written_with_two_rates_blocks_61_candidates_at_the_edge(self):
        by_rates = [gate_by_rates(self.baseline, run, self.must, self.other, 0.02) for run in self.runs]
        two = [index for index, run in enumerate(self.runs) if passes(self.baseline, self.other) - passes(run, self.other) == 2]
        self.assertEqual([len(two), sum(1 for index in two if by_rates[index] and by_rates[index][-1].startswith("the other cases")), sum(1 for index in two if self.reasons[index] and self.reasons[index][-1].startswith("the other cases"))],
                         [61, 61, 0], "two cases fewer of 100 is two points, which is allowed; as a difference of two rates it is a hair more")
        self.assertEqual(sum(1 for one, other in zip(self.reasons, by_rates) if bool(one) != bool(other)), 40, "and 40 verdicts change")

    def test_the_three_candidates_of_the_lesson_in_numbers(self):
        cases = MUST + OTHER
        self.assertEqual([[passes(FAILED[name], cases) for name in ("baseline", "A", "B", "C")], [bool(gate(FAILED["baseline"], FAILED[name], MUST, OTHER, ALLOWED)) for name in "ABC"]], [[20, 21, 21, 19], [True, False, False]])
        self.assertEqual([round(100 * 21 / 24, 1), round(100 * 20 / 24, 1), round(100 * 19 / 24, 1), round(100 / 18, 1)], [87.5, 83.3, 79.2, 5.6])


if __name__ == "__main__":
    unittest.main()
