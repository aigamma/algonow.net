"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/coverage-beside-accuracy-when-a-model-abstains')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_questions_and_two_models',
  'The input is twelve right answers and the answers of two models: A answers all and is wrong on questions 6, 7, and 11; B leaves seven questions open, among them all three that A gets wrong; the two lines of marks on the page are those answers.'),
 ('counts-and-rates', 'correctness', L, 'test_the_counts_and_the_rates_of_both_models',
  'scored gives 12 answered, 9 correct, 3 wrong, and none open for A, and 5, 5, 0, and 7 for B, with the three rates of each; the counts equal counts taken by themselves and add up to the questions.'),
 ('shipped-is-one-rate', 'failure', L, 'test_the_number_that_shipped_is_the_accuracy_when_answering_and_nothing_else',
  'accuracy_shipped gives 75% for A and 100% for B, which is exactly the accuracy when answering: as shipped B is ahead, while of all the questions A answers more correctly.'),
 ('rates-together', 'correctness', L, 'test_the_three_rates_belong_together',
  'Correct of all equals the coverage times the accuracy when answering, never exceeds the accuracy when answering, and equals it for a model that answers everything.'),
 ('silent-model', 'failure', L, 'test_a_model_that_answers_nothing_has_no_accuracy_when_answering',
  'For a model that answers nothing scored gives a coverage of 0, None for the accuracy when answering, and 0 correct of all, where accuracy_shipped raises ZeroDivisionError.'),
 ('only-none', 'correctness', L, 'test_only_none_is_no_answer',
  'An empty text and a zero are answers and only None is silence, for scored and for what shipped; a sentence that says it does not know is a wrong answer.'),
 ('lengths-match', 'failure', L, 'test_answers_and_questions_have_to_match_in_number',
  'scored raises ValueError that names both numbers when answers and questions differ in number or there are none, where what shipped drops the extra ones without a word because zip stops at the shorter list.'),
 ('one-question', 'correctness', L, 'test_one_question_and_every_outcome',
  'For one question every outcome is scored: a correct answer, a wrong answer with an accuracy of 0, and an open question with no accuracy at all.'),
 ('named-values', 'correctness', L, 'test_the_result_has_seven_named_values_and_tuples_work_as_lists_do',
  'The result is a dictionary of seven named values in a fixed order, and tuples are scored as lists are.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_dictionary',
  'No function changes the answers or the right answers, and every call returns a new dictionary.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says the 9 correct and 3 wrong answers of A make 6 points and shows 9, and writes nothing to stderr.'),
 ('starter-catches-open-charged', 'failure', L, 'test_starter_check_catches_a_version_that_charges_for_open_questions',
  'A version that charges the penalty for open questions as well gives B minus 16 points, and is caught by the second check.'),
 ('starter-catches-fixed-penalty', 'failure', L, 'test_starter_check_catches_a_version_with_the_penalty_written_into_it',
  'A version with a penalty of 1 written into it gives A 6 points at every penalty, and is caught by the third check.'),
 ('starter-catches-average', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_average_for_an_answer',
  'A version that divides the points by the answered questions gives A half a point, and is caught by the first check.'),
 ('starter-catches-whole-penalty', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_the_penalty_to_a_whole_number',
  'A version that cuts the penalty to a whole number charges nothing for a penalty of 0.5, and is caught by the fourth check.'),
 ('starter-catches-floor', 'failure', L, 'test_starter_check_catches_a_version_that_never_goes_below_zero',
  'A version that never returns less than 1 gives A one point at a penalty of 3, and is caught by the third check.'),
 ('own-count-version-reaches-output', 'correctness', L, 'test_a_version_that_counts_for_itself_also_prints_the_expected_output',
  'A version written another way, which walks the answers itself and adds a point or takes the penalty, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-utility', 'correctness', L, 'test_answer_gives_a_point_for_a_correct_answer_and_takes_the_penalty_for_a_wrong_one',
  'The answer gives A 9, 6, 3, and 0 points for penalties of 0 to 3 and B 5 at every penalty, takes half a point for a penalty of 0.5, gives a silent model 0, puts the two models level at a penalty of four thirds, and the practice file scores as the worked example does.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s answers and scored unchanged.'),
 ('answers-fixture', 'correctness', L, 'test_answers_fixture_is_the_lesson_input',
  'answers.json, which the animation runs on, holds exactly the right answers and the answers of both models that solution.py defines, with null for a silence, and the penalties of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every question what each model did with it, the counts and the rates of both models beside the number that shipped, and the points of the practice variation for four penalties.'),
 ('random-counts', 'correctness', M, 'test_random_answers_are_counted_as_each_count_taken_by_itself',
  'For three thousand seeded random sets of answers the four counts equal counts taken by themselves, the rates are those counts over the questions, and the accuracy when answering is None in the 291 runs in which the model answered nothing.'),
 ('random-shipped', 'failure', M, 'test_what_shipped_is_the_accuracy_when_answering_or_no_number_at_all',
  'For three thousand seeded random sets what shipped equals the accuracy when answering, is above the share of all questions answered correctly in 1,931 runs, and fails with a division by zero in the 342 runs without an answer.'),
 ('random-utility', 'correctness', M, 'test_the_practice_answer_is_the_correct_answers_minus_the_penalty_for_each_wrong_one',
  'For three thousand seeded random sets of answers and penalties the practice answer is the correct answers minus the penalty for each wrong one, with counts taken by themselves.'),
 ('simulated-model', 'evaluation', M, 'test_the_simulated_model_answers_2000_questions_and_is_right_on_1431',
  'The simulated model answers 2,000 questions with a confidence that averages 0.712 and is right on 1,431 of them, 71.5%, when it answers everything.'),
 ('simulated-counts', 'evaluation', M, 'test_the_counts_at_every_threshold',
  'Told to be silent below a threshold of confidence, the model answers 2,000, 1,769, 1,519, 1,151, 686, 216, 53, and 4 questions for eight thresholds from 0 to 0.99, with the correct and wrong answers pinned for each.'),
 ('simulated-shipped-rises', 'evaluation', M, 'test_the_number_that_shipped_rises_with_every_threshold_up_to_100_percent_for_four_answers',
  'The number that shipped rises with every threshold, from 71.5% to 100.0%, and the setting that tops the table answers 4 questions of 2,000.'),
 ('simulated-of-all-falls', 'evaluation', M, 'test_of_all_the_questions_fewer_are_answered_correctly_with_every_threshold',
  'Over the same thresholds the share of all questions answered correctly falls from 71.5% to 0.2% and the coverage from 100.0% to 0.2%.'),
 ('simulated-penalty', 'evaluation', M, 'test_the_best_threshold_depends_on_what_a_wrong_answer_costs',
  'With a point for a correct answer and a penalty for a wrong one, the best threshold is 0 with no penalty, 0.5 with a penalty of 1, 0.7 with 3, and 0.9 with 9.'),
 ('simulated-silence', 'evaluation', M, 'test_above_every_confidence_what_shipped_has_no_number_and_the_rule_says_so',
  'With a threshold above every confidence the model answers nothing: scored reports a coverage of 0 and no accuracy when answering, and what shipped raises ZeroDivisionError.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_questions_of_the_lesson_in_numbers',
  'For the twelve questions of the lesson what shipped gives 75% and 100%, A has 9 correct and 3 wrong answers, B has 5 correct answers and 7 open questions, and B\'s coverage and correct of all are both 42%.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'coverage-beside-accuracy-when-a-model-abstains',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compares two models on the same support questions, and one of them may say that it does not know. The evaluation that shipped divided the correct answers by the questions that were answered. The model that answered five questions of twelve, all correctly, topped the table with 100%, ahead of a model that answered all twelve and got nine right.',
  'request': 'A worked Python example of one action: scored(answers, gold), which counts correct answers, wrong answers, and open questions, and returns with them the coverage, the accuracy when answering, and the correct answers of all questions; beside accuracy_shipped, what shipped; with the exact output for two models on twelve questions and one practice variation, utility.',
  'inputs': [
   'GOLD, written inline in solution.py: the right answers to twelve questions',
   'MODEL_A and MODEL_B: the answers of two models to those questions, with None for a question that a model left open',
   'The practice variation adds a penalty for a wrong answer',
  ],
  'outputs': [
   'scored returns a dictionary with the counts answered, correct, wrong, and abstained, and the rates coverage, when_answering, and of_all; when_answering is None for a model that answered nothing; it raises ValueError when answers and questions differ in number or there are none',
   'python solution.py prints for each model the four counts, the number that shipped, and the three rates: 75% as shipped for A with a coverage of 100%, and 100% as shipped for B with a coverage of 42% and 42% of all questions answered correctly; then that B is ahead as shipped, the correct answers of all for both, the wrong answers and the open questions of both, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the points of both models for penalties of 0 to 3, the penalty at which B passes A, 1.33, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'Only None is an open question; every question is exactly one of correct, wrong, and open; the three rates are made from the counts; a model that answers nothing has None for its accuracy when answering and is never divided by; answers and questions that differ in number are refused; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two scores can be compared on the same answers',
   'Ordinary Python only: None and is None, zip over two lists, if with elif and else, continue, a conditional expression, a dictionary as a result, raise ValueError with an f-string, a loop over a tuple of pairs, percentage formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of both models, the three closing lines, and OK',
   'For three thousand seeded random sets of answers the counts equal counts taken by themselves, and what shipped equals the accuracy when answering or fails with a division by zero',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version that counts for itself prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on one simulated model that answers 2,000 questions with a confidence: told to be silent below a threshold it scores higher as shipped with every threshold, up to 100% on 4 answers, while the share of all questions it answers correctly falls from 71.5% to 0.2%',
  ],
 },
 'python': {'package': 'abstain_scores', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/answers.json', 'description': 'The right answers and the answers of both models exactly as solution.py defines them, with null for an open question, and the penalties of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('answers.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every question what each model did with it, then the counts of both models, the number that shipped, and the three rates as whole percentages, and the points of the practice variation for four penalties, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AbstainScoresViz.jsx',
  'description': 'A short animation of the worked example, about thirty-four seconds in all. Each model has a row of twelve tiles, one for a question, numbered across the top: a filled teal tile for a correct answer, a red tile for a wrong one, and an empty outline for a question left open. First the row of model A fills, tile by tile, and its count appears: 9 right, 3 wrong. Then the row of model B fills: five filled tiles and seven outlines, 5 right, 7 open. Then the number that shipped is written under each row in amber: 9 correct of 12 answered, 75%, and 5 correct of 5 answered, 100%. Then the seven outlines of model B are ringed in red, with the note that they are not counted as shipped. Then the three rates are written under each row in green: a coverage of 100%, an accuracy when answering of 75%, and 75% correct of all for A, and 42%, 100%, and 42% for B. Lines at the bottom then say that of all 12 questions A answers 9 correctly and B answers 5, and that A gives 3 wrong answers while B leaves 7 questions open. The last step gives the points of the practice variation for penalties of 1 and 3. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/abstainScoresModel.js, a JavaScript port of accuracy_shipped, scored, and the practice answer\'s utility, with errors that carry the names of the Python errors, that runs on python/fixtures/answers.json. tests/coverage-beside-accuracy-when-a-model-abstains-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port counts as counts taken by themselves for five sets of answers and refuses what the Python functions refuse, that the answers come question by question and a number waits for the answers it is made of, that the tiles are the answers of the models, 14 filled, 3 red, and 7 outlined, each outline ringed as not counted, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
