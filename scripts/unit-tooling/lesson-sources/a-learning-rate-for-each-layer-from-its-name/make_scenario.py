"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/a-learning-rate-for-each-layer-from-its-name')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_fourteen_names_from_the_input_to_the_output',
  'The input is fourteen names from the input to the output: one of the embeddings, one of each of twelve layers numbered from 0 to 11, and one of the classifier, with a base rate of 100 millionths and a decay of 0.8.'),
 ('python-constructs', 'correctness', L, 'test_a_part_of_a_name_is_a_whole_number_and_a_character_is_one_digit',
  'The character at place 14 of the name of layer 10 is a 1, and the third part of the name is the text 10; int reads a text as a whole number and raises ValueError for a text that is none; a power is written with two stars; and isdigit is true for a superscript two, which int cannot read, where isdecimal is the strict test.'),
 ('shipped-one-character', 'failure', L, 'test_what_shipped_reads_layers_10_and_11_as_layer_1',
  'depth_by_character reads layers 10 and 11 as layer 1, and layer 23 as layer 2; a name that is not known is given the depth of the classifier without a word.'),
 ('depth-of', 'correctness', L, 'test_depth_of_reads_the_third_part_of_the_name_as_a_whole_number',
  'depth_of gives the depths 0 to 13 for the fourteen names, reads the numbers 23 and 100 whole, and equals a depth found by a regular expression.'),
 ('depth-of-refuses', 'failure', L, 'test_depth_of_refuses_a_name_that_it_does_not_know',
  'depth_of raises ValueError for eight names that it does not know, with a message that names the parameter, and for three names of a layer whose third part is no whole number.'),
 ('rate', 'correctness', L, 'test_rate_is_the_base_rate_at_the_top_and_decay_times_less_for_every_step_down',
  'rate gives 100 at the top, 80 one step down, and 5.497558 for the embeddings; it equals a product made in a loop, and a parameter nearer the input has a lower rate.'),
 ('shipped-a-tenth', 'failure', L, 'test_as_shipped_two_layers_train_at_about_a_tenth_of_their_rate',
  'As shipped exactly two parameters have another rate than by the rule: layers 10 and 11 train at 8.59 millionths where it should be 64.00 and 80.00, which is 13 and 11 in 100 of their rate.'),
 ('rule-even-steps', 'correctness', L, 'test_by_the_rule_every_rate_is_decay_times_the_rate_above_and_as_shipped_it_is_not',
  'By the rule every rate is 0.8 times the rate above it and the rates rise from the input to the output; as shipped they fall from 51.20 to 8.59 between layer 9 and layer 10.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the name with its two rates made another way, in the order from the classifier down, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'The file has to be told how many layers there are: with LAYERS at 12, layer 23 of a larger model gets a rate of 1,164 millionths, more than eleven times the base rate; all embeddings share one rate; and a name of another model is refused.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the list of names.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the value it got, and writes nothing to stderr; as shipped the two names with their number in the second part have no layer.'),
 ('starter-catches-zero', 'failure', L, 'test_starter_check_catches_a_version_that_takes_layer_0_for_no_layer',
  'A version that tests the number itself takes layer 0 for no layer, passes the first three checks, and is caught by the last one.'),
 ('starter-catches-one-digit', 'failure', L, 'test_starter_check_catches_a_version_that_reads_one_digit',
  'A version that reads one digit of the part gives 1 for layer 10, and the second check catches it.'),
 ('starter-catches-every-digit', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_digit_of_the_name',
  'A version that takes every digit of the name gives 31 for decoder.layers.3.fc1.weight, and the third check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a while loop over the places of the parts, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-first-number', 'correctness', L, 'test_answer_gives_the_first_part_of_a_name_that_is_a_whole_number',
  'The answer gives 10, 0, 11, 3, 12, and None for the six names; a digit inside a word is no layer, of two numbers the first one counts, and layer 0 is a layer; equal to a regular expression for 24 names, and to the number that depth_of reads for the names of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the starter looks at the third part only.'),
 ('names-fixture', 'correctness', L, 'test_names_fixture_is_the_lesson_input',
  'names.json, which the animation runs on, holds exactly the names, the number of layers, the base rate, and the decay that solution.py defines, and the names of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each parameter from the classifier down with the character and the part that each way reads, its depth and its rate both ways, the layers that shipped wrong, and the practice variation as answered and as shipped.'),
 ('models-of-five-sizes', 'evaluation', M, 'test_the_models_have_6_10_12_24_and_48_layers',
  'The measurement runs on models of 6, 10, 12, 24, and 48 layers with the names of the worked example; the model of twelve layers is the one of the lesson.'),
 ('measured-oracle', 'correctness', M, 'test_the_depth_and_the_rate_of_the_lesson_are_the_ones_made_another_way',
  'For the fourteen names both depths equal the ones made another way, and the rate equals a product made in a loop.'),
 ('measured-misread', 'evaluation', M, 'test_what_shipped_is_right_up_to_ten_layers_and_wrong_for_every_layer_after_the_tenth',
  'What shipped misreads no layer in a model of 6 or 10 layers, 2 in one of 12, 14 in one of 24, and 38 in one of 48: every layer from number 10 on.'),
 ('measured-share', 'evaluation', M, 'test_a_misread_layer_trains_at_a_small_share_of_its_rate',
  'A misread layer trains at 13 in 100 of its rate at most; the top layer of 24 trains at less than 1 in 100 of its rate, and that of 48 at 1 in 10,000.'),
 ('measured-order', 'evaluation', M, 'test_by_the_rule_the_rates_rise_from_the_input_to_the_output_in_every_model',
  'By the rule the rates rise from the input to the output in every model, with a rate of its own for every depth; as shipped they do so only up to 10 layers, and the model of 24 layers is given a quarter of the rate that it should have, added over its parameters.'),
 ('measured-prefix', 'failure', M, 'test_a_prefix_in_front_of_the_names_gives_every_parameter_the_base_rate_as_shipped',
  'With a prefix in front of the names, as shipped all fourteen parameters are given the base rate without a word, and the rule refuses all fourteen.'),
 ('measured-decay', 'evaluation', M, 'test_the_decay_has_to_be_chosen_with_the_number_of_layers',
  'With a decay of 0.8 the embeddings train at 21, 5.5, 0.4, and 0.002 in 100 of the base rate for 6, 12, 24, and 48 layers; the table holds four decays.'),
 ('measured-practice', 'evaluation', M, 'test_the_practice_answer_finds_the_layer_in_four_ways_to_name_it',
  'On 1,000 seeded names in four ways of naming, 807 of them with a layer, the practice answer is right for all 1,000, the third part alone for 815, the first digit for 324, and every digit of the name for 557; the worked example reads 272 rightly, refuses 728, and gives no name a wrong depth.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'a-learning-rate-for-each-layer-from-its-name',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a model of twelve layers and gives the layers near the input a lower learning rate than the layers near the output, each 0.8 times the rate of the layer above it. The script that shipped read the number of a layer from one character of the name of a parameter, which was right for a model of six layers. In this one, layers 10 and 11 were read as layer 1, and the two layers that should have learned most trained at about a tenth of their rate.',
  'request': 'A worked Python example of one action: depth_of(name), which reads the number of a layer from the third part of the name of a parameter as a whole number and refuses a name that it does not know; with rate(depth), the base rate times the decay for every step down from the top; beside depth_by_character, which is what shipped; with the exact output for fourteen names and one practice variation that finds the number wherever it stands in a name.',
  'inputs': [
   'NAMES, LAYERS, BASE, and DECAY, written inline in solution.py: the names of fourteen parameters, twelve layers, a base rate of 100 millionths, and a decay of 0.8',
   'The practice variation has six names from three models, which name their layers in three ways',
  ],
  'outputs': [
   'depth_by_character and depth_of return a whole number from 0 for the embeddings to LAYERS + 1 for the classifier; rate returns a learning rate in millionths',
   'python solution.py prints each parameter from the classifier down with its rate as shipped and by the rule, then the two results, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each name with the number of its layer, the count of names with a layer, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is trained and none is called',
   'The number of a layer is the third part of the name, read as a whole number; a name that is not known raises ValueError with the name in the message; the classifier trains at the base rate; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same names',
   'Ordinary Python only: a list built in a loop with append and an f-string, a character of a text beside a part of it, split and int, startswith, raise ValueError, a power with two stars, reversed and join, zip over a list and its own tail, assert inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the fourteen rows, the two results, and OK',
   'Every depth equals one found by a regular expression and every rate equals a product made in a loop, for the lesson and for models of 6, 10, 12, 24, and 48 layers',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the five models: it misreads 0, 0, 2, 14, and 38 layers, every layer from number 10 on, and a misread layer trains at 13 in 100 of its rate at most',
  ],
 },
 'python': {'package': 'layer_rates', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/names.json', 'description': 'The names, the number of layers, the base rate, and the decay exactly as solution.py defines them, and the names of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('names.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each parameter from the classifier down with the character and the part that each way reads, its depth and its rate both ways, the layers that shipped wrong, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LayerRatesViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The fourteen names come in as rows, from the classifier at the top down to the embeddings. A red line appears under the character at place 14 of each layer name, and the bars of the rates as shipped grow: they fall to 8.59 for layers 11 and 10, in red, and jump back up to 51.20 for layer 9. Then a green frame appears around the third part of each name, and the bars by the rule grow, each 0.8 times the bar above it. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/layerRatesModel.js, a JavaScript port of depth_by_character, depth_of, and rate, and of the layer_of of the practice answer and of the practice file as shipped, that runs on python/fixtures/names.json. tests/a-learning-rate-for-each-layer-from-its-name-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for models of 6, 10, 12, 24, and 48 layers every depth equals one found by a regular expression and every rate a product made in a loop, that names that are not known are refused, and that for 600 seeded names the number of the layer is the one the name was built with. The test also asserts that the red line lies under the one character at place 14 and the green frame holds the whole part between two dots, with two signs for layers 11 and 10, that the bars have the lengths of the rates and the numbers behind them the rates that the Python output prints, that the two red bars are the two layers that the summary counts, that every bar of the rule is 0.8 times the bar above it, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
