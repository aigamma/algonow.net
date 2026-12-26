"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every verdict about a text is
compared with a scan of its brackets and quotes, where the lesson parses
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, closed, expected, run_alone, run_source_alone
from finished_outputs import practice_answer
from finished_outputs.solution import LIMIT, OUTPUTS, WHY, by_reason, mean_words, problem, split


def said(text, finish="stop"):
    return problem({"finish": finish, "text": text})


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_seven_outputs_of_a_teacher_with_a_limit_of_32_tokens(self):
        self.assertEqual((LIMIT, [output["id"] for output in OUTPUTS]), (32, ["t1", "t2", "t3", "t4", "t5", "t6", "t7"]))
        self.assertEqual([output["finish"] for output in OUTPUTS], ["stop", "length", "stop", "stop", "length", "stop", "filtered"])
        for output in OUTPUTS:
            self.assertEqual(sorted(output), ["finish", "id", "text", "tokens", "words"])
            self.assertEqual(output["tokens"] == LIMIT, output["finish"] == "length", "an output has as many tokens as the limit exactly when it ran into it")
            self.assertLess(abs(len(output["text"]) / 4 - output["tokens"]), 1, "about four characters to a token")
        self.assertEqual(sorted(WHY), ["broken", "filtered", "length"])

    def test_the_verdict_for_each_of_the_seven_outputs(self):
        self.assertEqual([problem(output) for output in OUTPUTS], [None, "length", None, None, "length", "broken", "filtered"])
        for output in OUTPUTS:
            fine = output["finish"] == "stop" and closed(output["text"])
            self.assertEqual(problem(output) is None, fine, output["id"])

    def test_an_output_the_teacher_did_not_finish_is_dropped_whatever_its_text(self):
        self.assertEqual(said("{}", "length"), "length", "a complete text does not help: the teacher did not say that it was done")
        self.assertEqual((said("{}", "filtered"), said("{}", "error"), said("{}", "tool_calls")), ("filtered", "error", "tool_calls"), "a reason the lesson has not heard of is still a reason")
        self.assertEqual(said("{}", ""), "", "an empty reason is not the reason stop")
        self.assertIsNotNone(said("{}", ""), "and an empty reason is not None")
        self.assertEqual(said("{}", "STOP"), "STOP")

    def test_the_text_has_to_be_a_complete_json_object_also_when_the_teacher_said_stop(self):
        for text in ('{}', '{"a": 1}\n', ' {"a": {"b": [1, 2]}} ', '{"a": "}"}', '{"a": "\\""}', '{"summary": "naïve"}'):
            self.assertIsNone(said(text), text)
            self.assertTrue(closed(text))
        for text in ('', '{"category": "access", "summary": "a new admin can', 'Here it is: {"a": 1}', '{"a": 1} and more', "{'a': 1}", '{"a": 1,}', '{"a": 1'):
            self.assertEqual(said(text), "broken", text)
        for text in ('[1, 2]', '12', '"text"', 'null', 'true'):
            self.assertEqual(said(text), "broken", f"{text} is complete JSON, and not an object")

    def test_every_way_of_cutting_a_finished_answer_short_is_caught(self):
        kept, _ = split(OUTPUTS)
        cuts = 0
        for output in kept:
            text = output["text"]
            self.assertIsNone(said(text))
            for length in range(len(text)):
                self.assertEqual(said(text[:length]), "broken", text[:length])
                self.assertFalse(closed(text[:length]))
                cuts += 1
        self.assertEqual(cuts, 87 + 91 + 98)

    def test_split_keeps_three_outputs_and_says_what_is_wrong_with_the_other_four(self):
        kept, dropped = split(OUTPUTS)
        self.assertEqual([output["id"] for output in kept], ["t1", "t3", "t4"])
        self.assertEqual(dropped, [("t2", "length"), ("t5", "length"), ("t6", "broken"), ("t7", "filtered")])
        self.assertTrue(all(output is OUTPUTS[index] for output, index in zip(kept, (0, 2, 3))), "the kept outputs are the outputs themselves, not copies")
        self.assertEqual(len(kept) + len(dropped), len(OUTPUTS))
        self.assertEqual(split([]), ([], []))
        self.assertEqual(dict(dropped), {"t2": "length", "t5": "length", "t6": "broken", "t7": "filtered"})

    def test_as_shipped_four_of_the_seven_training_targets_are_not_finished_answers(self):
        targets = [output["text"] for output in OUTPUTS]
        self.assertEqual(len(targets), 7)
        self.assertEqual(sum(1 for text in targets if not closed(text)), 4)
        self.assertEqual([text[-18:] for text in targets if not closed(text)], ["he status page was", "cted invoice and a", ': "a new admin can', ""])
        self.assertEqual([text[-2:] for text in targets if closed(text)], ['"}'] * 3, "a finished answer ends with a quote and a brace")

    def test_the_dropped_outputs_counted_by_reason(self):
        _, dropped = split(OUTPUTS)
        self.assertEqual(by_reason(dropped), {"length": 2, "broken": 1, "filtered": 1})
        self.assertEqual(list(by_reason(dropped)), ["length", "broken", "filtered"], "in the order in which a reason first came up")
        self.assertEqual((by_reason([]), by_reason([("x", "odd"), ("y", ""), ("z", "odd")])), ({}, {"odd": 2, "": 1}))
        self.assertEqual(sum(by_reason(dropped).values()), len(dropped))

    def test_the_mean_length_of_tickets_and_its_refusal_of_no_outputs(self):
        kept, _ = split(OUTPUTS)
        cut = [output for output in OUTPUTS if output["finish"] == "length"]
        self.assertEqual((mean_words(kept), mean_words(cut), mean_words(OUTPUTS[:1])), (45.0, 196.0, 38.0))
        self.assertAlmostEqual(mean_words(OUTPUTS), 632 / 7)
        with self.assertRaisesRegex(ValueError, r"^there are no outputs to take a mean of$"):
            mean_words([])

    def test_a_reason_that_has_no_sentence_is_printed_as_it_is(self):
        source = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        old = '    {"id": "t7", "finish": "filtered", "tokens": 0, "words": 64, "text": ""},\n'
        self.assertEqual(source.count(old), 1)
        result = run_source_alone(source.replace(old, old + '    {"id": "t8", "finish": "timeout", "tokens": 3, "words": 50, "text": "{\\"categ"},\n'))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertRegex(result.stdout, r't8  timeout +3  \{"categ +dropped: timeout\n')
        self.assertIn("dropped: 1, timeout\n", result.stdout)
        self.assertIn("as shipped, all 8 outputs were training targets, and 5 of them were not finished answers\n", result.stdout)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(OUTPUTS)
        kept, dropped = split(OUTPUTS)
        pairs = list(dropped)
        by_reason(dropped)
        mean_words(kept)
        for output in OUTPUTS:
            problem(output)
        practice_answer.to_send_again(OUTPUTS)
        self.assertEqual((OUTPUTS, dropped), (before, pairs))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its to_send_again replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def to_send_again(outputs):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: t2 and t5 ran into the limit, and are worth a second try with a higher one; got nothing\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_stops_at_the_first_output_it_finds(self):
        first_only = '''def to_send_again(outputs):
    for output in outputs:
        if problem(output) == "length":
            return [output["id"]]
    return []'''
        self.assertEqual(self.first_line_of(first_only), "NOT OK: t2 and t5 ran into the limit, and are worth a second try with a higher one; got t2")

    def test_starter_check_catches_a_version_that_sends_everything_that_was_dropped(self):
        everything = '''def to_send_again(outputs):
    again = []
    for output in outputs:
        if problem(output) is not None:
            again.append(output["id"])
    return again'''
        self.assertEqual(self.first_line_of(everything), "NOT OK: t7 was stopped by a filter, which would stop it again; it is not sent again")

    def test_starter_check_catches_a_version_that_looks_at_the_finish_reason_only(self):
        reason_only = '''def to_send_again(outputs):
    again = []
    for output in outputs:
        if output["finish"] == "length":
            again.append(output["id"])
    return again'''
        self.assertEqual(self.first_line_of(reason_only), "NOT OK: t6 broke off although the teacher said it was done; it is worth a second try")

    def test_starter_check_catches_a_version_that_sends_everything_but_the_filtered(self):
        all_but = '''def to_send_again(outputs):
    again = []
    for output in outputs:
        if problem(output) != "filtered":
            again.append(output["id"])
    return again'''
        self.assertEqual(self.first_line_of(all_but), "NOT OK: an output that is fine is not sent again; got t1 t2 t3 t4 t5 t6")

    def test_a_version_that_tests_membership_in_a_tuple_also_prints_the_expected_output(self):
        other = '''def to_send_again(outputs):
    again = []
    for output in outputs:
        if problem(output) in ("length", "broken"):
            again.append(output["id"])
    return again'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_lists_what_is_worth_a_second_try(self):
        again = practice_answer.to_send_again
        self.assertEqual(again(OUTPUTS), ["t2", "t5", "t6"])
        self.assertEqual(again([]), [])
        odd = [{"id": "a", "finish": "error", "text": "{}"}, {"id": "b", "finish": "", "text": "{}"}, {"id": "c", "finish": "stop", "text": "{}"},
               {"id": "d", "finish": "length", "text": "{}"}, {"id": "e", "finish": "stop", "text": "12"}]
        self.assertEqual(again(odd), ["d", "e"], "a reason the lesson has not heard of is not sent again without a look")
        self.assertEqual(practice_answer.problem(OUTPUTS[5]), problem(OUTPUTS[5]))

    def test_two_reasons_need_two_comparisons(self):
        for why in (None, "filtered", "length", "broken", ""):
            self.assertTrue(why == "length" or "broken", "a text that is not empty counts as true, so this form is true for every reason")
            self.assertEqual(bool(why == "length" or why == "broken"), why in ("length", "broken"))
        self.assertEqual((None == "length" or "broken"), "broken")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import json"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def to_send_again(outputs):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "LIMIT = 32", "def to_send_again(outputs):"), segment(text, "LIMIT = 32", "def split("), "the practice has the outputs and the problem function of the worked example")


def derive_trace():
    """Everything the animation needs, from the real functions: for every
    output its reason for ending, its tokens, the words of its ticket, the
    end of its text, what is wrong with it and the sentence for that, and
    whether the practice answer sends it again, then the ids that are kept,
    the counts by reason, the two mean lengths, and the two lists of the
    practice variation. The animation's JavaScript port must reproduce this
    exactly."""
    kept, dropped = split(OUTPUTS)
    again = practice_answer.to_send_again(OUTPUTS)
    reasons = dict(dropped)
    return {
        "limit": LIMIT,
        "outputs": [{"id": output["id"], "finish": output["finish"], "tokens": output["tokens"], "words": output["words"], "tail": output["text"][-18:],
                     "problem": reasons.get(output["id"]), "why": None if output["id"] not in reasons else WHY.get(reasons[output["id"]], reasons[output["id"]]),
                     "again": output["id"] in again} for output in OUTPUTS],
        "kept": [output["id"] for output in kept],
        "reasons": [{"problem": why, "why": WHY.get(why, why), "count": count} for why, count in by_reason(dropped).items()],
        "meanKept": f"{mean_words(kept):.0f}",
        "meanCut": f"{mean_words([output for output in OUTPUTS if output['finish'] == 'length']):.0f}",
        "again": again,
        "forGood": [name for name, _ in dropped if name not in again],
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on outputs.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_outputs_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"limit": LIMIT, "why": WHY, "outputs": OUTPUTS})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual((trace["kept"], trace["again"], trace["forGood"], trace["meanKept"], trace["meanCut"]), (["t1", "t3", "t4"], ["t2", "t5", "t6"], ["t7"], "45", "196"))
        self.assertEqual(trace["reasons"], [{"problem": "length", "why": "cut off at the limit of 32 tokens", "count": 2},
                                            {"problem": "broken", "why": "the text is not a complete JSON object", "count": 1},
                                            {"problem": "filtered", "why": "stopped by a filter", "count": 1}])
        self.assertEqual([entry["tail"] for entry in trace["outputs"]], ['efund one charge"}', "he status page was", 'end a reset link"}', 'he March invoice"}', "cted invoice and a", ': "a new admin can', ""])
        self.assertEqual([entry["problem"] for entry in trace["outputs"]], [None, "length", None, None, "length", "broken", "filtered"])


if __name__ == "__main__":
    unittest.main()
