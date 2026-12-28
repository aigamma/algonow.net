"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten events of the lesson, by hand, and on stamps made for one
purpose each: both ends of the window in every unit, stamps that no unit
puts inside it, and windows in which more than one unit fits. The unit that
the rule finds is held against a second way to find it, by the number of
digits. The same functions on a seeded week of events are measured in
test_measurements.py."""
import math
import random
import unittest

from lesson_support import PACKAGE, by_digits, expected, run_alone, run_source_alone
from trace_support import STAMPS, WINDOWS
from stamp_units import practice_answer, starter
from stamp_units.solution import BATCH, DAY, END, EVENTS, START, UNITS, as_seconds, counted, filed, in_window, moment, told

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def units_of(events):"):STUB.index('if __name__ == "__main__":')]
FIRST = "NOT OK: a source with a stamp in seconds and then one in milliseconds has {}; both units belong in its list, in that order\n"
SECOND = "NOT OK: a source with stamps in seconds, milliseconds and seconds has {}; a unit that came before is not put into the list again\n"
THIRD = "NOT OK: a source whose only stamp is refused, beside one in milliseconds, gives {}; a source without a unit has no entry\n"
REFUSAL = "no single unit puts {} between 1704067200 and 1767398400"
LOOP = "    seen = {{}}\n    for number, source, stamp in events:\n        try:\n            seconds, unit = in_window(stamp)\n        except ValueError:\n            continue\n{}\n    return seen"


def edited(body):
    """The starter with another body of units_of."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def units_of(events):\n{body}\n\n\n")


def refusal(stamp, *window, **named):
    """What the rule says when it refuses a stamp."""
    try:
        in_window(stamp, *window, **named)
    except ValueError as error:
        return str(error)
    return "not refused"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_events_of_three_sources_that_write_three_units(self):
        self.assertEqual([[number for number, source, stamp in EVENTS], [source for number, source, stamp in EVENTS], [type(stamp).__name__ for number, source, stamp in EVENTS], [len(str(int(stamp))) for number, source, stamp in EVENTS], DAY, START, BATCH, END, UNITS,
                          (BATCH - START) // DAY, (END - BATCH) // DAY, [START % DAY, BATCH % DAY, END % DAY], END / START < 1000],
                         [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], ["api", "web", "export", "api", "web", "web", "export", "api", "web", "api"], ["float", "int", "int", "float", "int", "int", "int", "int", "int", "int"], [10, 13, 16, 10, 13, 1, 16, 10, 13, 13], 86400, 1704067200,
                          1767225600, 1767398400, (("seconds", 1), ("milliseconds", 1000), ("microseconds", 1000000)), 731, 2, [0, 0, 0], True],
                         "the api writes ten digits before the point, the web client thirteen and the export sixteen; one stamp of the web client is zero, and the last stamp of the api has thirteen digits; the window begins 731 days before the batch of 2 days, "
                         "and its end is less than a thousand times its start, so no number fits it in two units")

    def test_the_python_constructs_do_what_the_page_says(self):
        days = {}
        days.setdefault(3, []).append("a")
        days.setdefault(3, []).append("b")
        nan = float("nan")
        self.assertEqual([1767225660000 / 1000, type(1767225600 / 1).__name__, 1767225660000 // 86400, 1767225600.5 // 86400, -5 // 86400, int(20454.0), 1 <= 1 < 2, 1 <= 2 < 2, f"{1767225600.5:<14}|", f"{1767315600}", f"{'seconds':<14}|", days, min({5: 1, 3: 2}),
                          1 <= nan < 2, "2026-01-01 00:00:00"[:10], ", ".join(["a", "b"]), ", ".join([]), "b" not in ["a"]],
                         [1767225660.0, "float", 20454000, 20454.0, -1, 20454, True, False, "1767225600.5  |", "1767315600", "seconds       |", {3: ["a", "b"]}, 3, False, "2026-01-01", "a, b", "", True],
                         "one slash divides and gives a number with a point; two slashes divide and round down, also below zero; a comparison with two signs asks both things; setdefault gives the list under a name and puts an empty one there first; a number "
                         "that is no number is in no window")

    def test_as_seconds_gives_every_stamp_back_as_seconds(self):
        self.assertEqual([as_seconds(1767225600.5), as_seconds(1767225660000), as_seconds(0), [int(as_seconds(stamp)[0] // DAY) for number, source, stamp in EVENTS]],
                         [(1767225600.5, "seconds"), (1767225660000, "seconds"), (0, "seconds"), [20454, 20454000, 20454001388, 20454, 20454083, 0, 20455000000, 20455, 20455083, 20455125]],
                         "read as seconds, a stamp in milliseconds lies a thousand times as many days after 1970, and one in microseconds a million times")

    def test_in_window_reads_a_stamp_in_the_one_unit_that_puts_it_inside_the_window(self):
        self.assertEqual([in_window(1767225600), in_window(1767225600.5), in_window(1767225660000), in_window(1767225720000000), in_window(START), in_window(START * 1000), in_window(START * 1000000), in_window(END - 0.001)[1], in_window(END * 1000 - 1)[1],
                          in_window(END * 1000000 - 1)[1], in_window(1767225600123.5), type(in_window(1767225600)[0]).__name__, [in_window(stamp)[1] for number, source, stamp in EVENTS if stamp],
                          [in_window(stamp)[0] for number, source, stamp in EVENTS if stamp]],
                         [(1767225600, "seconds"), (1767225600.5, "seconds"), (1767225660, "milliseconds"), (1767225720, "microseconds"), (START, "seconds"), (START, "milliseconds"), (START, "microseconds"), "seconds", "milliseconds", "microseconds",
                          (1767225600.1235, "milliseconds"), "float", ["seconds", "milliseconds", "microseconds", "seconds", "milliseconds", "microseconds", "seconds", "milliseconds", "milliseconds"],
                          [1767225600.5, 1767225660, 1767225720, 1767229200.25, 1767232800.123, 1767312000, 1767315600, 1767319200.456, 1767322800]],
                         "the start of the window is inside it in every unit, and so is the last thousandth, the last millisecond and the last microsecond before its end; the last stamp of the api is read as milliseconds, as its number says")
        rng = random.Random(172)
        for _ in range(600):
            when = rng.uniform(START, END - 1)
            for unit, per_second in UNITS:
                stamp = round(when, 3) if unit == "seconds" else int(when * per_second)
                seconds, found = in_window(stamp)
                self.assertEqual([found, seconds, (seconds, found)], [unit, stamp / per_second, by_digits(stamp)], stamp)
                self.assertTrue(START <= seconds < END and abs(seconds - when) < 0.001)

    def test_in_window_refuses_a_stamp_that_no_unit_puts_inside_the_window(self):
        self.assertEqual([refusal(0), refusal(END), refusal(START - 0.001), refusal(END * 1000), refusal(START * 1000 - 1), refusal(END * 1000000), refusal(START * 1000000 - 1), refusal(-5), refusal(1000000000), refusal(2500000000), refusal(1767225600000000000),
                          refusal(float("nan")), refusal(math.inf), refusal(True)],
                         [REFUSAL.format(text) for text in ("0", "1767398400", "1704067199.999", "1767398400000", "1704067199999", "1767398400000000", "1704067199999999", "-5", "1000000000", "2500000000", "1767225600000000000", "nan", "inf", "True")],
                         "zero, the end of the window and the moment before its start in every unit, a stamp below zero, one of 2001, one of 2049, one in a fourth unit, and what is no number at all: each is refused with the stamp and the window in the message")
        for stamp in ("1767225600", None, [1767225600]):
            with self.assertRaises(TypeError):
                in_window(stamp)

    def test_in_window_takes_another_window_and_refuses_a_stamp_that_fits_it_in_two_units(self):
        self.assertEqual([in_window(1767225660000, 1767225600, 1767312000), in_window(1767225660000, 1767225660, 1767225661), refusal(1767225660000, 1767225660, 1767225660), refusal(1767225660000, 1, 10000000000000), in_window(1, 1, 10000000000000),
                          in_window(86399, 0, 1), refusal(1767225600, 1767225600.5, 1767312000), in_window(1767225660000, end=1767225661)[1], refusal(1704067200, start=0), in_window(1704067200, start=1704068)[1], refusal(1704067200, start=1704067201)],
                         [(1767225660, "milliseconds"), (1767225660, "milliseconds"), "no single unit puts 1767225660000 between 1767225660 and 1767225660", "no single unit puts 1767225660000 between 1 and 10000000000000", (1, "seconds"), (0.086399, "microseconds"),
                          "no single unit puts 1767225600 between 1767225600.5 and 1767312000", "milliseconds", "no single unit puts 1704067200 between 0 and 1767398400", "seconds", "no single unit puts 1704067200 between 1704067201 and 1767398400"],
                         "a window of one second holds the stamp of that second, and an empty window holds none; in a window from 1 to ten million million a stamp of 2026 in milliseconds fits as seconds too, and is refused, since the rule cannot tell which it is; "
                         "so is a stamp of 2024 in a window that starts at zero, where a thousandth of it fits as well, and it is read as seconds again once the window starts above that thousandth")
        for start, end in WINDOWS:
            for stamp in STAMPS:
                fits = [unit for unit, per_second in UNITS if start <= stamp / per_second < end]
                self.assertEqual(refusal(stamp, start, end) == "not refused", len(fits) == 1, (stamp, start, end))

    def test_filed_puts_each_event_under_its_day_and_sets_aside_what_is_refused(self):
        old, none = filed(EVENTS, as_seconds)
        new, aside = filed(EVENTS, in_window)
        self.assertEqual([old, none, new, aside, list(new), [type(day).__name__ for day in new], filed([], in_window), filed([(7, "web", 0), (8, "web", END)], in_window), filed([(3, "api", 1767312000), (1, "web", 1767311999999), (2, "api", 1767312000.5)], in_window)],
                         [{20454: [1, 4], 20454000: [2], 20454001388: [3], 20454083: [5], 0: [6], 20455000000: [7], 20455: [8], 20455083: [9], 20455125: [10]}, [], {20454: [1, 2, 3, 4, 5], 20455: [7, 8, 9, 10]}, [6], [20454, 20455], ["int", "int"], ({}, []), ({}, [7, 8]),
                          ({20455: [3, 2], 20454: [1]}, [])],
                         "as shipped every event has a day and none is set aside; with the rule the days are 20454 and 20455, whole numbers, with five events and four in the order they came, and the event with the zero is set aside")
        with self.assertRaises(TypeError):
            filed([(1, "api", None)], in_window)
        with self.assertRaises(ValueError):
            filed([(1, "api")], in_window)

    def test_moment_and_told_put_a_time_into_words(self):
        self.assertEqual([moment(0), moment(59.999), moment(86400), moment(1767225600.5), moment(1767398399.999), moment(951782400), moment(1709251199.25), moment(20454 * DAY)[:10], [told(stamp) for number, source, stamp in EVENTS], told(END), told(START)],
                         ["1970-01-01 00:00:00", "1970-01-01 00:00:59", "1970-01-02 00:00:00", "2026-01-01 00:00:00", "2026-01-02 23:59:59", "2000-02-29 00:00:00", "2024-02-29 23:59:59", "2026-01-01",
                          ["seconds       2026-01-01 00:00:00", "milliseconds  2026-01-01 00:01:00", "microseconds  2026-01-01 00:02:00", "seconds       2026-01-01 01:00:00", "milliseconds  2026-01-01 02:00:00", "set aside", "microseconds  2026-01-02 00:00:00",
                           "seconds       2026-01-02 01:00:00", "milliseconds  2026-01-02 02:00:00", "milliseconds  2026-01-02 03:00:00"], "set aside", "seconds       2024-01-01 00:00:00"],
                         "a moment is a date and a time of day in UTC, without the part of a second; a stamp is told with its unit and its moment, or as set aside")
        with self.assertRaises((OSError, OverflowError, ValueError)):
            moment(1767225660000)
        # The lesson files run alone in a zone five and a half hours ahead of UTC, so a file that wrote the time of the
        # machine would print other moments than the expected output on every machine, one set to UTC included.
        probe = run_source_alone("from datetime import datetime\nprint(datetime.fromtimestamp(0))\n")
        self.assertEqual([probe.returncode, probe.stdout], [0, "1970-01-01 05:30:00\n"], "local time and UTC differ where the lesson files run")

    def test_counted_tells_the_days_of_the_batch_from_later_and_earlier_days(self):
        first, last = BATCH // DAY, END // DAY - 1
        self.assertEqual([first, last, counted(filed(EVENTS, as_seconds)[0], first, last), counted(filed(EVENTS, in_window)[0], first, last), counted({}, 1, 2), counted({5: [1], 6: [2, 3], 7: [4], 4: [9, 10], 8: [7, 8]}, 5, 7), counted({5: [1, 2]}, 5, 5),
                          counted({4: [1], 6: [2, 3]}, 5, 5)],
                         [20454, 20455, (3, 6, 1), (9, 0, 0), (0, 0, 0), (4, 2, 2), (2, 0, 0), (0, 2, 1)],
                         "the first and the last day of the batch count as days of the batch, the day after the last as later and the day before the first as earlier, each with all of its events")

    def test_as_shipped_only_the_three_stamps_in_seconds_are_filed_under_a_day_of_the_batch(self):
        old, none = filed(EVENTS, as_seconds)
        first, last = BATCH // DAY, END // DAY - 1
        self.assertEqual([counted(old, first, last), sorted(number for day in old if first <= day <= last for number in old[day]), min(day for day in old if day > last), max(old), old[0], round(max(old) / 365.25), len(old), 20454000 / 365.25],
                         [(3, 6, 1), [1, 4, 8], 20454000, 20455000000, [6], 56002738, 9, 56000.0],
                         "as shipped events 1, 4 and 8 are filed under days of the batch; six events are filed under days from 20,454,000 on, which is 56,000 years after 1970, the last of them 56 million years after it; and the zero is filed under the first day of 1970")

    def test_with_the_rule_nine_events_are_filed_under_their_day_and_the_zero_is_set_aside(self):
        new, aside = filed(EVENTS, in_window)
        units = [in_window(stamp)[1] for number, source, stamp in EVENTS if number not in aside]
        self.assertEqual([new, aside, [units.count(unit) for unit, per_second in UNITS], [moment(in_window(stamp)[0]) for number, source, stamp in EVENTS if number in (2, 3)], in_window(EVENTS[9][2]), EVENTS[9][1], moment(in_window(EVENTS[4][2])[0])],
                         [{20454: [1, 2, 3, 4, 5], 20455: [7, 8, 9, 10]}, [6], [3, 4, 2], ["2026-01-01 00:01:00", "2026-01-01 00:02:00"], (1767322800, "milliseconds"), "api", "2026-01-01 02:00:00"],
                         "three stamps are read as seconds, four as milliseconds and two as microseconds; the second and the third event happened a minute apart, though their stamps differ a thousand times; and the last stamp of the api is read as milliseconds")

    def test_inputs_are_not_modified(self):
        before = repr(EVENTS)
        filed(EVENTS, as_seconds)
        days, aside = filed(EVENTS, in_window)
        counted(days, 20454, 20455)
        for number, source, stamp in EVENTS:
            told(stamp)
        self.assertEqual([repr(EVENTS), repr(UNITS)], [before, "(('seconds', 1), ('milliseconds', 1000), ('microseconds', 1000000))"], "the events and the units are as they were")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("{'api': 'milliseconds'}"))

    def test_starter_as_shipped_keeps_the_unit_of_the_last_stamp_of_each_source(self):
        self.assertEqual([starter.units_of(starter.EVENTS), starter.units_of(starter.EVENTS[:9]), starter.EVENTS == EVENTS, practice_answer.EVENTS == EVENTS, [starter.START, starter.END, starter.UNITS], starter.units_of([]), starter.units_of([(1, "probe", 0)])],
                         [{"api": "milliseconds", "web": "milliseconds", "export": "microseconds"}, {"api": "seconds", "web": "milliseconds", "export": "microseconds"}, True, True, [START, END, UNITS], {}, {}],
                         "the practice files hold the ten events of the worked example; as shipped the api has the unit of its last stamp, milliseconds, and without that stamp seconds: the change of its unit does not show")
        for module in (starter, practice_answer):
            for stamp in STAMPS:
                for window in [()] + WINDOWS:
                    try:
                        wanted = in_window(stamp, *window)
                    except ValueError as error:
                        with self.assertRaises(ValueError) as caught:
                            module.in_window(stamp, *window)
                        self.assertEqual(str(caught.exception), str(error))
                    else:
                        self.assertEqual(module.in_window(stamp, *window), wanted)

    def test_starter_check_catches_a_version_that_keeps_one_unit_in_a_list_or_sorts_the_units(self):
        result = run_source_alone(edited(LOOP.format("        seen[source] = [unit]")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("{'api': ['milliseconds']}")])
        result = run_source_alone(edited(LOOP.format("        seen[source] = sorted(set(seen.get(source, [])) | {unit})")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("{'api': ['milliseconds', 'seconds']}")])
        result = run_source_alone(edited(LOOP.format("        seen.setdefault(source, set()).add(unit)")))
        self.assertEqual([result.returncode, result.stderr, result.stdout.startswith("NOT OK: a source with a stamp in seconds and then one in milliseconds has {'api': {"), result.stdout.endswith("}; both units belong in its list, in that order\n")], [1, "", True, True],
                         "a set holds each unit once and loses the order in which they came")

    def test_starter_check_catches_a_version_that_puts_a_unit_into_the_list_again(self):
        for line in ("        seen.setdefault(source, []).append(unit)", "        if not seen.get(source) or seen[source][-1] != unit:\n            seen.setdefault(source, []).append(unit)"):
            result = run_source_alone(edited(LOOP.format(line)))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("{'api': ['seconds', 'milliseconds', 'seconds']}")], line)

    def test_starter_check_catches_a_version_that_gives_a_source_without_a_unit_an_empty_list(self):
        body = ("    seen = {}\n    for number, source, stamp in events:\n        units = seen.setdefault(source, [])\n        try:\n            seconds, unit = in_window(stamp)\n        except ValueError:\n            continue\n"
                "        if unit not in units:\n            units.append(unit)\n    return seen")
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("{'probe': [], 'web': ['milliseconds']}")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for line in ("        if source not in seen:\n            seen[source] = []\n        if unit not in seen[source]:\n            seen[source].append(unit)",
                     "        units = seen.get(source, [])\n        if unit not in units:\n            seen[source] = units + [unit]",
                     "        if unit not in seen.get(source, ()):\n            seen[source] = [*seen.get(source, ()), unit]"):
            result = run_source_alone(edited(LOOP.format(line)))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        body = ("    seen = {}\n    for number, source, stamp in events:\n        try:\n            seconds, unit = in_window(stamp)\n        except ValueError:\n            continue\n        seen.setdefault(source, {})[unit] = True\n"
                "    return {source: list(units) for source, units in seen.items()}")
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")])

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines(), ["api: seconds, milliseconds", "web: milliseconds", "export: microseconds", "1 source writes more than one unit: api", "OK"])
        self.assertIn("Expected:   1 source writes more than one unit: api\n", STUB)

    def test_answer_gives_each_source_its_units_once_in_the_order_in_which_they_came(self):
        units = practice_answer.units_of
        micro, milli, plain = 1767225600000000, 1767225600000, 1767225600
        self.assertEqual([units(practice_answer.EVENTS), list(units(practice_answer.EVENTS)), units([]), units([(1, "web", micro), (2, "web", plain), (3, "web", micro), (4, "web", milli), (5, "web", plain)]), units([(1, "probe", 0), (2, "probe", END)]),
                          units([(1, "b", milli), (2, "a", plain), (3, "b", plain), (4, "a", 0)]), list(units([(1, "b", milli), (2, "a", plain)])), units(practice_answer.EVENTS[:9])["api"]],
                         [{"api": ["seconds", "milliseconds"], "web": ["milliseconds"], "export": ["microseconds"]}, ["api", "web", "export"], {}, {"web": ["microseconds", "seconds", "milliseconds"]}, {}, {"b": ["milliseconds", "seconds"], "a": ["seconds"]},
                          ["b", "a"], ["seconds"]],
                         "each source has its units once, in the order in which they first came, and the sources stand in the order of their first stamp that could be read; a source whose stamps are all refused has no entry")
        before = repr(practice_answer.EVENTS)
        units(practice_answer.EVENTS)
        self.assertEqual(repr(practice_answer.EVENTS), before)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def units_of(events):")
        stub_tail = stub_rest[stub_rest.index('if __name__ == "__main__":'):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def units_of(events):", region)
        self.assertIn("setdefault", region)
        self.assertNotIn("setdefault", SHIPPED)


if __name__ == "__main__":
    unittest.main()
