"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's days with the same days found another
way (lesson_support.py), on a seeded month of 30,000 events from servers with
six offsets from UTC. The measurement files those events by the first ten
characters of the timestamp and by the day in UTC, and pins what the lesson
page reports."""
import collections
import random
import statistics
import unittest

from lesson_support import MONTH, OFFSETS, day_by_seconds, month_of_events
from utc_days import practice_answer
from utc_days.solution import EVENTS, day_shipped, moment, partition


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.events = month_of_events()
        cls.pairs = [(event_id, stamp) for event_id, stamp, minutes in cls.events]
        cls.days, cls.aside = partition(cls.pairs)
        cls.stamps = dict(cls.pairs)

    def test_the_month_is_30000_events_from_servers_with_six_offsets(self):
        self.assertEqual(MONTH, {"seed": 7001, "events": 30000, "days": 30, "no_offset": 0.01, "other_format": 0.005})
        self.assertEqual(sum(share for minutes, written, share in OFFSETS), 100)
        self.assertEqual([len(self.events), sum(1 for event in self.events if event[2] is not None)], [30_000, 29_539])
        self.assertEqual(month_of_events()[:3], self.events[:3], "the same seed gives the same month")

    def test_every_day_is_the_one_that_counting_seconds_gives(self):
        compared = 0
        for event_id, stamp, minutes in self.events:
            when, reason = moment(stamp)
            if when is None:
                self.assertIn(reason, ("no offset", "not a timestamp"))
                self.assertIsNone(minutes, "only the events that were written without an offset, or in another format, are set aside")
            else:
                self.assertEqual(when.date().isoformat(), day_by_seconds(stamp), stamp)
                compared += 1
        self.assertEqual(compared, 29_539)
        rng = random.Random(7002)
        for event_id, stamp, minutes in rng.sample(self.events, 3_000):
            when, reason = moment(stamp)
            if when is not None:
                hours = rng.choice([-8, -5, 0, 1, 5.5, 9])
                self.assertEqual(practice_answer.day_at(when, hours), day_by_seconds(stamp, hours), (stamp, hours))

    def test_the_rule_makes_30_files_and_sets_461_events_aside(self):
        self.assertEqual([len(self.days), list(self.days)[0], list(self.days)[-1]], [30, "2026-03-02", "2026-03-31"])
        self.assertEqual(dict(collections.Counter(reason for event_id, reason in self.aside)), {"no offset": 306, "not a timestamp": 155})
        self.assertEqual(sum(len(ids) for ids in self.days.values()), 29_539, "every event with a moment is in one file")
        for day, ids in self.days.items():
            moments = [moment(self.stamps[event_id])[0] for event_id in ids[:200]]
            self.assertEqual(moments, sorted(moments), f"{day}: in the order of time")

    def test_what_shipped_makes_62_files_and_puts_a_fifth_of_the_events_in_another_day(self):
        shipped = collections.Counter(day_shipped(stamp) for event_id, stamp in self.pairs)
        self.assertEqual([len(shipped), sum(1 for day in shipped if not day.startswith("2026-"))], [62, 30], "thirty of the files are named after a timestamp in another format")
        moved, total = collections.Counter(), collections.Counter()
        for event_id, stamp, minutes in self.events:
            when, reason = moment(stamp)
            if when is not None:
                total[minutes] += 1
                moved[minutes] += when.date().isoformat() != day_shipped(stamp)
        self.assertEqual([sum(moved.values()), round(100 * sum(moved.values()) / sum(total.values()), 1)], [5_620, 19.0])
        self.assertEqual({written: round(100 * moved[minutes] / total[minutes], 1) for minutes, written, share in OFFSETS},
                         {"-08:00": 33.5, "-05:00": 20.5, "Z": 0.0, "+01:00": 4.2, "+05:30": 23.4, "+09:00": 37.1}, "the further a server is from UTC, the more of its events are in the wrong file")

    def test_the_daily_counts_hide_it_and_the_order_shows_it(self):
        shipped = collections.Counter(day_shipped(stamp) for event_id, stamp in self.pairs)
        middle = list(self.days)[5:25]
        self.assertEqual([round(statistics.mean(abs(shipped[day] - len(self.days[day])) for day in middle), 1), round(statistics.mean(len(self.days[day]) for day in middle), 1)], [15.4, 987.2],
                         "the count of a day is off by 15 events of 987 on average: as many events leave a day as come into it")
        stamps = self.stamps
        wrong = pairs = 0
        for ids in self.days.values():
            texts = [stamps[event_id] for event_id in ids]
            wrong += sum(1 for one, other in zip(texts, texts[1:]) if one > other)
            pairs += len(texts) - 1
        self.assertEqual([wrong, pairs], [11_992, 29_509], "of two events that follow each other in time, the texts are in the other order four times in ten")

    def test_the_twelve_events_of_the_lesson_in_numbers(self):
        days, aside = partition(EVENTS)
        self.assertEqual([len(days), len(aside), len({day_shipped(stamp) for event_id, stamp in EVENTS})], [3, 2, 4])
        self.assertEqual(len(practice_answer.partition_at(EVENTS, practice_answer.OFFICE)), 2)


if __name__ == "__main__":
    unittest.main()
