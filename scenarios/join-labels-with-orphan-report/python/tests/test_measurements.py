"""Property checks and measurements behind the lesson page.

Seeded random tables of tickets and label rows compare the join with an
independent one that scans the label list for each ticket, and check what must
always hold: every ticket and every label row is accounted for exactly once,
and the order of the label rows never changes what is joined. The last group
measures what shipped on the lesson's own rows. The random tables are
reproducible, so every expectation here is stable."""
import random
import unittest

from lesson_support import label_rows_by_fate, random_tables, scan_join
from label_join import practice_answer
from label_join.solution import LABELS, TICKETS, join_silently, join_with_report


class Properties(unittest.TestCase):
    def test_the_join_matches_an_independent_scan_on_seeded_random_tables(self):
        rng = random.Random(15)
        for _ in range(300):
            tickets, labels = random_tables(rng)
            self.assertEqual(join_with_report(tickets, labels), scan_join(tickets, labels))

    def test_every_row_is_accounted_for_exactly_once_on_seeded_random_tables(self):
        rng = random.Random(27)
        for _ in range(300):
            tickets, labels = random_tables(rng)
            rows, report = join_with_report(tickets, labels)
            joined = [ticket_id for ticket_id, _, _ in rows]
            everything = joined + report["unlabeled"] + list(report["conflicts"])
            self.assertEqual(sorted(everything), sorted(ticket_id for ticket_id, _ in tickets), "each ticket is in exactly one of the three groups")
            self.assertEqual(sum(label_rows_by_fate(labels, rows, report)), len(labels), "each label row was used, was in a conflict, or had no ticket")
            self.assertTrue(set(report["agreeing"]) <= set(joined))
            self.assertFalse(set(report["orphans"]) & {ticket_id for ticket_id, _ in tickets})

    def test_the_order_of_the_label_rows_never_changes_what_is_joined(self):
        rng = random.Random(39)
        for _ in range(300):
            tickets, labels = random_tables(rng)
            rows, report = join_with_report(tickets, labels)
            shuffled = list(labels)
            rng.shuffle(shuffled)
            again_rows, again = join_with_report(tickets, shuffled)
            self.assertEqual(again_rows, rows)
            self.assertEqual((again["unlabeled"], again["orphans"], again["agreeing"], sorted(again["conflicts"])),
                             (report["unlabeled"], report["orphans"], report["agreeing"], sorted(report["conflicts"])))

    def test_cleaning_the_ids_undoes_case_and_space_noise_on_seeded_random_tables(self):
        rng = random.Random(51)

        def noisy(identifier):
            text = identifier.upper() if rng.random() < 0.3 else identifier
            return f" {text}" if rng.random() < 0.2 else (f"{text} " if rng.random() < 0.2 else text)

        for _ in range(300):
            tickets, labels = random_tables(rng)
            dirty_tickets = [(noisy(ticket_id), text) for ticket_id, text in tickets]
            dirty_labels = [(noisy(label_id), label) for label_id, label in labels]
            self.assertEqual(practice_answer.join_with_clean_ids(dirty_tickets, dirty_labels), join_with_report(tickets, labels))
            self.assertEqual(practice_answer.join_with_clean_ids(tickets, labels), join_with_report(tickets, labels), "clean ids are left as they are")


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two joins, on the lesson's own rows."""

    def test_what_shipped_returns_one_row_more_and_it_carries_a_contested_label(self):
        rows, report = join_with_report(TICKETS, LABELS)
        shipped = join_silently(TICKETS, LABELS)
        self.assertEqual((len(rows), len(shipped)), (3, 4))
        extra = [row for row in shipped if row not in rows]
        self.assertEqual(extra, [("t4", "charged twice", "account")])
        self.assertIn("t4", report["conflicts"])

    def test_the_contested_label_flips_with_the_order_of_the_file(self):
        forwards = dict((ticket_id, label) for ticket_id, _, label in join_silently(TICKETS, LABELS))
        backwards = dict((ticket_id, label) for ticket_id, _, label in join_silently(TICKETS, LABELS[::-1]))
        self.assertEqual((forwards["t4"], backwards["t4"]), ("account", "billing"))
        self.assertEqual({key: value for key, value in forwards.items() if key != "t4"}, {key: value for key, value in backwards.items() if key != "t4"})
        self.assertEqual(join_with_report(TICKETS, LABELS)[0], join_with_report(TICKETS, LABELS[::-1])[0], "the reported join does not depend on it")

    def test_two_tickets_and_four_label_rows_leave_no_trace_in_what_shipped(self):
        shipped = join_silently(TICKETS, LABELS)
        missing = [ticket_id for ticket_id, _ in TICKETS if ticket_id not in [row[0] for row in shipped]]
        self.assertEqual(missing, ["t5", "t6"])
        last_row = {label_id: index for index, (label_id, _) in enumerate(LABELS)}
        effective = sorted(last_row[row[0]] for row in shipped)
        self.assertEqual(effective, [0, 1, 4, 7], "one label row per row that shipped")
        self.assertEqual([LABELS[index] for index in range(len(LABELS)) if index not in effective],
                         [("t3", "outage"), ("t4", "billing"), ("T5", "account"), ("t7", "security")])

    def test_the_unmatched_ticket_and_the_unmatched_label_are_the_same_ticket(self):
        _, report = join_with_report(TICKETS, LABELS)
        self.assertIn("t5", report["unlabeled"])
        self.assertIn("T5", report["orphans"])
        self.assertEqual("T5".lower(), "t5", "the report puts the two side by side; what shipped showed neither")

    def test_how_often_what_shipped_goes_wrong_on_seeded_random_tables(self):
        rng = random.Random(27)
        contested = with_loss = lost = total = 0
        for _ in range(300):
            tickets, labels = random_tables(rng)
            rows, report = join_with_report(tickets, labels)
            shipped = join_silently(tickets, labels)
            self.assertEqual(len(shipped), len(rows) + len(report["conflicts"]), "what shipped is the safe rows plus one row for every conflict")
            contested += any(ticket_id in report["conflicts"] for ticket_id, _, _ in shipped)
            with_loss += len(shipped) < len(tickets)
            lost += len(tickets) - len(shipped)
            total += len(tickets)
        self.assertEqual((contested, with_loss, lost, total), (166, 208, 809, 1759))


if __name__ == "__main__":
    unittest.main()
