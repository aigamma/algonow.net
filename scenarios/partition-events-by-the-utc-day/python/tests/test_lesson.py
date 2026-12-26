"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every day is compared with
one found another way, by counting seconds from the start of the year on the
digits of the text alone, without any clock (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest
from datetime import datetime, timedelta, timezone

from lesson_support import FIXTURES, PACKAGE, day_by_seconds, expected, run_alone, run_source_alone
from utc_days import practice_answer, starter
from utc_days.solution import EVENTS, day_shipped, moment, partition

STAMPS = dict(EVENTS)
DAYS = {"2026-03-03": ["e01", "e04", "e03"], "2026-03-04": ["e05", "e02", "e06", "e09", "e12"], "2026-03-05": ["e07", "e10"]}
ASIDE = [("e08", "no offset"), ("e11", "not a timestamp")]
UTC = {"e01": "03-03 21:15", "e02": "03-04 04:40", "e03": "03-03 23:20", "e04": "03-03 23:05", "e05": "03-04 01:10", "e06": "03-04 09:30", "e07": "03-05 00:45",
       "e09": "03-04 21:30", "e10": "03-05 02:00", "e12": "03-04 23:10"}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_events_from_servers_with_several_offsets(self):
        self.assertEqual([event_id for event_id, stamp in EVENTS], [f"e{number:02d}" for number in range(1, 13)])
        endings = [stamp[19:] for event_id, stamp in EVENTS if stamp.startswith("2026-")]
        self.assertEqual(sorted(endings), ["", "+00:00", "+01:00", "+01:00", "+01:00", "+01:00", "+09:00", "+09:00", "-05:00", "-05:00", "Z"])
        self.assertEqual([STAMPS["e08"], STAMPS["e11"]], ["2026-03-04T12:00:00", "03/04/2026 14:00"], "one timestamp has no offset, and one is in another format")
        self.assertEqual(len(set(STAMPS.values())), 12)

    def test_a_timestamp_becomes_a_moment_and_a_moment_can_be_moved_to_another_clock(self):
        self.assertEqual("2026-03-03T23:40:00-05:00"[:10], "2026-03-03")
        parsed = datetime.fromisoformat("2026-03-03T23:40:00-05:00")
        self.assertEqual([parsed.hour, parsed.utcoffset(), parsed.tzinfo is None], [23, timedelta(hours=-5), False])
        moved = parsed.astimezone(timezone.utc)
        self.assertEqual([moved.day, moved.hour, moved == parsed, moved.date().isoformat(), moved.strftime("%m-%d %H:%M")], [4, 4, True, "2026-03-04", "03-04 04:40"],
                         "the same moment, read on another clock")
        self.assertEqual([datetime.fromisoformat("2026-03-04T01:10:00Z").utcoffset(), datetime.fromisoformat("2026-03-04T12:00:00").tzinfo], [timedelta(0), None],
                         "a Z is UTC, and a text without an offset gives a time that belongs to no clock")
        with self.assertRaises(ValueError):
            datetime.fromisoformat("03/04/2026 14:00")
        with self.assertRaises(TypeError):
            datetime.fromisoformat("2026-03-04T12:00:00") < datetime.fromisoformat("2026-03-04T12:00:00Z")
        self.assertEqual([sorted([(2, "b"), (1, "z"), (2, "a")]), sorted({"b": 1, "a": 2})], [[(1, "z"), (2, "a"), (2, "b")], ["a", "b"]], "pairs are sorted by their first part and then by their second, and a dictionary gives its keys")

    def test_what_shipped_takes_the_first_ten_characters_whatever_they_are(self):
        self.assertEqual([day_shipped(stamp) for event_id, stamp in EVENTS],
                         ["2026-03-03", "2026-03-03", "2026-03-04", "2026-03-04", "2026-03-04", "2026-03-04", "2026-03-04", "2026-03-04", "2026-03-05", "2026-03-05", "03/04/2026", "2026-03-05"])
        self.assertEqual([day_shipped("2026-03-04"), day_shipped("short"), day_shipped("")], ["2026-03-04", "short", ""])

    def test_moment_gives_the_time_in_utc_or_the_reason_why_there_is_none(self):
        for event_id, stamp in EVENTS:
            when, reason = moment(stamp)
            if event_id in UTC:
                self.assertEqual([when.strftime("%m-%d %H:%M"), when.utcoffset(), reason], [UTC[event_id], timedelta(0), None], event_id)
            else:
                self.assertEqual([when, reason], [None, dict(ASIDE)[event_id]], event_id)
        self.assertEqual(moment("2026-03-04T00:00:00+01:00")[0], moment("2026-03-03T23:00:00Z")[0], "two texts, one moment")
        self.assertEqual([moment("2026-03-04"), moment(""), moment("yesterday"), moment("2026-03-04T23:59:60Z")],
                         [(None, "no offset"), (None, "not a timestamp"), (None, "not a timestamp"), (None, "not a timestamp")])
        self.assertEqual(moment("2026-03-04T12:00:00.250+05:30")[0], datetime(2026, 3, 4, 6, 30, 0, 250000, tzinfo=timezone.utc), "half hours and parts of a second are kept")

    def test_the_day_is_the_one_that_counting_seconds_gives(self):
        more = ["2026-01-01T00:00:00Z", "2026-01-01T00:30:00+01:00", "2026-12-31T23:30:00-01:00", "2026-02-28T23:59:59-00:01", "2026-03-01T00:00:00+14:00", "2026-07-15T12:00:00-12:00",
                "2026-03-04T05:29:59+05:30", "2026-03-04T05:30:00+05:30"]
        compared = 0
        for stamp in list(STAMPS.values()) + more:
            when, reason = moment(stamp)
            other = day_by_seconds(stamp)
            if when is None:
                self.assertIsNone(other, stamp)
            elif other is not None:
                self.assertEqual(when.date().isoformat(), other, stamp)
                compared += 1
        self.assertEqual(compared, 16, "ten events of the lesson and six more; two of the more fall outside the year, where the count by hand does not reach")

    def test_partition_gives_the_events_of_each_day_in_the_order_of_time(self):
        self.assertEqual(partition(EVENTS), (DAYS, ASIDE))
        self.assertEqual(list(partition(list(reversed(EVENTS)))[0].items()), list(DAYS.items()), "whatever order the events come in")
        same = [("b", "2026-03-04T10:00:00Z"), ("a", "2026-03-04T11:00:00+01:00"), ("c", "2026-03-04T09:59:59Z")]
        self.assertEqual(partition(same), ({"2026-03-04": ["c", "a", "b"]}, []), "two events at one moment stand in the order of their ids")
        self.assertEqual(partition([]), ({}, []))
        days, aside = partition(EVENTS)
        self.assertEqual(sorted([event_id for ids in days.values() for event_id in ids] + [event_id for event_id, reason in aside]), sorted(STAMPS), "every event is in one day or set aside")

    def test_six_events_are_in_another_day_than_as_shipped(self):
        days, aside = partition(EVENTS)
        day_of = {event_id: day for day, ids in days.items() for event_id in ids}
        moved = [event_id for event_id, stamp in EVENTS if event_id in day_of and day_of[event_id] != day_shipped(stamp)]
        self.assertEqual(moved, ["e02", "e03", "e04", "e07", "e09", "e12"], "six of the ten events with a moment, and four that stay")
        self.assertEqual(len({day_shipped(stamp) for stamp in STAMPS.values()}), 4, "as shipped there are four files, and one of them is named 03/04/2026")
        texts = [STAMPS[event_id] for event_id in days["2026-03-04"]]
        self.assertNotEqual(texts, sorted(texts), "the order of the texts is not the order of time")

    def test_the_rule_has_its_limits(self):
        self.assertEqual(moment("2026-03-04T12:00:00"), (None, "no offset"), "a time without an offset is set aside, however complete it looks")
        self.assertEqual(moment("2026-03-04T12:00:00+01:00")[0], moment("2026-03-04T12:00:00+0100")[0], "the offset may be written without its colon")
        self.assertEqual(partition([("x", "2026-03-04T01:00:00+01:00")])[0], {"2026-03-04": ["x"]}, "the day is the day in UTC, and not the day of anybody's own clock")
        self.assertEqual(partition([("x", "2026-03-04T00:30:00+01:00")])[0], {"2026-03-03": ["x"]})

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(EVENTS)
        days, aside = partition(EVENTS)
        days["2026-03-03"].append("changed")
        self.assertEqual(partition(EVENTS), (DAYS, ASIDE), "every call builds new lists")
        self.assertEqual(EVENTS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its day_at replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def day_at(when, hours):")
        end = source.index("def partition_at(events, hours):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, hours):
        return f"def day_at(when, hours):\n    return when.astimezone(timezone(timedelta(hours={hours}))).date().isoformat()"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 23:05 in UTC on the third is 08:05 on the fourth, nine hours ahead; got 2026-03-03\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.partition_at(EVENTS, 9), DAYS, "as shipped, the days are those of the worked example, whatever the hours")

    def test_starter_check_catches_a_version_that_only_looks_ahead(self):
        self.assertEqual(self.first_line_of(self.version("abs(hours)")), "NOT OK: 02:00 in UTC on the fourth is 21:00 on the third, five hours behind; got 2026-03-04")

    def test_starter_check_catches_a_version_that_takes_no_hours_for_nine(self):
        self.assertEqual(self.first_line_of(self.version("hours or 9")), "NOT OK: with no hours ahead, the day is the one in UTC; got 2026-03-04")

    def test_starter_check_catches_a_version_that_drops_the_half_hour(self):
        self.assertEqual(self.first_line_of(self.version("int(hours)")), "NOT OK: 18:45 in UTC on the third is 00:15 on the fourth, five and a half hours ahead; got 2026-03-03")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def day_at(when, hours):
    there = when + timedelta(hours=hours)
    return there.date().isoformat()'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_day_on_a_clock_that_is_some_hours_ahead(self):
        day_at = practice_answer.day_at
        self.assertEqual([practice_answer.EVENTS, practice_answer.OFFICE], [EVENTS, 9], "the practice has the events of the worked example")
        late = datetime(2026, 3, 3, 23, 5, tzinfo=timezone.utc)
        self.assertEqual([day_at(late, 9), day_at(datetime(2026, 3, 4, 2, 0, tzinfo=timezone.utc), -5), day_at(late, 0), day_at(datetime(2026, 3, 3, 18, 45, tzinfo=timezone.utc), 5.5), day_at(late, 0.9), day_at(late, 1)],
                         ["2026-03-04", "2026-03-03", "2026-03-03", "2026-03-04", "2026-03-03", "2026-03-04"])
        self.assertEqual(practice_answer.partition_at(EVENTS, 9), {"2026-03-04": ["e01", "e04", "e03", "e05", "e02", "e06"], "2026-03-05": ["e09", "e12", "e07", "e10"]})
        self.assertEqual(practice_answer.partition_at(EVENTS, 0), DAYS, "with no hours ahead it is the worked example")
        for hours in (9, -5, 0, 5.5, -8, 1):
            for event_id, stamp in EVENTS:
                when, reason = practice_answer.moment(stamp)
                if when is not None:
                    self.assertEqual(day_at(when, hours), day_by_seconds(stamp, hours), (event_id, hours))
        self.assertEqual(practice_answer.moment(STAMPS["e02"]), moment(STAMPS["e02"]))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def day_at(when, hours):"))
        self.assertEqual(segment(answer, "def partition_at(events, hours):"), segment(source, "def partition_at(events, hours):"))
        self.assertEqual(segment(source, "EVENTS = [", "def day_at("), segment(text, "EVENTS = [", "def day_shipped(") + segment(text, "def moment(", "def partition("), "the practice has the events and the moment of the worked example")
        self.assertIn("    return when.date().isoformat()\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: every event
    with its timestamp, its day as shipped, and its moment in UTC (as
    minutes from noon on the third of March, as text, and its day) or the
    reason why it is set aside; the files of each way; and the practice
    variation."""
    base = datetime(2026, 3, 3, 12, 0, tzinfo=timezone.utc)
    days, aside = partition(EVENTS)
    shipped = {}
    events = []
    moved = 0
    for event_id, stamp in EVENTS:
        shipped.setdefault(day_shipped(stamp), []).append(event_id)
        when, reason = moment(stamp)
        row = {"id": event_id, "stamp": stamp, "shipped": day_shipped(stamp), "minute": None, "utc": None, "day": None, "reason": reason}
        if when is not None:
            row["minute"] = int((when - base).total_seconds() // 60)
            row["utc"] = when.strftime("%m-%d %H:%M")
            row["day"] = when.date().isoformat()
            moved += row["day"] != row["shipped"]
        events.append(row)
    return {
        "events": events,
        "shipped": {day: shipped[day] for day in sorted(shipped)},
        "days": days,
        "aside": [list(pair) for pair in aside],
        "moved": moved,
        "practice": {"hours": practice_answer.OFFICE, "days": practice_answer.partition_at(EVENTS, practice_answer.OFFICE)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_events_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "events.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"events": [list(event) for event in EVENTS], "practice": {"hours": practice_answer.OFFICE}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
