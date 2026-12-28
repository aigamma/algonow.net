"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/evaluate-with-dropout-switched-off')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_model_and_ten_examples',
  'The input is a model as a dictionary, with six weights, a rate of one half, and training mode, and ten examples with six inputs each and the labels 0 and 1 in turn.'),
 ('python-constructs', 'correctness', L, 'test_a_function_can_change_a_dictionary_it_is_handed_and_one_seed_gives_one_run_of_numbers',
  'The same seed gives the same random numbers and a generator moves on with every number; a function changes the dictionary of its caller; a conditional expression gives 0 for a score of zero; zip stops at the shorter list; and the formats of the output are checked.'),
 ('dropout', 'correctness', L, 'test_dropout_switches_values_off_and_divides_the_ones_that_stay',
  'dropout puts a zero in the place of a value that is switched off and divides a value that stays by one minus the rate, for rates of 0, one half, and three quarters; it draws one random number for each value and no more.'),
 ('forward-training', 'correctness', L, 'test_in_training_mode_the_score_is_the_score_of_the_inputs_that_stay',
  'In training mode the score of every example, for four seeds, equals the score found another way, in which the inputs that stay are named beforehand; five passes over one example give five scores.'),
 ('forward-evaluation', 'correctness', L, 'test_in_evaluation_mode_the_score_is_plain_and_no_random_number_is_drawn',
  'In evaluation mode the score is the plain weighted sum for all ten examples, the same on every pass, and a generator that is handed in is left where it was.'),
 ('count-right', 'correctness', L, 'test_count_right_takes_a_score_above_zero_as_the_answer_one',
  'count_right gives 9 of the 10 examples in evaluation mode, with the last example as the one that is wrong, and takes a score of exactly zero as the answer 0.'),
 ('shipped-three-results', 'failure', L, 'test_what_shipped_gives_one_checkpoint_three_results',
  'What shipped gives 7, 8, and 6 right for the seeds 1, 2, and 3, each equal to a count from scores found another way, leaves the mode alone, and gives 9 for a model that is already in evaluation mode.'),
 ('validate', 'correctness', L, 'test_validate_switches_to_evaluation_mode_and_gives_one_result',
  'validate switches the model to evaluation mode, gives 9 of 10 on every call, and changes nothing but the mode.'),
 ('mean-of-scores', 'correctness', L, 'test_on_average_dropout_leaves_the_score_where_it_is',
  'Over 20,000 passes in training mode the mean score of the sixth example is 1.66 against a plain score of 1.67, and without the division it is 0.83.'),
 ('limits', 'failure', L, 'test_the_rate_and_the_mode_have_their_limits',
  'A rate of zero is evaluation mode in all but name; at a rate of nine tenths 23 of 40 passes switch everything off and what stays is ten times as large; and over 40 runs in training mode the count runs from 5 to 10, so a run can beat the true result by luck.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the weights, the rate, or the examples, and dropout builds a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the mode it left the model in, and writes nothing to stderr; as shipped it is the validate of the worked example.'),
 ('starter-catches-no-return', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_hand_back_the_result',
  'A version that wraps the call in try and forgets return hands back None, and the first check catches it.'),
 ('starter-catches-always-training', 'failure', L, 'test_starter_check_catches_a_version_that_always_switches_to_training_mode',
  'A version that sets the mode to training afterwards is wrong for a model that was in evaluation mode before, and the third check catches it.'),
 ('starter-catches-no-finally', 'failure', L, 'test_starter_check_catches_a_version_that_an_error_leaves_in_evaluation_mode',
  'A version that puts the mode back on a plain line after the call leaves the model in evaluation mode when an example raises an error, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with except and raise in place of finally, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-mode-put-back', 'correctness', L, 'test_answer_puts_the_mode_back_whatever_happens',
  'The answer gives 9 of 10 and leaves a model in the mode it was in, for both modes and after an error, which goes on to the caller; the model is in evaluation mode while the examples are scored; and all six steps of a loop run in training mode, where as shipped the three steps after the validation do not.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the model, the examples, and the functions of the worked example, and as shipped the starter validates as the worked example does.'),
 ('model-fixture', 'correctness', L, 'test_model_fixture_is_the_lesson_input',
  'model.json, which the animation runs on, holds exactly the model and the examples that solution.py defines, and for each of the three runs the inputs that stay, as the generator of that seed names them.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the plain score and the answer of every example in evaluation mode, and for the three runs in training mode the inputs that stay, the scores, the answers, and the counts 7, 8, and 6, with every score equal to the one found another way; and the practice variation as the steps of a loop that run in training mode.'),
 ('simulated-checkpoint', 'evaluation', M, 'test_the_checkpoint_is_32_weights_and_2000_examples',
  'The measurement is a seeded checkpoint with 32 weights, 2,000 validation examples of which 1,021 have the label 1, and a second checkpoint a small step away.'),
 ('simulated-oracle', 'correctness', M, 'test_every_score_in_training_mode_is_the_score_of_the_inputs_that_stay',
  'For 300 examples of the measurement and rates of one tenth and one half, every score in training mode equals the score found another way.'),
 ('simulated-evaluation-mode', 'evaluation', M, 'test_in_evaluation_mode_the_checkpoint_gets_1760_of_2000_every_time',
  'In evaluation mode the checkpoint gets 1,760 of 2,000 right on every call, whatever its rate, and the second checkpoint 1,754.'),
 ('simulated-training-mode', 'evaluation', M, 'test_with_dropout_on_the_same_checkpoint_gets_1655_to_1722',
  'Over 200 validations in training mode at a rate of one tenth the checkpoint gets 1,686.4 right on average, 1,655 in the lowest run and 1,722 in the highest, and not one run reaches the 1,760 of evaluation mode.'),
 ('simulated-two-checkpoints', 'evaluation', M, 'test_the_worse_of_two_checkpoints_wins_74_of_200_comparisons',
  'A checkpoint that is 6 right answers worse in evaluation mode scores higher in 74 of 200 pairs of validations in training mode, and level in 7.'),
 ('simulated-rate-one-half', 'evaluation', M, 'test_at_a_rate_of_one_half_the_result_falls_to_72_percent',
  'At a rate of one half, 60 validations in training mode give 1,445.2 right on average, between 1,395 and 1,489.'),
 ('simulated-mean', 'evaluation', M, 'test_on_average_the_score_of_an_example_is_what_it_is_without_dropout',
  'Over 100,000 passes the mean score of the sixth example is 1.678 against a plain score of 1.67, and 0.839 without the division.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_ten_examples_of_the_lesson_in_numbers',
  'Over 1,000 validations of the ten examples in training mode the mean is 6.95 right, the lowest run 3 and the highest 10; 101 runs give the true 9 and 19 give 10.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'evaluate-with-dropout-switched-off',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit validates every checkpoint of a fine-tune and keeps the best one. The validation script scored one checkpoint three times and got 7, 8, and 6 of 10 examples right, and after export the same checkpoint got 9. The script never switched the model to evaluation mode, so dropout was still on: in every pass it switched off half of the inputs of the last layer, at random.',
  'request': 'A worked Python example of one action: validate(model, examples), which switches the model to evaluation mode and counts the right answers; with dropout, which switches each value off with a chance of the rate and divides the ones that stay, forward, which applies it only in training mode, and count_right; beside validate_shipped, which scores the model in the mode it is in; with the exact output for five validations of one checkpoint and one practice variation, which puts the mode back afterwards.',
  'inputs': [
   'MODEL, written inline in solution.py: a dictionary with the six weights of the last layer, the dropout rate, and the mode as a flag; and EXAMPLES, ten pairs of the six inputs of that layer and a label',
   'The practice variation uses the same model and examples',
  ],
  'outputs': [
   'dropout returns a new list; forward returns a score; count_right, validate_shipped, and validate return the number of right answers',
   'python solution.py prints the score of the sixth example in training mode five times and the mean of 10,000 such scores, the right answers of three validations in training mode and two in evaluation mode, the score of that example in evaluation mode, the mode of the model after validation, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the mode of the model at each of six steps of a loop with a validation after the third, the number of steps with dropout on, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is trained: the weights and the inputs of the last layer are given',
   'The mode lives in the model; in evaluation mode no random number is drawn; dropout divides the values that stay, so that evaluation mode has nothing to undo; the functions never modify the weights or the examples',
   'What shipped is kept in the file, so that the two ways can be compared on the same examples',
   'Ordinary Python only: a dictionary as a model, a flag, a function that changes the dictionary it is handed, random.Random with a seed, a chance as a comparison, the division that keeps the size, zip over two lists, a conditional expression, None where there is nothing to hand over, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the scores of the sixth example, the five validations, the mode after validation, and OK',
   'Every score in training mode equals the score found another way, in which the inputs that stay are named beforehand, for the lesson and for a seeded checkpoint with 2,000 examples',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded checkpoint: 1,686.4 of 2,000 right on average over 200 validations in training mode, between 1,655 and 1,722, against 1,760 on every call in evaluation mode, and the worse of two checkpoints ahead in 74 of 200 comparisons',
  ],
 },
 'python': {'package': 'eval_mode', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/model.json', 'description': 'The model and the ten examples exactly as solution.py defines them, and for each of the three runs in training mode the inputs that stay, as the Python generator of that seed names them; the animation runs on this copy and a Python test pins it to the file and to the generator.', 'sha256': sha('model.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The plain score and the answer of every example in evaluation mode; for the three runs in training mode the inputs that stay, the scores, the answers, and the counts; and the practice variation as the steps of a loop that run in training mode, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/EvalModeViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Each row is one of the ten examples, and each column is one validation of the same checkpoint. A square is one input of the last layer: white when it stays in training mode, where it counts double, and empty when dropout has switched it off; beside the squares stands the score, in red with the word wrong when the answer is not the label. The first three columns are runs in training mode, drawn row by row: different squares are empty each time, and the counts under the columns are 7, 8, and 6 of 10. Then the row of the sixth example is put on a band: its score is 0.00, +2.30, and -0.36 in the three runs. The last column is evaluation mode: every square is filled, the scores are the plain ones, and 9 of 10 are right. Lines at the bottom give the results each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/evalModeModel.js, a JavaScript port of forward and count_right that runs on python/fixtures/model.json. A browser cannot draw the random numbers of the Python generator, so that file names the inputs that stay in each run, and a Python test pins them to the generator of each seed. tests/evaluate-with-dropout-switched-off-viz.test.mjs asserts that the trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every score equals one found another way, as a weighted sum that is divided once at the end. The test also asserts that in the three runs a square is filled exactly when its input stays and empty when it is switched off, 100 and 80 of 180, that every square of evaluation mode is filled, that each score is written beside its squares, in red with the word wrong exactly when the answer is not the label, that the count stands under each column, that the band is on the row of the sixth example, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
