"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every accuracy is compared
with the same number recounted ticket by ticket in exact fractions
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, exact_by_slice, exact_on_mix, exact_overall, exact_pooled_mix, expected, run_alone, run_source_alone
from slice_accuracy import practice_answer
from slice_accuracy.solution import MIX, RESULTS, by_slice, on_mix, overall


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_prompts_run_on_different_samples(self):
        self.assertEqual(len(RESULTS), 4)
        run_on = {}
        for name, part, hits, count in RESULTS:
            self.assertLessEqual(hits, count)
            run_on.setdefault(name, {})[part] = count
        self.assertEqual(run_on, {"A": {"billing": 10, "outage": 30}, "B": {"billing": 30, "outage": 10}})
        self.assertEqual({name: sum(parts.values()) for name, parts in run_on.items()}, {"A": 40, "B": 40}, "both prompts were run on 40 tickets")
        self.assertEqual(MIX, {"billing": 0.6, "outage": 0.4})

    def test_the_overall_accuracy_that_shipped(self):
        self.assertAlmostEqual(overall(RESULTS, "A"), 0.525, places=12)
        self.assertAlmostEqual(overall(RESULTS, "B"), 0.675, places=12)
        self.assertEqual((exact_overall(RESULTS, "A"), exact_overall(RESULTS, "B")), (Fraction(21, 40), Fraction(27, 40)))

    def test_the_accuracy_by_slice(self):
        self.assertEqual(by_slice(RESULTS, "A"), {"billing": 0.9, "outage": 0.4})
        self.assertEqual(by_slice(RESULTS, "B"), {"billing": 0.8, "outage": 0.3})
        for name in ("A", "B"):
            self.assertEqual({part: Fraction(str(rate)) for part, rate in by_slice(RESULTS, name).items()}, exact_by_slice(RESULTS, name))
        self.assertEqual(by_slice([("A", "x", 1, 2), ("B", "x", 0, 9), ("A", "x", 2, 2)], "A"), {"x": 0.75}, "two rows for one prompt and slice are added up")
        self.assertEqual(by_slice(RESULTS, "nobody"), {}, "a prompt with no rows has no slices")

    def test_the_accuracy_on_a_common_mix(self):
        self.assertAlmostEqual(on_mix(RESULTS, "A", MIX), 0.70, places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", MIX), 0.60, places=12)
        for name in ("A", "B"):
            self.assertAlmostEqual(on_mix(RESULTS, name, MIX), float(exact_on_mix(RESULTS, name, MIX)), places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "A", {"billing": 1.0}), 0.9, places=12, msg="a mix of one slice is that slice")
        self.assertAlmostEqual(on_mix(RESULTS, "A", {"outage": 1.0, "billing": 0.0}), 0.4, places=12)

    def test_the_overall_accuracy_is_the_accuracy_on_each_prompts_own_mix(self):
        self.assertAlmostEqual(on_mix(RESULTS, "A", {"billing": 0.25, "outage": 0.75}), overall(RESULTS, "A"), places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", {"billing": 0.75, "outage": 0.25}), overall(RESULTS, "B"), places=12)

    def test_a_prompt_ahead_in_every_slice_is_ahead_on_every_mix(self):
        for tenths in range(0, 11):
            mix = {"billing": tenths / 10, "outage": (10 - tenths) / 10}
            self.assertAlmostEqual(on_mix(RESULTS, "A", mix) - on_mix(RESULTS, "B", mix), 0.10, places=12)

    def test_invalid_inputs_are_rejected(self):
        for mix in ({"billing": 0.5, "outage": 0.3}, {"billing": 0.7, "outage": 0.7}, {}):
            with self.assertRaises(ValueError) as caught:
                on_mix(RESULTS, "A", mix)
            self.assertEqual(str(caught.exception), "the shares of the mix must add up to 1")
        with self.assertRaises(ValueError) as caught:
            on_mix(RESULTS, "A", {"billing": 0.5, "refund": 0.5})
        self.assertEqual(str(caught.exception), "prompt A was not run on refund tickets")
        with self.assertRaises(ValueError) as caught:
            overall(RESULTS, "C")
        self.assertEqual(str(caught.exception), "prompt C was run on no tickets")
        with self.assertRaises(ValueError) as caught:
            by_slice([("A", "billing", 0, 0)], "A")
        self.assertEqual(str(caught.exception), "prompt A was run on no billing tickets")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((RESULTS, MIX))
        overall(RESULTS, "A")
        by_slice(RESULTS, "B")
        on_mix(RESULTS, "A", MIX)
        practice_answer.pooled_mix(RESULTS)
        self.assertEqual((RESULTS, MIX), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its pooled_mix replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def pooled_mix(results):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected the pooled mix to be half billing and half outage; got {'billing': 0.6, 'outage': 0.4}\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_gives_every_slice_the_same_share(self):
        even = '''def pooled_mix(results):
    mix = {}
    for name, part, hits, count in results:
        mix[part] = 0.0
    for part in mix:
        mix[part] = 1 / len(mix)
    return mix'''
        result = run_source_alone(self.edited_starter(even))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: 3 refund tickets and 1 login ticket are a mix of 0.75 and 0.25; got {'refund': 0.5, 'login': 0.5}")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_setdefault_also_prints_the_expected_output(self):
        other = '''def pooled_mix(results):
    counts = {}
    for name, part, hits, count in results:
        counts.setdefault(part, 0)
        counts[part] += count
    everything = sum(counts.values())
    mix = {}
    for part in counts:
        mix[part] = counts[part] / everything
    return mix'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_mix_from_all_the_tickets(self):
        mix = practice_answer.pooled_mix(RESULTS)
        self.assertEqual(mix, {"billing": 0.5, "outage": 0.5})
        self.assertEqual({part: Fraction(str(share)) for part, share in mix.items()}, exact_pooled_mix(RESULTS))
        self.assertAlmostEqual(on_mix(RESULTS, "A", mix), 0.65, places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", mix), 0.55, places=12)
        self.assertEqual(practice_answer.pooled_mix([("A", "refund", 1, 3), ("B", "login", 0, 1)]), {"refund": 0.75, "login": 0.25})
        self.assertEqual(practice_answer.pooled_mix(RESULTS[::-1]), {"outage": 0.5, "billing": 0.5}, "the order of the rows changes only the order of the keys")
        for results in ([], [("A", "billing", 0, 0)]):
            with self.assertRaises(ValueError) as caught:
                practice_answer.pooled_mix(results)
            self.assertEqual(str(caught.exception), "there are no tickets to take a mix from")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# One row per prompt and slice"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def pooled_mix"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def by_slice"), segment(solution, first, "def overall"), "the practice runs on the same rows and the same mix")
        self.assertEqual(segment(starter, "def by_slice", "def pooled_mix"), segment(solution, "def by_slice", 'if __name__ == "__main__":'), "with the same by_slice and on_mix")


def six(value):
    return round(float(value), 6)


PROMPTS = ("A", "B")


def derive_trace():
    """Everything the animation needs, from the real functions: the rows, and
    for each prompt its overall accuracy, its accuracy in each slice, the
    share of each slice in the sample it was run on, and its accuracy on the
    common mix and on the pooled mix of the practice answer. Floats carry six
    decimals. The animation's JavaScript port must reproduce this exactly."""
    pooled = practice_answer.pooled_mix(RESULTS)
    prompts = []
    for name in PROMPTS:
        run_on = {}
        for prompt, part, hits, count in RESULTS:
            if prompt == name:
                run_on[part] = run_on.get(part, 0) + count
        total = sum(run_on.values())
        prompts.append({"name": name, "overall": six(overall(RESULTS, name)),
                        "slices": {part: six(rate) for part, rate in by_slice(RESULTS, name).items()},
                        "sample": {part: six(count / total) for part, count in run_on.items()}, "tickets": total,
                        "onMix": six(on_mix(RESULTS, name, MIX)), "onPooled": six(on_mix(RESULTS, name, pooled))})
    return {
        "rows": [list(row) for row in RESULTS],
        "mix": MIX,
        "prompts": prompts,
        "practice": {"pooled": {part: six(share) for part, share in pooled.items()}},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on results.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_results_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "results.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"results": [list(row) for row in RESULTS], "mix": MIX, "prompts": list(PROMPTS)})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        a, b = trace["prompts"]
        self.assertEqual((a["overall"], b["overall"]), (0.525, 0.675))
        self.assertEqual((a["slices"], b["slices"]), ({"billing": 0.9, "outage": 0.4}, {"billing": 0.8, "outage": 0.3}))
        self.assertEqual((a["sample"], b["sample"]), ({"billing": 0.25, "outage": 0.75}, {"billing": 0.75, "outage": 0.25}))
        self.assertEqual((a["onMix"], b["onMix"], a["onPooled"], b["onPooled"]), (0.7, 0.6, 0.65, 0.55))
        self.assertEqual(trace["practice"]["pooled"], {"billing": 0.5, "outage": 0.5})


if __name__ == "__main__":
    unittest.main()
