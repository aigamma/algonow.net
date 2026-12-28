"""The functions of the worked example on a seeded week of events, and the
files that the lesson page and its animation read.

lesson_support.py says how the week is made: 20,000 events of three sources
that write seconds, milliseconds and microseconds, a source that changes its
unit on the fifth day, and a few clocks that are wrong. A way of reading the
stamps is measured by how many events it files under the day they happened,
how many it sets aside, and how many it files under another day."""
import collections
import json
import unittest

import trace_support
from lesson_support import DAY, FIXTURES, PER, RUN, by_digits, measured, week, window
from stamp_units import practice_answer, starter
from stamp_units.solution import BATCH, END, EVENTS, START, UNITS, as_seconds, counted, filed, in_window


class TheWeek(unittest.TestCase):
    def test_the_week_has_20000_events_of_three_sources_that_write_three_units(self):
        events = week()
        first = RUN["first"]
        self.assertEqual([len(events), sorted(collections.Counter(event["source"] for event in events).items()), sorted(collections.Counter(event["unit"] for event in events).items()), sorted(collections.Counter(event["fault"] for event in events).items()),
                          all(first <= event["when"] < first + 7 * DAY for event in events), sum(event["source"] == "api" and event["unit"] == "milliseconds" for event in events),
                          {event["unit"] for event in events if event["source"] == "api" and event["when"] < first + 4 * DAY}, window(), (window()[1] - first) // DAY, first == BATCH],
                         [20000, [("api", 9920), ("export", 4037), ("web", 6043)], [("microseconds", 4037), ("milliseconds", 10267), ("seconds", 5696)],
                          [("a month behind", 42), ("far ahead", 20), ("never set", 71), ("none", 19832), ("twenty years behind", 35)], True, 4224, {"seconds"}, (1704067200, 1767916800), 8, True],
                         "9,920 events of the api, 6,043 of the web client and 4,037 of the export; the api writes seconds on the first four days and milliseconds in 4,224 events after them; 168 events have a clock that is wrong; the window ends a day after the week")

    def test_the_week_is_the_same_every_time_and_another_seed_gives_another(self):
        week.cache_clear()
        first = week()
        week.cache_clear()
        self.assertEqual(first, week())
        self.assertNotEqual(first[:20], week(17202)[:20])

    def test_a_stamp_is_the_moment_of_its_event_in_the_unit_of_its_source(self):
        for event in week():
            if event["fault"] == "none":
                self.assertLess(abs(event["stamp"] / PER[event["unit"]] - event["when"]), 0.001, event)
        zero = [event["stamp"] for event in week() if event["fault"] == "never set"]
        self.assertEqual([set(zero), len(zero)], [{0}, 71], "a clock that was never set writes zero in every unit")


class Measured(unittest.TestCase):
    def test_as_shipped_only_the_stamps_in_seconds_are_filed_under_the_day_they_happened(self):
        healthy = [event for event in week() if event["fault"] == "none"]
        self.assertEqual([measured()["as seconds"], sum(event["unit"] == "seconds" for event in healthy), len(healthy), measured(17202)["as seconds"], measured(change=False)["as seconds"]],
                         [[5649, 0, 14351, 0], 5649, 19832, [5581, 0, 14419, 0], [9836, 0, 10164, 0]],
                         "read as seconds, 5,649 of 20,000 events are filed under their day, the ones with a right clock and a stamp in seconds; the other 14,351 are filed under another day, none of them a day of the week, and none is set aside")

    def test_with_the_rule_every_stamp_of_a_right_clock_is_filed_under_its_day_and_three_kinds_of_wrong_clock_are_set_aside(self):
        start, end = window()
        aside, filed_wrong = collections.Counter(), collections.Counter()
        for event in week():
            try:
                seconds, unit = in_window(event["stamp"], start, end)
            except ValueError:
                aside[event["fault"]] += 1
                continue
            if int(seconds // DAY) != int(event["when"] // DAY):
                filed_wrong[event["fault"]] += 1
        self.assertEqual([measured()["the rule"], sorted(aside.items()), sorted(filed_wrong.items()), measured(17202)["the rule"], measured(change=False)["the rule"]],
                         [[19832, 126, 42, 0], [("far ahead", 20), ("never set", 71), ("twenty years behind", 35)], [("a month behind", 42)], [19811, 147, 42, 0], [19832, 126, 42, 0]],
                         "the rule files all 19,832 events with a right clock under their day and sets 126 aside: the 71 that were never set, the 35 from twenty years back and the 20 from far ahead; the 42 from a clock a month behind lie inside the window and are "
                         "filed under a wrong day")

    def test_a_line_between_seconds_and_milliseconds_misses_the_microseconds(self):
        healthy = [event for event in week() if event["fault"] == "none"]
        self.assertEqual([measured()["by size"], sum(event["unit"] != "microseconds" for event in healthy), sum(event["unit"] == "microseconds" for event in week())], [[15831, 0, 4169, 0], 15831, 4037],
                         "taking a stamp above a hundred thousand million for milliseconds files 15,831 events under their day; every stamp in microseconds, 4,037 of them, goes wrong")

    def test_a_table_of_units_by_source_is_right_until_a_source_changes_its_unit(self):
        table = {name: unit for name, share, unit in RUN["sources"]}
        healthy = [event for event in week() if event["fault"] == "none"]
        self.assertEqual([measured()["by source"], sum(event["unit"] == table[event["source"]] for event in healthy), sum(event["unit"] != table[event["source"]] for event in healthy), measured(change=False)["by source"]],
                         [[15645, 0, 4355, 0], 15645, 4187, [19832, 0, 168, 0]],
                         "a table that gives each source its unit files 15,645 events under their day: the 4,187 events that the api wrote in milliseconds after its upgrade go wrong; in a week without that change the table is right for all 19,832")

    def test_counting_the_digits_finds_the_units_of_the_rule_and_sets_nothing_aside(self):
        start, end = window()
        same = 0
        for event in week():
            try:
                same += in_window(event["stamp"], start, end) == by_digits(event["stamp"])
            except ValueError:
                pass
        self.assertEqual([measured()["by digits"], same, measured()["the rule"][0] + measured()["the rule"][2]], [[19832, 0, 168, 0], 19874, 19874],
                         "ten, thirteen and sixteen digits give the unit of the rule for every stamp that the rule reads, 19,874 of them; but a count of digits refuses nothing, so all 168 stamps of a wrong clock are filed under a wrong day")

    def test_practice_on_two_seeded_days_the_api_is_the_one_source_with_two_units(self):
        first = RUN["first"]
        days = sorted((event for event in week() if event["when"] < first + 2 * DAY and event["fault"] == "none"), key=lambda event: event["when"])
        plain = [(event["id"], event["source"], event["stamp"]) for event in days]
        changed = [(event["id"], event["source"], int(event["when"] * 1000) if event["source"] == "api" and event["when"] >= first + DAY else event["stamp"]) for event in days]
        self.assertEqual([len(days), practice_answer.units_of(plain) == {"api": ["seconds"], "web": ["milliseconds"], "export": ["microseconds"]}, practice_answer.units_of(changed) == {"api": ["seconds", "milliseconds"], "web": ["milliseconds"], "export": ["microseconds"]},
                          sorted(starter.units_of(changed).items()), sum(source == "api" and stamp > 1e11 for number, source, stamp in changed)],
                         [5660, True, True, [("api", "milliseconds"), ("export", "microseconds"), ("web", "milliseconds")], 1369],
                         "on the first two days of the seeded week, in the order of time, which the window of the practice file covers, every source has one unit; with the stamps of the api on the second day written in milliseconds, 1,369 of them, the answer gives the api both units, and "
                         "as shipped it has the unit of its last stamp")


class PageAndPicture(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        first, last = BATCH // DAY, END // DAY - 1
        old, none = filed(EVENTS, as_seconds)
        new, aside = filed(EVENTS, in_window)
        units = [in_window(stamp)[1] for number, source, stamp in EVENTS if number not in aside]
        self.assertEqual([counted(old, first, last), counted(new, first, last), aside, [first, last], sorted(day for day in old if not first <= day <= last), [units.count(unit) for unit, per_second in UNITS], [per_second for unit, per_second in UNITS],
                          practice_answer.units_of(practice_answer.EVENTS)["api"], starter.units_of(starter.EVENTS)["api"], START, END, round((END - START) / DAY / 365.25, 1), 1767225660000 // 1000 == 1767225660, len(str(1767225660000))],
                         [(3, 6, 1), (9, 0, 0), [6], [20454, 20455], [0, 20454000, 20454083, 20455083, 20455125, 20454001388, 20455000000], [3, 4, 2], [1, 1000, 1000000], ["seconds", "milliseconds"], "milliseconds", 1704067200, 1767398400, 2.0, True, 13],
                         "3 of 10 events as shipped and 9 with the rule; days 20454 and 20455; the six days far ahead and day 0; three stamps in seconds, four in milliseconds and two in microseconds; a window of two years")

    def test_events_fixture_is_the_lesson_input(self):
        held = json.loads((FIXTURES / "events.json").read_text(encoding="utf-8"))
        self.assertEqual(held, {"day": DAY, "start": START, "batch": BATCH, "end": END, "units": [list(unit) for unit in UNITS], "events": [list(event) for event in EVENTS], "practice": [list(event) for event in starter.EVENTS]})
        self.assertEqual([[type(event[2]).__name__ for event in held["events"]], held["events"][0], held["events"][5]], [["float", "int", "int", "float", "int", "int", "int", "int", "int", "int"], [1, "api", 1767225600.5], [6, "web", 0]],
                         "a stamp without a part of a second is written without a point in the fixture too")

    def test_expected_trace_is_what_the_solution_does(self):
        held = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_trace())))
        self.assertEqual([held["window"], held["batch"], [[row["id"], row["text"], row["shipped"], row["told"]] for row in held["events"]][:3], held["events"][5]["rule"], held["events"][1]["rule"], held["shipped"]["counted"], held["rule"]["counted"], held["rule"]["aside"],
                          held["rule"]["units"], held["practice"]["shipped"], held["practice"]["answer"], held["practice"]["mixed"]],
                         [[1704067200, 1767398400], [[20454, "2026-01-01"], [20455, "2026-01-02"]], [[1, "1767225600.5", 20454, "seconds       2026-01-01 00:00:00"], [2, "1767225660000", 20454000, "milliseconds  2026-01-01 00:01:00"],
                                                                                                    [3, "1767225720000000", 20454001388, "microseconds  2026-01-01 00:02:00"]], None,
                          {"seconds": 1767225660.0, "unit": "milliseconds", "moment": "2026-01-01 00:01:00", "day": 20454}, [3, 6, 1], [9, 0, 0], [6], [["seconds", 3], ["milliseconds", 4], ["microseconds", 2]],
                          [["api", "milliseconds"], ["web", "milliseconds"], ["export", "microseconds"]], [["api", ["seconds", "milliseconds"]], ["web", ["milliseconds"]], ["export", ["microseconds"]]], ["api"]])

    def test_stamps_fixture_is_what_the_lesson_files_give_for_other_stamps(self):
        held = json.loads((FIXTURES / "stamps.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_checking())))
        self.assertEqual([len(held["stamps"]), len(held["windows"]), len(held["lists"]), len(held["moments"]), sum("error" in row[3] for row in held["stamps"]), sorted({row[3].get("unit", "none") for row in held["stamps"]}),
                          sum("error" not in found for row in held["stamps"] for found in row[5])],
                         [30, 5, 5, 12, 16, ["microseconds", "milliseconds", "none", "seconds"], 11])
        self.assertEqual(held["moments"][-3:], [[59.9999996, "1970-01-01 00:01:00"], [1767225599.9999998, "2026-01-01 00:00:00"], [59.9999994, "1970-01-01 00:00:59"]],
                         "a time is rounded to a whole number of millionths of a second before the part of a second is cut off, so the last half of a millionth before a full second is told as that second")


if __name__ == "__main__":
    unittest.main()
