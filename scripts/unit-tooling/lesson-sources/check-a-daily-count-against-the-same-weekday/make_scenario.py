"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/check-a-daily-count-against-the-same-weekday')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_weeks_of_counts_with_a_quiet_weekend_and_one_monday_that_lost_half',
  '42 counts from a Monday on: more than 900 tickets on every working day of the first five weeks, fewer than 400 on every Saturday and Sunday, and 582 on the last Monday, where the five Mondays before it have 1119 to 1147.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A slice with a step of 7 takes every seventh item; a start below zero counts from the end of the list; the median of five whole numbers is one of them, and of four the mean of the two in the middle; weekday gives 0 for a Monday; and a comparison with None raises TypeError.'),
 ('yesterday', 'correctness', L, 'test_yesterday_is_the_count_of_the_day_before',
  'yesterday gives the count one place earlier, None for the first day, and IndexError for a day past the end.'),
 ('same-weekday', 'correctness', L, 'test_same_weekday_is_the_median_of_the_last_five_days_of_that_weekday',
  'For the last week of the lesson the rule expects 1136, 1087, 1036, 1015, 950, 382 and 306; a day in the first five weeks is given None; and for 200 seeded lists, days and numbers of weeks the function gives what a second calculation gives that walks back a week at a time.'),
 ('guard', 'failure', L, 'test_a_day_without_enough_history_is_turned_away_before_the_slice',
  'For a day with too little history the slice alone gives no days, or a day of another weekday, without an error; the function gives None for such a day.'),
 ('off', 'correctness', L, 'test_off_is_under_seventy_in_a_hundred_of_what_is_expected',
  '699 where 1000 are expected is off and 700 is not; a day with nothing to expect is not off; and the answer is True or False.'),
 ('shipped', 'failure', L, 'test_as_shipped_the_check_fires_every_saturday_and_never_on_the_monday',
  'Held against the day before, the check fires on the six Saturdays, each with about 40 in 100 of its Friday, and not on the Monday that lost half its tickets, which has 190 in 100 of its Sunday.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_the_check_fires_on_the_monday_and_on_no_other_day',
  'Held against the same weekday, the check fires on the last Monday alone, which has 51 in 100 of what is expected; every other day of the last week has between 96 and 103.'),
 ('shares', 'correctness', L, 'test_the_check_looks_at_shares_and_not_at_numbers_of_tickets',
  'For 40 seeded lists of counts, thirteen times the tickets on every day changes no verdict of either check, and every day that the rule calls off has fewer than 70 in 100 of the median of its weekday.'),
 ('named', 'correctness', L, 'test_named_gives_the_date_and_the_weekday_of_a_day',
  'Day 0 is 2026-01-05 Mon and day 35 is 2026-02-09 Mon; the months and the year roll over; and for 24 days the name is that of a second calculation.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the counts as they were, and every call of alerts gives a list of its own.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a day with 2062 tickets where 1015 are expected, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_looks_for_a_count_that_is_too_low_alone',
  'The practice file has the counts of the worked example with twice the tickets on the last Thursday, 203 in 100 of what is expected; as shipped its check fires on the Monday alone.'),
 ('starter-catches-none', 'failure', L, 'test_starter_check_catches_a_version_whose_test_for_none_does_not_cover_the_new_test',
  'A version whose test for None is joined to the first comparison alone raises TypeError and is reported by the second check; a version that calls a day with nothing to expect off is reported by the third.'),
 ('starter-catches-limit', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_limit_itself_for_too_high',
  'A version that calls 1400 where 1000 are expected off is reported by the fourth check.'),
 ('starter-catches-own-limit', 'failure', L, 'test_starter_check_catches_a_version_with_a_limit_of_its_own_for_too_high',
  'A version that looks for more than twice what is expected, and one that turns the lower limit around, are reported by the fifth check with 1410 where 1000 are expected.'),
 ('starter-catches-low', 'failure', L, 'test_starter_check_catches_a_version_that_lost_the_test_for_too_low',
  'A version that no longer looks for a count that is too low, and one that calls 700 where 1000 are expected off, are reported by the sixth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one with nested tests and one with a chained comparison, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: the check fires on 2026-02-09 Mon and 2026-02-12 Thu.'),
 ('answer-both-ways', 'evaluation', L, 'test_answer_calls_a_count_off_when_it_is_too_low_or_too_high',
  '1401 where 1000 are expected is off and 1400 is not; the last Thursday with 2062 where 1015 are expected is off; and a day with nothing to expect is not off whatever its count.'),
 ('practice-copies', 'correctness', L, 'test_the_practice_files_expect_fire_and_name_days_as_the_worked_example_does',
  'For 300 seeded lists of counts the copies of same_weekday, alerts and named in the two practice files give what the functions of the worked example give, with every number of weeks.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same counts and the same limits.'),
 ('seeded-years', 'correctness', M, 'test_ten_years_have_240_incidents_and_80_holidays_among_3640_days',
  'Ten seeded years of 364 judged days each: 240 days that lost records, 36 of them Mondays, 80 holidays on working days, and 3,320 plain days; a day that lost records has between 30 and 65 in 100 of the tickets of its weekday.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_years_are_the_same_on_every_run_and_another_seed_gives_another',
  'The years are the same on every run, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_check_fires_on_474_plain_days_and_misses_every_monday',
  'Held against the day before, the check fires on 474 plain days, 428 of them Saturdays and 44 Sundays; it finds 188 of the 240 days that lost records, 42 of them Saturdays, and misses all 36 Mondays.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_check_catches_all_240_and_fires_on_no_plain_day',
  'Held against the median of the last five days of the same weekday, the check finds all 240 days that lost records and fires on no plain day; it fires on all 80 holidays.'),
 ('seeded-second-calculation', 'correctness', M, 'test_a_second_calculation_from_scratch_agrees',
  'A second calculation with fractions and its own median gives the same counts for both checks: 188, 474 and 56 as shipped, and 240, 0 and 80 with the rule.'),
 ('seeded-mean-of-week', 'evaluation', M, 'test_the_mean_of_the_week_before_fires_on_every_plain_saturday_and_sunday',
  'Held against the mean of the seven days before, the check fires on all 963 plain Saturdays and Sundays and misses 45 days that lost records, 20 of them Mondays.'),
 ('seeded-last-week', 'evaluation', M, 'test_the_same_weekday_of_last_week_alone_misses_24_and_is_wrong_when_that_day_was_wrong',
  'Held against the same weekday a week before, the check finds 216 of 240: of the 24 it misses, 23 stand a week after a day that lost records or a holiday. With more noise it fires on 54 plain days where the rule fires on 9, and of a fault that comes back for three weeks it finds 85 of 235 days where the rule finds 212.'),
 ('seeded-weeks', 'evaluation', M, 'test_five_weeks_do_better_than_three_and_eight_are_slow_when_the_counts_grow',
  'Three or four weeks find 234 of 240 and five find all; of a fault that comes back, three weeks find 155 of 235, five find 212 and eight find 225; and when the counts grow by 0.3 in 100 a day eight weeks find 231 of 240 where five find 235.'),
 ('seeded-mean-and-largest', 'evaluation', M, 'test_the_mean_of_five_is_pulled_down_and_the_largest_of_five_fires_on_plain_days',
  'The mean of the five days finds 232 of 240; the largest of the five finds all 240 and fires on 4 plain days, and on 160 with more noise where the median fires on 9.'),
 ('seeded-clean-history', 'evaluation', M, 'test_a_history_without_the_flagged_days_is_better_for_a_fault_that_comes_back_and_worse_for_a_change_that_stays',
  'A history that leaves out the days on which the check fired finds all 235 days of a fault that comes back, where the rule finds 212; after the counts drop to 60 in 100 for good it fires on 967 of 2,001 plain days, where the rule fires on 152, all of them in the first three weeks.'),
 ('seeded-limits', 'evaluation', M, 'test_another_limit_and_other_seeds',
  'A limit of 60 in 100 finds 211 of 240 and a limit of 85 fires on 35 plain days; with two other seeds the rule finds 239 and 238 of 240 and fires on no plain day.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_the_answer_finds_all_100_days_that_were_loaded_twice_and_fires_on_27_plain_days',
  'With ten days a year loaded twice the practice file as shipped finds none of the 100 and the answer all of them; the answer also fires on 27 plain days, 26 of which stand after three low days of their weekday in five weeks.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'The Monday has 582 tickets after 305, 190 in 100, where 1136 are expected, 51 in 100; the last Saturday has 380 after 928, 40 in 100, where 382 are expected, 99 in 100; and the Thursday of the practice variation has 2062 where 1015 are expected, 203 in 100.'),
 ('counts-fixture', 'correctness', M, 'test_counts_fixture_is_the_lesson_input',
  'python/fixtures/counts.json is the start, the names of the weekdays, the lower limit, the number of weeks and the counts of the worked example, with the upper limit and the counts of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each of the 42 days its name, its count, what each check expects of it and whether each check fires, and the last week of the practice variation with the days on which both versions fire.'),
 ('checking-fixture', 'correctness', M, 'test_checking_fixture_is_what_the_lesson_files_give_for_other_counts',
  'python/fixtures/checking.json holds what the lesson files give for 17 calls of same_weekday, 6 of yesterday and 16 of off made by hand, for 40 seeded lists of counts, for the names of 18 days, and what Python makes of 18 texts for a start; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'check-a-daily-count-against-the-same-weekday',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s pipeline writes one file of support tickets a day, and the fine-tuning and evaluation sets are cut from those files. A check pages the engineer on call when a day has fewer than 70 in 100 of the tickets of the day before. Support is quiet at the weekend, so the check fired every Saturday; and a Monday that lost half its tickets went through, since it still had more tickets than the Sunday before it.',
  'request': 'A worked Python example of one action: hold the count of a day against the median of the last five days of its own weekday, and call it off when it has fewer than 70 in 100 of that. With the check as shipped beside it on the same six weeks of counts, the exact output, and one practice variation in which a count that is too high is off as well.',
  'inputs': [
   'COUNTS, written inline in solution.py: 42 counts of support tickets, one a day from Monday 2026-01-05 on',
   'START, NAMES, LOW and WEEKS: the day of the first count, the names of the weekdays, the limit of 70 in 100, and the five weeks that the rule looks back',
   'No files and no network: a list of whole numbers and a date',
  ],
  'outputs': [
   'yesterday and same_weekday return what to expect of a day, or None; off says whether a count is under its share of that; alerts returns the days on which a check fires; named returns a day as its date and weekday',
   'python solution.py prints the last week with what each check expects and whether it fires, the days on which each check fires, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the last week with the share of each count in 100 and its verdict, the days on which the check fires, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A day without five earlier days of its weekday has nothing to expect and is not judged; the comparison is in whole numbers; the counts that are handed in are not changed by the functions',
   'What shipped is in the file as yesterday, and is run on the same counts through the same alerts',
   'Ordinary Python only: a slice with a step, statistics.median, None with is not None and and, a function handed over as a value, enumerate, datetime.date and timedelta, split, in on a list, a choice in one expression, widths and a percentage in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the check fires on 6 of 42 days, every Sat, and with the rule on 2026-02-09 Mon alone',
   'What the rule expects is that of a second calculation for 200 seeded cases, the guard for too little history is pinned against what the slice alone would give, and the dates are those of a second calculation',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On ten seeded years the check as shipped fires on 474 plain days and misses all 36 Mondays that lost records, and the rule finds all 240 such days and fires on no plain day; the rivals are measured too: the mean of the week before, the same weekday of last week alone, three, four and eight weeks, the mean and the largest of five, and a history without the flagged days',
  ],
 },
 'python': {'package': 'same_weekday', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/counts.json', 'description': 'The start, the names of the weekdays, the lower limit, the number of weeks and the 42 counts exactly as the file defines them, and the upper limit and the counts of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('counts.json')},
  {'path': 'python/fixtures/checking.json', 'description': 'What the lesson files give for calls of same_weekday, yesterday and off made by hand, with the name of the error where there is one, for 40 seeded lists of counts with the days on which each check fires, for the names of 18 days, and what Python makes of 18 texts for the start of the counts; the test of the animation holds its port of the functions against this file.', 'sha256': sha('checking.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the 42 days its name, its count, what each check expects of it and whether each check fires; the days on which each check fires; then the last week of the practice variation with the days on which both versions fire, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SameWeekdayViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Six weeks of counts stand as bars, a week after a week. In red, as shipped, a mark comes under every day that has fewer than 70 in 100 of the day before: six Saturdays, and not the Monday that lost half its tickets. In green, the rule: the five Mondays before light up, a line shows what they make the rule expect and a broken line its limit, and the Monday ends under it and gets a mark. The last Saturday, held the same way, ends above its limit. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/sameWeekdayModel.js, a JavaScript port of yesterday, same_weekday, off, alerts and named, and of both versions of off of the practice variation, that really runs both checks on the counts of python/fixtures/counts.json. tests/check-a-daily-count-against-the-same-weekday-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/checking.json for other inputs, and checks what is drawn at every sampled moment.',
  'check': 'trace-fixture',
 }],
}
tests = []
for name in ('test_lesson.py', 'test_measurements.py'):
    tests += re.findall(r'^    def (test_\w+)', (root / 'python' / 'tests' / name).read_text(encoding='utf-8'), re.M)
cited = [c['function'] for c in doc['checks']]
assert sorted(tests) == sorted(cited), (set(tests) ^ set(cited))
assert len(set(tests)) == len(tests) == len(doc['checks'])
assert len({c['id'] for c in doc['checks']}) == len(doc['checks'])
assert {c['kind'] for c in doc['checks']} == {'correctness', 'failure', 'evaluation'}
assert all(v['check'] in {c['id'] for c in doc['checks']} for v in doc['visuals']), 'each visual cites a declared check'
assert doc['visuals'][0]['check'] == 'trace-fixture'
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
