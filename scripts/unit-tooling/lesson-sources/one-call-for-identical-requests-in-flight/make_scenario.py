"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/one-call-for-identical-requests-in-flight')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_requests_for_two_prompts_in_the_order_they_arrive',
  'The input is twelve requests in the order they arrive, eight for one prompt and four for another, from 0.0 to 5.0 seconds, and a call of 3.0 seconds; six requests for one prompt arrive before its first call is done.'),
 ('python-constructs', 'correctness', L, 'test_a_dictionary_remembers_and_zip_walks_two_lists_together',
  'A dictionary answers in and not in for a key and gives its value back; zip gives one item of each of two lists at a time, stops with the shorter one, and each item can be taken apart at once; round keeps one decimal; text is put together with plus and str; and two values come back into two names.'),
 ('shipped-own-calls', 'failure', L, 'test_what_shipped_makes_a_call_for_every_request_that_misses_the_cache',
  'serve_shipped makes 9 calls for the twelve requests and answers 3 from the cache; the answer is in the cache from the end of the first call, and a request before that makes a call of its own.'),
 ('rule-one-call', 'correctness', L, 'test_the_rule_starts_one_call_for_a_prompt_and_lets_the_others_wait_for_it',
  'serve makes 2 calls, lets 7 requests wait until the call for their prompt is done, and answers 3 from the cache; a request at the moment the call is done finds the answer in the cache; and each prompt has a call of its own.'),
 ('one-prompt-at-a-time', 'correctness', L, 'test_both_ways_agree_with_a_walk_through_one_prompt_at_a_time',
  'For six lists of requests and two times of a call, both ways give the calls and the answers that a walk through one prompt at a time gives.'),
 ('waited', 'correctness', L, 'test_waited_adds_up_the_time_from_arrival_to_answer',
  'waited gives 27.0 seconds as shipped and 17.4 with the rule; with the rule no request is answered later than as shipped or before it arrives; and the request that arrives at 2.6 waits 0.4 seconds.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'Every request that waits shares the fate of the one call: when the call takes thirty seconds, all of them are answered at thirty; an answer never grows old here; and two prompts that differ in one letter are two calls.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'Neither way changes the requests, and every call builds a new list of answers.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says an answer 67 seconds old was taken for fresh, and writes nothing to stderr; as shipped, every answer in the cache is fresh, and the eighteen requests need 2 calls.'),
 ('starter-catches-never-fresh', 'failure', L, 'test_starter_check_catches_a_version_for_which_nothing_is_fresh',
  'A version for which no answer is fresh is caught by the second check, with an answer of 37 seconds.'),
 ('starter-catches-strict', 'failure', L, 'test_starter_check_catches_a_version_that_lets_an_answer_die_at_its_last_second',
  'A version that compares with less than is caught by the third check, with an answer that is exactly as old as its time to live.'),
 ('starter-catches-constant', 'failure', L, 'test_starter_check_catches_a_version_that_uses_the_constant_and_not_the_value_handed_in',
  'A version that uses the constant of sixty seconds whatever is handed in is caught by the last check, with a time to live of ten seconds.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which works out the last moment at which the answer may be used and compares the arrival with it, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-fresh', 'correctness', L, 'test_answer_lets_an_answer_be_used_for_its_time_to_live_and_no_longer',
  'fresh is true up to and at the time to live and false after it; with sixty seconds the eighteen requests need 5 calls, and two requests after an answer has grown old share one call; with a time to live without end it is the worked example; and the shorter an answer lives, the more calls are made: 9, 6, 5, and 2 for four times to live.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the requests of the worked solution, and the starter says that every answer is fresh.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the time of a call and the twelve requests that solution.py defines, with the time to live and the six later requests of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every request with its arrival, its prompt, and what happens to it both ways and when it is answered; the calls and the waiting of each way; and the practice variation.'),
 ('random-requests', 'correctness', M, 'test_random_requests_are_served_as_one_prompt_at_a_time_says',
  'For 5,000 seeded lists of requests, both ways give what a walk through one prompt at a time gives; the rule makes one call for each prompt, never more calls than what shipped, and answers no request later than what shipped: 16,362 calls as shipped and 12,047 with the rule in all.'),
 ('random-time-to-live', 'correctness', M, 'test_answers_that_grow_old_are_served_as_one_prompt_at_a_time_says',
  'For 3,000 seeded lists and three times to live, the practice answer gives what a walk through one prompt at a time gives, and a shorter time to live never needs fewer calls.'),
 ('simulated-stream', 'evaluation', M, 'test_the_stream_is_20000_requests_for_1768_prompts',
  'The measurement is a seeded stream of 20,000 requests over 992.6 seconds for 1,768 different prompts, of which one is asked 2,460 times.'),
 ('simulated-steady', 'evaluation', M, 'test_in_a_steady_stream_the_rule_saves_67_calls_of_1835',
  'With answers that never grow old, the stream needs 1,835 calls as shipped and 1,768 with the rule, where 67 requests wait; the prompt that is asked most often gets 11 calls as shipped; and the average wait is 0.275 seconds against 0.270.'),
 ('simulated-time-to-live', 'evaluation', M, 'test_when_answers_live_for_a_minute_every_end_of_life_is_a_small_burst',
  'With answers that live for a minute, the stream needs 7,127 calls without sharing and 6,435 with it, 692 fewer; the prompt that is asked most often gets 131 calls without sharing and 16 with it.'),
 ('simulated-bursts', 'evaluation', M, 'test_a_burst_for_one_new_prompt_is_one_call_with_the_rule',
  'A burst of 40 requests for one new prompt within two seconds is 40 calls as shipped and 1 with the rule; 200 within four seconds are 154 and 1, with an average wait of 2.31 seconds against 1.08; and 200 within ten seconds are 59 and 1.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_requests_of_the_lesson_in_numbers',
  'For the twelve requests of the lesson: 9 calls and 27.0 seconds of waiting as shipped, 2 calls and 17.4 seconds with the rule, and 27 seconds of model time as shipped.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'one-call-for-identical-requests-in-flight',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit keeps the answer to a prompt in a cache, so that the same question is not sent to the model twice. Then a status page linked to one question, and many users asked it within the same seconds. The cache was empty, a model call takes three seconds, and every request that came before the first call had finished started a call of its own. The cache was filled after the first call, too late for the others.',
  'request': 'A worked Python example of one action: serve(requests, duration), which starts one model call for a prompt, lets every request that arrives while that call is in flight wait for it, and answers later requests from the cache; with waited, the seconds from arrival to answer added up; beside serve_shipped, what shipped; with the exact output for twelve requests and one practice variation, a time to live for an answer in the cache.',
  'inputs': [
   'REQUESTS, written inline in solution.py: twelve pairs of a time of arrival in seconds and a prompt, in the order they arrive',
   'DURATION, the seconds that one model call takes',
   'The practice variation adds TTL, the seconds for which an answer in the cache may be used, and LATER, six more requests one and two minutes on',
  ],
  'outputs': [
   'serve_shipped and serve return the number of model calls and a list of pairs, one for each request: what happened (call, wait, or cache) and the time at which the request was answered; waited returns seconds',
   'python solution.py prints a row for each request with what happens to it both ways and when it is answered, the totals (as shipped 9 model calls and 27.0 seconds of waiting; with the rule 2 model calls and 17.4 seconds), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the six later requests with what happens to them, that the eighteen requests need 5 model calls, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The requests are served in the order they arrive, by a walk through their times: nothing sleeps and nothing runs at the same time; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same requests',
   'Ordinary Python only: a dictionary with in and not in, if with elif and else, a value read back from the dictionary, a list of pairs built with append, two values returned at once, zip over two lists with pairs taken apart in the for, a sum that starts at 0.0, round, text put together with plus and str, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each request, the two totals, and OK',
   'Both ways give the calls and the answers that a walk through one prompt at a time gives, for the twelve requests and for 5,000 seeded lists; the rule makes one call for each prompt and answers no request later than what shipped',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a burst of 200 requests for one new prompt (154 calls, where the rule makes 1), on a steady stream of 20,000 requests (1,835 calls against 1,768), and on the same stream with answers that live for a minute (7,127 calls against 6,435)',
  ],
 },
 'python': {'package': 'single_flight', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The time of a call and the twelve requests exactly as solution.py defines them, with the time to live and the six later requests of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every request with its arrival, its prompt, and what happens to it both ways and when it is answered; the calls and the waiting of each way; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SingleFlightViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve requests are listed twice on one clock of seven seconds, in an upper panel for what shipped and a lower panel for the rule, each with a small mark at the moment it arrives. In the upper panel a red bar of three seconds is drawn for every request that starts a model call, nine of them, and a small white square for each of the three requests that are answered from the cache. Then the count is written beside the panel: 9 model calls and 27.0 seconds of waiting. In the lower panel a green bar is drawn for the first request for each prompt, two in all. Then the other requests are drawn: a thin white line from the arrival of a request to the end of the call that it waits for, seven of them, and the same three squares. The count beside the lower panel says 2 model calls and 17.4 seconds of waiting. A line at the bottom gives the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/singleFlightModel.js, a JavaScript port of serve_shipped, serve, waited, and the practice answer\'s serve with fresh, that runs on python/fixtures/requests.json. tests/one-call-for-identical-requests-in-flight-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port serves six lists of requests as a walk through one prompt at a time does, that every request has its mark in each panel, a bar for a call, a line for a wait, and a square for the cache, from its arrival to its answer on one scale of time, that every line of waiting ends where the call it waits for ends, that what shipped is drawn first, then the one call for each prompt, and then the requests that wait, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
