"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/scale-down-only-after-the-load-has-stayed-low')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_four_minutes_of_a_load_that_wobbles',
  'The input is 24 minutes with 529 requests, from 11 to 35 in a minute, a capacity of 10 requests a minute, 2 minutes to load, a window of 5 minutes, and 3 replicas at the start; the number of replicas that the load wants changes 15 times.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number repeats it; one list is added to another; a slice that would begin before the list begins at its start; max of a slice; enumerate gives the place with the value; math.ceil rounds up; a number in three places is pushed to the right; and row writes a label in ten places and every number in three.'),
 ('wanted', 'correctness', L, 'test_wanted_is_the_load_divided_by_what_one_replica_answers_rounded_up',
  'wanted returns 0 replicas for no requests, 1 for 1 to 10, 2 for 11 to 20, and 4 for 35, as a whole number.'),
 ('as-shipped-plan', 'correctness', L, 'test_as_shipped_the_plan_for_a_minute_is_what_the_minute_before_needed',
  'as_shipped gives the first minute the replicas that were there and every later minute what the minute before needed, so the load of the last minute plans nothing; on the load of the lesson the plan changes 15 times.'),
 ('rule-plan', 'correctness', L, 'test_by_the_rule_the_plan_is_the_most_wanted_in_the_window_before',
  'by_the_rule holds the plan up for as many minutes after a busy minute as the window is long, and no longer; with a window of 1 it is the plan that shipped; on the load of the lesson it changes twice, up at minute 2 and down at minute 21; on 60 seeded loads it equals a plan made another way, is never under what the minute before needed, and a longer window never plans fewer replicas; the trace on the page is that of the function.'),
 ('run', 'correctness', L, 'test_run_plays_a_plan_against_the_load',
  'run makes a new replica answer two minutes after its start, pays for a replica that is stopped while it loads, stops the newest replicas first, and makes a replica that is stopped and wanted again load again; on 60 seeded plans it equals a play made another way, with never more replicas ready than planned.'),
 ('shipped-never-ready', 'failure', L, 'test_as_shipped_the_fourth_replica_is_never_ready',
  'As shipped there are 9 starts and never more than 3 replicas ready, though the plan says 4 in seven minutes: 49 of 529 requests are turned away, in 8 minutes, for 69 replica minutes; a replica that needed no time to load would still be a minute late, 39 requests.'),
 ('rule-one-start', 'correctness', L, 'test_with_the_rule_one_start_serves_the_whole_busy_spell',
  'With the rule there is 1 start, the fourth replica is ready from minute 4 on, 4 requests are turned away while it loads and none after, and 88 replica minutes are paid.'),
 ('window-trade', 'evaluation', L, 'test_a_longer_window_trades_replica_minutes_for_starts',
  'On the load of the lesson, windows of 1, 2, and 3 minutes give 9, 4, and 1 starts with 49, 28, and 4 requests turned away; from 3 minutes on every minute more costs 2 replica minutes and gains nothing.'),
 ('ramp', 'failure', L, 'test_on_a_load_that_rises_and_falls_once_the_rule_only_costs',
  'On a load that rises and falls once, both plans are the same on the way up and turn away 60 requests; on the way down the rule holds each replica longer, 74 replica minutes where what shipped pays 62.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the list of the load and the list of the plan as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped its wanted is the one of the worked example and its floor is not used.'),
 ('starter-catches-added-floor', 'failure', L, 'test_starter_check_catches_a_version_that_adds_the_floor',
  'A version that adds the floor to the count passes the first check and is caught by the second: 4 replicas where 3 are needed.'),
 ('starter-catches-floor-in-empty-minute', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_floor_only_in_an_empty_minute',
  'A version that keeps the floor only in a minute without requests is caught by the third check, and so are a version with a floor of 1 whatever the caller says and a version that puts the floor on the requests.'),
 ('starter-catches-zero-as-unset', 'failure', L, 'test_starter_check_catches_a_version_that_takes_a_floor_of_zero_for_no_floor',
  'A version that writes least or 1 takes a floor of 0 for no floor at all, and is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with an if in place of max, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-floor', 'correctness', L, 'test_answer_never_wants_fewer_replicas_than_the_floor',
  'The answer wants 2, 1, 1, 1, 1, 1, and 2 replicas for the night, 2 in every minute with a floor of 2, and what the worked example wants with a floor of 0; on 200 seeded cases it is the larger of the floor and the count; played as shipped, the night without a floor turns away 22 requests and with a floor of 1 it turns away 5.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the capacity of the worked example.'),
 ('loads-fixture', 'correctness', L, 'test_loads_fixture_is_the_lesson_input',
  'loads.json, on which the animation plays its plans, holds exactly the load, the capacity, the loading time, the window, and the replicas at the start that the files define, with the night of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: what the load wants, each plan with the replicas that are ready and the requests turned away in every minute and with its totals, the minute at which the plan of the rule falls, and the practice variation.'),
 ('seeded-day', 'evaluation', M, 'test_the_day_is_1440_seeded_minutes_with_88267_requests',
  'The seeded day has 1,440 minutes and 88,267 requests, from 16 to 187 in a minute; it wants 2 to 19 replicas, what it wants changes 850 times, and a scaler that knew every minute ahead would pay 9,478 replica minutes.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_603_starts_and_one_request_in_ten_turned_away',
  'As shipped there are 603 starts, and 8,398 requests are turned away, 9.51 percent, in 802 of the 1,440 minutes, for 9,479 replica minutes.'),
 ('seeded-rule', 'evaluation', M, 'test_with_a_window_of_ten_minutes_46_starts_and_under_one_request_in_a_hundred',
  'With a window of 10 minutes there are 46 starts and 628 requests turned away, 0.71 percent, in 49 minutes, for 11,131 replica minutes, 17.4 percent more.'),
 ('seeded-windows', 'evaluation', M, 'test_every_minute_of_window_buys_fewer_starts_for_more_replica_minutes',
  'Windows of 1, 2, 3, 5, 10, 15, 30, and 60 minutes give 603, 336, 209, 100, 46, 35, 25, and 25 starts and 8,398 down to 380 requests turned away; from 30 to 60 minutes nothing is gained and 750 replica minutes are paid.'),
 ('seeded-margin', 'evaluation', M, 'test_a_margin_on_what_shipped_costs_more_and_turns_more_away',
  'Planning for a fifth more load than there is, without a window, gives 683 starts, 1,994 requests turned away, and 11,291 replica minutes, where the window of 10 minutes gives 46, 628, and 11,131.'),
 ('seeded-peak', 'evaluation', M, 'test_always_the_peak_turns_nothing_away_and_costs_nearly_three_times_as_much',
  'Always running the 19 replicas of the peak turns nothing away and costs 27,360 replica minutes, 2.89 times what shipped.'),
 ('seeded-smooth', 'failure', M, 'test_on_a_smooth_load_the_window_buys_nothing',
  'On a day without wobble or bursts both plans have 8 starts and turn away 32 requests, and the window costs 72 replica minutes; the more the load wobbles, the more the window gains and costs.'),
 ('seeded-not-faster', 'failure', M, 'test_the_rule_does_not_make_a_start_faster',
  'With the window of 10 minutes, a replica that loads for 10 minutes turns away 1,596 requests where one that loads at once turns away 265; another seeded day gives 630 starts and 9,332 requests as shipped, and 74 and 1,489 with the window.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'scale-down-only-after-the-load-has-stayed-low',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s model runs on replicas that each answer 10 requests a minute, and a new replica loads its model for 2 minutes before it answers anything. The autoscaler that shipped set the number of replicas each minute to what the minute before had needed. The load wobbles from minute to minute, so the scaler stopped a replica in every dip and started one again a minute later. A replica that is loading answers nothing, and the fourth replica was never ready when it was needed: 9 starts in 24 minutes, and 49 of 529 requests turned away.',
  'request': 'A worked Python example of one action: by_the_rule, a plan that rises at once and falls only after the load has stayed low for a whole window, since the plan for a minute is the highest number of replicas wanted in the window before it; with wanted, as_shipped, and run, which plays a plan against the load, the exact output for 24 minutes of load, and one practice variation for a floor under the number of replicas.',
  'inputs': [
   'CAPACITY, WARMUP, WINDOW, START, and LOADS, written inline in solution.py: the requests a minute that one replica answers, the minutes a new replica loads, the window in minutes, the replicas that are ready at minute 0, and the requests of 24 minutes',
   'The load is given; no model is run in the lesson file. The practice variation has the same capacity and a night of seven minutes',
  ],
  'outputs': [
   'wanted returns a number of replicas; as_shipped and by_the_rule return a plan, one number of replicas for every minute; run returns the replicas that are ready in each minute, the requests turned away in it, the starts, and the replica minutes paid for',
   'python solution.py prints the minutes, their requests, and the replicas that each wants, then for each plan the plan, the replicas that are ready, and the requests turned away, minute by minute, with its totals, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the replicas wanted for a night without and with a floor, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Time is whole minutes; a request that no ready replica can take in its minute is turned away and not kept in a line; the scaler sees the load of the minute that has ended',
   'What shipped is in the file as as_shipped, and it is the rule with a window of 1; run is one function for both plans, so that they are played the same way',
   'Ordinary Python only: a list times a number, a slice that leaves out the last, max of a slice that cannot begin before zero, enumerate, one list added to another, a list cut short with a slice, a count kept in a loop, four values from one function, a number in three places, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both plans minute by minute, their totals, and OK',
   'Both plans and the play of a plan equal ones made another way on seeded loads; the plan of the rule is never under what the minute before needed, and a longer window never plans fewer replicas',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded day of 1,440 minutes the plan that shipped has 603 starts and turns away 9.51 percent of the requests, and a window of 10 minutes has 46 starts and turns away 0.71 percent for 17.4 percent more replica minutes; the limits are measured too: on a smooth load the window buys nothing, and it does not make a start faster',
  ],
 },
 'python': {'package': 'steady_scale', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/loads.json', 'description': 'The requests of the 24 minutes, the capacity, the loading time, the window, and the replicas at the start exactly as the files define them, with the night and the floor of the practice variation; the animation plays its plans on this copy and a Python test pins it to the files.', 'sha256': sha('loads.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What the load wants, each plan with the replicas that are ready and the requests turned away in every minute and with its totals, the minute at which the plan of the rule falls, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SteadyScaleViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The 24 minutes of load are drawn as bars in a chart with lines across for what one, two, three, and four replicas can answer. The plan that shipped is drawn over them as a thin line of steps that jumps up and down with the minute before; then the replicas that are ready are drawn as a thick red line that never rises above three, and the part of every bar that no ready replica could take turns red. The totals appear to the right: 9 starts, 49 requests turned away, 69 replica minutes. A second chart appears below with the same bars: the plan of the rule rises to four at minute 2 and holds, and the replicas that are ready follow as a thick green line, two minutes later, with red only in minutes 1 and 3. Its totals appear under the first: 1 start, 4 requests, 88 replica minutes. A mark over minutes 16 to 20 shows the five quiet minutes after which the plan of the rule falls. For the practice variation a small chart of a night is drawn: the replicas wanted fall to none in three empty minutes, and with a floor they stay at one. Lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/steadyScaleModel.js, a JavaScript port of wanted, as_shipped, by_the_rule, and run, and of the wanted of the practice answer, that really plays both plans on python/fixtures/loads.json. tests/scale-down-only-after-the-load-has-stayed-low-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, on 60 seeded loads, that both plans and the play of a plan equal ones made another way in the test, that the plan of the rule is never under what the minute before needed, and that a longer window never plans fewer replicas; six other inputs, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every bar is as high as its requests, that the thin and the thick line run through the plan and the ready replicas of the trace, that a red part stands exactly where a drawn minute turned requests away and ends at the thick line, that the mark of the quiet minutes spans the window before the fall, that the steps come in order, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
