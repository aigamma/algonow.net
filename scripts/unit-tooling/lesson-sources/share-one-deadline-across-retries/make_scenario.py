import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/share-one-deadline-across-retries')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_requests_of_at_most_four_attempts',
  'The settings are a timeout of 2,000 ms, a first wait of 200 ms, and a deadline of 3,000 ms; the input is four named requests of one to four attempts in whole milliseconds, and no attempt of the request that is down can answer.'),
 ('runs-as-shipped', 'failure', L, 'test_the_four_requests_as_shipped',
  'run_shipped answers the healthy request at 600 ms and the second at 2,900 ms, answers the third at 5,100 ms after three attempts, and gives up on the fourth at 9,400 ms after four, each with its exact log.'),
 ('runs-with-deadline', 'correctness', L, 'test_the_four_requests_with_the_deadline',
  'run_with_deadline gives the first two requests the same runs as shipped, and gives up on the third and fourth at 3,000 ms after a second attempt that ran from 2,200 to 3,000 ms.'),
 ('walked-through-time', 'correctness', L, 'test_every_run_equals_a_request_walked_through_time',
  'For the four requests, as shipped and with fourteen deadlines from before zero to 20 seconds, every run equals a request walked through time in steps of 50 ms.'),
 ('attempt-capped', 'correctness', L, 'test_an_attempt_gets_no_more_time_than_is_left',
  'With 800 ms left an answer that takes 800 ms arrives and one that takes 850 ms does not; a deadline below the timeout cuts the first attempt; and with time to spare an attempt has its full timeout and no more.'),
 ('wait-capped', 'correctness', L, 'test_a_wait_is_cut_to_what_is_left_and_no_attempt_starts_after_it',
  'A wait is cut to what is left of the deadline, no attempt starts when a wait ends at the deadline, and an attempt of 50 ms is made when 50 ms are left.'),
 ('waits-double', 'correctness', L, 'test_the_waits_double_and_there_is_none_after_the_last_attempt',
  'The waits are 200, 400, 800, 1,600, and 3,200 ms, there is no wait after the last attempt, and an answer exactly at the timeout arrives.'),
 ('gives-up-at-deadline', 'failure', L, 'test_a_request_that_cannot_be_answered_in_time_gives_up_at_the_deadline',
  'A request that cannot be answered in time ends at 3,000 ms with the outcome gave up after two attempts, and in_time does not count it as an answer.'),
 ('deadline-passed', 'failure', L, 'test_a_deadline_that_has_passed_makes_no_attempt',
  'With a deadline of zero or less, and with no attempts, a request gives up at once with an empty log.'),
 ('far-deadline-agrees', 'correctness', L, 'test_with_a_deadline_far_away_the_two_functions_agree',
  'With a deadline far away run_with_deadline returns exactly what run_shipped returns.'),
 ('in-time-and-late-work', 'correctness', L, 'test_in_time_and_the_work_after_the_deadline',
  'in_time is true for the first two requests only, and for an answer exactly at the deadline; late_work is 0, 0, 1,700, and 5,200 ms as shipped and 0 with the deadline, counts an attempt that crosses the deadline from the deadline on, and does not count the waits.'),
 ('exact-arithmetic', 'correctness', L, 'test_whole_milliseconds_keep_the_arithmetic_exact',
  'In seconds 3.0 - 2.2 is 0.7999999999999998, so an answer that takes 0.8 seconds would be refused; in whole milliseconds it arrives exactly at the deadline, and every time in a log is an int.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the requests or a run it is given.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that asks for a fallback at 3,000 ms and shows that it got gave up, and writes nothing to stderr.'),
 ('starter-catches-no-room', 'failure', L, 'test_starter_check_catches_a_version_that_names_a_fallback_and_leaves_no_room_for_it',
  'A version that names the outcome fallback without shortening the deadline is caught by the second check: an attempt ends at 3,000 ms where it has to end by 2,700.'),
 ('starter-catches-always-fallback', 'failure', L, 'test_starter_check_catches_a_version_that_always_falls_back',
  'A version that falls back even when an attempt answered is caught by the third check, on the healthy request.'),
 ('starter-catches-held-fallback', 'failure', L, 'test_starter_check_catches_a_version_that_holds_the_fallback_until_the_deadline',
  'A version that reports every fallback at the deadline is caught by the fourth check: with a deadline of 12,000 ms the fallback follows the last attempt at 9,700 ms.'),
 ('in-place-version-reaches-output', 'correctness', L, 'test_a_version_that_changes_the_result_in_place_also_prints_the_expected_output',
  'A version written another way, which changes the returned dictionary in place, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-leaves-room', 'correctness', L, 'test_answer_leaves_room_for_the_fallback_inside_the_deadline',
  'The answer leaves the healthy request as it was, ends the other three with a fallback at 3,000 ms after attempts that end by 2,700 ms, passes on a real answer that fits the shorter deadline, follows used-up attempts at once, and equals the walk with a shorter deadline for six deadlines.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s settings, requests, and run_with_deadline unchanged.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the settings and requests that solution.py defines, and the reserve of the practice answer.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every request its run as shipped, with the deadline, and with the reserve, whether its answer came in time, its work after the deadline, the totals, and the counts the practice file prints.'),
 ('random-walks', 'correctness', M, 'test_random_requests_equal_a_request_walked_through_time',
  'On two thousand seeded random requests and deadlines, run_shipped and run_with_deadline equal a request walked through time in steps of 50 ms.'),
 ('nothing-after-deadline', 'correctness', M, 'test_with_the_deadline_nothing_happens_after_it',
  'On two thousand seeded random requests, a run with the deadline never ends after it, starts no attempt at or after it, does no work after it, and makes no more attempts and takes no longer than the run as shipped.'),
 ('answers-kept', 'correctness', M, 'test_an_answer_that_came_in_time_is_the_same_answer_with_the_deadline',
  'On two thousand seeded random requests, an answer that came in time as shipped is the same run with the deadline, and every other request gives up.'),
 ('fallback-random', 'correctness', M, 'test_the_practice_answer_is_the_walk_with_a_shorter_deadline_and_ends_inside_the_whole_one',
  'On two thousand seeded random requests, deadlines, and reserves, the practice answer equals the walk with a shorter deadline, ends inside the whole deadline, and a real answer with the reserve is the same answer without it.'),
 ('late-work-of-four', 'evaluation', M, 'test_the_four_requests_do_6900_ms_of_work_after_the_deadline_as_shipped',
  'The four requests do 6,900 ms of work after the deadline as shipped and none with it, two are answered in time both ways, and the third is answered 2,100 ms after its caller has gone.'),
 ('worst-case', 'evaluation', M, 'test_the_worst_case_as_shipped_is_every_timeout_and_every_wait_added_up',
  'The worst case as shipped is four timeouts and three waits added up, 9,400 ms, more than three times the deadline.'),
 ('incident-input', 'evaluation', M, 'test_the_incident_has_a_thousand_requests_of_four_attempts',
  'The simulated incident is a thousand seeded requests of four attempts, about six in ten of them against a model that is down, and each of its runs equals a request walked through time.'),
 ('incident-late-answers', 'evaluation', M, 'test_in_the_incident_half_of_the_answers_as_shipped_came_too_late',
  'In the incident the client as shipped gets 754 answers, 378 in time and 376 too late, and gives up 246 times; with the deadline the same 378 requests are answered, each with the same run.'),
 ('incident-load', 'evaluation', M, 'test_in_the_incident_the_deadline_removes_a_third_of_the_attempts_and_half_of_the_busy_time',
  'In the incident the client makes 2,521 attempts as shipped against 1,697, starts 824 of them after the deadline, does 2,110,750 ms of work after it, and is busy for 4,990,450 ms against 2,412,100.'),
 ('incident-reserve', 'evaluation', M, 'test_in_the_incident_the_reserve_trades_real_answers_for_fallbacks',
  'In the incident the reserve of 300 ms gives 342 real answers and 658 fallbacks, where the deadline alone gives 378 answers and ends 622 requests with nothing.'),
 ('incident-single-attempt', 'evaluation', M, 'test_one_attempt_without_a_retry_answers_fewer_requests_in_time',
  'In the incident one attempt without a retry always ends inside the deadline and answers 303 requests in time.'),
 ('incident-short-attempts', 'evaluation', M, 'test_four_short_attempts_that_fit_the_deadline_answer_fewest',
  'Four attempts of 400 ms with their waits take exactly 3,000 ms; in the incident they answer 113 requests in time, and an answer that takes 600 ms never arrives.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'share-one-deadline-across-retries',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s API promises an answer within 3 seconds, and its gateway cuts the connection at 3,000 ms. The model client retries a call that times out, up to four attempts, each with its own timeout of 2,000 ms and a wait that starts at 200 ms and doubles. During an incident requests stayed busy for 9.4 seconds, more than six of them after their callers had gone, making model calls that nobody would read.',
  'request': 'A worked Python example of one action: run_with_deadline(attempts, deadline), in which all the attempts of a request share one deadline: an attempt gets no more time than is left, a wait is cut to what is left, and no attempt starts once nothing is left; beside run_shipped, what shipped; with in_time and late_work to measure both, the exact output for four requests, and one practice variation, run_with_fallback.',
  'inputs': [
   'REQUESTS, written inline in solution.py: a dictionary from the name of a request to a list of how long the model would take to answer each attempt, in whole milliseconds',
   'ATTEMPT_TIMEOUT 2000, FIRST_WAIT 200, and DEADLINE 3000, in milliseconds; the clock is a number that the code moves forward',
   'The practice variation adds RESERVE 300, the milliseconds a fallback answer takes',
  ],
  'outputs': [
   'run_shipped and run_with_deadline return a dictionary with an outcome, answered or gave up, the elapsed milliseconds, and a log of (start, end, result) for every attempt',
   'python solution.py prints for each request how it ends as shipped and with the deadline, its attempts, and its work after the deadline, then that 2 of 4 answers come in time both ways and that the work after the deadline is 6,900 ms as shipped and 0 ms with the deadline, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each request how it ends with the deadline alone and with the reserve, that 3 requests end with a fallback where 2 ended with nothing and 1 of them had a real answer, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, network, or real waiting',
   'With the deadline no attempt starts at or after it, none ends after it, and a request never ends after it; an answer that came in time as shipped is the same run; an answer exactly at the deadline is in time; a request that cannot be answered ends with the outcome gave up, and a deadline that has passed makes no attempt; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two can be compared on the same requests',
   'Ordinary Python only: whole milliseconds, a dictionary of lists and items(), enumerate, a power, min as a cap, return and break inside a loop, a list of tuples as a log and its unpacking, a dictionary as a result, a True added as 1, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight runs, the answers in time, the work after the deadline, and OK',
   'On two thousand seeded random requests and deadlines every run equals a request walked through time in steps of 50 ms, nothing happens after the deadline, and an answer in time is the same run',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for a version that leaves no room, one that always falls back, and one that holds the fallback until the deadline; a version that changes the result in place prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0, matches that file, and equals the walk with a shorter deadline on two thousand seeded random requests',
   'What shipped is measured: in a simulated incident of a thousand requests the client as shipped gets 754 answers of which 376 come too late, starts 824 attempts after the deadline, and is busy for 4,990 seconds against 2,412, while both versions answer the same 378 requests in time',
  ],
 },
 'python': {'package': 'shared_deadline', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The settings and the four requests exactly as solution.py defines them, and the reserve of the practice answer; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every request its run as shipped, with the deadline, and with the reserve, whether its answer came in time and its work after the deadline, the totals, and the counts the practice file prints, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SharedDeadlineViz.jsx',
  'description': 'A short animation of the worked example, about thirty-five seconds in all. Time runs from left to right, from 0 to 9.4 seconds, with a dashed line at 3 seconds where the caller stops waiting. Each of the four requests has two rows, as shipped in amber and with the deadline in green. An outline is the time an attempt was allowed; it is filled as far as the attempt worked, pale when it timed out, solid when it answered, and red for work after the deadline, with its length in milliseconds, and a thin line is a wait. The runs are played on a clock, one request after another: a healthy one, answered at 600 ms in both rows; one answered by its second attempt at 2,900 ms in both rows, where the second attempt is allowed 2,000 ms as shipped and the 800 ms that are left with the deadline; one answered at 5,100 ms as shipped, after 1,700 ms of work past the deadline, and given up at 3,000 ms with the deadline; and a model that is down, with four attempts until 9,400 ms as shipped and two until 3,000 ms with the deadline. A small table then gives the answers in time, 2 of 4 both ways, and the work after the deadline, 6,900 ms and 0 ms. The last step shades the 300 ms that the practice variation keeps for a fallback. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/sharedDeadlineModel.js, a JavaScript port of run_shipped, run_with_deadline, in_time, late_work, and the practice answer\'s run_with_fallback, that runs on python/fixtures/requests.json. tests/share-one-deadline-across-retries-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port equals a request walked through time in steps of 50 ms for eleven requests and thirteen deadlines, that the parts drawn for every attempt add up to the attempt and the red parts to the work after the deadline, that an attempt that timed out fills the time it was allowed and no attempt is allowed past the deadline in the deadline rows, that a result waits for the end of its run and the totals for all runs, that the captions carry the measured results in the numbers solution.py prints, and that no step takes anything back. drawScene is exercised against a bare context at sampled moments.',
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
