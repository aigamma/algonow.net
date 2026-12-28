"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/soften-the-training-target-so-a-model-is-not-too-sure')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_ticket_of_four_classes_and_a_soft_share_of_a_tenth',
  'Four classes and a soft share of 0.1: the label gets nine tenths and a quarter of the tenth, which is 0.925, and each other class 0.025; the table has five shares, with 0.925 in the middle.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number repeats its items, and one item can then be raised; zip stops at the shorter list and with strict it refuses lists of unequal length; a place of -1 is the last item of a list; math.exp refuses a large number and math.log refuses zero.'),
 ('softmax', 'correctness', L, 'test_softmax_turns_scores_into_shares_that_add_up_to_one',
  'For seeded scores the shares add up to one, keep the order of the scores, and do not change when one number is added to every score; equal scores give equal shares, and scores of a thousand are no trouble.'),
 ('target', 'correctness', L, 'test_target_puts_the_soft_share_on_all_classes_and_the_rest_on_the_label',
  'For eleven calls made by hand the target adds up to one and gives the label the rest on top of its even share; without a soft share it is all on the label, and every call gives a list of its own.'),
 ('target-refuses', 'failure', L, 'test_target_refuses_a_label_that_is_none_and_a_share_that_is_none',
  'A label below zero or beyond the classes, and a soft share below zero or above one, raise ValueError with a message that names them; the label is looked at first.'),
 ('loss', 'correctness', L, 'test_loss_is_the_cross_entropy_of_what_is_said_against_what_is_wanted',
  'The loss is what a calculation by hand gives; a class that is not wanted adds nothing; lists of unequal length and a share of nothing where something is wanted raise ValueError; and no answer has a lower loss than the target itself.'),
 ('lowest-point', 'evaluation', L, 'test_the_loss_as_shipped_falls_without_end_and_the_softened_loss_is_lowest_at_the_target',
  'As shipped the loss is 0.3567 at 70.0% and 0.0010 at 99.9%, lower at every step; softened it is lowest at 92.5%, 0.3488, and 0.6014 at 99.9%; share by share from 50.0% to 99.9% the softened loss is lowest at 92.5%.'),
 ('saying', 'correctness', L, 'test_saying_puts_a_share_on_the_label_and_the_rest_evenly_on_the_others',
  'saying puts a share on the label and divides the rest evenly among the other classes.'),
 ('trained', 'correctness', L, 'test_trained_moves_each_score_by_what_the_model_says_less_what_is_wanted',
  'One step from scores of zero is what a calculation by hand gives, and for three targets, seven numbers of steps and three sizes of step the gap between the scores is that of a second calculation that moves the gap alone.'),
 ('rest', 'evaluation', L, 'test_training_never_comes_to_rest_as_shipped_and_comes_to_rest_at_the_softened_target',
  'As shipped the model is 54.81%, 94.53%, 99.49% and 99.95% sure after 3, 30, 300 and 3,000 steps, and ten times as many steps add about 2.3 to the gap between the scores; softened it is 92.50% sure after 300 steps and after 3,000, at a gap of the logarithm of 37.'),
 ('rounding', 'correctness', L, 'test_no_printed_number_is_near_a_rounding_edge',
  'No printed loss or share of the three lesson files is within a tenth of its last digit of a rounding edge.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave what is said, what is wanted and the scores as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a class that gets an even part of the soft share, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_spreads_the_soft_share_evenly',
  'As shipped the practice file gives the target of the worked example whatever the tickets: the targets give the class other, 3.0% of the tickets, 5.2% on average.'),
 ('starter-refuses', 'failure', L, 'test_starter_as_shipped_refuses_what_the_worked_example_refuses',
  'As shipped the practice file refuses what the worked example refuses, in the same words: of 30 calls, the 24 with a label that is none of the classes or a share that is none.'),
 ('starter-catches-not-by-share', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_spread_by_the_share_of_the_tickets',
  'A version that does not divide by the number of tickets, and one that spreads the soft share over the other classes alone, are reported by the first check, with the share that each gives.'),
 ('starter-catches-overwrite', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_share_of_the_label_away',
  'A version that sets the label to the rest, in place of adding the rest to it, is reported by the second check: its target adds up to 0.997.'),
 ('starter-catches-fixed-total', 'failure', L, 'test_starter_check_catches_a_version_that_knows_the_number_of_tickets_by_heart',
  'A version that divides by 1,000 is reported by the third check, with other tickets.'),
 ('starter-catches-constant', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_soft_share_of_the_file_for_the_one_asked_for',
  'A version that takes the soft share of the file where the argument is asked for is reported by the fourth check, without a soft share.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that makes the shares first and one with a counting loop, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: other is 3.0% of the tickets, and the targets give it 3.0% on average.'),
 ('answer-by-share', 'evaluation', L, 'test_answer_spreads_the_soft_share_by_the_share_of_each_class_among_the_tickets',
  'For ten calls made by hand the answer gives each class its share of the soft part; tickets of no class raise ValueError; and for seeded tickets the mean of the targets is the share of each class, where the even spread gives the share less its soft part plus an even part.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same tickets and the same soft share.'),
 ('seeded-classifier', 'correctness', M, 'test_the_classifier_is_trained_on_40_tickets_and_asked_about_600',
  'A seeded ticket is five numbers and a one, and has one of four classes; a run trains on 40 tickets for 300 steps and asks about 600 others, 24 times over.'),
 ('seeded-training', 'correctness', M, 'test_the_training_is_what_a_slow_calculation_with_the_functions_of_the_lesson_gives',
  'For four ways of training, six steps of the measurement give the weights of a slow calculation with the softmax and the target of the lesson; a model with weights of zero says a quarter for every class.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_measurement_is_the_same_on_every_run_and_another_seed_gives_another',
  'The measurement is the same on every run, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_model_is_15_points_surer_than_it_is_right_and_a_longer_run_makes_it_19',
  'With targets that are all on the label the model is right for 65.7% of the tickets it has not seen and 81.1% sure; with four times as many steps it is 83.9% sure and no more often right, and its loss on those tickets goes from 1.047 to 1.304.'),
 ('seeded-rule', 'evaluation', M, 'test_with_a_soft_share_of_a_tenth_it_is_4_points_surer_than_it_is_right_however_long_the_run',
  'With a soft share of 0.1 the model is 70.2% sure and right for 66.0%, 4.2 points, and 4.4 with four times as many steps; with a soft share of 0.2 it is 3.2 points less sure than it is right.'),
 ('seeded-weight-decay', 'evaluation', M, 'test_a_pull_of_the_weights_towards_zero_does_as_well_when_its_size_is_right',
  'A pull of the weights towards zero of 0.03 leaves the model 4.4 points surer than it is right, and right for 67.0%; a pull of 0.01 leaves 10.0 points, and one of 0.1 makes it 3.6 points less sure than it is right.'),
 ('seeded-units', 'evaluation', M, 'test_the_right_size_of_the_pull_moves_with_the_units_of_the_points_and_that_of_the_soft_share_does_not',
  'With every number of every point doubled the same pull of 0.03 leaves the model 10.3 points surer than it is right, and with every number halved 5.1 points less sure; the soft share of 0.1 leaves 3.5 and 4.4 points.'),
 ('seeded-held-out', 'evaluation', M, 'test_ten_tickets_held_out_stop_the_run_early_or_fit_a_heat_at_the_cost_of_ten_tickets_to_train_on',
  'Stopped at the lowest loss on ten held-out tickets the model is 3.4 points surer than it is right, and right for 64.8%; with its scores divided by a number fitted on those tickets it is 1.0 point less sure than it is right on average, with a gap of 0.080 bin by bin.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_spread_evenly_the_model_says_5_percent_for_a_class_of_3_percent',
  'With classes at 70, 20, 7 and 3 in 100 tickets the model says 5.4% on average for the rarest class with the soft share spread evenly, and 3.5% with it spread by the share of each class, where 2.9% of the unseen tickets are of that class; with that spread the model is 84.6% sure and right for 80.8%.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'A model whose score for the label stands the logarithm of 37 above the others says 0.925; the target of a billing ticket in the practice variation is 0.970 for billing; spread evenly, the targets give the class other 5.2% on average.'),
 ('targets-fixture', 'correctness', M, 'test_targets_fixture_is_the_lesson_input',
  'python/fixtures/targets.json is the classes, the soft share, the shares, the numbers of steps and the size of a step of the worked example, 101 gaps from 0 to 10, and the tickets of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the two targets, the loss against each for five shares and along 101 gaps, how sure the model is after each number of steps both ways, and both versions of the practice variation.'),
 ('training-fixture', 'correctness', M, 'test_training_fixture_is_what_the_lesson_files_give_for_other_inputs',
  'python/fixtures/training.json holds what the lesson files give for 15 calls of target, 12 of loss, 9 of softmax and 11 of saying, for 40 seeded examples with their scores after some steps of training, and for 12 lists of tickets with both versions of the practice variation; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'soften-the-training-target-so-a-model-is-not-too-sure',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tuned the classifier that routes support tickets to four queues, and let the run go on for as long as the training loss fell. The model came out far surer than it was right. As shipped, the target of a ticket is all on its label, and against that target the loss falls for as long as the model grows surer, so training has no place to stop.',
  'request': 'A worked Python example of one action: spread a soft share of the training target evenly over all the classes and give the label the rest, so that the loss is lowest when the model says the target. With the target as shipped beside it on the same ticket, the exact output, and one practice variation in which the soft share is spread by the share of each class among the tickets.',
  'inputs': [
   'CLASSES and SOFT, written inline in solution.py: four classes and a soft share of 0.1',
   'SURE, STEPS and RATE: five shares for a table of losses, four numbers of training steps, and the size of a step',
   'No files and no network: a target and what a model says are lists of numbers',
  ],
  'outputs': [
   'softmax turns scores into shares; target returns what the model is trained to say for a label; loss the cross entropy of what is said against what is wanted; trained the scores of one example after so many steps',
   'python solution.py prints the two targets of a billing ticket, the loss against each for five shares, how sure the model is after each number of steps both ways, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each class its tickets, its share and the mean of the targets, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A label that is none of the classes and a soft share that is no share stop with ValueError; lists of unequal length have no loss; the lists that are handed in are not changed by the functions',
   'What shipped is in the file as the target without a soft share, which is the default of the argument',
   'Ordinary Python only: a list times a number, an item raised in place, a chained comparison, zip with strict, math.log and math.exp, enumerate, a loop that only counts, an argument with a default, percentages in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: after 3,000 steps the model is 99.95% sure as shipped, and 92.50% softened',
   'The losses are those of a calculation by hand, the softened loss is lowest at the target, and the training of one ticket is that of a second calculation that moves the gap between the scores alone',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'A small classifier trained on seeded tickets is 15.4 points surer than it is right as shipped, 18.9 with a run four times as long, and 4.2 with the rule; the rivals are measured too: weight decay in three sizes, also with the points in other units, stopping early on held-out tickets, and a number fitted afterwards to divide the scores by',
  ],
 },
 'python': {'package': 'soft_target', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/targets.json', 'description': 'The classes, the soft share, the shares, the numbers of steps and the size of a step exactly as the file defines them, the 101 gaps at which the animation draws the loss, and the tickets and the soft share of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('targets.json')},
  {'path': 'python/fixtures/training.json', 'description': 'What the lesson files give for calls of target, loss, softmax and saying made by hand, with the name of the error where there is one, for 40 seeded examples with their scores after some steps of training, and for 12 lists of tickets with both versions of the practice variation; the test of the animation holds its port of the functions against this file.', 'sha256': sha('training.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The two targets of a billing ticket; the loss against each for the five shares of the lesson and along 101 gaps between the scores, kept to nine digits; how sure the model is after each number of steps both ways, with the gap between its scores; then both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SoftTargetViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The loss of one billing ticket is drawn against how far the score of its label stands above the others, with how sure the model is under the axis. In red, as shipped, the loss falls all the way, and a mark slides down it as training goes on. In green, softened, the loss has a lowest point, and the mark comes to rest there. A table under the axes keeps how sure the model is after each number of steps. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/softTargetModel.js, a JavaScript port of softmax, target, loss, saying and trained, and of both versions of target of the practice variation, that really trains the scores of the ticket of python/fixtures/targets.json. tests/soften-the-training-target-so-a-model-is-not-too-sure-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/training.json for other inputs, and checks what is drawn at every sampled moment.',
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
