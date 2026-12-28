import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/newest-version-of-each-document')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_versions_of_five_documents',
  'The input is ten entries with a document, a version, and a text: three versions of refunds, two each of shipping, privacy, and warranty, and one of gift-cards, with no version of a document twice.'),
 ('parts-of-a-version', 'correctness', L, 'test_parts_turns_a_version_into_a_tuple_of_whole_numbers',
  'parts gives (1, 10) for 1.10, (10,) for 10, and (1, 2, 1) for 1.2.1; zeros in front change nothing; digits of another script are read as digits; and the result is a tuple of ints.'),
 ('bad-version-refused', 'failure', L, 'test_a_version_that_is_not_whole_numbers_with_dots_is_refused',
  'Fourteen texts that are not whole numbers with dots between them, among them v2, 1.x, an empty text, a space in front, a superscript digit, and a plus sign, raise ValueError with a message that quotes the version.'),
 ('text-against-tuples', 'correctness', L, 'test_text_is_compared_character_by_character_and_tuples_part_by_part',
  'As text 1.9 is above 1.10, 9 above 10, and 2.0 above 10.0, and as tuples each is below; one more part is later; sorting six versions as text and by their parts gives two different orders, and the order by parts equals the order by zero-padded text.'),
 ('decimal-number-mistake', 'correctness', L, 'test_a_version_read_as_a_decimal_number_is_the_same_mistake',
  'Read as a decimal number 1.10 is 1.1 and below 1.9; and int alone accepts a number with a space in front, which isdecimal does not.'),
 ('newest-kept', 'correctness', L, 'test_newest_keeps_the_highest_version_of_each_document',
  'newest keeps refunds 1.10, shipping 2.1, privacy 10, warranty 1.2.1, and gift-cards 1.0, in the order in which the documents first appear, as the entries themselves, and equals the choice made by zero-padded text.'),
 ('shipped-old-versions', 'failure', L, 'test_what_shipped_keeps_an_old_version_of_two_documents',
  'newest_as_text keeps refunds 1.9 and privacy 9, old versions of two of the five documents, and the old refund text of 30 days.'),
 ('order-of-store', 'correctness', L, 'test_the_order_of_the_store_does_not_matter',
  'Reversed, sorted in two ways, and shuffled fifty times, the store gives the same newest versions, and what shipped gives the same wrong ones.'),
 ('first-of-equals', 'correctness', L, 'test_of_two_entries_with_the_same_version_the_first_is_kept',
  'Of two entries with the same version the first one stays, also when the second writes the same version with zeros in front.'),
 ('bad-version-stops-job', 'failure', L, 'test_a_bad_version_stops_newest_even_when_it_is_the_only_one_of_its_document',
  'A bad version raises ValueError out of newest when it is the only version of its document, when it follows good ones, and when it belongs to a second document; what shipped accepts it.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the entries of the store or the dates.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that says refunds 1.10 starts on 2027-01-01 and shows that it got 1.10, and writes nothing to stderr.'),
 ('starter-catches-today', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_what_starts_today',
  'A version that counts only dates before today leaves out shipping 2.1, which starts today, and is caught by the second check.'),
 ('starter-catches-fallback', 'failure', L, 'test_starter_check_catches_a_version_that_falls_back_to_a_version_not_yet_in_force',
  'A version that puts a document with no version in force back from its newest keeps gift-cards, and is caught by the third check.'),
 ('starter-catches-text', 'failure', L, 'test_starter_check_catches_a_version_that_compares_the_versions_in_force_as_text',
  'A version that compares the versions in force as text keeps privacy 9, and is caught by the fourth check.'),
 ('one-loop-version-reaches-output', 'correctness', L, 'test_a_version_that_skips_in_one_loop_also_prints_the_expected_output',
  'A version written another way, which skips the entries not in force inside one loop, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-in-force', 'correctness', L, 'test_answer_counts_only_the_versions_that_are_in_force',
  'On 2026-12-25 the answer gives refunds 1.9, shipping 2.1, privacy 10, and warranty 1.2 and leaves gift-cards out; a version is in force on the day it starts; before the first date nothing is, and far ahead every newest version is; an entry without a date raises KeyError.'),
 ('dates-as-text', 'correctness', L, 'test_dates_written_with_two_digits_compare_as_text_as_they_do_as_dates',
  'Every pair of the dates of the lesson compares as text as it does as a calendar date, and a month written with one digit does not.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s documents, parts, and newest unchanged.'),
 ('documents-fixture', 'correctness', L, 'test_documents_fixture_is_the_lesson_input',
  'documents.json, which the animation runs on, holds exactly the entries that solution.py defines and the dates and the day of the practice files.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every entry with its version as numbers, for every document the version that shipped, the newest, and the one in force, the documents with an old version, the comparison of 1.9 and 1.10 step by step as text and as numbers, and the two answers about refunds.'),
 ('random-version-order', 'correctness', M, 'test_the_order_of_the_tuples_is_the_order_found_by_hand_and_by_padding',
  'For three thousand seeded random pairs of versions the order of the tuples equals an order found part by part with a loop, and the order of the zero-padded texts.'),
 ('random-histories', 'correctness', M, 'test_the_newest_of_a_history_is_its_last_version_in_whatever_order_it_is_stored',
  'For five hundred seeded version histories, each stored in three shuffled orders, newest finds the last version and equals the choice by zero-padded text.'),
 ('random-stores', 'correctness', M, 'test_many_documents_in_one_store_are_kept_apart',
  'In a hundred seeded stores of up to twelve documents mixed together, every document gets the last version of its own history, in the order in which the documents first appear.'),
 ('random-in-force', 'correctness', M, 'test_the_practice_answer_is_the_newest_of_what_is_in_force_by_the_calendar',
  'For three hundred seeded histories with random dates and a random day, the practice answer is the last version whose calendar date is not after the day, and the document is left out when there is none.'),
 ('two-of-five', 'evaluation', M, 'test_as_shipped_two_of_the_five_documents_are_in_the_index_with_an_old_version',
  'As shipped refunds and privacy are in the index with an old version: 30 days where the newest says 14, and 12 months where it says 6.'),
 ('simulated-store', 'evaluation', M, 'test_the_simulated_store_has_a_thousand_documents_and_6924_versions',
  'The simulated store has a thousand documents with 6,924 versions, two to twelve each, and newest finds the last version of every history.'),
 ('simulated-167', 'evaluation', M, 'test_text_comparison_keeps_an_old_version_of_167_documents',
  'In the simulated store, comparison as text keeps an old version of 167 of the thousand documents.'),
 ('simulated-steady-width', 'evaluation', M, 'test_text_comparison_is_right_as_long_as_no_part_gains_a_digit',
  'For the 775 documents of the simulated store in which every part keeps its number of digits, comparison as text is right every time.'),
 ('simulated-fixed-width', 'evaluation', M, 'test_versions_written_with_two_digits_would_have_compared_rightly_as_text',
  'With every part written with two digits, comparison as text is right for all thousand documents, and breaks again where a part needs a third digit.'),
 ('simulated-sort', 'evaluation', M, 'test_sorting_the_whole_store_gives_the_same_newest_versions_as_one_pass',
  'Sorting the entries of a document by their parts and taking the last gives the version that the one pass of newest keeps, for two hundred documents of the simulated store.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'newest-version-of-each-document',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help assistant answers from an index of policy documents, and a job keeps the highest version of each document for the index. The job compared the versions as text, and as text 1.9 comes after 1.10. So when the refund policy reached version 1.10 with a shorter refund window, the index kept version 1.9, and the assistant went on telling customers the old window.',
  'request': 'A worked Python example of one action: newest(docs), which keeps for each document the entry with the highest version, with the versions turned into tuples of whole numbers by parts(version) and compared part by part; beside newest_as_text, what shipped; with the exact output for ten versions of five documents, and one practice variation, newest_in_force.',
  'inputs': [
   'DOCS, written inline in solution.py: ten dictionaries with a document name, a version such as 1.10, and a text, in the order they were written to the store',
   'The practice variation adds FROM, a dictionary from a pair of document and version to the date from which that version is in force, and TODAY',
  ],
  'outputs': [
   'parts returns a tuple of ints; newest and newest_as_text return a dictionary from a document name to the entry that is kept',
   'python solution.py prints for each document the version as shipped and the newest, marks refunds and privacy as in the index with an old version, 2 of 5, prints that as text 1.9 is above 1.10 and as numbers it is not, the two refund texts, 30 days and 14 days, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each document the newest version and the one in force on 2026-12-25, with none for gift-cards, the refund text in force, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A version is compared as whole numbers, part by part, and a version that runs out of parts first is the earlier; the result does not depend on the order of the store; of two entries with the same version the first is kept; a version that is not whole numbers with dots between them raises ValueError, also when it is the only one of its document; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two choices can be compared on the same store',
   'Ordinary Python only: str.split, isdecimal and int, a tuple made from a list, the comparison of tuples and of texts, a dictionary that keeps the best entry for each key, or and the order in which it looks at its sides, f-string formats with !r, raise ValueError, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the five rows, the count, the two comparisons, the two refund texts, and OK',
   'For three thousand seeded random pairs of versions the order of the tuples equals an order found by hand and one found by zero-padding, and newest finds the last version of five hundred seeded histories in every order',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for a version that leaves out what starts today, one that falls back to a version not yet in force, and one that compares as text; a version that skips in one loop prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured: 2 of 5 documents are in the index with an old version, and in a simulated store of a thousand documents comparison as text keeps an old version of 167, and of none of the 775 in which no part has gained a digit',
  ],
 },
 'python': {'package': 'newest_version', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/documents.json', 'description': 'The ten entries exactly as solution.py defines them, with the date from which each version is in force and the day of the practice files; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('documents.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every entry with its version as numbers, for every document the version that shipped, the newest, and the one in force, the documents with an old version, the comparison of 1.9 and 1.10 step by step, and the two answers about refunds, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/NewestVersionViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The store appears first: five documents, each with the versions that are stored for it. Then the versions 1.9 and 1.10 are compared twice at the top. On the left as text, one character under the other: 1 and 1 are the same, the dots are the same, and 9 comes later than 1, so 1.9 is taken for the later version; the 0 of 1.10 is drawn pale, because it is never looked at. On the right as numbers, one part under the other: 1 and 1 are the same, and 9 is earlier than 10, so 1.10 is the later version. An amber column then gives the version that shipped to the index for each document, red where it is an old one, refunds 1.9 and privacy 9, and a green column gives the newest, 1.10, 2.1, 10, 1.2.1, and 1.0. Two lines quote what the assistant would say about refunds from each, 30 days and 14 days. The last step adds a column for the practice variation, the version in force on 2026-12-25, with refunds 1.9 and warranty 1.2 filled in because they are not the newest, and none yet for gift-cards. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/newestVersionModel.js, a JavaScript port of parts, newest, newest_as_text, and the practice answer\'s newest_in_force, with the comparison of tuples written out part by part, that runs on python/fixtures/documents.json. tests/newest-version-of-each-document-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port orders eleven versions as zero-padded text does, that every choice drawn is one of the versions in the store and nothing in the store is later than the newest, that what shipped is the last version in the order of text, that a comparison goes pair by pair and exactly one pair decides, that the finished picture writes both conclusions, and that the captions carry the measured results in the versions and sentences solution.py prints. drawScene is exercised against a bare context at sampled moments.',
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
