"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every join is compared with an
independent one that classifies each ticket by scanning the whole label list
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import re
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


def derive_trace(tickets=TICKETS, labels=LABELS):
    """Everything the animation needs, from the real functions: what became
    of every ticket and of every label row, the joined rows and the report,
    the rows that shipped with the label row that won for each, and the
    practice answer's rows and report. The animation's JavaScript port must
    reproduce this exactly, for the lesson's tables and for each further
    pair of tables it replays after a rest."""
    rows, report = join_with_report(tickets, labels)
    joined = {ticket_id: label for ticket_id, _, label in rows}

    def ticket_status(ticket_id):
        return "joined" if ticket_id in joined else ("conflict" if ticket_id in report["conflicts"] else "unlabeled")

    def label_status(label_id):
        return "used" if label_id in joined else ("conflict" if label_id in report["conflicts"] else "orphan")

    shipped = join_silently(tickets, labels)
    winners = {}
    for ticket_id, _, label in shipped:
        winners[ticket_id] = max(index for index, (label_id, _) in enumerate(labels) if label_id == ticket_id)
        assert labels[winners[ticket_id]][1] == label
    clean_rows, clean_report = practice_answer.join_with_clean_ids(tickets, labels)
    return {
        "tickets": [{"id": ticket_id, "text": text, "status": ticket_status(ticket_id)} for ticket_id, text in tickets],
        "labels": [{"id": label_id, "label": label, "status": label_status(label_id)} for label_id, label in labels],
        "rows": [list(row) for row in rows],
        "report": report,
        "shipped": {"rows": [list(row) for row in shipped], "winners": winners},
        "practice": {"rows": [list(row) for row in clean_rows], "report": clean_report},
    }


# The figure's limits, mirrored from visuals/labelJoinModel.js: the captions
# are written for one shape of join, and the canvas has room for so much.
W, LEFT, PANEL_X, TICKET_W, LABEL_W = 900, 28, 650, 222, 170
EM, PACE = 0.62, 60
DURATION = {"intro": 3.4, "shipped": 4.0, "group": 3.2, "join": 3.4, "conflict": 3.2, "missing": 3.4, "account": 3.2, "practice": 3.4}


def wide(text, size=10.5):
    return len(text) * size * EM


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def clean(ticket_id):
    return ticket_id.strip().lower()


def twice_of(trace):
    """The ids labeled twice, in the order of the tickets."""
    report = trace["report"]
    return [ticket["id"] for ticket in trace["tickets"] if ticket["id"] in report["agreeing"] or ticket["id"] in report["conflicts"]]


def practice_lines(practice):
    def each(ids):
        return f"only {listed(ids)} {'has' if len(ids) == 1 else 'have'}"
    report = practice["report"]
    return [f"practice: with the ids stripped and lowercased first, {len(practice['rows'])} rows are joined: {' '.join(row[0] for row in practice['rows'])}",
            f"{each(report['unlabeled'])} no label then, and {each(report['orphans'])} no ticket"]


def captions(trace):
    """The eight captions, written as the model writes them."""
    tickets, labels, rows, report = trace["tickets"], trace["labels"], trace["rows"], trace["report"]
    conflict_ids = list(report["conflicts"])
    once = [row[0] for row in rows if row[0] not in report["agreeing"]]
    contested = next(row for row in trace["shipped"]["rows"] if row[0] in conflict_ids)

    def count(status):
        return sum(1 for label in labels if label["status"] == status)
    return [
        f"{len(tickets)} tickets on the left, and {len(labels)} label rows from the vendor on the right. A label row points at a ticket by its id.",
        f"What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined {len(trace['shipped']['rows'])} tickets, {contested[0]} with the label {contested[2]}, and said nothing else.",
        f"Now group the label rows by id first. {listed(twice_of(trace))} have two rows each. {listed(report['orphans'])} point at no ticket.",
        f"{listed(once)} {'has one label and is' if len(once) == 1 else 'have one label each and are'} joined. The two labels of {listed(report['agreeing'])} agree, so it is joined once.",
        f"The two labels of {conflict_ids[0]} disagree: {listed(report['conflicts'][conflict_ids[0]])}. It is held back for a person to decide, and not joined by the order of the file.",
        f"{listed(report['unlabeled'])} have no label. {listed(report['orphans'])} have no ticket. The report lists all {len(report['unlabeled']) + len(report['orphans'])}, which puts {report['unlabeled'][0]} next to {report['orphans'][0]}.",
        f"Every row is accounted for. {len(rows)} joined, {len(report['unlabeled'])} without a label and {len(conflict_ids)} in conflict make {len(tickets)} tickets. {count('used')} used, {count('conflict')} in conflict and {count('orphan')} without a ticket make {len(labels)} label rows.",
        f"Practice variation: strip and lowercase every id before joining. {report['orphans'][0]} then joins {report['unlabeled'][0]}, and {len(trace['practice']['rows'])} rows are joined.",
    ]


def limits_broken(trace):
    """Every limit of refuse() in the model that the tables break, in the
    model's order; the model names only the first."""
    tickets, labels, rows, report = trace["tickets"], trace["labels"], trace["rows"], trace["report"]
    broken = []
    if len(tickets) > 6:
        broken.append("tickets")
    if len(labels) > 8:
        broken.append("label rows")
    ids = [row["id"] for row in tickets + labels]
    if any(not re.fullmatch(r"[A-Za-z][A-Za-z0-9]{0,2}", ticket_id) for ticket_id in ids):
        broken.append("id")
    if any(not re.fullmatch(r"[ -~]+", text) for text in [ticket["text"] for ticket in tickets] + [label["label"] for label in labels]):
        broken.append("printable")
    if any(wide(ticket["text"]) > TICKET_W - 48 for ticket in tickets):
        broken.append("ticket text")
    if any(wide(label["label"]) > LABEL_W - 48 for label in labels):
        broken.append("label text")

    def rows_of(ticket_id):
        return sum(1 for label in labels if label["id"] == ticket_id)
    conflict_ids = list(report["conflicts"])
    if len(report["agreeing"]) != 1:
        broken.append("agreeing")
    elif rows_of(report["agreeing"][0]) != 2:
        broken.append("agreeing rows")
    if len(conflict_ids) != 1:
        broken.append("conflicts")
    elif rows_of(conflict_ids[0]) != 2:
        broken.append("conflict rows")
    if len(rows) - len(report["agreeing"]) < 1:
        broken.append("once")
    if any(rows_of(orphan) > 1 for orphan in report["orphans"]):
        broken.append("repeated orphan")
    if len(report["unlabeled"]) < 2:
        broken.append("unlabeled")
    if len(report["orphans"]) < 2:
        broken.append("orphans")
    if report["unlabeled"] and report["orphans"] and clean(report["orphans"][0]) != clean(report["unlabeled"][0]):
        broken.append("pair")
    if sum(1 for ticket_id in ids if ticket_id != clean(ticket_id)) > 1:
        broken.append("messy")
    if conflict_ids and PANEL_X + 12 + wide(", ".join(report["conflicts"][conflict_ids[0]])) > W - 6:
        broken.append("disagree")
    return broken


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further pairs of tables;
        their traces are the real functions', their captions say what each
        join gives, and every limit of the figure holds at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        tables = [([tuple(row) for row in data["tickets"]], [tuple(row) for row in data["labels"]]) for data in inputs]
        self.assertEqual(traces, [derive_trace(tickets, labels) for tickets, labels in tables])
        for (tickets, labels), trace in zip(tables, traces):
            rows, report = scan_join(tickets, labels)
            self.assertEqual(([list(row) for row in rows], report), (trace["rows"], trace["report"]), "the join scanned one ticket at a time")
            fates = label_rows_by_fate(labels, rows, report)
            self.assertEqual(fates, tuple(sum(1 for label in trace["labels"] if label["status"] == status) for status in ("used", "conflict", "orphan")))
            self.assertEqual(sum(fates), len(labels), "every label row has one fate")
            self.assertEqual(len(rows) + len(report["unlabeled"]) + len(report["conflicts"]), len(tickets), "and every ticket")
            last = {label_id: label for label_id, label in labels}
            self.assertEqual(trace["shipped"]["rows"], [[ticket_id, text, last[ticket_id]] for ticket_id, text in tickets if ticket_id in last],
                             "what shipped keeps the last label row of each id that has a ticket")
            clean_rows, clean_report = scan_join([(clean(i), text) for i, text in tickets], [(clean(i), label) for i, label in labels])
            self.assertEqual(([list(row) for row in clean_rows], clean_report), (trace["practice"]["rows"], trace["practice"]["report"]))
            # The practice joins the first ticket without a label to the first id without a ticket, and changes nothing else.
            ticket, orphan = report["unlabeled"][0], report["orphans"][0]
            self.assertEqual(clean(ticket), clean(orphan))
            joined = {row[0] for row in rows}
            self.assertEqual([row[0] for row in clean_rows], [clean(i) for i, _ in tickets if i in joined or i == ticket])
            self.assertEqual((clean_report["unlabeled"], clean_report["orphans"], clean_report["agreeing"], clean_report["conflicts"]),
                             (report["unlabeled"][1:], report["orphans"][1:], report["agreeing"], report["conflicts"]))
            self.assertEqual(limits_broken(trace), [])
        own = derive_trace()
        self.assertEqual(limits_broken(own), [])

        def shape(trace):
            report = trace["report"]
            messy = next(row["id"] for row in trace["tickets"] + trace["labels"] if row["id"] != clean(row["id"]))
            return (len(trace["tickets"]), len(trace["labels"]), len(trace["rows"]) - 1, len(report["unlabeled"]), len(report["orphans"]),
                    "ticket" if messy in [row["id"] for row in trace["tickets"]] else "label", len(trace["shipped"]["rows"]), len(trace["practice"]["rows"]))
        self.assertEqual([shape(trace) for trace in [own] + traces], [(6, 8, 2, 2, 2, "label", 4, 4), (6, 7, 1, 3, 2, "ticket", 3, 3), (5, 8, 1, 2, 3, "label", 3, 3)])
        self.assertEqual(captions(own), [
            "6 tickets on the left, and 8 label rows from the vendor on the right. A label row points at a ticket by its id.",
            "What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined 4 tickets, t4 with the label account, and said nothing else.",
            "Now group the label rows by id first. t3 and t4 have two rows each. T5 and t7 point at no ticket.",
            "t1 and t2 have one label each and are joined. The two labels of t3 agree, so it is joined once.",
            "The two labels of t4 disagree: billing and account. It is held back for a person to decide, and not joined by the order of the file.",
            "t5 and t6 have no label. T5 and t7 have no ticket. The report lists all 4, which puts t5 next to T5.",
            "Every row is accounted for. 3 joined, 2 without a label and 1 in conflict make 6 tickets. 4 used, 2 in conflict and 2 without a ticket make 8 label rows.",
            "Practice variation: strip and lowercase every id before joining. T5 then joins t5, and 4 rows are joined.",
        ])
        self.assertEqual([captions(trace) for trace in traces], [[
            "6 tickets on the left, and 7 label rows from the vendor on the right. A label row points at a ticket by its id.",
            "What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined 3 tickets, t21 with the label shipping, and said nothing else.",
            "Now group the label rows by id first. t21 and t24 have two rows each. t23 and t29 point at no ticket.",
            "t22 has one label and is joined. The two labels of t24 agree, so it is joined once.",
            "The two labels of t21 disagree: returns and shipping. It is held back for a person to decide, and not joined by the order of the file.",
            "T23, t25 and t26 have no label. t23 and t29 have no ticket. The report lists all 5, which puts T23 next to t23.",
            "Every row is accounted for. 2 joined, 3 without a label and 1 in conflict make 6 tickets. 3 used, 2 in conflict and 2 without a ticket make 7 label rows.",
            "Practice variation: strip and lowercase every id before joining. t23 then joins T23, and 3 rows are joined.",
        ], [
            "5 tickets on the left, and 8 label rows from the vendor on the right. A label row points at a ticket by its id.",
            "What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined 3 tickets, t43 with the label bug, and said nothing else.",
            "Now group the label rows by id first. t41 and t43 have two rows each. T42, t47 and t48 point at no ticket.",
            "t44 has one label and is joined. The two labels of t41 agree, so it is joined once.",
            "The two labels of t43 disagree: outage and bug. It is held back for a person to decide, and not joined by the order of the file.",
            "t42 and t45 have no label. T42, t47 and t48 have no ticket. The report lists all 5, which puts t42 next to T42.",
            "Every row is accounted for. 2 joined, 2 without a label and 1 in conflict make 5 tickets. 3 used, 2 in conflict and 3 without a ticket make 8 label rows.",
            "Practice variation: strip and lowercase every id before joining. T42 then joins t42, and 3 rows are joined.",
        ]])
        self.assertEqual([practice_lines(trace["practice"]) for trace in [own] + traces], [
            ["practice: with the ids stripped and lowercased first, 4 rows are joined: t1 t2 t3 t5", "only t6 has no label then, and only t7 has no ticket"],
            ["practice: with the ids stripped and lowercased first, 3 rows are joined: t22 t23 t24", "only t25 and t26 have no label then, and only t29 has no ticket"],
            ["practice: with the ids stripped and lowercased first, 3 rows are joined: t41 t42 t44", "only t45 has no label then, and only t47 and t48 have no ticket"],
        ])

        def broken_after(base, tickets=None, labels=None):
            try:
                trace = derive_trace(base[0] if tickets is None else tickets, base[1] if labels is None else labels)
            except ValueError as error:
                return [str(error)]
            return limits_broken(trace)
        lesson = (TICKETS, LABELS)
        second, third = tables

        def without(rows, row):
            out = list(rows)
            out.remove(row)
            return out

        def renamed(rows, old, new):
            return [(new if row_id == old else row_id, value) for row_id, value in rows]
        self.assertEqual(broken_after(lesson), [])
        # Room: 6 tickets, 8 label rows.
        self.assertEqual(broken_after(lesson, tickets=TICKETS + [("t8", "lost my receipt")]), ["tickets"])
        self.assertEqual(broken_after(third, tickets=third[0] + [("t46", "lost my receipt")]), [])
        self.assertEqual(broken_after(lesson, labels=LABELS + [("t9", "billing")]), ["label rows"])
        self.assertEqual(broken_after(second, labels=second[1] + [("t9", "bug")]), [], "t9 sorts after t23")
        # Ids: a letter and up to two more letters or digits.
        self.assertEqual(broken_after(lesson, tickets=renamed(TICKETS, "t6", "t600")), ["id"])
        self.assertEqual(broken_after(lesson, tickets=renamed(TICKETS, "t6", "t60")), [])
        self.assertEqual(broken_after(lesson, tickets=renamed(TICKETS, "t6", "6t")), ["id"])
        self.assertEqual(broken_after(lesson, tickets=renamed(TICKETS, "t6", "t 6")), ["id"])
        self.assertEqual(broken_after(lesson, tickets=renamed(TICKETS, "t6", " t6")), ["id", "messy"], "a space the cleaning strips")
        # Texts: printable ASCII, inside their rows.
        self.assertEqual(broken_after(lesson, tickets=[(i, "caf\u00e9 is closed" if i == "t6" else text) for i, text in TICKETS]), ["printable"])
        self.assertEqual(broken_after(lesson, tickets=[(i, "x" * 27 if i == "t6" else text) for i, text in TICKETS]), ["ticket text"])
        self.assertEqual(broken_after(lesson, tickets=[(i, "x" * 26 if i == "t6" else text) for i, text in TICKETS]), [])
        self.assertEqual(broken_after(lesson, labels=[(i, "x" * 19 if i == "t7" else label) for i, label in LABELS]), ["label text"])
        self.assertEqual(broken_after(lesson, labels=[(i, "x" * 18 if i == "t7" else label) for i, label in LABELS]), [])
        # One ticket labeled twice alike, one labeled twice differently, and one or more labeled once.
        self.assertEqual(broken_after(lesson, labels=LABELS[:4] + LABELS[5:]), ["agreeing"], "t3 labeled once")
        self.assertEqual(broken_after(second, labels=second[1] + [("t22", "shipping")]), ["agreeing", "once"])
        self.assertEqual(broken_after(second, labels=second[1] + [("t24", "bug")]), ["agreeing rows"], "t24 three times alike")
        self.assertEqual(broken_after(lesson, labels=LABELS[:7]), ["conflicts"], "t4 labeled once")
        self.assertEqual(broken_after(second, labels=second[1] + [("t22", "returns")]), ["conflicts", "once"])
        self.assertEqual(broken_after(second, labels=second[1] + [("t21", "returns")]), ["conflict rows"], "t21 three times")
        self.assertEqual(broken_after(third, labels=without(third[1], ("t44", "billing"))), ["once"])
        # Without a partner: an id with no ticket listed once, at least two of each kind, the first of each one id.
        self.assertEqual(broken_after(second, labels=second[1] + [("t29", "bug")]), ["repeated orphan"])
        self.assertEqual(broken_after(second, labels=second[1] + [("t28", "bug")]), [])
        self.assertEqual(broken_after(lesson, tickets=TICKETS[:5]), ["unlabeled"])
        self.assertEqual(broken_after(lesson, labels=without(LABELS, ("t7", "security"))), ["orphans"])
        self.assertEqual(broken_after(second, labels=second[1] + [("t20", "bug")]), ["pair"], "t20 sorts before t23")
        self.assertEqual(broken_after(lesson, labels=renamed(LABELS, "T5", "T6")), ["pair"])
        self.assertEqual(broken_after(lesson, labels=renamed(LABELS, "t7", "T7")), ["messy"])
        self.assertEqual(broken_after(lesson, labels=renamed(LABELS, "t7", "a7")), [], "an uppercase id sorts first")
        # The labels that disagree, written in the panel.
        self.assertEqual(broken_after(lesson, labels=[(i, {"billing": "x" * 18, "account": "y" * 16}[label] if i == "t4" else label) for i, label in LABELS]), ["disagree"])
        self.assertEqual(broken_after(lesson, labels=[(i, {"billing": "x" * 18, "account": "y" * 15}[label] if i == "t4" else label) for i, label in LABELS]), [])
        self.assertEqual(broken_after(lesson, tickets=TICKETS + [("t2", "again")]), ["ticket t2 appears twice"], "the solution's own refusal")


if __name__ == "__main__":
    unittest.main()
