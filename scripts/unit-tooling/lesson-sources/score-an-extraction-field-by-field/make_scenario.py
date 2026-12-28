"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-an-extraction-field-by-field')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_invoices_and_what_an_extractor_made_of_them',
  'The input is six expected records of five fields and six extracted ones, which differ in the date of records 1 to 4, the order number of records 3 and 5, which is left out, and the total of record 6; record 4 has a field named terms that nobody expects.'),
 ('date-pattern', 'failure', L, 'test_the_date_is_wrong_whenever_the_day_could_be_a_month',
  'The extracted date has day and month the other way round in exactly the records whose day is 12 or less, and is right in the two whose day is above 12.'),
 ('python-constructs', 'correctness', L, 'test_a_set_takes_another_away_and_two_dictionaries_are_equal_field_for_field',
  'One set less another leaves the keys that are not expected; two dictionaries are equal whatever the order of their keys and unequal with a key more or less; in asks about keys; a dictionary in a dictionary is reached with two pairs of brackets; two names started at once are two numbers; and the output has the decimals of its f-strings.'),
 ('shipped-whole-records', 'failure', L, 'test_what_shipped_counts_the_records_that_match_in_every_field',
  'exact_shipped gives 0 for the lesson, 6 for the expected records against themselves, and 5 when one record has a field changed, left out, or added.'),
 ('by-field', 'correctness', L, 'test_by_field_counts_right_wrong_and_missing_for_every_field',
  'by_field gives the pinned table (vendor 6 right; date 2 right, 4 wrong; total 5 right, 1 wrong; currency 6 right; order 4 right, 2 missing) and 1 made-up field, one verdict for every field of every record, all right for a perfect extraction, all missing for an extraction of nothing, and 23 made-up fields when only the date is asked for.'),
 ('equals-flat-list', 'correctness', L, 'test_every_table_is_the_one_that_a_flat_list_of_verdicts_gives',
  'For five extractions of the six records the table, the made-up count, and the two shares equal the ones made another way, from a flat list with a verdict for every field of every record.'),
 ('totals', 'correctness', L, 'test_totals_gives_the_share_of_what_was_extracted_and_of_what_was_expected',
  'totals gives 23 of 29 and 23 of 30 for the lesson, 1.0 twice for a perfect extraction, and 0.0 twice when nothing was extracted or nothing was expected.'),
 ('precision-and-recall', 'correctness', L, 'test_a_field_that_is_made_up_costs_precision_and_one_that_is_left_out_costs_recall',
  'One field too many lowers precision to 30 of 31 and leaves recall at 1.0; one field left out lowers recall to 29 of 30 and leaves precision at 1.0; one wrong field lowers both.'),
 ('one-or-five', 'failure', L, 'test_what_shipped_cannot_tell_one_wrong_field_from_five',
  'An extraction with one wrong field in every record and one with every field wrong both get 0 of 6 as shipped; field by field they have 0.8 and 0.0 of the expected fields right.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the records or the list of fields, and every call of by_field returns a new table.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says a total is compared as a number, and writes nothing to stderr.'),
 ('built-answer-passes', 'correctness', L, 'test_the_answer_as_built_here_passes_the_checks',
  'The answer as the tests build it, from which the wrong versions are derived, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('starter-catches-commas-only', 'failure', L, 'test_starter_check_catches_a_version_that_only_takes_the_commas_out',
  'A version that takes the commas out and still compares text is caught by the first check: 86.4 and 86.40 are the same number and not the same text.'),
 ('starter-catches-always-right', 'failure', L, 'test_starter_check_catches_a_version_that_calls_every_total_right',
  'A version that calls every total right is caught by the second check, with 754.00 against 745.00.'),
 ('starter-catches-no-except', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_catch_the_error',
  'A version that does not catch the ValueError of float is caught by the third check and reported without a traceback.'),
 ('starter-catches-no-number-right', 'failure', L, 'test_starter_check_catches_a_version_that_calls_a_total_right_when_it_is_no_number',
  'A version that calls a total right when it is no number at all is caught by the fourth check.'),
 ('starter-catches-every-field', 'failure', L, 'test_starter_check_catches_a_version_that_reads_every_field_as_a_number',
  'A version that reads every field as a number, so that no vendor is ever right, is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which turns each amount into a whole number of cents without float, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-numbers', 'correctness', L, 'test_answer_compares_a_total_as_a_number_and_every_other_field_as_text',
  'same gives the pinned verdict for twelve pairs of totals, with commas on either side, a zero left off, a real difference, text that is no number, and nothing at all, and for six pairs in other fields, which are compared as text; with it the practice records have the table of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the expected records of the worked solution, and their by_field is the worked one with its comparison moved into same.'),
 ('records-fixture', 'correctness', L, 'test_records_fixture_is_the_lesson_input',
  'records.json, which the animation runs on, holds exactly the fields, the expected records, and the extracted records that the lesson files define, with the extracted records of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: a verdict for every field of every record, the table of counts, what shipped, the two shares, and the practice variation.'),
 ('random-tables', 'correctness', M, 'test_random_extractions_have_the_table_that_a_flat_list_gives',
  'For 3,000 seeded random extractions of 10,357 records in all, by_field and totals equal the ones made from a flat list of verdicts, both shares lie between 0 and 1, every field has one verdict for every record, and the whole records, 1,785 of them, are never more than the records in which any one field is right.'),
 ('random-amounts', 'correctness', M, 'test_the_practice_answer_reads_an_amount_however_it_is_written',
  'For 4,000 seeded pairs of amounts written with two decimals, with commas, or without trailing zeros, the practice answer calls them the same exactly when the numbers are, which is so in 440 pairs.'),
 ('simulated-extractors', 'evaluation', M, 'test_the_two_simulated_extractors_read_300_records_of_eight_fields',
  'The measurement is two simulated extractors that each read 300 records of eight fields from fixed seeds.'),
 ('simulated-whole', 'evaluation', M, 'test_whole_records_put_the_scattered_extractor_far_ahead',
  'Counted in whole records the extractor that fails in one field has 82 of 300 right, 27 percent, and the one that fails a little everywhere 143, 48 percent.'),
 ('simulated-fields', 'evaluation', M, 'test_field_by_field_the_two_are_level',
  'Field by field the first has 91.2 percent of its extracted fields and 89.9 percent of the expected fields right, and the second 90.8 percent of both.'),
 ('simulated-one-field', 'evaluation', M, 'test_the_table_names_the_one_field_that_the_focused_extractor_gets_wrong',
  'The table of the first extractor has two fields that are not right in all 300 records: f3, wrong in 196, and f7, missing in 46; 12 fields are made up.'),
 ('simulated-no-field', 'evaluation', M, 'test_the_scattered_extractor_has_no_field_to_fix',
  'The second extractor is wrong in every field, in 13 to 38 records each and 221 fields in all, so its table names no field to fix.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_six_invoices_of_the_lesson_in_numbers',
  'For the six invoices of the lesson: 0 whole records, 23 fields right, 5 wrong, 2 missing, and 1 made up; 79.3 percent of the extracted fields and 76.7 percent of the expected ones are right; four of the five wrong fields are dates.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-an-extraction-field-by-field',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s extractor reads invoices and returns a record for each: vendor, date, total, currency, and order number. The report that shipped counted a record as right only when every field matched, and it said 0 of 6. That number could not tell an extractor that gets one field wrong from one that gets all of them wrong, and it did not say which field to fix.',
  'request': 'A worked Python example of one action: by_field(expected, extracted, fields), which gives every expected field of every record one verdict, right, wrong, or missing, counts the verdicts for each field, and counts the fields that nobody expects; with totals, the share of the extracted fields that is right and the share of the expected ones; beside exact_shipped, what shipped; with the exact output for six invoices and one practice variation, a total compared as a number.',
  'inputs': [
   'EXPECTED and EXTRACTED, written inline in solution.py: six records each, as dictionaries of text, in the same order',
   'FIELDS: the five fields that are asked for',
   'The practice variation has three totals written another way: 1,200.00, 2,310.50, and 86.4',
  ],
  'outputs': [
   'exact_shipped returns a count of records; by_field returns a dictionary with the counts of right, wrong, and missing for each field, and the count of made-up fields; totals returns two shares between 0 and 1',
   'python solution.py prints what shipped (0 of 6 records, 0 percent), a table with a row for each field (vendor 6 right; date 2 right and 4 wrong; total 5 right and 1 wrong; currency 6 right; order 4 right and 2 missing), the 1 field that no record expects, the two shares (79.3 and 76.7 percent), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that the total is right in 2 records as text and in 5 as a number, the one record that is left, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Every field that is asked for gets exactly one verdict in every record; a field that is left out is missing and not wrong; a share of nothing is 0.0; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two reports can be compared on the same records',
   'Ordinary Python only: lists of dictionaries, two dictionaries compared, a dictionary of dictionaries, in on a dictionary, if with elif and else, one set less another, two values returned at once, a guard before a division, f-string decimals, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: what shipped, the table for the five fields, the made-up count, the two shares, and OK',
   'For 3,000 seeded random extractions the table and the two shares equal the ones made another way, from a flat list with a verdict for every field of every record',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on two simulated extractors that read 300 records of eight fields: whole records put the one that fails a little everywhere far ahead, 143 against 82, while field by field the two are level near 90 percent and the table names the one field to fix in the other',
  ],
 },
 'python': {'package': 'field_scores', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/records.json', 'description': 'The five fields, the six expected records, and the six extracted ones exactly as solution.py defines them, with the extracted records of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('records.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'A verdict for every field of every record, the table of counts, what shipped, the two shares, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FieldScoresViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The six extracted records appear as the rows of a grid with a column for each of the five fields, and the extracted value in every cell. A column at the right asks whether every field matches, and the word no appears in red beside each of the six records, with 0 of 6 under it. Then the cells take their colors, one column after another: the vendors green; two dates green and four red; five totals green and one red; the currencies green; four order numbers green, and two cells with an amber outline and the word missing. Under every column the counts are written: so many right, and so many wrong or missing. The four wrong dates get a red outline. A red cell with the word terms appears beside record 4, in a column for fields that are made up. Lines at the bottom give what shipped, the counts field by field, the two shares of 79.3 and 76.7 percent, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/fieldScoresModel.js, a JavaScript port of exact_shipped, by_field, totals, and the practice answer\'s same, that runs on python/fixtures/records.json. tests/score-an-extraction-field-by-field-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port gives the same table, made-up counts, and shares as the Python for the lesson and for a perfect and an empty extraction, that every cell is plain until its column is judged and then has the color of its verdict, with 23 right, 5 wrong, and 2 missing, that every cell holds the extracted value, that the counts stand under their columns and the made-up field beside record 4, that what shipped is told before the fields are judged, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
