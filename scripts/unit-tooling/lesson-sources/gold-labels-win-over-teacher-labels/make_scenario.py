import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/gold-labels-win-over-teacher-labels')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_teacher_labels_and_five_gold_ones',
  'The input is the teacher\'s labels for ten tickets and gold labels for five; both labeled four tickets, one ticket has a gold label only, and there are five intents.'),
 ('later-wins', 'correctness', L, 'test_in_a_merge_the_later_dictionary_wins_and_a_key_keeps_its_first_place',
  'merged_shipped equals the merge with two stars, the merge with a bar, and update: a key in both gets the value of the later dictionary and keeps the place of its first appearance.'),
 ('gold-where-there-is-one', 'correctness', L, 'test_the_rule_gives_the_gold_label_where_there_is_one_and_the_teachers_otherwise',
  'merged equals the rule stated ticket by ticket: the gold label with the source gold for every ticket a person labeled, also the one the teacher did not label, and the teacher\'s label with the source teacher for the rest.'),
 ('every-ticket-once', 'correctness', L, 'test_every_ticket_of_either_source_is_in_both_tables_once',
  'Both tables hold each of the eleven tickets of either source once.'),
 ('source-kept', 'correctness', L, 'test_every_label_has_its_source_and_five_are_gold',
  'Every entry is a pair of a label and its source, five of them gold and six from the teacher, and a pair is taken apart into two names.'),
 ('shipped-keeps-three', 'failure', L, 'test_what_shipped_keeps_three_of_five_gold_labels',
  'The shipped table equals what shipped stated ticket by ticket; it holds three of the five gold labels, two on which the teacher agreed and one the teacher did not label, and nowhere differs from the teacher where the teacher has a label.'),
 ('disagreements', 'failure', L, 'test_the_disagreements_are_the_tickets_with_two_different_labels',
  'disagreements returns t05 and t09 with the gold label and the teacher\'s label of each, in the order of the gold labels, and never a ticket that only one of the two labeled.'),
 ('tables-differ-there', 'correctness', L, 'test_the_two_tables_differ_exactly_where_the_sources_disagree',
  'The two tables differ on exactly the tickets that disagreements lists, and when the sources never disagree the two merges give the same labels.'),
 ('empty-and-one-source', 'correctness', L, 'test_no_labels_and_labels_from_one_source_only',
  'No labels give empty tables and no disagreements, and labels from one source only come out with that source.'),
 ('names-sort', 'correctness', L, 'test_ticket_names_with_two_digits_sort_as_text_in_the_order_of_the_tickets',
  'Ticket names with two digits sort as text in the order of the tickets, where t10 would come before t2 without the leading zero.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_dictionary',
  'No function changes the labels that come in or their order, and every merge returns a new dictionary.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says t05 and t07 are held out and are in the table, and writes nothing to stderr.'),
 ('starter-catches-partly', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_only_tickets_with_a_teacher_label_of_refund',
  'A version that leaves out a held out ticket only when the teacher called it a refund keeps t07, and is caught by the first check.'),
 ('starter-catches-no-gold', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_every_gold_ticket',
  'A version that leaves out every ticket with a gold label has six tickets where nine belong, and is caught by the second check.'),
 ('starter-catches-teacher-label', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_teachers_label_for_the_rest',
  'A version that builds the table with the teacher as the later dictionary is caught by the third check on t09.'),
 ('starter-catches-no-source', 'failure', L, 'test_starter_check_catches_a_version_that_returns_labels_without_their_source',
  'A version that returns labels without their source is caught by the third check, without a traceback.'),
 ('starter-catches-deleting', 'failure', L, 'test_starter_check_catches_a_version_that_deletes_from_the_labels_that_came_in',
  'A version that deletes the held out tickets from the labels that came in leaves gold with three labels and the teacher with eight, and is caught by the fourth check.'),
 ('starter-catches-fixed', 'failure', L, 'test_starter_check_catches_a_version_with_the_two_tickets_written_into_it',
  'A version with the two tickets written into it removes them when nothing is held out, and is caught by the fourth check.'),
 ('copy-version-reaches-output', 'correctness', L, 'test_a_version_that_deletes_from_its_own_copy_also_prints_the_expected_output',
  'A version written another way, which deletes the held out tickets from the table it has just merged, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('any-order-of-a-set', 'correctness', L, 'test_the_output_is_the_same_in_whatever_order_a_set_is_walked',
  'Under twelve seeds for the hashes of text, among which the set of the two held out tickets is walked in both orders, practice_answer.py and solution.py print the same expected output.'),
 ('answer-without-held-out', 'correctness', L, 'test_answer_is_the_merge_without_the_tickets_that_are_held_out',
  'The answer returns the merge without the held out tickets, in the order of the merge, with three gold labels left; the whole merge when nothing or an unknown ticket is held out; nothing when everything is; and it accepts a list as it does a set.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s labels and merged unchanged.'),
 ('labels-fixture', 'correctness', L, 'test_labels_fixture_is_the_lesson_input',
  'labels.json, which the animation runs on, holds exactly the two sets of labels that solution.py defines, in their order, and the tickets held out in the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every ticket the two labels that came in, the label of each merge, the source under the rule, and whether a gold label was replaced, then how many gold labels each table holds, the tickets that both labeled, the disagreements, and the practice variation.'),
 ('random-rule', 'correctness', M, 'test_random_labels_are_merged_as_the_rule_says_ticket_by_ticket',
  'For two thousand seeded random sets of labels merged equals the rule stated ticket by ticket, holds every ticket of either source, and has exactly as many gold entries as there are gold labels.'),
 ('random-shipped', 'failure', M, 'test_random_labels_as_shipped_are_the_teachers_wherever_the_teacher_has_one',
  'For two thousand seeded random sets the shipped merge is the teacher\'s label wherever the teacher has one, and differs from the rule exactly where the sources disagree: 4,926 gold labels replaced over all the runs.'),
 ('random-disagreements', 'correctness', M, 'test_random_disagreements_are_the_tickets_with_two_different_labels_in_gold_order',
  'For two thousand seeded random sets the disagreements are exactly the tickets with two different labels, each once, in the order of the gold labels.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_is_the_merge_without_the_tickets_held_out',
  'For one thousand seeded random sets of labels and of held out tickets, some of them unknown, the practice answer is the rule\'s table without the tickets held out.'),
 ('simulated-run', 'evaluation', M, 'test_the_simulated_run_has_10000_tickets_and_805_gold_labels',
  'The simulated run has 10,000 tickets, a teacher that is right on 9,016 of them, 90.2%, and 805 gold labels, each of them the true intent.'),
 ('simulated-audit', 'evaluation', M, 'test_the_teacher_is_weakest_on_chargebacks_and_the_audit_looks_there',
  'The teacher is right on 58.3% of the 810 chargebacks and on 84.5% to 97.1% of the other intents, and 182 of the chargebacks have a gold label.'),
 ('simulated-disagree', 'evaluation', M, 'test_the_two_sources_disagree_on_124_of_805_tickets',
  'The two sources disagree on 124 of the 805 tickets that were checked by hand, an agreement of 84.6%, where the teacher is right on 90.2% of all tickets.'),
 ('simulated-lost', 'evaluation', M, 'test_as_shipped_every_one_of_the_124_corrections_is_lost',
  'As shipped all 124 corrections are lost: 984 labels in its table are wrong against 860 with the rule, so 12.6% of its wrong labels had been corrected by hand.'),
 ('simulated-chargebacks', 'evaluation', M, 'test_chargebacks_are_right_in_the_table_58_percent_as_shipped_and_64_with_the_rule',
  'Chargebacks carry the right label in 58.3% of cases as shipped and in 64.1% with the rule.'),
 ('simulated-blind', 'evaluation', M, 'test_as_shipped_the_table_agrees_with_the_teacher_on_every_gold_ticket',
  'The shipped table agrees with the teacher on every one of the 805 checked tickets, so it cannot show where the teacher is wrong; the rule\'s table has 805 gold entries and 9,195 from the teacher.'),
 ('simulated-agreement-only', 'evaluation', M, 'test_leaving_out_the_disagreements_drops_the_tickets_that_teach_the_most',
  'Leaving out the 124 tickets on which the sources disagree drops 47 chargebacks and 44 refunds among them, 91 of the pair the teacher mixes up, and leaves 472 chargebacks with the right label where the rule has 519.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_eleven_tickets_of_the_lesson_in_numbers',
  'For the labels of the lesson the shipped table holds 3 of the 5 gold labels and the rule 5, and the sources disagree on 2 of the 4 tickets that both labeled.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'gold-labels-win-over-teacher-labels',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a small model to sort support tickets on labels that a large teacher model wrote. Support leads had also labeled some tickets by hand, mostly the ones the teacher gets wrong. The two sets were merged with a dictionary merge in which the later dictionary wins, and the teacher came later, so wherever both had a label the teacher\'s replaced the human one and the corrections were gone.',
  'request': 'A worked Python example of one action: merged(gold, teacher), which gives every ticket the gold label where there is one and the teacher\'s label otherwise, each with its source; beside merged_shipped, what shipped, and disagreements, which lists the tickets with two different labels; with the exact output for ten teacher labels and five gold ones, and one practice variation, training_table.',
  'inputs': [
   'TEACHER, written inline in solution.py: the teacher\'s label for ten tickets, t01 to t10',
   'GOLD: the label that a person gave to five tickets, four of which the teacher labeled as well, and one, t11, that it did not',
   'The practice variation adds a set of tickets that are held out for evaluation',
  ],
  'outputs': [
   'merged returns a new dictionary from ticket to a pair of a label and its source, gold or teacher; disagreements returns a list of a ticket, its gold label, and the teacher\'s label',
   'python solution.py prints for each of the eleven tickets the teacher\'s label, the gold label, the label as shipped, and the label and source with the rule, marking t05 and t09 where the gold label was replaced, then that 3 of 5 gold labels are in the table as shipped and 5 of 5 with the rule, the sources, the two tickets on which the sources disagree, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the two tickets that are held out, that the training table has 9 tickets, 3 with a gold label and 6 with the teacher\'s, that t09 is in it with its gold label, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A ticket with a gold label has that label and the source gold, whatever the teacher said; a ticket without one has the teacher\'s label and the source teacher; every ticket of either source is in the table once; the disagreements are the tickets that both labeled, and labeled differently, in the order of the gold labels; the functions return new values and never modify their inputs',
   'What shipped is kept in the file, so that the two merges can be compared on the same labels; the output does not depend on the order in which a set is walked',
   'Ordinary Python only: a dictionary merge with two stars, loops over items, assignment to a key, tuples as values and their unpacking, in on a dictionary and on a set, and that stops early, dict.get with a default, sorted on a dictionary, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of eleven tickets, the counts of gold labels and of sources, the two disagreements, and OK',
   'For two thousand seeded random sets of labels both merges equal the same merge stated ticket by ticket, and they differ exactly where the sources disagree',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version that deletes from its own copy of the merge prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file, under twelve different orders of hashing',
   'What shipped is measured on a simulated run of 10,000 tickets whose true intent is known, 805 of them checked by hand: all 124 corrections are lost as shipped, 984 labels in its table are wrong against 860 with the rule, and its table agrees with the teacher on every checked ticket',
  ],
 },
 'python': {'package': 'gold_first', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/labels.json', 'description': 'The two sets of labels exactly as solution.py defines them, in their order, which the merges depend on, and the tickets held out in the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('labels.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every ticket the label of each source, the label as shipped and with the rule, the source under the rule, and whether a gold label was replaced, then how many gold labels each table holds, how many tickets both labeled, the disagreements, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/GoldFirstViz.jsx',
  'description': 'A short animation of the worked example, about thirty-four seconds in all. A table has a row for each of the eleven tickets. A label of the teacher is a box with a violet outline, and a gold label is a filled teal box. First the two sources appear side by side: ten labels of the teacher and five gold labels. Then the merge as shipped is played in its two passes in a third column: the five gold labels are written first, and then the teacher\'s ten labels are written over them one by one, so that t05 and t09, where the two differ, are left with the teacher\'s label, boxed in red with a note that the gold label was replaced, while t11, which the teacher did not label, keeps its gold label. A line counts 3 of 5 gold labels in that table. Then the merge with the rule is played in a fourth column: the teacher\'s labels first, each with the word teacher beside it, and then the gold labels over them, with the source changing to gold; 5 of 5 gold labels are in the table. The word differ then marks the two tickets with two different labels, and a line names them with both labels. The last step marks t05 and t07, which the practice variation holds out for evaluation, and says that the training table then has 9 tickets. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/goldFirstModel.js, a JavaScript port of merged_shipped, merged, disagreements, and the practice answer\'s training_table that runs on python/fixtures/labels.json. tests/gold-labels-win-over-teacher-labels-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port equals both merges stated ticket by ticket for six pairs of label sets and that the tables differ exactly where the sources disagree, that each merge is played in its two passes in the order of the dictionary it reads and the second pass waits for the first, that the label drawn in each merged column is the label of the function in the color of its source, with the notes and the marks on t05 and t09 only, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
