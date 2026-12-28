"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/key-the-cache-by-everything-that-changes-the-answer')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_nine_requests_that_differ_in_one_thing_from_the_first',
  'Nine requests with the same six fields. The second is the first with its params in another order; the third to the sixth each change one thing that changes the answer, the tenant, the model, the system prompt and the limit; the eighth and the ninth ask what the third and the fifth asked.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'json.dumps with sort_keys writes the names of a dictionary in sorted order, also inside another dictionary, and keeps the order of a list; the short separators leave the blanks out; 0 and 0.0 are written differently; sha256 takes bytes and gives 64 letters and digits; a row is taken apart in the line of a loop; dict copies the top of a dictionary only; zip with strict refuses lists of unequal length.'),
 ('by-prompt', 'correctness', L, 'test_by_prompt_gives_the_prompt_as_it_is',
  'by_prompt gives the prompt unchanged, so eight of the nine requests have one key; a request without a prompt raises KeyError.'),
 ('by-all', 'correctness', L, 'test_by_all_gives_one_key_for_the_same_content_and_another_for_every_field_that_changes_the_answer',
  'by_all gives one key of 64 signs for the same content in any order of the names, with or without an id and a user, and another key for another tenant, model, system prompt, prompt or params; the key is the hash of the text of the five fields; and for seeded requests two keys are the same exactly when a second way to make a key gives the same.'),
 ('by-all-refuses', 'failure', L, 'test_by_all_refuses_a_request_without_one_of_the_fields_and_a_value_that_json_cannot_write',
  'A request without one of the fields raises KeyError with the name of the field, and a value that JSON cannot write raises TypeError.'),
 ('made-for', 'correctness', L, 'test_made_for_names_the_settings_that_an_answer_depends_on',
  'made_for gives the tenant, the model, the system prompt and the limit of a request in a few words, and raises KeyError for params without a limit.'),
 ('serve', 'correctness', L, 'test_serve_answers_from_the_cache_only_when_the_key_is_there',
  'serve makes the key once for every request; the first request with a key is a call, and every later one gets what was kept for the first; every call of serve starts with an empty cache.'),
 ('told-counted', 'correctness', L, 'test_told_and_counted_say_what_was_served',
  'told gives call, cache, or cache with the settings that the answer was made for when they are not those of the request; counted gives how many came from the cache and how many of those were made for other settings, and refuses lists of unequal length.'),
 ('shipped', 'failure', L, 'test_as_shipped_six_of_nine_requests_get_an_answer_that_was_made_for_other_settings',
  'With the prompt as the key seven of the nine requests come from the cache, and six of them get the answer that was made for the first request: for another tenant, another model, another system prompt or another limit.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_three_of_nine_requests_come_from_the_cache_and_each_gets_its_own_answer',
  'With the rule the second, the eighth and the ninth request come from the cache, each with an answer made for its own settings, and six requests are calls, one for each key; for 40 seeded lists the rule serves no answer made for other settings and serves as a second way to make the key does.'),
 ('too-much', 'failure', L, 'test_a_key_with_too_much_in_it_never_hits_and_one_that_keeps_the_order_of_the_names_misses_the_second_request',
  'With the id in the key no request comes from the cache; and with the names in the order they came in, the second request, whose params are in another order, is a call of its own.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the requests as they were, and the params of the second request keep the order of their names.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about two requests with a temperature of 0.8, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_keeps_every_answer_and_makes_its_keys_as_the_worked_example_does',
  'The practice file has seven requests with three keys; as shipped every request may be kept, four come from the cache, two of them with an answer that was meant to vary; and both practice files make their keys as the worked example does and refuse what it refuses.'),
 ('starter-catches-request-level', 'failure', L, 'test_starter_check_catches_a_version_that_looks_for_the_temperature_in_the_request_itself',
  'A version that looks for the temperature in the request and not in its params keeps every answer, and is reported by the first check.'),
 ('starter-catches-never', 'failure', L, 'test_starter_check_catches_a_version_that_never_uses_the_cache',
  'A version that never uses the cache is reported by the second check.'),
 ('starter-catches-keyerror', 'failure', L, 'test_starter_check_catches_a_version_that_needs_the_temperature_to_be_named',
  'A version that reads the temperature with square brackets stops with a KeyError for a request that names none, and is reported by the third check.'),
 ('starter-catches-text', 'failure', L, 'test_starter_check_catches_a_version_that_compares_the_temperature_as_a_text',
  'A version that compares the temperature as a text takes 0.0 for another number than 0, and is reported by the fourth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, one with not, one with in, and one with an if, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: 2 from the cache, 5 calls of the model.'),
 ('answer-varies', 'evaluation', L, 'test_answer_serves_a_request_that_varies_by_a_call_every_time_and_keeps_no_answer_of_it',
  'With the answer a request with a temperature above zero is a call every time and its answer is not kept; requests with a temperature of zero, or with none, come from the cache from the second time on, also when requests that vary come in between.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same requests and the same fields.'),
 ('seeded-day', 'correctness', M, 'test_the_day_has_20000_requests_of_three_tenants_two_models_two_system_prompts_and_two_limits',
  'The seeded day has 20,000 requests: 9,930 from the first tenant, 1,024 for the new model, all in the second half, 8,000 after the system prompt changed, 2,986 that ask for a short answer, and 2,357 different questions, the most common asked 2,325 times.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_day_is_the_same_every_time_and_another_seed_gives_another',
  'The day is the same every time, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_three_in_four_requests_get_an_answer_that_was_made_for_other_settings',
  'With the prompt as the key 17,643 of 20,000 requests come from the cache, and 15,041 of them with an answer made for other settings: 11,345 for another tenant, 994 for the other model, 7,439 for the other system prompt and 5,084 for the other limit; the model is called 2,357 times.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_no_request_gets_such_an_answer_and_the_model_is_called_three_times_as_often',
  'With every field that changes the answer in the key 12,986 requests come from the cache and none with an answer made for other settings; the model is called 7,014 times.'),
 ('seeded-second-calculation', 'correctness', M, 'test_a_second_way_to_make_the_key_without_json_and_without_a_hash_agrees',
  'With the fields themselves side by side as the key, every request of the day is served as it is with the rule, and there are 7,014 different keys either way.'),
 ('seeded-deploy', 'evaluation', M, 'test_emptying_the_cache_at_every_deploy_leaves_the_answers_of_other_tenants_and_of_the_other_model',
  'With the cache emptied at both deploys and the prompt as the key, 12,359 requests still get an answer made for other settings; with the tenant in the key and no emptying 9,457, and with both 4,687.'),
 ('seeded-ttl', 'evaluation', M, 'test_keeping_an_answer_for_a_hundredth_of_the_day_makes_the_wrong_answers_fewer_and_does_not_end_them',
  'With the prompt as the key and an answer kept for a hundredth of the day, 8,757 requests come from the cache, 6,529 of them with an answer made for other settings, and the model is called 11,243 times.'),
 ('seeded-id', 'failure', M, 'test_a_key_with_the_id_of_the_request_in_it_never_hits',
  'With the id in the key every one of the 20,000 requests is a call of the model.'),
 ('seeded-cache', 'correctness', M, 'test_the_cache_of_the_measurement_is_that_of_the_worked_example_when_nothing_is_emptied_or_too_old',
  'Without emptying and with answers that never get too old, the cache of the measurement serves as the worked example does.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_as_shipped_half_of_the_requests_that_vary_get_a_kept_answer_and_with_the_answer_none',
  'On a day on which 4,056 of 20,000 requests ask for answers that vary, the practice file as shipped answers 1,932 of them from the cache; with the answer none, and the model is called 10,057 times where it was called 8,125 times.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'The counts of the worked example both ways, the calls of the model, the six answers made for the first request, the 64 signs of a key, and the two requests of the practice variation that come from the cache.'),
 ('requests-fixture', 'correctness', M, 'test_requests_fixture_is_the_lesson_input',
  'python/fixtures/requests.json is the fields, the nine requests of the worked example and the seven of the practice files, with the names of the params of the second request in the order it has them.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each request what it asks for and how it is answered as shipped and with the rule; the counts each way; and the requests of the practice variation with both versions.'),
 ('keys-fixture', 'correctness', M, 'test_keys_fixture_is_what_the_lesson_files_give_for_other_requests',
  'python/fixtures/keys.json holds what the lesson files give for 18 requests made by hand, the text of each key and the key itself, for 5 lists of them served every way, and for requests that are refused; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'key-the-cache-by-everything-that-changes-the-answer',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'The gateway of Orbit keeps the answers of the model in a cache, under the prompt. Then a second customer came, a new model took a share of the traffic, the system prompt got a second version, and some requests asked for a shorter answer. The prompt was the same in all of them, so the cache gave each one the answer that was made for the first. Nothing failed, and every answer looked like any other.',
  'request': 'A worked Python example of one action: make the key of the cache of every field that changes the answer, written in one fixed form and hashed, so that equal requests give equal keys and other requests give other keys. With the key that shipped, the prompt alone, beside it on the same nine requests, the exact output, and one practice variation in which a request whose answer is meant to vary is kept out of the cache.',
  'inputs': [
   'ROWS, written inline in solution.py: nine requests, each with an id, a tenant, a model, a version of the system prompt, params with a temperature and a limit of the answer, and a prompt',
   'FIELDS: the names of the five fields that change the answer',
   'No files and no network: a request is a dictionary, and the answer of the model is stood in for by the settings that it was made for',
  ],
  'outputs': [
   'by_prompt returns the key as shipped; by_all returns the key of the rule, the sha256 of the five fields as JSON with sorted names; made_for returns the settings of an answer in words; serve returns for each request whether it came from the cache and what its answer was made for; told and counted put that into words and numbers',
   'python solution.py prints for each request what it asked for and how it was answered each way, then how many came from the cache, how many of those were made for other settings, and the calls of the model, each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each of seven requests whether a call or the cache answered it, the two sums, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A request without one of the fields stops with KeyError, and a value that JSON cannot write with TypeError; a field that does not change the answer is left out of the key; the requests that are handed in are not changed by the functions',
   'What shipped is in the file as by_prompt, and is run on the same requests',
   'Ordinary Python only: a row taken apart in a for line, a dictionary built in a loop, json.dumps with sort_keys and separators, encode, hashlib.sha256 and hexdigest, a function handed over as a value, a dictionary as a cache, a pair made and taken apart, zip with strict, widths in an f-string, repr to compare before and after, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 7 of 9 requests come from the cache, 6 of them with an answer made for other settings, and with the rule 3 of 9 and none',
   'The key of the rule is the hash of the text of the five fields, the same for the same content in any order, and two keys are the same exactly when a second way to make a key, without JSON and without a hash, gives the same',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded day of 20,000 requests 15,041 get an answer made for other settings with the prompt as the key and none with the rule, which calls the model 7,014 times where 2,357 were made; the rivals are measured too: the cache emptied at every deploy, the tenant in the key, an answer kept for a hundredth of the day, and the id in the key',
  ],
 },
 'python': {'package': 'cache_key', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The fields of the key, the nine requests exactly as the file defines them, and the seven requests of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/keys.json', 'description': 'What the lesson files give for 18 requests made by hand, the text that each key is made of and the key itself, for lists of them served as shipped, with the rule and by both versions of the practice variation, and for requests that are refused; the test of the animation holds its port of the functions against this file.', 'sha256': sha('keys.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the nine requests what it asks for and how it is answered as shipped and with the rule; how many come from the cache each way, how many of those with an answer made for other settings, and the calls of the model; then the requests of the practice variation with both versions, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/CacheKeyViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each request has a line: its id, its prompt, and the settings that it asks for. In red, as shipped, the key is the prompt alone: a column shows a call or the cache, and where the answer from the cache was made for other settings it names them, with a red box; a second column says in which setting. Under the requests stands the text that the rule makes its key of. In green, the rule: three requests come from the cache, each with a green box. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/cacheKeyModel.js, a JavaScript port of by_prompt, by_all, made_for, serve, told and counted, and of the cacheable and serve of both practice files, that really serves the requests of python/fixtures/requests.json both ways; its key of the rule is the text that Python hashes. tests/key-the-cache-by-everything-that-changes-the-answer-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/keys.json for other requests, and checks what is drawn at every sampled moment.',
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
assert doc['visuals'][0]['check'] == 'trace-fixture'
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
