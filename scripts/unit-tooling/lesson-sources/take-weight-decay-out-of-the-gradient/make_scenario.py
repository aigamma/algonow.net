"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/take-weight-decay-out-of-the-gradient')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_two_weights_of_one_size_and_the_usual_settings',
  'The settings are a learning rate of 0.01, a weight decay of 0.1, factors of 0.9 and 0.999 for the two averages, and a hundred steps; both weights start at 2.0, with gradients of 4.0 and 0.04; the share of a step of decay is a thousandth of the weight.'),
 ('python-constructs', 'correctness', L, 'test_a_power_a_root_and_a_dictionary_that_a_function_brings_up_to_date',
  'Two stars give a power and math.sqrt a root; the rest of a division by two tells every second step; a function changes the dictionary it was handed, and the caller sees it; numbers are printed with four decimals and as a percentage; and a function is handed over as a value.'),
 ('first-step', 'correctness', L, 'test_the_first_step_of_the_optimizer_is_the_learning_rate_whatever_the_gradient',
  'The first step of the optimizer is one learning rate for a gradient of any size, with the sign of the gradient, and nothing for no gradient; gradients a hundred times as large give the same steps.'),
 ('plain-run', 'correctness', L, 'test_without_decay_the_two_weights_move_alike_and_come_to_rest',
  'Without decay both weights stand at 1.9900, 1.9845, 1.9824, and 1.9824 after 1, 10, 50, and 100 steps, the same for both sizes of gradient to within a millionth.'),
 ('shipped-run', 'failure', L, 'test_as_shipped_the_weight_with_small_gradients_is_pulled_far_harder',
  'As shipped, the weight with large gradients stands at 1.9341 after 100 steps and the weight with small gradients at 1.1200; at the first step the decay cannot be seen at all.'),
 ('decoupled-run', 'correctness', L, 'test_taken_from_the_weight_the_decay_is_the_same_for_both',
  'With the decay taken from the weight, both weights stand at 1.9880, 1.9648, 1.8856, and 1.7936 after 1, 10, 50, and 100 steps; the first step is a thousandth of the weight and one learning rate.'),
 ('from-history', 'correctness', L, 'test_every_weight_is_the_one_that_the_whole_history_of_gradients_gives',
  'For both sizes of gradient and all three kinds of step, every one of the hundred weights equals the one found another way, with the two averages worked out again at each step from all the gradients so far.'),
 ('what-decay-took', 'failure', L, 'test_what_the_decay_took_in_a_hundred_steps',
  'In a hundred steps the decay took 0.0483 from the weight with large gradients and 0.8624 from the weight with small gradients as shipped, 17.8 times as much, and 0.1888 from each when it is taken from the weight; a thousandth at every step compounds to 0.1904.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'Under a gradient that never changes its sign every step is close to one learning rate: after fifty steps the weight stands at 1.5000 without decay, at 1.5007 as shipped, and at 1.4145 with the decay taken from the weight; and the share is the learning rate times the decay.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'train does not change the gradients, and every call builds a new list with averages that start at zero.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says a weight at its anchor was pulled by 0.0020, and writes nothing to stderr; as shipped, the anchor plays no part.'),
 ('starter-catches-no-pull', 'failure', L, 'test_starter_check_catches_a_version_that_never_pulls',
  'A version that never pulls is caught by the second check, with a weight above its anchor.'),
 ('starter-catches-abs', 'failure', L, 'test_starter_check_catches_a_version_that_pulls_downward_only',
  'A version that takes the size of the distance without its sign is caught by the third check, with a weight below its anchor that has to be pulled up.'),
 ('starter-catches-constant', 'failure', L, 'test_starter_check_catches_a_version_that_uses_the_starting_value_of_the_lesson',
  'A version that uses the starting value of the lesson whatever anchor is handed in passes the first three checks and is caught by the last, with an anchor of zero.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which works out the pull toward zero and takes the share of the anchor away from it, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-pull', 'correctness', L, 'test_answer_pulls_a_weight_toward_the_value_that_it_started_from',
  'pull is nothing at the anchor, positive above it, and negative below it; with an anchor of zero the run is that of the worked example; with the starting value as anchor the weight stands at 1.9840 after a hundred steps, above the 1.9824 of the run without decay, and equals the weights found from the whole history of gradients.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the settings and the adaptive_step of the worked solution, and the starter pulls toward zero.'),
 ('settings-fixture', 'correctness', L, 'test_settings_fixture_is_the_lesson_input',
  'settings.json, which the animation runs on, holds exactly the settings and the two sizes of gradient that solution.py defines, with the size of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each weight after every step without decay and with the decay both ways, rounded to six decimals, what the decay took from each weight, and the practice variation.'),
 ('random-gradients', 'correctness', M, 'test_random_gradients_give_the_weights_that_their_whole_history_gives',
  'For 300 seeded series of random gradients of three sizes and all three kinds of step, each of 18,909 weights equals the one that the whole history of gradients gives.'),
 ('scale-of-gradients', 'evaluation', M, 'test_gradients_a_thousand_times_as_large_change_nothing_but_what_shipped',
  'For 200 seeded series, gradients a thousand times as large change the last weight by less than a millionth without decay and with the decay taken from the weight, and by up to 0.21 as shipped.'),
 ('random-anchor', 'correctness', M, 'test_the_practice_answer_is_the_history_with_an_anchor',
  'For 100 seeded runs with random starts and anchors, the practice answer gives the weights that the whole history of gradients gives with that anchor.'),
 ('seven-sizes', 'evaluation', M, 'test_for_seven_sizes_of_gradient_what_the_decay_took_in_a_hundred_steps',
  'For gradients of seven sizes from 0.01 to 10, the decay took 0.8821, 0.8624, 0.7790, 0.4006, 0.1839, 0.0483, and 0.0195 in a hundred steps as shipped, and 0.1888 for every size when it is taken from the weight.'),
 ('random-signs', 'evaluation', M, 'test_with_signs_thrown_like_a_coin_the_picture_is_the_same',
  'With the sign of each gradient thrown like a coin, in 200 seeded series, the decay took 0.8785 on average from the weight with small gradients and 0.0470 from the one with large gradients as shipped, and 0.1902 from both when it is taken from the weight.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_two_weights_of_the_lesson_in_numbers',
  'For the two weights of the lesson after a hundred steps: 1.9824 without decay, 1.9341 and 1.1200 as shipped, and 1.7936 for both with the decay taken from the weight; as shares of the run without decay, 2.4, 43.5, and 9.5 percent.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'take-weight-decay-out-of-the-gradient',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes with an optimizer that divides every step by the size of the recent gradients. The training script added the weight decay to the gradient, as an older recipe does. So the decay was divided by the size of the gradients too: a weight with large gradients was hardly pulled toward zero, and a weight with small gradients was pulled about eighteen times as hard. Nothing failed, and the setting said 0.1 for every weight.',
  'request': 'A worked Python example of one action: step_decoupled(weight, gradient, state, step), which takes the decay from the weight itself beside the step of the optimizer for the gradient; with adaptive_step, the step of the optimizer from its two averages, step_plain, a step without decay, and train, which takes a hundred steps; beside step_shipped, what shipped; with the exact output for two weights and one practice variation, a decay toward the value that a weight started from.',
  'inputs': [
   'LR, DECAY, BETA1, BETA2, TINY, START, and STEPS, written inline in solution.py: the settings of the optimizer, the weight that both weights start from, and the number of steps',
   'GRADIENTS: the size of the gradient of each of the two weights, which changes its sign at every step',
   'The practice variation adds an anchor, the value that the decay pulls a weight toward, and SIZE, one size of gradient',
  ],
  'outputs': [
   'adaptive_step returns the step for one gradient and brings the two averages in state up to date; the three step functions return the weight after one step; train returns the list of weights after each step',
   'python solution.py prints, for each weight, where it stands after 1, 10, 50, and 100 steps without decay, with the decay in the gradient, and with the decay taken from the weight; what the decay took from each weight in 100 steps (0.0483 and 0.8624 as shipped, 0.1888 from each taken from the weight); and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that the weight stands at 1.7936 with a decay toward zero and at 1.9840 with a decay toward its starting value, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The three kinds of step share one adaptive_step, so that they differ in the decay and in nothing else; the two averages start at zero for every run and are corrected for that',
   'What shipped is kept in the file, and a run without decay beside it, so that what the decay took can be read off as a difference',
   'Ordinary Python only: constants in capitals, a dictionary that a function brings up to date, a power, math.sqrt, functions of one shape handed over as values, range with a start, the rest of a division, items of a dictionary, a pair kept in a dictionary, f-strings with decimals and a percentage, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the two tables, what the decay took, and OK',
   'Every weight equals the one found another way, with the two averages worked out again at every step from all the gradients so far, for the lesson and for 300 seeded series of random gradients',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured for seven sizes of gradient: in a hundred steps the decay takes from 0.8821 down to 0.0195 as shipped, and 0.1888 for every size when it is taken from the weight',
  ],
 },
 'python': {'package': 'decoupled_decay', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/settings.json', 'description': 'The settings and the two sizes of gradient exactly as solution.py defines them, with the size of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('settings.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each weight after every step without decay and with the decay both ways, rounded to six decimals, what the decay took from each weight, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/DecoupledDecayViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. A chart appears with the size of a weight upward, from 1.2 to 2.0, and a hundred steps to the right. A gray line is drawn from 2.0: without decay both weights go to 1.9824 within the first steps and stay there, and that value is written at the end of the line. Then a red line is drawn for the weight with large gradients as shipped, close under the gray one, ending at 1.9341, and a second red line for the weight with small gradients, which falls straight to 1.1200. Then one green line is drawn for the decay that is taken from the weight, which both weights follow to 1.7936. Each value is written when its line is whole. Lines at the bottom give what the decay took from each weight both ways and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/decoupledDecayModel.js, a JavaScript port of adaptive_step, the three kinds of step, train, and the practice answer\'s pull, that runs on python/fixtures/settings.json. tests/take-weight-decay-out-of-the-gradient-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port gives the weights that the whole history of gradients gives, that each of the four lines runs through the hundred weights of its run on one scale and in its color, that the lines are drawn one after the other and each value is written when its line is whole, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
