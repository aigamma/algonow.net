"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-seen-and-unseen-test-questions-apart')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_training_questions_and_twelve_test_questions',
  'The input is eight training questions and twelve test questions, nine of them answered right; three test questions are in the training data word for word, one in small letters without its question mark, and one with two spaces.'),
 ('python-constructs', 'correctness', L, 'test_casefold_makes_letters_small_and_split_with_join_leaves_single_spaces',
  'casefold makes letters small; isalnum is true for a letter or a digit and isspace for a space or a tab; split and join leave single spaces; a set holds a value once; an empty list counts as false; and a percent format prints 4 of 7 as 57%.'),
 ('key', 'correctness', L, 'test_key_leaves_small_letters_digits_and_single_spaces',
  'key gives small letters, digits, and single spaces, equal to a key made with patterns for every question of the lesson and for six other texts; other capitals, no question mark, and two spaces give the same key, and the key of a key is that key.'),
 ('keys-of', 'correctness', L, 'test_keys_of_gives_the_keys_as_a_set',
  'keys_of gives the keys of some questions as a set, each key once.'),
 ('shipped-one-score', 'failure', L, 'test_what_shipped_is_one_score_for_all_twelve',
  'What shipped is one score for all twelve test questions: 9 of 12 right, 75%.'),
 ('split', 'correctness', L, 'test_split_puts_a_question_with_a_key_of_the_training_data_on_the_seen_side',
  'split puts the test questions 1, 2, 4, 6, and 8 on the seen side and the other seven on the unseen side, equal to a split made another way; every item is on one side, and with no training data nothing is seen.'),
 ('scores-apart', 'correctness', L, 'test_the_two_scores_apart_are_100_and_57_percent',
  'The seen side has 5 of 5 right and the unseen side 4 of 7, 57%, and the two sides add up to the one score.'),
 ('texts-as-they-are', 'failure', L, 'test_a_comparison_of_the_texts_as_they_are_misses_two_of_the_five',
  'A comparison of the texts as they are finds three of the five questions, and the right answers to the other two lift the score of the rest from 57 to 67 percent.'),
 ('count-and-told', 'correctness', L, 'test_count_right_counts_the_right_answers_and_told_gives_no_share_of_nothing',
  'count_right counts the right answers, and told gives a score in words, with no share for no questions at all.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A question with one word changed, and one with a space where the hyphen was, are not found. Four of seven leaves anything from 25 to 84 percent. A question from the training data that is answered wrong is on the seen side all the same.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'split builds two new lists and changes neither the training questions nor the test items, and a question keeps its capitals and its spaces.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what overlap gave, and writes nothing to stderr; as shipped only a question with a key of the training data is seen.'),
 ('starter-catches-repeats', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_repeated_word_twice',
  'A version with lists in place of sets counts a repeated word twice and gives a share above 1, and the first check catches it.'),
 ('starter-catches-one-side', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_the_words_of_the_question_alone',
  'A version that divides by the words of one question alone gives 1 for a question that lies inside a longer one, and the second check catches it.'),
 ('starter-catches-larger-set', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_the_larger_set',
  'A version that divides by the larger of the two sets gives two thirds where the share is a half, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with two lists that take each word once, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-overlap', 'correctness', L, 'test_answer_gives_the_share_of_the_words_that_two_questions_have_in_common',
  'The answer gives the share of the words that two questions have in common, the same both ways round, whatever the capitals, the order, and the repeats. Two more test questions count as seen, and the unseen side has 2 of 5 right; the test questions of the worked example are split as before; and two different questions with five of seven words in common count as one at this limit.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the training questions, the key, and the two functions for the score of the worked example, and the starter gives 1 for one key and 0 otherwise.'),
 ('questions-fixture', 'correctness', L, 'test_questions_fixture_is_the_lesson_input',
  'questions.json, which the animation runs on, holds exactly the training questions and the test items that solution.py defines, and the test items and the limit of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each test question with its answer, whether it is in the training data word for word, and whether its key is; the one score that shipped and the two scores apart; and the practice variation.'),
 ('simulated-sets', 'evaluation', M, 'test_the_sets_are_1200_training_questions_and_600_test_questions',
  'The measurement is a seeded training set of 1,200 questions and a test set of 600, of which 428 are new, 80 are copies word for word, 62 are copies with other capitals and spacing, and 30 are copies with one word changed.'),
 ('simulated-oracle', 'correctness', M, 'test_the_key_and_the_split_are_the_ones_made_another_way',
  'For the seeded questions the key and the split equal the ones made another way.'),
 ('simulated-one-score', 'evaluation', M, 'test_the_one_score_rises_with_the_share_of_copies_and_the_new_questions_stay_where_they_are',
  'With no copy, one in ten, three in ten, and five in ten in the test set, the one score is 72, 73, 75, and 82 percent, while the new questions alone stay between 66 and 72 percent.'),
 ('simulated-copies', 'evaluation', M, 'test_a_copy_is_answered_right_97_times_in_100_and_a_new_question_66',
  'At three copies in ten, the copies have 166 of 172 right and the new questions 284 of 428, 66%, where the one score is 450 of 600, 75%.'),
 ('simulated-texts', 'evaluation', M, 'test_the_texts_as_they_are_leave_92_copies_on_the_unseen_side',
  'A comparison of the texts as they are leaves 92 copies on the unseen side and gives 373 of 520, 72%.'),
 ('simulated-key', 'evaluation', M, 'test_the_key_leaves_the_30_copies_with_one_word_changed',
  'The key finds 142 of the 172 copies, leaves the 30 with one word changed, and gives 313 of 458, 68%, where the new questions alone have 66%.'),
 ('simulated-overlap', 'evaluation', M, 'test_an_overlap_of_words_finds_every_copy_and_takes_half_of_the_new_questions_too',
  'At a limit of 0.7 an overlap of words finds every copy and also counts 221 of the 428 new questions as seen; at 0.8 it counts 32 as seen and misses 7 copies.'),
 ('simulated-interval', 'evaluation', M, 'test_few_questions_leave_a_wide_interval',
  'Four of seven leaves 25 to 84 percent at 95 percent, and 313 of 458 leaves 64 to 72; for the lesson, 9 of 12, 5 of 5, and 4 of 7.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-seen-and-unseen-test-questions-apart',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tuned a support model and scored it on twelve test questions: nine right, 75%. Then somebody noticed that five of the twelve questions are also in the training data, two of them with other capitals or spacing. A model that has seen a question together with its answer can repeat that answer without any skill, so the one score says little about a question that is new.',
  'request': 'A worked Python example of one action: split(test, training), which gives the test items whose question is in the training data and the ones whose question is not, with key, which turns a question into small letters with single spaces, and told, which gives a score with its number of questions; beside the one score that shipped; with the exact output for eight training questions and twelve test questions and one practice variation, in which a question that is worded a little differently counts as seen too.',
  'inputs': [
   'TRAINING and TEST, written inline in solution.py: eight training questions, and twelve pairs of a test question and whether the model answered it right',
   'The practice variation has the same training questions, twelve test items of its own, and LIMIT, the share of words in common from which a question counts as seen',
  ],
  'outputs': [
   'key returns a text; keys_of returns a set of keys; split returns two lists of test items; count_right returns a count; told returns a score in words',
   'python solution.py prints each test question with whether it is in the training data and how it was answered, then the one score that shipped, the score on the seen side, the score on the unseen side, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each test question with its highest overlap and its answer, the two scores, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the answers are given as right or wrong',
   'Capitals, punctuation, and spacing do not make another question; the comparison is exact on the key, so that a different question is never counted as seen; every test item is on one side; a score carries its number of questions, and no share is given for no questions; the functions never modify their inputs',
   'What shipped is kept in the output, so that the one score can be compared with the two',
   'Ordinary Python only: a list of pairs with True and False, casefold, isalnum and isspace on single signs, join and split for single spaces, a set for looking up, two lists from one loop returned together, True and False as a condition, an empty list as a condition, a percent format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: each test question with its side and its answer, the three scores, and OK',
   'Every key equals one made with patterns, and the split equals one made with a dictionary and two filters, for the lesson and for the seeded sets',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded sets: with three copies in ten the one score is 75%, where the new questions alone have 66% and the unseen side by the key 68%',
  ],
 },
 'python': {'package': 'seen_unseen', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/questions.json', 'description': 'The training questions and the test items exactly as solution.py defines them, and the test items and the limit of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('questions.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each test question with its answer and whether it is in the training data, the one score that shipped, the two scores apart, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SeenUnseenViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve test questions come in one by one as rows, each with its number and the answer of the model, right in green or wrong in red. Beside the list a bar grows for the one score that shipped, 9 of 12 right. Then the three questions that are in the training data word for word are marked, and a step later the two that have the same key. A second bar grows for the score on those five, 5 of 5, and a third for the score on the other seven, 4 of 7. Lines at the bottom give the one score, the two scores apart, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/seenUnseenModel.js, a JavaScript port of key, keys_of, split, and count_right, and of the overlap of the practice answer, that runs on python/fixtures/questions.json. tests/score-seen-and-unseen-test-questions-apart-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every key, every split, and every overlap equals one made another way, for the lesson and for seeded questions in which some are found by their key alone. The test also asserts that every row holds its question and the answer of the model in the color of that answer, that exactly the five questions of the seen side are marked, the three word for word a step before the two by their key, that each bar is as long as its share of right answers on a track of the full width with the score under it, that the two scores apart come only after every mark is there, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
