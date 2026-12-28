"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-the-number-of-each-class-in-a-map-that-only-grows')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_two_weeks_of_six_tickets_and_one_class_that_is_new_in_the_second',
  'The input is two weeks of six tickets: three classes in the first week, and in the second the same three and account, which comes first in the alphabet; no class is missing from a week.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A set has each class once and sorted puts them in the order of the alphabet; the size of a dictionary is the next free number; a dictionary keeps the order in which its keys came, also through json; and zip with strict=True refuses lists of two lengths.'),
 ('as-shipped-numbers', 'failure', L, 'test_numbers_as_shipped_makes_the_numbers_from_the_classes_of_one_batch',
  'As shipped the number of a class is its place among the classes of the batch: bug is 1 in the first week and 2 in the second, and in a week without bug tickets shipping would be 1.'),
 ('rule-numbers', 'correctness', L, 'test_numbers_with_gives_a_new_class_the_next_number_and_leaves_every_other_number_alone',
  'With the rule the numbers follow the order in which the classes first came; the map that is given grows, a class that it knows gets the number it has, and two more new classes get 4 and 5.'),
 ('names-and-misread', 'correctness', L, 'test_names_of_turns_the_map_around_and_misread_counts_the_numbers_that_read_as_another_class',
  'names_of puts the name of class n at place n whatever the order of the keys; misread counts the numbers that read as another class, and refuses lists of two lengths and a number that has no class.'),
 ('shipped-misreads', 'failure', L, 'test_as_shipped_every_example_of_the_first_week_reads_as_another_class',
  'As shipped the stored numbers are 0 1 2 1 0 2 and 0 2 1 0 3 2; read with the numbers of the second week, all six examples of the first week are another class, and the six of the second week are right.'),
 ('rule-reads', 'evaluation', L, 'test_with_the_rule_no_example_reads_as_another_class_whenever_it_is_read',
  'With the rule the stored numbers are 0 1 2 1 0 2 3 1 0 3 2 1 and none is misread; for 200 seeded runs of up to five weeks, after every week no stored example is misread, no number has changed, and the numbers are 0 to one less than the count of classes.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the lists of labels, the stored numbers and the list of names as they were; the map changes only where a class is new.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about two classes with the number 3, and writes nothing to stderr.'),
 ('starter-catches-highest', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_highest_number_plus_one',
  'A version that takes the class out of the map and gives the highest number plus one is right until the class with the highest number is retired: returns gets the number that account had, and the second check reports it.'),
 ('starter-catches-renamed', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_number_under_another_name',
  'A version that keeps the number under another name leaves the old examples of the class without a name to read them as, and is reported by the third check.'),
 ('starter-catches-unmarked', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_class_and_does_not_mark_it',
  'A version that keeps the class in the map and does not mark it gives a new ticket of the retired class its old number, and is reported by the fourth check.'),
 ('starter-catches-both', 'failure', L, 'test_starter_check_catches_a_version_that_marks_the_class_and_takes_it_out_as_well',
  'A version that marks the class and takes it out of the map as well is reported by the first check: two classes have the number 3.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, with update, with |=, and with a test that the class is known, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-keeps', 'evaluation', L, 'test_answer_keeps_a_retired_class_in_the_map_and_refuses_new_examples_of_it',
  'In the answer the map is as it was, the name is in the set, a new class gets the number 4, and a new ticket of the retired class is refused with a ValueError; as the starter ships, returns gets the number of account.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and their numbers_with gives numbers as the worked example does.'),
 ('weeks-fixture', 'correctness', L, 'test_weeks_fixture_is_the_lesson_input',
  'python/fixtures/weeks.json is the two weeks of the worked example, and the map of both practice files is the map that the worked example saves.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the classes, the stored numbers and what they read as under both ways, the map that is kept, and the map of both versions of the practice variation after a class is retired and a new one comes.'),
 ('seeded-histories', 'correctness', M, 'test_the_seeded_histories_are_200_histories_of_ten_weeks_of_200_tickets',
  'The seeded histories are 200 histories of ten weeks of 200 tickets that end with 4 to 12 classes; in no week of any history is a known class without a ticket.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_205742_of_400000_stored_examples_read_as_another_class',
  'As shipped 205,742 of 400,000 stored examples, 51.4 percent, read as another class at the end, and at least one does in 198 of the 200 histories.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_no_stored_example_reads_as_another_class',
  'With the rule no stored example reads as another class, with either seed.'),
 ('seeded-spread', 'evaluation', M, 'test_how_much_is_misread_depends_on_where_the_new_classes_fall_in_the_alphabet',
  'Of the 2,000 examples of a history, two histories lose none, the history in the middle loses 1,104, the worst 1,800, and 115 histories lose half or more.'),
 ('seeded-model', 'evaluation', M, 'test_a_model_of_the_first_week_looks_far_worse_when_its_numbers_are_read_with_those_of_the_last_week',
  'The same 40,000 predictions of stand-in models of the first week are right 92.5 percent of the time when they are read with the map that was kept, and 21.1 percent with the numbers of the last week.'),
 ('seeded-practice', 'evaluation', M, 'test_a_number_that_was_given_is_never_given_again_when_a_retired_class_stays_in_the_map',
  'As the practice file ships, two classes end with one number in 145 of 200 histories, and the number of the retired class is given again in the other 55; with the class kept in the map, in none.'),
 ('seeded-order', 'correctness', M, 'test_with_the_rule_the_numbers_follow_the_order_in_which_the_classes_first_came',
  'Over 400 weeks of forty histories no number of the map changes, and at the end the classes stand in the order in which they first came.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 216,318 stored examples read as another class as shipped, in 200 of 200 histories, and the predictions are right 36,923 and 8,047 times of 40,000.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-the-number-of-each-class-in-a-map-that-only-grows',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a model that sorts support tickets into classes, and a model works with numbers: every class has one. The job that shipped made the numbers anew each week, from the classes it found in the tickets of that week, in the order of the alphabet. In the second week a new class appeared, account, which comes first in the alphabet. So every old class moved up by one, and the examples that were stored in the first week now read as other classes.',
  'request': 'A worked Python example of one action: keep the number of each class in a map that only grows, so that a class that the map knows keeps its number and a new class gets the next free one. With what shipped beside it, the exact output for twelve tickets of two weeks, and one practice variation that retires a class without giving its number away.',
  'inputs': [
   'WEEK_ONE and WEEK_TWO, written inline in solution.py: the classes of six tickets each, as people named them',
   'One class, account, that is new in the second week and comes first in the alphabet',
   'No files and no network: a week is a list of names, and the map is a dictionary',
  ],
  'outputs': [
   'numbers_as_shipped returns the numbers of one batch and its classes in the order of the alphabet; numbers_with returns the numbers and adds new classes to the map it is given; names_of the names in the order of the numbers; misread the count of stored numbers that read as another class',
   'python solution.py prints the numbers of both weeks as shipped and with the rule, the numbers that were stored, how many of the twelve stored examples read as another class, the map as it is saved, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the number that the retired class keeps, the number of a class that is new after that, the map with the retired classes, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'With the rule a number that was given is never given again and never changes; the lists of labels are not changed, and the map changes only where a class is new',
   'What shipped is in the file as numbers_as_shipped, on the same tickets',
   'Ordinary Python only: a set and sorted, index, not in with a dictionary and its size as the next number, a function that changes the dictionary it is given, a list of None that is filled by place, zip with strict=True, enumerate, join, json.dumps and json.loads, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: 6 of 12 examples are another class than they were as shipped, and 0 of 12 with the rule',
   'For seeded runs of up to five weeks, after every week no stored example is misread with the rule, no number of the map has changed, and the numbers are 0 to one less than the count of classes',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 200 seeded histories of ten weeks, 205,742 of 400,000 stored examples read as another class as shipped and none with the rule; the limits are measured too: two histories lose nothing as shipped, one in which no class is new and one whose only new class comes last in the alphabet',
  ],
 },
 'python': {'package': 'class_numbers', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/weeks.json', 'description': 'The classes of the tickets of the two weeks exactly as the files define them, and the map, the retired class and the new class of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('weeks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The classes of both weeks, the numbers that are stored and the class that each reads as, as shipped and with the rule, the count of misread examples, the map that is kept, and for both versions of the practice variation the map after a class is retired and a new one comes, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ClassNumbersViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A list gives the three classes of week one with their numbers, and six tickets come in, each with its class and the number that is stored for it. The list of week two as shipped appears, with the new class first and every other class one higher, in red, and six more tickets. Under each stored number the class that it reads as is written: for the six tickets of week one another class than it was, in red. Then the lists of the rule appear, in which only the new class is added, and under the tickets the numbers that the rule stores, each with the class that it reads as, in green. A line shows the map as it is saved, an amber line the map of the practice variation with its retired class, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/classNumbersModel.js, a JavaScript port of numbers_as_shipped, numbers_with, names_of, and misread, and of both versions of retire of the practice variation, that really computes on python/fixtures/weeks.json. tests/keep-the-number-of-each-class-in-a-map-that-only-grows-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded batches, and checks what is drawn at every sampled moment.',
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
