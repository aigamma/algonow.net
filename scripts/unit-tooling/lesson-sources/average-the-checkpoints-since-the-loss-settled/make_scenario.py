"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/average-the-checkpoints-since-the-loss-settled')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_checkpoints_of_one_seeded_run_and_sixteen_rows',
  'The twelve inline checkpoints are run 85 of the hundred seeded runs of the measurement, to two decimals, and the sixteen rows are seeded rows of the same world, nine of them urgent; the loss falls over four checkpoints and then wanders.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'zip with a star gives the columns of a list of lists; a plain zip stops at the shortest list and zip with strict=True raises ValueError; enumerate over a zip takes a pair apart in the line of the loop; the formats print what the page shows.'),
 ('loss', 'correctness', L, 'test_loss_is_the_mean_of_minus_the_log_of_the_chance_of_each_right_answer',
  'loss gives the logarithm of two for weights of zero, the hand-computed values for single rows, and for every checkpoint the value of a loss written another way, to twelve places.'),
 ('average', 'correctness', L, 'test_average_is_the_mean_number_by_number',
  'average returns the mean of each column as a new list, the same numbers for one checkpoint, and raises ValueError for checkpoints of different lengths; the trace on the page (columns, sums, and means of three checkpoints) is what the function does.'),
 ('shipped-worse-than-last', 'failure', L, 'test_as_shipped_the_average_of_all_is_worse_than_the_last_checkpoint',
  'As shipped the average of all twelve checkpoints is the point 0.8167, -0.9125 with a loss of 0.4286, 24.9 percent higher than the last checkpoint with 0.3432.'),
 ('settled', 'correctness', L, 'test_settled_is_the_first_place_within_the_share_of_the_lowest',
  'settled returns the first place whose loss is within the share of the lowest: a loss of exactly the limit counts, a later higher loss does not move the place, and for the lesson the place is the fifth checkpoint for every share from 5 to 36 percent; the limit is 0.359.'),
 ('since-settled', 'correctness', L, 'test_since_settled_averages_from_the_fifth_checkpoint',
  'since_settled returns the average of checkpoints 5 to 12, the point 2.23625, -1.63375 with a loss of 0.3227, and the place 4; with a share so large that every checkpoint has settled it returns what shipped.'),
 ('better-than-every-single', 'correctness', L, 'test_the_average_since_settled_is_lower_than_every_single_checkpoint',
  'The average since the loss settled has a lower loss than every single checkpoint (the best single one is the sixth with 0.3268) and is 6.0 percent under the last; with the third checkpoint in the average it is no longer better than the best single one.'),
 ('average-another-way', 'correctness', L, 'test_average_agrees_with_one_made_another_way',
  'For 200 seeded sets of one to nine checkpoints with one to six numbers each, average agrees to twelve places with a mean made place by place without zip.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the checkpoints, the rows, and the losses as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the first two checks pass, since by halves the mean of one and of two checkpoints is right.'),
 ('starter-catches-no-first', 'failure', L, 'test_starter_check_catches_a_version_that_has_no_first_checkpoint',
  'A version without the two lines for the first checkpoint is caught by the first check: the mean of one checkpoint comes out as an empty list.'),
 ('starter-catches-newest', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_newest_checkpoint_for_the_mean_of_two',
  'A version that divides by the count is caught by the second check: the mean of two checkpoints lies halfway between them.'),
 ('starter-catches-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_changes_the_mean_it_was_given',
  'A version that changes the list it was handed is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which multiplies the mean by the count, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-running-mean', 'correctness', L, 'test_answer_keeps_the_mean_up_to_date_so_that_every_checkpoint_counts_the_same',
  'The answer returns a copy of the first checkpoint, the midpoint of two, and the mean of three, and leaves the mean it was given alone; kept up to date over checkpoints 5 to 12 it gives the average of the worked example, and for 100 seeded sets of checkpoints the average of all of them at once.'),
 ('answer-by-halves', 'correctness', L, 'test_by_halves_the_newest_checkpoint_counts_for_a_half',
  'By halves the newest of four checkpoints counts for a half and the oldest for an eighth; over checkpoints 5 to 12 the point is 2.2944, -1.8511 with a loss of 0.3257, between the last checkpoint and the average.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the checkpoints, the rows, the loss, and the average of the worked example.'),
 ('run-fixture', 'correctness', L, 'test_run_fixture_is_the_lesson_input',
  'run.json, which the animation averages, holds exactly the share, the checkpoints, and the rows that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every checkpoint with its loss, the last one, the average of all, the lowest loss and the limit, the place at which the loss settled, the average since then, the best single checkpoint, and the two ways of the practice variation.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_100_seeded_runs_of_240_steps_with_12_checkpoints_each',
  'The seeded world is 100 runs of 240 steps with 12 checkpoints each and 1,200 held-out rows; the true weights have a loss of 0.3244 there and the last checkpoint 0.3484 in the mean; on the held-out rows the run of the page reads 0.3361 for the last checkpoint, 0.4072 for the average of all, and 0.3230 for the average since the fifth.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_average_of_all_is_worse_than_the_last_checkpoint_in_83_runs',
  'The average of every checkpoint has 0.3851 in the mean, 10.5 percent over the last checkpoint, and is worse than it in 83 of 100 runs.'),
 ('seeded-rule', 'evaluation', M, 'test_the_average_since_the_loss_settled_beats_the_last_checkpoint_in_78_runs',
  'The average since the loss settled has 0.3300 in the mean, is better than the last checkpoint in 78 runs and than the average of all in 99, removes 76.8 percent of what the last checkpoint is above the true weights, and brings the spread between runs from 0.0260 to 0.0066.'),
 ('seeded-best-single', 'evaluation', M, 'test_against_the_best_single_checkpoint_the_average_is_ahead_in_84_runs',
  'Against the checkpoint that is best on 200 validation rows (0.3390) the average is ahead in 84 runs; against the checkpoint that is best on the held-out rows themselves (0.3261), which nobody can pick, in 20.'),
 ('seeded-what-goes-in', 'evaluation', M, 'test_what_goes_into_the_average',
  'With shares of 5 to 50 percent the mean stays between 0.3300 and 0.3315; a fixed number of the last checkpoints gets better up to ten and jumps to 0.3851 with all twelve; the last eight steps in a row give 0.3405 where eight checkpoints twenty steps apart give 0.3303.'),
 ('seeded-decay', 'failure', M, 'test_with_a_learning_rate_that_falls_to_zero_the_last_checkpoint_is_as_good',
  'With a learning rate that falls to zero the last checkpoint has 0.3335 and the average since the loss settled 0.3358: the average is ahead in 26 of 100 runs.'),
 ('seeded-six-weights', 'evaluation', M, 'test_a_classifier_with_six_weights',
  'With six weights the average of all is worse than the last checkpoint in 88 runs (0.4507 against 0.3911), the average since the loss settled better in 82 (0.3629), and ahead of the best on validation (0.3667) in 59.'),
 ('seeded-two-runs', 'failure', M, 'test_the_average_of_two_runs_is_no_model',
  'For a model with one hidden number, 13 of 20 pairs of runs end in mirror images, and the average of such a pair has a loss of 0.6915, next to the logarithm of two; the 7 other pairs average to 0.3288.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'average-the-checkpoints-since-the-loss-settled',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a small classifier that marks support tickets as urgent, and saves a checkpoint every twenty steps. The steps are noisy, so the last checkpoints wander around the best weights, and the one that happens to be last ships. Someone averaged every checkpoint in the folder; the average came out worse than the last checkpoint, and the idea was dropped. The first checkpoints had been saved while the loss was still falling, far from where the run ended, and they pulled the average back toward the start.',
  'request': 'A worked Python example of one action: since_settled, which averages the checkpoints of one run number by number from the first checkpoint whose loss is within a share of the lowest loss of the run, beside as_shipped, which averages every checkpoint; with loss, average, and settled, the exact output for twelve checkpoints and sixteen rows, and one practice variation that keeps the average up to date with a mean and a count.',
  'inputs': [
   'WITHIN, CHECKPOINTS, and ROWS, written inline in solution.py: the share of the lowest loss that counts as settled, twelve checkpoints of one run with the two weights of the classifier, and sixteen rows that the run never trained on, each with two features and the right answer',
   'The checkpoints are given; no model is trained in the lesson file. The practice variation has the same checkpoints and rows',
  ],
  'outputs': [
   'loss returns the mean loss of a checkpoint on rows; average returns the mean of checkpoints number by number; settled returns the place at which the loss settled; since_settled returns the average since that place, and the place',
   'python solution.py prints the loss of every checkpoint, the loss of the last one, of the average of all, and of the average since the loss settled, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the average kept up to date over checkpoints 5 to 12, the point by halves, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The classifier has two weights, so that a checkpoint can be drawn as a point; the checkpoints are one seeded run of a made-up world, and its sixteen rows were chosen so that they say what 1,200 held-out rows say',
   'What shipped is kept in the file, so that both averages can be made from the same checkpoints',
   'Ordinary Python only: a list of lists, zip with a star for its columns and strict=True, sum and len for a mean, min and a while loop that walks to a place, a slice from a place to the end, two values from one function, enumerate over a zip with a pair taken apart in the line of the loop, try and except, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of twelve losses, the four result lines, and OK',
   'The average equals one made another way on seeded sets of checkpoints; the place at which the loss settled is right to its edge',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 100 seeded runs the average of all is worse than the last checkpoint in 83 and the average since the loss settled better in 78; the limits are measured too: with a learning rate that falls to zero the average is ahead in 26 runs only, and the average of two runs of a model with a hidden number is no model',
  ],
 },
 'python': {'package': 'settled_average', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/run.json', 'description': 'The share that counts as settled, the twelve checkpoints, and the sixteen rows exactly as the files define them; the animation averages this copy and a Python test pins it to the files.', 'sha256': sha('run.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every checkpoint with its loss, the last one, the average of all, the lowest loss and the limit, the place at which the loss settled, the average since then, the best single checkpoint, and the two ways of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SettledAverageViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two pictures show the plane of the two weights, with rings of equal loss on the sixteen rows around the lowest point: the whole run on the left, and on the right a close-up of the small frame that holds the checkpoints since the loss settled. The twelve checkpoints appear one after another, joined by a thin line, and a row under the pictures gives the number and the loss of each. A circle marks the last checkpoint. The average of all twelve appears as a red point outside the small frame, pulled toward the start of the run. A green mark in the row of losses shows where the loss settled, and the four checkpoints of the fall turn hollow. The average since then appears as a green point in the middle of the other eight, inside the smallest ring. The practice variation adds an amber point for the mean by halves and an amber circle around the average. Lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/settledAverageModel.js, a JavaScript port of loss, average, as_shipped, settled, and since_settled, and of the update, by_halves, and kept_up_to_date of the practice answer, that really averages python/fixtures/run.json. tests/average-the-checkpoints-since-the-loss-settled-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, for 200 seeded sets of checkpoints, that the average equals one made another way in the test and that a mean and a count give the same average; four other runs, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every point of a ring has the loss of its level, by a loss written another way, and that the rings are drawn where the loss has that level; that every checkpoint stands where a view worked out in the test puts it; that the average of all lies outside the small frame and the average since the loss settled inside the smallest ring, where no single checkpoint is; that the steps come in order; and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
