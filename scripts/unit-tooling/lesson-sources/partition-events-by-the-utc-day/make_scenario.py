"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/partition-events-by-the-utc-day')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_events_from_servers_with_several_offsets',
  'The input is twelve events with twelve different timestamps: four that end in +01:00, two in -05:00, two in +09:00, one in Z, one in +00:00, one without an offset, and one in another format.'),
 ('python-constructs', 'correctness', L, 'test_a_timestamp_becomes_a_moment_and_a_moment_can_be_moved_to_another_clock',
  'A slice gives the first ten characters; fromisoformat reads a timestamp with its offset, a Z as UTC, and a text without an offset as a time that belongs to no clock, and raises ValueError for another format; astimezone gives the same moment on another clock; a time with a clock and one without cannot be compared; and pairs sort by their first part and then by their second.'),
 ('shipped-first-ten', 'failure', L, 'test_what_shipped_takes_the_first_ten_characters_whatever_they_are',
  'day_shipped gives the first ten characters of each timestamp, a date for eleven of the events and 03/04/2026 for the one in another format.'),
 ('moment', 'correctness', L, 'test_moment_gives_the_time_in_utc_or_the_reason_why_there_is_none',
  'moment gives the time in UTC for the ten timestamps with an offset, the same moment for two texts that name one, and nothing with a reason for the others: no offset for a time or a date without one, and not a timestamp for another format, an empty text, or a sixtieth second.'),
 ('counting-seconds', 'correctness', L, 'test_the_day_is_the_one_that_counting_seconds_gives',
  'For the ten events with a moment and six more timestamps near the ends of days and months, the day in UTC is the one found another way, by counting the seconds from the start of the year on the digits of the text.'),
 ('partition', 'correctness', L, 'test_partition_gives_the_events_of_each_day_in_the_order_of_time',
  'partition gives three days with their events in the order of time, whatever order the events come in, two events at one moment in the order of their ids, and the two events without a moment set aside with their reasons; every event is in one day or set aside.'),
 ('moved', 'failure', L, 'test_six_events_are_in_another_day_than_as_shipped',
  'Six of the ten events with a moment are in another day than as shipped; as shipped there are four files, one of them named 03/04/2026; and the order of the texts in a day is not the order of time.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A time without an offset is set aside however complete it looks; an offset may be written without its colon; and the day is the day in UTC, so an event at half past midnight on a clock one hour ahead belongs to the day before.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'partition does not change the events, and every call builds new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says the day nine hours ahead came out as the day in UTC, and writes nothing to stderr; as shipped, the days are those of the worked example whatever the hours.'),
 ('starter-catches-ahead-only', 'failure', L, 'test_starter_check_catches_a_version_that_only_looks_ahead',
  'A version whose clock is always ahead of UTC is caught by the second check, with a clock five hours behind.'),
 ('starter-catches-zero', 'failure', L, 'test_starter_check_catches_a_version_that_takes_no_hours_for_nine',
  'A version that takes zero hours for no value, and puts nine in their place, is caught by the third check.'),
 ('starter-catches-half-hour', 'failure', L, 'test_starter_check_catches_a_version_that_drops_the_half_hour',
  'A version that keeps whole hours only is caught by the last check, with a clock five and a half hours ahead.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which adds the hours to the moment and takes the date, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-day-at', 'correctness', L, 'test_answer_gives_the_day_on_a_clock_that_is_some_hours_ahead',
  'day_at gives the day on a clock ahead of UTC, behind it, level with it, and a half hour off; nine hours ahead the ten events fall into two days, six and four; with no hours it is the worked example; and for six offsets every day is the one that counting seconds gives.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the events and the moment of the worked solution, and the starter gives the day in UTC.'),
 ('events-fixture', 'correctness', L, 'test_events_fixture_is_the_lesson_input',
  'events.json, which the animation runs on, holds exactly the twelve events that solution.py defines, with the hours of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every event with its timestamp, its day as shipped, and its moment in UTC or the reason why it has none; the files of each way; the number of events in another day; and the practice variation.'),
 ('simulated-month', 'evaluation', M, 'test_the_month_is_30000_events_from_servers_with_six_offsets',
  'The measurement is a seeded month of 30,000 events from servers with six offsets, of which 29,539 are written with their offset.'),
 ('simulated-oracle', 'correctness', M, 'test_every_day_is_the_one_that_counting_seconds_gives',
  'For all 29,539 events with a moment the day in UTC is the one that counting seconds gives, only the events written without an offset or in another format are set aside, and for 3,000 of them the practice answer agrees on a clock with one of six offsets.'),
 ('simulated-rule', 'evaluation', M, 'test_the_rule_makes_30_files_and_sets_461_events_aside',
  'The rule makes 30 files, from the second to the thirty-first of March, each in the order of time, and sets aside 306 events without an offset and 155 in another format.'),
 ('simulated-shipped', 'evaluation', M, 'test_what_shipped_makes_62_files_and_puts_a_fifth_of_the_events_in_another_day',
  'What shipped makes 62 files, 30 of them named after a timestamp in another format, and puts 5,620 of 29,539 events, 19.0 percent, in another day than their moment: none of those stamped in UTC, 4.2 percent one hour ahead, 20.5 percent five hours behind, 23.4 percent five and a half hours ahead, 33.5 percent eight hours behind, and 37.1 percent nine hours ahead.'),
 ('simulated-counts-and-order', 'evaluation', M, 'test_the_daily_counts_hide_it_and_the_order_shows_it',
  'The count of a day as shipped is off by 15.4 events of 987.2 on average; and of 29,509 pairs of events that follow each other in time within a day, the texts of 11,992 are in the other order.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_events_of_the_lesson_in_numbers',
  'For the twelve events of the lesson: three files and two events set aside with the rule, four files as shipped, and two days on a clock nine hours ahead.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'partition-events-by-the-utc-day',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s pipeline writes one file of conversations for each day, and the day was the first ten characters of the timestamp. The timestamps come from servers in three regions, each with its own offset from UTC. An event at 23:40 in New York is 04:40 on the next day in UTC, and it went into the file of the day before. The files of two days overlapped in time, the job that closes a day missed events that were still arriving, and one timestamp in another format made a file of its own.',
  'request': 'A worked Python example of one action: partition(events), which gives the events of each UTC day in the order of time and the events that are set aside with their reasons; with moment, which reads a timestamp as a time in UTC or gives the reason why it names none; beside day_shipped, what shipped; with the exact output for twelve events and one practice variation, the day on a clock some hours ahead of UTC.',
  'inputs': [
   'EVENTS, written inline in solution.py: twelve pairs of an id and a timestamp as it was written, with five kinds of offset, one without an offset, and one in another format',
   'The practice variation adds OFFICE, the hours that the clock of an office is ahead of UTC',
  ],
  'outputs': [
   'day_shipped returns the first ten characters; moment returns a time in UTC and None, or None and a reason (no offset, or not a timestamp); partition returns a dictionary from each day to the ids of its events in the order of time, and a list of (id, reason) pairs',
   'python solution.py prints a row for each event with its timestamp, its day as shipped, its moment in UTC, and its day or the reason why it is set aside; the four files as shipped and the three by the day in UTC; that 2 events are set aside and 6 are in another day than as shipped; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the two days on a clock nine hours ahead of UTC with their events, and OK',
  ],
  'constraints': [
   'Standard library only, Python 3.11 or newer; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A timestamp without an offset is never taken for UTC or for any other clock: it is set aside with its reason; every event is in exactly one day or set aside; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same events',
   'Ordinary Python only: from and import, a slice of a text, datetime.fromisoformat, try and except, is None, astimezone, date and isoformat, setdefault with append, pairs that sort themselves, sorted on a dictionary, strftime, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each event, the files of each way, the two counts, and OK',
   'Every day equals the one found another way, by counting seconds from the start of the year on the digits of the text, for the lesson and for a seeded month of 30,000 events',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded month: 62 files where there are 30 days, and 19 percent of the events in another day than their moment, from none for a server in UTC to 37 percent for one nine hours ahead',
  ],
 },
 'python': {'package': 'utc_days', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/events.json', 'description': 'The twelve events exactly as solution.py defines them, with the hours of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('events.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every event with its timestamp, its day as shipped, and its moment in UTC or the reason why it has none; the files of each way; the number of events in another day; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/UtcDaysViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve events appear in rows with their ids and their timestamps as written: the ten with a moment in the order of time, and the two without at the bottom. A clock of UTC is drawn beside them, from the evening of the third of March to the morning of the fifth, with a white line at each of the two midnights and the name of each day above. A dot appears in each of the ten rows at the moment of the event, in the color of its day in UTC, so that the dots run down to the right and change color at the lines. Then a box with the day as shipped is written beside each row, in the color of that day, and six boxes get a red outline because the text names another day than the moment; the box of the timestamp in another format is red. Then a box with the day in UTC is written, and the two rows without a moment get their reason. Lines at the bottom give the files of each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/utcDaysModel.js, a JavaScript port of day_shipped, moment, partition, and the practice answer\'s day_at, that runs on python/fixtures/events.json. The port reads the forms of timestamp that the lesson uses, so tests/partition-events-by-the-utc-day-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for four clocks every day is the one that counting seconds on the digits of the text gives. The test also asserts that every event with a moment is a dot at its minute in UTC and in the color of its day, that a dot stands left of a midnight line exactly when its day is before that midnight, that the boxes beside each row hold the day as shipped and the day in UTC with a red outline exactly where the two differ, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
