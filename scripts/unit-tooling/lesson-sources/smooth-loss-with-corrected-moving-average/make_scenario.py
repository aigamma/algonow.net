import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/smooth-loss-with-corrected-moving-average')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_losses_that_fall_with_noise',
  'The input is twelve losses with two decimals and a beta of 0.9; the loss goes up at five of the eleven steps and still falls, from 2.31 to 1.90.'),
 ('weighted-mean', 'correctness', L, 'test_the_corrected_average_is_a_weighted_mean_written_out_in_full',
  'For four betas every value of smoothed equals a weighted mean written out in full, in which every loss so far has the weight beta to the power of its age and there is no running value; both curves of the lesson are pinned in two decimals.'),
 ('first-value', 'correctness', L, 'test_after_one_step_the_corrected_average_is_the_first_loss',
  'After one step the corrected average is the first loss within a tolerance for five betas and four losses, and not always the same float: 2.51 comes back as 2.5100000000000002, as do 150 of the 999 losses with two decimals below 10.'),
 ('constant-loss', 'correctness', L, 'test_a_loss_that_does_not_change_is_its_own_average',
  'A loss that stays at 2.0 for fifty steps has the corrected average 2.0 at every step for three betas, while the curve as shipped rises at every one of them and never reaches it.'),
 ('between-losses', 'correctness', L, 'test_the_corrected_average_stays_between_the_smallest_and_the_largest_loss_so_far',
  'Every value of the corrected curve lies between the smallest and the largest loss so far, and as shipped every value of the curve, at most 1.49, is below every loss of the run, at least 1.90.'),
 ('share-filled', 'correctness', L, 'test_as_shipped_the_curve_is_the_corrected_one_times_the_share_that_is_filled',
  'At every step the curve as shipped equals the corrected one times 1 minus beta to the power of the step, the shares are 10% to 72%, and the division shown in three decimals gives the corrected value shown in two.'),
 ('rises-while-falls', 'failure', L, 'test_as_shipped_the_curve_rises_at_every_step_while_the_loss_falls',
  'As shipped the curve rises at 11 of 11 steps, from 0.23 to 1.49; the corrected curve goes from 2.31 to 2.08, rises once, and changes by 0.04 at most from one step to the next where the loss changes by up to 0.16.'),
 ('beta-zero', 'correctness', L, 'test_a_beta_of_zero_is_no_smoothing_at_all',
  'With a beta of 0, as a float or as a whole number, both functions return the losses themselves.'),
 ('beta-refused', 'failure', L, 'test_a_beta_outside_its_range_is_refused',
  'smoothed raises ValueError with a message that names beta for a beta of 1, above 1, or below 0, also for an empty run; as shipped a beta of 1 leaves the curve at 0 without a word.'),
 ('first-step-within', 'correctness', L, 'test_steps_until_close_is_the_first_step_within_the_tolerance',
  'steps_until_close gives 29, 299, and 2,995 for betas of 0.9, 0.99, and 0.999 at 5%, six more pinned answers, and for five cases the first step at which the two curves themselves are within the tolerance on a loss that does not change.'),
 ('never-ends-refused', 'failure', L, 'test_what_would_never_end_is_refused_and_does_not_hang',
  'Run in a process of its own with a time limit, steps_until_close raises ValueError for a beta of 1 or above, a beta below 0, and a tolerance of 0 or less, where its loop would not end or would count for nothing.'),
 ('new-list-inputs-kept', 'correctness', L, 'test_one_value_for_each_loss_in_a_new_list_and_the_input_is_not_modified',
  'Both functions return one value for each loss in a new list, an empty list for an empty run, accept a tuple, and leave their input unchanged.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names step 7, its loss of 5.20, and the average of 2.23 before it, and writes nothing to stderr.'),
 ('starter-catches-same-step', 'failure', L, 'test_starter_check_catches_a_version_that_compares_with_the_value_at_the_step_itself',
  'A version that compares a loss with the value of the curve at its own step lets the spike pull its average up, finds nothing, and is caught by the first check.'),
 ('starter-catches-zero-based', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_steps_from_zero',
  'A version that reports places in the list as step numbers finds step 6, and is caught by the first check.'),
 ('starter-catches-first-with-zero', 'failure', L, 'test_starter_check_catches_a_version_that_compares_the_first_loss_with_zero',
  'A version that compares the first loss with 0 calls step 1 a spike, and is caught by the second check.'),
 ('starter-catches-no-factor', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_factor_out',
  'A version that leaves the factor out finds steps 3 and 7, and is caught by the third check.'),
 ('starter-catches-wrapped', 'failure', L, 'test_starter_check_catches_a_version_whose_first_loss_reads_the_last_value_of_the_curve',
  'A version whose loop starts at the first loss reads the last value of the curve through a negative index, without an error; it is caught by the fourth check on a run that starts high.'),
 ('starter-catches-fixed', 'failure', L, 'test_starter_check_catches_a_version_with_the_factor_written_into_it_or_a_curve_of_its_own',
  'A version with the factor 2 written into it, and one that works out a curve of its own with the beta 0.9, are both caught by the fourth check.'),
 ('zip-version-reaches-output', 'correctness', L, 'test_a_version_that_walks_two_lists_side_by_side_also_prints_the_expected_output',
  'A version written another way, which walks the losses and the curve side by side with zip, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-finds-spikes', 'correctness', L, 'test_answer_finds_the_losses_far_above_the_value_of_the_curve_before_them',
  'The answer finds step 7 with factors of 2 and 2.3 and nothing with 2.4 and 3, six steps against the curve that starts at 0, nothing in the run of the worked example, nothing for an empty run or a single loss or a loss of exactly the factor times the value before it, and agrees with an average worked out from scratch for four runs.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s beta and two averages unchanged.'),
 ('losses-fixture', 'correctness', L, 'test_losses_fixture_is_the_lesson_input',
  'losses.json, which the animation runs on, holds exactly the losses and the beta that solution.py defines, the tolerance and the two betas of its output, and the run and the factor of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every step the loss, the curve as shipped, the share that is filled, and the corrected curve, how often each curve rises, the step at which the curve from 0 is within 5% for two betas, and the spike and the false alarms of the practice variation.'),
 ('random-weighted-mean', 'correctness', M, 'test_random_runs_equal_the_weighted_mean_written_out_in_full',
  'For two thousand seeded random runs of one to forty steps every value of smoothed equals the weighted mean written out in full and lies between the smallest and the largest loss so far.'),
 ('random-share', 'correctness', M, 'test_random_runs_as_shipped_are_the_corrected_curve_times_the_share_filled',
  'For two thousand seeded random runs the curve as shipped is the corrected one times the share that is filled, so it is too low by the share beta to the power of the step, whatever the losses are.'),
 ('random-first-step', 'correctness', M, 'test_steps_until_close_is_the_first_step_at_which_the_share_is_within_the_tolerance',
  'For five hundred seeded pairs of a beta and a tolerance the answer is the first step at which beta to the power of the step is within the tolerance, the step before is not, and it equals the answer by logarithms.'),
 ('random-spikes', 'correctness', M, 'test_the_practice_answer_equals_the_average_worked_out_from_scratch_for_every_step',
  'For one thousand seeded random runs and factors the practice answer finds exactly the steps found by working the weighted mean of the losses before each step out from scratch, and never the first step.'),
 ('simulated-run', 'evaluation', M, 'test_the_simulated_run_has_600_steps_of_a_loss_that_truly_falls_at_every_step',
  'The simulated run has 600 steps; its true loss falls at every step, from 2.49 to 0.77, while the loss a dashboard sees goes up at 298 of the 599 steps and is 0.122 away from the true one on average.'),
 ('simulated-highest-point', 'evaluation', M, 'test_as_shipped_the_curve_climbs_to_step_40_and_with_more_smoothing_to_step_185',
  'As shipped the curve has its highest point at step 40 with a beta of 0.9 and at step 185 with 0.99, having risen at 39 and at 49 of the first 49 steps, where the corrected curve and the true loss are highest at the first step.'),
 ('simulated-first-fifty', 'evaluation', M, 'test_over_the_first_50_steps_the_curve_as_shipped_is_far_from_the_true_loss',
  'Over the first 50 steps the curve as shipped is 0.428 away from the true loss on average and the corrected one 0.057; with a beta of 0.99, 1.820 and 0.076.'),
 ('simulated-a-third', 'evaluation', M, 'test_the_corrected_curve_is_a_third_as_far_from_the_true_loss_as_the_raw_loss',
  'Over all 600 steps the raw loss is 0.122 away from the true loss on average, the corrected curve 0.040, a third of that, and the curve as shipped 0.070.'),
 ('simulated-lag', 'evaluation', M, 'test_more_smoothing_is_not_better_because_the_curve_lags',
  'The corrected curve is 0.072, 0.043, 0.040, 0.058, 0.128, and 0.216 away from the true loss for betas from 0.5 to 0.99: with 0.99 it is further away than the raw loss, above a loss that falls.'),
 ('first-loss-start', 'evaluation', M, 'test_an_average_that_starts_at_the_first_loss_keeps_a_bad_first_loss_for_long',
  'An average that starts at the first loss gives it a weight of 31% after twelve steps, where the corrected one gives it 4%: with a first loss of 6.00 it is still at 3.30, and the corrected curve at 2.24.'),
 ('plain-window', 'evaluation', M, 'test_a_plain_mean_of_the_last_ten_losses_is_as_close_and_has_to_keep_them',
  'A plain mean of the last ten or twenty losses is 0.040 away from the true loss on the simulated run, as close as the corrected curve, and a mean of the last hundred 0.137.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_steps_of_the_lesson_in_numbers',
  'On the twelve steps of the lesson the curve as shipped rises at 11 steps, from 0.23 to 1.49, the corrected one goes from 2.31 to 2.08, and the curve from 0 is within 5% from step 29, or from step 299 with a beta of 0.99.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'smooth-loss-with-corrected-moving-average',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s training dashboard smooths the loss with a moving average so that one noisy batch does not move the curve. The average started at 0, so the curve started near 0 and climbed for dozens of steps while the loss was falling. An engineer saw a loss that rises from the first step on, and halved the learning rate twice.',
  'request': 'A worked Python example of one action: smoothed(losses, beta), a moving average divided by the share that real losses have filled, 1 minus beta to the power of the step, so that it is right from the first step; beside smoothed_shipped, what shipped, and steps_until_close, which counts how long the curve from 0 stays too low; with the exact output for twelve losses and one practice variation, spikes.',
  'inputs': [
   'LOSSES, written inline in solution.py: the loss of the first twelve steps of a run, with two decimals',
   'BETA, 0.9: the share of the old average that is kept at every step',
   'The practice variation adds a run in which one batch went badly, and a factor',
  ],
  'outputs': [
   'smoothed returns a new list with the corrected average after every step; it raises ValueError for a beta below 0, or of 1 or more',
   'python solution.py prints for each step the loss, the curve as shipped, the share that is filled, and the corrected curve, then that the shipped curve rises at 11 of 11 steps, from 0.23 to 1.49, while the loss falls from 2.31 to 1.90, that the corrected curve goes from 2.31 to 2.08, the step until which the curve from 0 is more than 5% too low for betas of 0.9 and 0.99, which is 29 and 299, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that step 7 has a loss of 5.20 against an average of 2.23 before it, that it is the only spike with a factor of 2, the six steps that the same test finds against the curve that starts at 0, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Every value of the corrected curve is the weighted mean of the losses so far, with the weight beta to the power of the age of a loss; after one step it is the first loss; a beta of 0 returns the losses; a beta of 1 or more, or below 0, is refused before any work; the functions return new lists and never modify their input',
   'steps_until_close refuses every input for which its loop would not end; what shipped is kept in the file, so that the two curves can be compared on the same losses',
   'Ordinary Python only: a running value updated in a loop, a list built by append, enumerate with start=1, the power operator, a chained comparison, raise ValueError, a while loop that counts, floats compared with a tolerance, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of twelve steps, the three lines about the two curves, the two lines about how long the difference lasts, and OK',
   'For two thousand seeded random runs every value equals a weighted mean written out in full, and the curve as shipped is the corrected one times the share that is filled',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; a version that walks the two lists side by side prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a simulated run of 600 steps whose true loss is known: the curve as shipped has its highest point at step 40, is 0.428 away from the true loss over the first 50 steps where the corrected curve is 0.057 away, and with a beta of 0.99 the corrected curve lags further from the true loss than the raw loss is',
  ],
 },
 'python': {'package': 'loss_average', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/losses.json', 'description': 'The losses and the beta exactly as solution.py defines them, the tolerance and the two betas of its output, and the run and the factor of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('losses.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every step the loss, the curve as shipped, the share that is filled, and the corrected curve, as text with a fixed number of decimals, then how often each curve rises, the step at which the curve from 0 is within 5% for two betas, and the spike and the false alarms of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LossAverageViz.jsx',
  'description': 'A short animation of the worked example, about thirty-five seconds in all. A chart shows the loss of the twelve steps as dots joined by a thin line, on a scale from 0 to 2.5. The losses appear first. Then the average as shipped is drawn in amber: it starts from a point at 0, is 0.23 after one step, and climbs at every step to 1.49, far below the losses. Under the chart, violet bars then rise step by step: the share of the average that real losses have filled, from 10% after one step to 72% after twelve. Then the corrected average is drawn in green, first its one value for step 1, which is the first loss, 2.31, and then the rest of the curve, which stays with the losses and ends at 2.08. A panel on the right holds the numbers of one step at a time, the loss, the average as shipped, the share, and the corrected value, and follows the curve that is being drawn. Lines at the bottom say that the shipped curve rises at 11 of 11 steps while the loss falls, where the corrected curve starts and ends, and that the curve from 0 is more than 5% too low until step 29 with a beta of 0.9 and until step 299 with 0.99. The last step marks step 7, where the practice variation has a loss of 5.20, above the scale, against an average of 2.23 before it. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/lossAverageModel.js, a JavaScript port of smoothed_shipped, smoothed, steps_until_close, and the practice answer\'s spikes that runs on python/fixtures/losses.json. tests/smooth-loss-with-corrected-moving-average-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port equals a weighted mean written out in full for five runs and refuses the betas and tolerances the Python functions refuse, that each curve is drawn step by step and nothing is said about a curve before it is complete, that the numbers in the panel are, step by step, the rows of the table solution.py prints, that the bars carry the shares of that table and each curve ends with its last value, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
