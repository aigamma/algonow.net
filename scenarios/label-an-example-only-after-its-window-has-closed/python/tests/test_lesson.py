"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: days are compared with days
counted one at a time on a calendar written out by hand, and the label with
one made from the days of the window written out as text (lesson_support.py).
What the rule and three other ways of labeling do on a seeded history of
tickets is measured beside this file in test_measurements.py."""
import json
import random
import unittest
from datetime import date, timedelta

from lesson_support import FIXTURES, PACKAGE, days_another_way, expected, label_another_way, later, next_day, parts, run_alone, run_source_alone, text
from label_window import practice_answer, starter
from label_window.solution import LATER, MONTH_LATER, TICKETS, TODAY, WINDOW, as_shipped, changed, days_between, label, tally, text_of


def seeded_day(rng):
    """A day between 2023 and 2029, as text: across leap days and ends of years."""
    return later("2023-01-01", int(rng.random() * 2500))


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_tickets_and_a_snapshot(self):
        self.assertEqual([[name for name, opened, escalated in TICKETS], TODAY, WINDOW, LATER, MONTH_LATER], [["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8"], "2026-03-31", 14, {"t6": "2026-04-01"}, "2026-04-30"])
        self.assertEqual([opened for name, opened, escalated in TICKETS], sorted(opened for name, opened, escalated in TICKETS), "the tickets stand in the order they were opened")
        self.assertTrue(all(escalated is None or opened <= escalated < TODAY for name, opened, escalated in TICKETS), "an escalation on file lies on or after the opening, and before the day of the snapshot")
        self.assertEqual([[days_between(opened, TODAY) for name, opened, escalated in TICKETS], [days_between(opened, escalated) if escalated else None for name, opened, escalated in TICKETS]],
                         [[29, 27, 25, 21, 17, 11, 7, 2], [3, None, 22, None, 6, None, 2, None]], "five windows have closed and three are open; one escalation came on day 22, after its window")
        self.assertTrue(all(TODAY <= day < MONTH_LATER for day in LATER.values()) and all(escalated is None for name, opened, escalated in TICKETS if name in LATER), "what came later came after the snapshot, to a ticket without an escalation")
        self.assertTrue(all(days_between(opened, MONTH_LATER) >= WINDOW for name, opened, escalated in TICKETS), "a month later every window has closed")

    def test_the_python_constructs_do_what_the_page_says(self):
        gap = date.fromisoformat("2026-03-31") - date.fromisoformat("2026-03-02")
        self.assertEqual([type(gap) is timedelta, gap.days, date.fromisoformat("2026-03-02") < date.fromisoformat("2026-03-31")], [True, 29, True], "one day less another is a number of days")
        with self.assertRaises(TypeError):
            "2026-03-31" - "2026-03-02"
        zero = 0
        self.assertEqual([None == zero, None is None, zero is None, not None, not zero, bool(None) == bool(zero)], [False, True, False, True, True, True],
                         "None is not 0, but both count as false: so the code asks is None, and never if not answer")
        later_on = {"t6": "2026-04-01"}
        self.assertEqual([later_on.get("t6", None), later_on.get("t1", "2026-03-05"), later_on.get("t2", None), later_on], ["2026-04-01", "2026-03-05", None, {"t6": "2026-04-01"}], "get gives the value of a key, or the second argument when the key is not there")
        name, opened, escalated = TICKETS[0]
        yes, no, _ = (2, 3, 3)
        self.assertEqual([name, opened, escalated, yes + no, f"{'t1':<8}|", f"{7:>4}|", f"{'no':<12}|", ", ".join(["t6"]), ", ".join([])], ["t1", "2026-03-02", "2026-03-05", 5, "t1      |", "   7|", "no          |", "t6", ""])

    def test_days_between_counts_days_across_months_and_years(self):
        self.assertEqual([days_between("2026-03-02", "2026-03-31"), days_between("2026-03-31", "2026-03-02"), days_between("2026-03-31", "2026-03-31"), days_between("2026-03-20", "2026-04-03"), days_between("2025-12-31", "2026-01-01"),
                          days_between("2026-02-28", "2026-03-01"), days_between("2028-02-28", "2028-03-01"), days_between("2026-01-01", "2027-01-01"), days_between("2028-01-01", "2029-01-01")], [29, -29, 0, 14, 1, 1, 2, 365, 366])
        rng = random.Random(11210)
        for _ in range(400):
            first, second = seeded_day(rng), seeded_day(rng)
            self.assertEqual(days_between(first, second), days_another_way(first, second), f"{first} to {second}")
            self.assertEqual(days_between(first, second), -days_between(second, first))

    def test_as_shipped_gives_a_no_to_every_ticket_without_an_escalation_on_file(self):
        self.assertEqual([as_shipped(None), as_shipped("2026-03-05"), [as_shipped(escalated) for name, opened, escalated in TICKETS]], [0, 1, [1, 0, 1, 0, 1, 0, 1, 0]])
        by_name = {name: (opened, escalated) for name, opened, escalated in TICKETS}
        self.assertEqual([as_shipped(by_name["t8"][1]), as_shipped(by_name["t2"][1]), days_between(by_name["t8"][0], TODAY), days_between(by_name["t2"][0], TODAY)], [0, 0, 2, 27], "the ticket of 2 days gets the same no as the ticket of 27 days")
        self.assertEqual([as_shipped(LATER.get(name, escalated)) for name, opened, escalated in TICKETS], [1, 0, 1, 0, 1, 1, 1, 0], "a month later the no of t6 has become a yes")

    def test_label_waits_while_the_window_is_open(self):
        self.assertEqual([label(opened, escalated, TODAY, WINDOW) for name, opened, escalated in TICKETS], [1, 0, 0, 0, 1, None, None, None])
        self.assertEqual([label("2026-03-17", None, TODAY, WINDOW), label("2026-03-18", None, TODAY, WINDOW), label("2026-03-17", "2026-03-18", TODAY, WINDOW), label("2026-03-18", "2026-03-18", TODAY, WINDOW)], [0, None, 1, None],
                         "a ticket opened on March 17 has its 14 days on file on March 31; one opened on March 18 has 13, and waits, with an escalation or without")
        self.assertEqual([label("2026-03-31", None, TODAY, WINDOW), label("2026-04-02", None, TODAY, WINDOW), label("2026-03-30", None, TODAY, 1), label("2026-03-31", None, TODAY, 1)], [None, None, 0, None], "a ticket of the day of the snapshot or later waits; with a window of 1 day, the ticket of the day before has a label")
        self.assertEqual([label(opened, LATER.get(name, escalated), MONTH_LATER, WINDOW) for name, opened, escalated in TICKETS], [1, 0, 0, 0, 1, 1, 1, 0], "a month later every ticket has its label")

    def test_label_counts_an_escalation_only_inside_the_window(self):
        self.assertEqual([label("2026-03-02", "2026-03-02", TODAY, WINDOW), label("2026-03-02", "2026-03-15", TODAY, WINDOW), label("2026-03-02", "2026-03-16", TODAY, WINDOW), label("2026-03-02", "2026-03-30", TODAY, WINDOW)], [1, 1, 0, 0],
                         "the day of the opening is the first day of the window and March 15 is its last: an escalation on March 16 is outside")
        self.assertEqual([label("2026-03-06", "2026-03-28", TODAY, WINDOW), label("2026-03-06", "2026-03-28", TODAY, 30), label("2026-03-06", "2026-03-28", MONTH_LATER, 30), label("2026-03-06", "2026-03-28", MONTH_LATER, 22), label("2026-03-06", "2026-03-28", MONTH_LATER, 23)],
                         [0, None, 1, 0, 1], "t3 was escalated on its day 22: a no for a window of 14 days, and a yes for one of 30 days, once that one has closed")

    def test_label_agrees_with_a_label_made_another_way(self):
        rng = random.Random(11211)
        seen = {None: 0, 0: 0, 1: 0}
        for _ in range(2000):
            opened = seeded_day(rng)
            window = 1 + int(rng.random() * 30)
            today = later(opened, int(rng.random() * 70) - 5)
            escalated = later(opened, int(rng.random() * 45)) if rng.random() < 0.6 else None
            got = label(opened, escalated, today, window)
            self.assertEqual(got, label_another_way(opened, escalated, today, window), f"{opened} {escalated} {today} {window}")
            seen[got] += 1
        self.assertEqual(seen, {None: 557, 0: 1177, 1: 266}, "each of the three answers comes up hundreds of times")

    def test_a_label_once_given_never_changes(self):
        rng = random.Random(11212)
        flipped, given = 0, 0
        for _ in range(600):
            opened = seeded_day(rng)
            happened = later(opened, int(rng.random() * 40)) if rng.random() < 0.5 else None
            ruled, shipped = [], []
            for offset in range(0, 61, 3):
                today = later(opened, offset)
                on_file = happened if happened is not None and happened < today else None
                ruled.append(label(opened, on_file, today, WINDOW))
                shipped.append(as_shipped(on_file))
            answers = [answer for answer in ruled if answer is not None]
            self.assertEqual(len(set(answers)), 1, "the label of the rule is the same at every later snapshot")
            self.assertEqual(ruled[:5] + [answer is None for answer in ruled[5:]], [None] * 5 + [False] * 16, "it is given from day 14 on, and never taken back")
            self.assertEqual(shipped, sorted(shipped), "as shipped a no can become a yes, and never the other way")
            flipped += len(set(shipped)) - 1
            given += 1
        self.assertEqual([given, flipped > 200], [600, True], "as shipped the label of every ticket with an escalation changes at some snapshot")

    def test_label_refuses_an_escalation_before_the_opening(self):
        with self.assertRaises(ValueError) as caught:
            label("2026-03-10", "2026-03-09", TODAY, WINDOW)
        self.assertEqual(str(caught.exception), "escalated on 2026-03-09, before it was opened on 2026-03-10")
        with self.assertRaises(ValueError):
            label("2026-03-29", "2026-03-01", TODAY, WINDOW)
        self.assertEqual(label("2026-03-10", "2026-03-10", TODAY, WINDOW), 1, "an escalation on the day of the opening is inside the window")

    def test_tally_and_changed_count_and_leave_their_input_alone(self):
        before = {"a": 1, "b": 0, "c": None, "d": 1, "e": 0}
        after = {"a": 1, "b": 1, "c": 1, "d": 0, "e": 0}
        self.assertEqual([tally(before), tally(after), tally({}), changed(before, after), changed(after, before), changed(before, before), changed({}, {})], [(2, 2, 1), (3, 2, 0), (0, 0, 0), ["b", "d"], ["b", "c", "d"], [], []],
                         "a label that was not given yet cannot change, so c is not counted; the other way around, a label that is taken back has changed")
        self.assertEqual(changed({"z": 0, "a": 1}, {"a": 0, "z": 1}), ["z", "a"], "the names come in the order of the first dictionary")
        self.assertEqual([before, after, [text_of(None), text_of(1), text_of(0)]], [{"a": 1, "b": 0, "c": None, "d": 1, "e": 0}, {"a": 1, "b": 1, "c": 1, "d": 0, "e": 0}, ["not yet", "yes", "no"]])
        tickets = list(TICKETS)
        for name, opened, escalated in TICKETS:
            label(opened, escalated, TODAY, WINDOW)
        self.assertEqual([TICKETS, LATER], [tickets, {"t6": "2026-04-01"}])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its ready_on replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def ready_on(opened, window):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a ticket opened on 2026-03-02 is ready on '2026-03-16'; got '2026-03-02'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.ready_on("2026-03-20", 14), starter.TICKETS == TICKETS, starter.TODAY, starter.WINDOW], ["2026-03-20", True, TODAY, WINDOW], "as shipped the day of the opening comes back")
        self.assertEqual([starter.label("2026-03-17", None, TODAY, WINDOW), starter.label("2026-03-18", None, TODAY, WINDOW), starter.label("2026-03-02", "2026-03-15", TODAY, WINDOW), starter.label("2026-03-02", "2026-03-16", TODAY, WINDOW), starter.days_between("2026-03-02", TODAY)],
                         [0, None, 1, 0, 29], "the practice file has the label of the worked example, to the day")

    def test_starter_check_catches_a_version_that_returns_a_date_and_not_its_text(self):
        body = '''def ready_on(opened, window):
    return date.fromisoformat(opened) + timedelta(days=window)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a ticket opened on 2026-03-02 is ready on '2026-03-16'; got datetime.date(2026, 3, 16)")

    def test_starter_check_catches_a_version_that_adds_to_the_number_of_the_day(self):
        body = '''def ready_on(opened, window):
    year, month, day = opened.split("-")
    return f"{year}-{month}-{int(day) + window:02d}"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: over the end of a month: ready on '2026-04-03'; got '2026-03-34'")

    def test_starter_check_catches_a_version_with_a_table_of_month_lengths(self):
        body = '''def ready_on(opened, window):
    lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    year, month, day = int(opened[:4]), int(opened[5:7]), int(opened[8:]) + window
    while day > lengths[month - 1]:
        day -= lengths[month - 1]
        month += 1
        if month == 13:
            month = 1
            year += 1
    return f"{year}-{month:02d}-{day:02d}"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 2028 has a February 29: ready on '2028-03-05'; got '2028-03-06'")

    def test_starter_check_catches_a_version_with_the_window_written_in(self):
        body = '''def ready_on(opened, window):
    day = date.fromisoformat(opened) + timedelta(days=14)
    return day.isoformat()'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with a window of 30 days: ready on '2026-04-01'; got '2026-03-16'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def ready_on(opened, window):
    number = date.fromisoformat(opened).toordinal() + window
    return str(date.fromordinal(number))'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_first_day_on_which_a_snapshot_labels_the_ticket(self):
        ready_on = practice_answer.ready_on
        self.assertEqual([ready_on(opened, WINDOW) for name, opened, escalated in TICKETS], ["2026-03-16", "2026-03-18", "2026-03-20", "2026-03-24", "2026-03-28", "2026-04-03", "2026-04-07", "2026-04-12"])
        self.assertEqual([ready_on("2026-03-02", 0), ready_on("2026-12-25", 14), ready_on("2028-02-20", 14), ready_on("2026-02-20", 14), type(ready_on("2026-03-02", 14))], ["2026-03-02", "2027-01-08", "2028-03-05", "2026-03-06", str])
        rng = random.Random(11213)
        for _ in range(300):
            opened = seeded_day(rng)
            window = 1 + int(rng.random() * 40)
            ready = ready_on(opened, window)
            day = parts(opened)
            for _ in range(window):
                day = next_day(*day)
            self.assertEqual(ready, text(day), "the same day on the calendar written out by hand")
            self.assertEqual([practice_answer.label(opened, None, ready, window), practice_answer.label(opened, None, later(ready, -1), window)], [0, None], "on that day the ticket has its label, and on the day before it waits")
        self.assertEqual([practice_answer.label("2026-03-06", "2026-03-28", TODAY, WINDOW), practice_answer.days_between("2026-03-02", TODAY)], [label("2026-03-06", "2026-03-28", TODAY, WINDOW), 29], "the practice file has the functions of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def ready_on(opened, window):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def label(opened, escalated, today, window):", "def ready_on(opened, window):"), segment(solution, "def label(opened, escalated, today, window):", "def text_of(answer):"), "the practice file has the label of the worked example")
        self.assertEqual(segment(source, "# A ticket: its name", "def days_between(first, second):"), segment(solution, "# A ticket: its name", "# What the next month brought") + "\n", "and its tickets")
        self.assertIn("    return opened\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: for each
    ticket its days on file, both labels on the day of the snapshot and a
    month later, and the day from which it can be labeled; and the totals."""
    rows = []
    shipped, ruled, shipped_later, ruled_later = {}, {}, {}, {}
    for name, opened, escalated in TICKETS:
        on_file_later = LATER.get(name, escalated)
        shipped[name] = as_shipped(escalated)
        ruled[name] = label(opened, escalated, TODAY, WINDOW)
        shipped_later[name] = as_shipped(on_file_later)
        ruled_later[name] = label(opened, on_file_later, MONTH_LATER, WINDOW)
        rows.append({"name": name, "opened": opened, "escalated": escalated, "escalatedLater": on_file_later, "days": days_between(opened, TODAY), "shipped": shipped[name], "rule": ruled[name],
                     "shippedLater": shipped_later[name], "ruleLater": ruled_later[name], "readyOn": practice_answer.ready_on(opened, WINDOW)})
    yes, no, _ = tally(shipped)
    rule_yes, rule_no, waiting = tally(ruled)
    waited_yes, waited_no, _ = tally({name: ruled_later[name] for name in ruled if ruled[name] is None})
    return {"today": TODAY, "window": WINDOW, "monthLater": MONTH_LATER, "tickets": rows,
            "shipped": {"yes": yes, "no": no, "changed": changed(shipped, shipped_later)},
            "rule": {"yes": rule_yes, "no": rule_no, "waiting": waiting, "changed": changed(ruled, ruled_later), "waitedYes": waited_yes, "waitedNo": waited_no},
            "practice": [[row["name"], row["readyOn"]] for row in rows if row["rule"] is None]}


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"tickets": [list(ticket) for ticket in TICKETS], "today": TODAY, "window": WINDOW, "later": LATER, "monthLater": MONTH_LATER})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["shipped"] for row in trace["tickets"]], [row["rule"] for row in trace["tickets"]], [row["shippedLater"] for row in trace["tickets"]], [row["ruleLater"] for row in trace["tickets"]]],
                         [[1, 0, 1, 0, 1, 0, 1, 0], [1, 0, 0, 0, 1, None, None, None], [1, 0, 1, 0, 1, 1, 1, 0], [1, 0, 0, 0, 1, 1, 1, 0]])
        self.assertEqual([trace["shipped"], trace["rule"], trace["practice"]],
                         [{"yes": 4, "no": 4, "changed": ["t6"]}, {"yes": 2, "no": 3, "waiting": 3, "changed": [], "waitedYes": 2, "waitedNo": 1}, [["t6", "2026-04-03"], ["t7", "2026-04-07"], ["t8", "2026-04-12"]]])


if __name__ == "__main__":
    unittest.main()
