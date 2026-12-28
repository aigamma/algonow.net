"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/know-the-loss-a-fresh-model-should-start-from')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_batch_of_six_examples_with_small_scores_for_three_classes',
  'The input is a batch of six examples with three scores each, two examples of every class, and no score further than 0.03 from zero.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'math.log is the natural logarithm and math.exp its reverse; max and sum take a list; abs drops the sign; a total that begins at 0.0 grows in a loop; :.3f writes three places.'),
 ('chances', 'correctness', L, 'test_chances_add_up_to_one_and_follow_the_scores',
  'chances add up to 1 and follow the scores, equal scores give equal chances, and scores of 1,000 do not break it, because the highest score is taken off first.'),
 ('loss', 'correctness', L, 'test_loss_is_small_for_sure_and_right_and_large_for_sure_and_wrong',
  'Equal scores for three classes give the logarithm of 3; a model that is sure and right has a loss near 0, and one that is sure and wrong a loss as large as its score.'),
 ('sum-and-mean', 'failure', L, 'test_the_loss_as_shipped_is_the_sum_and_the_loss_of_a_batch_is_the_mean',
  'The sum over the six examples is 6.659 and their mean 1.110: the sum is as many times too high as the batch has examples, and for a batch of one the two are the same.'),
 ('knows-nothing', 'correctness', L, 'test_knows_nothing_is_the_logarithm_of_the_number_of_classes',
  'knows_nothing is 1.099 for three classes, 0.693 for two, nothing for one, and 10.82 for a vocabulary of 50,000 words.'),
 ('verdict', 'evaluation', L, 'test_verdict_is_go_within_a_tenth_and_stop_outside_it_on_either_side',
  'verdict is go from 0.989 to 1.208 for three classes and stop outside, under as well as over; the sum of the lesson is a stop and its mean a go.'),
 ('before-any-step', 'evaluation', L, 'test_a_model_that_has_learned_something_would_be_stopped_which_is_why_the_check_comes_before_any_step',
  'A loss of 0.24, which is good news after a hundred steps, is a stop before the first one.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the batch as it is.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that gives the first loss and what was expected, and writes nothing to stderr; as shipped a start that is right for the shares is stopped.'),
 ('starter-catches-no-minus', 'failure', L, 'test_starter_check_catches_a_version_without_the_minus_sign',
  'A version without the minus sign expects a loss under zero and is caught by the first check.'),
 ('starter-catches-no-share', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_the_share',
  'A version that adds up the logarithms without the shares is caught by the first check.'),
 ('starter-catches-log2', 'failure', L, 'test_starter_check_catches_a_version_with_the_logarithm_of_two',
  'A version with math.log2 is caught by the first check: the loss is in natural logarithms.'),
 ('starter-catches-zero-share', 'failure', L, 'test_starter_check_catches_a_version_that_breaks_on_a_class_that_never_comes',
  'A version that takes the logarithm of a share of 0 is caught by the third check, without a traceback.'),
 ('starter-catches-constant', 'failure', L, 'test_starter_check_catches_a_version_that_is_right_only_for_these_three_shares',
  'A version that returns the number for these three shares is caught by the second check, with four classes that are equally common.'),
 ('starter-catches-hundredth', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_class_that_never_comes_as_a_hundredth',
  'A version that makes a share of 0 into a small share is caught by the third check: a class that never comes adds nothing.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version with an index and the logarithm of one over the share prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-shares', 'evaluation', L, 'test_answer_gives_the_loss_of_a_model_that_knows_only_the_shares',
  'The answer gives 0.802 for shares of 0.7, 0.2, and 0.1, the logarithm of the number of classes for equal shares, and nothing for a class that always comes; the batch of twenty tickets starts at 0.739, a go against 0.802 and a stop against 1.099.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the chances and the loss of the worked example.'),
 ('batch-fixture', 'correctness', L, 'test_batch_fixture_is_the_lesson_input',
  'python/fixtures/batch.json is the batch, the number of classes, and the tolerance of the lesson files, with the shares and the classes of the practice batch.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the chance of the right class and the loss of every example, the sum and the mean with their ratios and verdicts, and what both versions of the practice variation expect.'),
 ('seeded-run', 'correctness', M, 'test_the_run_is_600_seeded_tickets_and_a_model_of_one_layer',
  'The seeded run is 600 tickets with 8 numbers each, 201, 200, and 199 of the three classes, and the same seed gives the same tickets.'),
 ('seeded-mean', 'evaluation', M, 'test_with_the_mean_the_first_loss_is_near_the_logarithm_of_3_and_the_run_ends_at_0_228',
  'With the mean over a batch the fresh model starts at 1.126, a go, and the run ends at a held-out loss of 0.228 with 91 of 100 tickets sorted right.'),
 ('seeded-sum', 'failure', M, 'test_with_the_sum_the_first_loss_is_33_times_too_high_and_the_run_ends_worse',
  'With the sum over a batch of 32 the run logs a first loss of 36.025, 32.79 times the logarithm of 3, and with plain steps 32 times too large it ends at a held-out loss of 0.393.'),
 ('seeded-twenty-runs', 'evaluation', M, 'test_over_20_seeded_runs_the_sum_is_stopped_every_time_and_ends_worse_every_time',
  'In 20 seeded runs the mean ends at a held-out loss of 0.224 to 0.246 and is never stopped; the sum ends at 0.314 to 0.648, worse in all 20, and is stopped by its first loss in all 20.'),
 ('seeded-other-faults', 'evaluation', M, 'test_other_faults_that_the_first_loss_shows_and_one_that_it_does_not',
  'A last layer that starts a hundred times too large begins at 5.721 and one with ten outputs for three classes at 2.328, both stopped; labels that were mixed up begin at 1.110, a go, and that run ends with 38 of 100 right.'),
 ('seeded-adam', 'evaluation', M, 'test_with_steps_the_way_adam_takes_them_the_sum_changes_the_log_and_not_the_run',
  'With steps divided by the recent size of the slope, as Adam takes them, the runs with the mean and with the sum end at the same held-out loss to six places; the first loss of the sum is still stopped.'),
 ('seeded-clipped', 'failure', M, 'test_with_steps_cut_to_a_length_of_1_the_sum_has_every_step_cut',
  'With steps cut to a length of 1, 4 to 6 of 400 steps are cut with the mean and 399 or 400 with the sum, whose runs end at 0.235 to 0.279.'),
 ('seeded-trend', 'evaluation', M, 'test_watching_the_loss_fall_finds_labels_that_were_mixed_up_and_does_not_find_the_sum',
  'The mean of the losses logged in steps 91 to 100 is 0.161 for a right run, 6.236 for the sum, which began at 36.025, and 1.082 for labels that were mixed up, which began at 1.110.'),
 ('seeded-start-size', 'evaluation', M, 'test_how_large_the_last_layer_may_start_before_the_first_loss_is_stopped',
  'Of 50 fresh models with a last layer started at 0.01, none is stopped; at 0.03, 4 are; at 0.1, 35; and at 1, 49.'),
 ('seeded-uneven-classes', 'failure', M, 'test_with_classes_that_are_not_equally_common_one_batch_is_too_few_tickets',
  'With shares of 0.7, 0.2, and 0.1 and a last layer that starts with them, the first loss of 32 tickets is within a tenth of 0.802 for 26 of 50 fresh models, of 400 tickets for 45, and of 1,600 for 49.'),
 ('seeded-plain-formulas', 'correctness', M, 'test_chances_and_loss_against_plain_formulas',
  'On 300 seeded lists of scores, chances and loss equal the plain formulas, and no loss is under zero.'),
 ('seeded-shift', 'correctness', M, 'test_a_shift_of_all_scores_changes_nothing_and_equal_scores_give_the_logarithm_of_their_number',
  'On 200 seeded lists, the same number added to all scores leaves the loss as it is, and equal scores give the logarithm of their number.'),
 ('seeded-practice-answer', 'correctness', M, 'test_the_practice_answer_is_the_mean_loss_of_a_model_that_gives_every_class_its_share',
  'On 200 seeded lists of shares, the practice answer equals the loss of a model that gives every class its share, weighed by the shares, and is never over the logarithm of the number of classes.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'know-the-loss-a-fresh-model-should-start-from',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a model to sort tickets into three classes, with a last layer that is new. The first loss that the run logged was 6.659, and the run went on: nobody knew that a fresh model should start near 1.099, the logarithm of the number of classes. The loss of a batch was the sum over its examples and not their mean.',
  'request': 'A worked Python example of one action: knows_nothing and verdict, which work out the loss of a model that gives every class the same chance and say go only when the first loss of the fresh model is within a tenth of it. With the loss as it shipped beside it, the exact output for one batch of six examples, and one practice variation for classes that are not equally common.',
  'inputs': [
   'BATCH, CLASSES, and TOLERANCE, written inline in solution.py: six examples with the three scores that the fresh model gives and the class that is right, three classes, and a tolerance of a tenth',
   'No model and no network: the scores of the fresh model are numbers in the file',
  ],
  'outputs': [
   'chances returns a chance for each class; loss returns the loss of one example; loss_as_shipped returns the sum over a batch and loss_of the mean; knows_nothing returns the logarithm of the number of classes; verdict returns go or stop',
   'python solution.py prints the loss of a model that knows nothing, the first loss as it shipped with its ratio and verdict, the first loss as a mean with its verdict, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the loss that the shares give, the first loss with its verdict, what the same start would be against the logarithm of 3, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The first loss is computed before any step and compared with the logarithm of the number of classes; the tolerance is a share of that loss and holds on both sides',
   'What shipped is in the file as loss_as_shipped, on the same batch',
   'Ordinary Python only: import math, math.exp and math.log, a list built in a loop, max and sum, a pair taken apart in the for line, a total and a mean, abs with a tolerance, a function that returns a word, places in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: a first loss of 6.659 as shipped, 6.06 times 1.099 and a stop, and 1.110 as a mean, a go',
   'chances and loss equal the plain formulas on seeded scores, a shift of all scores changes nothing, and verdict stops a first loss that is too low as well as one that is too high',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'In a small seeded run the check stops all 20 runs with a summed loss and none of the 20 right ones; the limits are measured too: with steps the way Adam takes them the sum changes only the log, labels that were mixed up get a go, and with uneven classes one batch is within a tenth for 26 of 50 fresh models',
  ],
 },
 'python': {'package': 'first_loss', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/batch.json', 'description': 'The batch of six examples, the number of classes, and the tolerance exactly as the files define them, with the shares and the classes of the practice batch; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('batch.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The chance of the right class and the loss of every example, the sum that shipped and the mean with their ratios and verdicts, the loss of a model that knows nothing, and what both versions of the practice variation expect, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FirstLossViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A table gives, for each of the six examples, the chance that the fresh model gives to the right class and the loss of that example. Under it is an axis of loss with a narrow band that marks a tenth each way of 1.099, the loss of a model that knows nothing. In the upper row the six losses are laid end to end in red: the sum that shipped, 6.659, which ends far to the right of the band at 6.06 times 1.099, a stop. In the lower row one green bar is their mean, 1.110, which ends inside the band, a go. Three lines say what the check costs, what else it finds, and what it does not find, three give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/firstLossModel.js, a JavaScript port of chances, loss, loss_as_shipped, loss_of, knows_nothing, and verdict, and of both versions of expected_loss of the practice variation, that really works out the losses of python/fixtures/batch.json. tests/know-the-loss-a-fresh-model-should-start-from-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded scores against the same numbers worked out another way, and checks what is drawn at every sampled moment.',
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
