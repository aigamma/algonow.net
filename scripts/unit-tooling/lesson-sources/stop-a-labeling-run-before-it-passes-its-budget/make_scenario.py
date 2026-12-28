"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/stop-a-labeling-run-before-it-passes-its-budget')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_tickets_two_prices_a_limit_and_a_budget',
  'The input is eight tickets with 4,820 tokens to read and 2,260 to write; no answer is longer than the limit of 400 tokens and one reaches it; a token that is written costs five times one that is read.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'Whole division and its remainder take a number of millionths apart and 06d fills with zeros; a for line takes a tuple apart; a function gives three results; a <= b < c is two comparisons in one; tenths added as decimal fractions are not exact, whole numbers are.'),
 ('teacher', 'correctness', L, 'test_teacher_gives_a_label_and_the_tokens_that_were_counted',
  'The stand-in for the teacher gives a label and the two counts of tokens of its ticket.'),
 ('cost', 'correctness', L, 'test_cost_is_the_input_at_one_price_and_the_output_at_another',
  'cost is the tokens read at 3 millionths of a dollar and the tokens written at 15: the eight calls cost what the page says.'),
 ('dollars', 'correctness', L, 'test_dollars_writes_millionths_with_whole_numbers_only',
  'dollars writes an amount of millionths with a dollar sign and six places, for amounts under and over a dollar.'),
 ('shipped-estimate', 'failure', L, 'test_as_shipped_estimates_from_the_input_alone_and_never_looks_again',
  'As shipped the estimate is the cost of reading, 14,460 millionths, under the budget of 20,000; the run labels all eight tickets for 48,360, because what the teacher writes costs 33,900 more.'),
 ('shipped-all-or-nothing', 'failure', L, 'test_as_shipped_is_all_or_nothing',
  'With a budget one millionth under the estimate what shipped labels no ticket; at the estimate or over it, every ticket, whatever that costs.'),
 ('rule-stops', 'evaluation', L, 'test_by_the_rule_stops_before_the_call_that_could_pass_the_budget',
  'With the rule three tickets are labeled for 19,350; the call of the fourth could cost 7,050, more than the 650 that are left, and would in fact have cost 4,650.'),
 ('rule-any-budget', 'evaluation', L, 'test_by_the_rule_never_spends_more_than_any_budget',
  'For every budget from nothing to 60,000 the rule spends no more than the budget, labels no fewer tickets with more money, and names a ticket exactly when it stopped; a call is made as soon as the budget covers it to the millionth.'),
 ('worst-case-holds', 'correctness', L, 'test_the_worst_case_of_a_call_is_never_less_than_what_it_costs',
  'The worst case of each of the eight calls is at least its cost, and an answer of 400 tokens costs exactly its worst case.'),
 ('real-cost-replaces', 'evaluation', L, 'test_the_real_cost_takes_the_place_of_the_worst_case_after_a_call',
  'A run that keeps every worst case as if it had been spent labels two tickets with this budget, where the rule labels three.'),
 ('no-skipping', 'correctness', L, 'test_by_the_rule_stops_at_the_first_ticket_that_may_not_fit_and_does_not_skip_ahead',
  'The run stops at the first ticket that may not fit, though a later and smaller one would have fitted: the labeled tickets are the first ones.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names what the run spent and its budget, and writes nothing to stderr; as shipped, four calls at once are each given the whole budget, and 24,000 is spent.'),
 ('starter-catches-kept-promise', 'failure', L, 'test_starter_check_catches_a_version_that_never_lets_a_promise_go',
  'A version that never lets a promise go is caught by the second check: 2 tickets were labeled in 1 group.'),
 ('starter-catches-real-cost', 'failure', L, 'test_starter_check_catches_a_version_that_sets_aside_what_a_call_will_really_cost',
  'A version that sets aside what a call will really cost, which is not known before the call, is caught by the second check.'),
 ('starter-catches-one-at-a-time', 'failure', L, 'test_starter_check_catches_a_version_that_sends_one_call_at_a_time',
  'A version that sends one call at a time is caught by the second check: 3 tickets in 3 groups.'),
 ('starter-catches-two-at-most', 'failure', L, 'test_starter_check_catches_a_version_that_sends_two_calls_at_the_most',
  'A version that never sends more than two calls together is caught by the third check: with twice the budget four calls go out at once.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which counts down the room that is left, prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-promises', 'evaluation', L, 'test_answer_counts_what_is_promised_to_the_calls_that_are_on_their_way',
  'The answer labels the same three tickets for the same money however many calls may go out at once, never spends more than any budget, labels the first tickets only, and with one call at a time is the rule of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the tickets, the prices, the limit, and the budget of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'python/fixtures/tickets.json is the budget, the prices, the limit, the tickets, and the calls at once of the lesson files.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the estimate and the bill of what shipped, the three steps of the rule with what was set aside for each, and both versions of the practice variation.'),
 ('seeded-run', 'correctness', M, 'test_the_run_is_5000_seeded_tickets_and_a_budget_of_12_dollars',
  'The seeded run is 5,000 tickets with 2.6 million tokens to read for 7.77 dollars and 1.1 million to write for 17.03; 1,154 answers reach the limit of 400 tokens, and the same seed gives the same tickets.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_run_costs_twice_its_budget',
  'As shipped the input alone is estimated at 7.77 dollars, under the budget of 12, so the run begins; it labels all 5,000 tickets for 24.80 dollars.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_run_stops_a_fifth_of_a_cent_under_the_budget',
  'With the rule 2,410 tickets are labeled for 11.997894 dollars, and the run stops before ticket 2,411.'),
 ('seeded-budgets', 'evaluation', M, 'test_what_shipped_is_all_or_nothing_and_the_rule_spends_what_it_is_given',
  'With 6 dollars what shipped labels nothing where the rule labels 1,208 tickets; with 9, 12, or 20 dollars what shipped spends 24.80; with 30 both label everything.'),
 ('seeded-look-after', 'failure', M, 'test_a_look_after_every_call_passes_the_budget_every_time_by_under_a_cent',
  'A run that looks at the money after every call ends over the budget in 200 of 200 orders of the tickets, by under a cent.'),
 ('seeded-typical-case', 'failure', M, 'test_setting_aside_a_typical_answer_passes_the_budget_in_44_orders_of_200',
  'With an answer of 227 tokens, the mean, set aside in place of the longest one, the run ends over the budget in 44 of 200 orders.'),
 ('seeded-rule-never-over', 'evaluation', M, 'test_the_rule_never_passes_the_budget_and_leaves_half_a_cent',
  'With the rule no order of the tickets ends over the budget, and 0.005130 dollars are left on average.'),
 ('seeded-whole-file-worst', 'failure', M, 'test_one_estimate_of_the_whole_file_at_the_worst_case_says_no_to_a_run_that_fits_in_part',
  'One estimate of the whole file with the longest answer for every ticket is 37.77 dollars: the run may not begin, though 2,410 tickets fit the budget.'),
 ('seeded-at-once', 'failure', M, 'test_calls_at_once_pass_the_budget_as_the_practice_file_shipped',
  'With 4, 16, and 64 calls at once the practice file as shipped ends over the budget, and the answer labels the 2,410 tickets of the rule for the same money in a few groups more.'),
 ('seeded-long-documents', 'evaluation', M, 'test_with_long_documents_what_shipped_labels_nothing_and_calls_at_once_pass_the_budget_by_dollars',
  'On 300 long documents with a budget of 20 dollars what shipped labels nothing where the rule labels 142; with 16 calls at once the practice file as shipped passes the budget in 186 of 200 orders, by up to 2.41 dollars, and the answer never does.'),
 ('seeded-look-after-groups', 'failure', M, 'test_a_look_after_every_group_of_calls_passes_the_budget_by_more_the_more_go_out_at_once',
  'A look at the money after every group of 1, 4, and 16 calls ends over the budget in every order; with 16 long documents at once by up to 2.85 dollars.'),
 ('seeded-low-count', 'failure', M, 'test_a_count_of_the_input_that_is_too_low_lets_the_rule_pass_the_budget_and_a_margin_holds_it',
  'When a call reads up to 5 percent more tokens than were counted before it, a made-up size, the worst case is too low for 166 of 300 calls and the rule ends over the budget in 2 of 200 orders, by under a third of a cent; with 5 percent added to every count, in none.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs give estimates of 7.94 and 7.74 dollars, bills of 24.93 and 24.53, and 2,392 and 2,441 tickets with the rule.'),
 ('seeded-rule-plain-count', 'correctness', M, 'test_the_rule_labels_the_longest_beginning_that_the_worst_cases_allow',
  'On 200 seeded sets of tickets and budgets the rule labels exactly the longest beginning that a plain count of the worst cases allows, and names the ticket after it.'),
 ('seeded-answer-never-over', 'correctness', M, 'test_the_practice_answer_never_passes_a_budget_and_is_the_rule_with_one_call_at_a_time',
  'On 200 seeded sets the practice answer never passes its budget, labels the first tickets only, and with one call at a time is the rule; the practice file as shipped is right with one call at a time.'),
 ('seeded-dollars', 'correctness', M, 'test_dollars_is_the_amount_divided_by_a_million_to_six_places',
  'On 300 seeded amounts dollars gives what the decimal module gives for the amount divided by a million, to six places.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'stop-a-labeling-run-before-it-passes-its-budget',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit pays a large teacher model to label tickets for a small one. Before a run, the script that shipped added up the tokens of the tickets, saw that they cost less than the budget, and began; it never looked at the money again. What the teacher writes costs five times as much a token as what it reads, so a run that was planned at under two cents cost nearly five.',
  'request': 'A worked Python example of one action: by_the_rule, which sets aside the most that a call can cost, its input and the longest answer that it may write, before every call, stops before the call that could pass the budget, and adds what a call really cost after it. With the run as it shipped beside it, the exact output for eight tickets and a budget of two cents, and one practice variation for calls that go out at once.',
  'inputs': [
   'TICKETS, PRICE_IN, PRICE_OUT, MAX_OUTPUT, and BUDGET, written inline in solution.py: eight tickets with their tokens, two made-up prices, a limit of 400 tokens for an answer, and a budget of 20,000 millionths of a dollar',
   'No network and no key: teacher is a stand-in that gives a label and the tokens that the provider would count',
  ],
  'outputs': [
   'as_shipped returns the labels, what was spent, and the estimate; by_the_rule returns the labels, what was spent, and the ticket at which the run stopped, or None; dollars returns an amount as text',
   'python solution.py prints the estimate and the bill of the run as it shipped, the tickets labeled and the money left with the rule, the call that was not made with what it could have cost, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the tickets labeled in two groups, the same with twice the budget, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Money is a whole number of millionths of a dollar; the worst case of a call is its input and an answer of MAX_OUTPUT tokens; the run stops at the first call that could pass the budget and does not skip ahead',
   'What shipped is in the file as as_shipped, with the same prices and the same stand-in for the teacher',
   'Ordinary Python only: whole numbers for money, a tuple taken apart in the for line, a place in a tuple, three results from one function, a running total, a return in the middle of a loop, None, whole division and its remainder, a number filled with zeros, two comparisons in one, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 8 of 8 tickets for $0.048360 against a budget of $0.020000; with the rule 3 of 8 for $0.019350, and a stop before t4',
   'The rule spends no more than any budget, makes a call as soon as the budget covers its worst case to the millionth, and labels the longest beginning of the tickets that a plain count allows',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 5,000 seeded tickets with a budget of 12 dollars what shipped spends 24.80 and the rule 11.997894 for 2,410 tickets; over 200 orders a look after every call ends over the budget every time, a typical answer set aside in 44, and the rule in none; the limits are measured too: an input count that is 5 percent low lets the rule pass a budget in 2 of 200 orders',
  ],
 },
 'python': {'package': 'spend_cap', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The budget, the prices, the limit, the eight tickets, and the calls at once of the practice variation exactly as the files define them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The input cost, the cost, and the worst case of every ticket, the estimate and the bill of what shipped, the steps of the rule with what was spent before, set aside, and spent after each call, the ticket at which the run stopped, and both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SpendCapViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Money runs from left to right, with a bar at the budget of two cents. The first row is the estimate that the script that shipped made from the input alone, a bar that ends before the budget. The second row is the run as it shipped: a segment for each of eight calls, red from the fourth on, far past the budget. The third row is the run with the rule: before each call a thin bar over the row shows the most that the call could cost, with the amount in words under the row, and then a green segment shows what the call really cost. For the fourth ticket the thin bar is red and reaches past the budget, and the run stops. Three lines say what the rule does before and after a call, a last line gives the practice variation, and three lines at the bottom the results.',
  'correctness': 'The animation is driven by visuals/spendCapModel.js, a JavaScript port of teacher, cost, dollars, as_shipped, and by_the_rule, and of both versions of run of the practice variation, that really adds up the money of python/fixtures/tickets.json. tests/stop-a-labeling-run-before-it-passes-its-budget-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded tickets against counts made another way, and checks what is drawn at every sampled moment.',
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
