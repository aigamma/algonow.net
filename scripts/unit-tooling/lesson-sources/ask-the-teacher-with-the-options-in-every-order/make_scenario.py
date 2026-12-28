"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/ask-the-teacher-with-the-options-in-every-order')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_labels_and_eight_tickets_that_the_teacher_knows',
  'The input is four labels, a lean of 0.8 to the first place, and eight tickets, two for each label; without a lean to a place the teacher is right about all eight, and three of the six tickets about another label lean to their own label by less than 0.8 more than to billing.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'The labels from a place to the end plus the labels before that place are the labels turned, and a turn by nothing is the list itself; a dictionary filled with zeros can be added to; zip pairs labels with shares; enumerate gives the place with the label; index finds a label; a width in a format fills a word.'),
 ('softmax', 'correctness', L, 'test_softmax_turns_scores_into_shares_that_add_up_to_one',
  'softmax gives 0.090031, 0.244728, and 0.665241 for the scores 1, 2, and 3, equal shares for equal scores however large, and on 200 seeded lists the shares that exp and a sum give.'),
 ('teacher', 'correctness', L, 'test_the_teacher_adds_to_whatever_stands_first',
  'For ticket t2 the stand-in teacher gives billing 0.452377 when billing stands first and access 0.642081 when access does; with no lean to a place a label gets the same share wherever it stands; on 120 seeded tickets its shares are those of a teacher made another way.'),
 ('as-shipped', 'correctness', L, 'test_as_shipped_one_ask_in_the_fixed_order',
  'as_shipped asks the teacher once, in the fixed order, and returns a share for each label; a ticket that leans to no label gets 0.425897 for billing, which is the lean to the first place alone.'),
 ('by-the-rule', 'correctness', L, 'test_by_the_rule_one_ask_for_every_rotation_and_every_share_back_to_its_label',
  'by_the_rule asks four times, with every label at every place once, and gives t2 the shares 0.272195, 0.43449, 0.139603, and 0.153712; a ticket that leans to no label gets four equal shares; on 200 seeded tickets its shares are those of a rule made another way and put the labels in the order in which the teacher leans to them.'),
 ('top', 'correctness', L, 'test_top_is_the_label_with_the_largest_share',
  'top returns the label with the largest share, and of two equal shares the label that comes first in the list.'),
 ('shipped-wrong', 'failure', L, 'test_as_shipped_billing_is_the_top_label_of_three_tickets_about_something_else',
  'As shipped the top label is the gold label for 5 of 8 tickets; t2, t4, and t6 come out as billing, billing is the top label of 5 tickets where 2 are about billing, and it gets 0.4247 of all shares.'),
 ('rule-right', 'evaluation', L, 'test_with_the_rule_every_ticket_gets_its_own_label',
  'With the rule the top label is the gold label for 8 of 8 tickets, billing is the top label of 2, and it gets 0.2682 of all shares.'),
 ('two-orders', 'failure', L, 'test_two_orders_are_not_enough_for_four_options',
  'A ticket that leans to access by 0.3 more than to billing, asked as given and turned around, comes out as billing with 0.384 against 0.332, since billing stands first once and access never; with every rotation it comes out as access with 0.412. The eight tickets of the lesson happen to come out right with two orders.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'Both ways of asking leave the tickets and the list of labels as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped place_shares asks every ticket once in the fixed order, so its first number is the mean share of billing, 0.424655.'),
 ('starter-catches-division', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_the_tickets_alone',
  'A version that divides by the tickets alone is caught by the first check with shares that add up to 4, and so is a version that divides by one rotation too few.'),
 ('starter-catches-labels', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_shares_back_to_the_labels',
  'A version that gives every share back to its label, as the worked example does, measures the labels again and is caught by the second check: with a teacher that favors no place it reports 0.27, 0.25, 0.25, and 0.23.'),
 ('starter-catches-two-rotations', 'failure', L, 'test_starter_check_catches_a_version_that_asks_in_two_rotations_only',
  'A version that asks in two rotations only is caught by the second check: with a teacher that favors no place it reports 0.26, 0.25, 0.24, and 0.25.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, place by place with a list that is turned by one after every ask, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-measures-places', 'evaluation', L, 'test_answer_measures_the_lean_to_a_place_whatever_the_tickets_are_about',
  'The answer gives the places 0.397237, 0.201235, 0.200459, and 0.201069 of the shares; with a teacher that favors no place it gives exactly 0.25 for every place, also on the two billing tickets alone, where what shipped reports 0.4999 for the first place; on 60 seeded sets a lean to the first place shows at the first place.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the tickets and the softmax of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, about which the animation asks its teacher, holds exactly the labels, the eight tickets, and the lean to the first place that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every ticket what the teacher answers in each rotation, the shares as shipped and with the rule, and the top label of each; the totals; and the shares of the places for the practice variation. The trace table on the page is pinned to it, and the shares of the rule are the mean of the four asks of the trace.'),
 ('seeded-tickets', 'evaluation', M, 'test_the_tickets_are_2000_seeded_ones_and_without_a_lean_each_label_is_the_top_of_about_a_quarter',
  'The 2,000 seeded tickets are the same for the same seed; without a lean to a place the teacher has billing as the top label of 526, access of 490, bug of 486, and other of 498.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_top_label_is_wrong_for_444_of_2000_tickets_and_billing_nearly_doubles',
  'With billing always first the top label is another one for 444 of 2,000 tickets; billing is the top label of 970 where it should be 526, and it gets 0.387 of all shares.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_top_label_is_right_for_all_2000_tickets',
  'With the rule every one of the 2,000 top labels is that of a teacher without a lean; a share is 0.0135 off in the mean where what shipped is 0.1356 off, so the shares are a little flatter than those of the teacher.'),
 ('seeded-lean-size', 'evaluation', M, 'test_the_stronger_the_lean_the_more_as_shipped_gets_wrong',
  'With a lean of 0.4, 0.8, and 1.2 to the first place what shipped gets 192, 444, and 697 of 2,000 top labels wrong, and the rule 0, 0, and 1; with no lean both get none wrong.'),
 ('seeded-chance-order', 'failure', M, 'test_an_order_of_chance_for_each_ticket_fixes_the_totals_and_not_the_tickets',
  'One ask with the labels in an order of chance for each ticket makes billing the top label of 522 tickets, which is right in the count, and still leaves 489 of 2,000 tickets with a wrong top label.'),
 ('seeded-two-orders', 'failure', M, 'test_two_orders_leave_260_of_2000_tickets_wrong',
  'Asked as given and turned around, 260 of 2,000 tickets have a wrong top label, and billing is the top label of 640.'),
 ('seeded-other-places', 'evaluation', M, 'test_the_rule_also_takes_out_what_other_places_add',
  'For a teacher for whom every place adds a little less than the one before, one that leans to the last place, and one that leans to the first and the last, asking in every rotation gets 2,000, 2,000, and 1,993 top labels right, where one ask gets 1,632, 1,540, and 1,577.'),
 ('seeded-label-lean', 'failure', M, 'test_a_lean_to_a_label_is_not_a_lean_to_a_place',
  'A teacher that leans to the label billing wherever it stands gets 444 of 2,000 top labels wrong, and the rule changes none of them; the practice answer measures 0.3806 for the first place on 200 seeded tickets, and exactly 0.25 for every place on a set with many billing tickets and a teacher without a lean, where one ask in the fixed order reports 0.4705.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'ask-the-teacher-with-the-options-in-every-order',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a ticket classifier from a large teacher model. Every ticket goes to the teacher with the same four labels to choose from, always in the same order, and the shares that the teacher gives to the four options become the soft label that the student learns from. A model that picks from a list can lean to a place in the list, and this teacher leaned a little to whatever it read first. Billing always stood first, so billing got more than its share on every ticket: for 3 of 8 tickets it became the top label of the teacher, though the ticket was about something else.',
  'request': 'A worked Python example of one action: by_the_rule, which asks the teacher once for every rotation of the options, takes every share back to the label that stood at its place, and averages the shares of a label; with softmax, a stand-in teacher, as_shipped, and top, the exact output for eight tickets, and one practice variation that measures the lean to a place before the rule is paid for.',
  'inputs': [
   'LABELS, FIRST, and TICKETS, written inline in solution.py: four labels, what the stand-in teacher adds to the score of the option it reads first, and eight tickets, each with a name, its gold label, and how much the teacher leans to each label',
   'No model and no network: the teacher is a function in the file that turns the leans into shares with a softmax. The practice variation has the same labels, tickets, and teacher, with the lean as an argument',
  ],
  'outputs': [
   'as_shipped and by_the_rule return a dictionary with a share for each label; teacher returns a share for each place of the order it is shown; top returns the label with the largest share',
   'python solution.py prints for each ticket its gold label and the top label with its share both ways, then for each way how many top labels are the gold label and what billing gets of all shares, the asks for a ticket, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the share of each place with the lean and without it, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The teacher is a stand-in whose lean to the first place is one number, so that the lean can be set to nothing and the two answers compared; a real model is not asked',
   'What shipped is in the file as as_shipped, and both ways of asking use the same teacher',
   'Ordinary Python only: a list turned with two slices, zip of labels with shares, a dictionary filled with zeros and added to, enumerate, index, max before exp, the best so far in a loop, a dictionary used as two counters, a width in a format, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight tickets both ways, the totals, the asks for a ticket, and OK',
   'The teacher and both ways of asking give what versions made another way give, on seeded tickets; the rule asks four times with every label at every place once, and its shares put the labels in the order in which the teacher leans to them',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded tickets what shipped has a wrong top label for 444 and the rule for none; the limits are measured too: an order of chance leaves 489 wrong, two orders leave 260 wrong, and a lean to a label itself is not changed by the rule',
  ],
 },
 'python': {'package': 'option_order', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The labels, the eight tickets, and the lean to the first place exactly as the files define them; the animation asks its teacher about this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every ticket what the teacher answers in each rotation, the shares as shipped and with the rule, and the top label of each; the totals; and the shares of the places for the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OptionOrderViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A grid follows ticket t2, which is about access: a row is an ask and a column is a place, and each box shows the label that stands there with the share the teacher gives it. The first row appears with billing in the first place and the largest share; a red frame marks it as the one ask that shipped, and red bars to the right show its shares at the labels, with billing on top. A table under both fills with the top label of all eight tickets as shipped, three of them red. Then the other three rows appear, each with another label first, and green bars show the mean of the four asks for each label, with access on top; the table gets a second row in which every ticket has its gold label. A green frame then marks the first column, where every label stands once. Last come four amber bars with the share of each place for the practice variation. Lines at the bottom give both results and the practice variation.',
  'correctness': 'The animation is driven by visuals/optionOrderModel.js, a JavaScript port of softmax, teacher, as_shipped, by_the_rule, and top, and of both versions of place_shares, that really asks its stand-in teacher about python/fixtures/tickets.json. tests/ask-the-teacher-with-the-options-in-every-order-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the real functions, compares the port with versions made another way on seeded leans, runs it on four other inputs, and checks the grid, the bars, the table, the frames, the order of the steps, and the final frame.',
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
