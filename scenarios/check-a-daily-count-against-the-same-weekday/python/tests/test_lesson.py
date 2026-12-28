"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the six weeks of the lesson, by hand, and on small lists of counts
made for one purpose each. The same functions on seeded years of counts are
measured in test_measurements.py."""
import datetime
import random
import statistics
import unittest

from lesson_support import PACKAGE, expected, run_alone, run_source_alone
from same_weekday import practice_answer, starter
from same_weekday.solution import COUNTS, LOW, NAMES, START, WEEKS, alerts, named, off, same_weekday, yesterday

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def off(count, expected):"):STUB.index("def alerts(counts, expect):")]
FIRST = "NOT OK: a day has 2062 tickets where 1015 are expected, about twice as many, and off says that nothing is wrong; a count over 140 in 100 of what is expected is off\n"
SECOND = "NOT OK: for a day with nothing to expect off raised an error; and binds before or, so the test for None has to stand in front of both of the others\n"
THIRD = "NOT OK: a day with nothing to expect is off; a day without five earlier days of its weekday is not judged\n"
FOURTH = "NOT OK: a day with 1400 tickets where 1000 are expected is off; that is 140 in 100 and not over it\n"
FIFTH = "NOT OK: a day with 1410 tickets where 1000 are expected is not off; that is over 140 in 100 of it, and HIGH holds that limit\n"
SIXTH = "NOT OK: a count that is too low has to stay off: 699 where 1000 are expected is off, and 700 is not\n"
SATURDAYS = [5, 12, 19, 26, 33, 40]


def edited(body):
    """The starter with another body of off."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def off(count, expected):\n{body}\n\n\n")


def slowly(counts, day, weeks):
    """The second calculation of what to expect: walk back a week at a time, and take the middle of what is found."""
    if day < 7 * weeks:
        return None
    found = []
    back = day - 7
    while len(found) < weeks:
        found.append(counts[back])
        back -= 7
    found.sort()
    middle = len(found) // 2
    return found[middle] if len(found) % 2 else (found[middle - 1] + found[middle]) / 2


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_weeks_of_counts_with_a_quiet_weekend_and_one_monday_that_lost_half(self):
        weeks = [COUNTS[first:first + 7] for first in range(0, 42, 7)]
        self.assertEqual([len(COUNTS), START, datetime.date.fromisoformat(START).weekday(), NAMES, LOW, WEEKS, [min(week[:5]) for week in weeks[:5]], [max(week[5:]) for week in weeks], COUNTS[35], sorted(COUNTS[0:35:7]),
                          all(700 < week[6] * 1000 // week[5] for week in weeks), all(week[5] * 100 < week[4] * 70 for week in weeks)],
                         [42, "2026-01-05", 0, ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"), 70, 5, [923, 950, 934, 964, 959], [386, 371, 382, 390, 372, 380], 582, [1119, 1128, 1136, 1142, 1147], True, True],
                         "42 counts from a Monday on: more than 900 tickets on every weekday of the first five weeks, under 400 on every Saturday and Sunday, and 582 on the last Monday, where the five Mondays before it have 1119 to 1147")

    def test_the_python_constructs_do_what_the_page_says(self):
        numbers = list(range(50))
        date = datetime.date.fromisoformat("2026-01-05")
        names = []
        for day in (5, 12, 5):
            if NAMES[day % 7] not in names:
                names.append(NAMES[day % 7])
        places = []
        for place, value in enumerate(["a", "b"]):
            places.append((place, value))
        nothing, seven = None, 7
        with self.assertRaises(statistics.StatisticsError):
            statistics.median([])
        with self.assertRaises(TypeError):
            1 < nothing
        with self.assertRaises(ValueError):
            datetime.date.fromisoformat("2026-02-30")
        self.assertEqual([numbers[5:40:7], numbers[40 - 21:40:7], numbers[3 - 35:3:7], numbers[-32:3:7], numbers[60:70:7], statistics.median([5, 1, 3]), statistics.median([4, 1, 3, 2]), type(statistics.median([5, 1, 3])), type(statistics.median([4, 1, 3, 2])),
                          issubclass(statistics.StatisticsError, ValueError), date.weekday(), (date + datetime.timedelta(days=35)).isoformat(), (date + datetime.timedelta(days=5)).weekday(), datetime.date(2002, 12, 4).weekday(), nothing is not None and 1 < nothing,
                          seven is not None and 5 < seven, names, places, 582 * 100 < 1136 * 70, 700 * 100 < 1000 * 70, f"{'2026-02-09 Mon':<16}|", f"{582:>6}|", f"{'-':>12}|", f"{582 / 1136:.0%}", " ".join(["Sat"]), 41 % 7, 35 % 7],
                         [[5, 12, 19, 26, 33], [19, 26, 33], [], [], [], 3, 2.5, int, float, True, 0, "2026-02-09", 5, 2, False, True, ["Sat"], [(0, "a"), (1, "b")], True, False, "2026-02-09 Mon  |", "   582|", "           -|", "51%", "Sat", 6, 0],
                         "a slice with a step of 7 takes every seventh item, which is the same weekday; a start below zero counts from the end of the list, so a day with too little history has to be turned away before the slice; the median of five whole "
                         "numbers is one of them; weekday gives 0 for a Monday; and the test for None stands first, so that nothing is held against None")

    def test_yesterday_is_the_count_of_the_day_before(self):
        self.assertEqual([[yesterday(COUNTS, day) for day in (0, 1, 35, 40, 41)], yesterday([5, 6, 7], 3), yesterday([], 0), yesterday([5, 6, 7], -2)], [[None, 1128, 305, 928, 380], 7, None, None],
                         "the first day has no day before it; the last Monday is held against a Sunday of 305 tickets, and the last Saturday against a Friday of 928")
        with self.assertRaises(IndexError):
            yesterday([5, 6, 7], 4)

    def test_same_weekday_is_the_median_of_the_last_five_days_of_that_weekday(self):
        self.assertEqual([[same_weekday(COUNTS, day) for day in range(35, 42)], [same_weekday(COUNTS, day) for day in (0, 6, 7, 34)], same_weekday(list(range(50)), 40, 3), same_weekday(list(range(50)), 35), same_weekday(list(range(50)), 49, 7),
                          same_weekday(list(range(50)), 14, 2), same_weekday(list(range(50)), 13, 2), same_weekday([5, 1, 9] * 14, 41, 4), same_weekday([10, 20, 30, 40, 50, 60, 70, 80], 7, 1), same_weekday([], 0), same_weekday(list(range(50)), 60, 2),
                          same_weekday(COUNTS, 41, 6), same_weekday(COUNTS, 35, 1), type(same_weekday(COUNTS, 35))],
                         [[1136, 1087, 1036, 1015, 950, 382, 306], [None] * 4, 26, 14, 21, 3.5, None, 3.0, 10, None, 46, None, 1119, int],
                         "the five Mondays before the last one have 1128, 1136, 1142, 1147 and 1119 tickets, and the middle one is 1136; a day in the first five weeks has too few days of its weekday behind it, and is given None")
        rng = random.Random(1661)
        for _ in range(200):
            counts = [rng.randint(0, 2000) for _ in range(rng.randint(1, 90))]
            day, weeks = rng.randrange(len(counts)), rng.randint(1, 8)
            self.assertEqual(same_weekday(counts, day, weeks), slowly(counts, day, weeks), (len(counts), day, weeks))
        for given in (([7] * 10, 30, 2), ([], 0, 0), ([3, 4], 1, 0)):
            with self.assertRaises(statistics.StatisticsError):
                same_weekday(*given)

    def test_a_day_without_enough_history_is_turned_away_before_the_slice(self):
        self.assertEqual([COUNTS[3 - 35:3:7], COUNTS[34 - 35:34:7], COUNTS[36 - 35:36:7], same_weekday(COUNTS, 3), same_weekday(COUNTS, 34), same_weekday(COUNTS, 36), list(range(20))[10 - 14:10:7], same_weekday(list(range(20)), 10, 2)],
                         [[], [], [1087, 1100, 1048, 1065, 1110], None, None, 1087, [], None],
                         "a slice that starts below zero starts from the end of the list, and gives nothing or the wrong days; the function gives None for such a day and does not take the slice")
        self.assertEqual([list(range(60))[45 - 49:45:7], same_weekday(list(range(60)), 45, 7), list(range(60))[49 - 49:49:7]], [[], None, [0, 7, 14, 21, 28, 35, 42]])
        self.assertEqual([list(range(10))[9 - 14:9:7], same_weekday(list(range(10)), 9, 2), list(range(12))[10 - 14:10:7]], [[5], None, [8]],
                         "with fewer counts than the weeks asked for, the slice alone would give a day that is four or two days before, which is another weekday")

    def test_off_is_under_seventy_in_a_hundred_of_what_is_expected(self):
        self.assertEqual([[off(count, 1000) for count in (0, 699, 700, 701, 1000, 5000)], off(582, 1136), off(795, 1136), off(796, 1136), off(0, None), off(2000, None), off(10, 0), off(0, 0), off(7, 10.5), off(1, 2.5), off(2, 2.5), type(off(1, None)), type(off(1, 5))],
                         [[True, True, False, False, False, False], True, True, False, False, False, False, False, True, True, False, bool, bool],
                         "699 where 1000 are expected is off and 700 is not, since the test is in whole numbers: 100 times the count under 70 times what is expected; a day with nothing to expect is not off, and a count is never too high")

    def test_as_shipped_the_check_fires_every_saturday_and_never_on_the_monday(self):
        old = alerts(COUNTS, yesterday)
        self.assertEqual([old, [day % 7 for day in old], 35 in old, COUNTS[35] * 100 // COUNTS[34], [COUNTS[day] * 100 // COUNTS[day - 1] for day in SATURDAYS], min(COUNTS[day] * 100 // COUNTS[day - 1] for day in range(1, 42) if day % 7 != 5)],
                         [SATURDAYS, [5] * 6, False, 190, [41, 39, 40, 40, 38, 40], 76],
                         "a Saturday has about 40 in 100 of the tickets of its Friday, so the check fires on all six; the Monday that lost half its tickets has 190 in 100 of its Sunday; and no other day is under 76 in 100 of the day before, which is the third Sunday with 294 after 382")

    def test_with_the_rule_the_check_fires_on_the_monday_and_on_no_other_day(self):
        new = alerts(COUNTS, same_weekday)
        self.assertEqual([new, COUNTS[35] * 100 // same_weekday(COUNTS, 35), [COUNTS[day] * 100 // same_weekday(COUNTS, day) for day in range(36, 42)], alerts(COUNTS[:35], same_weekday), alerts([], same_weekday), alerts([5], yesterday),
                          alerts([100] * 35 + [69, 70, 100], same_weekday), alerts([100, 69, 100, 70, 49, 34], yesterday)],
                         [[35], 51, [100, 103, 101, 97, 99, 96], [], [], [], [35], [1, 5]],
                         "the last Monday has 51 in 100 of what its weekday expects, and every other day of the last week has between 96 and 103; in the first five weeks the rule has too little to go by and fires on no day")

    def test_the_check_looks_at_shares_and_not_at_numbers_of_tickets(self):
        rng = random.Random(1662)
        for _ in range(40):
            counts = [round(rng.choice((300, 1000)) * rng.uniform(0.4, 1.6)) for _ in range(rng.randint(36, 80))]
            for expect in (yesterday, same_weekday):
                self.assertEqual(alerts([count * 13 for count in counts], expect), alerts(counts, expect), "thirteen times the tickets on every day changes no verdict")
            for day in alerts(counts, same_weekday):
                self.assertLess(counts[day] * 100, statistics.median(counts[day - 35:day:7]) * 70)

    def test_named_gives_the_date_and_the_weekday_of_a_day(self):
        self.assertEqual([named(0), named(6), named(7), named(35), named(40), named(41), named(26), named(27), named(-1), named(364), [named(day)[-3:] for day in range(7)], named(35)[:10]],
                         ["2026-01-05 Mon", "2026-01-11 Sun", "2026-01-12 Mon", "2026-02-09 Mon", "2026-02-14 Sat", "2026-02-15 Sun", "2026-01-31 Sat", "2026-02-01 Sun", "2026-01-04 Sun", "2027-01-04 Mon", list(NAMES), "2026-02-09"],
                         "day 0 is Monday the fifth of January 2026, day 35 is Monday the ninth of February, and the months roll over between days 26 and 27")
        for day in range(0, 400, 17):
            date = datetime.date(2026, 1, 5) + datetime.timedelta(days=day)
            self.assertEqual(named(day), f"{date.year:04d}-{date.month:02d}-{date.day:02d} {NAMES[day % 7]}")

    def test_inputs_are_not_modified(self):
        before = list(COUNTS)
        alerts(COUNTS, yesterday)
        alerts(COUNTS, same_weekday)
        self.assertEqual([COUNTS, alerts(COUNTS, same_weekday) is not alerts(COUNTS, same_weekday)], [before, True])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST)

    def test_starter_as_shipped_looks_for_a_count_that_is_too_low_alone(self):
        self.assertEqual([starter.COUNTS[:38] + [1031] + starter.COUNTS[39:], starter.COUNTS[38], starter.COUNTS[38] * 100 // starter.same_weekday(starter.COUNTS, 38), starter.alerts(starter.COUNTS, starter.same_weekday), [starter.off(count, 1000) for count in (699, 700, 1400, 5000)],
                          starter.off(5, None), starter.HIGH, starter.LOW, starter.same_weekday.__doc__, [starter.named(day) for day in (35, 38)], [starter.same_weekday(starter.COUNTS, day) for day in range(34, 42)]],
                         [COUNTS, 2062, 203, [35], [True, False, False, False], False, 140, 70, same_weekday.__doc__, ["2026-02-09 Mon", "2026-02-12 Thu"], [None] + [same_weekday(COUNTS, day) for day in range(35, 42)]],
                         "the practice file has the counts of the worked example, with twice the tickets on the last Thursday: 2062, which is 203 in 100 of the 1015 that its weekday expects; as shipped the check fires on the Monday alone")

    def test_starter_check_catches_a_version_whose_test_for_none_does_not_cover_the_new_test(self):
        result = run_source_alone(edited("    return expected is not None and count * 100 < expected * LOW or count * 100 > expected * HIGH"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND])
        result = run_source_alone(edited("    if expected is None:\n        return True\n    return count * 100 < expected * LOW or count * 100 > expected * HIGH"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD])

    def test_starter_check_catches_a_version_that_takes_the_limit_itself_for_too_high(self):
        result = run_source_alone(edited("    return expected is not None and (count * 100 < expected * LOW or count * 100 >= expected * HIGH)"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH])

    def test_starter_check_catches_a_version_with_a_limit_of_its_own_for_too_high(self):
        result = run_source_alone(edited("    return expected is not None and (count * 100 < expected * LOW or count > 2 * expected)"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIFTH])
        result = run_source_alone(edited("    return expected is not None and (count * 100 < expected * LOW or count * LOW > expected * 100)"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIFTH])

    def test_starter_check_catches_a_version_that_lost_the_test_for_too_low(self):
        result = run_source_alone(edited("    return expected is not None and count * 100 > expected * HIGH"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SIXTH])
        result = run_source_alone(edited("    return expected is not None and (count * 100 <= expected * LOW or count * 100 > expected * HIGH)"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SIXTH])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        nested = "    if expected is not None:\n        if count * 100 < expected * LOW:\n            return True\n        if count * 100 > expected * HIGH:\n            return True\n    return False"
        chained = "    return expected is not None and not expected * LOW <= count * 100 <= expected * HIGH"
        for source in (edited(nested), edited(chained)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["the check fires on 2026-02-09 Mon and 2026-02-12 Thu", "OK"])
        self.assertIn("Expected:   the check fires on 2026-02-09 Mon and 2026-02-12 Thu\n", STUB)

    def test_answer_calls_a_count_off_when_it_is_too_low_or_too_high(self):
        answer = practice_answer.off
        self.assertEqual([[answer(count, 1000) for count in (0, 699, 700, 1000, 1400, 1401, 5000)], answer(2062, 1015), answer(1421, 1015), answer(1422, 1015), answer(2000, None), answer(0, None), answer(10, 0), answer(0, 0), answer(15, 10.5), answer(14.7, 10.5),
                          type(answer(5, None)), type(answer(5, 5)), practice_answer.alerts(practice_answer.COUNTS, practice_answer.same_weekday), practice_answer.alerts(COUNTS, practice_answer.same_weekday),
                          practice_answer.alerts([100] * 35 + [69, 141, 140, 70], practice_answer.same_weekday)],
                         [[True, True, False, False, False, True, True], True, False, True, False, False, True, False, True, False, bool, bool, [35, 38], [35], [35, 36]],
                         "1401 where 1000 are expected is off and 1400 is not; the last Thursday, with 2062 where 1015 are expected, is off, and so the check fires on two days")

    def test_the_practice_files_expect_fire_and_name_days_as_the_worked_example_does(self):
        rng = random.Random(1663)
        compared = 0
        for module in (starter, practice_answer):
            for _ in range(150):
                counts = [rng.randint(0, 2000) for _ in range(rng.randint(1, 90))]
                day, weeks = rng.randrange(len(counts)), rng.randint(1, 8)
                wanted = [place for place in range(1, len(counts)) if counts[place] * 100 < counts[place - 1] * 70 or (module is practice_answer and counts[place] * 100 > counts[place - 1] * 140)]
                self.assertEqual([module.same_weekday(counts, day, weeks), module.same_weekday(counts, day), module.named(day - 40), module.alerts(counts, yesterday)],
                                 [same_weekday(counts, day, weeks), same_weekday(counts, day), named(day - 40), wanted], (module.__name__, len(counts), day, weeks))
                compared += 1
            self.assertEqual([module.alerts([100] * 35 + [69, 70, 100], module.same_weekday), module.alerts([], module.same_weekday), module.alerts([5, 3, 9, 1], lambda counts, day: 6), module.named(0), module.named(41)],
                             [[35], [], [1, 3] if module is starter else [1, 2, 3], "2026-01-05 Mon", "2026-02-15 Sun"], module.__name__)
        self.assertEqual(compared, 300)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def off(count, expected):")
        stub_tail = stub_rest[stub_rest.index("def alerts(counts, expect):"):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertEqual([region.count("def "), starter.COUNTS, starter.HIGH, starter.LOW], [1, practice_answer.COUNTS, practice_answer.HIGH, practice_answer.LOW])


if __name__ == "__main__":
    unittest.main()
