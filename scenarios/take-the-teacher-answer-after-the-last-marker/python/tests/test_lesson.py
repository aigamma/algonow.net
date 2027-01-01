"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every label is compared with
one found another way, by walking back from the end of the output one place
at a time (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import ast
import copy
import json
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, read_from_the_end, run_alone, run_source_alone
from answer_marker import practice_answer, starter
from answer_marker.solution import LABELS, MARKER, OUTPUTS, clean, collect, label_shipped, read, short

TEXTS = [output for ticket, output in OUTPUTS]
KEPT = [("t01", "refund"), ("t02", "shipping"), ("t03", "exchange"), ("t04", "account"), ("t05", "refund"), ("t06", "account"),
        ("t08", "exchange"), ("t11", "account"), ("t12", "shipping")]
REJECTED = [("t07", "not a label"), ("t09", "no marker"), ("t10", "not a label")]
SHIPPED = ["refund", "shipping", "and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange", "Account.",
           "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund", "account", "billing", "exchange",
           TEXTS[8], "refund or exchange", "ACCOUNT", "shipping"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_outputs_and_four_labels(self):
        self.assertEqual([ticket for ticket, output in OUTPUTS], [f"t{number:02d}" for number in range(1, 13)])
        self.assertEqual([MARKER, LABELS], ["Answer:", {"refund", "exchange", "shipping", "account"}])
        self.assertEqual([output.count(MARKER) for output in TEXTS], [1, 1, 2, 1, 2, 1, 1, 1, 0, 1, 1, 1], "two outputs hold the marker twice, and one not at all")
        self.assertEqual([len(output) for output in TEXTS], [79, 60, 145, 67, 123, 77, 100, 93, 123, 107, 85, 54])
        self.assertTrue(all(output.isascii() for output in TEXTS))
        self.assertEqual(len(set(TEXTS)), 12)

    def test_partition_gives_three_parts_and_strip_takes_the_characters_to_remove(self):
        self.assertEqual(["a: b: c".partition(": "), "a: b: c".rpartition(": ")], [("a", ": ", "b: c"), ("a: b", ": ", "c")], "the first place, and the last")
        self.assertEqual(["abc".partition(": "), "abc".rpartition(": ")], [("abc", "", ""), ("", "", "abc")],
                         "without the marker the middle part is empty, and rpartition puts the whole text in the last part")
        before, marker, after = "one Answer: two".rpartition(MARKER)
        self.assertEqual([before, marker, after], ["one ", "Answer:", " two"], "three parts into three names")
        self.assertEqual([" Account. \n".strip(" .\n"), " Account. \n".strip(), "Account".lower(), "a.b.".strip(".")], ["Account", "Account.", "account", "a.b"])
        self.assertEqual(["refund" in LABELS, "Refund" in LABELS, "" in LABELS], [True, False, False])
        label, reason = None, "no marker"
        self.assertEqual([label is None, reason], [True, "no marker"], "two values are returned at once, and one of them is None")
        self.assertEqual([dict([("t01", "refund"), ("t02", "shipping")]), ", ".join(sorted({"b", "a"})), "abcdefgh"[:5] + "...", [1, 2, 3][-1]],
                         [{"t01": "refund", "t02": "shipping"}, "a, b", "abcde...", 3])
        self.assertEqual(f"{'t01':<8}{'refund':<10}|{len({'a', 'b', 'a'})}", "t01     refund    |2")

    def test_what_shipped_takes_whatever_follows_the_first_marker(self):
        self.assertEqual([label_shipped(output) for output in TEXTS], SHIPPED)
        self.assertEqual([len(set(SHIPPED)), sum(1 for label in SHIPPED if label in LABELS)], [11, 5], "eleven different labels, and five examples with one of the four")
        self.assertEqual(label_shipped("x Answer: one Answer: two "), "one Answer: two", "the second marker and what follows it are part of the label")
        self.assertEqual([label_shipped("  no marker here \n"), label_shipped("Answer:"), label_shipped("")], ["no marker here", "", ""])

    def test_clean_removes_spaces_line_ends_and_full_stops_around_the_answer(self):
        self.assertEqual([clean(" Account. "), clean("\nrefund\n"), clean(" Refund..."), clean(""), clean(" . \n")], ["account", "refund", "refund", "", ""])
        self.assertEqual([clean(" refund or exchange"), clean("pre.order"), clean("refund!"), clean("**refund**")], ["refund or exchange", "pre.order", "refund!", "**refund**"],
                         "nothing inside the answer is touched, and no other sign is removed")
        self.assertEqual(clean(" refund\n(confidence: high)"), "refund\n(confidence: high)", "a note on the next line stays with the answer here; the practice variation deals with it")

    def test_read_takes_what_follows_the_last_marker_and_keeps_it_only_as_a_label(self):
        self.assertEqual([read(output, LABELS) for output in TEXTS],
                         [("refund", None), ("shipping", None), ("exchange", None), ("account", None), ("refund", None), ("account", None), (None, "not a label"),
                          ("exchange", None), (None, "no marker"), (None, "not a label"), ("account", None), ("shipping", None)])
        self.assertEqual(read("refund", LABELS), (None, "no marker"), "a label without the marker is not an answer: rpartition has put the whole text in its last part")
        self.assertEqual([read("Answer: refund", LABELS), read("Answer:refund", LABELS), read("x\nAnswer:", LABELS), read("Answer: \n", LABELS), read("", LABELS)],
                         [("refund", None), ("refund", None), (None, "not a label"), (None, "not a label"), (None, "no marker")])
        self.assertEqual([read("Answer: billing", {"billing"}), read("Answer: refund", {"billing"}), read("Answer: refund", set())], [("billing", None), (None, "not a label"), (None, "not a label")],
                         "the labels are the ones that are handed in")
        self.assertEqual(read("Answer: shipping\nAnswer: refund\nAnswer: Exchange.", LABELS), ("exchange", None), "of three markers, the last")

    def test_read_agrees_with_walking_back_from_the_end_of_the_output(self):
        more = ["", "Answer:", "Answer: ", "refund", "Answer: refund", "Answer:Answer: refund", "Answer: refund Answer:", "answer: refund", "Answer: REFUND.\n\n", "x Answer: . refund .",
                "Answer: refund\nAnswer: billing", "An Answer: account"]
        for output in TEXTS + more:
            self.assertEqual(read(output, LABELS), read_from_the_end(output, LABELS), repr(output))
        self.assertEqual([read(output, LABELS)[0] for output in more], [None, None, None, None, "refund", "refund", None, None, "refund", "refund", None, "account"])

    def test_collect_gives_the_pairs_to_train_on_and_the_pairs_set_aside(self):
        self.assertEqual(collect(OUTPUTS, LABELS), (KEPT, REJECTED))
        self.assertEqual([collect([], LABELS), collect(OUTPUTS[:2], set())], [([], []), ([], [("t01", "not a label"), ("t02", "not a label")])])
        kept, rejected = collect(OUTPUTS, LABELS)
        self.assertEqual([len(kept) + len(rejected), set(label for ticket, label in kept)], [12, LABELS], "every output is in one of the two lists, and only labels are kept")
        self.assertEqual(sorted([ticket for ticket, label in kept] + [ticket for ticket, reason in rejected]), [ticket for ticket, output in OUTPUTS])

    def test_short_puts_a_text_on_one_line_and_cuts_it(self):
        self.assertEqual([short("a\nb", 10), short("abcdefghij", 10), short("abcdefghijk", 10), short("", 5)], ["a / b", "abcdefghij", "abcdefg...", ""])
        self.assertEqual([len(short(SHIPPED[2], 31)), short(SHIPPED[2], 31)], [31, "and one label. The shoes are..."])
        self.assertEqual(short("one\ntwo\nthree", 30), "one / two / three")

    def test_the_rule_has_its_limits(self):
        self.assertEqual(read("Answer: refund\nWith another size it would be Answer: exchange", LABELS), ("exchange", None),
                         "a remark after the answer that holds the marker and a label wins: the rule trusts the last marker")
        self.assertEqual([read("answer: refund", LABELS), read("**Answer:** refund", LABELS), read("Answer: 'refund'", LABELS)],
                         [(None, "no marker"), (None, "not a label"), (None, "not a label")], "another spelling of the marker, or signs around the label, are set aside and not guessed")
        self.assertEqual(read("The customer writes: Answer: refund", LABELS), ("refund", None), "and a marker that the customer wrote counts like the teacher's")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([OUTPUTS, sorted(LABELS)])
        kept, rejected = collect(OUTPUTS, LABELS)
        kept.append(("changed", "refund"))
        self.assertEqual(collect(OUTPUTS, LABELS), (KEPT, REJECTED), "every call builds new lists")
        self.assertEqual([OUTPUTS, sorted(LABELS)], before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its clean replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def clean(after):")
        end = source.index("def read(output, labels):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a note on the line below the answer is not part of it: 'refund' is wanted; got 'refund\\n(confidence: high)'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.clean(" Account. "), starter.clean(" a\nb ")], ["account", "a\nb"], "as shipped, clean is that of the worked example")
        self.assertEqual(starter.collect(OUTPUTS + starter.MORE, LABELS)[1], REJECTED + [("t13", "not a label"), ("t14", "not a label"), ("t15", "not a label")])

    def test_starter_check_catches_a_version_that_takes_the_first_line_as_it_stands(self):
        wrong = 'def clean(after):\n    return after.splitlines()[0].strip(" .").lower()'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: the answer may stand on the line below the marker: the first line that holds any text is wanted; got ''")

    def test_starter_check_catches_a_version_that_expects_a_line_to_be_there(self):
        wrong = 'def clean(after):\n    return after.strip().splitlines()[0].strip(" .").lower()'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: with nothing after the marker there is no first line: give back the empty text, and not an error")

    def test_starter_check_catches_a_version_that_makes_a_word_out_of_nothing(self):
        wrong = 'def clean(after):\n    lines = after.strip().splitlines()\n    if not lines:\n        return "none"\n    return lines[0].strip(" .").lower()'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: with nothing after the marker the empty text is wanted; got ['none', 'none']")

    def test_starter_check_catches_a_version_that_keeps_the_full_stop_and_the_capital(self):
        wrong = 'def clean(after):\n    lines = after.strip().splitlines()\n    if not lines:\n        return ""\n    return lines[0]'
        self.assertEqual(self.first_line_of(wrong), "NOT OK: the full stop and the capital still go: 'account' is wanted; got 'Account.'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def clean(after):
    for line in after.splitlines():
        if line.strip() != "":
            return line.strip(" .").lower()
    return ""'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_first_line_that_holds_any_text(self):
        answer = practice_answer.clean
        self.assertEqual([practice_answer.OUTPUTS, practice_answer.LABELS, practice_answer.MARKER], [OUTPUTS, LABELS, MARKER], "the practice has the outputs of the worked example")
        self.assertEqual([ticket for ticket, output in practice_answer.MORE], ["t13", "t14", "t15"])
        self.assertEqual([answer(" refund\n(confidence: high)"), answer("\n\nexchange\nI am fairly sure."), answer(""), answer(" \n "), answer(" Account. "), answer("\n Refund. \nx")],
                         ["refund", "exchange", "", "", "account", "refund"])
        self.assertEqual([answer(" refund or exchange\nnote"), answer("refund (sure)")], ["refund or exchange", "refund (sure)"], "a note on the same line still spoils the answer")
        for output in TEXTS:
            self.assertEqual(practice_answer.read(output, LABELS), read(output, LABELS), "the twelve outputs of the worked example are read as before")
        self.assertEqual([practice_answer.read(output, LABELS) for ticket, output in practice_answer.MORE], [("refund", None), ("exchange", None), (None, "not a label")])
        self.assertEqual(practice_answer.collect(OUTPUTS + practice_answer.MORE, LABELS), (KEPT + [("t13", "refund"), ("t14", "exchange")], REJECTED + [("t15", "not a label")]))
        self.assertEqual(practice_answer.read("Answer: refund\nIt is not Answer: exchange\nat all", LABELS), ("exchange", None), "the last marker still decides, and its line is what is read")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def clean(after):"))
        self.assertEqual(segment(answer, "def read(output, labels):"), segment(source, "def read(output, labels):"))
        self.assertEqual(segment(source, 'MARKER = "Answer:"', "MORE = ["), segment(text, 'MARKER = "Answer:"', "def label_shipped("), "the practice has the outputs of the worked example")
        self.assertEqual(segment(source, "def read(output, labels):", 'if __name__ == "__main__":'), segment(text, "def read(output, labels):", "def short("), "and its read and collect")
        self.assertIn('    return after.strip(" .\\n").lower()\n', source)


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    output its length, the places of its markers, where the label that
    shipped begins and what it is, and where the label of the rule begins,
    with what follows the last marker, the same cleaned, and the label or
    the reason; then the totals and the practice variation. Of the lesson's
    own outputs, or of any input of the same keys, whose outputs, labels and
    practice's three more outputs the real functions are given in place of
    the lesson's."""
    if data is None:
        outputs, known, more = OUTPUTS, LABELS, practice_answer.OUTPUTS + practice_answer.MORE
    else:
        outputs = [tuple(pair) for pair in data["outputs"]]
        known = set(data["labels"])
        more = outputs + [tuple(pair) for pair in data["practice"]["more"]]
    kept, rejected = collect(outputs, known)
    labels = dict(kept)
    reasons = dict(rejected)
    rows = []
    shipped = []
    for ticket, output in outputs:
        places = [place for place in range(len(output)) if output.startswith(MARKER, place)]
        before, marker, after = output.rpartition(MARKER)
        shipped.append(label_shipped(output))
        rows.append({
            "ticket": ticket, "length": len(output), "markers": places,
            "shipped": {"from": places[0] + len(MARKER) if places else 0, "text": short(shipped[-1], 31), "known": shipped[-1] in known},
            "rule": {"from": places[-1] + len(MARKER) if places else None, "after": repr(after) if places else None, "cleaned": clean(after) if places else None,
                     "label": labels.get(ticket), "reason": reasons.get(ticket)},
        })
    before = collect(more, known)
    after = practice_answer.collect(more, known)
    return {
        "marker": MARKER,
        "labels": sorted(known),
        "outputs": rows,
        "shipped": {"examples": len(shipped), "different": len(set(shipped)), "known": sum(1 for label in shipped if label in known)},
        "rule": {"kept": len(kept), "different": len(set(labels.values())), "rejected": len(rejected)},
        "practice": {"outputs": len(more), "before": len(before[0]), "after": len(after[0]), "rejected": len(after[1])},
    }


# The limits of the figure (answerMarkerModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any outputs whose story its captions cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these outputs cannot be drawn truthfully: "
INPUT = ["marker", "labels", "outputs", "practice"]
COUNT = 12          # the title counts twelve outputs
MORE = 3            # and the line of the practice three more
ID = 6              # the longest ticket, which ends at least 2 px before the strips
RULE = 33           # the longest text of the column of the rule, which ends at least 2 px before the edge of the canvas
LABEL = 31          # the longest label, which that column first writes between the quotes of its text
SHORTEST = 20       # the shortest output, whose strip grows for an eighth of a second
LIMITS = ["input", "marker", "labels", "label", "order", "outputs", "practice", "more", "output", "ticket", "unique", "alphabet", "short", "blank",
          "written", "thrice", "between", "twice", "quote", "after", "answer", "inside", "found", "shipped", "known", "kept", "different", "aside",
          "examples", "line", "same", "note"]
DURATION = {"intro": 4.4, "shipped": 4.6, "last": 4.4, "clean": 4.2, "check": 4.6, "totals": 4.2, "practice": 4.4}
# The motion of the strips and of the reading heads, as the model times them: a strip grows at 160 characters a second,
# one output 0.18 s after another; a head runs back at 220 characters a second after a wait of 0.3 s, one output 0.2 s
# after another, and then the green grows for 0.4 s where there is a marker and the text of the rule appears in 0.25 s.
GROW_AT, GROW_STEP, GROW_SPEED = 0.3, 0.18, 160
SCAN_AT, SCAN_STEP, SCAN_LEAST, SCAN_SPEED, TAKE_FOR, SHOW_FOR = 0.3, 0.2, 0.3, 220, 0.4, 0.25
FURTHER_CAPTIONS = [
    [
        "12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in 3 outputs, and nowhere in 2.",
        "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: 10 different labels, and 3 examples with one of the 3.",
        "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
        "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Negative. and NEGATIVE are both negative.",
        "What is left counts only when it is one of the labels: 4 outputs are set aside, each with its reason, and never become a label.",
        "With the rule there are 8 examples with 3 different labels, where what shipped wrote 12 examples with 10.",
        "Practice variation: the teacher writes a note under its answer. Of 15 outputs, 8 are kept before the change, and 11 after it.",
    ],
    [
        "12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in 4 outputs, and nowhere in 2.",
        "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: 12 different labels, and 2 examples with one of the 5.",
        "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
        "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Software. and SOFTWARE are both software.",
        "What is left counts only when it is one of the labels: 5 outputs are set aside, each with its reason, and never become a label.",
        "With the rule there are 7 examples with 5 different labels, where what shipped wrote 12 examples with 12.",
        "Practice variation: the teacher writes a note under its answer. Of 15 outputs, 7 are kept before the change, and 9 after it.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(name in value for name in keys)


def places_of(text):
    """Every place where a text holds the marker."""
    return [place for place in range(len(text)) if text.startswith(MARKER, place)]


def noted(text):
    """A note under the answer: after the last marker, once the white space around it is gone, more than one line."""
    before, marker, after = text.rpartition(MARKER)
    return marker != "" and "\n" in after.strip()


def examples_of(trace):
    """The answers that clean changes beyond the spaces and line ends around them, which the caption of the cleaning
    names: the ticket, what the teacher wrote after the last marker without those, and what clean gives back."""
    found = []
    for output in trace["outputs"]:
        rule = output["rule"]
        if rule["from"] is not None:
            written = ast.literal_eval(rule["after"]).strip(" \n")
            if written != rule["cleaned"]:
                found.append({"ticket": output["ticket"], "written": written, "cleaned": rule["cleaned"]})
    return found


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, INPUT):
        return "input"
    labels, outputs, practice = data["labels"], data["outputs"], data["practice"]
    if data["marker"] != MARKER:
        return "marker"
    if not (isinstance(labels, list) and len(labels) >= 2):
        return "labels"
    if not all(isinstance(label, str) and re.fullmatch(f"[a-z]{{1,{LABEL}}}", label) for label in labels):
        return "label"
    if any(not labels[at - 1] < labels[at] for at in range(1, len(labels))):
        return "order"
    if not (isinstance(outputs, list) and len(outputs) == COUNT):
        return "outputs"
    if not keyed(practice, ["more"]):
        return "practice"
    more = practice["more"]
    if not (isinstance(more, list) and len(more) == MORE):
        return "more"
    everyone = outputs + more
    if not all(isinstance(output, list) and len(output) == 2 and isinstance(output[0], str) and isinstance(output[1], str) for output in everyone):
        return "output"
    tickets = [ticket for ticket, _ in outputs]
    if not all(re.fullmatch(f"[A-Za-z0-9]{{1,{ID}}}", ticket) for ticket in tickets):
        return "ticket"
    if len(set(tickets)) < len(tickets):
        return "unique"
    if not all(char == "\n" or " " <= char <= "~" for _, text in everyone for char in text):
        return "alphabet"
    texts = [text for _, text in outputs]
    if any(len(text) < SHORTEST for text in texts):
        return "short"
    if any(text.strip() == "" for text in texts):
        return "blank"
    if any(GROW_AT + at * GROW_STEP + len(text) / GROW_SPEED > DURATION["intro"] for at, text in enumerate(texts)):
        return "written"
    places = [places_of(text) for text in texts]
    if any(len(found) > 2 for found in places):
        return "thrice"
    if any(len(found) == 2 and text[found[0] + len(MARKER):found[1]].strip() == "" for found, text in zip(places, texts)):
        return "between"
    if sum(1 for found in places if len(found) == 2) < 2:
        return "twice"
    afters = [text[found[-1] + len(MARKER):] if found else None for found, text in zip(places, texts)]
    if any(after is not None and "'" in after for after in afters):
        return "quote"
    if any(after is not None and len(repr(after)) > RULE for after in afters):
        return "after"
    if any(after is not None and clean(after) == "" for after in afters):
        return "answer"
    if any(after is not None and ("\n" in clean(after) or "\\" in clean(after)) for after in afters):
        return "inside"
    for at, (found, text) in enumerate(zip(places, texts)):
        last = found[-1] if found else 0
        scan_at = SCAN_AT + at * SCAN_STEP
        scan_for = SCAN_LEAST + (len(text) - last) / SCAN_SPEED
        if scan_at + scan_for + (TAKE_FOR if found else 0) + SHOW_FOR > DURATION["last"]:
            return "found"
    trace = derive_trace(data)
    shipped, rule = trace["shipped"], trace["rule"]
    if shipped["different"] < 2:
        return "shipped"
    if shipped["known"] == 1:
        return "known"
    if rule["kept"] < 2:
        return "kept"
    if rule["different"] < 2:
        return "different"
    if rule["rejected"] < 2:
        return "aside"
    examples = examples_of(trace)
    if len(examples) != 2:
        return "examples"
    if any("\n" in example["written"] for example in examples):
        return "line"
    if examples[0]["cleaned"] != examples[1]["cleaned"]:
        return "same"
    if not any(noted(text) for _, text in more):
        return "note"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    found = first_broken(data)
    return [found] if found else []


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    shipped, rule, practice, outputs = trace["shipped"], trace["rule"], trace["practice"], trace["outputs"]
    twice = sum(1 for output in outputs if len(output["markers"]) > 1)
    none = sum(1 for output in outputs if not output["markers"])
    rejected = sum(1 for output in outputs if output["rule"]["reason"] is not None)
    first, second = examples_of(trace)
    return [
        ("intro", DURATION["intro"], f"{len(outputs)} outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker {trace['marker']} stands: "
                                     f"twice in {twice} outputs, and nowhere in {none}."),
        ("shipped", DURATION["shipped"], "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: "
                                         f"{shipped['different']} different labels, and {shipped['known']} examples with one of the {len(trace['labels'])}."),
        ("last", DURATION["last"], "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out."),
        ("clean", DURATION["clean"], "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: "
                                     f"{first['written']} and {second['written']} are both {first['cleaned']}."),
        ("check", DURATION["check"], f"What is left counts only when it is one of the labels: {rejected} outputs are set aside, each with its reason, and never become a label."),
        ("totals", DURATION["totals"], f"With the rule there are {rule['kept']} examples with {rule['different']} different labels, where what shipped wrote "
                                       f"{shipped['examples']} examples with {shipped['different']}."),
        ("practice", DURATION["practice"], f"Practice variation: the teacher writes a note under its answer. Of {practice['outputs']} outputs, {practice['before']} are kept "
                                           f"before the change, and {practice['after']} after it."),
    ]


def lines_of(trace):
    """The three lines under the rows of the finished picture, as drawScene writes them."""
    shipped, rule, practice = trace["shipped"], trace["rule"], trace["practice"]
    return [
        f"as shipped, after the first marker: {shipped['examples']} examples with {shipped['different']} different labels, and {shipped['known']} with one of the "
        f"{len(trace['labels'])}",
        f"with the rule, after the last marker and checked: {rule['kept']} examples with {rule['different']} different labels, and {rule['rejected']} set aside",
        f"practice: with a note under the answer in three more outputs, {practice['before']} of {practice['outputs']} are kept before the change and {practice['after']} after",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# outputs, the reviews' or the desk's with changes, a path and a value each (GONE takes the key away), or a whole
# input.
# Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "no practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "input"},
  {"name": "no marker in the input", "base": "lesson", "changes": [[["marker"], "@gone@"]], "key": "input"},
  {"name": "no labels in the input", "base": "lesson", "changes": [[["labels"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["teacher"], "large"]], "key": "input"},
  {"name": "a fifth key named __proto__", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}, "__proto__": 1}, "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": ["Answer:", ["account", "exchange", "refund", "shipping"], [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]]], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "the practice before the marker", "base": null, "input": {"practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}, "outputs": [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]], "labels": ["account", "exchange", "refund", "shipping"], "marker": "Answer:"}, "key": null},
  {"name": "the marker in small letters", "base": "lesson", "changes": [[["marker"], "answer:"]], "key": "marker"},
  {"name": "the marker without its colon", "base": "lesson", "changes": [[["marker"], "Answer"]], "key": "marker"},
  {"name": "the marker with a space after it", "base": "lesson", "changes": [[["marker"], "Answer: "]], "key": "marker"},
  {"name": "the marker as a number", "base": "lesson", "changes": [[["marker"], 7]], "key": "marker"},
  {"name": "the marker as nothing", "base": "lesson", "changes": [[["marker"], null]], "key": "marker"},
  {"name": "another marker", "base": "reviews", "changes": [[["marker"], "Label:"]], "key": "marker"},
  {"name": "one label", "base": "lesson", "changes": [[["labels"], ["account"]]], "key": "labels"},
  {"name": "no label", "base": "lesson", "changes": [[["labels"], []]], "key": "labels"},
  {"name": "the labels written as text", "base": "lesson", "changes": [[["labels"], "account exchange refund shipping"]], "key": "labels"},
  {"name": "the labels written as an object", "base": "lesson", "changes": [[["labels"], {"account": 1, "refund": 2}]], "key": "labels"},
  {"name": "two labels, the fewest", "base": "lesson", "changes": [[["labels"], ["refund", "shipping"]]], "key": null},
  {"name": "a label with a capital", "base": "lesson", "changes": [[["labels"], ["Account", "exchange", "refund", "shipping"]]], "key": "label"},
  {"name": "an empty label", "base": "lesson", "changes": [[["labels"], ["", "account", "exchange", "refund"]]], "key": "label"},
  {"name": "a label with a space", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "out of scope", "refund"]]], "key": "label"},
  {"name": "a label with a digit", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", "refund2"]]], "key": "label"},
  {"name": "a label with a hyphen", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "pre-order", "refund"]]], "key": "label"},
  {"name": "a label with an accent", "base": "lesson", "changes": [[["labels"], ["account", "caf\u00e9", "exchange", "refund"]]], "key": "label"},
  {"name": "a label as a number", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", 5]]], "key": "label"},
  {"name": "a label of 31 small letters", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"]]], "key": null},
  {"name": "a label of 32 small letters", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"]]], "key": "label"},
  {"name": "a label of one letter", "base": "lesson", "changes": [[["labels"], ["a", "account", "exchange", "refund", "shipping"]]], "key": null},
  {"name": "a label written as true", "base": "lesson", "changes": [[["labels"], ["account", "exchange", "refund", true]]], "key": "label"},
  {"name": "the labels out of order", "base": "lesson", "changes": [[["labels"], ["exchange", "account", "refund", "shipping"]]], "key": "order"},
  {"name": "the labels turned round", "base": "lesson", "changes": [[["labels"], ["shipping", "refund", "exchange", "account"]]], "key": "order"},
  {"name": "a label twice", "base": "lesson", "changes": [[["labels"], ["account", "account", "exchange", "refund", "shipping"]]], "key": "order"},
  {"name": "the reviews' labels out of order", "base": "reviews", "changes": [[["labels"], ["negative", "positive", "neutral"]]], "key": "order"},
  {"name": "eleven outputs", "base": "lesson", "changes": [[["outputs"], [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"]]]], "key": "outputs"},
  {"name": "thirteen outputs", "base": "lesson", "changes": [[["outputs"], [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"], ["t99", "The parcel is late again.\nAnswer: shipping"]]]], "key": "outputs"},
  {"name": "no output", "base": "lesson", "changes": [[["outputs"], []]], "key": "outputs"},
  {"name": "the outputs written as an object", "base": "lesson", "changes": [[["outputs"], {"t01": "The customer was charged twice and wants the second charge back.\nAnswer: refund", "t02": "The parcel has not arrived after nine days.\nAnswer: shipping", "t03": "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange", "t04": "The customer cannot log in after a password reset.\nAnswer: Account.", "t05": "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund", "t06": "The customer asks to change the email address on the profile.\nAnswer: account", "t07": "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing", "t08": "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange", "t09": "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund", "t10": "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange", "t11": "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT", "t12": "The order was sent to an old address.\nAnswer: shipping"}]], "key": "outputs"},
  {"name": "the outputs as nothing", "base": "lesson", "changes": [[["outputs"], null]], "key": "outputs"},
  {"name": "a practice with a key more", "base": "lesson", "changes": [[["practice", "notes"], 1]], "key": "practice"},
  {"name": "a practice without its more outputs", "base": "lesson", "changes": [[["practice", "more"], "@gone@"]], "key": "practice"},
  {"name": "the practice written as a list", "base": "lesson", "changes": [[["practice"], [[["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]]]], "key": "practice"},
  {"name": "the practice written as text", "base": "lesson", "changes": [[["practice"], "three more"]], "key": "practice"},
  {"name": "a practice with a key named __proto__", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"], ["t02", "The parcel has not arrived after nine days.\nAnswer: shipping"], ["t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], ["t04", "The customer cannot log in after a password reset.\nAnswer: Account."], ["t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], ["t06", "The customer asks to change the email address on the profile.\nAnswer: account"], ["t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], ["t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], ["t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"], ["t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"], ["t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"], ["t12", "The order was sent to an old address.\nAnswer: shipping"]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]], "__proto__": 1}}, "key": "practice"},
  {"name": "two more outputs", "base": "lesson", "changes": [[["practice", "more"], [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."]]]], "key": "more"},
  {"name": "four more outputs", "base": "lesson", "changes": [[["practice", "more"], [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"], ["t16", "The customer wants a gift card.\nAnswer: refund\n(sure)"]]]], "key": "more"},
  {"name": "the more outputs written as text", "base": "lesson", "changes": [[["practice", "more"], "t13 t14 t15"]], "key": "more"},
  {"name": "an output of three", "base": "lesson", "changes": [[["outputs", 0], ["t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund", "high"]]], "key": "output"},
  {"name": "an output of one", "base": "lesson", "changes": [[["outputs", 0], ["t01"]]], "key": "output"},
  {"name": "an output with a number for its ticket", "base": "lesson", "changes": [[["outputs", 0, 0], 1]], "key": "output"},
  {"name": "an output whose text is nothing", "base": "lesson", "changes": [[["outputs", 0, 1], null]], "key": "output"},
  {"name": "an output written as an object", "base": "lesson", "changes": [[["outputs", 0], {"ticket": "t01", "output": "The customer was charged twice and wants the second charge back.\nAnswer: refund"}]], "key": "output"},
  {"name": "an output written as text", "base": "lesson", "changes": [[["outputs", 0], "t01 The customer was charged twice and wants the second charge back.\nAnswer: refund"]], "key": "output"},
  {"name": "a practice output with a number for its text", "base": "lesson", "changes": [[["practice", "more", 0, 1], 13]], "key": "output"},
  {"name": "a practice output with a number for its ticket", "base": "lesson", "changes": [[["practice", "more", 1, 0], 14]], "key": "output"},
  {"name": "a practice output of three", "base": "lesson", "changes": [[["practice", "more", 2], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n", "x"]]], "key": "output"},
  {"name": "a ticket of 6 characters", "base": "lesson", "changes": [[["outputs", 0, 0], "t00001"]], "key": null},
  {"name": "a ticket of 7 characters", "base": "lesson", "changes": [[["outputs", 0, 0], "t000001"]], "key": "ticket"},
  {"name": "a ticket of one character", "base": "lesson", "changes": [[["outputs", 0, 0], "a"]], "key": null},
  {"name": "an empty ticket", "base": "lesson", "changes": [[["outputs", 0, 0], ""]], "key": "ticket"},
  {"name": "a ticket with a hyphen", "base": "lesson", "changes": [[["outputs", 0, 0], "t-01"]], "key": "ticket"},
  {"name": "a ticket with a space", "base": "lesson", "changes": [[["outputs", 0, 0], "t 01"]], "key": "ticket"},
  {"name": "a ticket with an accent", "base": "lesson", "changes": [[["outputs", 0, 0], "\u00e901"]], "key": "ticket"},
  {"name": "a ticket with a line end after it", "base": "lesson", "changes": [[["outputs", 0, 0], "t01\n"]], "key": "ticket"},
  {"name": "a ticket of fullwidth digits", "base": "lesson", "changes": [[["outputs", 0, 0], "t\uff10\uff11"]], "key": "ticket"},
  {"name": "the last ticket of 7 characters", "base": "lesson", "changes": [[["outputs", 11, 0], "t000012"]], "key": "ticket"},
  {"name": "tickets of capitals and digits", "base": "lesson", "changes": [[["outputs", 0, 0], "A1"], [["outputs", 1, 0], "ZZ9999"]], "key": null},
  {"name": "a practice ticket of 7 characters, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 0], "t000013"]], "key": null},
  {"name": "an empty practice ticket, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 2, 0], ""]], "key": null},
  {"name": "two outputs with one ticket", "base": "lesson", "changes": [[["outputs", 1, 0], "t01"]], "key": "unique"},
  {"name": "the last two outputs with one ticket", "base": "lesson", "changes": [[["outputs", 11, 0], "t11"]], "key": "unique"},
  {"name": "a practice ticket that an output has, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 0], "t12"]], "key": null},
  {"name": "two tickets that differ in case only", "base": "lesson", "changes": [[["outputs", 1, 0], "T01"]], "key": null},
  {"name": "U+0009 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\t.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+000A in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\n.\nAnswer: shipping"]], "key": null},
  {"name": "U+000B in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u000b.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+000C in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\f.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+000D in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\r.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+001C in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u001c.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+001F in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u001f.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+0020 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address .\nAnswer: shipping"]], "key": null},
  {"name": "U+0021 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address!.\nAnswer: shipping"]], "key": null},
  {"name": "U+0022 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\".\nAnswer: shipping"]], "key": null},
  {"name": "U+0027 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address'.\nAnswer: shipping"]], "key": null},
  {"name": "U+005C in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\\.\nAnswer: shipping"]], "key": null},
  {"name": "U+007E in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address~.\nAnswer: shipping"]], "key": null},
  {"name": "U+007F in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u007f.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+0080 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u0080.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+0085 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u0085.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+00A0 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u00a0.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+00E9 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u00e9.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+2028 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u2028.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+3000 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u3000.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+FEFF in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\ufeff.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+FF01 in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\uff01.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "a face in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\ud83d\ude00.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "a lone surrogate in the reasoning of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\ud800.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "U+00E9 and then U+0009 in the reasoning of the last output, the first of them named", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address\u00e9\t.\nAnswer: shipping"]], "key": "alphabet"},
  {"name": "a tab in a practice output", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer\twas charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"]], "key": "alphabet"},
  {"name": "a return at the end of a practice output", "base": "lesson", "changes": [[["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\nAnswer:\n\r"]], "key": "alphabet"},
  {"name": "an accent in a practice output", "base": "lesson", "changes": [[["practice", "more", 1, 1], "The trousers are too long, and the customer wants the sh\u00f6rter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."]], "key": "alphabet"},
  {"name": "a line end at the start of an output", "base": "lesson", "changes": [[["outputs", 0, 1], "\nThe customer was charged twice and wants the second charge back.\nAnswer: refund"]], "key": null},
  {"name": "an output of 20 characters", "base": "lesson", "changes": [[["outputs", 11, 1], "Old.\nAnswer:shipping"]], "key": null},
  {"name": "an output of 19 characters", "base": "lesson", "changes": [[["outputs", 11, 1], "Old\nAnswer:shipping"]], "key": "short"},
  {"name": "an output of 20 characters without a marker", "base": "lesson", "changes": [[["outputs", 8, 1], "Shipping or refund?x"]], "key": null},
  {"name": "an empty output", "base": "lesson", "changes": [[["outputs", 8, 1], ""]], "key": "short"},
  {"name": "an output of one character", "base": "lesson", "changes": [[["outputs", 8, 1], "x"]], "key": "short"},
  {"name": "a practice output of 7 characters, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 2, 1], "Answer:"]], "key": null},
  {"name": "an output of spaces alone", "base": "lesson", "changes": [[["outputs", 8, 1], "                        "]], "key": "blank"},
  {"name": "an output of spaces and line ends alone", "base": "lesson", "changes": [[["outputs", 8, 1], " \n \n \n \n \n \n \n \n \n \n \n \n"]], "key": "blank"},
  {"name": "an output of spaces and one full stop", "base": "lesson", "changes": [[["outputs", 8, 1], "                   ."]], "key": null},
  {"name": "the last output, of 339 characters, written out just in time", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was \nAnswer: shipping"]], "key": null},
  {"name": "the last output, of 340 characters, written out too late", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was s\nAnswer: shipping"]], "key": "written"},
  {"name": "the first output, of 656 characters, written out just in time", "base": "lesson", "changes": [[["outputs", 0, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an \nAnswer: refund"]], "key": null},
  {"name": "the first output, of 657 characters, written out too late", "base": "lesson", "changes": [[["outputs", 0, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an o\nAnswer: refund"]], "key": "written"},
  {"name": "an output with the marker three times", "base": "lesson", "changes": [[["outputs", 2, 1], "Answer: refund? I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"]], "key": "thrice"},
  {"name": "the last output with the marker three times", "base": "lesson", "changes": [[["outputs", 11, 1], "Answer: refund? Answer: exchange? The order was sent to an old address.\nAnswer: shipping"]], "key": "thrice"},
  {"name": "two markers side by side", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer:Answer: exchange"]], "key": "between"},
  {"name": "two markers with a space between", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer: Answer: exchange"]], "key": "between"},
  {"name": "two markers with a line end between", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer:\nAnswer: exchange"]], "key": "between"},
  {"name": "two markers with a letter between", "base": "lesson", "changes": [[["outputs", 2, 1], "The shoes are too small.\nAnswer: x Answer: exchange"]], "key": null},
  {"name": "the marker twice in one output only", "base": "lesson", "changes": [[["outputs", 4, 1], "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"]], "key": "twice"},
  {"name": "the marker twice in no output", "base": "lesson", "changes": [[["outputs", 4, 1], "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], [["outputs", 2, 1], "I must finish with a line that starts with the marker and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"]], "key": "twice"},
  {"name": "the marker twice in three outputs", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"]], "key": null},
  {"name": "the marker twice in the practice alone, which is not drawn", "base": "lesson", "changes": [[["outputs", 4, 1], "shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"], [["outputs", 2, 1], "I must finish with a line that starts with the marker and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"], [["practice", "more", 0, 1], "Answer: x The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], [["practice", "more", 1, 1], "Answer: y The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."]], "key": "twice"},
  {"name": "an apostrophe after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: 'shipping'"]], "key": "quote"},
  {"name": "an apostrophe before the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to the customer's old address.\nAnswer: shipping"]], "key": null},
  {"name": "an apostrophe between two markers", "base": "lesson", "changes": [[["outputs", 2, 1], "I must finish with a line that starts with Answer: and one label. The customer's shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"]], "key": null},
  {"name": "double quotes after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: \"shipping\""]], "key": null},
  {"name": "an apostrophe after the last marker of the practice, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)\nIt's sure."]], "key": null},
  {"name": "a text of 33 characters after the last marker", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange or shipping"]], "key": null},
  {"name": "a text of 34 characters after the last marker", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange or shippings"]], "key": "after"},
  {"name": "six line ends after the answer, each written as two", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange\n\n\n\n\n\n"]], "key": null},
  {"name": "six line ends after the answer, each written as two, and a space: one too many", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange \n\n\n\n\n\n"]], "key": "after"},
  {"name": "a backslash after the last marker, written as two, one too many", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange\\or shipping"]], "key": "after"},
  {"name": "a backslash after the last marker, written as two, within the width", "base": "lesson", "changes": [[["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange\\or shippin"]], "key": "inside"},
  {"name": "a line end inside the answer", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: shipping\nsoon"]], "key": "inside"},
  {"name": "a backslash inside the answer", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: ship\\ping"]], "key": "inside"},
  {"name": "a note under the answer of the last output", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: shipping\n(confidence: high)"]], "key": "inside"},
  {"name": "a line end inside an answer of the practice, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one.\nsoon"]], "key": null},
  {"name": "line ends and full stops around the answer, which clean removes", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer:\n. shipping .\n"]], "key": "examples"},
  {"name": "a long text after the last marker of the practice, which is not drawn", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high) and the customer is sure of it, twice over"]], "key": null},
  {"name": "nothing after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer:"]], "key": "answer"},
  {"name": "a full stop alone after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: ."]], "key": "answer"},
  {"name": "spaces and line ends alone after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: \n \n"]], "key": "answer"},
  {"name": "a question mark alone after the last marker", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: ?"]], "key": null},
  {"name": "the last output, without a marker, of 297 characters, read back just in time", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and  This could be shipping."]], "key": null},
  {"name": "the last output, without a marker, of 298 characters, read back too late", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and t This could be shipping."]], "key": "found"},
  {"name": "the tenth output, without a marker, of 385 characters, read back just in time", "base": "lesson", "changes": [[["outputs", 9, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and t This could be refund or exchange."]], "key": null},
  {"name": "the tenth output, without a marker, of 386 characters, read back too late", "base": "lesson", "changes": [[["outputs", 9, 1], "The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and the customer asks where it is now. The order was sent to an old address, and th This could be refund or exchange."]], "key": "found"},
  {"name": "one label for every output as shipped", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t02", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t03", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t04", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t05", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t06", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t07", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t08", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t09", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t10", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t11", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t12", "The customer thinks about it.\nAnswer: so Answer: Refund."]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}}, "key": "shipped"},
  {"name": "two labels as shipped, the fewest", "base": null, "input": {"marker": "Answer:", "labels": ["account", "exchange", "refund", "shipping"], "outputs": [["t01", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t02", "The customer thinks about it.\nAnswer: so Answer: Refund."], ["t03", "The parcel came in the wrong color.\nAnswer: exchange"], ["t04", "The parcel came in the wrong color.\nAnswer: exchange"], ["t05", "The parcel came in the wrong color.\nAnswer: exchange"], ["t06", "The parcel came in the wrong color.\nAnswer: exchange"], ["t07", "The parcel came in the wrong color.\nAnswer: exchange"], ["t08", "The parcel came in the wrong color.\nAnswer: exchange"], ["t09", "The parcel came in the wrong color.\nAnswer: exchange"], ["t10", "The parcel came in the wrong color.\nAnswer: exchange"], ["t11", "exchange            "], ["t12", "exchange            "]], "practice": {"more": [["t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"], ["t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."], ["t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"]]}}, "key": null},
  {"name": "one output as shipped with one of the labels", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"], [["outputs", 7, 1], "Answer: refund? The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"]], "key": "known"},
  {"name": "no output as shipped with one of the labels", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"], [["outputs", 7, 1], "Answer: refund? The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"], [["outputs", 11, 1], "Answer: refund? The order was sent to an old address.\nAnswer: shipping"]], "key": null},
  {"name": "two outputs as shipped with one of the labels", "base": "lesson", "changes": [[["outputs", 0, 1], "Answer: billing? The customer was charged twice and wants the second charge back.\nAnswer: refund"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"]], "key": null},
  {"name": "one output kept", "base": "lesson", "changes": [[["labels"], ["billing", "zebra"]], [["outputs", 6, 1], "Answer: refund? The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"]], "key": "kept"},
  {"name": "no output kept", "base": "lesson", "changes": [[["labels"], ["yes", "zebra"]]], "key": "kept"},
  {"name": "two outputs kept, the fewest", "base": "lesson", "changes": [[["labels"], ["billing", "exchange"]], [["outputs", 7, 1], "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: refund"], [["outputs", 6, 1], "Answer: account? The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"]], "key": null},
  {"name": "every output kept with one label", "base": "lesson", "changes": [[["labels"], ["account", "zebra"]], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"]], "key": "different"},
  {"name": "two different labels kept, the fewest", "base": "lesson", "changes": [[["labels"], ["account", "shipping"]], [["outputs", 5, 1], "Answer: billing? The customer asks to change the email address on the profile.\nAnswer: account"], [["outputs", 1, 1], "Answer: refund? The parcel has not arrived after nine days.\nAnswer: shipping"], [["outputs", 11, 1], "Answer: refund? The order was sent to an old address.\nAnswer: shipping"]], "key": null},
  {"name": "one output set aside", "base": "lesson", "changes": [[["labels"], ["account", "billing", "exchange", "refund", "shipping"]], [["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund"]], "key": "aside"},
  {"name": "no output set aside", "base": "lesson", "changes": [[["labels"], ["account", "billing", "exchange", "refund", "shipping"]], [["outputs", 9, 1], "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund"], [["outputs", 8, 1], "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund\nAnswer: refund"]], "key": "aside"},
  {"name": "two outputs set aside, the fewest", "base": "lesson", "changes": [[["labels"], ["account", "billing", "exchange", "refund", "shipping"]]], "key": null},
  {"name": "no answer that clean changes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: account"], [["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: account"]], "key": "examples"},
  {"name": "one answer that clean changes", "base": "lesson", "changes": [[["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: account"]], "key": "examples"},
  {"name": "three answers that clean changes", "base": "lesson", "changes": [[["outputs", 5, 1], "The customer asks to change the email address on the profile.\nAnswer: Account"]], "key": "examples"},
  {"name": "a full stop after an answer, which clean removes", "base": "lesson", "changes": [[["outputs", 0, 1], "The customer was charged twice and wants the second charge back.\nAnswer: refund."]], "key": "examples"},
  {"name": "the two answers a full stop and small letters", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: account."]], "key": null},
  {"name": "a line end after an answer, which the caption need not name", "base": "lesson", "changes": [[["outputs", 11, 1], "The order was sent to an old address.\nAnswer: shipping\n"]], "key": null},
  {"name": "spaces around an answer, which the caption need not name", "base": "lesson", "changes": [[["outputs", 0, 1], "The customer was charged twice and wants the second charge back.\nAnswer:   refund  "]], "key": null},
  {"name": "a full stop before an answer, which clean removes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: . Account."]], "key": null},
  {"name": "a full stop on the line above an answer, which the practice answer would not read, in one of two outputs kept", "base": "lesson", "changes": [[["labels"], ["billing", "exchange"]], [["outputs", 7, 1], "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: refund"], [["outputs", 6, 1], "Answer: account? The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"], [["outputs", 2, 1], "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: .\nexchange"]], "key": "examples"},
  {"name": "an answer on two lines that clean changes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: .\nAccount"]], "key": "line"},
  {"name": "an answer with a note under it that clean changes", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: Account.\nsure"]], "key": "inside"},
  {"name": "two answers that become two labels", "base": "lesson", "changes": [[["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: SHIPPING"]], "key": "same"},
  {"name": "two answers that become one word that is not a label", "base": "lesson", "changes": [[["outputs", 3, 1], "The customer cannot log in after a password reset.\nAnswer: Billing."], [["outputs", 10, 1], "The customer wants to close the account and to have all data deleted.\nAnswer: BILLING"]], "key": null},
  {"name": "the desk's two answers in small letters", "base": "desk", "changes": [[["outputs", 8, 1], "Answer: access, as it reads at first. But the account works, and it is the app that fails to start after the update.\nAnswer: software"], [["outputs", 10, 1], "The spreadsheet program asks for a license key again after the update.\nAnswer: software"]], "key": "examples"},
  {"name": "no note under an answer in the practice", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"]], "key": "note"},
  {"name": "a note under the last answer of the practice alone", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"], [["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\nAnswer:\nrefund\n(sure)"]], "key": null},
  {"name": "a line under an empty answer in the practice, which is the answer", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"], [["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\nAnswer:\n\nbank transfer"]], "key": "note"},
  {"name": "a note without a marker in the practice", "base": "lesson", "changes": [[["practice", "more", 0, 1], "The customer was charged for a plan that had been cancelled.\nAnswer: refund"], [["practice", "more", 1, 1], "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange"], [["practice", "more", 2, 1], "The customer asks how to pay by bank transfer.\n(confidence: high)"]], "key": "note"},
  {"name": "the reviews without a note", "base": "reviews", "changes": [[["practice", "more", 0, 1], "The reviewer says the pan heats evenly and cleans easily.\nAnswer: positive"], [["practice", "more", 1, 1], "The reviewer found the manual hard to follow, but the drill works.\nAnswer:\nneutral"], [["practice", "more", 2, 1], "The parcel was late, and the reviewer gives the seller one star.\nAnswer: Negative."]], "key": "note"},
  {"name": "what shipped of 31 characters, written whole", "base": "lesson", "changes": [[["outputs", 8, 1], "The parcel is late by ten days."]], "key": null},
  {"name": "what shipped on two lines, of 32 characters once joined, cut", "base": "lesson", "changes": [[["outputs", 8, 1], "The parcel is late.\nNo answer."]], "key": null},
  {"name": "the reviews with a third mixed answer", "base": "reviews", "changes": [[["outputs", 2, 1], "The lamp arrived on time and does what it says, nothing more.\nAnswer: mixed"]], "key": null},
  {"name": "the desk with a third answer in capitals", "base": "desk", "changes": [[["outputs", 9, 1], "The badge reader at the side door does not open for the new staff.\nAnswer: ACCESS or hardware"]], "key": "examples"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))
    reviews, desk = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "reviews": reviews, "desk": desk}[case["base"]])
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
    def test_outputs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"marker": MARKER, "labels": sorted(LABELS), "outputs": [list(pair) for pair in OUTPUTS], "practice": {"more": [list(pair) for pair in practice_answer.MORE]}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in 2 outputs, and nowhere in 1.",
    "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: 11 different labels, and 5 examples with one of the 4.",
    "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
    "Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Account. and ACCOUNT are both account.",
    "What is left counts only when it is one of the labels: 3 outputs are set aside, each with its reason, and never become a label.",
    "With the rule there are 9 examples with 4 different labels, where what shipped wrote 12 examples with 11.",
    "Practice variation: the teacher writes a note under its answer. Of 15 outputs, 9 are kept before the change, and 11 after it.",
]
# The sweep of the count tests, the same in both suites: the lesson's outputs with each of the first 384 characters
# after the last answer, and after the reasoning of t09, which holds no marker; with 25 tickets for the first output;
# each of the three sets of outputs turned round by 0 to 11 rows; each with two neighbouring outputs swapped; the
# lesson's practice with its first output the text of each of the lesson's twelve with a note under it; the last answer
# with 0 to 24 spaces after it; the last output after 0 to 16 sentences more of reasoning; and the last output without
# its marker, from 290 to 300 characters long.
SWEEP_KINDS = ("appended", "unmarked", "ticket", "turned", "swapped", "practice", "padded", "longer", "searched")
SWEEP_POINTS = list(range(0x180))
SWEEP_TICKETS = ["", "t", "t0", "t01", "t001", "t0001", "t00001", "t000001", "T01", "t-1", "t_1", "t.1", "t 1", "t01 ", "\u00e91", "t\u0660\u0661", "t\uff10\uff11",
                 "12345", "123456", "1234567", "abcdef", "abcdefg", "t02", "t12", "t99"]
SWEEP_REASON = "The label is clear. "
SWEEP_UNMARKED = "The order was sent to an old address. " * 8


def own_outputs():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_outputs()
    reviews, desk = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    sets = [("the lesson's outputs", lesson), ("the reviews", reviews), ("the desk", desk)]
    last = lesson["outputs"][11][1]

    def changed(base, change):
        data = copy.deepcopy(base)
        change(data)
        return data

    def swapped(data, place):
        data["outputs"][place], data["outputs"][place + 1] = data["outputs"][place + 1], data["outputs"][place]

    for point in SWEEP_POINTS:
        yield "appended", f"the lesson's outputs with U+{point:04X} after the last answer", changed(lesson, lambda data: data["outputs"][11].__setitem__(1, last + chr(point)))
    for point in SWEEP_POINTS:
        yield "unmarked", f"the lesson's outputs with U+{point:04X} after the reasoning of t09", changed(
            lesson, lambda data: data["outputs"][8].__setitem__(1, lesson["outputs"][8][1] + chr(point)))
    for ticket in SWEEP_TICKETS:
        yield "ticket", f"the lesson's outputs with the ticket {json.dumps(ticket, ensure_ascii=False)} for the first", changed(lesson, lambda data: data["outputs"][0].__setitem__(0, ticket))
    for label, base in sets:
        for turn in range(12):
            yield "turned", f"{label} turned round by {turn} rows", changed(base, lambda data: data.update(outputs=data["outputs"][turn:] + data["outputs"][:turn]))
    for label, base in sets:
        for place in range(11):
            yield "swapped", f"{label} with outputs {place + 1} and {place + 2} swapped", changed(base, lambda data: swapped(data, place))
    for place in range(12):
        yield "practice", f"the lesson's practice with its first output the text of {lesson['outputs'][place][0]} with a note under it", changed(
            lesson, lambda data: data["practice"]["more"][0].__setitem__(1, lesson["outputs"][place][1] + "\n(sure)"))
    for spaces in range(25):
        yield "padded", f"the last answer with {spaces} spaces after it", changed(lesson, lambda data: data["outputs"][11].__setitem__(1, last + " " * spaces))
    for more in range(17):
        yield "longer", f"the last output after {more} sentences more of reasoning", changed(lesson, lambda data: data["outputs"][11].__setitem__(1, SWEEP_REASON * more + last))
    for length in range(290, 301):
        yield "searched", f"the last output without its marker, {length} characters long", changed(lesson, lambda data: data["outputs"][11].__setitem__(1, SWEEP_UNMARKED[:length]))


# The picture that sets the limits, written here again: a ticket from 28 px, before the strips at 70 px; the text of the
# column of the rule from 690 px, before the edge of the canvas at 900 px; in characters of 6.3 px, 0.6 em of the 10.5 px
# text; and each text ends at least 2 px before what follows it.
CHARACTER = 6.3
TICKET_AT, STRIPS_AT, RULE_AT, EDGE, APART = 28, 70, 690, 900, 2
PLAIN_TICKET = set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")
# The outputs hold printable ASCII and line ends alone, as the limits see to it, so the white space that Python strips
# is the space and the line end.
WHITE_ENDS = re.compile(r"\A[ \n]+|[ \n]+\Z")
CLEAN_ENDS = re.compile(r"\A[ .\n]+|[ .\n]+\Z")


def ends_before(start, length, following):
    """Whether a text of `length` characters written from `start` ends at least 2 px before what follows it."""
    return start + CHARACTER * length <= following - APART


def printable(char):
    """Printable ASCII, or a line end."""
    return char == "\n" or " " <= char <= "~"


def written_out_at(place, length):
    """When the strip of the output at `place` is written out in the first step: it grows at 160 characters a second,
    one output 0.18 s after another, from 0.3 s."""
    return 0.3 + place * 0.18 + length / 160


def found_at(place, length, last, marked):
    """When what the rule finds in the output at `place` is shown in the third step: its reading head waits 0.3 s and
    runs back from the end to `last` at 220 characters a second, one output 0.2 s after another, from 0.3 s; then the
    green grows for 0.4 s where there is a marker, and the text appears in 0.25 s."""
    return 0.3 + place * 0.2 + (0.3 + (length - last) / 220) + (0.4 if marked else 0) + 0.25


def small_again(text):
    """Capitals as small letters, one character at a time."""
    return "".join(chr(ord(char) + 32) if "A" <= char <= "Z" else char for char in text)


def repr_again(text):
    """repr, written again: in single quotes, with a line end and a backslash each as two signs."""
    return "'" + "".join({"\\": "\\\\", "\n": "\\n"}.get(char, char) for char in text) + "'"


def short_again(text, width):
    """short, written again: the lines joined by a slash, cut to `width` characters with three dots."""
    line = " / ".join(text.split("\n"))
    return line if len(line) <= width else line[:width - 3] + "..."


def markers_again(text):
    """Every place of the marker, found by a pattern."""
    return [match.start() for match in re.finditer(re.escape(MARKER), text)]


def last_after(text):
    """What follows the last marker, or None where there is none."""
    places = markers_again(text)
    return text[places[-1] + len(MARKER):] if places else None


def clean_again(after):
    """clean, written again: the spaces, line ends and full stops at both ends removed by a pattern, capitals made
    small."""
    return small_again(CLEAN_ENDS.sub("", after))


def first_line_again(after):
    """The practice answer's clean, line by line: the first line that holds a character other than a space, without
    the spaces and full stops around it, in small letters."""
    line = next((one for one in after.split("\n") if one.strip(" ")), "")
    return small_again(re.sub(r"\A[ .]+|[ .]+\Z", "", line))


def examples_again(data):
    """The answers that clean changes beyond the spaces and line ends around them, in the order of the outputs: the
    ticket, the answer as the teacher wrote it without those, and what clean gives back."""
    found = []
    for ticket, text in data["outputs"]:
        after = last_after(text)
        if after is not None:
            written, cleaned = WHITE_ENDS.sub("", after), clean_again(after)
            if written != cleaned:
                found.append({"ticket": ticket, "written": written, "cleaned": cleaned})
    return found


def noted_again(text):
    """A note under the answer: after the last marker, two lines at least that hold a character other than a space."""
    after = last_after(text)
    return after is not None and sum(1 for line in after.split("\n") if line.strip(" ")) >= 2


def trace_worked_out(data):
    """The trace, worked out another way than the lesson's functions: the markers by a pattern, what shipped by a
    pattern after the first of them, the label of the rule and its reason by the walk back from the end
    (lesson_support.read_from_the_end), the text after the last marker written by repr_again and cleaned by a pattern,
    and the practice counted with the walk back and line by line."""
    labels = data["labels"]
    rows = []
    took = []
    for ticket, text in data["outputs"]:
        places = markers_again(text)
        taken = WHITE_ENDS.sub("", text[places[0] + len(MARKER):] if places else text)
        took.append(taken)
        after = last_after(text)
        label, reason = read_from_the_end(text, labels)
        rows.append({"ticket": ticket, "length": len(text), "markers": places,
                     "shipped": {"from": places[0] + len(MARKER) if places else 0, "text": short_again(taken, 31), "known": taken in labels},
                     "rule": {"from": None if after is None else len(text) - len(after), "after": None if after is None else repr_again(after),
                              "cleaned": None if after is None else clean_again(after), "label": label, "reason": reason}})
    kept = [row for row in rows if row["rule"]["label"] is not None]
    everyone = [text for _, text in data["outputs"] + data["practice"]["more"]]
    kept_after = sum(1 for text in everyone if last_after(text) is not None and first_line_again(last_after(text)) in labels)
    return {
        "marker": MARKER, "labels": list(labels), "outputs": rows,
        "shipped": {"examples": len(rows), "different": len(set(took)), "known": sum(1 for taken in took if taken in labels)},
        "rule": {"kept": len(kept), "different": len({row["rule"]["label"] for row in kept}), "rejected": len(rows) - len(kept)},
        "practice": {"outputs": len(everyone), "before": sum(1 for text in everyone if read_from_the_end(text, labels)[0] is not None), "after": kept_after,
                     "rejected": len(everyone) - kept_after},
    }


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way, in the order of the limits. Each is asked
    only once those before it hold."""
    def everyone():
        return data["outputs"] + data["practice"]["more"]

    def texts():
        return [text for _, text in data["outputs"]]

    def afters():
        return [last_after(text) for text in texts()]

    def worked():
        return trace_worked_out(data)

    def between(text):
        places = markers_again(text)
        return len(places) < 2 or bool(text[places[0] + len(MARKER):places[1]].strip(" \n"))

    def found(place, text):
        places = markers_again(text)
        return found_at(place, len(text), places[-1] if places else 0, bool(places)) <= DURATION["last"]

    return [
        ("the input is a marker, labels, outputs and practice", lambda: isinstance(data, dict) and sorted(data) == sorted(INPUT)),
        ("the marker is the one the functions of solution.py look for", lambda: data["marker"] == "Answer:"),
        ("two labels at least, as the captions count them among several", lambda: isinstance(data["labels"], list) and len(data["labels"]) >= 2),
        ("each label of small letters, written between the quotes of the column of the rule before the edge of the canvas",
         lambda: all(isinstance(label, str) and label and all("a" <= char <= "z" for char in label) and ends_before(RULE_AT, len(label) + 2, EDGE) for label in data["labels"])),
        ("the labels in alphabetical order, each once", lambda: sorted(set(data["labels"])) == data["labels"]),
        ("twelve outputs, as the title counts them", lambda: isinstance(data["outputs"], list) and len(data["outputs"]) == 12),
        ("the practice is more outputs", lambda: isinstance(data["practice"], dict) and list(data["practice"]) == ["more"]),
        ("three more, as the line of the practice says", lambda: isinstance(data["practice"]["more"], list) and len(data["practice"]["more"]) == 3),
        ("each output a ticket and a text, two texts", lambda: all(isinstance(one, list) and len(one) == 2 and all(isinstance(part, str) for part in one) for one in everyone())),
        ("each ticket of plain letters and digits, ending at least 2 px before the strips",
         lambda: all(ticket and set(ticket) <= PLAIN_TICKET and ends_before(TICKET_AT, len(ticket), STRIPS_AT) for ticket, _ in data["outputs"])),
        ("a ticket for each output", lambda: len({ticket for ticket, _ in data["outputs"]}) == 12),
        ("each character printable ASCII or a line end", lambda: all(printable(char) for _, text in everyone() for char in text)),
        ("each output long enough for its strip to be seen growing", lambda: all(len(text) >= 20 for text in texts())),
        ("each output holds a character other than white space", lambda: all(text.strip(" \n") for text in texts())),
        ("each strip written out before the first step ends", lambda: all(written_out_at(place, len(text)) <= DURATION["intro"] for place, text in enumerate(texts()))),
        ("the marker twice at most in an output", lambda: all(len(markers_again(text)) <= 2 for text in texts())),
        ("a piece of the reasoning between two markers", lambda: all(between(text) for text in texts())),
        ("the marker twice in two outputs at least", lambda: sum(1 for text in texts() if len(markers_again(text)) == 2) >= 2),
        ("no apostrophe after the last marker", lambda: all(after is None or "'" not in after for after in afters())),
        ("each text after the last marker, as the column writes it, ending at least 2 px before the edge of the canvas",
         lambda: all(after is None or ends_before(RULE_AT, len(repr_again(after)), EDGE) for after in afters())),
        ("an answer after each last marker", lambda: all(after is None or after.strip(" .\n") for after in afters())),
        ("no line end and no backslash inside an answer", lambda: all(after is None or not re.search(r"[\n\\]", CLEAN_ENDS.sub("", after)) for after in afters())),
        ("each reading head done, and what the rule finds shown, before the third step ends", lambda: all(found(place, text) for place, text in enumerate(texts()))),
        ("two different labels at least as shipped", lambda: worked()["shipped"]["different"] >= 2),
        ("as shipped, no example with one of the labels, or two at least", lambda: worked()["shipped"]["known"] != 1),
        ("two outputs kept at least", lambda: worked()["rule"]["kept"] >= 2),
        ("two different labels kept at least", lambda: worked()["rule"]["different"] >= 2),
        ("two outputs set aside at least", lambda: worked()["rule"]["rejected"] >= 2),
        ("exactly two answers that clean changes beyond the spaces and line ends around them", lambda: len(examples_again(data)) == 2),
        ("each of them written on one line", lambda: all("\n" not in example["written"] for example in examples_again(data))),
        ("both one answer once cleaned", lambda: examples_again(data)[0]["cleaned"] == examples_again(data)[1]["cleaned"]),
        ("a note under an answer in the practice", lambda: any(noted_again(text) for _, text in data["practice"]["more"])),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def captions_worked_out(data):
    """The seven captions, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    shipped, rule, practice = trace["shipped"], trace["rule"], trace["practice"]
    twice = sum(1 for row in trace["outputs"] if len(row["markers"]) == 2)
    none = sum(1 for row in trace["outputs"] if not row["markers"])
    first, second = examples_again(data)
    return [
        f"12 outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker Answer: stands: twice in {twice} outputs, and nowhere in {none}.",
        "As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: "
        f"{shipped['different']} different labels, and {shipped['known']} examples with one of the {len(data['labels'])}.",
        "The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.",
        f"Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: {first['written']} and {second['written']} are both {first['cleaned']}.",
        f"What is left counts only when it is one of the labels: {rule['rejected']} outputs are set aside, each with its reason, and never become a label.",
        f"With the rule there are {rule['kept']} examples with {rule['different']} different labels, where what shipped wrote {shipped['examples']} examples with {shipped['different']}.",
        f"Practice variation: the teacher writes a note under its answer. Of {practice['outputs']} outputs, {practice['before']} are kept before the change, and {practice['after']} after it.",
    ]


def lines_worked_out(data):
    """The three lines at the bottom of the finished picture, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    shipped, rule, practice = trace["shipped"], trace["rule"], trace["practice"]
    return [
        f"as shipped, after the first marker: {shipped['examples']} examples with {shipped['different']} different labels, and {shipped['known']} with one of the {len(data['labels'])}",
        f"with the rule, after the last marker and checked: {rule['kept']} examples with {rule['different']} different labels, and {rule['rejected']} set aside",
        f"practice: with a note under the answer in three more outputs, {practice['before']} of {practice['outputs']} are kept before the change and {practice['after']} after",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of twelve outputs, and turns away any input it could not draw
    truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions and the picture say of an input, checked another way: the trace is what the patterns and the
        walk back from the end give, every condition holds of it, and the real functions, called as the lesson calls them,
        do what the captions say. As shipped, whatever follows the first marker is the label, and the whole output
        without one, red where it is not a label; the rule reads what follows the last marker, and where the marker stands
        twice a piece of the reasoning between the two is left out; clean removes the spaces, line ends and full stops
        around the answer and makes capitals small, and exactly two answers change beyond the spaces and line ends around
        them, each on one line, both into one answer; only a label is kept, and each output set aside has its reason; and
        the practice brings a note under an answer, which the practice answer reads past."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        labels = set(data["labels"])
        for (ticket, text), row in zip(data["outputs"], trace["outputs"]):
            where = f"{what}, {ticket}"
            _, marker, following = text.partition(MARKER)
            taken = (following if marker else text).strip()
            self.assertEqual(label_shipped(text), taken, f"{where}: as shipped, whatever follows the first marker, and the whole output without one")
            self.assertEqual((row["shipped"]["text"], row["shipped"]["known"]), (short(taken, 31), taken in labels), f"{where}: red in the column of what shipped where it is not a label")
            self.assertEqual(read(text, labels), read_from_the_end(text, labels), f"{where}: the rule reads from the last marker")
            if len(row["markers"]) == 2:
                self.assertTrue(text[row["markers"][0] + len(MARKER):row["markers"][1]].strip(), f"{where}: a piece of the reasoning between the two markers, which the rule leaves out")
                self.assertEqual(row["rule"]["from"], row["markers"][1] + len(MARKER), f"{where}: the rule reads after the second")
            after = last_after(text)
            if after is not None:
                self.assertEqual((clean(after), repr(after)), (clean_again(after), repr_again(after)), f"{where}: clean, and the text after the marker as Python shows it")
                self.assertNotRegex(clean(after), r"[\n\\]", f"{where}: the answer is written alike before and after it is cleaned")
            label, reason = read(text, labels)
            if label is not None:
                self.assertIn(label, labels, f"{where}: only a label is kept")
            else:
                self.assertEqual(reason, "no marker" if after is None else "not a label", f"{where}: each output set aside has its reason")
        examples = examples_again(data)
        self.assertEqual(examples, examples_of(trace), what)
        self.assertEqual(len(examples), 2, f"{what}: exactly two answers that clean changes, which the caption names")
        self.assertTrue(all("\n" not in example["written"] and clean(example["written"]) == example["cleaned"] for example in examples), f"{what}: each on one line, and cleaned")
        self.assertEqual(examples[0]["cleaned"], examples[1]["cleaned"], f"{what}: both become one answer")
        kept, rejected = collect([tuple(pair) for pair in data["outputs"]], labels)
        self.assertEqual((len(kept), len({one for _, one in kept}), len(rejected)), (trace["rule"]["kept"], trace["rule"]["different"], trace["rule"]["rejected"]),
                         f"{what}: the totals of the rule")
        self.assertEqual((kept, rejected), ([(row["ticket"], row["rule"]["label"]) for row in trace["outputs"] if row["rule"]["label"] is not None],
                                             [(row["ticket"], row["rule"]["reason"]) for row in trace["outputs"] if row["rule"]["label"] is None]),
                         f"{what}: the pairs to train on and those set aside, each in the order of the outputs")
        self.assertTrue(any(noted_again(text) for _, text in data["practice"]["more"]), f"{what}: a note under an answer in the practice")
        everyone = [tuple(pair) for pair in data["outputs"] + data["practice"]["more"]]
        for ticket, text in everyone:
            after = last_after(text)
            if after is not None:
                self.assertEqual(practice_answer.clean(after), first_line_again(after), f"{what}, {ticket}: the practice answer reads the first line that holds a text")
        self.assertEqual((len(collect(everyone, labels)[0]), len(practice_answer.collect(everyone, labels)[0])), (trace["practice"]["before"], trace["practice"]["after"]),
                         f"{what}: the practice")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of twelve outputs (alternate-inputs.json): a teacher that
        reads the sentiment of product reviews, with three labels, where the marker stands twice in three outputs and two
        answers are mixed, which is not a label; then a teacher that sends the tickets of an IT desk to one of five teams,
        where the marker stands twice in four outputs, once where the user wrote it, and no two labels that shipped are
        the same. Each trace (alternate-traces.json) is what the real functions give, and the captions say what was
        found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        for name in ("alternate-inputs.json", "alternate-traces.json"):
            self.assertTrue((FIXTURES / name).read_text(encoding="utf-8").isascii(), f"{name}: plain ASCII, as the outputs are")
        own = own_outputs()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own outputs are traced as before")
        every = [derive_trace(), *traces]
        for data, trace, what in zip([own, *inputs], every, ["the lesson", "the reviews", "the desk"]):
            self.assertEqual(list(data), INPUT, what)
            self.assertEqual(list(data["practice"]), ["more"], what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
        # For each, the labels, the tickets, the markers in each output, what the rule keeps or the reason it sets an
        # output aside, and the totals: the lesson's, the reviews' and the desk's.

        def facts(data, trace):
            return (data["labels"], " ".join(row["ticket"] for row in trace["outputs"]), [len(row["markers"]) for row in trace["outputs"]],
                    [row["rule"]["label"] or f"({row['rule']['reason']})" for row in trace["outputs"]], trace["shipped"], trace["rule"], trace["practice"])

        self.assertEqual([facts(data, trace) for data, trace in zip([own, *inputs], every)], [
            (["account", "exchange", "refund", "shipping"], "t01 t02 t03 t04 t05 t06 t07 t08 t09 t10 t11 t12", [1, 1, 2, 1, 2, 1, 1, 1, 0, 1, 1, 1],
             ["refund", "shipping", "exchange", "account", "refund", "account", "(not a label)", "exchange", "(no marker)", "(not a label)", "account", "shipping"],
             {"examples": 12, "different": 11, "known": 5}, {"kept": 9, "different": 4, "rejected": 3}, {"outputs": 15, "before": 9, "after": 11, "rejected": 4}),
            (["negative", "neutral", "positive"], "r01 r02 r03 r04 r05 r06 r07 r08 r09 r10 r11 r12", [1, 2, 1, 2, 1, 0, 1, 1, 1, 2, 0, 1],
             ["positive", "negative", "neutral", "positive", "negative", "(no marker)", "positive", "(not a label)", "negative", "neutral", "(no marker)", "(not a label)"],
             {"examples": 12, "different": 10, "known": 3}, {"kept": 8, "different": 3, "rejected": 4}, {"outputs": 15, "before": 8, "after": 11, "rejected": 4}),
            (["access", "hardware", "network", "printer", "software"], "i01 i02 i03 i04 i05 i06 i07 i08 i09 i10 i11 i12", [1, 2, 2, 2, 1, 0, 1, 0, 2, 1, 1, 1],
             ["access", "network", "hardware", "software", "printer", "(no marker)", "(not a label)", "(no marker)", "software", "(not a label)", "software", "(not a label)"],
             {"examples": 12, "different": 12, "known": 2}, {"kept": 7, "different": 5, "rejected": 5}, {"outputs": 15, "before": 7, "after": 9, "rejected": 6})])
        # The text after the last marker of each, as the column of the rule writes it, and the two answers that clean
        # changes: a reviewer's mixed feelings, which are not a label, and a team the teacher made up, are set aside.
        self.assertEqual([[row["rule"]["after"] for row in trace["outputs"]] for trace in traces], [
            ["' positive'", "' negative'", "' neutral'", "' positive'", "' Negative.'", None, "' positive'", "' mixed'", "' NEGATIVE'", "' neutral'", None, "' mixed'"],
            ["' access'", "' network'", "' hardware'", "' software'", "' printer'", None, "' email'", None, "' Software.'", "' access or hardware'", "' SOFTWARE'", "' unsure'"]])
        self.assertEqual([examples_again(data) for data in inputs], [
            [{"ticket": "r05", "written": "Negative.", "cleaned": "negative"}, {"ticket": "r09", "written": "NEGATIVE", "cleaned": "negative"}],
            [{"ticket": "i09", "written": "Software.", "cleaned": "software"}, {"ticket": "i11", "written": "SOFTWARE", "cleaned": "software"}]])
        # The practice of each brings three more outputs, each with a note under its answer, which the practice answer
        # reads past; of the desk's, one answer is not a team.
        for data in inputs:
            self.assertEqual([noted_again(text) for _, text in data["practice"]["more"]], [True, True, True])
        self.assertEqual([practice_answer.collect([tuple(pair) for pair in data["outputs"] + data["practice"]["more"]], set(data["labels"]))[1] for data in inputs], [
            [("r06", "no marker"), ("r08", "not a label"), ("r11", "no marker"), ("r12", "not a label")],
            [("i06", "no marker"), ("i07", "not a label"), ("i08", "no marker"), ("i10", "not a label"), ("i12", "not a label"), ("i15", "not a label")]])
        # The labels, the different labels as shipped, the outputs kept with the rule and the outputs that hold the marker
        # twice: no two inputs share any of them.
        features = [(len(data["labels"]), trace["shipped"]["different"], trace["rule"]["kept"], sum(1 for row in trace["outputs"] if len(row["markers"]) == 2))
                    for data, trace in zip([own, *inputs], every)]
        self.assertEqual(features, [(4, 11, 9, 2), (3, 10, 8, 3), (5, 12, 7, 4)])
        for one in range(3):
            for other in range(one + 1, 3):
                for which in range(4):
                    self.assertNotEqual(features[one][which], features[other][which], f"each further input is another set of outputs than the lesson's: {one}, {other}, {which}")
        self.assertEqual([lines_of(trace) for trace in traces], [lines_worked_out(data) for data in inputs])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in every:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (186, 186))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 53)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits keep the outputs to what both do alike: Python writes a text that holds
        # an apostrophe between double quotes, where the model writes single ones; its strip takes a file separator and a
        # no-break space for white space, where the model strips only the space, the tab, the line end, the return, the
        # vertical tab and the form feed; and its splitlines ends a line at a return, where the model splits at line ends
        # alone. Each is refused, and an apostrophe in the reasoning, which the column of the rule never writes, is drawn.
        self.assertEqual([repr("a'b"), "refund\x1c".strip(), "refund\xa0".strip(), " refund\rsure".strip().splitlines()], ["\"a'b\"", "refund", "refund", ["refund", "sure"]])
        by_name = {name: data for name, data, _ in cases}
        for name, found in (("an apostrophe after the last marker", "quote"), ("U+0027 in the reasoning of the last output", None),
                            ("U+001C in the reasoning of the last output", "alphabet"), ("U+00A0 in the reasoning of the last output", "alphabet"),
                            ("U+000D in the reasoning of the last output", "alphabet"), ("a return at the end of a practice output", "alphabet"),
                            ("a lone surrogate in the reasoning of the last output", "alphabet"), ("a fifth key named __proto__", "input"),
                            ("a backslash inside the answer", "inside"), ("a line end inside the answer", "inside")):
            self.assertEqual(limits_broken(by_name[name]), [found] if found else [], name)
        # A ticket of 6 characters of 6.3 px from 28 px ends at 65.8, at least 2 px before the strips at 70 px, and one
        # of 7 at 72.1. A text of 33 characters from 690 px ends at 897.9, at least 2 px before the edge of the canvas at
        # 900 px, and one of 34 at 904.2. A strip of 339 characters, the twelfth, is written out 4.39875 s into the first
        # step, which lasts 4.4 s, and one of 340 at 4.405; the first, of 656, at 4.4, and of 657 at 4.40625. The twelfth
        # head without a marker runs back 297 characters, and the tenth 385, and what each finds is shown 4.4 s into the
        # third step, which lasts 4.4 s; one more character, 4.404545 s.
        self.assertEqual((COUNT, MORE, ID, RULE, LABEL, SHORTEST), (12, 3, 6, 33, 31, 20))
        self.assertEqual([round(at + CHARACTER * length, 6) for at, length in ((28, 6), (28, 7), (690, 33), (690, 34))], [65.8, 72.1, 897.9, 904.2])
        self.assertEqual([round(written_out_at(place, length), 6) for place, length in ((11, 339), (11, 340), (0, 656), (0, 657))], [4.39875, 4.405, 4.4, 4.40625])
        self.assertEqual([round(found_at(place, length, 0, False), 6) for place, length in ((11, 297), (11, 298), (9, 385), (9, 386))], [4.4, 4.404545, 4.4, 4.404545])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's outputs with each of the first 384 characters after the last answer, and after the reasoning of
        t09, which holds no marker; with 25 tickets for the first output; each of the three sets of outputs turned round
        by 0 to 11 rows; each with two neighbouring outputs swapped; the lesson's practice with its first output the text
        of each of the lesson's twelve with a note under it; the last answer with 0 to 24 spaces after it; the last output
        after 0 to 16 sentences more of reasoning; and the last output without its marker, from 290 to 300 characters
        long: the limits draw exactly those every condition holds of, worked out here,
        67, 96, 11, 36, 33, 12, 23, 15 and 8 of each, and refuse every other. The captions of each are read at 60
        characters a second at most. The node suite holds the model to the same counts."""
        allowed_of = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed_of[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"appended": 384, "unmarked": 384, "ticket": 25, "turned": 36, "swapped": 33, "practice": 12, "padded": 25, "longer": 17, "searched": 11})
        self.assertEqual((allowed_of, longest), ({"appended": 67, "unmarked": 96, "ticket": 11, "turned": 36, "swapped": 33, "practice": 12, "padded": 23, "longer": 15, "searched": 8}, 109), "the counts allowed, and the longest line at the bottom in the sweep")
        self.assertLessEqual(fastest, 60)


if __name__ == "__main__":
    unittest.main()
