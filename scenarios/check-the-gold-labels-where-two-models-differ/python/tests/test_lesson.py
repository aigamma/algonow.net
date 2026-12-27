"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve cases of the lesson and on small inputs made for one
purpose each. The same functions on 2,000 seeded test cases are measured
in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, off_gold, run_alone, run_source_alone
from trace_support import derive_trace
from gold_audit import practice_answer, starter
from gold_audit.solution import CASES, checked, differing, score

GOLD = dict((row[0], row[1]) for row in CASES)
OLD = dict((row[0], row[2]) for row in CASES)
NEW = dict((row[0], row[3]) for row in CASES)
PERSON = dict((row[0], row[4]) for row in CASES)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_cases_whose_wrong_gold_labels_are_answers_of_the_old_model(self):
        wrong = [case for case in GOLD if GOLD[case] != PERSON[case]]
        self.assertEqual([len(CASES), len(GOLD), sorted(set(GOLD.values())), wrong, [GOLD[case] == OLD[case] for case in wrong], [case for case in GOLD if OLD[case] != PERSON[case]], [case for case in GOLD if NEW[case] != PERSON[case]],
                          [len(row) for row in CASES] == [5] * 12],
                         [12, 12, ["billing", "login", "shipping"], ["c03", "c06", "c09"], [True, True, True], ["c03", "c06", "c09", "c12"], ["c09", "c11"], True],
                         "twelve cases with three labels; three gold labels are wrong, and each of them is the answer of the old model; by what the person says the old model is wrong four times and the new one twice")

    def test_the_python_constructs_do_what_the_page_says(self):
        filled = {}
        for name, first, second in [("a", 1, 2), ("b", 3, 4)]:
            filled[name] = first + second
        copy = dict(filled)
        copy["a"] = 0

        def two():
            return {"x": 1}, ["x"]

        table, names = two()
        self.assertEqual([filled, copy, list(filled), [key for key in filled], "a" in filled, "a" in ["a", "b"], "z" in ["a", "b"], table, names, 1 != 2, "billing" != "billing", f"{'wrong' if 1 != 2 else 'right'}"],
                         [{"a": 3, "b": 7}, {"a": 0, "b": 7}, ["a", "b"], ["a", "b"], True, True, False, {"x": 1}, ["x"], True, False, "wrong"],
                         "a for line takes a tuple apart; dict makes a copy that can be changed without changing the first; a loop over a dictionary gives its keys in the order they were put in; a function gives two results; != is true when two values differ")

    def test_score_counts_the_answers_that_are_the_gold_label(self):
        self.assertEqual([score(OLD, GOLD), score(NEW, GOLD), score(OLD, PERSON), score(NEW, PERSON), score(GOLD, GOLD), score({}, {}), score({"a": "x", "b": "y"}, {"a": "x"}), score(GOLD, PERSON)], [11, 9, 8, 10, 12, 0, 1, 9],
                         "on the gold labels as they are the old model has 11 of 12 and the new one 9; by what the person says they have 8 and 10; only the cases of the gold labels are counted")

    def test_differing_lists_the_cases_where_the_two_models_give_different_answers(self):
        self.assertEqual([differing(OLD, NEW), differing(NEW, OLD), differing(OLD, OLD), differing({}, {}), differing({"a": "x", "b": "y"}, {"a": "x", "b": "z"}), [OLD[case] for case in differing(OLD, NEW)], [NEW[case] for case in differing(OLD, NEW)]],
                         [["c03", "c06", "c11", "c12"], ["c03", "c06", "c11", "c12"], [], [], ["b"], ["billing", "login", "login", "login"], ["shipping", "shipping", "billing", "shipping"]],
                         "four cases, in the order of the cases, whichever model is named first; the gold labels are not looked at")

    def test_checked_corrects_a_copy_and_says_which_cases_changed(self):
        fixed, changed = checked(GOLD, ["c03", "c06", "c11", "c12"], PERSON)
        self.assertEqual([changed, [fixed[case] for case in ("c03", "c06", "c11", "c12", "c09")], GOLD["c03"], fixed is GOLD, checked(GOLD, [], PERSON), checked(GOLD, ["c09"], PERSON)[1], checked(GOLD, ["c06", "c03"], PERSON)[1], len(fixed)],
                         [["c03", "c06"], ["shipping", "shipping", "login", "shipping", "billing"], "billing", False, (GOLD, []), ["c09"], ["c06", "c03"], 12],
                         "two of the four labels are corrected in a copy; the gold labels that were given are as they were; a case that is not in the list is not looked at, so the wrong label of c09 stays")

    def test_as_shipped_the_old_model_is_ahead_and_with_the_rule_the_new_one(self):
        fixed, changed = checked(GOLD, differing(OLD, NEW), PERSON)
        self.assertEqual([score(OLD, GOLD) - score(NEW, GOLD), score(NEW, fixed) - score(OLD, fixed), score(OLD, fixed), score(NEW, fixed), len(differing(OLD, NEW)), len(changed)], [2, 2, 9, 11, 4, 2],
                         "as shipped the old model is 2 cases ahead; after a person has looked at 4 cases and changed 2 labels, the new model is 2 ahead")

    def test_the_difference_after_the_check_is_the_true_one_and_each_score_is_one_too_high(self):
        fixed, changed = checked(GOLD, differing(OLD, NEW), PERSON)
        left = [case for case in GOLD if fixed[case] != PERSON[case]]
        self.assertEqual([score(NEW, fixed) - score(OLD, fixed), score(NEW, PERSON) - score(OLD, PERSON), left, OLD["c09"] == NEW["c09"] == GOLD["c09"], score(OLD, fixed) - score(OLD, PERSON), score(NEW, fixed) - score(NEW, PERSON)], [2, 2, ["c09"], True, 1, 1],
                         "the difference is the one by what the person says about every case; one wrong label is left, on which both models give the answer of the gold label, and it adds one to each score")

    def test_checking_only_where_the_old_model_and_the_gold_label_differ_changes_nothing(self):
        fixed, changed = checked(GOLD, off_gold(GOLD, OLD), PERSON)
        both, moved = checked(GOLD, off_gold(GOLD, OLD, NEW), PERSON)
        self.assertEqual([off_gold(GOLD, OLD), changed, score(OLD, fixed), score(NEW, fixed), off_gold(GOLD, OLD, NEW), moved, score(OLD, both), score(NEW, both)], [["c12"], [], 11, 9, ["c03", "c06", "c11", "c12"], ["c03", "c06"], 9, 11],
                         "the one case where the old model and the gold label differ has a right label, so a check of those cases changes nothing; here the cases where either model and the gold label differ are the four of the rule")

    def test_inputs_are_not_modified(self):
        gold, old, new, person = dict(GOLD), dict(OLD), dict(NEW), dict(PERSON)
        cases = differing(old, new)
        listed = list(cases)
        checked(gold, cases, person)
        score(old, gold)
        self.assertEqual([gold, old, new, person, cases], [GOLD, OLD, NEW, PERSON, listed])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its to_check replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def to_check(old, new):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: of the cases on which the models agree, c01, c05, c09 are checked; this list has none\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.to_check(OLD, NEW), differing(OLD, NEW), "as shipped the practice file checks the cases of the worked example")

    def test_starter_check_catches_a_version_that_takes_every_third_case_of_all(self):
        body = self.ANSWER.replace("        else:\n            if agreed % 3 == 0:\n                cases.append(case)\n            agreed += 1\n", "        elif agreed % 3 == 0:\n            cases.append(case)\n        agreed += 1\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: of the cases on which the models agree, c01, c05, c09 are checked; this list has c01, c04, c07, c10",
                         "the count has to go on only with the cases on which the models agree")

    def test_starter_check_catches_a_version_with_another_step_or_another_start(self):
        self.assertEqual([self.first_line_of(self.ANSWER.replace("if agreed % 3 == 0:", "if agreed % 3 == 1:")), self.first_line_of(self.ANSWER.replace("if agreed % 3 == 0:", "if agreed % 2 == 0:"))],
                         ["NOT OK: of the cases on which the models agree, c01, c05, c09 are checked; this list has c02, c07, c10", "NOT OK: of the cases on which the models agree, c01, c05, c09 are checked; this list has c01, c04, c07, c09"])

    def test_starter_check_catches_a_version_that_checks_every_case(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("            agreed += 1\n", "")), "NOT OK: of the cases on which the models agree, c01, c05, c09 are checked; this list has c01, c02, c04, c05, c07, c08, c09, c10",
                         "a count that never goes on takes every case, and a person has to look at all twelve")

    def test_starter_check_catches_a_version_that_leaves_out_the_cases_where_the_models_differ(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        if old[case] != new[case]:\n            cases.append(case)\n        else:\n", "        if old[case] == new[case]:\n")), "NOT OK: every case where the models differ is checked, and c03 is not")

    def test_starter_check_catches_a_version_that_lists_a_case_twice(self):
        body = self.ANSWER.replace("    return cases", "    return cases + cases[:1]")
        self.assertEqual(self.first_line_of(body), "NOT OK: the list has 8 entries for 7 cases")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def to_check(old, new):
    apart, same = [], []
    for case in old:
        if old[case] != new[case]:
            apart.append(case)
        else:
            same.append(case)
    return apart + same[::3]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "two lists and a slice with a step give the same cases in another order, and the same result")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_also_checks_every_third_case_on_which_the_models_agree(self):
        module = practice_answer
        cases = module.to_check(OLD, NEW)
        fixed, changed = module.checked(GOLD, cases, PERSON)
        self.assertEqual([cases, changed, module.score(OLD, fixed), module.score(NEW, fixed), [case for case in GOLD if fixed[case] != PERSON[case]], module.to_check({}, {}), module.to_check({"a": "x", "b": "y", "c": "z"}, {"a": "x", "b": "y", "c": "z"}),
                          module.to_check({"a": "x", "b": "y", "c": "z"}, {"a": "q", "b": "y", "c": "z"}), module.to_check(dict((name, "x") for name in "abcdefg"), dict((name, "q" if name == "b" else "x") for name in "abcdefg"))],
                         [["c01", "c03", "c05", "c06", "c09", "c11", "c12"], ["c03", "c06", "c09"], 8, 10, [], [], ["a"], ["a", "b"], ["a", "b", "e"]],
                         "seven cases in the order of the cases; the sample finds the wrong label of c09, and then no wrong label is left: both scores are the ones by what the person says. "
                         "Of six cases on which the models agree, the first and the fourth are taken, wherever the case stands on which they differ")
        old, new = dict(OLD), dict(NEW)
        module.to_check(old, new)
        self.assertEqual([old, new], [OLD, NEW])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def to_check(old, new):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        for module in (starter, practice_answer):
            fixed, changed = module.checked(GOLD, ["c03", "c09"], PERSON)
            self.assertEqual([module.CASES, module.SAMPLE, module.score(OLD, GOLD), module.score(NEW, PERSON), changed, fixed["c09"], GOLD["c09"]], [CASES, ["c01", "c05", "c09"], 11, 10, ["c03", "c09"], "shipping", "billing"],
                             "the practice file has the cases, score, and checked of the worked example")


class AnimationFixtures(unittest.TestCase):
    def test_cases_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "cases.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"cases": [list(row) for row in CASES], "sample": list(starter.SAMPLE)})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["shipped"], trace["rule"]["cases"], trace["rule"]["changed"], trace["rule"]["old"], trace["rule"]["new"], trace["rule"]["fixed"][2], trace["rule"]["fixed"][8], trace["truth"], trace["practice"]["shipped"]["cases"], trace["practice"]["answer"]],
                         [{"old": 11, "new": 9}, ["c03", "c06", "c11", "c12"], ["c03", "c06"], 9, 11, "shipping", "billing", {"old": 8, "new": 10, "left": ["c09"]}, ["c03", "c06", "c11", "c12"],
                          {"cases": ["c01", "c03", "c05", "c06", "c09", "c11", "c12"], "changed": ["c03", "c06", "c09"], "old": 8, "new": 10}])


if __name__ == "__main__":
    unittest.main()
