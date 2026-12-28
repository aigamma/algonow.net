"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/count-again-the-days-that-late-records-touch')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_tickets_of_four_days_and_four_of_them_late',
  'The input is twelve tickets with twelve different names, written on days 1 to 4; four of them arrive one to three days late, all from the mobile app; the job runs on the nights 1 to 5.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A set holds each day once and sorted gives the days in order; a chained comparison selects what lies after one night and up to another; get with a default adds to a total; a copy of a dictionary changes without the first one changing; range with max stops at day 1.'),
 ('store-and-count', 'correctness', L, 'test_the_store_of_a_night_holds_what_has_arrived_and_count_counts_one_day_of_it',
  'arrived_by returns the tickets that have arrived by the end of a night (2, 5, 8, 11, and 12 on the five nights), and count the tickets of one day in a store: day 1 has two on its own night, three a night later, and four on night 4.'),
 ('shipped-loses-late', 'failure', L, 'test_as_shipped_every_day_is_counted_once_and_the_late_tickets_are_in_no_total',
  'As shipped every night counts its own day, so each day has a total of two and 8 of 12 tickets are in a total; the 4 late ones are in none.'),
 ('rule', 'correctness', L, 'test_by_the_rule_every_day_that_arrivals_touch_is_counted_again',
  'With the rule the nights count days 1; 1 and 2; 2 and 3; 1 and 4; and 3: 8 counts of a day, and the totals after each night are the ones on the page, ending at 4, 3, 3, and 2; a night without arrivals counts nothing.'),
 ('rule-another-way', 'correctness', L, 'test_the_rule_gives_the_totals_of_everything_that_has_arrived',
  'On 60 seeded streams, with nights that are skipped and tickets in any order, the totals of the rule after every night equal totals made another way, in one pass over everything that has arrived.'),
 ('second-run', 'failure', L, 'test_a_second_run_of_a_night_changes_nothing_with_the_rule_and_counts_twice_by_adding',
  'A second run of night 4 leaves the totals of the rule as they are and adds the three arrivals of that night again by adding: 15 tickets in the totals where there are 12; a run of any stretch of nights again, on the store of today or of that night, changes nothing with the rule.'),
 ('skipped-night', 'failure', L, 'test_a_night_that_is_skipped',
  'When night 4 does not run, day 4 has no total at all as shipped; with the rule night 5 asks what arrived since night 3, counts days 1, 3, and 4, and the totals are the truth.'),
 ('adding-once', 'correctness', L, 'test_by_adding_is_right_when_every_night_runs_once',
  'By adding, the totals are the truth when every night runs once, and one is added to what is there.'),
 ('run-and-named', 'correctness', L, 'test_run_remembers_the_last_night_and_named_puts_days_into_words',
  'run hands each night the store of that night and the night of the run before, and returns the totals and the days each night counted; named writes day 3, days 1, 4.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets, the nights, and a store as they are, and a store is a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the practice file is the job that shipped.'),
 ('starter-catches-day-zero', 'failure', L, 'test_starter_check_catches_a_version_that_counts_days_before_the_first',
  'A version without max is caught by the second check: night 2 would count a day 0.'),
 ('starter-catches-adding', 'failure', L, 'test_starter_check_catches_a_version_that_adds_to_a_total',
  'A version that adds the new count to the old total is caught by the third check.'),
 ('starter-catches-forgetting', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_the_days_further_back',
  'A version that empties the dictionary first is caught by the last check: a day further back keeps its total.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a while loop that walks back from the night, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-look-back', 'correctness', L, 'test_answer_counts_the_last_days_again_and_misses_what_comes_later',
  'The answer counts the day that has just ended and the two days before it, never a day before day 1, and writes each total over; on the lesson tickets 11 of 12 are in a total with 12 counts of a day, and on 30 seeded streams exactly the tickets more than two days late are in no total.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the tickets, the nights, the store, and the count of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, on which the animation runs the jobs, holds exactly the tickets, the nights, and the look back that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each of the three jobs what every night counted and the totals after it, the late tickets and their source, a second run of one night, a night that is skipped, and the practice variation.'),
 ('seeded-stream', 'evaluation', M, 'test_the_stream_is_12194_seeded_tickets_of_60_days',
  'The seeded stream is 12,194 tickets on 60 days, 150 to 250 a day, 35.3 percent of them mobile; 1,260 are late: 749 by a day, 234 by two, 146 by three, and 131 by 4 to 14 days; a web ticket is never late.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_1260_tickets_are_in_no_total_and_all_of_them_are_mobile',
  'As shipped 1,260 tickets, 10.33 percent, are in no total, all of them mobile; mobile tickets are 27.8 percent of the totals where 35.3 is true, and the worst day is short by 15.1 percent.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_every_ticket_is_in_its_total_with_356_counts_of_a_day',
  'With the rule the totals are the truth, with 356 counts of a day in 74 nights: 4.8 a night, 8 at most, none on 4 nights, and 72,588 tickets read.'),
 ('seeded-adding', 'failure', M, 'test_by_adding_a_night_that_runs_twice_counts_196_tickets_twice',
  'By adding, the totals are the truth when every night runs once; night 30 a second time adds its 196 arrivals again, to 6 days; with the rule nothing changes.'),
 ('seeded-look-back', 'evaluation', M, 'test_a_fixed_look_back_needs_14_days_to_miss_nothing',
  'A look back of 1, 2, 3, 7, and 14 days misses 4.19, 2.27, 1.07, 0.71, and 0 percent of the tickets; the one that misses nothing reads 182,910 tickets, of which the rule reads 40 percent.'),
 ('seeded-settling', 'evaluation', M, 'test_a_total_is_within_about_one_percent_of_final_after_three_days',
  'On its own night a total holds 89.68 percent of its tickets in the mean; one, two, three, and seven days later 95.82, 97.72, 98.91, and 99.28 percent.'),
 ('seeded-skipped', 'failure', M, 'test_three_nights_that_are_skipped',
  'When three nights are skipped, three days have no total at all as shipped and 1,877 tickets are in none; with the rule the totals are the truth.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_job_misses_what_comes_more_than_two_days_late',
  'The practice job, a look back of two days, leaves exactly the 277 tickets that come more than two days late in no total, with 219 counts of a day.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'count-again-the-days-that-late-records-touch',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit counts its support tickets by the day they were written, for a dashboard and for the training set of each day. A job runs every night and counts the day that has just ended. A ticket from the mobile app can arrive a day or three days after it was written, because the phone was offline. The job as shipped counted each day once, on its own night, and never looked at it again, so every late ticket was in the store and in no total, and the totals had fewer mobile tickets than there were.',
  'request': 'A worked Python example of one action: night_by_the_rule, a job for one night that asks what arrived since its last run, counts again every day those arrivals touch, and writes each total over; beside night_as_shipped and night_by_adding, with the store of a night, a count, and run; the exact output for twelve tickets and five nights, and one practice variation that counts the last two days again every night.',
  'inputs': [
   'TICKETS and NIGHTS, written inline in solution.py: twelve tickets, each with its name, the day it was written, the day it arrived, and its source, and the five nights on which the job runs',
   'Days are whole numbers; no clock and no store outside the file. The practice variation has the same tickets and nights',
  ],
  'outputs': [
   'A job for one night changes the dictionary of totals it is handed and returns the days it counted; run returns the totals by day and the days that each night counted',
   'python solution.py prints what each night counts as shipped and with the rule, the totals of all three jobs, the two results, what a second run of a night and a skipped night do, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints how many tickets are in a total with a look back of two days, how often a day was counted, the ticket that is in no total, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A job is handed the store of its night, the tickets that have arrived, so that it cannot see a ticket before it arrives; a second run of a night on the store of a later day is safe with the rule',
   'What shipped and the tempting fix by adding are kept in the file, so that all three jobs can be run on the same tickets',
   'Ordinary Python only: a list of tuples with four names in the line of a loop, a function that changes the dictionary it is handed, a set and sorted, a chained comparison, a total written over or added to with get, a function handed over as a value, one of two returned values by its place, a copy of a dictionary, zip over three lists, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both tables, the four result lines, and OK',
   'The totals of the rule equal totals made another way on seeded streams, with nights that are skipped and tickets in any order; a run of any night again changes nothing',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded stream of 12,194 tickets, 10.3 percent are in no total as shipped and none with the rule, at 4.8 counts of a day a night; the limits are measured too: a total holds 89.7 percent of its tickets on its own night, and a look back needs 14 days to miss nothing',
  ],
 },
 'python': {'package': 'late_records', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The twelve tickets, the five nights, and the look back of the practice variation exactly as the files define them; the animation runs the jobs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the three jobs what every night counted and the totals after it, with the late tickets and their source, a second run of one night, a night that is skipped, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LateRecordsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two grids stand side by side, each with a row for every day and a column for every night, and a square for each of the twelve tickets in the row of the day it was written and the column of the night it arrived. In the left grid the job as shipped runs night by night: each night fills the squares that stand on the night of their own day, the total of that day appears beside its row, and a list under the grid says what each night counted. Then the four squares that stand further right get a red frame, and the totals that are short turn red. In the right grid the job with the rule runs night by night: each night fills the squares that have arrived, and the total of every day they touch is written over, until every total is the number of its tickets. Two lines tell what a second run of a night and a skipped night do, the practice variation frames the one ticket that a look back of two days misses, and lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/lateRecordsModel.js, a JavaScript port of arrived_by, count, night_as_shipped, night_by_adding, night_by_the_rule, and run, and of the night_job of the practice answer, that really runs the jobs on python/fixtures/tickets.json. tests/count-again-the-days-that-late-records-touch-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, on 40 seeded streams with nights that are skipped, that the totals of the rule after every night equal totals made another way in the test, and that a second run of a night changes nothing with the rule and adds its arrivals again by adding; five other sets of tickets and nights, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every ticket stands in the row of its day and the column of its night, that a square is filled exactly when its ticket is counted, that the totals beside the rows are the totals after the nights that have run, that the steps come in order, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
