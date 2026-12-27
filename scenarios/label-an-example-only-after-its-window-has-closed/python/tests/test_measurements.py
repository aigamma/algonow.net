"""The measurement of the rule, on a seeded history of tickets.

A seeded history (lesson_support.py): 12,000 tickets over 120 days, up to the
day before the snapshot. One ticket in ten is escalated, days after it was
opened; 20 days before the snapshot a new product is launched, whose tickets
are escalated three times as often. The labels as shipped, the labels of the
rule, and two other ways are made on the day of the snapshot and compared
with what is on file a month later and 90 days later, when every window has
closed. The shares of this history are made up, so the numbers show how the
ways of labeling differ here, and not what any real queue of tickets does.
Every number below was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, history, label_another_way, later, on_file, share
from label_window.solution import as_shipped, days_between, label

TODAY, WINDOW = RUN["today"], RUN["window"]
MONTH, END = later(TODAY, 30), later(TODAY, 90)
TICKETS = history()
NEW = [place for place, ticket in enumerate(TICKETS) if ticket["new"]]
OLD = [place for place, ticket in enumerate(TICKETS) if not ticket["new"]]
SHIPPED = [as_shipped(on_file(ticket, TODAY)) for ticket in TICKETS]
SHIPPED_MONTH = [as_shipped(on_file(ticket, MONTH)) for ticket in TICKETS]
SHIPPED_END = [as_shipped(on_file(ticket, END)) for ticket in TICKETS]
RULED = [label(ticket["opened"], on_file(ticket, TODAY), TODAY, WINDOW) for ticket in TICKETS]
RULED_MONTH = [label(ticket["opened"], on_file(ticket, MONTH), MONTH, WINDOW) for ticket in TICKETS]
FINAL = [label(ticket["opened"], on_file(ticket, END), END, WINDOW) for ticket in TICKETS]
OPEN = [place for place, answer in enumerate(RULED) if answer is None]


def of(labels, places):
    return share([labels[place] for place in places])


def differ(before, after):
    """The places whose label was given before and is another one after."""
    return [place for place, (first, second) in enumerate(zip(before, after)) if first is not None and first != second]


class Measurements(unittest.TestCase):
    def test_the_history_is_12000_seeded_tickets_with_a_launch_20_days_before_the_snapshot(self):
        delays = sorted(ticket["delay"] for ticket in TICKETS if ticket["delay"] is not None)
        inside = sum(1 for delay in delays if delay < WINDOW)
        self.assertEqual([RUN["seed"], len(TICKETS), TICKETS[0]["opened"], TICKETS[-1]["opened"], days_between(RUN["launch"], TODAY), sum(1 for ticket in TICKETS if ticket["opened"] >= RUN["launch"]), len(NEW)],
                         [11201, 12000, "2025-12-01", "2026-03-30", 20, 2000, 609], "100 tickets a day up to the day before the snapshot; of the 2,000 opened since the launch, 609 are about the new product")
        self.assertEqual([len(delays), delays[len(delays) // 2], delays[-1], inside, round(100.0 * inside / len(delays), 1)], [1322, 4, 38, 1180, 89.3],
                         "1,322 tickets are escalated at some time: half of them within 4 days, the last one after 38, and 1,180 inside the window of 14 days")
        self.assertTrue(history() == TICKETS and history(seed=11202) != TICKETS, "the same seed gives the same history")
        self.assertTrue(all(ticket["escalated"] is None or ticket["escalated"] < END for ticket in TICKETS), "90 days later every escalation is on file")

    def test_as_shipped_93_labels_change_within_a_month_all_from_no_to_yes(self):
        moved = differ(SHIPPED, SHIPPED_MONTH)
        self.assertEqual([share(SHIPPED), len(moved), {(SHIPPED[place], SHIPPED_MONTH[place]) for place in moved}, sum(1 for place in moved if RULED[place] is None), len(differ(SHIPPED, SHIPPED_END))],
                         [[1229, 12000, 10.2], 93, {(0, 1)}, 85, 93], "every ticket has a label; a month later 93 of them have changed from no to yes, 85 of those among the tickets whose window was open")
        self.assertEqual([len(OPEN), of(SHIPPED, OPEN), of(FINAL, OPEN), sum(1 for place in OPEN if SHIPPED[place] == 0), sum(1 for place in OPEN if SHIPPED[place] == 0 and FINAL[place] == 1)], [1300, [131, 1300, 10.1], [190, 1300, 14.6], 1169, 59],
                         "of the 1,300 newest tickets 131 are a yes as shipped, and 190 are one when their windows have closed: 59 of the 1,169 that were called no")

    def test_with_the_rule_no_label_changes_and_1300_tickets_wait(self):
        self.assertEqual([share(RULED), len(OPEN), len(differ(RULED, RULED_MONTH)), len(differ(RULED, FINAL)), sum(1 for answer in RULED_MONTH if answer is None), share(FINAL)], [[990, 10700, 9.3], 1300, 0, 0, 0, [1180, 12000, 9.8]],
                         "10,700 labels and 1,300 tickets that wait; no label has changed a month later or 90 days later, and a month later no ticket waits")
        self.assertEqual({days_between(TICKETS[place]["opened"], TODAY) for place in OPEN}, set(range(1, 14)), "the tickets that wait are the ones of the last 13 days")
        self.assertTrue(all(RULED[place] == label_another_way(ticket["opened"], on_file(ticket, TODAY), TODAY, WINDOW) and FINAL[place] == label_another_way(ticket["opened"], ticket["escalated"], END, WINDOW)
                            for place, ticket in enumerate(TICKETS)), "every label is the one made another way")

    def test_as_shipped_the_share_of_yes_depends_on_how_old_a_ticket_is(self):
        rows = []
        for low, high in ((1, 7), (8, 13), (14, 27), (28, 59), (60, 120)):
            band = [place for place in OLD if low <= days_between(TICKETS[place]["opened"], TODAY) <= high]
            rows.append([low, high, len(band), of(SHIPPED, band)[2], of(RULED, band)[2], of(FINAL, band)[2]])
        self.assertEqual(rows, [[1, 7, 491, 4.5, None, 8.6], [8, 13, 423, 9.0, None, 9.9], [14, 27, 1177, 9.5, 8.9, 8.9], [28, 59, 3200, 10.6, 9.5, 9.5], [60, 120, 6100, 9.7, 8.6, 8.6]],
                         "tickets of the old product by their days on file: as shipped 4.5 percent of the newest week are a yes, where 8.6 percent will be; and an old ticket has had more than 14 days to become one, "
                         "so every older group reads about a point higher than the same tickets asked about their first 14 days. The rule gives each group the share it has in the end")

    def test_the_new_product_looks_safer_as_shipped_than_it_is(self):
        self.assertEqual([len(NEW), of(SHIPPED, NEW), of(RULED, NEW), of(FINAL, NEW), of(SHIPPED, OLD)[2], of(FINAL, OLD)[2]], [609, [127, 609, 20.9], [55, 223, 24.7], [161, 609, 26.4], 9.7, 8.9],
                         "of the 609 tickets about the new product 161 are escalated inside their window, 26.4 percent; as shipped 127 are a yes, 20.9 percent; the rule labels the 223 whose window has closed, and 24.7 percent of them are a yes")

    def test_taking_the_early_yeses_too_makes_the_new_product_look_worse_than_it_is(self):
        early = [1 if answer is None and on_file(ticket, TODAY) is not None else answer for answer, ticket in zip(RULED, TICKETS)]
        self.assertEqual([share(early), of(early, NEW), len(differ(early, FINAL)), sum(1 for first, second in zip(early, RULED) if first is not None and second is None)], [[1121, 10831, 10.3], [126, 294, 42.9], 0, 131],
                         "the labels of the rule, and a yes for each of the 131 tickets that wait with an escalation on file: every one of those labels is true, and yet 42.9 percent of the labeled tickets of the new product are a yes, where 26.4 percent is true, "
                         "because a new ticket can come in as a yes and never as a no")

    def test_a_shorter_window_labels_sooner_and_misses_more_escalations(self):
        delays = [ticket["delay"] for ticket in TICKETS if ticket["delay"] is not None]
        rows = []
        for window in (3, 7, 14, 21, 30):
            labels = [label(ticket["opened"], on_file(ticket, TODAY), TODAY, window) for ticket in TICKETS]
            rows.append([window, round(100.0 * sum(1 for delay in delays if delay < window) / len(delays), 1), sum(1 for answer in labels if answer is None), share(labels)[2], of(labels, NEW)])
        self.assertEqual(rows, [[3, 39.7, 200, 4.4, [64, 555, 11.5]], [7, 68.8, 600, 7.4, [88, 429, 20.5]], [14, 89.3, 1300, 9.3, [55, 223, 24.7]], [21, 96.4, 2000, 9.6, [0, 0, None]], [30, 99.6, 2900, 10.0, [0, 0, None]]],
                         "a window of 3 days holds 39.7 percent of the escalations and makes 200 tickets wait; of 14 days 89.3 percent and 1,300; of 30 days 99.6 percent and 2,900. With 21 days or more no ticket of the new product has a label yet")

    def test_records_entered_late_can_still_change_a_label(self):
        rows = []
        for grace in (0, 2, 5):
            day = later(TODAY, -grace)
            labels = [label(ticket["opened"], on_file(ticket, TODAY, lagged=True), day, WINDOW) for ticket in TICKETS]
            rows.append([grace, sum(1 for answer in labels if answer is not None), len(differ(labels, FINAL))])
        self.assertEqual([RUN["longest_lag"], rows], [5, [[0, 10700, 4], [2, 10500, 2], [5, 10200, 0]]],
                         "when the record of an escalation is entered up to 5 days late, 4 of the 10,700 labels of the rule change afterwards; with 5 more days of waiting none does, and 500 more tickets wait")


if __name__ == "__main__":
    unittest.main()
