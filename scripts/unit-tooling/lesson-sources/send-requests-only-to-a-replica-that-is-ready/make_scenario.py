"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/send-requests-only-to-a-replica-that-is-ready')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_rolling_restart_of_three_replicas',
  'The input is a rolling restart of three replicas over 180 seconds: each is between two processes for 5 seconds and then loads its model for 45, and a restart begins only when the replica before it has its model loaded.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A set keeps each second once and update adds several at a time; a list zipped with its own tail gives each stretch; the rest of a division takes turns; an empty list counts as false; a function is handed over as a value and called later.'),
 ('two-questions', 'correctness', L, 'test_alive_and_ready_are_two_different_questions',
  'Before its restart a replica is alive and ready, between two processes neither, while the model loads alive and not ready, and then both; for every replica in every second both answers equal the state of the replica, and a replica that is ready is alive.'),
 ('serving', 'correctness', L, 'test_serving_gives_the_replicas_that_pass_the_check_in_their_order',
  'serving gives the replicas that are alive, or that are ready, in the order of the rollout, for seconds on both sides of every change; any function of the times and the second can be the check.'),
 ('route', 'correctness', L, 'test_route_gives_each_replica_its_turn_and_none_when_there_is_none',
  'route goes round the list of replicas, gives None for an empty list, and over 3,000 requests gives each of three replicas 1,000.'),
 ('shipped-loading', 'failure', L, 'test_as_shipped_every_third_request_goes_to_a_replica_that_is_still_loading',
  'As shipped 45 of 180 requests fail, 15 in each loading stretch and none outside; the requests that fail are the ones whose turn falls on the loading replica; equal to a count made from the states of the replicas for five ranges of seconds.'),
 ('rule-none', 'correctness', L, 'test_by_the_rule_no_request_fails_and_two_replicas_carry_the_load',
  'By the rule no request fails and at least two replicas are ready in every second; for 150 of the 180 seconds two replicas take what three took before.'),
 ('nobody-ready', 'failure', L, 'test_a_request_with_no_replica_to_take_it_fails',
  'In a rollout that restarts the three replicas ten seconds apart, no replica is ready from second 20 to 49: 30 requests fail by the rule and 49 as shipped, and route gives None.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of both printed tables equals the rollout and the counts made from the states of the replicas, for the nine stretches between the ten seconds at which something changes, and the two lines of the result are the ones the page quotes.'),
 ('seeded-rollouts', 'correctness', L, 'test_on_seeded_rollouts_every_count_is_the_one_made_another_way',
  'For 300 seeded rollouts of one to five replicas, some overlapping, both counts equal the ones made from the states, and sending requests only to ready replicas never loses more than sending them to all that are alive.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the rollout as it is, and serving gives a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped a model that takes more than 30 seconds to load is restarted 20 times in 600 seconds and is never ready.'),
 ('starter-catches-never', 'failure', L, 'test_starter_check_catches_a_version_that_never_restarts',
  'A version that never restarts is caught by the second check, with a process that does not run.'),
 ('starter-catches-stuck', 'failure', L, 'test_starter_check_catches_a_version_that_lets_a_stuck_replica_load_forever',
  'A version that restarts only what is not alive is caught by the third check, with a replica that is not ready past the limit.'),
 ('starter-catches-limit', 'failure', L, 'test_starter_checks_catch_a_limit_that_forgets_readiness_and_one_that_ends_too_early',
  'A limit that forgets to ask whether the replica is ready is caught by the fourth check, and a limit that counts the last second by the fifth.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a name for a stuck replica, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-verdict', 'correctness', L, 'test_answer_restarts_what_does_not_run_and_what_is_stuck',
  'The answer restarts a replica whose process does not run, or one that is not ready after more than the limit, for every combination of the three inputs; models of 20, 45, and 90 seconds are ready when they are loaded, and one of 200 seconds is restarted 4 times in 600 seconds under a limit of 120.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region.'),
 ('rollout-fixture', 'correctness', L, 'test_rollout_fixture_is_the_lesson_input',
  'rollout.json, which the animation runs on, holds exactly the rollout and the seconds that solution.py defines, and the limit, the interval, and the load times of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the replicas, the stretches of time with the replicas that are alive and ready and the requests that fail both ways, every failed request with the replica it went to, the totals, and the practice variation.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_1000_seeded_rolling_restarts',
  'The measurement is 1,000 seeded rolling restarts with 5,463 replicas; half of the models load in 57 seconds or less and 554 take more than two minutes; paced by readiness the rollouts take 439,360 seconds in all, and paced by the process alone 163,691.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_rollouts_every_count_is_the_one_made_another_way',
  'For 300 of the seeded rollouts both counts equal the ones made from the states of the replicas.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_one_request_in_six_fails_during_a_rollout',
  'Sent to every replica that is alive, 69,296 of 439,360 requests fail, 15.8 in 100, in every one of the 1,000 rollouts, and 31 in 100 in the worst.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_no_request_fails_when_the_rollout_waits_for_readiness_too',
  'Sent only to replicas that are ready, no request fails, and at least two replicas are ready in every second.'),
 ('seeded-pace', 'failure', M, 'test_a_rollout_that_does_not_wait_for_readiness_cannot_be_saved_by_routing',
  'When the next restart begins as soon as the process before it is up, 43.9 in 100 requests fail as shipped and 9.2 in 100 by the rule: in 634 rollouts there are seconds in which no replica is ready, 15,007 in all.'),
 ('seeded-fixed-wait', 'evaluation', M, 'test_a_fixed_wait_fails_for_the_slow_loads_and_idles_the_fast_ones',
  'With a fixed wait of 60 seconds after the process is up 4.2 in 100 requests fail, and with 120 seconds 1.0 in 100, while a replica stands ready and unused for 54.8 seconds on average.'),
 ('seeded-capacity', 'failure', M, 'test_the_rule_adds_no_capacity',
  'For 92.6 in 100 of the seconds of a rollout one replica is missing and the others take its requests; a rollout that waits for readiness lasts 439 seconds on average where one that does not lasts 164.'),
 ('seeded-supervisor', 'evaluation', M, 'test_a_supervisor_that_restarts_what_is_not_ready_never_lets_a_model_load',
  'As the practice file ships, 5,329 of 5,463 replicas are never ready, with 106,580 restarts; with the change every model that loads within 150 seconds is ready when it is loaded, and the 253 slower ones are restarted without end under a limit of 120.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'send-requests-only-to-a-replica-that-is-ready',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit serves its model from three replicas behind a balancer. A replica needs time to start: its process is up after a few seconds, and then it loads the model for most of a minute. The balancer that shipped asked one question, whether the process is up, and sent requests as soon as the answer was yes. Every restart of a replica cost a burst of failed requests: one request in three for as long as the model was loading.',
  'request': 'A worked Python example of one action: two questions to a replica, alive(times, second) and ready(times, second), with requests sent only to the replicas that are ready; beside requests sent to every replica that is alive, which is what shipped; with the exact output for a rolling restart of three replicas and one practice variation for the supervisor that restarts replicas.',
  'inputs': [
   'ROLLOUT and SECONDS, written inline in solution.py: for each of three replicas the second its restart begins, the second its new process is up, and the second its model is loaded; one request arrives in every one of 180 seconds',
   'The practice variation has a limit of 120 seconds, a supervisor that looks every 30 seconds, and four load times',
  ],
  'outputs': [
   'alive and ready return True or False; serving returns a list of names; route returns a name or None; failed returns a count',
   'python solution.py prints the rollout, then each stretch of time with the replicas that are alive and ready and the requests that fail as shipped and by the rule, then both totals, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints, for each load time, the second at which the replica is ready and its restarts, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is loaded and no process is started: the three seconds of each replica are given',
   'A replica that is ready is alive; a request fails when no replica takes it or when the one that takes it is not ready; requests sent only to ready replicas never fail more often than requests sent to all that are alive; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two questions can be compared on the same rollout',
   'Ordinary Python only: a dictionary of tuples taken apart in one line, a comparison as a result, a function handed over as a value, a list built in a loop, an empty list as false and None, the rest of a division, a set with update and sorted, zip of a list with its own tail, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the rollout, the nine stretches, the two results, and OK',
   'Every count of failed requests equals one made from the state of each replica in each second, for the lesson, for 300 seeded rollouts, and for 300 rollouts of the measurement',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 1,000 seeded rolling restarts: 15.8 in 100 requests fail as shipped and none by the rule, and the limit is measured too: a rollout that does not wait for readiness still loses 9.2 in 100',
  ],
 },
 'python': {'package': 'ready_not_alive', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/rollout.json', 'description': 'The rollout and the number of seconds exactly as solution.py defines them, and the limit, the interval, and the load times of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('rollout.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The replicas, the stretches of time with the requests that fail both ways, every failed request with the replica it went to, the totals, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ReadyNotAliveViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Two bands show the same three replicas over 180 seconds, each as a bar: light where the replica is ready, dark where its process is up and its model is loading, and empty between two processes. Time runs across the upper band, as shipped, and a red tick appears for every request that failed, in the row of the replica that it went to; then the counts are written, 15 for each replica. Then time runs across the lower band, by the rule, and a green frame closes off each loading replica: it is sent nothing, and the counts are 0. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/readyNotAliveModel.js, a JavaScript port of alive, ready, serving, route, and failed, and of the verdict and the start of the practice files, that runs on python/fixtures/rollout.json. tests/send-requests-only-to-a-replica-that-is-ready-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 400 seeded rollouts both questions equal the state of each replica, both counts equal ones made from the states, and every start of a replica equals one simulated second by second. The test also asserts that every bar stands where the three seconds of its replica put it, worked out from the scale, that a tick stands for each of the 45 failed requests in the dark part of the row it went to and never ahead of the time, that each green frame spans exactly the loading stretch and never reaches past the time, that no tick stands in the lower band, that the counts are those of the Python output, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
