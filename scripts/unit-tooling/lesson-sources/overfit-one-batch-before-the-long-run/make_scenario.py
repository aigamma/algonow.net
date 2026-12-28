"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/overfit-one-batch-before-the-long-run')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_batch_of_eight_examples',
  'The input is one batch of eight examples with two numbers and a label each, four of each label, a rate of 1.0, 300 steps, and a bar of 0.10; the label is 1 where the first number is the larger one, and no two examples have the same numbers.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A new value given to the name of a loop changes nothing in the list; append makes a new list, and a place in square brackets changes the old one; a function is handed over as a value.'),
 ('predict', 'correctness', L, 'test_predict_is_a_chance_and_cannot_overflow',
  'predict is one half before any training and equals 1 over 1 plus e to the minus total for 300 seeded sets of weights; for totals from -2000 to 2000 it gives a chance without an error, and a larger total never gives a smaller chance.'),
 ('loss', 'correctness', L, 'test_loss_of_is_the_mean_loss_made_another_way',
  'loss_of is 0.693147 when every chance is one half, near 0 when every chance is near its label, and never more than the log of the least chance allows; for 300 seeded sets of weights it equals the loss written as another formula.'),
 ('slopes', 'correctness', L, 'test_slopes_of_are_the_slopes_measured_by_nudging_each_weight',
  'slopes_of is -0.125, 0.1375, and 0 at the start, and for 200 seeded sets of weights equals the slopes measured by nudging each weight up and down.'),
 ('shipped-name-of-loop', 'failure', L, 'test_what_shipped_changes_the_name_of_the_loop_and_not_the_list',
  'The step that shipped returns the very same list with the same numbers in it, so the loss is the same after every step.'),
 ('step', 'correctness', L, 'test_step_gives_a_new_list_with_each_weight_moved_against_its_slope',
  'The repaired step returns a new list, leaves the old one alone, moves each weight by the rate times its measured slope, and lowers the loss; with a rate of 0 nothing moves, and twice the rate moves twice as far.'),
 ('overfit', 'correctness', L, 'test_overfit_trains_on_one_batch_alone_and_returns_every_loss',
  'overfit returns 301 losses; as shipped all are 0.693147 and the check says stop; repaired the loss falls at every step to 0.041047 and the check says go; thirty steps of the same training with measured slopes and the other formula for the loss give the same losses.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the loss after that step made with the other formula, no printed loss sits on a rounding edge, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_check_has_its_limits',
  'A batch whose labels are all 1 is learned to a loss of 0.0023, so the check says go for data that is wrong; a batch with two equal inputs and two labels is still at 0.38 after 300 steps and at 0.37 after 3,000; and a loop that runs away ends at a loss of 13.816 with no error.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the batch and the weights as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped every step is taken and the limit comes back.'),
 ('starter-catches-limit', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_limit_when_the_bar_is_never_reached',
  'A version that gives the limit when the bar is never reached is caught by the second check, with the step that shipped.'),
 ('starter-catches-early', 'failure', L, 'test_starter_check_catches_a_version_that_stops_one_step_before_the_limit',
  'A version whose range leaves the last step of the limit out is caught by the third check, with a limit of exactly 101.'),
 ('starter-catches-late', 'failure', L, 'test_starter_check_catches_a_version_that_takes_one_step_too_many',
  'A version that takes one step more than the limit is caught by the last check, with a limit of 100.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a while loop, break, and else, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-needed', 'correctness', L, 'test_answer_gives_the_first_step_after_which_the_loss_is_under_the_bar',
  'The answer gives 101 for the repaired step and None for the step that shipped; 101 with a limit of 101 and None with a limit of 100; the loss is over the bar after 100 steps and under it after 101.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the functions of the worked example.'),
 ('batch-fixture', 'correctness', L, 'test_batch_fixture_is_the_lesson_input',
  'batch.json, which the animation trains on, holds exactly the batch, the rate, the steps, the bar, and the least chance that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the loss after every step for both loops, rounded to six places, both verdicts, and the practice variation; no loss sits on the edge of its sixth place.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_100_seeded_batches_that_a_working_loop_can_learn',
  'The measurement is 100 seeded batches of 8 examples; every batch has both labels, and the two numbers of an example lie more than 0.2 apart.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_batches_the_loss_and_its_slopes_are_the_ones_made_another_way',
  'For the 100 batches with seeded weights the loss equals the other formula and the slopes equal the measured ones.'),
 ('seeded-working', 'evaluation', M, 'test_a_working_loop_gets_under_the_bar_in_99_of_100_batches',
  'The repaired step ends between 0.019 and 0.102: in one batch of 100 it needs 310 steps and the check of 300 says stop; it needs at least 55 steps, and 125 or fewer in half of the batches.'),
 ('seeded-broken-loops', 'evaluation', M, 'test_the_check_stops_five_loops_that_cannot_learn_in_every_batch',
  'The step that shipped, a rate that stays at zero, a step with its sign turned, a loop that trains only its last weight, and a rate a thousand times too small are stopped in 100 of 100 batches each.'),
 ('seeded-no-input', 'evaluation', M, 'test_the_check_stops_a_batch_whose_inputs_are_all_zero',
  'With every input zero the loss stays between 0.377 and 0.693: stop in 100 of 100 batches.'),
 ('seeded-one-label', 'failure', M, 'test_the_check_cannot_see_labels_that_are_all_the_same',
  'A batch whose labels are all 1 is learned to a loss of 0.003 or less in every case: the check says go 100 times for data that is wrong.'),
 ('seeded-shifted', 'failure', M, 'test_shifted_labels_are_caught_only_because_this_model_is_small',
  'Labels shifted by one example are stopped in 96 of 100 batches, since three weights cannot learn eight arbitrary labels by heart; in 4 batches the shifted labels happen to be learnable.'),
 ('seeded-length-and-bar', 'failure', M, 'test_a_shorter_check_or_a_lower_bar_raises_false_alarms',
  'With 100, 200, 300, 500, and 1,000 steps the working loop is stopped in 78, 10, 1, 0, and 0 batches; with bars of 0.05, 0.1, 0.2, and 0.3 in 45, 1, 0, and 0, while shifted labels are caught in 98, 96, 95, and 84.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'overfit-one-batch-before-the-long-run',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tuned a small classifier, and the run took six hours. Its loss stood at 0.693 at the first step and at the last: the model had learned nothing. The step that shipped worked out a new value for each weight and gave it to the name of a loop, which changes nothing in the list of weights. Nobody had tried the loop on anything small.',
  'request': 'A worked Python example of one action: overfit(step_of, batch, steps), which trains a loop on one small batch alone and returns the loss on that same batch after every step, so that a loop whose loss does not fall under a bar is stopped before the long run; with the step that shipped and the step repaired, the exact output for one batch of eight examples, and one practice variation that counts the steps a working loop needs.',
  'inputs': [
   'BATCH, RATE, STEPS, and BAR, written inline in solution.py: eight examples of two numbers and a label, a learning rate of 1.0, 300 steps, and a bar of 0.10 for the loss',
   'The model has three weights; the practice variation has the same batch and functions',
  ],
  'outputs': [
   'predict returns a chance; loss_of returns the mean loss on a batch; slopes_of returns a list of slopes; step_as_shipped and step return a list of weights; overfit returns a list of losses',
   'python solution.py prints the loss on the batch after 0, 1, 10, 25, 75, 150, and 300 steps for both steps, a verdict for each, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the number of steps that each loop needs to get under the bar, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the model is trained for real, in plain Python, in well under a second',
   'No total can overflow the chance, and no chance of 0 reaches the log; the repaired step returns a new list and never changes the one it was given; the check trains on the batch that it measures',
   'What shipped is kept in the file, so that the same check can be run on both steps',
   'Ordinary Python only: a list of pairs taken apart in the line of a loop, zip and an index from the end, math.exp in a branch that cannot overflow, a floor before math.log, a list changed by place with enumerate, the name of a loop against a place in a list, append to a new list, a function handed over as a value, an underscore for a counter that is not used, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the seven rows, the two verdicts, and OK',
   'The loss equals one written as another formula and its slopes equal slopes measured by nudging each weight, for 300 seeded sets of weights and for 100 seeded batches',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'The check is measured on 100 seeded batches: five loops that cannot learn are stopped in every batch, and the limits are measured too: labels that are all the same pass in every batch, and a check of 100 steps stops the working loop 78 times',
  ],
 },
 'python': {'package': 'one_batch', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/batch.json', 'description': 'The batch, the rate, the steps, the bar, and the least chance exactly as solution.py defines them; the animation trains on this copy and a Python test pins it to the files.', 'sha256': sha('batch.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The loss on the batch after every step for both loops, rounded to six places, both verdicts, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OneBatchViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The plot has the steps across and the loss on the batch upward, with the bar at 0.10, and one dot at 0.693 before any step. A red line is drawn for the step that shipped: level from the first step to the last, and the check says stop. Then a green curve is drawn for the step repaired: it falls at every step and ends under the bar, and the check says go. A table at the right fills in the losses that the file prints as the steps go by. Lines at the bottom give both results and the result of the practice variation, with an amber mark at the first step under the bar. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/oneBatchModel.js, a JavaScript port of predict, loss_of, slopes_of, step_as_shipped, step, and overfit, and of the needed of the practice answer, that really trains on python/fixtures/batch.json. tests/overfit-one-batch-before-the-long-run-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions: 301 losses for each loop to six places. It also asserts, for 300 seeded sets of weights and batches, that the chance, the loss written as another formula, and the slopes measured by nudging agree, that the repaired step moves each weight against its slope into a new list, and that the step as shipped hands back the same list; other settings, a rate of 0 and a higher bar, are traced, captioned, and drawn. The test also asserts that the red line has a point for every step at one height, that the green curve has every point at the loss after its step and falls throughout, that it is over the bar at step 100 and under it at step 101, that the table shows a loss only when its step is drawn, that the amber mark stands at step 101, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
