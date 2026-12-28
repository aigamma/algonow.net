import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/fall-back-only-on-errors-another-model-can-fix')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_three_models_and_four_requests',
  'The input is a chain of three models and four requests, each with what the models do with it: time out, be busy, or refuse; for the wrong request the two strict models refuse and the small one answers.'),
 ('stand-in', 'correctness', L, 'test_the_stand_in_answers_or_raises_the_error_of_a_client_library',
  'call answers, or raises TimeoutError, ConnectionError, or ValueError with a message that names the model, and writes every call down, also one that fails.'),
 ('goes-on', 'correctness', L, 'test_ask_goes_on_to_the_next_model_after_a_timeout_or_a_busy_model',
  'ask answers r1 with the large model, r2 with the medium one after a timeout, and r4 with the small one after a busy model and a timeout, and its result lists what failed before the answer.'),
 ('wrong-passed-on', 'failure', L, 'test_a_request_that_is_wrong_is_passed_on_at_once',
  'For the request with a field missing ask raises the ValueError of the large model after one call, and after two calls when the refusal comes from the second model.'),
 ('unexpected-passed-on', 'failure', L, 'test_an_error_that_nobody_expected_is_passed_on_as_it_is',
  'A KeyError from a mistake in the code leaves ask after one call as itself; what shipped tries it on all three models and raises that no model answered.'),
 ('nobody-answers', 'failure', L, 'test_when_every_model_times_out_or_is_busy_nobody_answers',
  'When every model times out or is busy, ask raises RuntimeError with a message that lists what failed model by model; a chain of no models answers nothing.'),
 ('shipped-weakest-answers', 'failure', L, 'test_what_shipped_lets_the_small_model_answer_a_request_that_is_wrong',
  'ask_shipped answers the wrong request with the small model after three calls, never passes an error on, and loses the reason when the last model refuses as well.'),
 ('walk-read-off', 'correctness', L, 'test_both_policies_equal_a_walk_read_off_what_each_model_does',
  'For the four requests and five more, both functions end and call the models as a walk read off what each model does, in which no error is raised or caught.'),
 ('nine-and-seven', 'correctness', L, 'test_the_four_requests_take_nine_calls_as_shipped_and_seven_with_the_rule',
  'The four requests take 1, 2, 3, and 3 calls as shipped and 1, 2, 1, and 3 with the rule.'),
 ('what-except-catches', 'correctness', L, 'test_an_except_clause_catches_the_types_it_names_and_what_derives_from_them',
  'A reset connection, which is a kind of ConnectionError, is a reason to fall back; a PermissionError, an error of the system that is neither a timeout nor a connection, is passed on after one call.'),
 ('own-list', 'correctness', L, 'test_every_result_has_a_list_of_its_own_for_what_failed',
  'Two calls of ask return equal lists of what failed that are not the same list.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the requests or the list of models.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that says r4 may go no further than the medium model and shows that the small one answered, and writes nothing to stderr.'),
 ('starter-catches-everyone', 'failure', L, 'test_starter_check_catches_a_version_that_asks_everyone_when_the_allowed_models_fail',
  'A version that asks the whole chain when the allowed part fails lets the small model answer r4, and is caught by the first check.'),
 ('starter-catches-one-short', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_the_weakest_model_off_too',
  'A version whose slice stops one place early leaves the weakest model out, and is caught by the second check on r2.'),
 ('starter-catches-fixed', 'failure', L, 'test_starter_check_catches_a_version_that_always_stops_at_the_second_model',
  'A version that always stops at the second model ignores the weakest model it is given, and is caught by the third check.'),
 ('starter-catches-swallowed', 'failure', L, 'test_starter_check_catches_a_version_that_swallows_the_error_of_a_wrong_request',
  'A version that catches the ValueError of a wrong request and returns nothing is caught by the fourth check, without a traceback.'),
 ('loop-version-reaches-output', 'correctness', L, 'test_a_version_that_collects_the_models_in_a_loop_also_prints_the_expected_output',
  'A version written another way, which collects the allowed models in a loop, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-chain-ends', 'correctness', L, 'test_answer_ends_the_chain_at_the_weakest_model_that_may_answer',
  'With medium, small, and large as the weakest model the answer gives the outcomes of a chain cut there for all four requests, raises the RuntimeError that names the failures, and passes on the ValueError of list.index for a name that is not a model.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s models, requests, stand-in, and ask unchanged.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the models and requests that solution.py defines, and the weakest model of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every request what each model does with it, and the walk as shipped, with the rule, and with a chain that ends at the medium model, each with its outcome, the models called, what failed, and the error passed on, then the calls in all.'),
 ('random-walks', 'correctness', M, 'test_random_requests_end_as_a_walk_read_off_what_each_model_does',
  'For two thousand seeded random requests on chains of one to three models both functions end and call the models as the walk read off the request, and every call before an answer is in the list of what failed.'),
 ('never-more-calls', 'correctness', M, 'test_the_rule_never_makes_more_calls_and_changes_nothing_when_no_model_refuses',
  'On two thousand seeded random requests the rule makes the same calls as what shipped and stops sooner or at the same place, and when no model refuses the two are the same.'),
 ('random-floors', 'correctness', M, 'test_the_practice_answer_is_the_walk_down_the_chain_cut_at_the_weakest_model',
  'On two thousand seeded random requests and weakest models the practice answer is the walk down the chain cut at that model, and no model after it is called.'),
 ('simulated-run', 'evaluation', M, 'test_the_simulated_run_has_20000_requests_and_1019_of_them_are_wrong',
  'The simulated run has 20,000 requests, of which 1,019 are wrong: the large and the medium model refuse them and the small one answers.'),
 ('simulated-unreported', 'evaluation', M, 'test_as_shipped_no_error_is_reported_and_the_small_model_answers_every_wrong_request',
  'As shipped all 20,000 requests get an answer and no error is reported; the small model answers 1,060 requests, of which 1,019, 96%, are the wrong ones.'),
 ('simulated-passed-on', 'evaluation', M, 'test_with_the_rule_the_1019_wrong_requests_are_passed_on_after_one_call_each',
  'With the rule the 1,019 wrong requests are passed on after one call each, and the large, medium, and small model answer 17,636, 1,304, and 41 requests.'),
 ('simulated-calls', 'evaluation', M, 'test_the_rule_saves_the_2038_calls_that_were_spent_on_wrong_requests',
  'The run takes 23,424 calls as shipped and 21,386 with the rule: 2,038 fewer, two for each wrong request.'),
 ('simulated-no-fallback', 'evaluation', M, 'test_without_a_fallback_1345_requests_would_have_ended_in_an_error',
  'With the large model alone, 1,345 requests that the medium or the small model answered end without an answer.'),
 ('lesson-calls', 'evaluation', M, 'test_the_four_requests_of_the_lesson_take_nine_calls_and_seven',
  'The four requests of the lesson take nine calls as shipped and seven with the rule.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'fall-back-only-on-errors-another-model-can-fix',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant asks a large model and falls back to a medium and then to a small one. The fallback caught every error. When a release built requests with a field missing, the two strict models refused them and the small one answered: for two days those users got the weakest model, at three calls for each request, and no error was reported.',
  'request': 'A worked Python example of one action: ask(request, models), which tries the models in order, goes on to the next one only after a TimeoutError or a ConnectionError, passes every other error on at once, and returns which model answered and what failed before it; beside ask_shipped, what shipped; with a stand-in for the model API, the exact output for four requests, and one practice variation, ask_within.',
  'inputs': [
   'MODELS, written inline in solution.py: large, medium, small, in the order of the chain',
   'REQUESTS: four dictionaries with an id, a description, and what each model does with the request: answers, times out, is busy, or refuses',
   'The practice variation adds the weakest model that may answer a request',
  ],
  'outputs': [
   'ask returns a dictionary with the model that answered, its answer, and a list of what failed before; it raises RuntimeError when no model answers, and lets every other error through',
   'python solution.py prints for each request who answers after how many calls, as shipped and with the rule: the wrong request is answered by the small model after 3 calls as shipped and passed on as a ValueError after 1 call with the rule, 9 calls against 7 in all, then what failed before the answer to r4, the error passed on for r3, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each request the outcome with any model and with a chain that goes no further than medium, where r4 gets no answer, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the model API is a stand-in function that raises built-in errors',
   'Only a TimeoutError, a ConnectionError, and what derives from them are a reason to try the next model; a ValueError, a KeyError, and any other error leave ask unchanged after the call that raised them; the models are called in the order of the chain; every result has its own list of failures; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two can be compared on the same requests',
   'Ordinary Python only: try and except in a loop, except with a tuple of error types, an error caught as a name and its type read, return inside try, raise after a loop, a list as a log, dict.get with a default, functions held in a tuple and called, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight walks, the calls in all, the two lines about r4 and r3, and OK',
   'For two thousand seeded random requests both functions end and call the models as a walk read off what each model does, and the rule makes the calls of what shipped and stops sooner or at the same place',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version that collects the models in a loop prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured in a simulated run of 20,000 requests: no error is reported, the small model answers 1,060 requests of which 1,019 are wrong, and the rule passes those on after one call each and saves 2,038 calls',
  ],
 },
 'python': {'package': 'model_fallback', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The models and the four requests exactly as solution.py defines them, and the weakest model of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every request what each model does with it and the walk down the chain as shipped, with the rule, and with a chain that ends at the medium model, each with its outcome, the models called, what failed, and the error passed on, then the calls in all, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ModelFallbackViz.jsx',
  'description': 'A short animation of the worked example, about thirty-four seconds in all. The three models stand across the top in the order of the chain, large, medium, small. Each of the four requests has a row of three boxes that say what each model does with it, and under them two rows of marks: the calls as shipped in amber and the calls with the rule in green. An outline is a call that failed, after which the next model was tried, and a filled mark is the call that ended the walk. The requests are played one after another: r1, answered by the large model after one call in both rows; r2, where the large model times out and the medium one answers after two calls in both; r3, the request with a field missing, where the amber marks go through two refusals to the small model, whose answer is drawn in red, and the green marks stop at the large model, where the error is passed on after one call; and r4, where a busy model and a timeout lead both rows to the small model after three calls. A red line says that as shipped the weakest model answers a wrong request and no error is reported, a line adds the calls up, 9 as shipped and 7 with the rule, and the last step marks where the chain of r4 ends in the practice variation, after the medium model, so that no model answers it. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/modelFallbackModel.js, a JavaScript port of call, ask_shipped, ask, and the practice answer\'s ask_within, with errors that carry the names of the Python errors, that runs on python/fixtures/requests.json. tests/fall-back-only-on-errors-another-model-can-fix-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port ends and calls the models as a walk read off what each model does for nine requests on chains of one to three models, that the marks drawn are the calls of the functions in the order of the chain and add up to the totals, that a walk is played call by call and its outcome waits for its last call, that the finished picture writes the outcome of every walk, and that the captions carry the measured results in the numbers solution.py prints. drawScene is exercised against a bare context at sampled moments.',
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
