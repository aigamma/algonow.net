"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-the-class-names-with-a-soft-label')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_rows_two_from_before_a_class_was_added_and_one_in_another_order',
  'Five classes in sorted order; two rows with the four names of before the class returns was added, one row in the order of the training code, and one with the five names in another order; the shares of every row add up to one.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'zip stops at the shorter list without a word, and with strict it raises ValueError for lists of unequal length; a dictionary made from pairs gives each name its share, and get gives a default for a name that it lacks; index gives the first place of the largest share; and a truth value adds one or nothing.'),
 ('by-place', 'correctness', L, 'test_by_place_pairs_the_shares_with_the_classes_of_the_training_code',
  'by_place gives the first share to the first class of the training code whatever the row calls it; a class past the last share gets nothing, and a share past the last class is dropped.'),
 ('by-name', 'correctness', L, 'test_by_name_takes_each_share_by_its_name',
  'by_name puts the 0.90 of the parcel on shipping and the 0.85 of the login on account; for 200 seeded rows it gives what a second calculation gives, the same target for every order of the row, and a target that adds up to one.'),
 ('by-name-refuses', 'failure', L, 'test_by_name_refuses_a_name_that_the_training_code_lacks_a_name_twice_and_a_name_or_a_share_too_many',
  'A name that the training code lacks and a name that a row has twice raise ValueError with a message that names the class; a name or a share too many raises ValueError.'),
 ('top', 'correctness', L, 'test_top_gives_the_class_with_the_largest_share',
  'top gives the class with the largest share and that share, as a pair; of two equal shares the first; no shares raise ValueError, and a share without a class IndexError.'),
 ('shipped', 'failure', L, 'test_as_shipped_two_of_four_rows_teach_another_class_and_every_row_still_adds_up_to_one',
  'Read by place the parcel teaches returns with 0.90 and the login billing with 0.85; the two other rows teach what the teacher named; and all four rows still add up to one.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_every_row_teaches_the_class_that_the_teacher_named',
  'Read by name every row teaches the class that the teacher named, with the same share, and the row in the order of the training code is read as it is by place.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the rows and the classes as they were, and every call gives a list of its own.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about the row that still says misc, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_reads_as_the_worked_example_and_refuses_the_row_that_still_says_misc',
  'The practice file has the four rows of the worked example and a fifth that still says misc; as shipped its by_name refuses that row, and for 300 seeded rows both practice files read as the worked example reads and refuse what it refuses, in the same words.'),
 ('starter-catches-keyerror', 'failure', L, 'test_starter_check_catches_a_version_that_looks_an_old_name_up_without_a_default',
  'A version that looks every name up in the table of old names with square brackets stops with a KeyError and is reported by the second check.'),
 ('starter-catches-unread', 'failure', L, 'test_starter_check_catches_a_version_that_lets_the_old_name_through_and_does_not_read_it_as_the_new_one',
  'A version that lets misc through without reading it as other is reported by the third check: the class other gets 0.00.'),
 ('starter-catches-changed-row', 'failure', L, 'test_starter_check_catches_a_version_that_writes_the_new_name_into_the_row',
  'A version that writes the new name into the list of the row is reported by the fourth check.'),
 ('starter-catches-unknown', 'failure', L, 'test_starter_check_catches_a_version_that_no_longer_refuses_a_name_that_is_no_class',
  'A version that no longer refuses a name that is neither a class nor an old name is reported by the fifth check.'),
 ('starter-catches-both-names', 'failure', L, 'test_starter_check_catches_a_version_that_reads_the_old_name_only_when_it_builds_the_target',
  'A version that reads the old name only when it builds the target lets a row with a share for misc and one for other through, and is reported by the sixth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that makes a list of the new names first and one with an if in place of get, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: the row that still says misc teaches other 0.70.'),
 ('answer-renamed', 'evaluation', L, 'test_answer_reads_an_old_name_under_its_new_name',
  'The answer reads the 0.70 of misc as the share of other and leaves the row as it was; a row with a share for misc and one for other, a name that is no class, and an old name whose new name the training code lacks are each refused.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same rows, classes and old names.'),
 ('seeded-runs', 'correctness', M, 'test_a_run_has_600_rows_from_before_the_class_was_added_and_400_from_after',
  'A seeded run has 600 rows with the four classes of before and 400 with the five of today, each with shares that add up to one, and 2,000 tickets of today to ask about; the centers of returns and shipping are 1.62 apart, where no two other classes are nearer than 4.24.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_runs_are_the_same_every_time_and_another_seed_gives_another',
  'The runs are the same every time, and another seed gives another.'),
 ('seeded-moved', 'failure', M, 'test_by_place_every_old_row_that_the_teacher_gave_to_shipping_teaches_returns_and_no_sum_shows_it',
  'Of 10,000 rows the reading by place changes what 1,785 teach: every one of the old rows that the teacher gave to shipping teaches returns; no row adds up to anything but one; and a check of the lengths would refuse the 6,000 old rows.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_student_is_right_for_71_in_100_tickets_and_for_5_in_100_about_shipping',
  'Trained on the rows read by place the student is right for 71.0% of the tickets, for 4.8% of those about shipping and for 96.9% of those about returns.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_it_is_right_for_84_in_100_and_the_old_rows_still_carry_the_old_mix_of_classes',
  'Read by name the student is right for 83.7%, for 90.3% of the shipping tickets and for 41.1% of the returns tickets; with how common a class is taken from the rows of today it is right for 84.5%, and with those rows alone for 84.4%. With 40 rows of today the three are 79.6%, 83.4% and 83.2%.'),
 ('seeded-second-calculation', 'correctness', M, 'test_a_second_calculation_from_scratch_agrees',
  'A second calculation with its own reading of the rows, its own centers and its own scores gives the same two numbers: 71.0% by place and 83.7% by name.'),
 ('seeded-appended', 'evaluation', M, 'test_a_list_of_classes_that_only_grows_is_read_right_by_place',
  'With the new class at the end of the list every one of the 10,000 rows gives each class by place the share that it has by name, and the student is the same as with the rule.'),
 ('seeded-other-orders', 'evaluation', M, 'test_another_order_of_the_same_names_is_read_wrong_by_place_and_a_check_of_the_lengths_lets_it_through',
  'With rows in six seeded orders of the five names the student that reads by place is right for between 1.6% and 64.5%; read by name it is right for 84.3% whatever the order; and a check of the lengths refuses no row.'),
 ('seeded-set-order', 'evaluation', M, 'test_a_set_of_the_names_comes_out_in_another_order_from_one_run_of_python_to_the_next',
  'In 20 runs of Python that differ in the seed of their hashes alone the five names come out of a set in more than ten orders; sorted, a set is in one order every time.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_as_shipped_the_rows_that_still_say_misc_are_refused_and_the_answer_reads_them',
  'With the old rows still saying misc the practice file as shipped refuses 6,000 of 10,000 rows and the answer reads every one as the row with its new name; the student is right for 84.4% without the refused rows and for 84.5% with them.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'What the teacher named, what each row teaches by place and by name, the two targets of the parcel row, the target of the login row by name, and the target of the row that still says misc with the answer.'),
 ('rows-fixture', 'correctness', M, 'test_rows_fixture_is_the_lesson_input',
  'python/fixtures/rows.json is the classes and the four rows of the worked example, with the old name and the fifth row of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each row what the teacher named, its target and what it teaches by place and by name, and the sum of its shares by place; how many rows teach another class by place; and the row of the practice variation with both versions.'),
 ('reading-fixture', 'correctness', M, 'test_reading_fixture_is_what_the_lesson_files_give_for_other_rows',
  'python/fixtures/reading.json holds what the lesson files give for 21 rows made by hand, each read by place, by name and by both versions of the practice variation, for 7 calls of top, and for 40 seeded rows; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-the-class-names-with-a-soft-label',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a small classifier for support tickets from a larger teacher, which writes a soft label for each ticket: how sure it is of every class. The pipeline stored a soft label as a list of shares and nothing else, and the training code read the shares in the order of its own sorted list of classes. Then the class returns was added. A row written before has four shares, and its share of shipping is now read as the share of returns; every row still adds up to one, and nothing fails.',
  'request': 'A worked Python example of one action: keep the names of the classes beside the shares of a soft label, and take each share by its name, so that a class that was added or another order of the classes cannot make a share count for another class. With the reading by place that shipped beside it on the same four rows, the exact output, and one practice variation in which an old name of a class is read under its new name.',
  'inputs': [
   'CLASSES, written inline in solution.py: the five classes of the training code in sorted order',
   'ROWS: four rows that the teacher wrote, each with a text, the names of its classes and a share for each name; two from before the class returns was added, one in the order of the training code, one in another order',
   'No files and no network: a row is a dictionary with two lists',
  ],
  'outputs': [
   'by_place returns the target of a row with its shares paired with the classes of the training code place by place; by_name returns the target with each share under its own name; top returns the class with the largest share and that share',
   'python solution.py prints for each row what the teacher named, what the row teaches as shipped and with the rule, the rows that teach another class by place, the lowest sum of a row, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints what each of five rows teaches, the row that still says misc among them, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A name that the training code lacks, a name that a row has twice, and a name or a share too many stop with ValueError; a class that a row does not have gets nothing; the rows that are handed in are not changed by the functions',
   'What shipped is in the file as by_place, and is run on the same rows',
   'Ordinary Python only: dict and zip, zip with strict in a loop over pairs, get with a default, in on a list and on a dictionary, raise with a message, index of the largest item, two values returned as a pair, a truth value added as a number, widths in an f-string, repr to compare before and after, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 2 of 4 rows teach another class than the teacher named, and with the rule 4 of 4 teach the class that the teacher named',
   'The reading by name is that of a second calculation for 200 seeded rows in every order, and both readings are checked by hand on rows made for one purpose each',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'A small student trained on seeded soft labels is right for 71.0% of the tickets and for 4.8% of those about shipping when the rows are read by place, and for 83.7% and 90.3% when they are read by name; the rivals are measured too: a check of the lengths, a list of classes that only grows, rows in other orders of the same names, and the rows of today alone',
  ],
 },
 'python': {'package': 'class_names', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/rows.json', 'description': 'The five classes of the training code and the four rows exactly as the file defines them, with the old name and the fifth row of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('rows.json')},
  {'path': 'python/fixtures/reading.json', 'description': 'What the lesson files give for rows made by hand, each read by place, by name and by both versions of the practice variation, with the name of the error where there is one, for calls of top, and for 40 seeded rows; the test of the animation holds its port of the functions against this file.', 'sha256': sha('reading.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the four rows what the teacher named, its target and what it teaches by place and by name, and the sum of its shares by place; how many rows teach another class by place and how many teach what the teacher named by name; then the row of the practice variation with both versions, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ClassNamesViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The five classes of the training code stand in a line, and each row is a band under them: its text at the left, and at the right the names that the row has, each over its share as a bar. In red, as shipped, the shares are read by place: the 0.90 that the parcel has for shipping stands under returns, and the 0.85 that the login has for account stands under billing. In green, the rule: each bar slides to the class of its name, and the row says what it teaches. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/classNamesModel.js, a JavaScript port of by_place, by_name and top, and of the by_name of the practice answer, that really reads the rows of python/fixtures/rows.json both ways. tests/keep-the-class-names-with-a-soft-label-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/reading.json for other rows, and checks what is drawn at every sampled moment.',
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
