"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/find-the-field-that-gives-the-label-away')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_sixteen_tickets_with_five_fields_and_a_label',
  'The input is sixteen tickets with the same six keys, six of them escalated, three in each half; an incident is on file for the escalated tickets and for no other, each with an id of its own; and one escalated ticket was closed by an agent.'),
 ('python-constructs', 'correctness', L, 'test_a_slice_with_a_step_takes_every_second_item_and_setdefault_groups',
  'A slice with a step of two takes every second item and is a new list; setdefault groups values into lists; get counts from zero and gives a fallback; sorted gives the keys of a dictionary in order; a loop over a dictionary gives its keys; and a tuple as a sort key orders by count and then by name.'),
 ('majority', 'correctness', L, 'test_majority_gives_the_most_frequent_label_and_of_several_the_first_in_the_alphabet',
  'majority gives the most frequent label, of several equally frequent ones the first in the alphabet whatever the order, and None for nothing.'),
 ('rule', 'correctness', L, 'test_rule_from_gives_each_value_the_label_it_most_often_goes_with',
  'rule_from gives agent no and engineer yes for resolved_by, free and pro no and team yes for the plan, no for every channel, and each id its own label, and equals for five sets of records and every field the rule made another way, with a Counter.'),
 ('right', 'correctness', L, 'test_right_counts_what_a_rule_gets_right_and_a_new_value_gets_the_fallback',
  'right gives 7 of the 8 held back tickets for the rule of resolved_by and 8 of the 8 that made it; every held back id is new, so the id gets the count of the fallback; and an empty rule gets the fallback for every record.'),
 ('report', 'correctness', L, 'test_the_report_scores_each_field_on_tickets_that_did_not_make_its_rule',
  'leak_report gives resolved_by 7, plan 6, and channel, id, and incident_id 5, each equal to a count made another way, in the same order whatever order the fields came in; scored on the tickets that made the rules an id is never wrong; and the fallback is the most frequent label of the tickets that make the rules.'),
 ('shipped-every-field', 'failure', L, 'test_what_shipped_takes_every_field_but_the_label_as_a_feature',
  'fields_shipped gives every key of the export but the label, in the order of the export: id, channel, plan, resolved_by, and incident_id.'),
 ('suspects', 'correctness', L, 'test_suspects_are_the_fields_that_are_right_more_often_than_the_limit',
  'suspects names resolved_by at a limit of 0.8, resolved_by and plan at 0.7, and nothing at 0.875, because at the limit is not above it; with nothing held back it names nothing.'),
 ('limits', 'failure', L, 'test_the_check_has_its_limits',
  'A field of ids does no better than the fallback even when it is filled only for one label; the label under another name is never wrong; with a low limit an honest field is named as well; and with one ticket or none to make a rule the count says nothing about the field.'),
 ('labels', 'correctness', L, 'test_labels_of_gives_the_labels_in_order',
  'labels_of gives the labels of some records in their order.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the tickets or the list of fields, and every call builds new lists and dictionaries.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the 5 it got, and writes nothing to stderr; as shipped presence hands the records back as they are.'),
 ('starter-catches-empty-text', 'failure', L, 'test_starter_check_catches_a_version_that_takes_an_empty_text_for_a_value',
  'A version that asks only whether a value is None takes an empty text for a value, so every ticket counts as filled, and the first check catches it.'),
 ('starter-catches-changed-records', 'failure', L, 'test_starter_check_catches_a_version_that_changes_the_records_it_is_handed',
  'A version that writes into the records it is handed changes the tickets of the caller, and the second check catches it.'),
 ('starter-catches-zero', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_number_zero_for_nothing',
  'A version that asks for the truth of a value takes the number 0 for nothing, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with an if and a dictionary that is unpacked into a new one, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-presence', 'correctness', L, 'test_answer_turns_one_field_into_filled_or_empty_and_leaves_the_rest',
  'The answer gives True for the six tickets with an incident, in new dictionaries with every other field as it was, leaves the tickets it is handed unchanged, takes only an empty text and None as empty, and as filled or empty the incident field is right for 8 of 8 and stands first in the report.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the tickets and the functions of the worked example, and the starter hands the records back as they are.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the tickets, the name of the label, and the limit that solution.py defines, with the fields in the order of the file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the ids and the labels of the tickets that are held back, the fallback and what it gets right, and for each field in the order of the report its rule, the value and the answer for every held back ticket, its count, and whether it is above the limit; and the practice variation.'),
 ('simulated-tickets', 'evaluation', M, 'test_the_tickets_are_20000_with_two_fields_that_are_filled_in_afterwards',
  'The measurement is 20,000 seeded tickets with seven fields, half to make the rules and half held back, of which 2,885 were escalated: the fallback is right for 7,115 of 10,000.'),
 ('simulated-oracle', 'correctness', M, 'test_every_rule_is_the_one_that_a_counter_gives',
  'For every field of the 20,000 tickets the rule and the count equal the ones made another way.'),
 ('simulated-leak', 'evaluation', M, 'test_who_closed_a_ticket_is_right_for_97_8_percent_on_its_own',
  'On its own resolved_by is right for 9,782 of 10,000 held back tickets, and it is the one field above the limit.'),
 ('simulated-honest-fields', 'evaluation', M, 'test_an_honest_field_is_right_for_74_6_percent_at_most',
  'The plan is right for 7,464 of 10,000, and the channel, the region, the length, and the id for 7,115, the count of the fallback.'),
 ('simulated-presence', 'evaluation', M, 'test_as_filled_or_empty_the_incident_field_is_right_for_95_percent',
  'By its 2,505 values the incident field is right for 7,115 of 10,000, the count of the fallback, and as filled or empty for 9,501; the report then names resolved_by and incident_id.'),
 ('simulated-classifier', 'evaluation', M, 'test_a_classifier_on_every_field_is_right_for_97_8_percent_in_validation_and_71_2_in_use',
  'A small classifier trained on every field is right for 9,776 of 10,000 held back tickets, and for 7,115 when the two fields are empty, as in use; trained without the two fields it is right for 7,472 both times.'),
 ('simulated-in-sample', 'evaluation', M, 'test_scored_on_the_tickets_that_made_its_rule_an_id_is_never_wrong',
  'Scored on the tickets that made the rules, the id is right for 10,000 of 10,000 and the incident field for 9,563: without the split the id would lead the report.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_sixteen_tickets_of_the_lesson_in_numbers',
  'For the sixteen tickets of the lesson: 7, 6, 5, 5, and 5 of 8, resolved_by above the limit, 5 for the fallback, and 8 of 8 for the incident field as filled or empty.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'find-the-field-that-gives-the-label-away',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a classifier that says whether a ticket has to be escalated to an engineer. It was right for 98 percent of its validation tickets, and for 71 percent in its first week of use. The training export held a field, resolved_by, that names who closed the ticket: it is filled in after a person has decided, so it is the label under another name, and in use it is empty.',
  'request': 'A worked Python example of one action: leak_report(fit, held, fields), which makes for each field a rule from one half of the tickets, every value with the label it most often goes with, and counts how many tickets of the other half the rule gets right, the best field first; with majority, rule_from, and right, and suspects, the fields above a limit; beside fields_shipped, every field as a feature; with the exact output for sixteen tickets and one practice variation, which scores a field as filled or empty.',
  'inputs': [
   'RECORDS, written inline in solution.py: sixteen tickets as dictionaries with the fields id, channel, plan, resolved_by, and incident_id and the label escalated; LABEL, the name of the label; and LIMIT, 0.8',
   'The practice variation uses the same tickets',
  ],
  'outputs': [
   'majority returns a label; rule_from returns a dictionary from a value to a label; right returns a count; leak_report returns a list of pairs of a field and a count; suspects and fields_shipped return lists of names',
   'python solution.py prints how the tickets are split and what the most frequent label gets right, a row for each field with the number of its values and what it gets right on its own, the fields that were features as shipped, the fields to read before training, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints what incident_id gets right by its value and as filled or empty, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is trained: a rule is one field and a table of its values',
   'A rule is scored on tickets that did not make it; the split takes every second ticket, without a random number; a tie goes to the first label in the alphabet; a value that a rule has never seen gets the most frequent label; the functions never modify the tickets',
   'What shipped is kept in the file, so that the two ways can be compared on the same tickets',
   'Ordinary Python only: a list of dictionaries, a slice with a step, counting with get, sorted on a dictionary for a steady tie, None as a start, setdefault to group, get with a fallback, a loop over a dictionary for its keys, a tuple as a sort key, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the split, the row for each field, the features as shipped, the field to read before training, and OK',
   'Every rule and every count equals one made another way, with a Counter, for the lesson and for 20,000 seeded tickets',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded tickets: a classifier trained on every field is right for 97.8 percent of the held back tickets and for 71.2 percent with the two late fields empty, and the check gives resolved_by 97.8 percent on its own where no honest field is above 74.6',
  ],
 },
 'python': {'package': 'label_leak', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The sixteen tickets, the name of the label, and the limit exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The ids and the labels of the tickets that are held back, the fallback and what it gets right, and for each field in the order of the report its rule, the value and the answer for every held back ticket, its count, and whether it is above the limit; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LabelLeakViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The rows are the eight tickets that are held back, each with its label. First the rule of resolved_by is written out, made from the other eight tickets: agent gives no, and engineer gives yes. Its column then shows, for each ticket, the value of the field and the answer of the rule, in red where the answer is wrong, and its count: 7 of 8. Then the columns of the other fields come one after another, the plan with 6 of 8 and the channel, the id, and the incident id with 5 of 8, where a star marks a value that no rule has seen, which gets the fallback. Then the column of resolved_by is put on a band: it is above the limit of 0.8, and is read first. Lines at the bottom give what shipped, what the check says, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/labelLeakModel.js, a JavaScript port of majority, rule_from, right, leak_report, and suspects, and of the presence of the practice answer, that runs on python/fixtures/tickets.json. tests/find-the-field-that-gives-the-label-away-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for four ways to split the tickets every answer and every count equals one made another way, in which the labels that went with a value are counted in an object. The test also asserts that each column gives for every held back ticket the value of its field and the answer of its rule, in red exactly when the answer is not the label, that a star stands on exactly the values that no rule has seen, that the count stands under each column in the order of the report, that the one band is around the field above the limit, that no count is written before its answers and no field is marked before the limit is told, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
