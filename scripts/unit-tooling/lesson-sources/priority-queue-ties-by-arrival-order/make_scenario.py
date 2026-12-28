"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/priority-queue-ties-by-arrival-order')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_requests_of_three_kinds_whose_ids_are_in_no_order',
  'The input is eight requests with their own ids, of the kinds chat, embed, and batch; inside chat and inside batch the order of the ids is neither the order of arrival nor its reverse.'),
 ('tuples-from-the-left', 'correctness', L, 'test_tuples_are_compared_from_the_left_and_a_tie_goes_on_to_the_next_thing',
  'Tuples are compared from the left: the priority decides when it differs, the id decides a tie as shipped, the arrival decides it with the rule, and ids are compared as text, so that r10 sorts before r9.'),
 ('two-keys', 'correctness', L, 'test_the_two_keys_of_a_request',
  'key_shipped gives the priority and the id whatever the arrival is, key gives the priority, the arrival, and the id, and the id is the last thing in both.'),
 ('rule-order', 'correctness', L, 'test_with_the_rule_a_kind_is_served_in_order_of_arrival',
  'With the rule the requests are served m2c, b4q, w8n, t1a, e5w, k7f, d9x, p3r: chat, then embed, then batch, each kind in the order of its arrival, as an order made with a line for every kind and no heap.'),
 ('shipped-order', 'failure', L, 'test_what_shipped_serves_a_kind_in_the_order_of_its_ids',
  'As shipped the requests are served b4q, m2c, w8n, e5w, t1a, d9x, k7f, p3r: every kind in the order of its ids as text, six of the eight requests out of their turn.'),
 ('same-kinds', 'correctness', L, 'test_both_orders_serve_the_same_requests_and_the_same_kind_at_every_place',
  'Both orders serve every request once and the same kind at every place: the mistake is inside a kind, never between kinds.'),
 ('heap-is-a-list', 'correctness', L, 'test_a_heap_is_a_list_whose_first_entry_is_the_smallest',
  'A heap is a plain list whose first entry is the smallest; heappop hands the entries out smallest first and leaves an empty list, which is false.'),
 ('request-in-a-pair', 'failure', L, 'test_with_the_request_itself_in_a_pair_a_tie_cannot_be_decided',
  'With the request itself in a pair, a tie makes Python compare two dictionaries and raise TypeError; with the number of the arrival before it, the request is never compared and the order is that of the rule.'),
 ('edges', 'correctness', L, 'test_no_requests_one_request_and_requests_of_one_kind',
  'No requests give an empty order; requests of one kind are served first come, first served with the rule and by id as shipped; and when the ids happen to rise with the arrivals the two keys give the same order.'),
 ('any-key', 'correctness', L, 'test_served_takes_any_function_that_makes_a_key',
  'served takes any function that makes a key: with the arrival negated the newest request of a kind is first, which is not what shipped either, and with the arrival alone the priorities are gone.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the requests or the priorities, and every call returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says the paid chat request w8n is served first and shows the order of the rule, and writes nothing to stderr.'),
 ('starter-catches-after-arrival', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_plan_after_the_arrival',
  'A version that puts the plan after the arrival changes nothing, and is caught by the first check.'),
 ('starter-catches-before-priority', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_plan_before_the_priority',
  'A version that puts the plan before the priority serves the paid batch job before chat, and is caught by the second check.'),
 ('starter-catches-no-arrival', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_arrival_out',
  'A version that leaves the arrival out serves the rest of a kind by id, and is caught by the second check.'),
 ('starter-catches-inverted', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_paid_requests_the_higher_number',
  'A version that gives the paid requests the higher number serves them last, and is caught by the first check.'),
 ('starter-catches-fixed', 'failure', L, 'test_starter_check_catches_a_version_with_the_paid_requests_written_into_it',
  'A version with the two paid requests written into it ignores the set it is given, and is caught by the third check.'),
 ('starter-catches-any-paid', 'failure', L, 'test_starter_check_catches_a_version_that_puts_every_request_on_the_paid_plan_when_any_is',
  'A version that treats every request as paid when any is, and serves the newest first, is caught by the second check.'),
 ('starter-catches-chat-only', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_plan_for_chat_only',
  'A version that looks at the plan for chat only leaves the paid batch job last, and is caught by the second check.'),
 ('truth-value-version-reaches-output', 'correctness', L, 'test_a_version_that_uses_a_truth_value_for_the_plan_also_prints_the_expected_output',
  'A version written another way, with a truth value in place of the number for the plan, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('any-order-of-a-set', 'correctness', L, 'test_the_output_is_the_same_in_whatever_order_a_set_is_walked',
  'Under twelve seeds for the hashes of text, among which the set of the two paid requests is walked in both orders, practice_answer.py prints the same expected output.'),
 ('answer-paid-first', 'correctness', L, 'test_answer_serves_the_paid_requests_of_a_kind_first_and_each_group_as_it_came',
  'The answer puts 0 for a paid request and 1 for any other between the priority and the arrival; for eight choices of paid requests the order equals one made with lines, paid first; with none or all paid it is the order of the rule; and the practice file serves as the worked example does.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s priorities, requests, key, and served unchanged.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the priorities and the requests that solution.py defines, and the paid requests of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the requests as they arrived, the order of service as shipped and with the rule, the three orders of every kind, the number of requests out of their turn, and the order of the practice variation.'),
 ('random-orders', 'correctness', M, 'test_random_requests_are_served_by_kind_and_inside_a_kind_as_they_came',
  'For two thousand seeded random sets of requests the order with the rule equals the order made with lines, what shipped equals the lines sorted by id, both serve the same kind at every place, and they differ in 1,817 of the runs.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_puts_the_paid_requests_of_a_kind_first',
  'For two thousand seeded random sets of requests and of paid ids the practice answer gives the order made with lines, paid first.'),
 ('filled-and-emptied', 'correctness', M, 'test_a_heap_that_is_filled_and_emptied_in_turns_serves_as_three_lines_do',
  'In three simulated runs of 3,000 ticks a heap with the keys of the rule, filled and emptied in turns, serves the same request in every tick as three lines do.'),
 ('simulated-gateway', 'evaluation', M, 'test_the_simulated_gateway_serves_35562_requests_in_40000_ticks',
  'The simulated gateway has 35,562 requests with ids of their own arriving in bursts of up to three over 40,000 ticks, 0.889 for a tick, and serves all of them under either key.'),
 ('simulated-means', 'evaluation', M, 'test_the_two_queues_serve_the_same_kind_in_every_tick_so_the_mean_waits_are_the_same',
  'Under both keys the same kind is served in every tick, so the mean waits are the same: 0.44 ticks for chat, 1.80 for embed, and 10.97 for batch.'),
 ('simulated-tail', 'evaluation', M, 'test_as_shipped_the_longest_waits_are_several_times_as_long',
  'As shipped a batch job waits up to 312 ticks, 113 at the ninety-ninth of a hundred, and 154 of them more than 100 ticks; with the rule those numbers are 75, 55, and 0.'),
 ('simulated-worst', 'evaluation', M, 'test_the_request_that_waited_longest_as_shipped_saw_90_newer_ones_of_its_kind_go_first',
  'The request that waited longest as shipped is a batch job that waited 312 ticks while 90 newer batch jobs were served before it.'),
 ('simulated-out-of-turn', 'evaluation', M, 'test_as_shipped_16163_requests_are_served_out_of_their_turn',
  'As shipped 16,163 of the 35,562 requests are served out of their turn inside their kind, and none with the rule.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_eight_requests_of_the_lesson_in_numbers',
  'For the eight requests of the lesson, six are out of their turn inside their kind as shipped and none with the rule.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'priority-queue-ties-by-arrival-order',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s model gateway serves chat before embedding jobs, and those before batch jobs. Its queue was a heap of pairs of a priority and an id. A heap compares the next thing in a pair when two priorities are equal, so inside a kind the requests were served in the order of their ids, and a job could sit in the queue while newer ones of its kind went past it.',
  'request': 'A worked Python example of one action: key(request, arrival), which puts the number of the arrival between the priority and the id, so that a heap serves the requests of one priority first come, first served; beside key_shipped, what shipped, and served, which hands the requests out under either key; with the exact output for eight requests and one practice variation, key_with_plan.',
  'inputs': [
   'REQUESTS, written inline in solution.py: eight requests in the order in which they arrived, each with an id that says nothing about that order, and a kind',
   'PRIORITY: chat 0, embed 1, batch 2; a lower number is served first',
   'The practice variation adds a set of the ids of requests from accounts on the paid plan',
  ],
  'outputs': [
   'key returns a tuple of the priority, the number of the arrival, and the id; served returns the ids in the order in which a heap hands the requests out under the keys of the function it is given',
   'python solution.py prints the requests as they arrived, the order as shipped, and the order with the rule, then for chat, embed, and batch the same three orders, then that 6 of 8 requests are served out of their turn inside a kind as shipped and 0 with the rule, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the paid requests, the order with the rule, and the order with the plan, in which the paid request of a kind is served first, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Kinds are served in the order of their priorities; inside a priority the requests are served in the order of their arrival; the id is the last thing in a key and never decides; every request is served once; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two keys can be compared on the same requests with the same serving function',
   'Ordinary Python only: heapq.heappush and heapq.heappop on a list, tuples as keys, enumerate, a function passed as an argument, a while loop over a list, a negative index, a dictionary lookup, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the three orders, the table of kinds, the count of requests out of their turn, and OK',
   'For two thousand seeded random sets of requests both orders equal an order made another way, with a line for every kind and no heap, and a heap that is filled and emptied in turns serves as three lines do',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; a version with a truth value for the plan prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file under twelve orders of hashing',
   'What shipped is measured on a simulated gateway with one worker and 35,562 requests: 16,163 are served out of their turn as shipped, the mean wait of every kind is the same under both keys, and the longest wait of a batch job is 312 ticks as shipped against 75 with the rule',
  ],
 },
 'python': {'package': 'request_queue', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The priorities and the eight requests exactly as solution.py defines them, in the order of arrival, and the paid requests of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The requests as they arrived, the order of service as shipped and with the rule, for every kind its order of arrival and both orders of service, the number of requests out of their turn, and the order of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RequestQueueViz.jsx',
  'description': 'A short animation of the worked example, about thirty-four seconds in all. The top row has the eight requests as tiles in the order in which they arrived, each with its id, a band in the color of its kind, and the name of the kind. Then the key that shipped appears under every request in amber, a pair of the priority and the id, and a second row fills with the requests in the order in which the heap hands them out under those keys: b4q, m2c, w8n, e5w, t1a, d9x, k7f, p3r. A red outline then marks the six requests that are not in their turn inside their kind, and a line says that chat came m2c, b4q, w8n and is served b4q, m2c, w8n. Then the key with the rule appears under every request in green, with the number of the arrival between the priority and the id, and a third row fills with the order under those keys: m2c, b4q, w8n, t1a, e5w, k7f, d9x, p3r. Lines at the bottom say that the kinds are served in the same order either way and that no request is out of its turn with the rule, and the last step gives the order of the practice variation, in which the paid request of a kind goes first. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/requestQueueModel.js, a JavaScript port of key_shipped, key, served, and the practice answer\'s key_with_plan, with a heap of its own that compares keys as Python compares tuples, that runs on python/fixtures/requests.json. tests/priority-queue-ties-by-arrival-order-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port serves as lines for every kind do, with and without paid requests, and that its heap hands out two hundred random sets of keys smallest first, that a request is on show before its key and its key before it is served, that the tiles of the two lower rows are the orders of the functions and red marks exactly the six requests out of their turn, that the keys under the requests are the keys of the functions, and that the captions carry the measured results in the ids the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
