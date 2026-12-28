"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/serve-by-due-time-so-chat-cannot-starve-a-batch-job')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_requests_that_keep_one_slot_busy',
  'Eight chat requests come every two seconds and need two seconds each, so chat alone keeps the slot busy; a batch job of four seconds comes at second 1 and an embedding job of two seconds at second 3; all the work is 22 seconds.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A heap hands out the smallest tuple first, and the second thing in a tuple decides between equal first ones, so the dictionary in third place is compared only when both are equal, which is an error; zip of a list with itself from the second item on gives the neighbors; a dictionary keeps the order in which its keys went in; an empty list counts as false; and list makes a copy that can grow alone.'),
 ('served-as-shipped', 'failure', L, 'test_served_as_shipped_goes_by_the_kind_and_then_by_who_came_first',
  'As shipped every chat request goes before the embedding job and the batch job, which start at seconds 16 and 18, when no chat request is left: they wait 13 and 17 seconds.'),
 ('served-by-due-time', 'correctness', L, 'test_served_with_the_rule_goes_by_the_due_time_and_then_by_who_came_first',
  'With the rule the embedding job, due at second 7, starts at second 8, and the batch job, due at second 9, at second 12; a chat request that comes 7 seconds after a batch job goes before it, and one that comes 8 seconds after it is due with it and stands behind it, since the job came first.'),
 ('idle-slot', 'correctness', L, 'test_served_lets_an_idle_slot_wait_for_the_next_request',
  'A batch job that comes to an idle slot starts at once, whatever its kind; a request with no work starts and ends in one moment; no request gives no start; and the clock starts at second 0.'),
 ('served-refuses', 'failure', L, 'test_served_refuses_requests_out_of_order_and_two_with_one_id',
  'Requests that are not in the order in which they come, and two requests with one id, raise ValueError with a message that names them; a kind that the table does not have and a request that lacks a field raise KeyError.'),
 ('served-second-calculation', 'correctness', L, 'test_served_is_what_a_second_calculation_gives',
  'For 120 seeded lists of requests served gives the starts, in the order of service, of a second calculation that looks at every waiting request at every turn; the two keys give another order for at least 50 of the lists.'),
 ('never-idle', 'correctness', L, 'test_the_slot_is_never_idle_while_a_request_waits_and_both_ways_end_together',
  'On seeded lists every request is served once and never before it comes, each start is the end of the request before it or the next arrival, whichever is later, and both ways end in the same second.'),
 ('longest-wait', 'correctness', L, 'test_longest_is_the_longest_wait_of_one_kind',
  'As shipped the longest waits are 0, 13 and 17 seconds for chat, embedding and batch; with the rule they are 6, 5 and 11; a kind without a request waits 0.'),
 ('later-requests', 'evaluation', L, 'test_what_comes_after_the_due_time_of_a_request_cannot_hold_it_up',
  'With eight more chat requests the batch job waits 33 seconds as shipped and 11 with the rule, as before; and on 150 seeded lists no request starts later with the rule when the requests that come after its due time are there, while as shipped at least 80 do.'),
 ('patience-is-a-dial', 'evaluation', L, 'test_a_patience_of_nothing_is_the_order_of_arrival_and_a_long_one_the_shipped_order',
  'With a patience of 0 for every kind the requests are served in the order in which they come, and with a patience longer than any list the starts are the shipped ones.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the requests and the two tables as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a batch job whose own patience was not looked at, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_looks_at_the_kind_alone',
  'As shipped the practice file serves its ten requests as the worked example does: the batch job with a patience of its own of 2 seconds waits 11 seconds, and the chat request with one of 20 does not wait.'),
 ('starter-catches-not-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_put_the_own_patience_in_place_of_the_other',
  'A version that adds the two, one that takes the own patience for the due time itself, and one that takes the longer of the two are reported by the first check, with the due time that each gives.'),
 ('starter-catches-or', 'failure', L, 'test_starter_check_catches_a_version_that_takes_a_patience_of_nothing_for_none',
  'A version that writes or in place of the default takes a patience of 0 for none, and is reported by the second check.'),
 ('starter-catches-shorter', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_shorter_of_the_two',
  'A version that takes the shorter of the two is reported by the third check: a patience longer than that of the kind counts as well.'),
 ('starter-catches-missing', 'failure', L, 'test_starter_check_catches_a_version_that_wants_a_patience_on_every_request',
  'A version that reads the patience of the request with brackets raises for a request without one and is reported by the fourth check; one that takes 0 for it is reported by the fifth.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that asks whether the request has a patience and one that tries and catches, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: the batch job b1 waits 3 s and the chat request c4 14 s.'),
 ('answer-own-patience', 'evaluation', L, 'test_answer_puts_a_patience_on_the_request_in_place_of_that_of_its_kind',
  'With the answer a patience on the request counts, also when it is 0, longer than that of the kind, or not whole; the batch job is due at second 3 and starts at second 4, and the chat request is due at second 26 and goes last; a kind without a patience is an error also for a request that has its own.'),
 ('practice-served', 'correctness', L, 'test_the_practice_files_serve_as_the_worked_example_does',
  'The served of both practice files gives the starts and the errors of the worked example, for 14 lists of requests made by hand and 60 seeded lists, under both keys.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same requests, the same table and the same served.'),
 ('seeded-hour', 'correctness', M, 'test_the_hour_has_2570_requests_and_ten_minutes_with_more_work_than_the_slot_can_do',
  'The seeded hour has 1,964 chat requests, 505 embedding jobs and 101 batch jobs; the slot has work for 80 in 100 seconds of the hour, and for 103 in 100 seconds of the ten minutes in which chat comes faster.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_hour_is_the_same_on_every_run_and_another_seed_gives_another',
  'The seeded hour is the same on every run, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_a_batch_job_waits_over_seven_minutes',
  'As shipped 95 in 100 chat requests wait under 5.8 s; the longest wait of an embedding job is 112.9 s and that of a batch job 429.3 s, with 3 batch jobs over five minutes; a second calculation gives the same starts.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_longest_wait_of_a_batch_job_is_230_seconds_and_chat_is_as_it_was',
  'With a patience of 120 s for embedding jobs and 240 s for batch jobs the longest wait of a batch job is 230.8 s and none waits over five minutes; 9 chat requests wait more than ten seconds where 7 did; the longest wait of an embedding job is 129.9 s where it was 112.9 s.'),
 ('seeded-shorter-patience', 'evaluation', M, 'test_a_shorter_patience_moves_the_waiting_from_batch_to_chat',
  'With half the patience the longest wait of a batch job is 139.5 s and 211 chat requests wait more than ten seconds; with no patience the requests are served as they come and 557 do; with a patience of an hour the order is the shipped one; the mean wait of all requests grows from 4.6 s to 8.4 s on the way.'),
 ('seeded-turn-in-ten', 'evaluation', M, 'test_a_turn_in_ten_for_the_request_that_came_first_costs_chat_as_much_and_the_embedding_jobs_more',
  'By the kind with every tenth turn for the request that came first, 216 chat requests wait more than ten seconds; the longest wait of a batch job is 124.6 s and that of an embedding job 143.6 s, longer than as shipped.'),
 ('seeded-promoted', 'evaluation', M, 'test_a_request_that_leaves_its_kind_after_a_wait_is_served_much_the_same',
  'A batch job that counts as chat once it has waited 240 s waits 240.6 s at most, and 32 chat requests wait more than ten seconds where the due time has 9.'),
 ('seeded-changing-keys', 'evaluation', M, 'test_keys_that_change_while_a_request_waits_give_the_same_order_for_more_work',
  'A level that sinks with every second of waiting, worked out again for every waiting request at every turn, serves all 2,570 requests in the order of the due times, and works out 14,411 keys where the due time needs 2,570.'),
 ('seeded-other-seed-and-heavier-burst', 'evaluation', M, 'test_another_seed_and_a_heavier_burst',
  'With another seed the longest wait of a batch job goes from 521.4 s to 262.7 s and 114 chat requests wait more than ten seconds where 5 did. When the burst asks for 126 in 100 seconds, 95 in 100 chat requests wait under 85.0 s with the rule and under 14.5 s as shipped; a turn in ten keeps chat at 66.5 s there and lets an embedding job wait 410.6 s.'),
 ('seeded-cut-short', 'evaluation', M, 'test_what_comes_after_its_due_time_does_not_hold_the_slowest_batch_job_up',
  'The batch job that waits 429.3 s as shipped waits 154.2 s with the rule; without the 1,449 requests that come after its due time it waits 154.2 s with the rule, the same, and 254.2 s as shipped.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_a_batch_job_with_a_patience_of_its_own_waits_eleven_seconds_and_not_229',
  'Every fifth batch job of the hour, 20 in all, says that its patience is 10 s: as the starter ships the longest of them waits 228.8 s, and with the answer 11.2 s; 18 chat requests then wait more than ten seconds where 9 did.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example_and_of_the_hour',
  'At second 12 the batch job, a chat request from second 10 and one from second 12 wait, and the batch job is due first; with the rule four chat requests wait, 6 s at most; in the hour 397 requests that came after the batch job that waits longest went before it as shipped, the last of them 7.1 minutes after it.'),
 ('requests-fixture', 'correctness', M, 'test_requests_fixture_is_the_lesson_input',
  'python/fixtures/requests.json is the two tables and the requests of the worked example, the eight chat requests that come later, and the requests of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each request its due time and its start both ways, the order of service and the longest wait of each kind, the request that waits longest and its wait when more requests come, and both versions of the practice variation.'),
 ('serving-fixture', 'correctness', M, 'test_serving_fixture_is_what_the_lesson_files_give_for_other_requests',
  'python/fixtures/serving.json holds what the lesson files give for 29 lists of requests made by hand, 60 seeded lists, and 11 lists with a patience on some requests for both versions of the practice variation; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'serve-by-due-time-so-chat-cannot-starve-a-batch-job',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s model gateway has one model slot. It serves chat before embedding jobs, and those before batch jobs. When chat comes as fast as the slot can serve it, a batch job waits for as long as chat keeps coming: the kind alone decides, and how long a request has waited counts for nothing.',
  'request': 'A worked Python example of one action: give every kind a patience in seconds, make a request due at the second it comes plus the patience of its kind, and serve the request that is due first. With the shipped order beside it on the same requests, the exact output, and one practice variation in which a request carries a patience of its own.',
  'inputs': [
   'REQUESTS, written inline in solution.py: ten requests in the order in which they come, each with an id, the second it comes, its kind and its seconds of work',
   'LEVEL and PATIENCE: for each of three kinds its level as shipped, and its patience in seconds with the rule',
   'No files and no network: a request is a dictionary of four values',
  ],
  'outputs': [
   'level and due return the key of a request as shipped and with the rule; served returns the second at which each request starts, by id and in the order of service; longest the longest wait of one kind',
   'python solution.py prints for each request when it starts and how long it waits, as shipped and with the rule, the order of service and the longest wait of each kind both ways, the wait of the batch job when eight more chat requests come, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the due time, the start and the wait of each request, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Requests that are not in the order in which they come, and two requests with one id, stop with ValueError; a kind that the table does not have is a KeyError; the requests and the tables are not changed by the functions',
   'What shipped is in the file as level, the key that served is given for the shipped order',
   'Ordinary Python only: heappush and heappop on a tuple of three, a function handed over as a value, zip over the neighbors of a list, while with or and a list as a condition, a dictionary that keeps the order of its keys, a copy of a list, widths in an f-string, a chained comparison, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the batch job waits 17 s, and with the rule 11 s',
   'The starts are those of a second calculation that looks at every waiting request at every turn, by hand on the ten requests and on seeded lists; the slot is never idle while a request waits; and what comes after the due time of a request does not change its start',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded hour of 2,570 requests a batch job waits 429.3 s as shipped and 230.8 s at most with the rule, with chat as it was; the rivals are measured too: a shorter patience, the order of arrival, a turn in ten for the request that came first, a request that leaves its kind after a wait, and keys that change at every turn; and a heavier burst shows where chat pays',
  ],
 },
 'python': {'package': 'due_time', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The two tables and the ten requests exactly as the file defines them, the eight chat requests that come later, and the table and the requests of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/serving.json', 'description': 'What the lesson files give for 29 lists of requests made by hand, with the name of the error where there is one, for 60 seeded lists of requests all four ways, and for 11 lists with a patience on some requests with both versions of the practice variation; the test of the animation holds its port of the functions against this file.', 'sha256': sha('serving.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The kinds with their level and their patience; for each request the second it comes, its work, its due time and its start as shipped and with the rule; the order of service and the longest wait of each kind both ways; the request that waits longest and its wait when more requests come later; then both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/DueTimeViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each request has a lane along an axis of seconds, with a mark where it comes. In red, as shipped, a clock runs: a thin line while a request waits and a bar while it has the slot, so that the batch job starts at second 18, after every chat request. Then each request gets its due time, and in green the slot serves whoever is due first: the batch job starts at second 12. The wait of each request stands at the right, both ways. Three lines give the longest waits and what happens when more requests come later. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/dueTimeModel.js, a JavaScript port of level, due, served and longest, and of both versions of due of the practice variation, that really serves the requests of python/fixtures/requests.json. tests/serve-by-due-time-so-chat-cannot-starve-a-batch-job-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/serving.json for other requests, and checks what is drawn at every sampled moment.',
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
