"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/read-a-timestamp-in-the-unit-that-fits-the-window')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_events_of_three_sources_that_write_three_units',
  'Ten events of three sources: stamps with ten digits before the point from the api, thirteen from the web client and sixteen from the export, one stamp of zero, and a last stamp of the api with thirteen digits. The window begins 731 days before a batch of 2 days, and its end is less than a thousand times its start.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'One slash divides and gives a number with a point; two slashes divide and round down, also below zero; a comparison with two signs asks both things; setdefault gives the list under a name and puts an empty one there first; and a number that is no number is in no window.'),
 ('as-seconds', 'correctness', L, 'test_as_seconds_gives_every_stamp_back_as_seconds',
  'as_seconds gives a stamp back unchanged with the word seconds; read that way a stamp in milliseconds lies a thousand times as many days after 1970, and one in microseconds a million times.'),
 ('in-window', 'correctness', L, 'test_in_window_reads_a_stamp_in_the_one_unit_that_puts_it_inside_the_window',
  'in_window gives the seconds and the unit of a stamp in each of the three units; the start of the window is inside it in every unit, and so is the last moment before its end; and for 600 seeded moments written in each unit the unit is the one it was written in, as a count of digits says too.'),
 ('in-window-refuses', 'failure', L, 'test_in_window_refuses_a_stamp_that_no_unit_puts_inside_the_window',
  'Zero, the end of the window and the moment before its start in every unit, a stamp below zero, one of 2001, one of 2049, one in a fourth unit and what is no number raise ValueError with the stamp and the window in the message; a text, nothing and a list raise TypeError.'),
 ('in-window-other-windows', 'failure', L, 'test_in_window_takes_another_window_and_refuses_a_stamp_that_fits_it_in_two_units',
  'A window of one second holds the stamp of that second and an empty window none; in a window so wide that a stamp fits it in two units the stamp is refused; and for 30 stamps in 5 windows a stamp is read exactly when one unit fits.'),
 ('filed', 'correctness', L, 'test_filed_puts_each_event_under_its_day_and_sets_aside_what_is_refused',
  'filed puts each event under its day, a whole number, in the order the events came, and sets aside the ids of the stamps that are refused; a stamp that is no number stops the file with TypeError.'),
 ('moment-told', 'correctness', L, 'test_moment_and_told_put_a_time_into_words',
  'moment gives a date and a time of day in UTC without the part of a second, also on the last day of a February; told gives a stamp with its unit and its moment, or as set aside; a time far outside what a platform can turn into a date stops with an error.'),
 ('counted', 'correctness', L, 'test_counted_tells_the_days_of_the_batch_from_later_and_earlier_days',
  'counted gives the events of the days of the batch, of later days and of earlier days, each with all the events of a day; the first and the last day of the batch count as days of the batch.'),
 ('shipped', 'failure', L, 'test_as_shipped_only_the_three_stamps_in_seconds_are_filed_under_a_day_of_the_batch',
  'As shipped events 1, 4 and 8 are filed under days of the batch; six events are filed under days from 20,454,000 on, which is 56,000 years after 1970, and the zero under the first day of 1970.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_nine_events_are_filed_under_their_day_and_the_zero_is_set_aside',
  'With the rule three stamps are read as seconds, four as milliseconds and two as microseconds; nine events are filed under days 20454 and 20455, the zero is set aside, and the last stamp of the api is read as milliseconds.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the events and the units as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a source with a stamp in seconds and then one in milliseconds, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_keeps_the_unit_of_the_last_stamp_of_each_source',
  'The practice files hold the ten events of the worked example; as shipped the api has the unit of its last stamp and the change of its unit does not show; and both practice files read a stamp as the worked example does, in every window.'),
 ('starter-catches-one-unit', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_one_unit_in_a_list_or_sorts_the_units',
  'A version that keeps the last unit in a list, one that sorts the units and one that keeps them in a set are reported by the first check.'),
 ('starter-catches-again', 'failure', L, 'test_starter_check_catches_a_version_that_puts_a_unit_into_the_list_again',
  'A version that puts a unit into the list every time, and one that leaves it out only when it is the last of the list, are reported by the second check.'),
 ('starter-catches-empty', 'failure', L, 'test_starter_check_catches_a_version_that_gives_a_source_without_a_unit_an_empty_list',
  'A version that makes the list of a source before its stamp is read gives a source without a unit an empty list, and is reported by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Four versions written another way, among them one without setdefault and one that keeps the units as the names of a dictionary, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: 1 source writes more than one unit: api.'),
 ('answer-units', 'evaluation', L, 'test_answer_gives_each_source_its_units_once_in_the_order_in_which_they_came',
  'With the answer each source has its units once, in the order in which they first came, and the sources stand in the order of their first stamp that could be read; a source whose stamps are all refused has no entry.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same events and the same window.'),
 ('seeded-week', 'correctness', M, 'test_the_week_has_20000_events_of_three_sources_that_write_three_units',
  'The seeded week has 20,000 events: 9,920 of the api, 6,043 of the web client and 4,037 of the export; the api writes milliseconds in 4,224 events from the fifth day on; and 168 events have a clock that is wrong.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_week_is_the_same_every_time_and_another_seed_gives_another',
  'The week is the same every time, and another seed gives another.'),
 ('seeded-stamps', 'correctness', M, 'test_a_stamp_is_the_moment_of_its_event_in_the_unit_of_its_source',
  'Every stamp of a right clock is the moment of its event in the unit of its source, to a thousandth of a second, and a clock that was never set writes zero.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_only_the_stamps_in_seconds_are_filed_under_the_day_they_happened',
  'Read as seconds, 5,649 of 20,000 events are filed under the day they happened and 14,351 under another day; none is set aside.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_every_stamp_of_a_right_clock_is_filed_under_its_day_and_three_kinds_of_wrong_clock_are_set_aside',
  'The rule files all 19,832 events with a right clock under their day and sets 126 aside: 71 that were never set, 35 from twenty years back and 20 from far ahead; the 42 from a clock thirty days behind lie inside the window and are filed under a wrong day.'),
 ('seeded-by-size', 'evaluation', M, 'test_a_line_between_seconds_and_milliseconds_misses_the_microseconds',
  'A single line between seconds and milliseconds by the size of the number files 15,831 events under their day; every stamp in microseconds, 4,037 of them, goes wrong.'),
 ('seeded-by-source', 'evaluation', M, 'test_a_table_of_units_by_source_is_right_until_a_source_changes_its_unit',
  'A table that gives each source its unit files 15,645 events under their day: the 4,187 events that the api wrote in milliseconds after its upgrade go wrong; in a week without that change the table is right for all 19,832.'),
 ('seeded-by-digits', 'evaluation', M, 'test_counting_the_digits_finds_the_units_of_the_rule_and_sets_nothing_aside',
  'A count of digits gives the unit of the rule for every one of the 19,874 stamps that the rule reads, and sets nothing aside, so all 168 stamps of a wrong clock are filed under a wrong day.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_on_two_seeded_days_the_api_is_the_one_source_with_two_units',
  'On the first two days of the seeded week, 5,660 events in the order of time, every source has one unit; with the 1,369 stamps of the api on the second day written in milliseconds the answer gives the api both units, and as shipped it has only the last.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'The 3 of 10 events as shipped and the 9 with the rule; days 20454 and 20455; the six days far ahead and day 0; three stamps in seconds, four in milliseconds and two in microseconds; and a window of two years.'),
 ('events-fixture', 'correctness', M, 'test_events_fixture_is_the_lesson_input',
  'python/fixtures/events.json is the window, the units and the ten events of the worked example and the events of the practice files, with a stamp without a part of a second written without a point.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each event its stamp, its day as shipped and how the rule reads it; the days of the batch and the counts each way; and the units of each source by both versions of the practice variation.'),
 ('stamps-fixture', 'correctness', M, 'test_stamps_fixture_is_what_the_lesson_files_give_for_other_stamps',
  'python/fixtures/stamps.json holds what the lesson files give for 30 stamps made by hand in the window of the lesson and in 5 other windows, for 5 lists of them filed each way, and for 12 moments; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'read-a-timestamp-in-the-unit-that-fits-the-window',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit files every event of its assistant under the day it happened. The events come from three places: the service writes the time in seconds, the web client in milliseconds, and the export of the warehouse in microseconds. Each stamp is a plain number counted from the first moment of 1970, and the pipeline that shipped read every one as seconds. The events of the service were filed right; the others went under days millions of days away, in files that no report opens.',
  'request': 'A worked Python example of one action: read a stamp in the one unit that puts it inside a window, from the launch of the product to the end of the batch, and set aside a stamp that no unit puts there. With the pipeline that shipped, every stamp as seconds, beside it on the same ten events, the exact output, and one practice variation that gives each source a list of the units that it wrote.',
  'inputs': [
   'EVENTS, written inline in solution.py: ten events, each an id, a source and a stamp as it was written',
   'START, BATCH and END: the window in seconds, and where its batch of two days begins; UNITS: the three units, each with how many of it make a second; DAY: the seconds of a day',
   'No files, no network and no clock: the events and the window are in the file',
  ],
  'outputs': [
   'as_seconds returns the reading that shipped and in_window the reading of the rule, each as the seconds and the name of the unit; filed returns the ids of each day and the ids that were set aside; moment returns a date and a time in UTC, told a stamp in words, and counted the events of the batch, of later days and of earlier days',
   'python solution.py prints for each event its stamp, the day it is filed under as shipped, and its unit and moment with the rule; then the days of the batch, how many events each way files under them, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the units of each source, how many sources write more than one unit, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A stamp that no unit puts inside the window, or more than one, stops with ValueError and is set aside by filed; a stamp that is no number stops with TypeError; the events that are handed in are not changed by the functions',
   'What shipped is in the file as as_seconds, and is run on the same events',
   'Ordinary Python only: a tuple of pairs taken apart in a for line, a division with one slash and with two, a comparison that asks two things at once, raise with a message, a pair returned and taken apart, default arguments, try and except with continue, a dictionary of lists with setdefault, a function handed over as a value, datetime.fromtimestamp with a time zone and strftime, widths in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 3 of 10 events are filed under a day of the batch, and with the rule 9, with the zero set aside',
   'For 600 seeded moments written in each of the three units the rule reads the unit they were written in, and for 30 stamps in 5 windows a stamp is read exactly when one unit fits',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; four versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded week of 20,000 events 14,351 are filed under a wrong day as shipped; the rule files all 19,832 events with a right clock under their day and sets 126 of 168 stamps of a wrong clock aside; the rivals are measured too: a line between seconds and milliseconds, a table of units by source, and a count of digits',
  ],
 },
 'python': {'package': 'stamp_units', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/events.json', 'description': 'The seconds of a day, the window and the start of its batch, the three units, the ten events exactly as the file defines them, and the events of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('events.json')},
  {'path': 'python/fixtures/stamps.json', 'description': 'What the lesson files give for 30 stamps made by hand: the day as shipped, the reading of the rule in the window of the lesson and in 5 other windows, and what is told; for 5 lists of them how they are filed and counted each way and the units of each source by both versions of the practice variation; and 12 moments; the test of the animation holds its port of the functions against this file.', 'sha256': sha('stamps.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the ten events its stamp, the day it is filed under as shipped and how the rule reads it; the days of the batch and how many events each way files under them, later and earlier; then the units of each source by both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StampUnitsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each event has a line: its id, its source, and its stamp as it was written. In red, as shipped, every stamp is read as seconds: a column shows the day each event is filed under, in red with a red box when it is no day of the batch. Under the events stand the first moment of the batch in the three units and the window of the rule. In green, the rule: for each stamp its unit, its moment and its day, with a green box, and the zero is set aside. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/stampUnitsModel.js, a JavaScript port of as_seconds, in_window, filed, moment, told and counted, and of the units_of of both practice files, that really reads the stamps of python/fixtures/events.json both ways. tests/read-a-timestamp-in-the-unit-that-fits-the-window-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/stamps.json for other stamps, and checks what is drawn at every sampled moment.',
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
