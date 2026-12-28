"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-a-question-over-every-wording-of-it')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_two_models_marked_on_eight_questions_in_three_wordings',
  'Two models, each marked with a 1 or a 0 on eight questions in three wordings; A is right 6 times on each wording; B is right 7 times on the first wording and 4 times on each of the others; A answers questions 1, 2, 4 and 6 in every wording, and B question 4.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'The sum of ones and zeros counts the ones; all asks whether every mark is a 1 and any whether one is; zip with a star gives the columns of a table; enumerate with a start counts from 1; max with a key gives the name whose score is highest, the first of them; and a share is written in percent with one place, a 5 after that place going to the even digit.'),
 ('first-wording', 'correctness', L, 'test_first_wording_is_the_share_of_first_marks',
  'first_wording gives 0.75 for A and 0.875 for B; only the first mark of a question counts, so a question with another number of wordings is not noticed; and a table without a question raises ZeroDivisionError.'),
 ('every-wording', 'correctness', L, 'test_every_wording_gives_the_share_over_all_wordings_and_the_share_of_questions_that_hold',
  'every_wording gives 0.75 and 0.5 for A and 0.625 and 0.125 for B; with one wording to a question the two shares are the same; and a question that is right in three wordings of four is not held.'),
 ('every-wording-refuses', 'failure', L, 'test_every_wording_refuses_a_question_with_another_number_of_wordings',
  'A question with fewer or with more wordings than the first raises ValueError with its number, counted from 1; a table without a question raises IndexError.'),
 ('by-wording', 'correctness', L, 'test_by_wording_gives_the_share_of_each_column',
  'by_wording gives 0.75 three times for A, and 0.875, 0.5 and 0.5 for B; rows of different lengths raise ValueError; and a table without a question gives an empty list.'),
 ('ahead', 'correctness', L, 'test_ahead_names_the_first_model_with_the_highest_score',
  'ahead gives the name with the highest score; of two names with the same score the first is given; and a table without a score raises ValueError.'),
 ('shipped', 'failure', L, 'test_as_shipped_model_b_is_ahead_on_the_wording_of_the_team',
  'As shipped B is ahead, 7 of 8 against 6 of 8; but six of the seven questions that B answers in the wording of the team it does not answer in every wording.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_model_a_is_ahead_and_holds_four_questions_where_b_holds_one',
  'Over all the wordings A is ahead, 18 of 24 against 15 of 24, and A holds 4 of 8 questions in every wording where B holds 1.'),
 ('second-way', 'evaluation', L, 'test_the_two_shares_of_the_rule_are_held_against_a_second_way',
  'On 200 seeded tables the share over all wordings equals the mean of the shares by wording; the share of held questions equals the share of rows whose smallest mark is 1, and is never above the lowest share by wording; the first share by wording equals first_wording; and the questions that depend on the wording, those that are held and those that are never answered add up to all of them.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the marks of both models as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about the second and the fourth of four questions, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_names_no_question',
  'The practice files hold the marks of the worked example; as shipped depends names no question, whatever the marks.'),
 ('starter-catches-wrong-questions', 'failure', L, 'test_starter_check_catches_a_version_that_names_a_question_that_is_never_answered',
  'Seven wrong versions are reported by the first check, each with what it gives: among them one that names every question that is not held, one that names every question with a right answer, one that compares only the first and the last wording, one that counts from zero, and one that returns a count.'),
 ('starter-catches-lookup', 'failure', L, 'test_starter_check_catches_a_version_that_looks_a_question_up_by_its_marks',
  'A version that looks the number of a question up from its marks passes the first check, whose four questions have four different rows, and is reported by the second, where two questions have the same marks; so is a version that leaves out a row it has seen before.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Four versions written another way, among them one with a sum between zero and the number of wordings and one with a counter of its own, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: 3 of 8 questions of A depend on the wording, and 7 of 8 of B.'),
 ('answer-depends', 'evaluation', L, 'test_answer_names_the_questions_that_are_answered_in_some_wordings_and_not_in_others',
  'With the answer A has questions 3, 7 and 8, and B questions 1, 2, 3, 5, 6, 7 and 8; a question that is right every time or wrong every time is not named, and with one wording none can be; the numbers count from 1 and stand in their order.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same marks.'),
 ('seeded-test-set', 'correctness', M, 'test_the_test_set_has_400_questions_in_five_wordings_for_two_models',
  'The seeded test set has two models, each marked on 400 questions in 5 wordings: A has 1,536 of 2,000 answers right and B 1,255; only B gains from the wording of the team.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_test_set_is_the_same_every_time_and_another_seed_gives_another',
  'The test set is the same every time, and another seed gives another.'),
 ('seeded-by-wording', 'evaluation', M, 'test_model_b_is_better_on_the_wording_of_the_team_and_worse_on_those_of_users',
  'A answers between 304 and 310 of the 400 questions in each wording; B answers 352 in the wording of the team and between 221 and 230 in each wording of a user.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_model_b_is_ahead_by_42_questions',
  'On the first wording, the one the team wrote, B answers 352 of 400 questions and A 310: as shipped B is ahead by 42 questions, and on another seed by 31.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_model_a_is_ahead_and_holds_239_questions_where_b_holds_97',
  'Over all five wordings A has 1,536 of 2,000 answers right and B 1,255; A answers 239 of 400 questions in every wording and B 97; another seed gives 1,476 against 1,199, and 221 against 94.'),
 ('seeded-more-questions', 'failure', M, 'test_more_questions_in_the_wording_of_the_team_name_the_same_wrong_model',
  'Five times as many questions, each in the wording of the team alone, cost as many calls as five wordings of 400 questions, and put B ahead again: 1,709 of 2,000 against 1,498.'),
 ('seeded-one-each', 'evaluation', M, 'test_one_wording_of_a_user_for_each_question_names_the_right_model_for_a_fifth_of_the_calls',
  'With one wording of a user for each question, picked at random, A is ahead in all 400 draws, by 20.2 points on average and by 14.8 at the least; that takes 400 calls for a model and not 2,000, but it cannot tell which questions are answered in every wording.'),
 ('seeded-users-only', 'evaluation', M, 'test_the_wordings_of_users_alone_put_model_b_six_points_lower',
  'On the four wordings of users alone A has 76.6% and B 56.4%; the wording of the team is one of the five that the rule counts, and it lifts the share of B by 6.3 points and that of A by 0.2.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_on_the_test_set_281_questions_of_model_b_depend_on_the_wording',
  '123 questions of A and 281 of B are answered in some wordings and not in others; with the 239 and 97 that are answered every time and the 38 and 22 that never are, that is all 400; as shipped the practice file names none.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'As shipped B is ahead with 87.5% against 75.0%; with the rule A is ahead with 75.0% against 62.5%, and holds 50.0% of the questions where B holds 12.5%; 3 questions of A and 7 of B depend on the wording.'),
 ('marks-fixture', 'correctness', M, 'test_marks_fixture_is_the_lesson_input',
  'python/fixtures/marks.json is the two models with their marks, and those of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each model its marks, its share on the first wording, its share over all the wordings, the share of questions that it answers in every wording and its share for each wording, each also as it is printed, with the counts behind them; the model that is ahead each way; and the questions that depend on the wording by both versions of the practice variation.'),
 ('checks-fixture', 'correctness', M, 'test_checks_fixture_is_what_the_lesson_files_give_for_other_inputs',
  'python/fixtures/checks.json holds what the lesson files give for 14 tables of marks, 7 tables of scores and 20 shares made by hand; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-a-question-over-every-wording-of-it',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit grades its assistant on test questions before a release. Every question had been written once, by the team. Model B answered more of them than model A, and shipped. Then users asked the same things in their own words, and B failed where the test said it knew the answer: it had been tuned on examples in the phrasing of the team. A score on one wording of each question measures the wording too. No error was raised.',
  'request': 'A worked Python example of one action: ask each test question in several wordings that have the same right answer, score a model over all of them, and count a question as held only when every wording of it is answered. With the score on the first wording that shipped beside it on the same marks of two models, the exact output, and one practice variation that names the questions that depend on the wording.',
  'inputs': [
   'RESULTS, written inline in solution.py: for each of two models its marks on eight questions in three wordings each, a 1 for a right answer and a 0 for a wrong one',
   'The first wording of every question is the one the team wrote, and the others come from users',
   'No files, no network and no clock: the marks are in the file',
  ],
  'outputs': [
   'first_wording returns the share of questions whose first wording is answered, as shipped; every_wording returns the share of right answers over all the wordings and the share of questions that are answered in every wording; by_wording returns the share of right answers for each wording; ahead returns the name with the highest score',
   'python solution.py prints for each model its share on the first wording, its share over all wordings, the share of questions that it answers in every wording, and its share for each wording; then the model that is ahead as shipped and with the rule, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each model how many of its questions depend on the wording and which, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A question with another number of wordings than the first stops every_wording with ValueError and its number; rows of different lengths stop by_wording with ValueError; the marks that are handed in are not changed by the functions',
   'What shipped is in the file as first_wording, and is run on the same marks',
   'Ordinary Python only: a dictionary taken apart with items, an index of zero, sum and all over a row, enumerate with a start, raise with a message, two values returned and put into two dictionaries, zip with a star and strict, max with a key, a text built piece by piece, widths and percent in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped B is ahead with 87.5% on the first wording, and with the rule A is ahead with 75.0% over all wordings and holds 50.0% of the questions in every wording',
   'On 200 seeded tables the share over all wordings equals the mean of the shares by wording, and the share of held questions is never above the lowest of them',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for nine wrong versions; four versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded test set of 400 questions in five wordings B is ahead by 42 questions on the wording of the team, and A by 281 of 2,000 answers over all wordings, holding 239 questions where B holds 97; the rivals are measured too: five times as many questions in the wording of the team, one wording of a user for each question, and the wordings of users alone',
  ],
 },
 'python': {'package': 'wordings', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/marks.json', 'description': 'The two models with their marks on eight questions in three wordings exactly as the file defines them, and those of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('marks.json')},
  {'path': 'python/fixtures/checks.json', 'description': 'What the lesson files give for inputs made by hand: for 14 tables of marks the share on the first wording, the two shares of the rule, the share for each wording and the questions that depend on the wording by both versions of the practice variation; the name that is ahead for 7 tables of scores; and 20 shares as they are written in percent; the test of the animation holds its port of the functions against this file.', 'sha256': sha('checks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the two models its marks, its share on the first wording, its share over all the wordings, the share of questions that it answers in every wording and its share for each wording, with the counts behind them; the model that is ahead each way; then the questions that depend on the wording by both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/WordingsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each model has a table with a line for each question. First the mark of each question in its first wording, the one the team wrote: a 1 for a right answer and a 0 for a wrong one. A line under the tables counts them, and the result as shipped comes in red. Then the marks in two more wordings, column by column. A question that is answered in every wording is told as held, in green with a green box, and a red box stands before a first mark that is right while another wording of its question is wrong. Then the counts of the rule in green. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/wordingsModel.js, a JavaScript port of first_wording, every_wording, by_wording and ahead, and of the depends of both practice files, that really scores python/fixtures/marks.json. tests/score-a-question-over-every-wording-of-it-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/checks.json for other inputs, and checks what is drawn at every sampled moment.',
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
