"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/give-the-slot-back-when-a-call-fails')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_requests_three_slots_and_three_calls_that_fail',
  'The input is three slots and ten requests; the calls of the second, the fifth, and the seventh fail, so that three requests come after the last slot is lost.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'finally runs when try is left by return, before the caller has the value, and when it is left by an error, which goes on unchanged; one except with two kinds catches both and nothing else; the error of a cancelled task is no Exception; and a function that returns a stream has left its try before the first token.'),
 ('model', 'correctness', L, 'test_model_answers_or_raises',
  'The stand-in answers, or raises TimeoutError or ConnectionError with a message that names the request.'),
 ('as-shipped-loses-a-slot', 'failure', L, 'test_as_shipped_loses_a_slot_with_every_call_that_fails',
  'As shipped a call that answers gives its slot back and a call that fails leaves it taken; after three such calls a request is refused with no call running, and its call is not made.'),
 ('rule-gives-back', 'correctness', L, 'test_by_the_rule_gives_the_slot_back_whatever_the_call_does',
  'With the rule the slot comes back after an answer and after five kinds of error, two of which are no Exception, and the error that arrives is the one that was raised; as shipped each of the five costs the slot.'),
 ('no-slot-free', 'correctness', L, 'test_no_slot_is_taken_when_none_is_free',
  'A request that gets no slot makes no call and gives nothing back: the count stays where it was.'),
 ('calls-inside-calls', 'correctness', L, 'test_the_slot_is_taken_while_the_call_runs_and_the_limit_holds_for_calls_inside_calls',
  'A call that sends a second request through the same gateway holds one slot while the second holds another; with two slots the third is refused; an error that passes through two calls gives both slots back.'),
 ('serve', 'correctness', L, 'test_serve_reports_what_became_of_each_request',
  'serve reports what became of each request and the slots taken after it, for both versions and for limits of 0, 1, and 4.'),
 ('helpers', 'correctness', L, 'test_those_and_listed_name_the_requests_of_one_outcome',
  'those gives the requests of one outcome, and listed a count with the names behind it, or just 0.'),
 ('error-arrives', 'evaluation', L, 'test_with_the_rule_the_error_still_reaches_the_caller',
  'finally hides nothing: both versions report the same three calls as failed, with the message of the error unchanged, and the rule answers the three requests that were refused.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the requests and the list of calls that fail as they are, and the count ends where it began.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names what it counted, and writes nothing to stderr; as shipped it gives every slot back and counts no timeout.'),
 ('starter-catches-every-failure', 'failure', L, 'test_starter_check_catches_a_version_that_counts_every_call_that_fails',
  'A version that counts every call that fails is caught by the first check: 3 where two calls ran out of time.'),
 ('starter-catches-kept-error', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_error_to_itself',
  'A version that counts the timeout and does not raise it again is caught by the second check: 1 of 3 errors arrived.'),
 ('starter-catches-lost-slot', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_slot_back_only_where_it_looks',
  'A version that gives the slot back in the except block and has no finally is caught by the third check: the call that loses its connection costs a slot.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which notes the timeout in a variable and counts it in finally, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-counts-timeouts', 'evaluation', L, 'test_answer_counts_a_call_that_runs_out_of_time_and_passes_the_error_on',
  'The answer counts only TimeoutError, passes on the error that was raised, gives the slot back every time, and counts nothing for a request that is refused.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, as shipped the practice file is the rule of the lesson, and both have the input of the worked example.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the limit, the ten requests, and the three calls that fail that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each version what became of every request, the slots taken while its call ran, and the slots still taken after it; and what the practice variation counts.'),
 ('seeded-run', 'evaluation', M, 'test_the_run_is_6000_seeded_requests_at_three_a_second',
  'The seeded run has 6,000 requests in 33 minutes and is the same for the same seed; 39 calls run out of time, 14 lose their connection, and 33 are cancelled.'),
 ('seeded-no-limit', 'evaluation', M, 'test_without_a_limit_twelve_calls_run_at_once',
  'With no limit nothing is refused, and 12 calls run at once at the most.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_limit_holds_and_no_slot_is_lost',
  'With the rule and 8 slots, 51 of 6,000 requests are refused, never more than 8 calls run, the count is the number of running calls at every moment, and it ends at 0.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_every_request_is_refused_from_request_1229_on',
  'As shipped 8 calls that fail or are cancelled cost the 8 slots, and from request 1,229 on, six and a half minutes in, every request is refused: 5,337 of 6,000.'),
 ('seeded-first-slots', 'failure', M, 'test_the_first_lost_slots_already_cost_requests',
  'Up to the first lost slot both versions refuse the same 3 requests; of the first 500 requests what shipped refuses 77 and the rule 11, and of the first 1,000 it is 390 and 14.'),
 ('seeded-except-exception', 'failure', M, 'test_except_exception_loses_a_slot_with_every_cancelled_request',
  'A repair with except Exception gives the slot back for 12 calls that fail and loses it for each of 8 cancelled calls: from request 2,661 on every request is refused.'),
 ('seeded-inside-try', 'failure', M, 'test_a_slot_taken_inside_try_lets_more_calls_in_than_the_limit',
  'With the slot taken inside try, each of 3 refused requests gives back a slot that it never took: the count ends at minus 3, and 11 calls run at once against a limit of 8.'),
 ('seeded-expiry', 'evaluation', M, 'test_a_slot_that_expires_brings_lost_slots_back_and_can_let_too_many_calls_in',
  'Slots that expire after 5 seconds keep the limit and refuse 69 requests where the rule refuses 51; slots that expire after 2 seconds let 9 calls run at once against a limit of 8.'),
 ('seeded-more-slots', 'failure', M, 'test_more_slots_only_put_the_end_off',
  'With 32 slots, where the rule refuses nothing, what shipped refuses every request from request 2,455 on.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs: the rule refuses 39 and 63 requests and loses no slot, and what shipped refuses everything from request 669 and from request 1,327 on.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_answer_counts_the_calls_of_the_run_that_ran_out_of_time',
  'In the seeded run the practice answer counts 38 timeouts, one for each call that got a slot and ran out of time, and changes nothing else.'),
 ('killed-process', 'failure', M, 'test_finally_does_not_run_in_a_process_that_is_killed',
  'A process that is killed while it waits inside try prints nothing more: its finally never runs.'),
 ('with-statement', 'correctness', M, 'test_the_with_statement_gives_back_on_an_error_as_finally_does',
  'A with statement on a semaphore of the standard library gives the slot back after an error inside it.'),
 ('seeded-plain-count', 'correctness', M, 'test_one_after_another_both_versions_do_what_a_plain_count_says',
  'On 300 seeded lists of requests, with limits of 0 to 5, both versions report what a plain count without any error handling says.'),
 ('seeded-same-every-time', 'correctness', M, 'test_the_world_is_the_same_every_time',
  'The world with overlapping calls gives the same result twice, and a shorter run is the beginning of the long one.'),
 ('seeded-count-is-true', 'correctness', M, 'test_in_the_world_no_version_runs_more_calls_than_slots_and_only_the_rule_keeps_the_count_true',
  'On 12 seeded worlds with limits of 1 to 9, no version of the lesson runs more calls than slots, the rule keeps the count equal to the running calls, and what shipped ends with one slot lost for every call that failed or was cancelled.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'give-the-slot-back-when-a-call-fails',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s gateway lets at most three calls to the model run at once and counts the slots that are taken. A request takes a slot before its call and gives it back after it. As shipped, the slot was given back on the line after the call, and a call that raises an error never reaches that line. Every failed call cost one slot, and after the third the gateway refused every request, with no call running.',
  'request': 'A worked Python example of one action: by_the_rule, which takes a slot before try, makes the call inside try, and gives the slot back in finally, so that the slot comes back when the call returns and when it raises, while the error still goes on to the caller; with the version that shipped beside it, the exact output for ten requests of which three fail, and one practice variation that counts the calls that ran out of time.',
  'inputs': [
   'LIMIT, REQUESTS, and FAILS, written inline in solution.py: three slots, ten requests that come one after another, and the three calls that fail with the way each fails',
   'No model and no network: model is a stand-in that answers, or raises TimeoutError or ConnectionError. The calls run one after another; calls that overlap are in the measurement',
  ],
  'outputs': [
   'as_shipped and by_the_rule return the answer of the call, or None when no slot is free, and let an error of the call pass; serve returns what became of each request and the slots still taken after each',
   'python solution.py prints, for what shipped and for the rule, the slots taken after each request, the requests that were answered, failed, and refused, and the slots taken at the end, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the counts with the calls that ran out of time, the slots taken at the end, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A slot is taken before try and given back in finally; a request that gets no slot makes no call and gives nothing back; the error of a call is not caught by the gateway',
   'What shipped is in the file as as_shipped, and both versions are run by the same serve on the same requests',
   'Ordinary Python only: a dictionary for the state, get that gives None, raise with a message, a function handed in, an early return, try and finally, return inside try, two kinds of error in one except, is None, a list of zeros, a text built piece by piece, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 4 answered, 3 failed, 3 refused, and 3 slots taken at the end; with the rule 7 answered, 3 failed, 0 refused, and 0 slots taken',
   'With the rule the slot comes back after an answer and after every kind of error, also one that is no Exception, and the error that arrives is the one that was raised; a request that gets no slot leaves the count as it was',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 6,000 seeded requests whose calls overlap, at a gateway with 8 slots, the rule never runs more than 8 calls and loses no slot, while what shipped refuses every request from request 1,229 on; the limits are measured too: a repair with except Exception ends at request 2,661, slots that expire after 2 seconds let 9 calls run at once, and a process that is killed never runs its finally',
  ],
 },
 'python': {'package': 'slot_back', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The limit, the ten requests, and the three calls that fail exactly as the files define them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each version what became of every request, the slots taken while its call ran, and the slots still taken after it; and what the practice variation counts, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SlotBackViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. There is a row for the gateway as shipped and a row for the rule, each with a column for every request: its name, what became of it, and three small boxes for the slots. As shipped the requests are walked through in three steps: the slot of a call is bright while the call runs, each call that fails leaves one more box red, and after the third the last three requests are refused. With the rule every box is free again after every request, and a green mark stands under each of the three calls that failed. Then four lines for each version walk through the call of the second request: where the line that gives the slot back is skipped as shipped, finally runs. A last line gives the practice variation, and three lines at the bottom the results.',
  'correctness': 'The animation is driven by visuals/slotBackModel.js, a JavaScript port of model, as_shipped, by_the_rule, and serve, and of the handle of the practice answer, that really runs the requests of python/fixtures/requests.json. tests/give-the-slot-back-when-a-call-fails-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded requests against a plain count, and checks what is drawn at every sampled moment.',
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
