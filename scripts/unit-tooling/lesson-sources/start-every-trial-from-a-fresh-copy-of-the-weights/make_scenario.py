"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/start-every-trial-from-a-fresh-copy-of-the-weights')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_five_rates_three_weights_and_fourteen_rows',
  'The input is five learning rates from 3.0 down to 0.03, three pretrained weights, eight rows to train on with five of label 1, six rows to validate on with two, and 20 steps for a trial.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A second name for a list is the same list, so a change under one name shows under the other; list() makes a new list that is equal and not the same; min of pairs is the pair with the smallest first part; reversed gives the opposite order; a function that changes its list returns None.'),
 ('predict', 'correctness', L, 'test_predict_is_a_chance_between_zero_and_one',
  'predict returns 0.5 for weights of zero and the pinned chances for the first rows; a score is held between -30 and 30, so a chance is never exactly 0 or 1.'),
 ('loss', 'correctness', L, 'test_loss_is_small_where_the_chance_of_the_true_label_is_high',
  'loss returns 0.726602 on the validation rows for the pretrained weights and the logarithm of 2 for weights of zero; a sure and wrong answer costs 30; on 200 seeded cases it agrees to nine decimals with a loss worked out straight from the scores.'),
 ('train', 'correctness', L, 'test_train_changes_the_list_it_is_handed_and_returns_nothing',
  'train changes the list it is handed and returns None; one step and then nineteen are twenty steps; no steps change nothing; the rows are not changed; on 60 seeded cases the weights agree to nine decimals with training that hands back new weights for every step.'),
 ('shipped-chains', 'failure', L, 'test_as_shipped_every_trial_begins_where_the_last_one_stopped',
  'sweep_as_shipped reports 0.947218, 0.487265, 0.480345, 0.478046, and 0.477357, leaves the list it was handed holding the weights of the last trial, and equals a chain of trials in which each begins where the one before it stopped; only its first trial equals a fresh one; handed a tuple it raises TypeError.'),
 ('rule-copies', 'correctness', L, 'test_with_the_rule_every_trial_trains_its_own_copy',
  'sweep reports 0.947218, 0.371312, 0.331037, 0.403611, and 0.554984, leaves the starting weights as they went in, and equals a sweep made with nothing that could be shared; the loss of a rate is the same whether it is tried alone or with others, and the start may be a tuple.'),
 ('rule-checks-start', 'failure', L, 'test_the_sweep_checks_that_its_start_came_out_as_it_went_in',
  'With a training step that reaches past its own list and changes the start, sweep raises AssertionError with the message that a trial changed the starting weights.'),
 ('shipped-picks-last', 'failure', L, 'test_as_shipped_the_pick_is_the_rate_that_was_tried_last',
  'As shipped the pick is 0.03, the rate that was tried last, which from a fresh copy reaches 0.555 where the pick of the rule, 0.3, reaches 0.331; tried in the other order what shipped picks 3.0 and the rule 0.3.'),
 ('every-order', 'evaluation', L, 'test_only_the_rule_gives_the_same_pick_in_every_order',
  'Over the 120 orders of the five rates what shipped picks 3.0 in 80, 0.1 in 16, and each of the others in 8, the rate that was tried last in 54; the rule picks 0.3 in all 120.'),
 ('short-sweep', 'evaluation', L, 'test_a_sweep_of_twenty_steps_answers_for_twenty_steps',
  'From a fresh copy the best rate is 3.0 after 5 steps, 0.3 after 20, and 0.1 after 80: the rule makes trials comparable, and not long.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what the start became, and writes nothing to stderr; as shipped the outer list of the copy is new and both inner lists are those of the start.'),
 ('starter-catches-new-weights', 'failure', L, 'test_starter_check_catches_a_version_that_makes_new_weights_and_not_a_copy',
  'A version that builds new weights of the right shape is caught by the first check: a fresh copy has the numbers of the start.'),
 ('starter-catches-same-list', 'failure', L, 'test_starter_check_catches_a_version_that_hands_back_the_start_itself',
  'A version that hands back the start under another name passes the first check and is caught by the second: a layer added to the copy is added to the start.'),
 ('starter-catches-first-layer-only', 'failure', L, 'test_starter_check_catches_a_version_that_copies_the_first_layer_only',
  'A version that copies the first layer alone passes three checks and is caught by the last: the last layer is still shared.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with copy.deepcopy of the standard library, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-shares-nothing', 'correctness', L, 'test_answer_gives_a_copy_that_shares_nothing_with_the_start',
  'The answer returns an equal list of lists in which neither the outer list nor an inner list is one of the start, so a trial on the copy leaves the start alone, on the weights of the lesson and on 60 seeded ones; as shipped the same trial changes the start; the answer copies two levels, and a third level would still be shared.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region.'),
 ('trials-fixture', 'correctness', L, 'test_trials_fixture_is_the_lesson_input',
  'trials.json, on which the animation trains its trials, holds exactly the steps, the rates, the pretrained weights, and the fourteen rows that the files define, with the weights of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for both sweeps the weights with which every trial begins and ends, its validation loss after every step, and the loss it reports; both picks; the picks in the opposite order; and what the two copies of the practice variation share. The trace on the page is that of the functions.'),
 ('seeded-tasks', 'evaluation', M, 'test_the_tasks_are_200_seeded_ones_with_rates_in_orders_of_their_own',
  'The 200 seeded tasks each have 30 rows to train on, 30 to validate on, starting weights near zero, and the five rates of the lesson in an order of their own, 92 different orders in all.'),
 ('seeded-best-differs', 'evaluation', M, 'test_from_a_fresh_copy_the_best_rate_differs_from_task_to_task',
  'From a fresh copy the best rate is 3.0 in 55 tasks, 1.0 in 68, 0.3 in 49, 0.1 in 21, and 0.03 in 7: a sweep has something to find.'),
 ('seeded-shipped-right', 'failure', M, 'test_as_shipped_the_truly_best_rate_is_picked_in_66_of_200_tasks',
  'As shipped the truly best rate is picked in 66 of the 200 tasks, and the rate that was tried last in 64, where 40 would be its share.'),
 ('seeded-turned-around', 'failure', M, 'test_turned_around_as_shipped_keeps_its_pick_in_23_of_200_tasks',
  'With the same rates in the opposite order, what shipped picks the same rate in 23 tasks, and the rule in all 200.'),
 ('seeded-price', 'failure', M, 'test_the_rate_that_shipped_is_worse_from_the_start_in_134_of_200_tasks',
  'Trained from the start, the rate that shipped picks reaches a loss of 0.3577 in the mean and the rate of the rule 0.2525; the rate that shipped is worse in 134 tasks.'),
 ('seeded-reported-loss', 'failure', M, 'test_as_shipped_a_reported_loss_is_0_31_away_from_what_the_rate_reaches',
  'Only the first trial of a sweep as shipped is what it says: it is the same as a fresh one in all 200 tasks, the 800 later trials report a loss that is 0.31 away in the mean, and the list of starting weights comes out changed in all 200 tasks.'),
 ('seeded-another-way', 'correctness', M, 'test_both_sweeps_are_what_sweeps_made_another_way_give',
  'On 80 tasks both sweeps give the picks of sweeps made another way, and every loss agrees to 0.002; where a trial overshoots, the loss of the lesson is a little rough, since it takes a logarithm of 1 minus a chance.'),
 ('seeded-short-sweep', 'evaluation', M, 'test_a_short_sweep_is_not_a_long_run',
  'From a fresh copy, the rate that is best after 20 steps is the best after 100 steps in 86 of the 200 tasks, and the best after 5 steps in 82.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'start-every-trial-from-a-fresh-copy-of-the-weights',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Before a long fine-tuning run, Orbit tries five learning rates for twenty steps each and keeps the one with the lowest validation loss. The sweep that shipped gave the pretrained weights a second name and trained under that name. A second name is not a copy: every trial changed the same list, so each one began where the last had stopped. The rate that was tried last looked best, 0.03, and the long run crawled.',
  'request': 'A worked Python example of one action: sweep, in which every trial trains its own copy of the same starting weights and the starting weights are checked to come out as they went in; with predict, loss, train, which changes the list it is handed, and sweep_as_shipped, the exact output for five rates and fourteen rows, and one practice variation for weights that are a list of lists.',
  'inputs': [
   'STEPS, RATES, PRETRAINED, TRAIN, and VALID, written inline in solution.py: the steps of a trial, five learning rates in the order they are tried, a bias and two weights, eight rows to train on, and six rows to validate on, each of two numbers and a label',
   'The model is the smallest one that can be trained: a bias and two weights. The practice variation has weights of two layers as a list of two lists, and a stand-in for training',
  ],
  'outputs': [
   'predict returns a chance; loss returns a mean loss; train changes the list it is handed and returns nothing; sweep_as_shipped and sweep return a pair of the validation loss and the rate for every trial',
   'python solution.py prints a table with the loss of every rate as shipped and from a fresh copy, both picks, what the sweep that shipped did to its starting weights, the picks in the other order, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the weights after a trial on a fresh copy, the start as it still is, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Training is gradient descent over all eight rows at once, so that nothing depends on chance; train changes its list in place, as training code does, and the fix is in the sweep',
   'What shipped is in the file as sweep_as_shipped, so that both sweeps are run on the same rows and rates',
   'Ordinary Python only: a second name for a list, list() for a copy, a function that changes the list it is handed, max and min to hold a number in range, a pair of a loss and a rate with min, a dictionary filled in a loop, enumerate, reversed, assert inside a function, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of both sweeps, both picks, the changed starting weights, the picks in the other order, and OK',
   'The loss, the training, and both sweeps equal ones made another way; the rule gives the same pick in all 120 orders of the five rates; a trial that changes the start stops the sweep',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 200 seeded tasks what shipped picks the truly best rate in 66 and keeps its pick in 23 when the order is turned around, where the rule keeps it in all 200; the limit is measured too: the rate that is best after 20 steps is the best after 100 steps in 86 tasks',
  ],
 },
 'python': {'package': 'fresh_trials', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/trials.json', 'description': 'The steps of a trial, the rates, the pretrained weights, and the fourteen rows exactly as the files define them, with the weights of the practice variation; the animation trains its trials on this copy and a Python test pins it to the files.', 'sha256': sha('trials.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For both sweeps the weights with which every trial begins and ends, its validation loss after every step, and the loss it reports, with both picks, the picks in the opposite order, and what the two copies of the practice variation share, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FreshTrialsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two charts of validation loss appear, each with a dot at the loss of the start. In the left chart the sweep as it shipped is drawn step by step: the first trial, at a rate of 3.0, jumps up and down and ends at 0.947; then the four later trials are drawn in turn, each from the place where the one before it stopped, so the line falls once and then barely moves; a dot and a loss stand at the end of every trial, and a red ring marks the lowest, which is the last. In the right chart the five trials of the rule grow together from the same start and fan out, the one that jumps thin and dim; the rates with their losses appear at the ends, and a green ring and a green line mark the lowest, at 0.3. Notes above the charts give the picks when the rates are tried in the opposite order: 3.0 as shipped, and still 0.3 with the rule. Under the charts, boxes show the lists of the practice variation: the start with an outer list and two inner lists, a copy made with list whose outer list leads to the same two inner lists, and the answer with inner lists of its own. Lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/freshTrialsModel.js, a JavaScript port of predict, loss, train, sweep_as_shipped, and sweep that really trains every trial on python/fixtures/trials.json. tests/start-every-trial-from-a-fresh-copy-of-the-weights-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, on 60 seeded sets of rows, that the loss and the training equal versions made another way in the test, that a sweep as shipped is a chain of trials and changes the array it is handed, and that a sweep of the rule is not; five other inputs, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every line runs through the losses of the trace, that every later line as shipped begins exactly where the one before it ends, that all five lines of the rule begin at the same place, that the dots, the rings, and the words at the ends stand at their values and never on each other, that the boxes of the copy made with list lead to the inner boxes of the start, that the steps come in order, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
