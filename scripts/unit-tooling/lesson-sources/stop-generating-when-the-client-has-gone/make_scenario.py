"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/stop-generating-when-the-client-has-gone')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_requests_and_four_clients_leave',
  'The input is a look every 8 tokens and eight requests for 1,140 tokens in all; four clients stay, r2, r5, and r7 leave while they read, and r4 left while it waited.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'The rest after a division by 8 is 0 at every eighth round and at round 0; break leaves a while loop at once and the count stays; 0 is not None; None is None or anything is true; max with zero is never under zero; widths in a format line columns up.'),
 ('connected', 'correctness', L, 'test_connected_says_whether_the_client_is_still_there',
  'connected is true for a client that stays, true for the first 30 tokens of a client that leaves after 30 and false from then on, and false from the start for a client that left while it waited.'),
 ('as-shipped', 'correctness', L, 'test_as_shipped_every_token_whoever_is_there',
  'as_shipped makes every token of the answer for a client that stays, one that leaves, and one that left while it waited.'),
 ('by-the-rule', 'correctness', L, 'test_by_the_rule_stops_at_the_first_look_after_the_client_has_left',
  'by_the_rule makes 32 tokens for a client that leaves after 30, the whole answer for one that stays or leaves after the last look, and stops at the look itself for one that leaves at a look; on every case of a grid it makes what a version without a loop makes.'),
 ('before-the-first-token', 'correctness', L, 'test_nothing_is_started_for_a_client_that_left_while_it_waited',
  'For a client that left while it waited by_the_rule makes no token, where what shipped makes all 160; for one that leaves after 1 token it makes 8.'),
 ('unread', 'correctness', L, 'test_unread_counts_the_tokens_made_after_the_client_left',
  'unread gives 170 for 200 tokens made and a client that left after 30, 0 for a client that stays, and never a number under zero.'),
 ('shipped-wasted', 'failure', L, 'test_as_shipped_more_than_half_of_the_tokens_are_unread',
  'As shipped 605 of 1,140 tokens are made for a client that had left, 170, 160, 140, and 135 for the four that leave, and the last request waits for 1,040 tokens of work.'),
 ('rule-saves', 'evaluation', L, 'test_with_the_rule_fewer_tokens_go_unread_than_lie_between_two_looks',
  'With the rule 544 tokens are made and 9 are unread, fewer than 8 for every request; a client that stays gets its whole answer, and the last request waits for 444 tokens of work.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the requests and a list of callers as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped it looks at the first caller only, and a version that stops as soon as any caller has left is caught by the same check.'),
 ('starter-catches-last-caller', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_last_caller_only',
  'A version that looks at the last caller only is caught by the second check: one caller stays and one leaves after 30 tokens.'),
 ('starter-catches-never-stops', 'failure', L, 'test_starter_check_catches_a_version_that_never_stops_a_shared_call',
  'A version that never stops a call with two callers is caught by the third check: callers who leave after 30 and after 100 tokens.'),
 ('starter-catches-nobody-waits', 'failure', L, 'test_starter_check_catches_a_version_that_runs_a_call_nobody_waits_for',
  'A version that runs a call with no caller to the end is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which counts the callers that have left and returns from inside the loop, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-last-caller', 'evaluation', L, 'test_answer_stops_a_shared_call_only_when_the_last_caller_has_left',
  'The answer makes all 200 tokens while one caller stays, 104 for callers who leave after 30 and 100 in either order, none for no caller, and with one caller what the worked example makes; on a grid of cases it follows the last caller.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the practice file has the connected of the worked example, and as shipped it asks the first caller only.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation counts, holds exactly the stretch between two looks and the eight requests that the files define, with the callers of the three calls of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every request the tokens made and unread each way, the looks of the rule, written down while the real function runs, and when the one slot takes it up; the totals; and three calls of the practice variation.'),
 ('seeded-queue', 'evaluation', M, 'test_the_queue_is_3000_seeded_requests_and_877_clients_leave',
  'The seeded queue has 3,000 requests for 477,469 tokens and is the same for the same seed; 877 clients leave.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_a_quarter_of_all_tokens_are_made_for_nobody',
  'As shipped 119,144 of 477,469 tokens are made after the client has left, a request waits 651.1 units for a slot in the mean, and 644 clients are gone before their first token.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_wait_for_a_slot_falls_to_an_eighth',
  'With a look every 8 tokens 1,180 tokens go unread and the mean wait is 79.9 units; 458 fewer clients give up before their first token and 263 more get their whole answer.'),
 ('seeded-stretch', 'evaluation', M, 'test_the_longer_between_two_looks_the_more_goes_unread',
  'A look at every token leaves no token unread, every 8 tokens 1,180, every 32 tokens 5,094, and every 64 tokens 10,444.'),
 ('seeded-first-look', 'failure', M, 'test_without_the_look_before_the_first_token_twice_as_much_goes_unread',
  'A server that looks only once 8 tokens are out leaves 2,692 tokens unread, where the rule leaves 1,180.'),
 ('seeded-cap', 'failure', M, 'test_a_cap_on_the_length_frees_the_slots_and_cuts_the_answers_of_clients_who_stayed',
  'A cap of 150 tokens gives a mean wait of 19.7 units and cuts 1,337 of 3,000 answers short; a cap of 250 cuts 689 and still leaves 67,678 tokens unread.'),
 ('seeded-load', 'evaluation', M, 'test_the_fuller_the_slots_the_more_the_rule_gives_back',
  'With slots that are 60 percent busy the mean wait falls from 23.9 to 13.5 units, at 80 percent from 108.3 to 36.7, and with more requests than the slots can take from 3,946.4 to 125.3.'),
 ('seeded-nobody-leaves', 'evaluation', M, 'test_when_nobody_leaves_the_rule_changes_nothing',
  'When no client leaves the wait and the tokens are the same either way; when one in ten leaves the wait falls from 651.1 to 218.1 units; two other seeded queues give 300.6 to 67.3 and 441.0 to 64.2.'),
 ('seeded-shared', 'failure', M, 'test_a_shared_call_that_follows_its_first_caller_cuts_off_83_others',
  'When every fifth call has a second caller, the practice file as shipped stops 83 calls on a caller who was still there; the answer stops none, for 6,691 more tokens.'),
 ('seeded-rule-another-way', 'correctness', M, 'test_the_rule_makes_what_a_version_without_a_loop_makes',
  'On 400 seeded cases the rule makes what a version without a loop makes.'),
 ('seeded-answer-another-way', 'correctness', M, 'test_the_practice_answer_follows_the_last_caller',
  'On 300 seeded cases with up to four callers the practice answer makes what a call makes whose one client leaves when the last caller does.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'stop-generating-when-the-client-has-gone',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant streams an answer token by token. A user who has seen enough closes the tab, and the connection is gone. The server that shipped went on to the end of the answer all the same: for the eight requests here, 605 of 1,140 tokens were made after the client had left, on a model slot that the next request was waiting for.',
  'request': 'A worked Python example of one action: by_the_rule, a loop that makes an answer token by token, looks at the connection every few tokens and once before the first, and stops when the client has gone; with connected, as_shipped, and unread, the exact output for eight requests, and one practice variation for a call that several callers share.',
  'inputs': [
   'EVERY and REQUESTS, written inline in solution.py: the tokens between two looks, and eight requests, each with a name, the length of its full answer in tokens, and after how many tokens its client leaves, or None for a client that stays',
   'No server and no network: the connection is a function in the file that compares two numbers. The practice variation takes a list of callers for one call',
  ],
  'outputs': [
   'connected returns whether a client is still there; as_shipped and by_the_rule return the number of tokens that were made; unread returns how many of them were made after the client had left',
   'python solution.py prints for each request the tokens made and unread both ways, then for each way the tokens made, the tokens unread, and after how many tokens of work the last request starts, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the tokens made for three calls, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The first look comes before the first token, and a client that stays is marked with None, which is not a client that leaves after 0 tokens',
   'What shipped is in the file as as_shipped, and both ways are counted by the same unread',
   'Ordinary Python only: a while loop that counts, the rest of a division for every so many rounds, break, and with not, None for never, or in a return, max with zero, a running total read before it is added to, two lines of column heads, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight requests both ways, the totals, and OK',
   'The rule makes what a version without a loop makes, on a grid of cases and on seeded ones; with it fewer tokens go unread for a request than lie between two looks, and a client that stays gets its whole answer',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded queue of 3,000 requests in front of four model slots the unread tokens fall from 119,144 to 1,180 and the mean wait from 651.1 to 79.9 units; the limits are measured too: when no client leaves the rule changes nothing, and a cap on the length cuts the answers of clients who stayed',
  ],
 },
 'python': {'package': 'gone_client', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The stretch between two looks and the eight requests exactly as the files define them, with the callers of three calls of the practice variation; the animation counts this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every request the tokens made and unread each way, the looks of the rule, and when the one slot takes it up; the totals; and three calls of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/GoneClientViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Eight rows appear, an answer in each with a track as long as the answer and a mark where its client leaves. As shipped every bar grows to the end of its answer, grey up to the mark and red after it, and the unread tokens are written beside the four rows of clients that leave. Then the rule looks every 8 tokens: on the answer of r2 a tick appears for each look, and a second bar under the first grows from look to look until the look at 32 finds the client gone. The bars of the rule then grow for every answer and stop where the client is found gone, and the answer of the client that left while it waited is marked as never started. Two long bars show the one slot with all answers end to end, 1,140 tokens as shipped and 544 with the rule. A last row shows one call with two callers. Lines at the bottom give both results and the practice variation.',
  'correctness': 'The animation is driven by visuals/goneClientModel.js, a JavaScript port of connected, as_shipped, by_the_rule, and unread, and of both versions of the practice variation, that really counts the tokens of python/fixtures/requests.json. tests/stop-generating-when-the-client-has-gone-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the real functions, checks the port against a version without a loop on seeded cases, runs it on six other inputs, and checks the bars, the marks, the looks, the slot, the practice row, the order of the steps, and the final frame.',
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
