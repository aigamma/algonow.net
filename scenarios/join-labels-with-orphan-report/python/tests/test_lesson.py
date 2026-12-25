"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every join is compared with an
independent one that classifies each ticket by scanning the whole label list
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, label_rows_by_fate, run_alone, run_source_alone, scan_join
from label_join import practice_answer
from label_join.solution import LABELS, TICKETS, join_silently, join_with_report

TEXT = dict(TICKETS)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_tickets_and_eight_label_rows(self):
        self.assertEqual((len(TICKETS), len(LABELS)), (6, 8))
        self.assertEqual([ticket_id for ticket_id, _ in TICKETS], ["t1", "t2", "t3", "t4", "t5", "t6"])
        ids = [label_id for label_id, _ in LABELS]
        self.assertEqual((ids.count("t3"), ids.count("t4"), ids.count("T5"), ids.count("t7"), ids.count("t5"), ids.count("t6")), (2, 2, 1, 1, 0, 0))
        self.assertEqual([label for label_id, label in LABELS if label_id == "t3"], ["outage", "outage"], "two annotators agree")
        self.assertEqual([label for label_id, label in LABELS if label_id == "t4"], ["billing", "account"], "two annotators disagree")

    def test_the_join_of_the_lesson(self):
        rows, report = join_with_report(TICKETS, LABELS)
        self.assertEqual(rows, [("t1", TEXT["t1"], "billing"), ("t2", TEXT["t2"], "account"), ("t3", TEXT["t3"], "outage")])
        self.assertEqual(report, {"unlabeled": ["t5", "t6"], "orphans": ["T5", "t7"], "agreeing": ["t3"], "conflicts": {"t4": ["billing", "account"]}})
        self.assertEqual((rows, report), scan_join(TICKETS, LABELS))

    def test_every_ticket_and_every_label_row_is_accounted_for_once(self):
        rows, report = join_with_report(TICKETS, LABELS)
        self.assertEqual((len(rows), len(report["unlabeled"]), len(report["conflicts"])), (3, 2, 1))
        self.assertEqual(len(rows) + len(report["unlabeled"]) + len(report["conflicts"]), len(TICKETS))
        self.assertEqual(label_rows_by_fate(LABELS, rows, report), (4, 2, 2))
        self.assertEqual(sum(label_rows_by_fate(LABELS, rows, report)), len(LABELS))
        groups = [{ticket_id for ticket_id, _, _ in rows}, set(report["unlabeled"]), set(report["conflicts"])]
        self.assertEqual(len(set.union(*groups)), sum(len(group) for group in groups), "no ticket is in two groups")

    def test_labels_that_agree_join_once_and_labels_that_disagree_are_held_back(self):
        tickets = [("a", "one"), ("b", "two")]
        rows, report = join_with_report(tickets, [("a", "x"), ("a", "x"), ("a", "x"), ("b", "y"), ("b", "y"), ("b", "z")])
        self.assertEqual(rows, [("a", "one", "x")])
        self.assertEqual(report, {"unlabeled": [], "orphans": [], "agreeing": ["a"], "conflicts": {"b": ["y", "y", "z"]}}, "every label of a conflict is kept, in file order")
        rows, _ = join_with_report(tickets, [("b", "Billing"), ("b", "billing")])
        self.assertEqual(rows, [], "labels that differ in letter case disagree; nothing is guessed")

    def test_what_shipped_keeps_the_last_label_and_reports_nothing(self):
        shipped = join_silently(TICKETS, LABELS)
        self.assertEqual([(ticket_id, label) for ticket_id, _, label in shipped], [("t1", "billing"), ("t2", "account"), ("t3", "outage"), ("t4", "account")])
        backwards = join_silently(TICKETS, LABELS[::-1])
        self.assertEqual([(ticket_id, label) for ticket_id, _, label in backwards], [("t1", "billing"), ("t2", "account"), ("t3", "outage"), ("t4", "billing")],
                         "the same rows in the other order give t4 the other label")

    def test_the_order_of_the_label_rows_does_not_change_what_is_joined(self):
        rows, report = join_with_report(TICKETS, LABELS)
        for reordered in (LABELS[::-1], LABELS[3:] + LABELS[:3], sorted(LABELS)):
            again_rows, again = join_with_report(TICKETS, reordered)
            self.assertEqual(again_rows, rows)
            self.assertEqual((again["unlabeled"], again["orphans"], again["agreeing"]), (report["unlabeled"], report["orphans"], report["agreeing"]))
            self.assertEqual({key: sorted(value) for key, value in again["conflicts"].items()}, {"t4": ["account", "billing"]})
        swapped_rows, _ = join_with_report(TICKETS[::-1], LABELS)
        self.assertEqual(swapped_rows, rows[::-1], "the rows follow the order of the tickets")

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError) as caught:
            join_with_report(TICKETS + [("t2", "cannot log in again")], LABELS)
        self.assertEqual(str(caught.exception), "ticket t2 appears twice")
        with self.assertRaises(ValueError):
            join_with_report([("a", "one"), ("a", "one")], [])

    def test_empty_tables_are_reported_and_not_refused(self):
        empty = {"unlabeled": [], "orphans": [], "agreeing": [], "conflicts": {}}
        self.assertEqual(join_with_report([], []), ([], empty))
        self.assertEqual(join_with_report(TICKETS, []), ([], {**empty, "unlabeled": ["t1", "t2", "t3", "t4", "t5", "t6"]}))
        self.assertEqual(join_with_report([], LABELS), ([], {**empty, "orphans": ["T5", "t1", "t2", "t3", "t4", "t7"]}), "an orphan id is listed once, however many rows carry it")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((TICKETS, LABELS))
        rows, report = join_with_report(TICKETS, LABELS)
        join_silently(TICKETS, LABELS)
        practice_answer.join_with_clean_ids(TICKETS, LABELS)
        report["conflicts"]["t4"].append("changed by the caller")
        self.assertEqual((TICKETS, LABELS), before)
        self.assertEqual(join_with_report(TICKETS, LABELS)[1]["conflicts"], {"t4": ["billing", "account"]}, "a report is built fresh on every call")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its join_with_clean_ids replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def join_with_clean_ids(tickets, labels):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected t1 t2 t3 t5 joined, t6 without a label, and t7 without a ticket; got t1 t2 t3 joined\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_only_lowercases(self):
        lowered = '''def join_with_clean_ids(tickets, labels):
    clean_tickets = []
    for ticket_id, text in tickets:
        clean_tickets.append((ticket_id.lower(), text))
    clean_labels = []
    for ticket_id, label in labels:
        clean_labels.append((ticket_id.lower(), label))
    return join_with_report(clean_tickets, clean_labels)'''
        result = run_source_alone(self.edited_starter(lowered))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: spaces around an id are stripped on both sides as well; got []")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_merges_two_tickets(self):
        merged = '''def join_with_clean_ids(tickets, labels):
    texts = {}
    for ticket_id, text in tickets:
        texts[ticket_id.strip().lower()] = text
    clean_labels = []
    for ticket_id, label in labels:
        clean_labels.append((ticket_id.strip().lower(), label))
    return join_with_report(list(texts.items()), clean_labels)'''
        result = run_source_alone(self.edited_starter(merged))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: two tickets whose ids are the same once cleaned have to be rejected, not merged")
        self.assertEqual(result.stderr, "")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_cleans_the_ids_on_both_sides_before_joining(self):
        rows, report = practice_answer.join_with_clean_ids(TICKETS, LABELS)
        self.assertEqual([(ticket_id, label) for ticket_id, _, label in rows], [("t1", "billing"), ("t2", "account"), ("t3", "outage"), ("t5", "account")])
        self.assertEqual(report, {"unlabeled": ["t6"], "orphans": ["t7"], "agreeing": ["t3"], "conflicts": {"t4": ["billing", "account"]}})
        self.assertEqual(practice_answer.join_with_clean_ids([(" a1", "one")], [("A1 ", "billing")])[0], [("a1", "one", "billing")])
        self.assertEqual(practice_answer.join_with_clean_ids([("a1", "one")], [("a1", "x"), ("A1", "x")])[1]["agreeing"], ["a1"], "two rows for one cleaned id are still seen as two")
        clean = [(ticket_id.lower(), label) for ticket_id, label in LABELS]
        self.assertEqual(practice_answer.join_with_clean_ids(TICKETS, LABELS), join_with_report(TICKETS, clean), "cleaning first is the worked join on clean ids")
        with self.assertRaises(ValueError) as caught:
            practice_answer.join_with_clean_ids([("a1", "one"), ("A1", "two")], [])
        self.assertEqual(str(caught.exception), "ticket a1 appears twice")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "TICKETS = [", "# --- answer begins ---"), segment(starter, "TICKETS = [", "def join_with_clean_ids"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "TICKETS = [", "def show(rows):"), segment(solution, "TICKETS = [", "def join_silently"),
                         "the practice runs on the same tickets and label rows with the same join_with_report")
        self.assertEqual(segment(starter, "def show(rows):", "def join_with_clean_ids"), segment(solution, "def show(rows):", 'if __name__ == "__main__":'))


def derive_trace():
    """Everything the animation needs, from the real functions: what became
    of every ticket and of every label row, the joined rows and the report,
    the rows that shipped with the label row that won for each, and the
    practice answer's rows and report. The animation's JavaScript port must
    reproduce this exactly."""
    rows, report = join_with_report(TICKETS, LABELS)
    joined = {ticket_id: label for ticket_id, _, label in rows}

    def ticket_status(ticket_id):
        return "joined" if ticket_id in joined else ("conflict" if ticket_id in report["conflicts"] else "unlabeled")

    def label_status(label_id):
        return "used" if label_id in joined else ("conflict" if label_id in report["conflicts"] else "orphan")

    shipped = join_silently(TICKETS, LABELS)
    winners = {}
    for ticket_id, _, label in shipped:
        winners[ticket_id] = max(index for index, (label_id, _) in enumerate(LABELS) if label_id == ticket_id)
        assert LABELS[winners[ticket_id]][1] == label
    clean_rows, clean_report = practice_answer.join_with_clean_ids(TICKETS, LABELS)
    return {
        "tickets": [{"id": ticket_id, "text": text, "status": ticket_status(ticket_id)} for ticket_id, text in TICKETS],
        "labels": [{"id": label_id, "label": label, "status": label_status(label_id)} for label_id, label in LABELS],
        "rows": [list(row) for row in rows],
        "report": report,
        "shipped": {"rows": [list(row) for row in shipped], "winners": winners},
        "practice": {"rows": [list(row) for row in clean_rows], "report": clean_report},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tables.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_tables_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "tables.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"tickets": [list(row) for row in TICKETS], "labels": [list(row) for row in LABELS]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([ticket["status"] for ticket in trace["tickets"]], ["joined", "joined", "joined", "conflict", "unlabeled", "unlabeled"])
        self.assertEqual([label["status"] for label in trace["labels"]], ["used", "used", "used", "conflict", "used", "orphan", "orphan", "conflict"])
        self.assertEqual(trace["shipped"]["winners"], {"t1": 0, "t2": 1, "t3": 4, "t4": 7})
        self.assertEqual([row[0] for row in trace["practice"]["rows"]], ["t1", "t2", "t3", "t5"])


if __name__ == "__main__":
    unittest.main()
