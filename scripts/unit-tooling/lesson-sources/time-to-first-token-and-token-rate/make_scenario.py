"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/time-to-first-token-and-token-rate')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_requests_with_their_chunks',
  'The input is twelve requests with 0 to 9 chunks each, in whole milliseconds after the request was sent and in the order of their arrival, and three limits: 8000 and 2000 milliseconds, and 20 tokens a second.'),
 ('python-constructs', 'correctness', L, 'test_the_ends_of_a_list_have_places_and_none_stands_for_no_value',
  'Place 0 and place -1 are the ends of a list, and a second place reaches into a pair; not is true for an empty list; four names take four results; is None and is not None ask for no value, and and stops before a comparison that None could not answer; a division writes milliseconds as seconds with one decimal; and join with or gives a word for an empty list.'),
 ('measure', 'correctness', L, 'test_measure_gives_the_first_token_the_rate_the_total_and_the_tokens',
  'measure gives for each of the twelve requests the milliseconds to its first token, its tokens a second, its total, and its tokens, equal to the measures found another way from the stream token by token; one chunk has a first token and no flow, and no chunk has nothing to measure.'),
 ('rate-without-first-chunk', 'correctness', L, 'test_the_rate_leaves_the_first_chunk_out',
  'The rate counts only the tokens after the first chunk over the time from the first chunk to the last, whatever the size of the first chunk and whenever the request was sent.'),
 ('shipped-total-time', 'failure', L, 'test_what_shipped_alerts_on_the_total_time',
  'alert_shipped alerts above 8000 milliseconds and not at them, and never for a request without a total; on the lesson it alerts for r02, r04, r06, r07, and r10, two of them long answers that started and flowed well, and not for two late starts and the request without a token.'),
 ('reasons', 'correctness', L, 'test_reasons_names_a_slow_start_a_slow_flow_and_no_token',
  'reasons names a slow start, a slow flow, both in that order, or no token; exactly at a limit is not beyond it; one chunk has no flow to judge; and for the twelve requests the reasons are those of r03, r04, r08, r10, and r12.'),
 ('two-ways-compared', 'failure', L, 'test_the_two_ways_agree_on_two_requests_and_differ_on_six',
  'Both ways alert on r04 and r10; r02, r06, and r07 alert only as shipped, and r03, r08, and r12 only with the two measures; and seconds writes a time with one decimal, or none.'),
 ('limits', 'failure', L, 'test_the_two_measures_have_their_limits',
  'r07 is quiet at 24 tokens a second although it pauses 5.2 seconds; an answer in one piece has no rate however large it is; chunks out of the order of time give wrong measures without a word; and a rate over a tenth of a second says little.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the requests, and every call builds a new list of reasons.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the 0 it measured for two chunks, and writes nothing to stderr; as shipped no gap is measured, so r07 stays quiet.'),
 ('starter-catches-last-gap', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_last_gap',
  'A version that gives the last gap in place of the longest is caught by the second check.'),
 ('starter-catches-first-wait', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_wait_before_the_first_chunk',
  'A version that counts the time before the first chunk as a gap is caught by the third check.'),
 ('starter-catches-no-answer', 'failure', L, 'test_starter_check_catches_a_version_that_has_no_answer_for_one_chunk',
  'A version that gives None for fewer than two chunks is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with zip over the chunks and their followers and max, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-longest-gap', 'correctness', L, 'test_answer_gives_the_longest_time_between_two_neighboring_chunks',
  'The answer gives the longest time between two neighboring chunks and 0 for fewer than two, equal for every request to the gap found another way from the sorted arrivals; with a limit of 3000 milliseconds r07 is stalled, and there are six alerts.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the limits, the requests, and the four functions of the worked solution, and the starter returns 0.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the twelve requests and the limits that the lesson files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every request its measures, the time of each chunk after the request, the alert as shipped, the reasons of the two measures, and its longest gap; the limits; the alerts of each way; and the practice variation.'),
 ('simulated-traffic', 'evaluation', M, 'test_the_traffic_is_20000_requests_of_which_1905_have_a_problem',
  'The measurement is 20,000 seeded requests, of which 1,905 are built with a problem: a late start in 774, a slow flow in 570, a pause in 390, and no token in 218.'),
 ('simulated-oracle', 'correctness', M, 'test_every_measure_is_the_one_that_the_stream_gives_token_by_token',
  'For all 20,000 requests the four measures equal those found another way from the stream token by token, and the longest gap equals the one found from the sorted arrivals.'),
 ('simulated-shipped-false-alarms', 'evaluation', M, 'test_six_in_ten_alerts_of_the_total_time_are_healthy_answers',
  'The total time raises 2,265 alerts, and 1,352 of them, 59.7 percent, are healthy answers; 888 of the 907 healthy answers of more than 400 tokens raise it; and the total time and the number of tokens have a correlation of 0.789.'),
 ('simulated-shipped-misses', 'evaluation', M, 'test_half_of_the_problems_are_quiet_as_shipped',
  'As shipped 992 of the 1,905 problems, 52.1 percent, are quiet: the alert finds 524 of the late starts, 236 of the slow flows, 191 of the pauses, and none of the requests without a token.'),
 ('simulated-two-measures', 'evaluation', M, 'test_the_two_measures_find_every_problem_but_82_pauses',
  'The two measures raise 1,823 alerts, none on a healthy answer, and leave 82 problems quiet, every one of them a pause in a stream whose average rate holds.'),
 ('simulated-longest-gap', 'evaluation', M, 'test_with_the_longest_gap_every_problem_is_found',
  'With the longest gap as a third measure all 1,905 problems are found, and no healthy answer raises an alert.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_requests_of_the_lesson_in_numbers',
  'For the twelve requests of the lesson each way raises five alerts; and the middle request of the simulated traffic waits 611 milliseconds for its first token and 2,304 for its last.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'time-to-first-token-and-token-rate',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s dashboard kept one number for each streamed answer: the time from the request to the last token. An alert fired when it was above eight seconds. It fired all afternoon for long answers that streamed well, and it stayed quiet through an incident in which every answer started six seconds late and was short. A user feels two things: how long nothing appears, and how fast the text then flows.',
  'request': 'A worked Python example of one action: measure(sent, chunks), which gives the milliseconds to the first token, the tokens a second after the first chunk, the milliseconds in total, and the tokens of one streamed answer; with reasons, which names a slow start, a slow flow, or no token; beside alert_shipped, what shipped; with the exact output for twelve requests and one practice variation, the longest gap between two chunks.',
  'inputs': [
   'REQUESTS, written inline in solution.py: twelve triples of an id, the millisecond at which the request was sent, and its chunks as pairs of the millisecond of arrival and the number of tokens; and three limits, LIMIT_TOTAL, LIMIT_FIRST, and LIMIT_RATE',
   'The practice variation adds LIMIT_GAP, the longest time that may pass between two chunks',
  ],
  'outputs': [
   'measure returns four values, with None where there is nothing to measure: no chunk, or one chunk only for the rate; alert_shipped returns True for an alert; reasons returns a list of words, empty for quiet',
   'python solution.py prints a row for each request with its tokens, the time to its first token, its tokens a second, its total, and the alert of each way; the five alerts as shipped and the five with the two measures; the three that only one way raises, each way; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the longest gap of every request, that r07 is stalled, six alerts, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Times are whole milliseconds, so that no limit hangs on a floating point difference; the rate leaves the first chunk out; None and not zero stands for what cannot be measured; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same requests',
   'Ordinary Python only: a list of triples with a list inside, not on a list, places 0 and -1, a sum in a loop, None with is None and is not None, a division after whole numbers, four results from one function, an early return, a format with one decimal, join, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each request, the alerts of each way, and OK',
   'Every measure equals the one found another way, from the stream spread out token by token, for the lesson and for 20,000 seeded requests',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded requests: 59.7 percent of its 2,265 alerts are healthy answers, and 52.1 percent of the 1,905 problems are quiet; the two measures raise no alert on a healthy answer and leave 82 pauses quiet, which the longest gap finds',
  ],
 },
 'python': {'package': 'stream_timing', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The twelve requests and the limits exactly as the lesson files define them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every request its measures, the time of each chunk after the request, the alert as shipped, the reasons of the two measures, and its longest gap; the limits; the alerts of each way; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StreamTimingViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve requests appear as rows on an axis of seconds since each was sent: a thin line for the wait until the first token, and a bar for the stream with a tick where each chunk arrived; the request without a token says so in words. Then the total time is written at the end of each bar. A red line is drawn at eight seconds, the limit as shipped, and the word alert is written beside the five rows whose bar ends beyond it. A green line is drawn at two seconds, the limit for the first token, and the three waits that cross it turn red. Then the bar of the one stream that flows at 12.5 tokens a second turns red, and the reason found with the two measures is written beside each row. Lines at the bottom sum up each way, and the last step marks in amber the pause of 5.2 seconds that the practice variation finds. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/streamTimingModel.js, a JavaScript port of measure, alert_shipped, reasons, and the practice answer\'s longest_gap, that runs on python/fixtures/requests.json. tests/time-to-first-token-and-token-rate-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that the measures of every request equal those found another way from the stream token by token. The test also asserts that the line of each wait is as long as the time to the first token, that each bar runs from the first token to the last with one tick for each chunk at its time, that a bar ends beyond the red line exactly for the alerts as shipped and a wait crosses the green line exactly for the slow starts, that the words beside each row are those of the trace in their colors, that the amber mark spans the longest gap of r07 and nothing else, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
