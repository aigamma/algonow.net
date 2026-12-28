"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/one-queue-in-front-of-all-replicas')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_requests_and_three_replicas',
  'The input is twelve requests in whole seconds, one every two seconds in the order of arrival, ten that need 3 seconds of work and two that need 30, and three replicas.'),
 ('python-constructs', 'correctness', L, 'test_min_with_a_key_gives_the_first_of_the_lowest_and_a_function_is_a_value',
  'min with a key gives the place of the lowest value, and of several the first; a list times a number is a list of that many entries, and one entry can be replaced; the remainder runs through the replicas; a pair is unpacked inside the for line; a function is a value that a name can hold; and the formats of the output are checked.'),
 ('in-turn', 'correctness', L, 'test_in_turn_gives_the_replicas_their_requests_one_after_another',
  'in_turn names the replicas 0, 1, 2, 0, 1, 2 for the turns, and does not look at what a replica is doing.'),
 ('first-free', 'correctness', L, 'test_first_free_names_the_replica_that_is_free_first',
  'first_free names the replica with the lowest second, of several the lowest number, and the turn does not matter.'),
 ('shipped-waits', 'failure', L, 'test_what_shipped_makes_a_short_request_wait_behind_a_long_one',
  'In turn the waits are 0, 0, 0, 24, 0, 0, 21, 0, 24, 18, 0, and 21 seconds, 108 in all; when the fourth, the seventh, and the tenth request arrive, one replica is idle; and in 30 seconds a request waits while a replica stands idle.'),
 ('one-queue', 'correctness', L, 'test_one_queue_gives_each_request_to_the_replica_that_is_free_first',
  'From one queue every request gets the replica and the wait that a queue written another way gives, which a clock drives second by second and which never looks ahead; the waits are 0 for seven requests and then 1, 2, 3, 4, and 5, and no request waits beside an idle replica.'),
 ('waits-only-when-all-busy', 'correctness', L, 'test_from_one_queue_a_request_waits_only_while_every_replica_is_at_work',
  'For five loads and one to three replicas the result equals the queue that a clock drives, the requests start in the order they arrived, every replica is at work in every second of every wait, and a replica works on one request at a time.'),
 ('replica-count', 'correctness', L, 'test_the_number_of_replicas_decides_what_there_is_to_choose',
  'With one replica both ways give the same result; with enough replicas nobody waits either way; no requests give an empty result; and four requests at once for two replicas make two of them wait for the first two.'),
 ('limits', 'failure', L, 'test_one_queue_has_its_limits',
  'When every replica holds a long generation a short request waits 29 seconds for the first to end; with two replicas held, the third takes all the rest and the line grows by a second with each request; and nothing is let ahead because it is short.'),
 ('output-helpers', 'correctness', L, 'test_waits_and_told_put_a_result_into_a_list_and_into_words',
  'waits gives the waits alone in the order of the requests, and told puts a replica and a wait into words for the table.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the requests or the list they are handed, and every call builds a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the replica and the wait it gave the third request, and writes nothing to stderr; as shipped every replica is taken to be free from the start.'),
 ('starter-catches-blind-chooser', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_seconds_only_when_work_starts',
  'A version that holds a request back only when its work starts leaves the chooser blind: it hands the third request to the replica that is not ready, where it waits 8 seconds, and the first check catches it.'),
 ('starter-catches-second-name', 'failure', L, 'test_starter_check_catches_a_version_that_changes_the_list_it_is_handed',
  'A version that gives the list a second name in place of a copy changes the list of the caller, which holds 30, 32, and 42 after one call, and the second check catches it.'),
 ('starter-catches-sorted', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_seconds_in_order',
  'A version that sorts the seconds gives the replicas other numbers, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which copies the list in a loop and finds the wait with an if, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-ready-at', 'correctness', L, 'test_answer_holds_a_replica_back_until_it_is_ready',
  'The answer equals the queue that a clock drives for nine lists of seconds, leaves the list it is handed unchanged, gives the worked example when every replica is ready from the start, and lets the others work as if alone when a replica is not ready in time.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the requests and the two ways to choose of the worked example, and as shipped the starter serves as the worked example does.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the requests and the number of replicas that solution.py defines and the seconds at which the replicas of the practice file are ready.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each way to choose the replica, the wait, the start, and the end of every request, with the mean, the longest, and the sum of the waits, and the same for the practice variation.'),
 ('simulated-load', 'evaluation', M, 'test_the_load_is_20000_requests_for_four_replicas',
  'The measurement is a seeded load of 20,000 requests in whole seconds for four replicas, 2,009 of them long, with 125,784 seconds of work in 40,220 seconds: the replicas are at work 78.2 percent of the time.'),
 ('simulated-oracle', 'correctness', M, 'test_one_queue_is_the_queue_that_a_clock_drives',
  'For 3,000 requests of the load the result from one queue equals the queue that a clock drives, with four and with two replicas, and so does the practice answer for three lists of seconds.'),
 ('simulated-in-turn', 'evaluation', M, 'test_in_turn_the_mean_wait_is_38_96_seconds',
  'In turn the mean wait is 38.96 seconds, the median 22, the 95th percentile 138, and the longest 401; 6,576 requests do not wait and 11,892 wait more than ten seconds.'),
 ('simulated-one-queue', 'evaluation', M, 'test_from_one_queue_the_mean_wait_is_7_55_seconds',
  'From one queue the mean wait is 7.55 seconds, the median 0, the 95th percentile 36, and the longest 87; 10,224 requests do not wait, and the requests start in the order they arrived.'),
 ('simulated-idle', 'evaluation', M, 'test_no_request_waits_while_a_replica_stands_idle',
  'From one queue there is no second in which a request waits while a replica stands idle; in turn there are 23,821.'),
 ('simulated-bound-on-arrival', 'evaluation', M, 'test_a_balancer_that_binds_on_arrival_does_worse_with_the_same_replicas',
  'A balancer that binds each request on arrival gets a mean wait of 9.62 seconds and a longest of 217 with the fewest in flight, 16.21 and 226 with two choices, and 50.9 and 471 at random.'),
 ('simulated-eight-replicas', 'evaluation', M, 'test_more_replicas_help_one_queue_more_than_in_turn',
  'With eight replicas the mean wait is 5.72 seconds in turn and 0.02 from one queue, and the longest 167 and 17.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_requests_of_the_lesson_in_numbers',
  'For the twelve requests of the lesson: 108 seconds of waiting in turn with a longest wait of 24, 15 and 5 from one queue, 35 and 7 with the third replica ready at the second 12, and waits of 16, 22, and 1 for a balancer that counts the requests in flight.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'one-queue-in-front-of-all-replicas',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit serves its model from three replicas, and the balancer hands out requests in turn. Most requests need three seconds, and a few are long generations of half a minute. In turn does not look at what a replica is doing, so a short request was handed to a replica in the middle of a long one, and it waited 24 seconds while another replica stood idle.',
  'request': 'A worked Python example of one action: serve(requests, replicas, choose), which gives each request, in the order of arrival, to the replica that the chooser names and returns its replica and its wait; with first_free, the replica that is free first, which is what one queue in front of all replicas does; beside in_turn, the replicas one after another; with the exact output for twelve requests each way and one practice variation, in which a replica is not ready from the start.',
  'inputs': [
   'REQUESTS, written inline in solution.py: twelve pairs of the second a request arrives and the seconds of work it needs, in the order of arrival; and REPLICAS, three',
   'The practice variation adds READY_AT, the second at which each replica is ready',
  ],
  'outputs': [
   'in_turn and first_free return the number of a replica; serve returns a list with a (replica, wait) for each request; waits returns the waits alone',
   'python solution.py prints a row for each request with its replica and its wait in turn and from one queue, the mean wait, the longest wait, and all waits together each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the same requests with every replica ready from the start and with the third ready at the second 12, the mean and the longest wait each way, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: a request is the second it arrives and the seconds it needs',
   'A replica works on one request at a time; the requests are served in the order of arrival; of several free replicas the lowest number is taken; whole seconds keep every wait exact; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same requests',
   'Ordinary Python only: a list of pairs, a list times a number, the remainder for taking turns, min with key=lambda, a function handed over as a value, a pair unpacked in the for line with enumerate, max of two values, one entry of a list replaced, a pair as a result, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each request, the two lines of totals, and OK',
   'Every replica and every wait from one queue equals the result of a queue written another way, which a clock drives second by second and which never looks ahead, for the lesson and for a seeded load of 20,000 requests',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded load: in turn a mean wait of 38.96 seconds and 23,821 seconds in which a request waits beside an idle replica, against 7.55 seconds and no such second from one queue',
  ],
 },
 'python': {'package': 'one_queue', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The twelve requests and the number of replicas exactly as solution.py defines them, and the seconds at which the replicas of the practice file are ready; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each way to choose the replica, the wait, the start, and the end of every request, with the mean, the longest, and the sum of the waits, and the same for the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OneQueueViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve requests are drawn twice on one axis of 48 seconds, with a row for each of the three replicas, under a row of marks that give the second each request arrives. A bar is the work on one request, with its number, and a long generation has its own color; a white line that leads into a bar is the wait of that request. First the replicas take turns, second by second: replica 0 and replica 2 each get a long request, five short ones wait behind them for 18 to 24 seconds, and replica 1 is idle most of the time; the totals are a mean wait of 9.00 seconds and a longest of 24. Then the same requests come from one queue: two replicas hold the long requests, the third takes all the rest, and the waits are 1 to 5 seconds, a mean of 1.25. Lines at the bottom give the totals each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/oneQueueModel.js, a JavaScript port of in_turn, first_free, and serve, and of the serve of the practice answer, that runs on python/fixtures/requests.json. tests/one-queue-in-front-of-all-replicas-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for ten lists of seconds the result equals a queue written another way, which a clock drives second by second. The test also asserts that in both pictures every request is a bar from the start to the end of its work on the row of its replica with its number, that no two bars of a replica overlap, that every wait is a line from the second of arrival to the start of the work which leads up to its bar, that no two lines of one replica lie over each other, that nothing is drawn past the second the clock has reached while a picture plays, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
