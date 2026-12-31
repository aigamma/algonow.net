"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every verdict about a text is
compared with a scan of its brackets and quotes, where the lesson parses
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import re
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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: for every
    output its reason for ending, its tokens, the words of its ticket, the
    end of its text, what is wrong with it and the sentence for that, and
    whether the practice answer sends it again, then the ids that are kept,
    the counts by reason, the two mean lengths, and the two lists of the
    practice variation. The lesson's outputs by default, or any input of the
    same fields (a limit, its sentences and the outputs), as the figure's
    further inputs are. The animation's JavaScript port must reproduce this
    exactly."""
    if data is None:
        data = {"limit": LIMIT, "why": WHY, "outputs": OUTPUTS}
    outputs, limit, why = data["outputs"], data["limit"], data["why"]
    kept, dropped = split(outputs)
    again = practice_answer.to_send_again(outputs)
    reasons = dict(dropped)
    return {
        "limit": limit,
        "outputs": [{"id": output["id"], "finish": output["finish"], "tokens": output["tokens"], "words": output["words"], "tail": output["text"][-18:],
                     "problem": reasons.get(output["id"]), "why": None if output["id"] not in reasons else why.get(reasons[output["id"]], reasons[output["id"]]),
                     "again": output["id"] in again} for output in outputs],
        "kept": [output["id"] for output in kept],
        "reasons": [{"problem": code, "why": why.get(code, code), "count": count} for code, count in by_reason(dropped).items()],
        "meanKept": f"{mean_words(kept):.0f}",
        "meanCut": f"{mean_words([output for output in outputs if output['finish'] == 'length']):.0f}",
        "again": again,
        "forGood": [name for name, _ in dropped if name not in again],
    }


# The limits of the figure (finishedOutputsModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any teacher run whose captions it cannot state truthfully or whose picture it cannot hold.
PREFIX = "these outputs cannot be drawn truthfully: "
FIELDS = ["limit", "why", "outputs"]
OUTPUT_FIELDS = ["id", "finish", "tokens", "words", "text"]
FINISHES = ["stop", "length", "filtered"]
LIMIT_MIN = 2
LIMIT_MAX = 9999
ROWS_MAX = 7
AGAIN_MAX = 3
PACE = 60
SAFE = 2 ** 53 - 1
ID = re.compile(r"[a-z][1-9]")
PRINTABLE = re.compile(r"[\x20-\x7e]*")
# Where the figure draws the bar of the tickets cut off: from 190 px, 2 px a word, its label 8 px after it at 0.6 em a
# character of 10.5 px, by the margin of the left on a canvas 900 px wide.
WORDS_X, WORD_PX, CANVAS_W, LEFT = 190, 2, 900, 28
DURATION = {"intro": 4.4, "shipped": 4.2, "reason": 4.4, "text": 4.6, "kept": 4.0, "bias": 4.4, "practice": 4.4}
LIMITS = ["fields", "limit", "sentences", "outputs", "output fields", "ids", "same ids", "finish", "text", "shape", "tokens", "words",
          "broken", "filtered", "cut", "again", "kept", "longer", "label", "half", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "6 outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was 24 tokens, and 2 outputs ran into it.",
        "As shipped, every output became a training target. Look at how the texts end: 4 of the 6 are not finished answers.",
        "First, the reason for ending. Only stop means that the teacher was done. 2 outputs ran into the limit, and 1 was stopped by a filter.",
        "Then the text itself. d4 says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.",
        "2 of 6 outputs are kept, and the other 4 are counted by what was wrong with them.",
        "Dropping is not neutral. The tickets of the outputs that were cut off have 151 words on average, and those of the kept outputs 41. The student would never see a long ticket.",
        "Practice variation: list what is worth a second try. d1, d4, and d6 go to the teacher again, the ones that were cut off with a higher limit. d3 would be stopped by the filter again, and is dropped for good.",
    ],
    [
        "7 outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was 40 tokens, and 2 outputs ran into it.",
        "As shipped, every output became a training target. Look at how the texts end: 4 of the 7 are not finished answers.",
        "First, the reason for ending. Only stop means that the teacher was done. 2 outputs ran into the limit, and 1 was stopped by a filter.",
        "Then the text itself. a2 says stop, and its text breaks off: it is not a complete JSON object. The reason for ending is needed, and it is not enough.",
        "3 of 7 outputs are kept, and the other 4 are counted by what was wrong with them.",
        "Dropping is not neutral. The tickets of the outputs that were cut off have 219 words on average, and those of the kept outputs 48. The student would never see a long ticket.",
        "Practice variation: list what is worth a second try. a2, a3, and a7 go to the teacher again, the ones that were cut off with a higher limit. a5 would be stopped by the filter again, and is dropped for good.",
    ],
]


def is_int(value):
    """A whole number as JavaScript reads JSON: 5.0 is the number 5, and true is not a number."""
    return (isinstance(value, int) and not isinstance(value, bool)) or (isinstance(value, float) and value.is_integer())


def normalized(value):
    """The input as JavaScript reads it: a number written 5.0 is the number 5."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, list):
        return [normalized(item) for item in value]
    if isinstance(value, dict):
        return {key: normalized(item) for key, item in value.items()}
    return value


def within(value, least, most):
    """A whole number from least to most that JavaScript holds exactly, as Number.isSafeInteger says."""
    return is_int(value) and -SAFE <= value <= SAFE and least <= value <= most


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def sentences_for(limit):
    """The sentences of the lesson, the first of which names the limit."""
    return {"length": f"cut off at the limit of {limit} tokens", "filtered": WHY["filtered"], "broken": WHY["broken"]}


# How a text reads as an answer the teacher writes, a flat JSON object of string values, as the model's shapeOf reads
# it: each state takes one character to the next, or to None.
STEP = {
    "start": lambda char: "open" if char == "{" else None,
    "open": lambda char: "key" if char == '"' else None,
    "key": lambda char: "name" if re.fullmatch(r"[a-z_]", char) else None,
    "name": lambda char: "name" if re.fullmatch(r"[a-z_]", char) else ("named" if char == '"' else None),
    "named": lambda char: "colon" if char == ":" else None,
    "colon": lambda char: "value" if char == " " else None,
    "value": lambda char: "string" if char == '"' else None,
    "string": lambda char: "said" if char == '"' else (None if char == "\\" else "string"),
    "said": lambda char: "comma" if char == "," else ("end" if char == "}" else None),
    "comma": lambda char: "open" if char == " " else None,
    "end": lambda char: None,
}
SHAPES = {"stop": ["complete", "cut"], "length": ["cut"], "filtered": ["empty"]}


def shape_of(text):
    """complete when the object closes, cut when the text stops before it does, empty, or None when it is none of these."""
    if text == "":
        return "empty"
    state = "start"
    for char in text:
        state = STEP[state](char)
        if state is None:
            return None
    return "complete" if state == "end" else "cut"


def listed(items):
    """Items as the captions list them: a and b, or a, b, and c."""
    return f"{', '.join(items[:-1])}, and {items[-1]}" if len(items) > 2 else " and ".join(items)


def captions_of(trace):
    """The seven captions the model writes from a trace, each with its step and the seconds it lasts."""
    outputs, limit, kept, again, for_good = trace["outputs"], trace["limit"], trace["kept"], trace["again"], trace["forGood"]
    cut = [output for output in outputs if output["problem"] == "length"]
    filtered = [output for output in outputs if output["problem"] is not None and output["problem"] not in ("length", "broken")]
    broken = [output for output in outputs if output["problem"] == "broken"]
    dropped = len(outputs) - len(kept)
    texts = [
        ("intro", f"{len(outputs)} outputs of the teacher. Each has a reason for ending, and the tokens it wrote. The limit was {limit} tokens, and {len(cut)} outputs ran into it."),
        ("shipped", f"As shipped, every output became a training target. Look at how the texts end: {dropped} of the {len(outputs)} are not finished answers."),
        ("reason", f"First, the reason for ending. Only stop means that the teacher was done. {len(cut)} outputs ran into the limit, and {len(filtered)} "
                   f"{'was' if len(filtered) == 1 else 'were'} stopped by a filter."),
        ("text", f"Then the text itself. {listed([output['id'] for output in broken])} says stop, and its text breaks off: it is not a complete JSON object. "
                 "The reason for ending is needed, and it is not enough."),
        ("kept", f"{len(kept)} of {len(outputs)} outputs are kept, and the other {dropped} are counted by what was wrong with them."),
        ("bias", f"Dropping is not neutral. The tickets of the outputs that were cut off have {trace['meanCut']} words on average, and those of the kept outputs "
                 f"{trace['meanKept']}. The student would never see a long ticket."),
        ("practice", f"Practice variation: list what is worth a second try. {listed(again)} go to the teacher again, the ones that were cut off with a higher limit. "
                     f"{listed(for_good)} would be stopped by the filter again, and is dropped for good."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    data = normalized(data)
    limit, sentences, outputs = data["limit"], data["why"], data["outputs"]
    if not within(limit, LIMIT_MIN, LIMIT_MAX):
        return "limit"
    lesson = sentences_for(limit)
    if not (keyed(sentences, list(lesson)) and all(isinstance(sentences[code], str) and sentences[code] == lesson[code] for code in lesson)):
        return "sentences"
    if not (isinstance(outputs, list) and len(outputs) <= ROWS_MAX):
        return "outputs"
    if not all(keyed(output, OUTPUT_FIELDS) for output in outputs):
        return "output fields"
    if not all(isinstance(output["id"], str) and ID.fullmatch(output["id"]) for output in outputs):
        return "ids"
    ids = [output["id"] for output in outputs]
    if len(set(ids)) != len(ids):
        return "same ids"
    if not all(isinstance(output["finish"], str) and output["finish"] in FINISHES for output in outputs):
        return "finish"
    if not all(isinstance(output["text"], str) and PRINTABLE.fullmatch(output["text"]) and shape_of(output["text"]) is not None for output in outputs):
        return "text"
    if not all(shape_of(output["text"]) in SHAPES[output["finish"]] for output in outputs):
        return "shape"
    tokens = {"stop": (1, limit - 1), "length": (limit, limit), "filtered": (0, 0)}
    if not all(within(output["tokens"], *tokens[output["finish"]]) for output in outputs):
        return "tokens"
    if not all(within(output["words"], 1, SAFE) for output in outputs):
        return "words"

    def count(finish, shape=None):
        return sum(1 for output in outputs if output["finish"] == finish and (shape is None or shape_of(output["text"]) == shape))

    broken, cut = count("stop", "cut"), count("length")
    if broken != 1:
        return "broken"
    if count("filtered") != 1:
        return "filtered"
    if cut < 2:
        return "cut"
    if cut + broken > AGAIN_MAX:
        return "again"
    if count("stop", "complete") < 2:
        return "kept"
    trace = derive_trace(data)
    kept = [output for output in outputs if output["id"] in trace["kept"]]
    cut_off = [output for output in outputs if output["finish"] == "length"]
    if max(output["words"] for output in kept) >= min(output["words"] for output in cut_off):
        return "longer"
    label = f"{trace['meanCut']}: the outputs that were cut off"
    if WORDS_X + int(trace["meanCut"]) * WORD_PX + 8 + len(label) * 10.5 * 0.6 > CANVAS_W - LEFT:
        return "label"
    for group in (kept, cut_off):
        twice = 2 * mean_words(group)
        if twice == int(twice) and int(twice) % 2 == 1:
            return "half"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# input, the food delivery app's or the airline's with changes, a path and a value each (GONE takes the name away), or a whole
# input. Each is drawn (key None), or refused at the
# first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "the lesson's outputs", "base": "lesson", "changes": [], "key": null},
  {"name": "the lesson's outputs with every number written with a decimal point", "base": null, "changes": [], "input": {"limit": 32.0, "why": {"length": "cut off at the limit of 32 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}, "outputs": [{"id": "t1", "finish": "stop", "tokens": 22.0, "words": 38.0, "text": "{\"category\": \"billing\", \"summary\": \"charged twice in May\", \"next\": \"refund one charge\"}"}, {"id": "t2", "finish": "length", "tokens": 32.0, "words": 212.0, "text": "{\"category\": \"outage\", \"summary\": \"dashboard down for all users in the EU since 9:00, the API still answers, the status page was"}, {"id": "t3", "finish": "stop", "tokens": 23.0, "words": 45.0, "text": "{\"category\": \"access\", \"summary\": \"cannot reset the password\", \"next\": \"send a reset link\"}"}, {"id": "t4", "finish": "stop", "tokens": 25.0, "words": 52.0, "text": "{\"category\": \"billing\", \"summary\": \"wants the invoice as a PDF\", \"next\": \"send the March invoice\"}"}, {"id": "t5", "finish": "length", "tokens": 32.0, "words": 180.0, "text": "{\"category\": \"billing\", \"summary\": \"three invoices for March disagree with the usage export, asks for a corrected invoice and a"}, {"id": "t6", "finish": "stop", "tokens": 12.0, "words": 41.0, "text": "{\"category\": \"access\", \"summary\": \"a new admin can"}, {"id": "t7", "finish": "filtered", "tokens": 0.0, "words": 64.0, "text": ""}]}, "key": null},
  {"name": "no input at all", "base": null, "changes": [], "input": null, "key": "fields"},
  {"name": "a list in place of the input", "base": null, "changes": [], "input": [], "key": "fields"},
  {"name": "an input without its sentences", "base": "food", "changes": [[["why"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "food", "changes": [[["note"], "exported from the teacher run"]], "key": "fields"},
  {"name": "an input with its sentences named reasons", "base": "food", "changes": [[["reasons"], {"length": "cut off at the limit of 24 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["why"], "@gone@"]], "key": "fields"},
  {"name": "a limit of 1", "base": "food", "changes": [[["limit"], 1], [["why"], {"length": "cut off at the limit of 1 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 1], [["outputs", 1, "tokens"], 0], [["outputs", 3, "tokens"], 0], [["outputs", 4, "tokens"], 0], [["outputs", 5, "tokens"], 1]], "key": "limit"},
  {"name": "a limit of 2", "base": "food", "changes": [[["limit"], 2], [["why"], {"length": "cut off at the limit of 2 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 2], [["outputs", 1, "tokens"], 1], [["outputs", 3, "tokens"], 1], [["outputs", 4, "tokens"], 1], [["outputs", 5, "tokens"], 2]], "key": null},
  {"name": "a limit of 9999", "base": "food", "changes": [[["limit"], 9999], [["why"], {"length": "cut off at the limit of 9999 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 9999], [["outputs", 5, "tokens"], 9999]], "key": null},
  {"name": "a limit of 10000", "base": "food", "changes": [[["limit"], 10000], [["why"], {"length": "cut off at the limit of 10000 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 0, "tokens"], 10000], [["outputs", 5, "tokens"], 10000]], "key": "limit"},
  {"name": "a limit of 24.5", "base": "food", "changes": [[["limit"], 24.5]], "key": "limit"},
  {"name": "a limit written as text", "base": "food", "changes": [[["limit"], "24"]], "key": "limit"},
  {"name": "a limit of true", "base": "food", "changes": [[["limit"], true]], "key": "limit"},
  {"name": "sentences that name another limit", "base": "food", "changes": [[["why"], {"length": "cut off at the limit of 32 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}]], "key": "sentences"},
  {"name": "sentences without the one for a filter", "base": "food", "changes": [[["why", "filtered"], "@gone@"]], "key": "sentences"},
  {"name": "sentences with one for an error besides", "base": "food", "changes": [[["why", "error"], "the teacher failed"]], "key": "sentences"},
  {"name": "the sentences in another order", "base": "food", "changes": [[["why"], {"broken": "the text is not a complete JSON object", "length": "cut off at the limit of 24 tokens", "filtered": "stopped by a filter"}]], "key": null},
  {"name": "a sentence written as a list", "base": "food", "changes": [[["why", "filtered"], ["stopped by a filter"]]], "key": "sentences"},
  {"name": "sentences written as a list", "base": "food", "changes": [[["why"], ["cut off at the limit of 24 tokens", "stopped by a filter", "the text is not a complete JSON object"]]], "key": "sentences"},
  {"name": "a sentence with its limit written 24.0", "base": "food", "changes": [[["why", "length"], "cut off at the limit of 24.0 tokens"]], "key": "sentences"},
  {"name": "outputs written as a record", "base": "food", "changes": [[["outputs"], {"d1": {"id": "d1", "finish": "length", "tokens": 24, "words": 163, "text": "{\"category\": \"missing\", \"summary\": \"a dinner for six was marked delivered at 19:55 but never ca"}}]], "key": "outputs"},
  {"name": "eight outputs", "base": "airline", "changes": [[["outputs"], [{"id": "a1", "finish": "stop", "tokens": 26, "words": 47, "text": "{\"category\": \"baggage\", \"summary\": \"bag missing after flight 212 from Lisbon\", \"next\": \"trace the bag\"}"}, {"id": "a2", "finish": "stop", "tokens": 20, "words": 57, "text": "{\"category\": \"seat\", \"summary\": \"paid for an aisle seat on both legs and was given"}, {"id": "a3", "finish": "length", "tokens": 40, "words": 226, "text": "{\"category\": \"rebooking\", \"summary\": \"the connection in Frankfurt was cancelled at the gate, rebooked for the next day with no hotel, paid 140 EUR for a room and"}, {"id": "a4", "finish": "stop", "tokens": 26, "words": 38, "text": "{\"category\": \"refund\", \"summary\": \"wants the unused return leg refunded\", \"next\": \"refund the return leg\"}"}, {"id": "a5", "finish": "filtered", "tokens": 0, "words": 71, "text": ""}, {"id": "a6", "finish": "stop", "tokens": 27, "words": 59, "text": "{\"category\": \"loyalty\", \"summary\": \"miles from the May trip never posted\", \"next\": \"add the missing miles\"}"}, {"id": "a7", "finish": "length", "tokens": 40, "words": 212, "text": "{\"category\": \"assistance\", \"summary\": \"wheelchair help was booked for an 84 year old mother, nobody came to the gate, she missed the connection and waited for"}, {"id": "a8", "finish": "stop", "tokens": 20, "words": 40, "text": "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"}]]], "key": "outputs"},
  {"name": "no outputs", "base": "food", "changes": [[["outputs"], []]], "key": "broken"},
  {"name": "an output without its words", "base": "food", "changes": [[["outputs", 1, "words"], "@gone@"]], "key": "output fields"},
  {"name": "an output with a note besides", "base": "food", "changes": [[["outputs", 1, "note"], "kept"]], "key": "output fields"},
  {"name": "an output with its words named count", "base": "food", "changes": [[["outputs", 1, "count"], 34], [["outputs", 1, "words"], "@gone@"]], "key": "output fields"},
  {"name": "outputs written as a short text", "base": "food", "changes": [[["outputs"], "d1"]], "key": "outputs"},
  {"name": "an output that is null", "base": "food", "changes": [[["outputs", 1], null]], "key": "output fields"},
  {"name": "an output written as a list", "base": "food", "changes": [[["outputs", 1], ["d2", "stop", 19, 34, "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]]], "key": "output fields"},
  {"name": "an id of three characters", "base": "food", "changes": [[["outputs", 1, "id"], "d10"]], "key": "ids"},
  {"name": "an id of one letter", "base": "food", "changes": [[["outputs", 1, "id"], "d"]], "key": "ids"},
  {"name": "an id with a 0", "base": "food", "changes": [[["outputs", 1, "id"], "d0"]], "key": "ids"},
  {"name": "an id with a capital", "base": "food", "changes": [[["outputs", 1, "id"], "D2"]], "key": "ids"},
  {"name": "an id written as a number", "base": "food", "changes": [[["outputs", 1, "id"], 2]], "key": "ids"},
  {"name": "an id that ends with a new line", "base": "food", "changes": [[["outputs", 1, "id"], "d2\n"]], "key": "ids"},
  {"name": "an id of a letter and 9", "base": "food", "changes": [[["outputs", 1, "id"], "z9"]], "key": null},
  {"name": "an id of two letters and a digit", "base": "food", "changes": [[["outputs", 1, "id"], "dd2"]], "key": "ids"},
  {"name": "an id written as a list", "base": "food", "changes": [[["outputs", 1, "id"], ["d2"]]], "key": "ids"},
  {"name": "two outputs with the same id", "base": "food", "changes": [[["outputs", 1, "id"], "d1"]], "key": "same ids"},
  {"name": "a reason for ending of error", "base": "food", "changes": [[["outputs", 2, "finish"], "error"]], "key": "finish"},
  {"name": "a reason for ending of STOP", "base": "food", "changes": [[["outputs", 1, "finish"], "STOP"]], "key": "finish"},
  {"name": "a reason for ending of true", "base": "food", "changes": [[["outputs", 1, "finish"], true]], "key": "finish"},
  {"name": "a text in single quotes", "base": "food", "changes": [[["outputs", 1, "text"], "{'category': 'refund', 'summary': 'soup missing'}"]], "key": "text"},
  {"name": "a text with a backslash", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"a \\\"quoted\\\" word\"}"]], "key": "text"},
  {"name": "a text over two lines", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\",\n\"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a text with a letter beyond ASCII", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"naïve soup\"}"]], "key": "text"},
  {"name": "a text with NaN, which Python reads and JavaScript does not", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"score\": NaN}"]], "key": "text"},
  {"name": "a text that is a list", "base": "food", "changes": [[["outputs", 1, "text"], "[\"refund\", \"soup missing\"]"]], "key": "text"},
  {"name": "a text with more after its object", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"} and more"]], "key": "text"},
  {"name": "a text with a space before its object", "base": "food", "changes": [[["outputs", 1, "text"], " {\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]], "key": "text"},
  {"name": "an empty object", "base": "food", "changes": [[["outputs", 1, "text"], "{}"]], "key": "text"},
  {"name": "a key with a capital", "base": "food", "changes": [[["outputs", 1, "text"], "{\"Category\": \"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a key with a digit", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category2\": \"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a value that is a number", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"items\": 2}"]], "key": "text"},
  {"name": "two spaces after a colon", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\":  \"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a text written as a number", "base": "food", "changes": [[["outputs", 1, "text"], 7]], "key": "text"},
  {"name": "a key with an underscore", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"next_step\": \"refund the soup\"}"]], "key": null},
  {"name": "an empty value", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"\"}"]], "key": null},
  {"name": "a text with a new line inside a value", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup\nmissing\"}"]], "key": "text"},
  {"name": "a text with a backslash before a letter", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"a back\\slash\"}"]], "key": "text"},
  {"name": "no space after a colon", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\":\"refund\", \"summary\": \"soup missing\"}"]], "key": "text"},
  {"name": "a text with a space after its object", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"} "]], "key": "text"},
  {"name": "a comma before the end of its object", "base": "food", "changes": [[["outputs", 1, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\",}"]], "key": "text"},
  {"name": "a text that breaks off at a colon", "base": "food", "changes": [[["outputs", 3, "text"], "{\"category\":"]], "key": null},
  {"name": "a text that breaks off after its first brace", "base": "food", "changes": [[["outputs", 3, "text"], "{"]], "key": null},
  {"name": "an output that ran into the limit with a closed object", "base": "food", "changes": [[["outputs", 0, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]], "key": "shape"},
  {"name": "an output stopped by a filter with some text", "base": "food", "changes": [[["outputs", 2, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing and the"]], "key": "shape"},
  {"name": "an output that ended with stop and has no text", "base": "food", "changes": [[["outputs", 1, "text"], ""]], "key": "shape"},
  {"name": "an output that ran into the limit and has no text", "base": "food", "changes": [[["outputs", 0, "text"], ""]], "key": "shape"},
  {"name": "a kept output with as many tokens as the limit", "base": "food", "changes": [[["outputs", 1, "tokens"], 24]], "key": "tokens"},
  {"name": "a kept output with 23 tokens", "base": "food", "changes": [[["outputs", 1, "tokens"], 23]], "key": null},
  {"name": "a kept output with 1 token", "base": "food", "changes": [[["outputs", 1, "tokens"], 1]], "key": null},
  {"name": "a kept output with no tokens", "base": "food", "changes": [[["outputs", 1, "tokens"], 0]], "key": "tokens"},
  {"name": "an output cut off one token short of the limit", "base": "food", "changes": [[["outputs", 0, "tokens"], 23]], "key": "tokens"},
  {"name": "an output cut off one token past the limit", "base": "food", "changes": [[["outputs", 0, "tokens"], 25]], "key": "tokens"},
  {"name": "an output stopped by a filter with a token", "base": "food", "changes": [[["outputs", 2, "tokens"], 1]], "key": "tokens"},
  {"name": "tokens written as a fraction", "base": "food", "changes": [[["outputs", 1, "tokens"], 19.5]], "key": "tokens"},
  {"name": "tokens of true", "base": "food", "changes": [[["outputs", 1, "tokens"], true]], "key": "tokens"},
  {"name": "a ticket of no words", "base": "food", "changes": [[["outputs", 2, "words"], 0]], "key": "words"},
  {"name": "a ticket of 2 ** 53 words", "base": "food", "changes": [[["outputs", 2, "words"], 9007199254740992]], "key": "words"},
  {"name": "a ticket of 2 ** 53 - 1 words", "base": "food", "changes": [[["outputs", 2, "words"], 9007199254740991]], "key": null},
  {"name": "words written as text", "base": "food", "changes": [[["outputs", 2, "words"], "58"]], "key": "words"},
  {"name": "words of true", "base": "food", "changes": [[["outputs", 2, "words"], true]], "key": "words"},
  {"name": "no output that says stop while its text breaks off", "base": "food", "changes": [[["outputs", 3, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"]], "key": "broken"},
  {"name": "two outputs that say stop while their text breaks off", "base": "food", "changes": [[["outputs", 4, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing and the"]], "key": "broken"},
  {"name": "no output stopped by a filter", "base": "food", "changes": [[["outputs", 2, "finish"], "stop"], [["outputs", 2, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"], [["outputs", 2, "tokens"], 19]], "key": "filtered"},
  {"name": "two outputs stopped by a filter", "base": "food", "changes": [[["outputs", 1, "finish"], "filtered"], [["outputs", 1, "text"], ""], [["outputs", 1, "tokens"], 0]], "key": "filtered"},
  {"name": "one output cut off", "base": "food", "changes": [[["outputs", 5, "finish"], "stop"], [["outputs", 5, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"], [["outputs", 5, "tokens"], 19]], "key": "cut"},
  {"name": "three outputs cut off", "base": "airline", "changes": [[["outputs", 5, "finish"], "length"], [["outputs", 5, "text"], "{\"category\": \"refund\", \"summary\": \"soup missing and the"], [["outputs", 5, "tokens"], 40]], "key": "again"},
  {"name": "one kept output", "base": "food", "changes": [[["outputs"], [{"id": "d1", "finish": "length", "tokens": 24, "words": 163, "text": "{\"category\": \"missing\", \"summary\": \"a dinner for six was marked delivered at 19:55 but never ca"}, {"id": "d2", "finish": "stop", "tokens": 19, "words": 34, "text": "{\"category\": \"refund\", \"summary\": \"soup missing\", \"next\": \"refund the soup\"}"}, {"id": "d3", "finish": "filtered", "tokens": 0, "words": 58, "text": ""}, {"id": "d4", "finish": "stop", "tokens": 15, "words": 52, "text": "{\"category\": \"account\", \"summary\": \"cannot change the phone"}, {"id": "d6", "finish": "length", "tokens": 24, "words": 139, "text": "{\"category\": \"refund\", \"summary\": \"charged twice for an order that the restaurant cancelled, and"}]]], "key": "kept"},
  {"name": "no kept output", "base": "food", "changes": [[["outputs"], [{"id": "d1", "finish": "length", "tokens": 24, "words": 163, "text": "{\"category\": \"missing\", \"summary\": \"a dinner for six was marked delivered at 19:55 but never ca"}, {"id": "d3", "finish": "filtered", "tokens": 0, "words": 58, "text": ""}, {"id": "d4", "finish": "stop", "tokens": 15, "words": 52, "text": "{\"category\": \"account\", \"summary\": \"cannot change the phone"}, {"id": "d6", "finish": "length", "tokens": 24, "words": 139, "text": "{\"category\": \"refund\", \"summary\": \"charged twice for an order that the restaurant cancelled, and"}]]], "key": "kept"},
  {"name": "a kept ticket as long as the shortest cut off", "base": "food", "changes": [[["outputs", 4, "words"], 139]], "key": "longer"},
  {"name": "a kept ticket one word shorter than the shortest cut off", "base": "food", "changes": [[["outputs", 4, "words"], 138]], "key": null},
  {"name": "tickets cut off of 229 words on average", "base": "food", "changes": [[["outputs", 0, "words"], 319]], "key": null},
  {"name": "tickets cut off of 230 words on average", "base": "food", "changes": [[["outputs", 0, "words"], 321]], "key": "label"},
  {"name": "tickets cut off of 229.5 words on average, past the label in both languages", "base": "food", "changes": [[["outputs", 0, "words"], 320]], "key": "label"},
  {"name": "tickets cut off of 228.5 words on average, within the label in both languages", "base": "food", "changes": [[["outputs", 0, "words"], 318]], "key": "half"},
  {"name": "kept tickets of 40.5 words on average", "base": "food", "changes": [[["outputs", 1, "words"], 33]], "key": "half"},
  {"name": "tickets cut off of 151.5 words on average", "base": "food", "changes": [[["outputs", 0, "words"], 164]], "key": "half"},
  {"name": "tickets of 9 and 99 words on average", "base": "food", "changes": [[["outputs", 1, "words"], 1], [["outputs", 4, "words"], 17], [["outputs", 0, "words"], 99], [["outputs", 5, "words"], 99]], "key": null},
  {"name": "the food delivery app's outputs", "base": "food", "changes": [], "key": null},
  {"name": "the airline's outputs", "base": "airline", "changes": [], "key": null},
  {"name": "the airline's outputs with a limit of 9999", "base": "airline", "changes": [[["limit"], 9999], [["why"], {"length": "cut off at the limit of 9999 tokens", "filtered": "stopped by a filter", "broken": "the text is not a complete JSON object"}], [["outputs", 2, "tokens"], 9999], [["outputs", 6, "tokens"], 9999]], "key": null},
  {"name": "the airline's outputs with a kept ticket of 228 words and two cut off of 229", "base": "airline", "changes": [[["outputs", 5, "words"], 228], [["outputs", 2, "words"], 229], [["outputs", 6, "words"], 229]], "key": null},
  {"name": "the food delivery app's outputs with kept tickets of 228 words and two cut off of 229", "base": "food", "changes": [[["outputs", 1, "words"], 228], [["outputs", 4, "words"], 228], [["outputs", 0, "words"], 229], [["outputs", 5, "words"], 229]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))
    food, airline = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "food": food, "airline": airline}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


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


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way (lesson_support): an output is kept exactly when it
        ended with stop and a scan of its brackets and quotes finds its object closed, where the lesson parses; the
        outputs that ran into the limit are those with as many tokens as the limit; every ticket cut off is longer
        than every kept one, and the means the captions give are the nearest whole numbers, worked out in whole
        numbers; the practice sends again exactly the outputs cut off and the one that broke off, in order, and drops
        the one a filter stopped for good; and each tail is the last 18 characters of its text."""
        data = normalized(data)
        outputs, limit = data["outputs"], data["limit"]
        kept = [output for output in outputs if output["finish"] == "stop" and closed(output["text"])]
        cut = [output for output in outputs if output["tokens"] == limit]
        self.assertEqual(trace["kept"], [output["id"] for output in kept], f"{what}: kept as the scan finds")
        self.assertEqual([entry["id"] for entry in trace["outputs"] if entry["problem"] == "length"], [output["id"] for output in cut], f"{what}: cut off at the limit")
        self.assertLess(max(output["words"] for output in kept), min(output["words"] for output in cut), f"{what}: every ticket cut off is longer")
        for group, mean in ((kept, trace["meanKept"]), (cut, trace["meanCut"])):
            total, count = sum(output["words"] for output in group), len(group)
            self.assertNotEqual(2 * total % (2 * count), count, f"{what}: no mean at a half")
            self.assertEqual(mean, str((2 * total + count) // (2 * count)), f"{what}: the mean of {count} tickets of {total} words")
        self.assertEqual(trace["again"], [output["id"] for output in outputs if output in cut or (output["finish"] == "stop" and not closed(output["text"]))], f"{what}: sent again")
        self.assertEqual(trace["forGood"], [output["id"] for output in outputs if output["finish"] == "filtered"], f"{what}: dropped for good")
        self.assertEqual([entry["tail"] for entry in trace["outputs"]], [output["text"][len(output["text"]) - min(18, len(output["text"])):] for output in outputs], f"{what}: the tails")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): six outputs of a food delivery
        app's teacher, which had a limit of 24 tokens, and seven of an airline's, which had a limit of 40. Each trace
        (alternate-traces.json) is what the real functions give with the input's outputs, limit and sentences; each
        input reads as a teacher run does, its tokens about a quarter of its characters, and as many as the limit
        exactly for the outputs that ran into it; and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own outputs are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            self.assertEqual(data["why"], sentences_for(data["limit"]))
            for output in data["outputs"]:
                self.assertLess(abs(len(output["text"]) / 4 - output["tokens"]), 1, f"{output['id']}: about four characters a token")
                self.assertEqual(output["tokens"] == data["limit"], output["finish"] == "length", output["id"])
            self.claims_hold(data, trace, " ".join(trace["kept"]))
        self.assertEqual([(data["limit"], trace["kept"], [(reason["problem"], reason["count"]) for reason in trace["reasons"]], trace["meanKept"], trace["meanCut"],
                           trace["again"], trace["forGood"]) for data, trace in zip(inputs, traces)],
                         [(24, ["d2", "d5"], [("length", 2), ("filtered", 1), ("broken", 1)], "41", "151", ["d1", "d4", "d6"], ["d3"]),
                          (40, ["a1", "a4", "a6"], [("broken", 1), ("length", 2), ("filtered", 1)], "48", "219", ["a2", "a3", "a7"], ["a5"])])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[5][2], "Dropping is not neutral. The tickets of the outputs that were cut off have 196 words on average, "
                                                            "and those of the kept outputs 45. The student would never see a long ticket.",
                         "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (106, 106))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 21)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Numbers written 32.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(normalized(drawn["the lesson's outputs with every number written with a decimal point"])), derive_trace())
        # Where the two languages part, the limits refuse the input in both. Python reads NaN in a text, which
        # JavaScript does not; True is the number 1 in Python, and in JavaScript no number; and the format rounds a
        # half to the even number, where toFixed rounds it up.
        by_name = {name: data for name, data, _ in cases}
        self.assertIsInstance(json.loads('{"category": "refund", "score": NaN}'), dict)
        self.assertEqual((True == 1, isinstance(True, int), f"{40.5:.0f}", f"{151.5:.0f}"), (True, True, "40", "152"))
        for name, key in (("a text with NaN, which Python reads and JavaScript does not", "text"), ("tokens of true", "tokens"), ("words of true", "words"),
                          ("a limit of true", "limit"), ("kept tickets of 40.5 words on average", "half"), ("tickets cut off of 151.5 words on average", "half")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(normalized(data)), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an input
        the other limits let through. The other limits leave a run exactly one output that broke off, one that a filter
        stopped and two that ran into the limit, so two or three are kept, and the practice always names three ids and
        one. What a caption writes besides the lesson's words is then a count of outputs, one digit each; ids of two
        characters; the limit, of at most four digits; and the two means, of at most three digits each, as the label
        of the bar holds the tickets cut off below 230 words on average and every kept ticket is shorter. With each at
        its widest, the captions would be read at no more than 46.82 characters a second, the practice's the fastest,
        then the bias's at 39.55."""
        ids = ["a1", "a2", "a3", "a4", "a5", "a6", "a7"]
        problems = [None, "broken", "length", None, "filtered", None, "length"]
        widest = {"limit": 9999, "outputs": [{"id": id_, "problem": problem_} for id_, problem_ in zip(ids, problems)], "kept": ["a1", "a4", "a6"],
                  "again": ["a2", "a3", "a7"], "forGood": ["a5"], "meanKept": "228", "meanCut": "229"}
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(max(paces, key=paces.get), "practice")
        self.assertEqual((round(paces["practice"], 2), round(paces["bias"], 2)), (46.82, 39.55))
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(" ".join(output["id"] for output in data["outputs"]), data) for data in inputs], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            data = normalized(data)
            trace = derive_trace(data)
            self.assertTrue(data["limit"] <= 9999 and len(trace["outputs"]) <= 7 and len(trace["again"]) == 3 and len(trace["forGood"]) == 1, name)
            self.assertTrue(all(len(entry["id"]) == 2 for entry in trace["outputs"]) and int(trace["meanCut"]) < 230 and int(trace["meanKept"]) < 230, name)
            for kind, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, paces[kind] + 1e-9, f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
