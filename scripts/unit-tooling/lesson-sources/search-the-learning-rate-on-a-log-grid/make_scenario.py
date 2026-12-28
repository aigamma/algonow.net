"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/search-the-learning-rate-on-a-log-grid')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_trials_of_twenty_steps_between_a_hundred_thousandth_and_one',
  'The input is six trials of twenty steps between 0.00001 and 1, and a loss with a steep direction and a shallow one that starts at 50.50; a rate above 0.02 makes the steep direction worse at every step.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  '.0e writes one digit and a power of ten; >8 puts a text at the right end of eight places and cuts nothing; index gives the first place of the least; and log10 and ten to a power undo each other.'),
 ('loss', 'correctness', L, 'test_loss_after_takes_steps_of_gradient_descent_in_a_steep_and_a_shallow_direction',
  'loss_after agrees with the closed form of the two directions for 300 seeded rates and numbers of steps: no step leaves the loss at its start, 0.01 solves the steep direction in one step, and above 0.02 every step makes it worse.'),
 ('equal-steps', 'failure', L, 'test_equal_steps_puts_the_rates_the_same_distance_apart',
  'As shipped the six rates are 0.199998 apart: five of them are above 0.1, and only three of the six powers of ten from the low end to the high get a trial.'),
 ('equal-factors', 'evaluation', L, 'test_equal_factors_puts_the_rates_the_same_factor_apart',
  'With the rule each rate is ten times the one before it and every power of ten gets one trial; for 200 seeded ranges and counts the first rate is the low end, the last the high end, and every rate the one before it times the same factor.'),
 ('shipped-blows-up', 'failure', L, 'test_as_shipped_five_of_six_trials_blow_up_and_the_best_rate_is_the_lowest',
  'As shipped five of six trials end above the loss at the start, each beyond ten to the power of fifty, and the best is the lowest rate, with a loss of 48.54.'),
 ('rule-finds', 'evaluation', L, 'test_with_the_rule_one_trial_lands_where_the_loss_falls_to_a_third_of_one',
  'With the rule four trials learn and two blow up; the best is at 0.01 with a loss of 0.33, less than a hundredth of the best loss of what shipped.'),
 ('tried', 'correctness', L, 'test_tried_gives_every_loss_the_lowest_with_its_rate_and_the_count_of_trials_above_the_start',
  'tried gives every loss, the lowest with its rate, and the count of trials above the start: a trial at the loss of the start is not above it, of equal losses the first rate is named, and no rates is an error.'),
 ('table', 'correctness', L, 'test_shown_and_row_write_the_table',
  'shown writes a loss with two decimals, or as a power of ten from a thousand on; row puts every text at the right end of eight places and does not cut a longer one.'),
 ('report', 'correctness', L, 'test_report_prints_two_lines_and_a_sentence_and_gives_the_best_back',
  'report prints the line of the rates, the line of the losses and the sentence under them, and gives the best loss, its rate and the count back.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the list of rates as it was, and each call of a grid gives a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about twenty rates in one power of ten, and writes nothing to stderr.'),
 ('starter-catches-no-power', 'failure', L, 'test_starter_check_catches_a_version_that_draws_the_power_and_does_not_raise_ten_to_it',
  'A version that gives the power back where the rate is meant draws a rate of -2.07, and is reported by the second check.'),
 ('starter-catches-wrong-power', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_rates_themselves_for_powers',
  'A version that raises ten to a number between the rates, and one that takes natural logarithms for powers of ten, draw rates outside the range and are reported by the second check.'),
 ('starter-catches-too-few', 'failure', L, 'test_starter_check_catches_a_version_that_draws_a_rate_too_few',
  'A version that draws nineteen rates is reported by the first check.'),
 ('starter-catches-mixed-logs', 'failure', L, 'test_starter_check_catches_a_version_that_mixes_two_kinds_of_logarithm',
  'A version that raises e to a power of ten, and one that draws from the two lowest powers alone, leave three powers of ten without a rate and are reported by the third check.'),
 ('starter-catches-part', 'failure', L, 'test_starter_check_catches_a_version_that_draws_from_a_part_of_the_range_or_mostly_from_one_end',
  'A version that draws from three powers of five is caught by the count of empty powers, and one that leans to the low end by the count of the fullest: each half of the third check is needed.'),
 ('high-end', 'correctness', L, 'test_a_rate_at_the_high_end_is_counted_in_the_highest_power_of_ten',
  'A rate that is exactly the high end is counted in the highest of the five powers of ten, and the file prints OK.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, with natural logarithms, with a factor raised to a random power, and with math.pow, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-draws', 'evaluation', L, 'test_answer_gives_every_power_of_ten_the_same_chance',
  'Of ten thousand rates of the answer about two thousand lie in each power of ten, where the draw that shipped puts 8,981 in the last; the twenty rates of the lesson fall 3, 3, 6, 3 and 5, and the best of them has a loss of 0.35.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with loss_after of the worked example.'),
 ('sweep-fixture', 'correctness', L, 'test_sweep_fixture_is_the_lesson_input',
  'python/fixtures/sweep.json is the range, the trials, the steps and the loss of the worked example and of both practice files, and the twenty random numbers that the seed of the practice gives.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the rates and the losses of both sweeps, the loss at forty one rates over the range, and the rates of both versions of the practice variation with their counts for each power of ten.'),
 ('seeded-problems', 'correctness', M, 'test_the_seeded_problems_are_200_small_fits_whose_scale_spans_nearly_three_powers_of_ten',
  'The seeded problems are 200 fits of three weights by gradient descent; in the first, a rate of 0.0001 takes the loss from 2.32 to 0.01 in thirty steps and a rate of 0.001 blows up.'),
 ('seeded-shipped', 'failure', M, 'test_with_equal_steps_the_best_trial_gets_the_loss_to_a_tenth_in_81_of_200_problems',
  'With six rates that are equal steps apart, the best trial gets the loss to a tenth of its start in 81 of 200 problems and to a half in 106, and 816 of the 1,200 trials end no lower than they began.'),
 ('seeded-rule', 'evaluation', M, 'test_with_equal_steps_in_the_power_of_ten_it_does_so_in_198_of_200_problems',
  'With six rates that are equal steps apart in the power of ten, the best trial gets the loss to a tenth in 198 of 200 problems and to a half in all, and 474 of the 1,200 trials end no lower than they began.'),
 ('seeded-which-wins', 'evaluation', M, 'test_the_grid_of_the_rule_finds_the_lower_loss_in_131_problems_and_the_grid_that_shipped_in_20',
  'The grid of the rule finds the lower loss in 131 problems, the grid that shipped in 20, and they find the same in 49.'),
 ('seeded-more-trials', 'evaluation', M, 'test_more_trials_do_not_repair_equal_steps',
  'With 3, 6, 11 and 16 trials equal steps reach a tenth in 70, 81, 90 and 102 problems, and equal steps in the power of ten in 135, 198, 198 and 198.'),
 ('seeded-one-power', 'evaluation', M, 'test_when_the_range_is_one_power_of_ten_the_two_grids_find_the_same',
  'When the range is from 0.1 to 1 and the best rate lies there, both grids reach a tenth in 198 of 200 problems; equal steps find the slightly lower loss in 28 and the rule in 4.'),
 ('seeded-practice', 'evaluation', M, 'test_rates_drawn_at_random_find_the_low_loss_in_996_of_1000_sweeps_when_the_power_is_what_is_drawn',
  'Of a thousand sweeps of twenty rates drawn at random, the draw of the power gets the loss under 1 in 996 and the draw that shipped in 277, with 18,035 of its 20,000 rates between 0.1 and 1.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed equal steps reach a tenth in 102 of 200 problems and equal steps in the power of ten in 196.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'search-the-learning-rate-on-a-log-grid',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Before a long fine-tune, Orbit tries six learning rates for twenty steps each, between 0.00001 and 1, and keeps the one with the lowest loss. The sweep that shipped put the six rates equal steps apart. Five of them landed between 0.2 and 1, where the loss blows up, and the sixth was the lowest rate of all, which hardly learns. So the sweep picked a rate that was a thousand times too low.',
  'request': 'A worked Python example of one action: place the trials of a learning-rate sweep equal steps apart in the power of ten, so that each rate is the one before it times the same factor. With the grid that shipped beside it, the exact output for six trials, and one practice variation that draws the rates at random.',
  'inputs': [
   'LOW, HIGH, TRIALS and STEPS, written inline in solution.py: six trials of twenty steps between 0.00001 and 1',
   'A stand-in for a fine-tune, as a plain function: gradient descent on a loss with a steep direction and a shallow one, which starts at 50.50',
   'No files and no network: a sweep is a list of rates',
  ],
  'outputs': [
   'equal_steps returns rates that are equal steps apart; equal_factors rates that are equal steps apart in the power of ten; tried the loss of every rate, the lowest with its rate, and the count of trials that ended above the start',
   'python solution.py prints both sweeps as a table of rates and losses, with the count of trials above the start and the best loss and rate under each, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints how the twenty rates fall into the five powers of ten, the best loss with its rate, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The first rate of a grid is the low end and the last is the high end; with the rule the steps are equal in the logarithm to base ten; the list of rates that a function is given is not changed',
   'What shipped is in the file as equal_steps, on the same range',
   'Ordinary Python only: math.log10 and ten to a power, range and a place that runs from 0 to 1, a loop with -=, .0e and .2f and a width in an f-string, min and index, four values as one result, math.isclose, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: a best loss of 48.54 at 1e-05 as shipped, and of 0.33 at 1e-02 with the rule',
   'For any range and count the grid of the rule begins at the low end, ends at the high end, and every rate is the one before it times the same factor',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for eight wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 200 seeded fits whose best rate is not known to a power of ten, six trials get the loss to a tenth of its start in 81 problems as shipped and in 198 with the rule; the limits are measured too: the grid that shipped finds the lower loss in 20 problems, and over a single power of ten the two grids reach a tenth equally often',
  ],
 },
 'python': {'package': 'log_grid', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/sweep.json', 'description': 'The range, the trials, the steps and the two directions of the loss exactly as the files define them, the number of points of the curve, and the twenty random numbers that the seed of the practice variation gives; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('sweep.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The rates and the losses of both sweeps with the best of each and the count of trials above the start, the loss at forty one rates over the range, and for both versions of the practice variation the twenty rates, their counts for each power of ten and the best of them, all derived from the Python files and kept to nine digits; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LogGridViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Dots draw the loss after twenty steps at every learning rate, on an axis of powers of ten: nearly flat at the left, down to a quarter near 0.02, and off the chart to the right of it. Six red squares are the trials as shipped, one at the far left and five crowded into the last power of ten; six green squares are the trials of the rule, one at every mark of the axis, and the fourth lands at a loss of 0.33. A white mark shows the lowest point of the curve, and amber marks the twenty rates of the practice variation. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/logGridModel.js, a JavaScript port of loss_after, equal_steps, equal_factors, and tried, and of both versions of drawn of the practice variation on the random numbers that Python drew, that really computes on python/fixtures/sweep.json. tests/search-the-learning-rate-on-a-log-grid-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded ranges, and checks what is drawn at every sampled moment.',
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
