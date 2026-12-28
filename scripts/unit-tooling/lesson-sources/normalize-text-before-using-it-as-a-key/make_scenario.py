"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/normalize-text-before-using-it-as-a-key')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('plain-ascii', 'correctness', L, 'test_the_lesson_files_and_what_they_print_are_plain_ascii',
  'The three lesson files and both expected outputs hold plain characters only: every other character is written as an escape, so that it can be seen in the file and printed on any console.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_names_that_all_differ',
  'The input is twelve names, no two the same text, of 9, 11, 9, 11, 11, 9, 10, 13, 12, 10, 8, and 9 characters; the second is the first with its accents apart.'),
 ('python-constructs', 'correctness', L, 'test_an_escape_is_one_character_and_ascii_shows_what_a_text_holds',
  'An escape is one character, a letter with its accent apart is two and is not equal to the joined one, ascii shows both, lower leaves a sharp s where casefold gives ss, split and join leave one space, setdefault gives the list under a key, and a function is handed over as a value.'),
 ('shipped-keeps-differences', 'failure', L, 'test_what_shipped_keeps_the_differences_that_cannot_be_seen',
  'key_shipped gives ten different keys for the twelve names: it brings together capitals and outer spaces, and keeps apart accents that are apart, a no-break space, a sharp s written as SS, two spaces between words, and one character for ffi.'),
 ('one-form', 'correctness', L, 'test_one_form_joins_accents_and_replaces_other_shapes',
  'one_form joins an accent to its letter, turns a no-break space into a space, the one character for ffi into three letters, and wide letters into plain ones; it leaves case and spaces alone, and a text that is in the form already.'),
 ('fold-case', 'correctness', L, 'test_fold_case_removes_every_difference_of_case',
  'fold_case gives weiss for a name with a sharp s and for the same name in capitals, leaves spaces alone, and applies the form once more: a letter with two accents and its capital have their accents in another order after folding, and one text after the form.'),
 ('squeeze', 'correctness', L, 'test_squeeze_leaves_one_space_between_words',
  'squeeze removes outer spaces and leaves one space between words, however many words there are, for tabs, line ends, and a no-break space as well, and not for a zero-width space.'),
 ('key', 'correctness', L, 'test_key_gives_one_key_for_every_spelling_of_a_name',
  'key gives five keys for the twelve names, one for each customer; a key is its own key; and a sign that stands for capitals is replaced first and folded after, which folding first would not do.'),
 ('longer-recipe', 'correctness', L, 'test_key_matches_exactly_where_the_longer_recipe_matches',
  'For all 1,600 pairs of forty texts, the twelve names and 28 texts that are hard for a key, two texts have one key exactly when a longer recipe that takes each text apart into its pieces says that they match: 94 pairs.'),
 ('group', 'correctness', L, 'test_group_keeps_the_ids_under_each_key_in_the_order_first_seen',
  'group gives the ids under each key in the order in which the keys are first seen: five groups with the key, ten with what shipped, twelve with the names themselves, nine after the first step and seven after the second.'),
 ('limits', 'failure', L, 'test_the_key_is_for_matching_and_has_its_limits',
  'The key brings a sharp s and ss together, which may be two names; it keeps apart a name and the name without its accent, a text with a byte order mark, and a Cyrillic letter that looks like a Latin one; and it loses shapes, so it is not for showing.'),
 ('plain-letters-only', 'failure', L, 'test_keeping_plain_letters_only_empties_names_in_other_scripts',
  'A key that keeps plain characters only brings a name and the name without accents together, and gives the empty key for a Greek name and two Chinese names, which the key of the lesson keeps apart.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'group does not change the records, and every call builds new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the byte order mark it did not remove, and writes nothing to stderr; as shipped, visible gives a text back as it came.'),
 ('starter-catches-ends-only', 'failure', L, 'test_starter_check_catches_a_version_that_cleans_only_the_ends',
  'A version that removes marks at the ends of a text only is caught by the second check, with a zero-width space between two words.'),
 ('starter-catches-once', 'failure', L, 'test_starter_check_catches_a_version_that_removes_each_mark_once',
  'A version that removes the first occurrence of each mark is caught by the third check, with two soft hyphens in one name.'),
 ('starter-catches-plain-only', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_plain_characters_only',
  'A version that keeps plain characters only passes the first three checks and is caught by the last, where the accents of a name are gone.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which builds a new text from the characters that are not in the list, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-visible', 'correctness', L, 'test_answer_removes_the_marks_first_and_nothing_else',
  'visible removes the three listed marks wherever and however often they stand, and nothing else; the key removes them first, so that a letter and its accent can join, which removing them last or after the first step would not allow; fifteen conversations are eight customers without the change and five with it.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the names, the three steps, and the group of the worked solution, and the starter gives a text back as it came.'),
 ('names-fixture', 'correctness', L, 'test_names_fixture_is_the_lesson_input',
  'names.json, which the animation runs on, holds exactly the twelve names that solution.py defines, with the three names and the list of the practice variation, and is written with escapes.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every name as ascii shows it, its group as shipped, its text and its group after each step, whether its customer is in one group there, and the practice variation.'),
 ('names-distinct', 'correctness', M, 'test_the_320_names_have_320_keys',
  'The 320 names of the measurement have 320 keys, and 320 by the longer recipe: no two of them are taken for one.'),
 ('respellings', 'correctness', M, 'test_every_other_spelling_of_a_name_has_the_key_of_the_name',
  'A name typed in one of seven other ways, or in two of them, has the key of the name in all 20,000 seeded tries; the key that shipped survives small letters, capitals without a sharp s, and the names that a way leaves unchanged.'),
 ('recipe-pairs', 'correctness', M, 'test_two_texts_have_one_key_exactly_when_the_longer_recipe_matches_them',
  'For 40,000 seeded pairs of names and hard texts typed in other ways, two texts have one key exactly when the longer recipe matches them: 19,929 pairs.'),
 ('idempotent', 'correctness', M, 'test_a_key_is_its_own_key',
  'For 20,000 seeded texts, the key of a key is the key.'),
 ('practice-marks', 'correctness', M, 'test_the_practice_answer_gives_a_name_with_marks_the_key_of_the_name',
  'For 5,000 seeded names with one to three marks put in at random places, the practice answer gives the key of the name every time, and the key of the worked example never.'),
 ('simulated-customers', 'evaluation', M, 'test_the_customers_are_300_with_1337_conversations',
  'The measurement is 300 seeded customers with 1,337 conversations, the name typed as it should be in 971 and another way in 366.'),
 ('simulated-count', 'evaluation', M, 'test_what_shipped_counts_541_customers_where_there_are_300',
  'What shipped counts 541 customers where there are 300, and 169 of them more than once; with the rule every customer is one key, that of the name.'),
 ('simulated-split', 'evaluation', M, 'test_a_customer_counted_twice_can_be_on_both_sides_of_a_split',
  'Split in two by a hash of the key, with one key in five for testing, 71 customers have conversations on both sides as shipped and none with the rule; 105 conversations are on another side than the name as it should be.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_names_of_the_lesson_in_numbers',
  'For the twelve names of the lesson: twelve texts, ten groups as shipped, five with the rule; as shipped the three spellings of one customer are on both sides of the split, and with the rule on one.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'normalize-text-before-using-it-as-a-key',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit splits its fine-tuning set by customer, so that no customer is on both sides of the split. The name of the customer is typed by agents in two tools, and some names come out of invoices. The key that shipped was the name without outer spaces and in lower case. Twelve conversations of five customers were counted as ten customers, and a customer who is counted twice can land on both sides.',
  'request': 'A worked Python example of one action: key(text), which makes a key for matching from a text in three steps, one_form (one Unicode form), fold_case (casefold, and the form once more), and squeeze (one space between words); with group, which keeps the ids of the records under each key; beside key_shipped, what shipped; with the exact output for twelve names and one practice variation, removing characters that cannot be seen.',
  'inputs': [
   'RECORDS, written inline in solution.py: twelve pairs of an id and the name of a customer as exported, written with escapes',
   'The practice variation adds MORE, three names that hold a byte order mark, a zero-width space, and a soft hyphen, and INVISIBLE, the list of those characters',
  ],
  'outputs': [
   'key_shipped, one_form, fold_case, squeeze, and key return a text; group returns a dictionary from each key to the list of the ids under it, in the order in which the keys are first seen',
   'python solution.py prints a row for each conversation with the name, the key as shipped, and the key, each as ascii shows it; the customers that each way counts (10 as shipped, 5 with the rule); the five keys with their conversations; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that fifteen conversations are 8 customers without the change and 5 with it, the five keys with their conversations, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The lesson files and their output hold plain characters only: every other character is written as an escape in the files and printed by ascii',
   'The key is for matching only and is not shown to anybody; the functions never modify their inputs; what shipped is kept in the file, so that the two keys can be compared on the same names',
   'Ordinary Python only: escapes in a text, ascii, import and a function of a module, casefold, split and join, a call inside a call, a function handed over as a value, setdefault with append, two names in a for, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each conversation, the two counts, the five keys, and OK',
   'Two texts have one key exactly when a longer recipe that takes texts apart into their pieces matches them, for all pairs of forty texts and for 40,000 seeded pairs; every one of 20,000 seeded respellings of a name has the key of the name',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 300 seeded customers with 1,337 conversations: it counts 541 customers, and 71 customers are on both sides of a split by key; with the rule there are 300 keys and no customer is on both sides',
  ],
 },
 'python': {'package': 'text_keys', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/names.json', 'description': 'The twelve names exactly as solution.py defines them, with the three names and the list of the practice variation, written with escapes; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('names.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every name as ascii shows it, its group as shipped, its text and its group after each of the three steps, whether its customer is in one group there, the counts, the keys, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/TextKeysViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve names appear in a list, each as ascii prints it, with every character outside the plain ones as its number. A first column of boxed numbers gives the group of each name under the key that shipped, written from the top down: ten groups, with only the last two names in a green box, because their customer is in one group, and the others red. Then the three steps of the lesson\'s key are taken from the names as exported. At each step a second column of text shows every name after the step, with the texts that the step changes standing out, and a new column of boxed numbers gives the groups: nine after the form, seven after the folding, and five after the squeeze, where every box is green. Under each column stands its number of groups. Lines at the bottom give the customers counted as shipped and with the rule, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/textKeysModel.js, a JavaScript port of key_shipped, one_form, fold_case, squeeze, key, group, the practice answer\'s visible, and Python\'s ascii, that runs on python/fixtures/names.json. JavaScript has no casefold, and the port stands in for it in a way that is right for these names, so tests/normalize-text-before-using-it-as-a-key-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions: every name as ascii shows it, every text after every step, and every group. The test also asserts that each of the 48 boxed numbers is drawn in its column and row with the number of its group, green where the group holds the whole customer and red where it does not, that what shipped is shown before the first step and each step shows its texts before its groups, that exactly the texts a step changes stand out, that every text in the picture is plain characters, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
