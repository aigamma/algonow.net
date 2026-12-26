"""Seeded checks and the measurement of what shipped.

5,000 seeded tickets (lesson_support.py): 6 in 100 are outages, 34 billing,
and 60 questions, and each comes with a chance for every queue that is right
on average. Two ways to decide are compared as two models: the most probable
queue, and the queue with the lowest expected cost. Every number below was
produced by running the lesson's own functions on those tickets."""
import unittest

from lesson_support import RUN, confusion_another_way, cost_another_way, tickets
from mistake_cost import practice_answer
from mistake_cost.solution import COST, MODELS, QUEUES, TRUTH, by_accuracy, by_cost, confusion, right, total_cost


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tickets = tickets()
        cls.truth = [ticket["true"] for ticket in cls.tickets]
        cls.likely = [practice_answer.most_probable(ticket["chances"]) for ticket in cls.tickets]
        cls.cheap = [practice_answer.decide(ticket["chances"], COST) for ticket in cls.tickets]

    def test_the_tickets_are_5000_with_272_outages(self):
        self.assertEqual([RUN, len(self.tickets), [self.truth.count(queue) for queue in QUEUES]], [{"seed": 8501, "tickets": 5000}, 5000, [272, 1709, 3019]])
        self.assertTrue(all(abs(sum(ticket["chances"].values()) - 1) < 1e-9 for ticket in self.tickets), "the chances of a ticket add up to one")
        self.assertTrue(tickets() == self.tickets, "the same seed gives the same tickets")

    def test_the_table_and_the_cost_are_the_ones_made_another_way(self):
        for chosen in (self.likely, self.cheap):
            counts = confusion(self.truth, chosen)
            grid = confusion_another_way(self.truth, chosen, QUEUES)
            self.assertEqual({pair: count for pair, count in grid.items() if count > 0}, counts)
            self.assertEqual(total_cost(counts, COST), cost_another_way(self.truth, chosen, COST))

    def test_the_chances_are_right_on_average(self):
        band = [ticket for ticket in self.tickets if 0.2 <= ticket["chances"]["outage"] < 0.4]
        self.assertEqual([len(band), sum(1 for ticket in band if ticket["true"] == "outage"), round(sum(ticket["chances"]["outage"] for ticket in band) / len(band), 3)], [195, 54, 0.295],
                         "of 195 tickets with a chance of 0.2 to 0.4 for an outage, 54 are outages: 27.7 percent, for a mean chance of 29.5")

    def test_the_most_probable_queue_is_right_for_84_3_percent_and_costs_14155_minutes(self):
        counts = confusion(self.truth, self.likely)
        self.assertEqual([right(self.truth, self.likely), total_cost(counts, COST), sum(count for (true, queue), count in counts.items() if true == "outage" and queue != "outage"), sum(count for (true, queue), count in counts.items() if true != "outage" and queue == "outage")],
                         [4214, 14155, 147, 61], "4,214 of 5,000 right; 147 of the 272 outages are filed elsewhere, and 61 tickets are filed as outages that are none")

    def test_the_lowest_expected_cost_is_right_for_81_1_percent_and_costs_12530_minutes(self):
        counts = confusion(self.truth, self.cheap)
        self.assertEqual([right(self.truth, self.cheap), total_cost(counts, COST), sum(count for (true, queue), count in counts.items() if true == "outage" and queue != "outage"), sum(count for (true, queue), count in counts.items() if true != "outage" and queue == "outage")],
                         [4056, 12530, 83, 234], "4,056 of 5,000 right; 83 outages are filed elsewhere, and 234 tickets are filed as outages that are none")
        self.assertEqual(sum(1 for one, other in zip(self.likely, self.cheap) if one != other), 533, "533 tickets get another queue than the most probable one")

    def test_by_right_answers_and_by_cost_two_ways_to_decide_are_picked(self):
        ways = {"most probable": self.likely, "lowest expected cost": self.cheap}
        self.assertEqual([by_accuracy(self.truth, ways), by_cost(self.truth, ways, COST)], ["most probable", "lowest expected cost"])
        expected_likely = sum(practice_answer.expected_cost(ticket["chances"], COST, queue) for ticket, queue in zip(self.tickets, self.likely))
        expected_cheap = sum(practice_answer.expected_cost(ticket["chances"], COST, queue) for ticket, queue in zip(self.tickets, self.cheap))
        self.assertEqual([round(expected_likely), round(expected_cheap)], [14625, 12280], "what the chances said beforehand: 14,625 and 12,280 minutes, where the tickets then cost 14,155 and 12,530")

    def test_with_one_cost_for_every_mistake_the_two_ways_decide_alike(self):
        same = {pair: 1 for pair in COST}
        self.assertEqual(sum(1 for ticket, queue in zip(self.tickets, self.likely) if practice_answer.decide(ticket["chances"], same) != queue), 0)
        counts = confusion(self.truth, self.likely)
        self.assertEqual(total_cost(counts, same), 5000 - right(self.truth, self.likely), "then the cost is the number of mistakes")

    def test_the_twenty_tickets_of_the_lesson_in_numbers(self):
        self.assertEqual([[right(TRUTH, chosen), total_cost(confusion(TRUTH, chosen), COST)] for chosen in MODELS.values()], [[18, 120], [17, 40]])
        chosen = [practice_answer.decide(chances, COST) for chances in practice_answer.TICKETS]
        self.assertEqual([chosen, round(sum(practice_answer.expected_cost(chances, COST, queue) for chances, queue in zip(practice_answer.TICKETS, chosen)), 1)], [["outage", "outage", "question", "billing", "billing", "question"], 25.2])


if __name__ == "__main__":
    unittest.main()
