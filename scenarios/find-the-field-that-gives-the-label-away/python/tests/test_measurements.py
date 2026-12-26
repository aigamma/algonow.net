"""Seeded checks and the measurement of what shipped.

20,000 seeded tickets (lesson_support.py): whether a ticket is escalated
depends on its plan, a little on its channel and its length, and not on its
region. Two fields are filled in after the decision: who closed the ticket,
and the id of an incident. Half of the tickets make the rules, and half are
held back. Every number below was produced by running the lesson's own
functions on those tickets; the small classifier is in the support file,
because the lesson does not teach it."""
import unittest

from lesson_support import HONEST, RUN, bayes_fit, bayes_right, right_another_way, rule_another_way, tickets
from label_leak import practice_answer
from label_leak.solution import LABEL, LIMIT, RECORDS, fields_shipped, labels_of, leak_report, majority, right, rule_from, suspects


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tickets = tickets()
        cls.fit = cls.tickets[0::2]
        cls.held = cls.tickets[1::2]
        cls.fields = fields_shipped(cls.tickets)
        cls.report = leak_report(cls.fit, cls.held, cls.fields)

    def test_the_tickets_are_20000_with_two_fields_that_are_filled_in_afterwards(self):
        self.assertEqual([RUN, len(self.tickets), len(self.fit), len(self.held), self.fields], [{"seed": 8201, "tickets": 20000}, 20000, 10000, 10000, ["id", "channel", "plan", "region", "words", "resolved_by", "incident_id"]])
        self.assertEqual([labels_of(self.held).count("yes"), majority(labels_of(self.fit)), labels_of(self.held).count("no")], [2885, "no", 7115], "the fallback is right for 71.2 percent of the tickets that are held back")
        self.assertEqual(len({record["id"] for record in self.tickets}), 20000)
        self.assertTrue(tickets() == self.tickets, "the same seed gives the same tickets")

    def test_every_rule_is_the_one_that_a_counter_gives(self):
        for field in self.fields:
            self.assertTrue(rule_from(self.fit, field) == rule_another_way(self.fit, field, LABEL), field)
        for field, count in self.report:
            self.assertEqual(count, right_another_way(self.fit, self.held, field, LABEL), field)

    def test_who_closed_a_ticket_is_right_for_97_8_percent_on_its_own(self):
        self.assertEqual([self.report[0], suspects(self.report, 10000, LIMIT)], [("resolved_by", 9782), ["resolved_by"]], "the one field above the limit")
        self.assertEqual(rule_from(self.fit, "resolved_by"), {"agent": "no", "engineer": "yes"})

    def test_an_honest_field_is_right_for_74_6_percent_at_most(self):
        report = dict(self.report)
        self.assertEqual([report["plan"], report["channel"], report["region"], report["words"], report["id"]], [7464, 7115, 7115, 7115, 7115], "the plan is worth 3.5 points over the fallback, and the other fields nothing on their own")
        self.assertEqual([name for name, count in self.report], ["resolved_by", "plan", "channel", "id", "incident_id", "region", "words"])

    def test_as_filled_or_empty_the_incident_field_is_right_for_95_percent(self):
        marked = practice_answer.presence(self.fit, "incident_id")
        held = practice_answer.presence(self.held, "incident_id")
        self.assertEqual([dict(self.report)["incident_id"], len(rule_from(self.fit, "incident_id")), right(rule_from(marked, "incident_id"), held, "incident_id", "no"), rule_from(marked, "incident_id")],
                         [7115, 2505, 9501, {False: "no", True: "yes"}], "by its values, 2,505 of them, it is at the fallback; as filled or empty it is right for 9,501 of 10,000")
        self.assertEqual(suspects(leak_report(marked, held, self.fields), 10000, LIMIT), ["resolved_by", "incident_id"])

    def test_a_classifier_on_every_field_is_right_for_97_8_percent_in_validation_and_71_2_in_use(self):
        features = [field for field in self.fields if field != "id"]
        model = bayes_fit(self.fit, features, LABEL)
        in_use = [dict(record, resolved_by="", incident_id="") for record in self.held]
        honest = bayes_fit(self.fit, HONEST, LABEL)
        self.assertEqual([bayes_right(model, self.held, LABEL), bayes_right(model, in_use, LABEL), bayes_right(honest, self.held, LABEL), bayes_right(honest, in_use, LABEL)], [9776, 7115, 7472, 7472],
                         "trained on every field: 97.8 percent in validation, and 71.2 in use, where the two fields are empty; trained without them: 74.7 percent both times")

    def test_scored_on_the_tickets_that_made_its_rule_an_id_is_never_wrong(self):
        same = dict(leak_report(self.fit, self.fit, self.fields))
        self.assertEqual([same["id"], same["resolved_by"], same["plan"]], [10000, 9766, 7540], "that is why the tickets are split: without it, the id would lead the report")
        self.assertEqual(same["incident_id"], 9563, "and the incident field, whose ids are all different, would come third")

    def test_the_sixteen_tickets_of_the_lesson_in_numbers(self):
        fit = RECORDS[0::2]
        held = RECORDS[1::2]
        report = leak_report(fit, held, fields_shipped(RECORDS))
        self.assertEqual([report, suspects(report, 8, LIMIT), labels_of(held).count("no")], [[("resolved_by", 7), ("plan", 6), ("channel", 5), ("id", 5), ("incident_id", 5)], ["resolved_by"], 5])
        marked = practice_answer.presence(fit, "incident_id")
        self.assertEqual(right(rule_from(marked, "incident_id"), practice_answer.presence(held, "incident_id"), "incident_id", "no"), 8)


if __name__ == "__main__":
    unittest.main()
