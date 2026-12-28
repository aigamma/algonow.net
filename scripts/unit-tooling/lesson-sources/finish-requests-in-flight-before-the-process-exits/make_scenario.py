"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/finish-requests-in-flight-before-the-process-exits')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_requests_a_signal_at_second_20_and_30_seconds_of_grace',
  'The input is eight requests in the order of their arrival, a signal at second 20, and 30 seconds of grace; three requests are in flight at the signal, and two arrive after it.'),
 ('python-constructs', 'correctness', L, 'test_two_names_from_a_pair_and_a_number_kept_between_two_limits',
  'A pair gives two names in one line; min holds a number down to a limit and max holds it up to one; an f-string builds the text of an outcome; startswith asks how a text begins; and the last item of a list is the one that was just appended.'),
 ('shipped-at-once', 'failure', L, 'test_what_shipped_cuts_off_every_request_that_is_in_flight_at_the_signal',
  'at_once cuts off the three requests that are in flight at second 20; a request that arrives at the second of the signal is sent elsewhere, and one that ends at that second has finished.'),
 ('drained', 'correctness', L, 'test_drained_lets_a_request_in_flight_finish_when_it_ends_within_the_grace',
  'drained lets two of the three requests in flight finish and cuts the third off at second 50; a request that ends at the last second of the grace has finished; and with no grace a drain is what shipped.'),
 ('exit-second', 'correctness', L, 'test_exit_second_is_the_end_of_the_last_request_in_flight_and_the_end_of_the_grace_at_the_latest',
  'exit_second gives the end of the last request in flight for ten graces, held down to the end of the grace; with nothing in flight the process exits at the signal, and a request that never ends holds it to the end of the grace.'),
 ('cut-off', 'correctness', L, 'test_cut_off_counts_the_requests_that_were_cut_off',
  'cut_off counts 3 as shipped and 1 with a drain, and nothing for requests that finished, were refused, or were sent elsewhere.'),
 ('played-process', 'correctness', L, 'test_the_outcomes_and_the_exit_are_those_of_a_process_played_second_by_second',
  'For eight signals and eight graces, every outcome and the second of the exit equal those of a process that is played second by second.'),
 ('shipped-three-cut', 'failure', L, 'test_as_shipped_three_requests_are_cut_off_and_with_a_drain_one',
  'As shipped 3 requests are cut off and the process exits at second 20; with a drain 1 is cut off, the answer that takes 60 seconds, and the process exits at second 50.'),
 ('only-cut-requests-change', 'correctness', L, 'test_a_drain_changes_only_requests_that_were_cut_off_and_more_grace_never_cuts_more',
  'A drain changes only the outcome of requests that were cut off as shipped, and a longer grace never cuts more: 3, 3, 2, 2, 1, 1, and 0 requests for seven graces.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A request that needs longer than the grace is cut all the same, after 32 seconds of work where it was 2; a request that never ends holds the process for the whole grace; and the file takes it that the balancer sends nothing more from the second of the signal on.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the list of requests.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the outcome it gave, and writes nothing to stderr; as shipped the request that arrives 2 seconds after the signal is refused, as a process played second by second shows too.'),
 ('starter-catches-first-second-only', 'failure', L, 'test_starter_check_catches_a_version_that_takes_requests_only_in_the_first_second_after_the_signal',
  'A version that takes requests only in the first second after the signal still refuses the one that arrives 2 seconds after it, and the first check catches it.'),
 ('starter-catches-end-of-notice', 'failure', L, 'test_starter_check_catches_a_version_that_takes_a_request_at_the_end_of_the_notice',
  'A version that takes a request at the very second the balancer has stopped sending is caught by the second check.'),
 ('starter-catches-own-grace', 'failure', L, 'test_starter_check_catches_a_version_that_gives_a_late_request_a_grace_of_its_own',
  'A version that gives a late request a grace of its own cuts it off at second 54 where the grace ends at 50, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with names for whether a request is taken and for the last second, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-notice', 'correctness', L, 'test_answer_takes_a_request_that_arrives_while_the_balancer_still_sends',
  'The answer takes the request that arrives 2 seconds after the signal, refuses none, and cuts one off; with no notice it is the rule of the worked example; equal to a process played second by second for four notices and three graces.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the requests, the signal, the grace, and the count of the worked example, and the starter refuses a request in the notice.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the requests, the signal, and the grace that solution.py defines, and the notice of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each request with its end and its outcome both ways, the second of the exit both ways, the requests cut off, and the practice variation as answered and as shipped.'),
 ('simulated-deploys', 'evaluation', M, 'test_the_deploys_are_1000_seeded_signals_with_143863_requests',
  'The measurement is 1,000 seeded deploys with 143,863 requests: half of the answers take 8 seconds or less, 14,444 are long ones, and one in a hundred takes 164 seconds or more.'),
 ('simulated-oracle', 'correctness', M, 'test_on_the_seeded_deploys_the_outcomes_and_the_exit_are_those_of_a_played_process',
  'For 150 of the deploys and three graces, every outcome and the second of the exit equal those of a process played second by second.'),
 ('simulated-in-flight', 'evaluation', M, 'test_a_signal_finds_six_requests_in_flight_and_most_of_them_are_long_ones',
  'The 1,000 signals find 6,112 requests in flight, 6.1 each, and 3,928 of them are long ones, where one request in ten is long; half of them still need 22 seconds or more.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_every_request_in_flight_is_cut_off',
  'As shipped all 6,112 requests in flight are cut off, at 999 of 1,000 signals, and 250,896 seconds of work are thrown away.'),
 ('simulated-graces', 'evaluation', M, 'test_more_grace_cuts_fewer_requests_and_makes_the_deploy_wait_longer',
  'With 5, 10, 30, 60, 120, and 180 seconds of grace, 4,426, 3,552, 2,730, 1,741, 398, and 0 requests are cut off, and a deploy waits 5.0, 9.9, 29.1, 56.3, 92.1, and 99.2 seconds on average.'),
 ('simulated-choice', 'evaluation', M, 'test_the_grace_has_to_be_chosen_from_how_long_the_answers_take',
  'A grace as long as half of the answers take, 8 seconds, cuts 3,797 requests; one as long as 95 in 100 take, 101 seconds, cuts 699; and one as long as 99 in 100 take, 164 seconds, cuts 22.'),
 ('simulated-no-limit', 'evaluation', M, 'test_without_a_limit_a_request_that_never_ends_holds_the_deploy_for_good',
  'Where one request in 2,000 never ends, 59 of 1,000 deploys have such a request in flight and would never exit without a limit; with 60 seconds of grace every one exits within 60.'),
 ('simulated-notice', 'evaluation', M, 'test_requests_that_arrive_while_the_balancer_still_sends_are_refused_as_the_practice_file_ships',
  '1,980 requests arrive in the 5 seconds after the 1,000 signals: as the practice file ships all are refused, and with the change 1,822 finish and 158 are cut off at the end of a grace of 60 seconds.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'finish-requests-in-flight-before-the-process-exits',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit puts a new version of its model server in place several times a day. The old process was told to stop, and it exited at once. Every request that it was answering at that moment was cut off: a user who was reading a streamed answer saw it end in the middle of a sentence.',
  'request': 'A worked Python example of one action: drained(request, stop, grace), which says what happens to a request when the process drains first: it takes no new request after the signal, lets the ones in flight finish, and exits when none is left or when the grace is over; with exit_second, which gives the second of the exit, and cut_off, which counts; beside at_once, which is what shipped; with the exact output for eight requests and one practice variation for the seconds in which the balancer still sends.',
  'inputs': [
   'REQUESTS, STOP, and GRACE, written inline in solution.py: eight requests, each with the second it arrives and the seconds its answer takes, the second of the signal, 20, and the grace, 30 seconds',
   'The practice variation adds NOTICE, the 5 seconds for which the balancer goes on sending after the signal',
  ],
  'outputs': [
   'at_once and drained return the outcome of one request as a text: finished, sent elsewhere, or cut off at a second; exit_second returns a second; cut_off returns a count',
   'python solution.py prints each request with its end and its outcome both ways, then the second of the exit and the requests cut off both ways, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each request with its outcome, the requests refused and cut off, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'A request that arrives at the second of the signal is sent elsewhere; a request that ends at the last second of the grace has finished; the grace counts from the signal for every request; with no grace a drain is what shipped; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same requests',
   'Ordinary Python only: two names from a pair, early returns, a text built with an f-string as a result, min and max to hold a number between two limits, a loop that takes pairs apart, startswith, the last item of a list, zip over three lists, assert inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight rows, the two results, and OK',
   'Every outcome and every exit equals that of a process played second by second, for the lesson with eight signals and eight graces and for 150 seeded deploys',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded deploys: all 6,112 requests in flight are cut off as shipped, 2,730 with 30 seconds of grace, and 398 with 120 seconds, for a deploy that waits 92 seconds on average',
  ],
 },
 'python': {'package': 'drain_first', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The requests, the signal, and the grace exactly as solution.py defines them, and the notice of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each request with its end and its outcome both ways, the second of the exit both ways, the requests cut off, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/DrainFirstViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Two pictures show the same eight requests as bars on a line of seconds, each from the second the request arrives to the second its answer ends. First the frames of the bars come in, then a clock fills them with the work that is done, up to second 20, where a line marks the signal. In the first picture, as shipped, the process exits there: the rest of three bars gets a red frame, for work that is never done. In the second picture the clock runs on and the three bars go on in green: two reach their end, and the third reaches second 50, where the grace is over and the process exits. The two requests that arrive after the signal are sent elsewhere in both. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/drainFirstModel.js, a JavaScript port of at_once, drained, exit_second, and cut_off, and of the drained of the practice answer and of the practice file as shipped, that runs on python/fixtures/requests.json. tests/finish-requests-in-flight-before-the-process-exits-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 150 seeded lists of requests, with four signals and four graces, every outcome and the second of the exit equal those of a process played second by second. The test also asserts that every request has a frame from its arrival to its end in both pictures, that as shipped the filled part of a bar stops at the signal and the red frames are the three requests that the summary counts, that with a drain the green part begins at the signal and ends within the grace and one red frame is left, that the line of the exit stands at second 20 and at second 50, that no outcome word is run through by a line, that the clock fills the bars only up to its second, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
