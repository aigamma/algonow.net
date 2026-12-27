"""The measurement of the rule, on seeded tickets.

2,000 seeded tickets (lesson_support.py). For each, the teacher leans to
every label by a number from -1 to 1, and to one label by up to 2.4 more.
The stand-in teacher of the lesson adds 0.8 to the score of whatever
option stands first, and to nothing else. The tickets and the teacher are
made up: a real model's lean to a place is not one number, and it can
depend on what the options say. So the numbers below show what asking in
every rotation does to a lean of this kind, and not how much any real
teacher leans. Every number was produced by running the lesson's own
functions."""
import functools
import statistics
import unittest
from unittest import mock

from lesson_support import LABELS, RUN, asked_another_way, highest, rule_another_way, tickets
from option_order import practice_answer, solution, starter
from option_order.solution import as_shipped, by_the_rule, teacher, top

NOTHING = [0.0, 0.0, 0.0, 0.0]
NAMES = list(LABELS)


@functools.lru_cache(maxsize=None)
def without_a_lean():
    """For every ticket, the shares and the top label of a teacher that favors no place."""
    shares = [asked_another_way(leans, LABELS, NOTHING) for leans, order in tickets()]
    return shares, [highest(one) for one in shares]


def by_chance(leans, order):
    """One ask with the labels in an order of chance, and every share back at its label."""
    shares = {}
    for label, share in zip(order, teacher(leans, list(order))):
        shares[label] = share
    return shares


def two_orders(leans):
    """Two asks, with the labels as given and turned around, and the mean of the two shares of a label."""
    back = NAMES[::-1]
    ahead, behind = teacher(leans, NAMES), teacher(leans, back)
    return {label: (ahead[NAMES.index(label)] + behind[back.index(label)]) / 2 for label in NAMES}


@functools.lru_cache(maxsize=None)
def measured(way, first=RUN["first"]):
    """One way of asking, on the seeded tickets: for how many the top label is the one of a teacher without a
    lean, for how many it is billing, the mean share of billing, and the mean of the largest gap between a share
    and the share of a teacher without a lean."""
    plain, tops = without_a_lean()
    with mock.patch.object(solution, "FIRST", first):
        if way == "shipped":
            shares = [as_shipped(list(leans)) for leans, order in tickets()]
        elif way == "ruled":
            shares = [by_the_rule(list(leans)) for leans, order in tickets()]
        elif way == "chance":
            shares = [by_chance(list(leans), order) for leans, order in tickets()]
        else:
            shares = [two_orders(list(leans)) for leans, order in tickets()]
    mine = [top(one) for one in shares]
    gap = statistics.mean(max(abs(one[label] - other[label]) for label in LABELS) for one, other in zip(shares, plain))
    return sum(1 for one, other in zip(mine, tops) if one == other), mine.count("billing"), round(statistics.mean(one["billing"] for one in shares), 4), round(gap, 4)


def other_lean(adds, to_billing=0.0):
    """A teacher of another kind, from the support module: every place may add something, and the label billing
    may get something wherever it stands. For how many tickets the top label is the one of a teacher without any
    lean, asked once in the fixed order and asked in every rotation."""
    plain, tops = without_a_lean()
    once = rotated = 0
    for (leans, order), want in zip(tickets(), tops):
        leans = [leans[0] + to_billing] + list(leans[1:])
        once += highest(asked_another_way(leans, LABELS, adds)) == want
        rotated += highest(rule_another_way(leans, adds)) == want
    return once, rotated


class Measurements(unittest.TestCase):
    def test_the_tickets_are_2000_seeded_ones_and_without_a_lean_each_label_is_the_top_of_about_a_quarter(self):
        all_tickets = tickets()
        plain, tops = without_a_lean()
        self.assertEqual([RUN, len(all_tickets), all_tickets[0], [tops.count(label) for label in LABELS], round(statistics.mean(max(one.values()) for one in plain), 3)],
                         [{"seed": 12501, "tickets": 2000, "first": 0.8, "most": 2.4}, 2000, ((0.79, -0.349, -0.479, 1.261), ("access", "bug", "billing", "other")), [526, 490, 486, 498], 0.531],
                         "without a lean the teacher's top label is billing for 526 tickets, access for 490, bug for 486, and other for 498")
        self.assertTrue(tickets() is all_tickets and tickets(RUN["seed"] + 1, 3)[0] != all_tickets[0], "the same seed gives the same tickets")

    def test_as_shipped_the_top_label_is_wrong_for_444_of_2000_tickets_and_billing_nearly_doubles(self):
        same, billing, share, gap = measured("shipped")
        self.assertEqual([same, 2000 - same, billing, share, gap], [1556, 444, 970, 0.387, 0.1356], "with billing always first: the top label is another one for 444 tickets, billing is the top label of 970 where it should be 526, and it gets 0.387 of all shares")

    def test_with_the_rule_the_top_label_is_right_for_all_2000_tickets(self):
        same, billing, share, gap = measured("ruled")
        self.assertEqual([same, billing, share, gap, measured("shipped")[3]], [2000, 526, 0.2513, 0.0135, 0.1356], "every top label is the one of a teacher without a lean; a share is 0.0135 off in the mean where what shipped is 0.1356 off, so the shares are a little flatter than the teacher's own")

    def test_the_stronger_the_lean_the_more_as_shipped_gets_wrong(self):
        self.assertEqual([[measured(way, first)[0] for first in (0.0, 0.4, 0.8, 1.2)] for way in ("shipped", "ruled")], [[2000, 1808, 1556, 1303], [2000, 2000, 2000, 1999]], "with a lean of 0.4, 0.8, and 1.2 to the first place, what shipped gets 192, 444, and 697 top labels wrong, and the rule 0, 0, and 1")

    def test_an_order_of_chance_for_each_ticket_fixes_the_totals_and_not_the_tickets(self):
        same, billing, share, gap = measured("chance")
        self.assertEqual([same, 2000 - same, billing, share, gap], [1511, 489, 522, 0.2537, 0.1351], "one ask with the labels in an order of chance: billing is the top label of 522 tickets, which is right in the count, and the top label is still wrong for 489 tickets")

    def test_two_orders_leave_260_of_2000_tickets_wrong(self):
        same, billing, share, gap = measured("two")
        self.assertEqual([same, 2000 - same, billing, share, gap], [1740, 260, 640, 0.2967, 0.0659], "asked as given and turned around: billing and other each stand first once, and access and bug never do")

    def test_the_rule_also_takes_out_what_other_places_add(self):
        self.assertEqual([other_lean([0.8, 0.4, 0.2, 0.0]), other_lean([0.0, 0.0, 0.0, 0.8]), other_lean([0.8, 0.0, 0.0, 0.5])], [(1632, 2000), (1540, 2000), (1577, 1993)],
                         "a teacher for whom every place adds a little less than the one before, one that leans to the last place, and one that leans to the first and the last: asked in every rotation, 2,000, 2,000, and 1,993 top labels are right")

    def test_a_lean_to_a_label_is_not_a_lean_to_a_place(self):
        self.assertEqual([other_lean(NOTHING, 0.8), other_lean([0.8, 0.0, 0.0, 0.0], 0.8)], [(1556, 1556), (1068, 1556)], "a teacher that leans to billing wherever it stands gets 444 top labels wrong, and the rule changes none of them")
        sample = [("x", "?", list(leans)) for leans, order in tickets()[:200]]
        plain, tops = without_a_lean()
        heavy = [ticket for ticket, want in zip(sample, tops) if want == "billing"][:40] + sample[:10]
        self.assertEqual([[round(share, 4) for share in practice_answer.place_shares(sample, 0.8)], [round(share, 9) for share in practice_answer.place_shares(heavy, 0.0)], [round(share, 4) for share in starter.place_shares(heavy, 0.0)], len(heavy)],
                         [[0.3806, 0.2063, 0.2068, 0.2064], [0.25] * 4, [0.4705, 0.1606, 0.1875, 0.1814], 50],
                         "the measurement of the practice variation: on 200 tickets the first place gets 0.38 of the shares; on a set with many billing tickets and a teacher without a lean it says 0.25 for every place, where one ask in the fixed order says 0.47 for the first")


if __name__ == "__main__":
    unittest.main()
