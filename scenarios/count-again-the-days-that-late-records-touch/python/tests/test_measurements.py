"""The measurement of the rule, on a seeded stream.

A seeded stream (lesson_support.py): 12,194 tickets written on 60 days, 150
to 250 a day. About 35 in 100 come from the mobile app, and of those 3 in
10 arrive late: most a day late, a few up to 14 days. A job runs on each
of 74 nights, on the store of that night. The stream is made up: its
sizes, its shares, how late a ticket comes. So the numbers below show how
the jobs differ here, and not what any real stream will do. Every number
was produced by running the lesson's own functions."""
import statistics
import unittest

from lesson_support import RUN, by_day, looking_back, stream
from late_records import practice_answer
from late_records.solution import arrived_by, count, night_as_shipped, night_by_adding, night_by_the_rule, run

TICKETS = stream()
NIGHTS = list(range(1, RUN["days"] + RUN["after"] + 1))
TRUTH = by_day(TICKETS)
ALL = len(TICKETS)


def percent(part, whole=ALL):
    return round(100.0 * part / whole, 2)


def read(work):
    """The tickets that the counts of a run read: for every count of a day, the tickets of that day."""
    return sum(TRUTH.get(day, 0) for days in work for day in days)


class Measurements(unittest.TestCase):
    def test_the_stream_is_12194_seeded_tickets_of_60_days(self):
        late = {}
        for name, written, arrived, source in TICKETS:
            if arrived > written:
                late[arrived - written] = late.get(arrived - written, 0) + 1
        mobile = sum(1 for ticket in TICKETS if ticket[3] == "mobile")
        self.assertEqual([RUN["seed"], ALL, len(TRUTH), len(NIGHTS), min(TRUTH.values()), max(TRUTH.values()), mobile, percent(mobile), sum(late.values()), percent(sum(late.values())), late[1], late[2], late[3], sum(late[days] for days in range(4, 15)), max(late)],
                         [11801, 12194, 60, 74, 150, 250, 4305, 35.3, 1260, 10.33, 749, 234, 146, 131, 14], "1,260 tickets are late: 749 by a day, 234 by two, 146 by three, and 131 by 4 to 14 days")
        self.assertTrue(stream() == TICKETS and stream(seed=11802) != TICKETS and all(ticket[2] == ticket[1] for ticket in TICKETS if ticket[3] == "web"), "the same seed gives the same stream, and a web ticket is never late")

    def test_as_shipped_1260_tickets_are_in_no_total_and_all_of_them_are_mobile(self):
        totals, work = run(TICKETS, NIGHTS, night_as_shipped)
        inside = sum(totals.values())
        mobile_in = sum(1 for ticket in TICKETS if ticket[3] == "mobile" and ticket[2] == ticket[1])
        worst = max(TRUTH, key=lambda day: (TRUTH[day] - totals[day]) / TRUTH[day])
        self.assertEqual([inside, ALL - inside, percent(ALL - inside), {ticket[3] for ticket in TICKETS if ticket[2] > ticket[1]}, round(100.0 * mobile_in / inside, 1), worst, TRUTH[worst], totals[worst], round(100.0 * (TRUTH[worst] - totals[worst]) / TRUTH[worst], 1), sum(len(days) for days in work)],
                         [10934, 1260, 10.33, {"mobile"}, 27.8, 32, 179, 152, 15.1, 74], "10.3 percent of the tickets are in no total; mobile tickets are 35.3 percent of the stream and 27.8 percent of the totals; the worst day is short by 15.1 percent")

    def test_with_the_rule_every_ticket_is_in_its_total_with_356_counts_of_a_day(self):
        totals, work = run(TICKETS, NIGHTS, night_by_the_rule)
        each = [len(days) for days in work]
        self.assertEqual([totals == TRUTH, sum(each), round(sum(each) / len(NIGHTS), 1), max(each), each.count(0), read(work)], [True, 356, 4.8, 8, 4, 72588], "the totals are the truth, with 4.8 counts of a day a night, 8 at most, and none on 4 nights")

    def test_by_adding_a_night_that_runs_twice_counts_196_tickets_twice(self):
        added = run(TICKETS, NIGHTS, night_by_adding)[0]
        ruled = run(TICKETS, NIGHTS, night_by_the_rule)[0]
        again_added, again_ruled = dict(added), dict(ruled)
        night_by_adding(again_added, TICKETS, 29, 30)
        night_by_the_rule(again_ruled, TICKETS, 29, 30)
        self.assertEqual([added == TRUTH, sum(again_added.values()) - ALL, sum(1 for day in TRUTH if again_added[day] != TRUTH[day]), again_ruled == TRUTH, len(arrived_by(TICKETS, 30)) - len(arrived_by(TICKETS, 29))], [True, 196, 6, True, 196],
                         "adding is right when every night runs once; night 30 a second time adds its 196 arrivals again, to 6 days; counted again and written over, nothing changes")

    def test_a_fixed_look_back_needs_14_days_to_miss_nothing(self):
        seen = []
        for back in (1, 2, 3, 7, 14):
            totals, work = run(TICKETS, NIGHTS, looking_back(back, count))
            inside = sum(totals[day] for day in TRUTH)
            seen.append([ALL - inside, percent(ALL - inside), read(work)])
        self.assertEqual(seen, [[511, 4.19, 24388], [277, 2.27, 36582], [131, 1.07, 48776], [87, 0.71, 97552], [0, 0.0, 182910]], "a look back of 3 days misses 1.07 percent; one of 14 days misses nothing and reads 182,910 tickets, where the rule reads 72,588")
        self.assertEqual(round(100.0 * read(run(TICKETS, NIGHTS, night_by_the_rule)[1]) / 182910), 40)

    def test_a_total_is_within_about_one_percent_of_final_after_three_days(self):
        self.assertEqual([round(100 * statistics.mean(count(arrived_by(TICKETS, day + after), day) / TRUTH[day] for day in TRUTH), 2) for after in (0, 1, 2, 3, 7)], [89.68, 95.82, 97.72, 98.91, 99.28],
                         "on its own night a total holds 89.7 percent of its tickets in the mean, and three days later 98.9")

    def test_three_nights_that_are_skipped(self):
        nights = [night for night in NIGHTS if night not in (10, 25, 40)]
        shipped = run(TICKETS, nights, night_as_shipped)[0]
        ruled, work = run(TICKETS, nights, night_by_the_rule)
        self.assertEqual([[day for day in TRUTH if day not in shipped], sum(shipped.values()), ALL - sum(shipped.values()), ruled == TRUTH, sum(len(days) for days in work)], [[10, 25, 40], 10317, 1877, True, 345],
                         "as shipped three days have no total at all; with the rule the night after asks what arrived since the last run, and the totals are the truth")

    def test_the_practice_job_misses_what_comes_more_than_two_days_late(self):
        totals, counts = practice_answer.run(TICKETS, NIGHTS)
        late = sum(1 for ticket in TICKETS if ticket[2] - ticket[1] > practice_answer.BACK)
        self.assertEqual([sum(totals[day] for day in TRUTH), late, ALL - sum(totals[day] for day in TRUTH), counts, practice_answer.run(TICKETS, NIGHTS) == (run(TICKETS, NIGHTS, looking_back(2, count))[0], 219)], [11917, 277, 277, 219, True],
                         "the 277 tickets that come more than two days late are in no total")


if __name__ == "__main__":
    unittest.main()
