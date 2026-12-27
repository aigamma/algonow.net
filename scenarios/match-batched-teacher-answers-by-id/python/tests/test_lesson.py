"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve tickets of the lesson and on small replies made for
one purpose each. The same functions on 2,000 seeded tickets, with a teacher
that makes seeded faults, are measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from by_id import practice_answer, solution, starter
from by_id.solution import LABELS, PREFACE, ROUNDS, SAYS, SIZE, SKIPS, TICKETS, as_shipped, batches, by_the_rule, prompt, read, teacher, wrong

SECOND, THIRD = TICKETS[4:8], TICKETS[8:]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_tickets_and_a_teacher_with_two_faults(self):
        names = [name for name, text in TICKETS]
        self.assertEqual([LABELS, SIZE, ROUNDS, len(TICKETS), names[0], names[-1], list(SAYS) == names, all(label in LABELS for label in SAYS.values()), SKIPS, PREFACE, SAYS["t10"] == SAYS["t11"], SAYS["t06"] != SAYS["t07"]],
                         [["billing", "login", "refund", "other"], 4, 3, 12, "t01", "t12", True, True, {1: "t06"}, {2: "Here are the labels:"}, True, True],
                         "the teacher leaves out t06 in call 1 and begins call 2 with a line that is no answer; t10 and t11 have the same label, so one shifted label will be right by luck")

    def test_the_python_constructs_do_what_the_page_says(self):
        with self.assertRaises(ValueError):
            list(zip(["a", "b", "c"], ["x", "y"], strict=True))
        merged = {"a": 1}
        merged.update({"b": 2})
        self.assertEqual([list(range(0, 10, 4)), [1, 2, 3][2:6], list(zip(["a", "b", "c"], ["x", "y"])), "t06: login".partition(": "), "Here are the labels:".partition(": "), merged, {1: "t06"}.get(0), "a\nb" == "\n".join(["a", "b"]),
                          ["p"] + ["a", "b"], f"{'t05':<7}|{'billing':<17}|", {}.get("t08", "(no label)")],
                         [[0, 4, 8], [3], [("a", "x"), ("b", "y")], ("t06", ": ", "login"), ("Here are the labels:", "", ""), {"a": 1, "b": 2}, None, True, ["p", "a", "b"], "t05    |billing          |", "(no label)"],
                         "zip stops at the shorter list and says nothing; partition gives three parts whether or not the separator is there")

    def test_batches_cuts_a_list_into_calls(self):
        self.assertEqual([[[name for name, text in batch] for batch in batches(TICKETS, SIZE)], batches(list(range(5)), 2), batches([], 4), batches([1, 2], 5), batches(TICKETS, SIZE)[1] == SECOND],
                         [[["t01", "t02", "t03", "t04"], ["t05", "t06", "t07", "t08"], ["t09", "t10", "t11", "t12"]], [[0, 1], [2, 3], [4]], [], [[1, 2]], True])

    def test_prompt_puts_every_ticket_in_with_its_id(self):
        text = prompt(SECOND)
        self.assertEqual(text.split("\n"), ["Label each ticket as one of: billing, login, refund, other.", "Answer with one line for each ticket: its id, a colon, and the label.", "t05: My card was declined at checkout",
                                            "t06: I cannot sign in on my phone", "t07: The invoice shows the wrong plan", "t08: I want a refund for last year"])
        self.assertEqual(len(prompt([]).split("\n")), 2)

    def test_the_stand_in_teacher_answers_from_its_table_and_plays_two_faults(self):
        self.assertEqual([teacher(TICKETS[:4], 0, False), teacher(TICKETS[:4], 0, True), teacher(SECOND, 1, False), teacher(SECOND, 1, True), teacher(THIRD, 2, False), teacher(THIRD, 2, True)[:2], teacher(SECOND, 5, True),
                          teacher([TICKETS[5]], 1, True), teacher([TICKETS[5]], 3, True), teacher([], 2, True)],
                         [["billing", "login", "refund", "other"], ["t01: billing", "t02: login", "t03: refund", "t04: other"], ["billing", "billing", "refund"], ["t05: billing", "t07: billing", "t08: refund"],
                          ["Here are the labels:", "login", "refund", "refund", "other"], ["Here are the labels:", "t09: login"], ["t05: billing", "t06: login", "t07: billing", "t08: refund"], [], ["t06: login"], ["Here are the labels:"]],
                         "call 1 has no line for t06, call 2 begins with a line that is no answer, and any other call is one line for each ticket")

    def test_as_shipped_one_missing_line_shifts_every_label_after_it(self):
        labels, calls = as_shipped(TICKETS)
        self.assertEqual([calls, len(labels), [labels.get(name) for name, text in TICKETS[:4]], [labels.get(name) for name, text in SECOND], [SAYS[name] for name, text in SECOND], "t08" in labels],
                         [3, 11, ["billing", "login", "refund", "other"], ["billing", "billing", "refund", None], ["billing", "login", "billing", "refund"], False],
                         "t06 gets the label of t07 and t07 the label of t08; t08 gets none, and zip does not say that it ran out of lines")

    def test_as_shipped_a_line_that_is_no_answer_is_stored_as_a_label(self):
        labels, calls = as_shipped(TICKETS)
        self.assertEqual([[labels[name] for name, text in THIRD], [SAYS[name] for name, text in THIRD], wrong(labels), [name for name in labels if labels[name] not in LABELS], [name for name, text in TICKETS[4:] if labels.get(name) == SAYS[name]]],
                         [["Here are the labels:", "login", "refund", "refund"], ["login", "refund", "refund", "other"], 5, ["t09"], ["t05", "t11"]],
                         "all four labels of the call move down by one; the one of t11 is still right, because t10 has the same label: 5 of 11 labels are not what the teacher said")

    def test_read_takes_a_label_by_its_id(self):
        whole = ["t05: billing", "t06: login", "t07: billing", "t08: refund"]
        mixed = ["t07: billing", "Here are the labels:", "t99: login", "t05: maybe", "t05 billing", "t08: refund", "t08: other", "t01: billing", "", "t06:login", "t06:  login"]
        self.assertEqual([read(SECOND, whole), read(SECOND, whole[::-1]), read(SECOND, mixed), read(SECOND, []), read([], ["t05: billing"]), read(SECOND, teacher(SECOND, 1, True)), read(THIRD, teacher(THIRD, 2, True))],
                         [({"t05": "billing", "t06": "login", "t07": "billing", "t08": "refund"}, 0), ({"t08": "refund", "t07": "billing", "t06": "login", "t05": "billing"}, 0), ({"t07": "billing", "t08": "refund"}, 9), ({}, 0), ({}, 1),
                          ({"t05": "billing", "t07": "billing", "t08": "refund"}, 0), ({"t09": "login", "t10": "refund", "t11": "refund", "t12": "other"}, 1)],
                         "the order of the lines does not matter; a line with no id of the call, a label that is none of the four, a second line for an id, or no colon and space does not count")

    def test_by_the_rule_asks_again_for_a_ticket_without_a_line(self):
        labels, counts, waiting = by_the_rule(TICKETS)
        self.assertEqual([labels == SAYS, wrong(labels), counts, waiting, list(labels)[-1]], [True, 0, {"calls": 4, "asked": 13, "strays": 1}, [], "t06"],
                         "four calls: three of four tickets and one of t06 alone; every label is what the teacher said, and the line that was no answer is counted and left out")
        self.assertEqual([by_the_rule([]), by_the_rule(TICKETS[:4])], [({}, {"calls": 0, "asked": 0, "strays": 0}, []), ({name: SAYS[name] for name, text in TICKETS[:4]}, {"calls": 1, "asked": 4, "strays": 0}, [])])

    def test_a_ticket_that_never_gets_a_line_is_given_back_after_three_rounds(self):
        before = dict(SKIPS)
        try:
            for call in range(10):
                SKIPS[call] = "t06"
            labels, counts, waiting = by_the_rule(TICKETS)
        finally:
            SKIPS.clear()
            SKIPS.update(before)
        self.assertEqual([len(labels), "t06" in labels, counts, waiting, SKIPS], [11, False, {"calls": 5, "asked": 14, "strays": 1}, [TICKETS[5]], {1: "t06"}],
                         "t06 is asked three times, in a call of four and twice alone, and is then given back without a label: the loop has an end")

    def test_wrong_counts_labels_that_are_not_what_the_teacher_said(self):
        self.assertEqual([wrong({}), wrong(SAYS), wrong({"t01": "login", "t02": "login", "t03": "Here are the labels:"}), wrong(as_shipped(TICKETS)[0])], [0, 0, 2, 5])

    def test_inputs_are_not_modified(self):
        tickets, says, skips, preface = list(TICKETS), dict(SAYS), dict(SKIPS), dict(PREFACE)
        as_shipped(TICKETS)
        by_the_rule(TICKETS)
        read(SECOND, ["t05: billing"])
        self.assertEqual([TICKETS, SAYS, SKIPS, PREFACE], [tickets, says, skips, preface])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its read replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def read(batch, lines):")
        end = source.index("def by_the_rule(tickets):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: an id with two different labels gets none; got {'t01': 'billing', 't02': 'login', 't04': 'other'}\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        labels, counts, waiting = starter.by_the_rule(starter.TICKETS)
        self.assertEqual([labels["t03"], starter.SAYS["t03"], starter.wrong(labels), counts, starter.teacher(starter.TICKETS[:4], 0), starter.TWICE],
                         ["billing", "refund", 1, {"calls": 2, "asked": 8, "strays": 1}, ["t01: billing", "t02: login", "t03: billing", "t03: refund", "t04: other"], {0: ("t03", "billing")}],
                         "as shipped the first of the two lines for t03 is taken: billing, where the teacher says refund when it is asked alone")

    def test_starter_check_catches_a_version_that_takes_the_last_of_two_lines(self):
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        stub = source[source.index("def read(batch, lines):"):source.index("def by_the_rule(tickets):")].rstrip()
        body = stub.replace("if name in names and name not in found and label in LABELS:", "if name in names and label in LABELS:")
        self.assertEqual(self.first_line_of(body), "NOT OK: an id with two different labels gets none; got {'t01': 'billing', 't02': 'refund', 't04': 'other'}", "the last of two lines is as much a guess as the first")

    def test_starter_check_catches_a_version_that_forgets_what_it_dropped(self):
        body = self.ANSWER.replace("found, strays, dropped = {}, 0, []", "found, strays = {}, 0").replace(" or name in dropped:", ":").replace("            dropped.append(name)\n", "")
        self.assertNotIn("dropped", body)
        self.assertEqual(self.first_line_of(body), "NOT OK: a third line does not bring the label back; got {'t02': 'login', 't03': 'refund'}", "an id that was dropped must stay dropped for the rest of the reply")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def read(batch, lines):
    names = []
    for ticket in batch:
        names.append(ticket[0])
    said = {}
    for line in lines:
        parts = line.split(": ")
        if len(parts) == 2 and parts[0] in names and parts[1] in LABELS:
            if parts[0] not in said:
                said[parts[0]] = []
            if parts[1] not in said[parts[0]]:
                said[parts[0]].append(parts[1])
    found = {}
    for name in said:
        if len(said[name]) == 1:
            found[name] = said[name][0]
    return found, len(lines) - len(found)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_no_label_to_an_id_with_two_different_labels(self):
        batch = practice_answer.TICKETS[:4]
        got = [practice_answer.read(batch, lines) for lines in (["t01: billing", "t02: login", "t02: refund", "t04: other"], ["t02: login", "t02: login"], ["t02: login", "t02: refund", "t02: login", "t03: refund"], ["t02: login", "t02: maybe"],
                                                               ["t01: billing", "t99: login", "nothing"], [])]
        self.assertEqual(got, [({"t01": "billing", "t04": "other"}, 2), ({"t02": "login"}, 1), ({"t03": "refund"}, 3), ({"t02": "login"}, 1), ({"t01": "billing"}, 2), ({}, 0)],
                         "two lines with the same label are one answer, and a line whose label is none of the four is no answer and so no second one")
        labels, counts, waiting = practice_answer.by_the_rule(practice_answer.TICKETS)
        self.assertEqual([labels == practice_answer.SAYS, practice_answer.wrong(labels), counts, waiting, practice_answer.teacher([practice_answer.TICKETS[2]], 2)], [True, 0, {"calls": 3, "asked": 9, "strays": 2}, [], ["t03: refund"]],
                         "t03 gets no label from the first call, is asked again alone, and then has what the teacher says")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def read(batch, lines):"))
        self.assertEqual(segment(answer, "def by_the_rule(tickets):"), segment(source, "def by_the_rule(tickets):"))
        self.assertEqual(segment(source, "def batches(items, size):", "def teacher(batch, call):"), segment(text, "def batches(items, size):", "def prompt(batch):"), "the practice file cuts its calls as the worked example does")
        self.assertEqual(segment(source, "def by_the_rule(tickets):", 'if __name__ == "__main__":'), segment(text, "def by_the_rule(tickets):", 'if __name__ == "__main__":').replace('counts["calls"], True)', 'counts["calls"])'),
                         "the practice file has the rule of the worked example, with a teacher that always writes ids")
        self.assertEqual(segment(source, "    names = []", "def by_the_rule(tickets):"), segment(text, "    names = []", "def by_the_rule(tickets):"), "as shipped the practice file reads a reply as the worked example does")


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"labels": LABELS, "size": SIZE, "rounds": ROUNDS, "tickets": [list(ticket) for ticket in TICKETS], "says": SAYS, "skips": {"1": "t06"}, "preface": {"2": "Here are the labels:"},
                                "practice": {"tickets": [list(ticket) for ticket in starter.TICKETS], "says": starter.SAYS, "twice": {"0": ["t03", "billing"]}}})
        self.assertEqual([starter.TICKETS, starter.SAYS, starter.TWICE, starter.SIZE, starter.ROUNDS, starter.LABELS], [practice_answer.TICKETS, practice_answer.SAYS, practice_answer.TWICE, SIZE, ROUNDS, LABELS])
        self.assertEqual([starter.TICKETS, starter.SAYS], [TICKETS[:8], {name: SAYS[name] for name, text in TICKETS[:8]}], "the practice file has the first eight tickets of the worked example")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([[len(call["lines"]) for call in trace["shipped"]["calls"]], trace["shipped"]["wrong"], len(trace["shipped"]["labels"]), [call["asked"] for call in trace["ruled"]["calls"]][3], trace["ruled"]["calls"][1]["lines"],
                          trace["ruled"]["wrong"], trace["ruled"]["counts"], trace["practice"]["shipped"]["labels"]["t03"], trace["practice"]["answer"]["labels"]["t03"], [len(trace["practice"][key]["calls"]) for key in ("shipped", "answer")],
                          solution.teacher(SECOND, 1, True)],
                         [[4, 3, 5], 5, 11, ["t06"], ["t05: billing", "t07: billing", "t08: refund"], 0, {"calls": 4, "asked": 13, "strays": 1}, "billing", "refund", [2, 3], ["t05: billing", "t07: billing", "t08: refund"]],
                         "the trace is written down while the real functions run, and the teacher of the file is put back afterwards")


if __name__ == "__main__":
    unittest.main()
