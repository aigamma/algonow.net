"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the log of the lesson and on small logs made for one purpose
each. The same functions on a seeded log, and the measurement of what each
fix gains, are in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from stage_split import practice_answer, starter
from stage_split.solution import LOG, as_shipped, by_the_rule, ceilings, stage, table

THREE = ["c1", "c2", "c3"]


def log_of(found_right, found_wrong, missed_right, missed_wrong):
    """A log with the given number of questions of each of the four kinds."""
    kinds = [("c1", True)] * found_right + [("c1", False)] * found_wrong + [("c9", True)] * missed_right + [("c9", False)] * missed_wrong
    return [(f"q{place}", gold, THREE, graded) for place, (gold, graded) in enumerate(kinds)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_log_of_twelve_questions(self):
        self.assertEqual([[name for name, gold, retrieved, graded in LOG], sorted({len(retrieved) for name, gold, retrieved, graded in LOG}), sorted({len(set(retrieved)) for name, gold, retrieved, graded in LOG}), sorted({type(graded) for name, gold, retrieved, graded in LOG}, key=str),
                          [name for name, gold, retrieved, graded in LOG if graded], [name for name, gold, retrieved, graded in LOG if gold in retrieved]],
                         [[f"q{number}" for number in range(1, 13)], [3], [3], [bool], ["q1", "q3", "q6", "q7", "q8", "q10", "q12"], ["q1", "q3", "q4", "q6", "q8", "q10", "q12"]],
                         "three different chunks for every question; q7 is right without its passage, and q4 is wrong with it")

    def test_the_python_constructs_do_what_the_page_says(self):
        counts = {(True, True): 0, (True, False): 0}
        counts[("c4" in ["c4", "c9"], 2 > 1)] += 1
        name, gold, retrieved, graded = LOG[1]
        self.assertEqual(["c7" in ["c1", "c3", "c8"], "c7" not in ["c1", "c3", "c8"], counts, [name, gold, retrieved, graded], None or "", "retriever" or "", f"{6 / 7:.0%}", f"{2 / 3:.0%}", f"{100 * (6 / 7 - 7 / 12):.0f}", " ".join(["c4", "c9", "c2"]),
                          f"{'q1':<9}|{'c4':<5}|", "q1     wrong   ".rstrip(), sum({"a": 2, "b": 3}.values()), None is None],
                         [False, True, {(True, True): 1, (True, False): 0}, ["q2", "c7", ["c1", "c3", "c8"], False], "", "retriever", "86%", "67%", "27", "c4 c9 c2", "q1       |c4   |", "q1     wrong", 5, True],
                         "a pair of two truth values is a key like any other; a line of four names takes a record apart; a percent in a format rounds to a whole percent")

    def test_as_shipped_one_number_for_the_whole_pipeline(self):
        self.assertEqual([as_shipped(LOG), as_shipped([]), as_shipped(log_of(2, 0, 1, 0)), as_shipped(log_of(0, 3, 0, 2))], [(7, 12), (0, 0), (3, 3), (0, 5)])

    def test_stage_names_the_stage_that_failed(self):
        self.assertEqual([stage("c7", ["c1", "c3", "c8"], False), stage("c11", ["c11", "c4", "c1"], False), stage("c4", ["c4", "c9", "c2"], True), stage("c13", ["c2", "c8", "c4"], True), stage("c2", ["c5", "c2", "c6"], False), stage("c2", ["c5", "c6", "c2"], False),
                          stage("c2", [], False), stage("c1", ["c11", "c12"], False), [stage(gold, retrieved, graded) for name, gold, retrieved, graded in LOG].count(None)],
                         ["retriever", "generator", None, None, "generator", "generator", "retriever", "retriever", 7],
                         "the passage counts wherever it stands among the chunks; c1 is not c11; a right answer has no failed stage, with the passage or without it")

    def test_by_the_rule_counts_the_wrong_answers_by_stage(self):
        self.assertEqual([by_the_rule(LOG), by_the_rule([]), by_the_rule(log_of(3, 0, 2, 0)), by_the_rule(log_of(1, 4, 0, 0)), by_the_rule(log_of(0, 0, 1, 6)), list(by_the_rule(LOG))],
                         [{"retriever": 4, "generator": 1}, {"retriever": 0, "generator": 0}, {"retriever": 0, "generator": 0}, {"retriever": 0, "generator": 4}, {"retriever": 6, "generator": 0}, ["retriever", "generator"]],
                         "a stage with no failure is in the result with a zero")

    def test_table_counts_every_question_under_two_answers(self):
        self.assertEqual([table(LOG), sum(table(LOG).values()), table([]), table(log_of(2, 3, 5, 7)), list(table(LOG))],
                         [{(True, True): 6, (True, False): 1, (False, True): 1, (False, False): 4}, 12, {(True, True): 0, (True, False): 0, (False, True): 0, (False, False): 0}, {(True, True): 2, (True, False): 3, (False, True): 5, (False, False): 7},
                          [(True, True), (True, False), (False, True), (False, False)]], "was the passage retrieved, and was the answer right: four counts, and every question is in one")

    def test_ceilings_say_what_a_perfect_stage_could_reach(self):
        retriever, generator = ceilings(table(LOG))
        self.assertEqual([round(retriever, 6), round(generator, 6), ceilings(table(log_of(0, 0, 1, 3))), ceilings(table(log_of(4, 0, 0, 0))), ceilings(table(log_of(3, 1, 0, 4))), ceilings(table(log_of(0, 2, 1, 1))), ceilings(table(log_of(1, 1, 2, 0)))],
                         [0.857143, 0.666667, (None, 0.25), (1.0, 1.0), (0.75, 0.5), (0.0, 0.75), (0.5, 1.0)],
                         "6 of 7 with the passage, and 7 with the passage plus 1 lucky one of 12; when nothing was retrieved there is no estimate for the retriever")

    def test_as_shipped_two_logs_with_the_same_number_need_different_work(self):
        other = log_of(2, 5, 5, 0)
        self.assertEqual([as_shipped(LOG), as_shipped(other), by_the_rule(LOG), by_the_rule(other)], [(7, 12), (7, 12), {"retriever": 4, "generator": 1}, {"retriever": 0, "generator": 5}],
                         "7 of 12 right both times: in one log 4 of 5 wrong answers had no passage, and in the other all 5 had it")

    def test_with_the_rule_the_retriever_has_more_to_gain(self):
        right, total = as_shipped(LOG)
        retriever, generator = ceilings(table(LOG))
        self.assertEqual([by_the_rule(LOG), sum(by_the_rule(LOG).values()) == total - right, round(100 * (retriever - right / total), 1), round(100 * (generator - right / total), 1)], [{"retriever": 4, "generator": 1}, True, 27.4, 8.3],
                         "4 of 5 wrong answers had no passage; a perfect retriever could gain about 27 points, and a perfect generator at most 8")

    def test_inputs_are_not_modified(self):
        before = [(name, gold, list(retrieved), graded) for name, gold, retrieved, graded in LOG]
        as_shipped(LOG)
        by_the_rule(LOG)
        ceilings(table(LOG))
        self.assertEqual(LOG, before)


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its stage replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def stage(gold, candidates, retrieved, graded):")
        end = source.index("def by_stage(log):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a candidate that was not kept failed at the cut; got retriever\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.by_stage(starter.LOG), [(name, gold, retrieved, graded) for name, gold, candidates, retrieved, graded in starter.LOG] == LOG, all(set(retrieved) <= set(candidates) and len(set(candidates)) == 6 for name, gold, candidates, retrieved, graded in starter.LOG)],
                         [{"retriever": 4, "generator": 1}, True, True], "the practice file has the log of the worked example, with the six candidates of every question; the three that were kept are among them")

    def test_starter_check_catches_the_two_names_changed_over(self):
        body = self.ANSWER.replace('return "candidates"', 'return "CUT"').replace('return "cut"', 'return "candidates"').replace('return "CUT"', 'return "cut"')
        self.assertEqual(self.first_line_of(body), "NOT OK: a candidate that was not kept failed at the cut; got candidates")

    def test_starter_check_catches_a_version_that_blames_the_cut_for_every_miss(self):
        body = self.ANSWER.replace('    if gold not in candidates:\n        return "candidates"\n', "")
        self.assertEqual(self.first_line_of(body), "NOT OK: a passage that was never a candidate: the candidates; got cut")

    def test_starter_check_catches_a_version_that_never_names_the_generator(self):
        body = self.ANSWER.replace('    if gold not in retrieved:\n        return "cut"\n    return "generator"', '    return "cut"')
        self.assertEqual(self.first_line_of(body), "NOT OK: a passage that was kept and a wrong answer: the generator; got cut")

    def test_starter_check_catches_a_step_named_for_a_right_answer(self):
        body = self.ANSWER.replace("    if graded:\n        return None\n", "")
        self.assertEqual(self.first_line_of(body), "NOT OK: a right answer has no failed step, whatever was retrieved; got ['cut', 'candidates']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def stage(gold, candidates, retrieved, graded):
    step = "generator"
    if gold not in retrieved:
        step = "cut"
    if gold not in candidates:
        step = "candidates"
    if graded:
        step = None
    return step'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_names_the_step_that_lost_the_passage(self):
        step = practice_answer.stage
        six = ["c1", "c3", "c8", "c7", "c5", "c14"]
        self.assertEqual([practice_answer.by_stage(practice_answer.LOG), [name for name, gold, candidates, retrieved, graded in practice_answer.LOG if step(gold, candidates, retrieved, graded) == "cut"],
                          [step(gold, candidates, retrieved, graded) for name, gold, candidates, retrieved, graded in practice_answer.LOG] == [("cut" if kind == "retriever" and name != "q5" else ("candidates" if kind == "retriever" else kind)) for name, kind in
                                                                                                                                                 [(name, stage(gold, retrieved, graded)) for name, gold, retrieved, graded in LOG]],
                          step("c7", six, six[:3], False), step("c9", six, six[:3], False), step("c3", six, six[:3], False), step("c9", [], [], False), practice_answer.by_stage([])],
                         [{"cut": 3, "candidates": 1, "generator": 1}, ["q2", "q9", "q11"], True, "cut", "candidates", "generator", "candidates", {}],
                         "of the 4 failures that the worked example gives to the retriever, 3 were lost at the cut and 1 was never a candidate; everything else is named as before")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def stage(gold, candidates, retrieved, graded):"))
        self.assertEqual(segment(answer, "def by_stage(log):"), segment(source, "def by_stage(log):"))
        self.assertIn('    if graded:\n        return None\n    if gold not in retrieved:\n        return "retriever"\n    return "generator"\n\n\ndef by_stage', source, "as shipped the practice file names the retriever for every miss")


class AnimationFixtures(unittest.TestCase):
    def test_log_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "log.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"log": [[name, gold, candidates, retrieved, graded] for name, gold, candidates, retrieved, graded in practice_answer.LOG]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["rows"][1], trace["rows"][6], [row["stage"] for row in trace["rows"]], trace["right"], trace["total"], trace["failed"], trace["counts"], trace["ceilings"], trace["practice"]],
                         [{"name": "q2", "gold": "c7", "retrieved": ["c1", "c3", "c8"], "graded": False, "found": False, "stage": "retriever"}, {"name": "q7", "gold": "c13", "retrieved": ["c2", "c8", "c4"], "graded": True, "found": False, "stage": None},
                          [None, "retriever", None, "generator", "retriever", None, None, None, "retriever", None, "retriever", None], 7, 12, {"retriever": 4, "generator": 1}, {"foundRight": 6, "foundWrong": 1, "missedRight": 1, "missedWrong": 4},
                          {"now": 0.583333, "retriever": 0.857143, "generator": 0.666667},
                          {"steps": [None, "cut", None, "generator", "candidates", None, None, None, "cut", None, "cut", None], "candidates": 1, "cut": 3, "generator": 1}])


if __name__ == "__main__":
    unittest.main()
