"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/give-retries-a-budget-that-failures-use-up')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_requests_an_outage_of_eight_and_two_calls_that_fail_by_chance',
  'The input is twenty requests; the backend is down for eight of them in a row; one call fails by chance before the outage and one after it.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'while True runs until break; min and max keep a number in a range; a division gives a number with a fraction; in looks for an item in a list; or does not look at its second part when the first is true.'),
 ('backend', 'correctness', L, 'test_backend_is_down_for_the_outage_and_fails_once_for_two_requests',
  'The stand-in for the backend answers no call of the outage, fails the first try of two requests, and answers every other call.'),
 ('settle', 'correctness', L, 'test_settle_gives_half_a_token_back_and_takes_one_away',
  'settle gives half a token back for an answered call, never over 4, and takes one away for a failed call, never under 0.'),
 ('may-retry', 'correctness', L, 'test_may_retry_only_while_the_budget_is_over_half',
  'may_retry is true while the budget is over half of the maximum, and false at half.'),
 ('shipped-three-calls', 'failure', L, 'test_as_shipped_every_request_of_the_outage_is_called_three_times',
  'As shipped there are 38 calls for 20 requests, 18 of them retries; during the outage the backend gets 24 calls for 8 requests and answers none.'),
 ('rule-one-retry', 'evaluation', L, 'test_by_the_rule_sends_one_retry_into_the_outage_and_then_none',
  'With the rule there are 22 calls; the call that fails by chance before the outage is tried again; in the outage the budget falls to 2 after two calls, and no retry is sent after that: 9 calls for 8 requests.'),
 ('rule-slow-recovery', 'failure', L, 'test_the_budget_comes_back_slowly_and_one_retry_that_would_have_helped_is_not_sent',
  'After the outage three answered calls bring the budget to 1.5; the call of r18 fails by chance and is not tried again, though a second try would have been answered.'),
 ('rule-well-backend', 'evaluation', L, 'test_with_a_backend_that_is_well_both_ways_make_the_same_calls',
  'With a backend that is well, a single failure now and then is tried again as before: both ways make the same calls.'),
 ('rule-every-call', 'correctness', L, 'test_every_call_counts_first_tries_and_retries_alike',
  'The retry of a request takes a token like its first try.'),
 ('rule-limit-of-tries', 'correctness', L, 'test_with_a_larger_budget_a_request_is_still_tried_three_times_at_the_most',
  'With 10 tokens the budget allows more retries, and the limit of three tries for one request is what stops the first request.'),
 ('summed', 'correctness', L, 'test_summed_counts_calls_answered_requests_and_calls_of_the_outage',
  'summed gives the number of calls, the requests that were answered, and the calls for requests of the outage.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the list of requests as it is.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the refused request and what the budget went from and to, and writes nothing to stderr; as shipped the refused requests use the budget up.'),
 ('starter-catches-token-taken', 'failure', L, 'test_starter_check_catches_a_version_in_which_a_refusal_still_takes_a_token',
  'A version that does not try a refused request again but still takes a token for it is caught by the second check.'),
 ('starter-catches-retried-refusal', 'failure', L, 'test_starter_check_catches_a_version_that_tries_a_refused_request_again',
  'A version that leaves the budget as it is but tries a refused request again is caught by the first check.'),
 ('starter-catches-token-given', 'failure', L, 'test_starter_check_catches_a_version_in_which_a_refusal_gives_a_token_back',
  'A version in which a refusal gives a token back is caught by the second check: a refusal says nothing about the backend.'),
 ('starter-catches-no-retry', 'failure', L, 'test_starter_check_catches_a_version_that_tries_nothing_again',
  'A version that tries nothing again is caught by the third check: 6 of the 8 requests that can be answered are.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version with a for loop and break makes the same calls and prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-refusal', 'evaluation', L, 'test_answer_sends_a_refused_request_once_and_leaves_the_budget_as_it_is',
  'The answer makes 14 calls: each refused request once, with the budget as it was before, and both calls that fail by chance are tried again and answered.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the budget of the worked example.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'python/fixtures/requests.json is the requests, the outage, and the numbers of the budget of the lesson files, with the requests of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: every call as shipped and with the rule, each with the budget after it, what both came to, and both versions of the practice variation.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_half_a_slow_minute_becomes_an_outage_that_lasts_to_the_end_of_the_run',
  'In the seeded backend, as shipped, the gateway sends 243 calls a second in the last minute for about 80 requests a second, and none is answered in time.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_backend_is_well_again_74_seconds_after_the_slow_half_minute',
  'With the rule the gateway sends about one call for each request, the queue empties, and from second 164 the backend is well.'),
 ('seeded-no-retry', 'evaluation', M, 'test_without_any_retry_the_backend_is_well_again_as_fast_and_chance_failures_stay',
  'With no retry at all the backend is well again at the same second, and in the first minute 46 requests fail by chance where the rule loses none.'),
 ('seeded-grpc-numbers', 'evaluation', M, 'test_with_the_numbers_of_the_grpc_example_the_run_is_nearly_the_same',
  'A budget of 10 tokens that an answered call fills by a tenth gives nearly the same run, and the numbers of the lesson are back in place afterwards.'),
 ('seeded-well', 'evaluation', M, 'test_while_the_backend_is_well_the_rule_gives_up_one_request_and_no_retry_gives_up_240',
  'In five minutes without a slow half minute, retries turn 240 failures by chance into none as shipped, and into 1 with the rule.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs: as shipped the backend does not get well, and with the rule and with no retry it is well from second 165 and second 160.'),
 ('seeded-budget-range', 'correctness', M, 'test_the_budget_stays_in_its_range_and_allows_a_retry_only_over_half',
  'On 300 seeded runs of 60 calls the budget is what a plain count gives, stays between 0 and 4 in whole half tokens, and allows a retry only over 2.'),
 ('seeded-failure-share', 'evaluation', M, 'test_with_a_fifth_of_the_calls_failing_the_budget_holds_and_with_half_it_runs_out',
  'With 20, 30, and 50 of 100 calls failing, a retry is allowed after 87, 57, and 8 of 100 calls.'),
 ('seeded-requests-counted', 'correctness', M, 'test_no_request_is_lost_or_counted_twice_in_a_run',
  'In every run the answered and failed requests are no more than the calls that were sent and no more than the requests that came in.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'give-retries-a-budget-that-failures-use-up',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s gateway tries a failed call to the model backend again, up to three times in all. For one call that fails by chance that is right, but when the backend goes down every request is tried three times, and the gateway sends three times the load to a backend that is already failing.',
  'request': 'A worked Python example of one action: settle and may_retry, which keep a budget of tokens that a failed call takes one from and an answered call gives half of one back to, so that by_the_rule sends a retry only while the budget is over half. With the gateway as it shipped beside it, the exact output for twenty requests with an outage of eight, and one practice variation for requests that the backend refuses.',
  'inputs': [
   'REQUESTS, DOWN, ONCE, ATTEMPTS, MAX_TOKENS, and BACK, written inline in solution.py: twenty requests, the eight for which the backend is down, the two whose first try fails by chance, three tries at the most, four tokens, and half a token back',
   'No network: backend is a stand-in that says whether a call is answered',
  ],
  'outputs': [
   'settle returns the budget after a call; may_retry returns True or False; as_shipped and by_the_rule return the calls that were made, with the budget after each call for the rule; summed returns the calls, the answered requests, and the calls of the outage',
   'python solution.py prints, as shipped and with the rule, the calls for the requests, the answered and failed requests, and the calls during the outage, then the request that was not retried after the outage, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the requests answered and the calls made, that the refused requests were sent once each, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A failed call takes one token, an answered call gives half a token back, the budget stays between 0 and its maximum, and a retry is sent only while it is over half; every call counts, first tries and retries alike; a request is still tried three times at the most',
   'What shipped is in the file as as_shipped, with the same stand-in for the backend',
   'Ordinary Python only: numbers with names, min and max, a comparison as a result, for with range and break, while True with break, or and not, a tuple for each call, in on a list, a function that prints, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 38 calls with 24 into the outage of 8 requests, and with the rule 22 calls with 9, at the price of one retry that would have helped',
   'The budget is what a plain count gives on seeded runs, a retry is allowed only over half, and with a backend that is well both ways make the same calls',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'In a seeded backend with a queue that is slow for half a minute, what shipped sends 243 calls a second and none is answered in time for the rest of the run, and with the rule the backend is well 74 seconds later; the limits are measured too: with no retry at all it is well as fast, and in quiet times the rule gives up 1 request',
  ],
 },
 'python': {'package': 'retry_budget', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The twenty requests, the outage, the calls that fail by chance, and the numbers of the budget exactly as the files define them, with the requests of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every call as it shipped and every call with the rule, each with the budget after it, the calls, answers, and calls of the outage that both came to, the request that was not retried, and what both versions of the practice variation do, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RetryBudgetViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two rows of boxes, one box for each call in the order they were made: a low box is a retry, and a red box is a call that fails. The upper row is the gateway as it shipped: 38 calls, with a line over the outage, where every request has three red boxes. The lower row is the gateway with the rule: 22 calls, and under it a bar for the budget after each call, green while the budget is over half and gray when it is not. In the outage the budget is at half after two calls, and from there every request has one box. After the outage the bars grow by half a token a call, and one call that fails by chance is not tried again. Three lines say what the rule does, three give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/retryBudgetModel.js, a JavaScript port of backend, settle, may_retry, as_shipped, by_the_rule, and summed, and of both versions of run of the practice variation, that really makes the calls of python/fixtures/requests.json. tests/give-retries-a-budget-that-failures-use-up-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded requests against calls made another way, and checks what is drawn at every sampled moment.',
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
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
