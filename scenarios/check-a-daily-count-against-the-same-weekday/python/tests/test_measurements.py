"""Measurements behind the claims of the page, and checks of the fixtures.

Ten seeded years of daily counts are judged with the functions of the lesson
files: 3,640 days, of which 240 lost between 40 and 65 in 100 of their records
and 80 are holidays. Every number that the page gives for those years is pinned
here, the two main ones are worked out a second time without the lesson's
functions, and the fixtures are held against what the lesson files do.

The counts are made up. The numbers show how each way of choosing what to
expect behaves when the counts have the shape of a week; they are not numbers
of a real pipeline."""
import json
import unittest
from fractions import Fraction

from lesson_support import BASE, FIXTURES, RUN, judged, lasting_drop, measured, practice_measured, year
from trace_support import derive_checking, derive_trace
from same_weekday import practice_answer, solution, starter

JUDGED = range(RUN["first"], RUN["days"])


def by_weekday(expect, kind, fired=True, **world):
    """How many days of one kind a check fires on, or does not fire on, for each weekday from Monday on."""
    found = [0] * 7
    for number in range(RUN["years"]):
        counts, kinds = year(RUN["seed"] + number, **world)
        for day in JUDGED:
            if kinds[day] == kind and solution.off(counts[day], expect(counts, day)) == fired:
                found[day % 7] += 1
    return found


class TheSeededYears(unittest.TestCase):
    def test_ten_years_have_240_incidents_and_80_holidays_among_3640_days(self):
        plain = measured()
        counts, kinds = year(RUN["seed"])
        shares = []
        for number in range(RUN["years"]):
            other, what = year(RUN["seed"] + number)
            shares += [other[day] / (BASE[day % 7] * (1 + RUN["growth"]) ** day) for day in JUDGED if what[day] == "incident"]
        shares.sort()
        self.assertEqual([plain["days"], plain["incident"], plain["holiday"], plain["plain"], plain["double"], len(counts), len(kinds), sorted(set(kinds)), all(kinds[day] == "plain" for day in range(RUN["first"])), BASE,
                          [sum(year(RUN["seed"] + number)[1][day] == "incident" for number in range(RUN["years"]) for day in JUDGED if day % 7 == weekday) for weekday in range(7)],
                          all(day % 7 < 5 for number in range(RUN["years"]) for day in JUDGED if year(RUN["seed"] + number)[1][day] == "holiday"), round(shares[0], 2), round(shares[-1], 2)],
                         [3640, 240, 80, 3320, 0, 420, 420, ["holiday", "incident", "plain"], True, (1150, 1080, 1040, 1010, 950, 380, 300), [36, 26, 39, 30, 32, 42, 35], True, 0.3, 0.65],
                         "ten years of 364 judged days each: 240 days that lost records, 36 of them Mondays; 80 holidays, all on weekdays; and 3,320 plain days. A day that lost records has between 30 and 65 in 100 of the tickets of its weekday")

    def test_the_years_are_the_same_on_every_run_and_another_seed_gives_another(self):
        year.cache_clear()
        first = year(RUN["seed"])
        year.cache_clear()
        self.assertEqual([year(RUN["seed"]) == first, year(RUN["seed"] + 1) == first, year(RUN["seed"], noise=0.12)[1] == first[1], year(RUN["seed"], noise=0.12)[0] == first[0]], [True, False, True, False])

    def test_as_shipped_the_check_fires_on_474_plain_days_and_misses_every_monday(self):
        plain = measured()
        self.assertEqual([plain["shipped"], by_weekday(solution.yesterday, "plain"), by_weekday(solution.yesterday, "incident"), by_weekday(solution.yesterday, "incident", False), judged(solution, solution.yesterday)],
                         [[188, 474, 56, 0], [0, 1, 1, 0, 0, 428, 44], [0, 22, 37, 27, 29, 42, 31], [36, 4, 2, 3, 3, 0, 4], [188, 474, 56, 0]],
                         "held against the day before, the check fires on 474 plain days, 428 of them Saturdays and 44 Sundays; it catches 188 of the 240 days that lost records, 42 of which are Saturdays, where it fires anyway; and it misses all 36 Mondays")

    def test_with_the_rule_the_check_catches_all_240_and_fires_on_no_plain_day(self):
        plain = measured()
        self.assertEqual([plain["rule"], by_weekday(solution.same_weekday, "incident"), by_weekday(solution.same_weekday, "plain"), by_weekday(solution.same_weekday, "holiday")], [[240, 0, 80, 0], [36, 26, 39, 30, 32, 42, 35], [0] * 7, [16, 13, 15, 14, 22, 0, 0]],
                         "held against the median of the last five days of its weekday, the check catches all 240 days that lost records, the 36 Mondays among them, and fires on no plain day; it also fires on all 80 holidays, which are no fault of the pipeline")

    def test_a_second_calculation_from_scratch_agrees(self):
        found = {"shipped": [0, 0, 0], "rule": [0, 0, 0]}
        place = {"incident": 0, "plain": 1, "holiday": 2}
        for number in range(RUN["years"]):
            counts, kinds = year(RUN["seed"] + number)
            for day in JUDGED:
                if Fraction(counts[day], counts[day - 1]) < Fraction(7, 10):
                    found["shipped"][place[kinds[day]]] += 1
                five = sorted(counts[day - 7 * back] for back in range(1, 6))
                if Fraction(counts[day], five[2]) < Fraction(7, 10):
                    found["rule"][place[kinds[day]]] += 1
        self.assertEqual([found, measured()["shipped"][:3], measured()["rule"][:3]], [{"shipped": [188, 474, 56], "rule": [240, 0, 80]}, [188, 474, 56], [240, 0, 80]])

    def test_the_mean_of_the_week_before_fires_on_every_plain_saturday_and_sunday(self):
        self.assertEqual([measured()["mean of week"], by_weekday(lambda counts, day: sum(counts[day - 7:day]) / 7, "plain"), by_weekday(lambda counts, day: sum(counts[day - 7:day]) / 7, "incident", False)],
                         [[195, 963, 74, 0], [0, 0, 0, 0, 0, 478, 485], [20, 6, 9, 5, 5, 0, 0]],
                         "the mean of the seven days before is a level that no weekend reaches: the check fires on all 963 plain Saturdays and Sundays, and it misses 45 days that lost records, 20 of them Mondays")

    def test_the_same_weekday_of_last_week_alone_misses_24_and_is_wrong_when_that_day_was_wrong(self):
        why = {"incident": 0, "holiday": 0, "plain": 0}
        for number in range(RUN["years"]):
            counts, kinds = year(RUN["seed"] + number)
            for day in JUDGED:
                if kinds[day] == "incident" and not solution.off(counts[day], counts[day - 7]):
                    why[kinds[day - 7]] += 1
        self.assertEqual([measured()["last week"], why, measured(noise=0.12)["last week"], measured(noise=0.12)["rule"], measured(incidents=0, repeats=8)["incident"], measured(incidents=0, repeats=8)["last week"][0], measured(incidents=0, repeats=8)["rule"][0]],
                         [[216, 0, 73, 0], {"incident": 16, "holiday": 7, "plain": 1}, [208, 54, 73, 0], [229, 9, 80, 0], 235, 85, 212],
                         "held against the same weekday a week before, the check catches 216 of 240: of the 24 it misses, 23 stand a week after a day that lost records or a holiday. With more noise it fires on 54 plain days where the rule fires on 9, and when a "
                         "fault comes back on the same weekday for three weeks it catches 85 of 235 where the rule catches 212")

    def test_five_weeks_do_better_than_three_and_eight_are_slow_when_the_counts_grow(self):
        plain, grown, back = measured(), measured(growth=0.003), measured(incidents=0, repeats=8)
        self.assertEqual([[plain[("weeks", weeks)][:2] for weeks in (3, 4, 8)], plain["rule"][:2], [back[("weeks", weeks)][0] for weeks in (3, 4, 8)], back["rule"][0], [grown[("weeks", weeks)][:2] for weeks in (3, 4, 8)], grown["rule"][:2]],
                         [[[234, 0], [234, 0], [239, 0]], [240, 0], [155, 190, 225], 212, [[229, 0], [233, 0], [231, 0]], [235, 0]],
                         "three or four weeks catch 234 of 240 and five catch all; when a fault comes back for three weeks, three weeks catch 155 of 235, five catch 212 and eight catch 225; and when the counts grow by 0.3 in 100 a day, eight weeks "
                         "catch 231 of 240 where five catch 235, since what was usual two months ago is too little today")

    def test_the_mean_of_five_is_pulled_down_and_the_largest_of_five_fires_on_plain_days(self):
        plain, noisy = measured(), measured(noise=0.12)
        self.assertEqual([plain["mean of weekdays"], plain["largest of weekdays"], noisy["mean of weekdays"], noisy["largest of weekdays"], noisy["rule"]], [[232, 0, 80, 0], [240, 4, 80, 0], [224, 6, 79, 0], [240, 160, 80, 0], [229, 9, 80, 0]],
                         "the mean of the five days catches 232 of 240, since one bad day among them pulls it down; the largest of the five catches all 240 and fires on 4 plain days, and on 160 with more noise where the median fires on 9")

    def test_a_history_without_the_flagged_days_is_better_for_a_fault_that_comes_back_and_worse_for_a_change_that_stays(self):
        back, drop = measured(incidents=0, repeats=8), lasting_drop()
        after = {}
        for number in range(RUN["years"]):
            counts, kinds = year(RUN["seed"] + number)
            counts = [count if day < 200 else round(count * 0.6) for day, count in enumerate(counts)]
            for day in solution.alerts(counts, solution.same_weekday):
                if day >= 200 and kinds[day] == "plain":
                    after[(day - 200) // 7] = after.get((day - 200) // 7, 0) + 1
        self.assertEqual([measured()["clean history"], back["clean history"][:2], back["rule"][:2], drop, sorted(after.items())], [[240, 0, 80, 0], [235, 0], [212, 0], {"plain days after the drop": 2001, "rule": 152, "clean history": 967}, [(0, 54), (1, 53), (2, 45)]],
                         "leaving the days on which the check fired out of the history catches all 235 days of a fault that comes back, where the rule catches 212; but when the counts drop to 60 in 100 for good, the rule fires for three weeks, on 152 "
                         "plain days, and then takes the new level, while the history without flagged days never learns it and fires on 967 of 2,001")

    def test_another_limit_and_other_seeds(self):
        limits = {}
        for low in (60, 65, 70, 80, 85):
            found = [0, 0]
            for number in range(RUN["years"]):
                counts, kinds = year(RUN["seed"] + number)
                for day in JUDGED:
                    if kinds[day] != "holiday" and counts[day] * 100 < solution.same_weekday(counts, day) * low:
                        found[kinds[day] == "plain"] += 1
            limits[low] = found
        seeds = []
        for seed in (26601, 36601):
            found = [0, 0]
            for number in range(RUN["years"]):
                counts, kinds = year(seed + number)
                for day in solution.alerts(counts, solution.same_weekday):
                    if day >= RUN["first"] and kinds[day] != "holiday":
                        found[kinds[day] == "plain"] += 1
            seeds.append(found)
        self.assertEqual([limits, seeds], [{60: [211, 0], 65: [229, 0], 70: [240, 0], 80: [240, 2], 85: [240, 35]}, [[239, 0], [238, 0]]],
                         "a limit of 60 in 100 catches 211 of 240 and a limit of 85 fires on 35 plain days; with two other seeds the rule catches 239 and 238 of 240 and fires on no plain day")

    def test_practice_the_answer_finds_all_100_days_that_were_loaded_twice_and_fires_on_27_plain_days(self):
        found = practice_measured()
        after_low, too_high, without = 0, 0, 0
        for number in range(RUN["years"]):
            counts, kinds = year(RUN["seed"] + number, doubles=10)
            for day in JUDGED:
                five = sorted(counts[day - 7 * back] for back in range(1, 6))
                if kinds[day] == "plain" and Fraction(counts[day], five[2]) > Fraction(7, 5):
                    too_high += 1
                    after_low += sum(1 for back in range(day - 35, day, 7) if kinds[back] in ("incident", "holiday")) >= 3
            counts, kinds = year(RUN["seed"] + number)
            for day in JUDGED:
                five = sorted(counts[day - 7 * back] for back in range(1, 6))
                without += kinds[day] == "plain" and Fraction(counts[day], five[2]) > Fraction(7, 5)
        self.assertEqual([found, too_high, after_low, without, judged(starter, starter.same_weekday, doubles=10), judged(practice_answer, practice_answer.same_weekday)],
                         [{"double": 100, "shipped": [238, 0, 80, 0], "answer": [238, 27, 80, 100]}, 27, 26, 28, [238, 0, 80, 0], [240, 28, 80, 0]],
                         "with ten days a year loaded twice, the practice file as shipped fires on none of the 100 and the answer on all of them; the answer also fires on 27 plain days, 26 of which stand after three low days of their weekday in five "
                         "weeks, where the median itself is low; and in the years without a day loaded twice it fires on 28 plain days in the same way")


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        counts = solution.COUNTS
        old, new = solution.alerts(counts, solution.yesterday), solution.alerts(counts, solution.same_weekday)
        self.assertEqual([len(counts), old, new, counts[35], counts[34], solution.same_weekday(counts, 35), counts[35] * 100 // counts[34], f"{counts[35] / solution.same_weekday(counts, 35):.0%}", counts[40], counts[39], solution.same_weekday(counts, 40),
                          counts[40] * 100 // counts[39], counts[40] * 100 // solution.same_weekday(counts, 40), starter.COUNTS[38], starter.same_weekday(starter.COUNTS, 38), starter.COUNTS[38] * 100 // 1015, 1015 * 140 // 100,
                          practice_answer.alerts(practice_answer.COUNTS, practice_answer.same_weekday), 1136 * 70 // 100],
                         [42, [5, 12, 19, 26, 33, 40], [35], 582, 305, 1136, 190, "51%", 380, 928, 382, 40, 99, 2062, 1015, 203, 1421, [35, 38], 795])


class TheFixtures(unittest.TestCase):
    def test_counts_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "counts.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"start": solution.START, "names": list(solution.NAMES), "low": solution.LOW, "weeks": solution.WEEKS, "counts": solution.COUNTS, "practice": {"high": starter.HIGH, "counts": starter.COUNTS}})
        self.assertEqual([starter.START, starter.NAMES, starter.LOW, starter.WEEKS, practice_answer.START, practice_answer.NAMES, practice_answer.HIGH], [solution.START, solution.NAMES, solution.LOW, solution.WEEKS, solution.START, solution.NAMES, starter.HIGH])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, derive_trace())
        self.assertEqual([len(trace["days"]), trace["alerts"], trace["practice"]["alerts"], [day["name"] for day in trace["days"][35:37]], [day["usual"] for day in trace["days"][33:37]], [day["yesterday"] for day in trace["days"][:2]],
                          [day["day"] for day in trace["days"] if day["shipped"]], [day["day"] for day in trace["days"] if day["rule"]], [day["count"] for day in trace["practice"]["week"]], [day["usual"] for day in trace["practice"]["week"]]],
                         [42, {"shipped": [5, 12, 19, 26, 33, 40], "rule": [35]}, {"shipped": [35], "answer": [35, 38]}, ["2026-02-09 Mon", "2026-02-10 Tue"], [None, None, 1136, 1087], [None, 1128], [5, 12, 19, 26, 33, 40], [35],
                          [582, 1087, 1071, 2062, 928, 380, 295], [1136, 1087, 1036, 1015, 950, 382, 306]])

    def test_checking_fixture_is_what_the_lesson_files_give_for_other_counts(self):
        checking = json.loads((FIXTURES / "checking.json").read_text(encoding="utf-8"))
        self.assertEqual(checking, json.loads(json.dumps(derive_checking())))
        errors = [row[1]["error"] for row in checking["weekdays"] + checking["yesterdays"] if isinstance(row[1], dict)]
        self.assertEqual([len(checking["weekdays"]), len(checking["yesterdays"]), len(checking["offs"]), len(checking["seeded"]), len(checking["names"]), errors, sum(1 for row in checking["seeded"] if row[1] != row[2]), sum(1 for row in checking["seeded"] if row[3] != row[4]),
                          sum(len(row[2]) for row in checking["seeded"]), sum(len(row[4]) for row in checking["seeded"]), sum(1 for row in checking["offs"] if row[2] != row[3]), [row[1] for row in checking["starts"][:4]],
                          [row[1] for row in checking["starts"][4:]] == [{"error": "ValueError"}] * 14],
                         [17, 6, 16, 40, 18, ["StatisticsError", "StatisticsError", "StatisticsError", "IndexError"], 40, 18, 170, 351, 3, ["2026-01-05 Mon", "2024-02-29 Thu", "2000-02-29 Tue", "2099-12-31 Thu"], True])


if __name__ == "__main__":
    unittest.main()
