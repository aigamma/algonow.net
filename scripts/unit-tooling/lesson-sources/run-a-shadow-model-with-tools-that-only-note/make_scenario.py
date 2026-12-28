"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/run-a-shadow-model-with-tools-that-only-note')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_tickets_that_the_two_models_answer_in_every_way',
  'The input is eight tickets for eight orders: three that both models refund, one that the live model alone refunds, two that the candidate alone refunds, and two that neither does; nothing is paid before the file runs.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  '** hands a dictionary to a function as named arguments, in any order; an empty list is not None though it counts as false; not in asks a set; and the keys of a dictionary take part in set arithmetic.'),
 ('run', 'evaluation', L, 'test_run_runs_every_tool_in_a_live_run_and_only_the_reads_in_a_shadow_run',
  'In a live run every tool is run. In a shadow run a read is run and any other call is written down with its arguments as they came, also the first call into an empty list and a call to a tool that does not exist; nothing is paid.'),
 ('answer', 'evaluation', L, 'test_answer_looks_the_order_up_asks_the_model_and_runs_its_calls',
  'answer looks the order up through run, hands the days to the model, and runs every call in order; in a shadow run the look-up is run and the calls are written down.'),
 ('shipped-pays', 'failure', L, 'test_as_shipped_the_shadow_pays_five_refunds_that_no_customer_was_answered_with',
  'As shipped nine refunds are paid for eight tickets, 301.00: three orders twice, and two that the live model refused, 133.00 by the shadow.'),
 ('rule-notes', 'evaluation', L, 'test_with_the_rule_only_the_live_model_pays_and_the_notes_say_what_the_candidate_would_do',
  'With the rule four refunds are paid, all by the live model, and five calls are notes: the candidate would refund two orders more and one fewer; the sixteen look-ups are run.'),
 ('models', 'correctness', L, 'test_the_two_stand_in_models_refund_within_30_and_45_days_and_the_candidate_leaves_large_sums',
  'The live stand-in refunds up to the thirtieth day; the candidate up to the forty fifth, and makes no call for a sum over 100.00.'),
 ('wrongly', 'correctness', L, 'test_wrongly_names_the_orders_paid_twice_and_the_orders_paid_unasked',
  'wrongly names the orders that the live model refunded and that were paid more than once, and the orders that were paid although it did not refund them, both in order; total adds the cents and money prints them with two decimals; checked on 300 seeded ledgers as well.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets, the orders, the list of reads and the lists that they are given as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about an error of the candidate that went to the customer, and writes nothing to stderr.'),
 ('starter-catches-narrow', 'failure', L, 'test_starter_check_catches_a_version_that_catches_only_the_error_it_has_seen',
  'A version that catches only the error for no answer in time lets the call that cannot be read through, and is reported by the first check.'),
 ('starter-catches-one-try', 'failure', L, 'test_starter_check_catches_a_version_with_one_try_around_the_whole_loop',
  'A version with one try around the whole loop answers two of eight tickets, and is reported by the second check.'),
 ('starter-catches-no-notes', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_notes_out_of_the_shadow_run',
  'A version that leaves the list for notes out of the shadow run pays seven refunds, and is reported by the third check.'),
 ('starter-catches-silence', 'failure', L, 'test_starter_check_catches_a_version_that_fails_in_silence',
  'A version that catches and writes nothing down, and one that writes the words of the error down where its name is asked for, are reported by the fourth check.'),
 ('starter-catches-live', 'failure', L, 'test_starter_check_catches_a_version_that_catches_the_errors_of_the_live_model_as_well',
  'A version that puts the live model in the try as well swallows its error, and is reported by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, one with a tuple of the two kinds of error, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-serves', 'evaluation', L, 'test_answer_serves_every_ticket_and_writes_down_what_went_wrong_in_the_shadow',
  'The answer serves all eight tickets, pays the four refunds of the live model, writes down two failures of the candidate with their names and three notes, and lets an error of the live model pass on; as the starter ships the error at the second ticket ends the run.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the tools, the live model, run and answer of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'python/fixtures/tickets.json is the eight tickets and the days of their orders, in the worked example and in both practice files.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: what each model does with every ticket, what was paid as shipped and with the rule, what the notes say, and both versions of the practice variation.'),
 ('seeded-stream', 'correctness', M, 'test_the_seeded_stream_is_6000_tickets_of_which_every_tenth_is_mirrored',
  'The seeded stream is 6,000 tickets for 6,000 orders, 600 of them mirrored; 3,944 orders were delivered within 30 days and 849 more within 45, and 1,479 tickets ask for more than 100.00.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_shadow_pays_349_refunds_on_600_mirrored_tickets',
  'As shipped 4,293 refunds are paid where the live model made 3,944: 283 orders twice and 66 that it had refused, 13,108.00, and nothing is written down.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_ledger_is_that_of_the_live_model_alone',
  'With the rule 3,944 refunds are paid, all by the live model, and the 349 calls of the shadow are 349 notes.'),
 ('seeded-evidence', 'evaluation', M, 'test_the_notes_tell_how_often_the_candidate_would_answer_differently',
  'The notes show that the candidate answers 156 of 600 mirrored tickets differently, 26.0 percent, where over all 6,000 tickets it is 1,604, 26.7 percent: it would refund 66 that the live model refused and would not refund 90 that it paid.'),
 ('seeded-load', 'evaluation', M, 'test_a_shadow_costs_a_second_model_call_and_a_second_look_up_for_every_mirrored_ticket',
  'A shadow costs 6,600 model calls and 6,600 look-ups for 6,000 tickets, with the rule as without it, and 12,000 of each with every ticket mirrored.'),
 ('seeded-every-ticket', 'failure', M, 'test_mirroring_every_ticket_as_shipped_pays_3618_refunds_that_should_not_be_paid',
  'With every ticket mirrored the shadow as shipped pays 2,979 orders twice and 639 unasked, 137,616.00; with the rule nothing of it, and the notes hold all 1,604 tickets that the two models answer differently.'),
 ('seeded-practice', 'failure', M, 'test_a_candidate_that_fails_on_22_of_600_tickets_fails_22_customers_as_the_practice_file_ships',
  'With a candidate that fails on 22 of 600 mirrored tickets, 22 requests end with an error as the practice file ships, after the live model had answered; with a try of its own every request is answered and 22 failures are written down.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the shadow as shipped pays 299 orders twice and 58 unasked, 12,611.00, and with the rule nothing; the notes hold 161 tickets that differ.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'run-a-shadow-model-with-tools-that-only-note',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit wants to replace the model that answers its support tickets. Before the switch, a candidate answers the same live tickets in the shadow of the model in use: its answers are compared and thrown away. But the handler that ran the candidate was the handler that ran the live model, with the same tools, so the refunds of the candidate were paid as well: some orders twice, and some that the live model had refused.',
  'request': 'A worked Python example of one action: tell a shadow run that it is one, let it read, and write every call to a tool that is not on the list of reads down in place of running it. With the handler that shipped beside it, the exact output for eight tickets, and one practice variation in which a failure of the shadow run must not fail its ticket.',
  'inputs': [
   'ORDERS and TICKETS, written inline in solution.py: the days since each of eight orders was delivered, and eight tickets, each with its order and a sum in cents',
   'Two stand-ins for models, as plain functions: live refunds within 30 days; candidate refunds within 45 days and makes no call for a sum over 100.00',
   'No files and no network: a tool is a function, and a call is a name with a dictionary of arguments',
  ],
  'outputs': [
   'run runs one tool call, or writes it down in a shadow run when the tool is not a read; answer answers one ticket with one model; serve answers every ticket with the live model and, in its shadow, with the candidate',
   'python solution.py prints what was paid as shipped, what is paid with the rule, how much less that is, what the notes say the candidate would do differently, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the tickets that were answered, the failures of the candidate with their names, the notes, that an error of the live model still reaches its caller, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A run is a shadow run when a list for notes is given, also an empty one; in it a read is run and every other call is written down, with its name and its arguments as they came, and nothing else happens',
   'What shipped is in the file as serve with no list for notes, on the same tickets',
   'Ordinary Python only: a dictionary of functions and a call with ** from a dictionary, a default argument of None, is not None, a set and not in, a list changed in place with append and clear, set arithmetic with the keys of a dictionary, counting with get, sorted, join, .2f, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: nine refunds as shipped, 301.00, and four with the rule, 168.00, with five notes',
   'In a shadow run no tool that is not on the list of reads is ever run, whatever its name and whether the list for notes is empty or not; the reads are run',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 6,000 seeded tickets with every tenth mirrored, the shadow as shipped pays 349 refunds that should not be paid, 13,108.00, and none with the rule; the notes show the share of tickets that the candidate answers differently, 26.0 percent in the sample where it is 26.7 percent over all tickets; the price is measured too: 6,600 model calls and look-ups for 6,000 tickets',
  ],
 },
 'python': {'package': 'shadow_run', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The eight tickets and the days of their orders exactly as the files define them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What each model does with every ticket, the ledger as shipped and with the rule with the orders paid twice and unasked, the notes of the shadow and what they say, the look-ups, and for both versions of the practice variation the error or none, the tickets answered, the refunds, the notes and the failures, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ShadowRunViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A table gets a row for each of the eight tickets, with the call of the live model and what it paid. The calls of the candidate come in beside them, in its shadow. As shipped its five refunds are paid as well, in red; with the rule they leave the paid column row after row and stand in the notes, in green. A line counts the look-ups, marks show the three tickets that the two models answer differently, and amber words the two tickets on which the candidate of the practice variation fails. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/shadowRunModel.js, a JavaScript port of the two stand-in models, run, answer, serve, total, and wrongly, and of both versions of serve of the practice variation, that really computes on python/fixtures/tickets.json. tests/run-a-shadow-model-with-tools-that-only-note-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded tickets, and checks what is drawn at every sampled moment.',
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
