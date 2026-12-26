"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every label is compared with
one found another way, by walking back from the end of the output one place
at a time (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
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


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    output its length, the places of its markers, where the label that
    shipped begins and what it is, and where the label of the rule begins,
    with what follows the last marker, the same cleaned, and the label or
    the reason; then the totals and the practice variation."""
    kept, rejected = collect(OUTPUTS, LABELS)
    labels = dict(kept)
    reasons = dict(rejected)
    rows = []
    shipped = []
    for ticket, output in OUTPUTS:
        places = [place for place in range(len(output)) if output.startswith(MARKER, place)]
        before, marker, after = output.rpartition(MARKER)
        shipped.append(label_shipped(output))
        rows.append({
            "ticket": ticket, "length": len(output), "markers": places,
            "shipped": {"from": places[0] + len(MARKER) if places else 0, "text": short(shipped[-1], 31), "known": shipped[-1] in LABELS},
            "rule": {"from": places[-1] + len(MARKER) if places else None, "after": repr(after) if places else None, "cleaned": clean(after) if places else None,
                     "label": labels.get(ticket), "reason": reasons.get(ticket)},
        })
    more = practice_answer.OUTPUTS + practice_answer.MORE
    before = collect(more, LABELS)
    after = practice_answer.collect(more, LABELS)
    return {
        "marker": MARKER,
        "labels": sorted(LABELS),
        "outputs": rows,
        "shipped": {"examples": len(shipped), "different": len(set(shipped)), "known": sum(1 for label in shipped if label in LABELS)},
        "rule": {"kept": len(kept), "different": len(set(labels.values())), "rejected": len(rejected)},
        "practice": {"outputs": len(more), "before": len(before[0]), "after": len(after[0]), "rejected": len(after[1])},
    }


class AnimationFixtures(unittest.TestCase):
    def test_outputs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "outputs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"marker": MARKER, "labels": sorted(LABELS), "outputs": [list(pair) for pair in OUTPUTS], "practice": {"more": [list(pair) for pair in practice_answer.MORE]}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
