"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/stop-the-run-on-a-loss-that-is-not-a-number')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_losses_of_which_the_last_six_are_not_a_number',
  'The input is twelve losses: six numbers that fall from 2.31 to 1.09, far under the limit of 10, and then six times NaN.'),
 ('python-constructs', 'correctness', L, 'test_a_comparison_with_nan_is_false_and_isfinite_says_so',
  'No comparison with NaN is true and NaN is not equal to itself; math.isfinite is False for NaN and for both infinities; infinity minus infinity and zero times infinity are NaN; or stops at the first True and not binds before or; and a NaN prints as nan in a format with two decimals.'),
 ('shipped-never-fires', 'failure', L, 'test_what_shipped_never_says_stop_for_a_loss_that_is_not_a_number',
  'over_limit is False for NaN with every limit, also with a limit of minus infinity, so first_bad with what shipped gives None for the twelve losses and for fifty losses that are all NaN.'),
 ('is-bad', 'correctness', L, 'test_is_bad_asks_first_whether_the_loss_is_a_finite_number',
  'is_bad is True for NaN, for both infinities, and for a loss over the limit, and False for a loss on the limit, equal to a decision made another way for thirteen values and four limits.'),
 ('first-bad', 'correctness', L, 'test_first_bad_gives_the_first_step_counted_from_one',
  'first_bad gives step 7 for the twelve losses, None where no loss is bad and for no losses, the first of two bad steps, and uses the function that is handed in, with the loss and the limit; equal to one made another way.'),
 ('last-good', 'correctness', L, 'test_last_good_gives_the_step_before_the_first_bad_loss',
  'last_good gives step 6, whose loss is 1.09, the last step where no loss is bad, and None where the first loss is bad already or there are no losses.'),
 ('checks-agree-on-numbers', 'correctness', L, 'test_both_checks_agree_on_every_loss_that_is_a_number',
  'For every loss that is a finite number the rule and what shipped give the same answer, and a loss that doubles from step to step is stopped by both at the same step.'),
 ('infinities', 'correctness', L, 'test_infinity_is_over_the_limit_and_minus_infinity_is_caught_by_the_rule_only',
  'A loss of infinity is over the limit, so both checks stop; a loss of minus infinity is under every limit, and only the rule stops.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the row made another way: go on and go on for the six numbers, and go on and stop for the six losses that are not a number, with the two result lines after it.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'The rule stops at one bad batch, also when the losses after it are numbers again, and does not say what made a loss bad; a loss that doubles under the limit passes, and so does a loss far under zero.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the list of losses.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the step that best gave, and writes nothing to stderr; as shipped min keeps a NaN that comes first, and passes over one that comes later.'),
 ('starter-catches-first-left-out', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_first_loss_out',
  'A version that leaves the first loss out and counts the steps from there is caught by the first check.'),
 ('starter-catches-nan-only', 'failure', L, 'test_starter_check_catches_a_version_that_passes_over_nan_only',
  'A version that passes over NaN only takes a loss of minus infinity for the lowest, and the second check catches it.'),
 ('starter-catches-zero-for-none', 'failure', L, 'test_starter_check_catches_a_version_that_gives_zero_where_no_loss_is_finite',
  'A version that gives 0 where no loss is finite is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which collects pairs of a finite loss and its step and takes the lowest pair, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-best', 'correctness', L, 'test_answer_gives_the_step_of_the_lowest_loss_among_the_finite_ones',
  'The answer gives step 5 for the six losses, None for no losses and where no loss is finite, the earlier of two equal losses, and passes over both infinities; equal to one made another way for 200 seeded lists.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the NaN of the worked example, and the starter asks min for the lowest loss.'),
 ('losses-fixture', 'correctness', L, 'test_losses_fixture_is_the_lesson_input',
  'losses.json, which the animation runs on, holds exactly the losses and the limit that solution.py defines and the losses of the practice file, with every NaN written as the text nan.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each step with its loss and what both checks say, what three comparisons with NaN give, where each check stops, the checkpoint that is kept, and the practice variation as answered and as shipped.'),
 ('simulated-runs', 'evaluation', M, 'test_the_runs_are_1000_seeded_runs_of_three_kinds',
  'The measurement is 1,000 seeded runs of 200 steps each: 542 stay healthy, in 327 a bad batch makes the loss NaN in one step, and in 131 the loss doubles with every step.'),
 ('simulated-oracle', 'correctness', M, 'test_the_rule_is_the_one_made_another_way_on_every_run',
  'On every one of the 1,000 runs the first bad step by the rule equals the one made another way.'),
 ('simulated-shipped', 'evaluation', M, 'test_what_shipped_never_stops_a_run_whose_loss_is_not_a_number',
  'As shipped none of the 327 runs with a NaN is stopped, and 35,164 steps run on a loss that is not a number: 107.5 a run.'),
 ('simulated-rule', 'evaluation', M, 'test_the_rule_stops_every_such_run_at_its_first_bad_step_and_no_healthy_run',
  'The rule stops all 327 runs at their first NaN; in 2 of them that is step 1, with no checkpoint to keep. Neither check stops any of the 542 healthy runs.'),
 ('simulated-growing', 'evaluation', M, 'test_a_loss_that_grows_stops_both_checks_at_the_same_step',
  'A loss that doubles with every step is stopped by both checks at the same step in 129 of 131 runs; in 2 it began to grow in the last step and is not over the limit yet.'),
 ('simulated-min-sorted', 'evaluation', M, 'test_one_nan_hides_from_min_and_takes_the_order_out_of_sorted',
  'Of 1,000 seeded lists of twenty losses with one NaN, min gives the NaN in the 52 that begin with it, sorted leaves the numbers in order in 701, the mean is NaN in all 1,000, and a running average that takes the NaN in is NaN from there to the end; the practice answer finds the lowest loss in all 1,000.'),
 ('simulated-turned-around', 'evaluation', M, 'test_the_comparison_turned_around_stops_on_nan_and_lets_minus_infinity_pass',
  'The comparison turned around, stop unless the loss is at most the limit, stops where the rule stops on all 1,000 runs, and lets a loss of minus infinity pass.'),
 ('simulated-clipping', 'evaluation', M, 'test_clipping_a_gradient_does_not_take_a_nan_out_of_it',
  'Clipping by the global norm brings 1,000 of 1,000 huge gradients down to a length of at most 1, and leaves the NaN in 1,000 of 1,000 gradients that have one: their length is NaN, and the weight is NaN after the update.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'stop-the-run-on-a-loss-that-is-not-a-number',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s fine-tuning loop has a check: stop when the loss is over 10. At step 7 a bad batch made the loss NaN, the float that stands for "not a number". The check asked whether NaN is over 10, the answer was False, and the run went on. From then on every weight and every loss was NaN, and the run burned its hours for nothing.',
  'request': 'A worked Python example of one action: is_bad(loss, limit), which asks first whether a loss is a finite number and only then whether it is over the limit, with first_bad, which gives the first step with a bad loss for whatever check is handed in, and last_good, which gives the step whose checkpoint is kept; beside over_limit, which is what shipped; with the exact output for twelve losses and one practice variation, which finds the lowest loss among the finite ones.',
  'inputs': [
   'LOSSES and LIMIT, written inline in solution.py: the loss after each of twelve steps, of which the last six are NaN, and the limit of 10',
   'The practice variation has six losses of a run that was started again, of which the first is NaN',
  ],
  'outputs': [
   'over_limit and is_bad return True or False; first_bad and last_good return a step counted from 1, or None',
   'python solution.py prints what three comparisons with NaN give, then each step with its loss and what both checks say, then where each of them stops, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the six losses, the lowest one with its step, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'A loss is bad when it is NaN, when it is plus or minus infinity, or when it is over the limit; a loss on the limit is not bad; steps are counted from 1; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two checks can be compared on the same losses',
   'Ordinary Python only: float of nan, comparisons with it, math.isfinite, not and or in one condition, enumerate with a start, None for nothing found and is None, a function handed over as a value, a conditional expression, a format in an f-string, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the three comparisons, the twelve rows, the two results, and OK',
   'Every decision equals one made another way, in which NaN is found as the one number that is not equal to itself, for the lesson and for 1,000 seeded runs',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded runs: it stops none of the 327 runs whose loss turns NaN, and 35,164 steps run on such a loss, where the rule stops all 327 at their first NaN and no healthy run',
  ],
 },
 'python': {'package': 'finite_loss', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/losses.json', 'description': 'The losses and the limit exactly as solution.py defines them, and the losses of the practice file, with NaN written as the text nan because JSON has no NaN; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('losses.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each step with its loss and what both checks say, what three comparisons with NaN give, where each check stops, the checkpoint that is kept, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FiniteLossViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. At the top is a number line from 0 to 12 with the limit at 10. Six losses get a mark on it, far to the left of the limit. Then the loss of step 7 is NaN, and a line says that it has no place on the number line: it is not over 10, not under 10, and not equal to itself. Below, a column for each step shows its loss and what each check says. As shipped, the run goes on to step 12, with red squares for the six steps that run on a loss that is not a number. By the rule, the run stops at step 7, the steps after it are not run, and a frame marks the loss of step 6, whose checkpoint is kept. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/finiteLossModel.js, a JavaScript port of over_limit, is_bad, first_bad, and last_good, and of the best of the practice answer and of the practice file as shipped, that runs on python/fixtures/losses.json. tests/stop-the-run-on-a-loss-that-is-not-a-number-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every function equals one made another way for twelve values with four limits and for 300 seeded lists with NaN and infinities in them. The test also asserts that the six losses that are numbers have a mark at their place on the number line and a loss that is not a number has none, that the limit stands at 10, that every step has a column with its loss, that the squares of the check that shipped are red for exactly the steps that the summary counts, that by the rule the green square and the word stop stand at step 7 with a dash for each step after it, that the frame is around the loss of step 6 and of no other step, that no check answers before its loss is shown, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
