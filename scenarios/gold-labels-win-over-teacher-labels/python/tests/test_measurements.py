"""Seeded property checks, and the measurement of what shipped.

The properties compare the functions with the same merges stated ticket by
ticket, on random sets of labels. The measurements use a simulated labeling
run in which the true intent of every ticket is known
(lesson_support.simulated_labels), so that a table can be scored: the numbers
on the lesson page are the ones pinned here."""
import random
import unittest

from gold_first import practice_answer
from gold_first.solution import GOLD, TEACHER, disagreements, merged, merged_shipped
from lesson_support import INTENTS, RUN, differing, random_labels, simulated_labels, table_as_shipped, table_by_rule


def percent(part, whole):
    return f"{part / whole:.1%}"


class Properties(unittest.TestCase):
    def test_random_labels_are_merged_as_the_rule_says_ticket_by_ticket(self):
        rng = random.Random(4711)
        with_both = 0
        for _ in range(2000):
            gold, teacher = random_labels(rng)
            labels = merged(gold, teacher)
            self.assertEqual(labels, table_by_rule(gold, teacher))
            self.assertEqual(sorted(labels), sorted(set(gold) | set(teacher)))
            self.assertEqual({ticket: label for ticket, (label, source) in labels.items()}, teacher | gold)
            self.assertEqual(sum(source == "gold" for label, source in labels.values()), len(gold))
            with_both += 1 if set(gold) & set(teacher) else 0
        self.assertEqual(with_both, 2000, "every one of the runs had tickets that both labeled")

    def test_random_labels_as_shipped_are_the_teachers_wherever_the_teacher_has_one(self):
        rng = random.Random(4712)
        lost = 0
        for _ in range(2000):
            gold, teacher = random_labels(rng)
            shipped = merged_shipped(gold, teacher)
            self.assertEqual(shipped, table_as_shipped(gold, teacher))
            self.assertEqual(shipped, gold | teacher)
            labels = merged(gold, teacher)
            changed = {ticket for ticket in shipped if shipped[ticket] != labels[ticket][0]}
            self.assertEqual(changed, {ticket for ticket, ours, theirs in differing(gold, teacher)}, "the two tables differ exactly where the sources disagree")
            lost += len(changed)
        self.assertEqual(lost, 4926, "gold labels that the shipped merge replaced, over all the runs")

    def test_random_disagreements_are_the_tickets_with_two_different_labels_in_gold_order(self):
        rng = random.Random(4713)
        none = 0
        for _ in range(2000):
            gold, teacher = random_labels(rng)
            differ = disagreements(gold, teacher)
            self.assertEqual(set(differ), differing(gold, teacher))
            self.assertEqual(len(differ), len(set(differ)))
            order = [ticket for ticket in gold if ticket in teacher and gold[ticket] != teacher[ticket]]
            self.assertEqual([ticket for ticket, ours, theirs in differ], order)
            none += 1 if not differ else 0
        self.assertEqual(none, 148, "runs without a single disagreement")

    def test_the_practice_answer_is_the_merge_without_the_tickets_held_out(self):
        rng = random.Random(4714)
        left_out = 0
        for _ in range(1000):
            gold, teacher = random_labels(rng)
            every = sorted(set(gold) | set(teacher))
            held = set(rng.sample(every + ["zz1", "zz2"], rng.randint(0, 8)))
            table = practice_answer.training_table(gold, teacher, held)
            self.assertEqual(table, {ticket: entry for ticket, entry in table_by_rule(gold, teacher).items() if ticket not in held})
            left_out += len(set(every) & held)
        self.assertEqual(left_out, 3637, "tickets with a label that were held out, over all the runs")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.truth, cls.teacher, cls.gold = simulated_labels()
        cls.shipped = merged_shipped(cls.gold, cls.teacher)
        cls.labels = merged(cls.gold, cls.teacher)

    def right(self, table, tickets=None):
        """How many of the tickets carry their true intent in a table of labels."""
        return sum(table[ticket] == self.truth[ticket] for ticket in (tickets if tickets is not None else self.truth))

    def test_the_simulated_run_has_10000_tickets_and_805_gold_labels(self):
        self.assertEqual((len(self.truth), len(self.teacher), len(self.gold), RUN["tickets"]), (10000, 10000, 805, 10000))
        self.assertTrue(all(self.gold[ticket] == self.truth[ticket] for ticket in self.gold), "a gold label is the true intent")
        self.assertEqual((self.right(self.teacher), percent(self.right(self.teacher), 10000)), (9016, "90.2%"))

    def test_the_teacher_is_weakest_on_chargebacks_and_the_audit_looks_there(self):
        by_intent = {}
        for intent in INTENTS:
            tickets = [ticket for ticket in self.truth if self.truth[ticket] == intent]
            by_intent[intent] = (len(tickets), percent(self.right(self.teacher, tickets), len(tickets)), sum(ticket in self.gold for ticket in tickets))
        self.assertEqual(by_intent, {"refund": (2176, "92.6%", 373), "chargeback": (810, "58.3%", 182), "billing": (1991, "92.6%", 121),
                                     "login": (1812, "97.1%", 41), "shipping": (2014, "95.1%", 45), "other": (1197, "84.5%", 43)})

    def test_the_two_sources_disagree_on_124_of_805_tickets(self):
        differ = disagreements(self.gold, self.teacher)
        self.assertEqual((len(differ), percent(len(self.gold) - len(differ), len(self.gold))), (124, "84.6%"))
        self.assertEqual(percent(self.right(self.teacher), 10000), "90.2%", "over all tickets the teacher is right more often: the audit is not a fair sample of them")

    def test_as_shipped_every_one_of_the_124_corrections_is_lost(self):
        lost = [ticket for ticket in self.gold if self.shipped[ticket] != self.gold[ticket]]
        self.assertEqual(len(lost), 124)
        wrong_shipped = 10000 - self.right(self.shipped)
        wrong_rule = 10000 - self.right({ticket: label for ticket, (label, source) in self.labels.items()})
        self.assertEqual((wrong_shipped, wrong_rule, wrong_shipped - wrong_rule), (984, 860, 124))
        self.assertEqual(percent(wrong_shipped - wrong_rule, wrong_shipped), "12.6%", "of the wrong labels in the shipped table, this share had been corrected by hand")

    def test_chargebacks_are_right_in_the_table_58_percent_as_shipped_and_64_with_the_rule(self):
        tickets = [ticket for ticket in self.truth if self.truth[ticket] == "chargeback"]
        rule = {ticket: label for ticket, (label, source) in self.labels.items()}
        self.assertEqual((percent(self.right(self.shipped, tickets), len(tickets)), percent(self.right(rule, tickets), len(tickets))), ("58.3%", "64.1%"))

    def test_as_shipped_the_table_agrees_with_the_teacher_on_every_gold_ticket(self):
        self.assertEqual(sum(self.shipped[ticket] == self.teacher[ticket] for ticket in self.gold), 805,
                         "scored against the shipped table, the teacher is right on all of the audited tickets")
        self.assertEqual(sum(self.labels[ticket][0] == self.teacher[ticket] for ticket in self.gold), 805 - 124)
        self.assertEqual((sum(source == "gold" for label, source in self.labels.values()), sum(source == "teacher" for label, source in self.labels.values())), (805, 9195))

    def test_leaving_out_the_disagreements_drops_the_tickets_that_teach_the_most(self):
        differ = [ticket for ticket, ours, theirs in disagreements(self.gold, self.teacher)]
        by_intent = {}
        for ticket in differ:
            by_intent[self.truth[ticket]] = by_intent.get(self.truth[ticket], 0) + 1
        self.assertEqual(by_intent, {"chargeback": 47, "refund": 44, "billing": 19, "other": 11, "shipping": 3})
        self.assertEqual(by_intent["chargeback"] + by_intent["refund"], 91, "of the 124, the pair that the teacher mixes up")
        rule = {ticket: label for ticket, (label, source) in self.labels.items()}
        agreed = {ticket: label for ticket, label in rule.items() if ticket not in set(differ)}
        self.assertEqual((len(agreed), len(agreed) - self.right(agreed, agreed)), (9876, 860))
        chargebacks = [ticket for ticket in self.truth if self.truth[ticket] == "chargeback"]
        self.assertEqual((self.right(self.shipped, chargebacks), self.right(rule, chargebacks), self.right(agreed, [ticket for ticket in chargebacks if ticket in agreed])), (472, 519, 472),
                         "chargebacks with the right label: as shipped, with the rule, and in the table without the disagreements")

    def test_the_eleven_tickets_of_the_lesson_in_numbers(self):
        shipped, labels = merged_shipped(GOLD, TEACHER), merged(GOLD, TEACHER)
        self.assertEqual((sum(shipped[ticket] == label for ticket, label in GOLD.items()), sum(labels[ticket][0] == label for ticket, label in GOLD.items())), (3, 5))
        self.assertEqual((len(set(GOLD) & set(TEACHER)), len(disagreements(GOLD, TEACHER))), (4, 2))


if __name__ == "__main__":
    unittest.main()
