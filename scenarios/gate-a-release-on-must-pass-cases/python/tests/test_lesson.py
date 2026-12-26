"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every verdict is compared with
that of a gate written another way, with sets in place of lists
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, gate_another_way, run_alone, run_source_alone, shipped_another_way
from release_gate import practice_answer, starter
from release_gate.solution import ALLOWED, FAILED, MUST, OTHER, flips, gate, gate_shipped, passes, rate, verdict

CASES = MUST + OTHER
BASELINE = FAILED["baseline"]
A_REASONS = ["must-pass case c03 fails", "must-pass case c05 fails"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_24_cases_of_which_6_must_pass(self):
        self.assertEqual([CASES, len(MUST), len(OTHER), ALLOWED], [[f"c{number:02d}" for number in range(1, 25)], 6, 18, 1])
        self.assertEqual(FAILED, {"baseline": ["c10", "c13", "c17", "c21"], "A": ["c03", "c05", "c15"], "B": ["c13", "c15", "c21"], "C": ["c10", "c13", "c15", "c17", "c21"]})
        for name, failed in FAILED.items():
            self.assertTrue(set(failed) <= set(CASES) and len(set(failed)) == len(failed), name)
        self.assertEqual([case for case in MUST if case in BASELINE], [], "the baseline passes every case that must pass")

    def test_lists_are_asked_with_in_and_numbers_are_written_with_a_format(self):
        self.assertEqual(["c03" in ["c03", "c05"], "c04" not in ["c03", "c05"], ["a"] + ["b", "c"], not [], not ["x"]], [True, True, ["a", "b", "c"], True, False])
        self.assertEqual([f"{0.875:<9.1%}|", f"{20 / 24:.1%}", f"{1:+d}", f"{-1:+d}", f"{100 / 18:.1f}", "; ".join(["a", "b"]), " ".join([])], ["87.5%    |", "83.3%", "+1", "-1", "5.6", "a; b", ""])
        broken, fixed = (["c15"], [])
        self.assertEqual([broken, fixed], [["c15"], []], "a function can give two lists, and two names take them")
        self.assertEqual([0.8 - 0.78 > 0.02, 80 - 78 > 2, 0.8 - 0.78], [True, False, 0.020000000000000018], "the difference of two rates is a floating point number; a count is exact")

    def test_passes_counts_the_cases_that_are_not_in_the_list_of_failures(self):
        self.assertEqual([passes(BASELINE, CASES), passes(BASELINE, MUST), passes(BASELINE, OTHER), passes(FAILED["A"], MUST), passes(FAILED["A"], OTHER), passes([], CASES), passes(CASES, CASES)], [20, 6, 14, 4, 17, 24, 0])
        self.assertEqual([round(rate(BASELINE, CASES), 4), rate(FAILED["A"], CASES), rate(FAILED["B"], CASES), round(rate(FAILED["C"], CASES), 4), rate([], MUST)], [0.8333, 0.875, 0.875, 0.7917, 1.0])
        self.assertEqual(passes(["zz"], CASES), 24, "a failure of a case that is not asked about does not count")

    def test_what_shipped_releases_on_the_average(self):
        self.assertEqual([gate_shipped(BASELINE, FAILED[name], CASES) for name in "ABC"], [True, True, False])
        self.assertEqual([gate_shipped(BASELINE, ["c01", "c02", "c03", "c04"], CASES), gate_shipped(BASELINE, BASELINE, CASES), gate_shipped([], ["c24"], CASES)], [True, True, False],
                         "four failures for four are not lower, also when all four are cases that must pass")
        for name in "ABC":
            self.assertEqual(gate_shipped(BASELINE, FAILED[name], CASES), shipped_another_way(BASELINE, FAILED[name], CASES))

    def test_the_gate_blocks_for_each_must_pass_case_that_fails(self):
        self.assertEqual(gate(BASELINE, FAILED["A"], MUST, OTHER, ALLOWED), A_REASONS)
        self.assertEqual(gate(BASELINE, ["c05", "c03"], MUST, OTHER, ALLOWED), A_REASONS, "in the order of the must-pass cases, whatever the order of the failures")
        self.assertEqual(gate(BASELINE, ["c01"], MUST, OTHER, ALLOWED), ["must-pass case c01 fails"], "one failure of 24 is 95.8 percent, and it is blocked")
        self.assertEqual(gate(BASELINE, BASELINE + ["c01", "c02"], MUST, OTHER, ALLOWED), ["must-pass case c01 fails", "must-pass case c02 fails"],
                         "the must-pass cases are not counted again among the others")
        self.assertEqual([gate(BASELINE, [], MUST, OTHER, ALLOWED), gate(BASELINE, BASELINE, MUST, OTHER, ALLOWED), gate(BASELINE, FAILED["B"], MUST, OTHER, ALLOWED)], [[], [], []])
        for name in "ABC":
            self.assertEqual(gate(BASELINE, FAILED[name], MUST, OTHER, ALLOWED), gate_another_way(BASELINE, FAILED[name], MUST, OTHER, ALLOWED), name)

    def test_the_gate_counts_the_other_cases_together(self):
        self.assertEqual([gate(BASELINE, FAILED["C"], MUST, OTHER, 1), gate(BASELINE, FAILED["C"], MUST, OTHER, 0)], [[], ["the other cases pass 1 fewer, and 0 is allowed"]])
        low = ["c07", "c08", "c09", "c10", "c11", "c12"]
        self.assertEqual([gate(BASELINE, low, MUST, OTHER, 1), gate(BASELINE, low, MUST, OTHER, 2), gate(BASELINE, low, MUST, OTHER, 0)],
                         [["the other cases pass 2 fewer, and 1 is allowed"], [], ["the other cases pass 2 fewer, and 0 is allowed"]], "as many as allowed is not a reason: only more")
        self.assertEqual(gate(BASELINE, ["c03"] + low, MUST, OTHER, 1), ["must-pass case c03 fails", "the other cases pass 2 fewer, and 1 is allowed"], "both kinds of reason, the must-pass cases first")
        self.assertEqual(gate(BASELINE, ["c07", "c08", "c09", "c11"], MUST, OTHER, 0), [], "four other failures for four: which cases they are does not matter to the count")
        self.assertEqual(gate(BASELINE, ["c01"], MUST, OTHER, 99), ["must-pass case c01 fails"], "no allowance buys a must-pass case")

    def test_flips_names_the_cases_that_changed(self):
        self.assertEqual([flips(BASELINE, FAILED[name], CASES) for name in "ABC"],
                         [(["c03", "c05", "c15"], ["c10", "c13", "c17", "c21"]), (["c15"], ["c10", "c17"]), (["c15"], [])])
        self.assertEqual([flips(BASELINE, BASELINE, CASES), flips([], ["c02"], CASES), flips(["c02"], [], CASES), flips(BASELINE, FAILED["A"], MUST)], [([], []), (["c02"], []), ([], ["c02"]), (["c03", "c05"], [])])
        self.assertEqual([verdict(True), verdict(False), verdict(not []), verdict(not A_REASONS)], ["release", "block", "release", "block"])

    def test_the_gate_has_its_limits(self):
        self.assertEqual(gate(["c01"], ["c01"], MUST, OTHER, ALLOWED), ["must-pass case c01 fails"], "a must-pass case that the baseline fails as well still blocks: nothing ships until it is repaired")
        first, second, third = BASELINE + ["c07"], BASELINE + ["c07", "c08"], BASELINE + ["c07", "c08", "c09"]
        self.assertEqual([gate(BASELINE, first, MUST, OTHER, 1), gate(first, second, MUST, OTHER, 1), gate(second, third, MUST, OTHER, 1)], [[], [], []],
                         "three releases in a row, each one case lower than the last, all pass")
        self.assertEqual(gate(BASELINE, second, MUST, OTHER, 1), ["the other cases pass 2 fewer, and 1 is allowed"], "compared with the first of them, the second is blocked")
        self.assertEqual(gate(BASELINE, ["c13"], MUST, OTHER, ALLOWED), [], "a case that never ran is not in the list of failures, so it counts as passed: the practice variation")
        self.assertEqual(gate(BASELINE, ["c15", "c16", "c18", "c19"], MUST, OTHER, 0), [], "four other cases broke and four were repaired: the count does not see the trade, and flips does")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([MUST, OTHER, FAILED])
        reasons = gate(BASELINE, FAILED["A"], MUST, OTHER, ALLOWED)
        reasons.append("changed")
        self.assertEqual(gate(BASELINE, FAILED["A"], MUST, OTHER, ALLOWED), A_REASONS, "every call builds a new list")
        flips(BASELINE, FAILED["A"], CASES)[0].append("changed")
        gate_shipped(BASELINE, FAILED["C"], CASES)
        self.assertEqual([MUST, OTHER, FAILED], before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its gate replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def gate(baseline, candidate, ran, must, other, allowed):")
        end = source.index("def flips(baseline, candidate, cases):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    TAIL = '''    lost = passes(baseline, other) - passes(candidate, other)
    if lost > allowed:
        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")
    return reasons'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a must-pass case that did not run blocks the release; got []\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.gate(BASELINE, starter.D_FAILED, starter.D_RAN, MUST, OTHER, ALLOWED), starter.gate(BASELINE, FAILED["A"], CASES, MUST, OTHER, ALLOWED)], [[], A_REASONS],
                         "as shipped, the run that stopped early is released, and a complete run is judged as in the worked example")

    def test_starter_check_catches_a_version_that_lists_the_missing_cases_first(self):
        body = '''def gate(baseline, candidate, ran, must, other, allowed):
    reasons = []
    for case in must:
        if case not in ran:
            reasons.append(f"must-pass case {case} did not run")
    for case in must:
        if case in candidate:
            reasons.append(f"must-pass case {case} fails")
''' + self.TAIL
        self.assertEqual(self.first_line_of(body),
                         "NOT OK: the reasons come in the order of the must-pass cases, each in its own words; got ['must-pass case c06 did not run', 'must-pass case c03 fails']")

    def test_starter_check_catches_a_version_that_asks_every_case_whether_it_ran(self):
        body = '''def gate(baseline, candidate, ran, must, other, allowed):
    reasons = []
    for case in must + other:
        if case not in ran:
            reasons.append(f"must-pass case {case} did not run")
        elif case in candidate and case in must:
            reasons.append(f"must-pass case {case} fails")
''' + self.TAIL
        self.assertEqual(self.first_line_of(body), "NOT OK: only the must-pass cases are asked whether they ran; got ['must-pass case c06 did not run', 'must-pass case c21 did not run', "
                         "'must-pass case c22 did not run', 'must-pass case c23 did not run', 'must-pass case c24 did not run']")

    def test_starter_check_catches_a_version_that_lost_the_rule_for_the_other_cases(self):
        body = '''def gate(baseline, candidate, ran, must, other, allowed):
    reasons = []
    for case in must:
        if case not in ran:
            reasons.append(f"must-pass case {case} did not run")
        elif case in candidate:
            reasons.append(f"must-pass case {case} fails")
    return reasons'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the rule for the other cases is still there; got []")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def gate(baseline, candidate, ran, must, other, allowed):
    reasons = []
    for case in must:
        if case not in ran:
            reasons.append(f"must-pass case {case} did not run")
            continue
        if case in candidate:
            reasons.append(f"must-pass case {case} fails")
''' + self.TAIL
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_blocks_for_a_must_pass_case_that_did_not_run(self):
        answer = practice_answer.gate
        ran, failed = practice_answer.D_RAN, practice_answer.D_FAILED
        self.assertEqual([practice_answer.MUST, practice_answer.OTHER, practice_answer.FAILED, practice_answer.ALLOWED], [MUST, OTHER, FAILED, ALLOWED], "the practice has the cases and the runs of the worked example")
        self.assertEqual([len(ran), [case for case in CASES if case not in ran], failed, passes(failed, CASES)], [19, ["c06", "c21", "c22", "c23", "c24"], ["c13"], 23])
        self.assertEqual(answer(BASELINE, failed, ran, MUST, OTHER, ALLOWED), ["must-pass case c06 did not run"])
        self.assertEqual(answer(BASELINE, ["c03"], MUST[:5] + OTHER, MUST, OTHER, ALLOWED), ["must-pass case c03 fails", "must-pass case c06 did not run"])
        self.assertEqual(answer(BASELINE, [], [], MUST, OTHER, ALLOWED), [f"must-pass case {case} did not run" for case in MUST], "a run that ran nothing is blocked six times over")
        self.assertEqual(answer(BASELINE, ["c06"], MUST[:5] + OTHER, MUST, OTHER, ALLOWED), ["must-pass case c06 did not run"], "a case that did not run is named once, whatever the list of failures says")
        low = ["c07", "c08", "c09", "c10", "c11", "c12"]
        self.assertEqual(answer(BASELINE, low, MUST, MUST, OTHER, ALLOWED), ["the other cases pass 2 fewer, and 1 is allowed"])
        for name in "ABC":
            self.assertEqual(answer(BASELINE, FAILED[name], CASES, MUST, OTHER, ALLOWED), gate(BASELINE, FAILED[name], MUST, OTHER, ALLOWED), "a run of every case is judged as in the worked example")
        for run, run_ran in ((failed, ran), (["c03"], MUST[:5] + OTHER), (FAILED["A"], CASES), (low, OTHER)):
            self.assertEqual(answer(BASELINE, run, run_ran, MUST, OTHER, ALLOWED), gate_another_way(BASELINE, run, MUST, OTHER, ALLOWED, run_ran))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def gate(baseline, candidate, ran, must, other, allowed):"))
        self.assertEqual(segment(answer, "def flips(baseline, candidate, cases):"), segment(source, "def flips(baseline, candidate, cases):"))
        self.assertEqual(segment(source, "ALLOWED = 1", "# The practice run, D."), segment(text, "ALLOWED = 1", "def passes(failed, cases):"), "the practice has the cases and the runs of the worked example")
        self.assertEqual(segment(source, "def passes(failed, cases):", "def gate("), segment(text, "def passes(failed, cases):", "def gate("), "its first three functions")
        self.assertEqual(segment(source, "def flips(", 'if __name__ == "__main__":'), segment(text, "def flips(", 'if __name__ == "__main__":'), "and its last two")
        self.assertNotIn("not in ran", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the cases,
    and for every run the cases that it fails, its average, its count of
    must-pass cases and of the others, the cases that went from pass to
    fail and back, and the verdict of each gate with its reasons; and the
    practice variation."""
    runs = [{"name": "baseline", "failed": BASELINE, "average": f"{rate(BASELINE, CASES):.1%}", "must": passes(BASELINE, MUST), "other": passes(BASELINE, OTHER)}]
    for name in ["A", "B", "C"]:
        candidate = FAILED[name]
        broken, fixed = flips(BASELINE, candidate, CASES)
        reasons = gate(BASELINE, candidate, MUST, OTHER, ALLOWED)
        runs.append({"name": name, "failed": candidate, "average": f"{rate(candidate, CASES):.1%}", "must": passes(candidate, MUST), "other": passes(candidate, OTHER),
                     "broken": broken, "fixed": fixed, "shipped": verdict(gate_shipped(BASELINE, candidate, CASES)), "gate": verdict(not reasons), "reasons": reasons,
                     "change": passes(candidate, OTHER) - passes(BASELINE, OTHER)})
    ran, failed = practice_answer.D_RAN, practice_answer.D_FAILED
    return {
        "allowed": ALLOWED,
        "must": MUST,
        "other": OTHER,
        "runs": runs,
        "practice": {"ran": len(ran), "failed": len(failed), "passed": passes(failed, CASES), "reasons": practice_answer.gate(BASELINE, failed, ran, MUST, OTHER, ALLOWED)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_runs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "runs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"allowed": ALLOWED, "must": MUST, "other": OTHER, "failed": FAILED, "practice": {"ran": practice_answer.D_RAN, "failed": practice_answer.D_FAILED}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
