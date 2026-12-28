import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/weight-decay-groups-by-parameter-shape')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_named_shapes',
  'The input is twelve named shapes, tuples of positive whole numbers: four matrices, five biases, and three normalization weights, 71,584 values in all; the old list is bias and LayerNorm.weight; the run has a rate of 0.0003, a decay of 0.1, and 20,000 steps.'),
 ('by-shape', 'correctness', L, 'test_by_shape_the_matrices_get_decay_and_nothing_else_does',
  'split_by_shape puts the four matrices in the group with decay and the other eight in the group without, and equals a split written as a stable sort.'),
 ('shipped-by-name', 'failure', L, 'test_what_shipped_decays_the_three_normalization_weights',
  'split_by_name with the old list spares the five biases and decays the other seven, among them the three normalization weights, and equals one search with a regular expression.'),
 ('matched-count', 'correctness', L, 'test_a_piece_that_is_in_no_name_is_counted_as_zero',
  'matched gives 5 for bias and 0 for LayerNorm.weight, minds capital letters, and finds an empty piece in every name; with no pieces everything is decayed.'),
 ('dimensions-decide', 'correctness', L, 'test_the_number_of_dimensions_decides_and_not_the_name_or_the_size',
  'A matrix called bias gets decay, a vector called weight and a single number get none, and shapes of three and four dimensions get decay, whatever their sizes.'),
 ('order-kept', 'correctness', L, 'test_the_groups_keep_the_order_of_the_model',
  'Both groups of both rules list their names in the order of the model.'),
 ('exactly-once', 'correctness', L, 'test_both_splits_put_every_parameter_in_exactly_one_group',
  'check_groups accepts the groups of both rules, three groups that cover the model, and an empty model.'),
 ('grouping-refused', 'failure', L, 'test_a_grouping_that_misses_or_doubles_a_parameter_is_refused',
  'check_groups raises ValueError for a parameter that is in the groups 0, 2, or 3 times, also when it is listed twice in one group, with a message that names it and the number, and names the first such parameter in the order of the model.'),
 ('pull-of-decay', 'correctness', L, 'test_what_decay_alone_leaves_of_a_weight',
  'kept gives 0.5488 for 20,000 steps at a rate of 0.0003 and a decay of 0.1, which prints as 55%, equals the multiplication done step after step, and is 1 for no steps, no decay, or no rate.'),
 ('shape-is-a-tuple', 'correctness', L, 'test_a_shape_is_a_tuple_and_python_prints_a_tuple_of_one_with_a_comma',
  'A tuple of one prints with a comma and without it is a plain number; math.prod gives 32,000 for (1000, 32) and 1 for an empty shape; and a tuple cannot be padded by a format until it is turned into text.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the parameters, their order, the old list, or the groups it is given.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that says embed.weight has to be in the group without decay, and writes nothing to stderr.'),
 ('starter-catches-dropped', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_embeddings_out_of_both_groups',
  'A version that removes the embeddings from the decayed group and puts them nowhere is caught by the first check.'),
 ('starter-catches-doubled', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_embeddings_in_both_groups',
  'A version that adds the embeddings to the group without decay and leaves them in the other is caught by the second check, with the message of check_groups: in the groups 2 times.'),
 ('starter-catches-by-size', 'failure', L, 'test_starter_check_catches_a_version_that_goes_by_the_size_of_the_table',
  'A version that spares every matrix of 1000 rows takes the decay off the head as well, and is caught by the third check.'),
 ('moving-version-reaches-output', 'correctness', L, 'test_a_version_that_moves_the_name_after_the_split_also_prints_the_expected_output',
  'A version written another way, which splits by shape and then moves the names that start with embed., makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-spares-embeddings', 'correctness', L, 'test_answer_spares_the_embeddings_and_nothing_else',
  'The answer gives decay to the three other matrices and no decay to the other nine parameters, and spares only a name that starts with embed. and its dot: not embedding.weight, and not h.0.embed.weight.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s parameters, split_by_shape, and check_groups unchanged.'),
 ('parameters-fixture', 'correctness', L, 'test_parameters_fixture_is_the_lesson_input',
  'parameters.json, which the animation runs on, holds exactly the parameters, the old list, and the settings that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: what each piece of the old list matched, for every parameter its shape as Python prints it, its dimensions and values, and its group under the old list, the shape rule, and the practice answer, the sizes of the groups, the parameters decayed by mistake, what decay leaves, and the refusal message.'),
 ('random-models-by-shape', 'correctness', M, 'test_random_models_split_by_shape_into_two_groups_that_hold_every_parameter_once',
  'On five hundred seeded random models with shapes of zero to four dimensions, split_by_shape equals the split written as a sort, decays exactly the shapes of two or more dimensions, and passes check_groups.'),
 ('random-models-by-name', 'correctness', M, 'test_the_rule_by_name_equals_one_search_for_any_of_the_pieces',
  'On five hundred seeded random models and six lists of pieces, split_by_name equals one search with a regular expression and matched equals a count by str.find; the old list and the shape rule disagree on more than nine in ten of these models.'),
 ('random-broken-groupings', 'failure', M, 'test_the_check_names_the_first_parameter_that_is_not_in_exactly_one_group',
  'On five hundred seeded random models with names removed from or added to their groups, check_groups raises exactly when a count of the names says it must, and names the first parameter and how often it was found.'),
 ('random-models-practice', 'correctness', M, 'test_the_practice_answer_takes_only_the_embeddings_out_of_the_decayed_group',
  'On five hundred seeded random models the practice answer differs from the shape rule only for matrices whose name starts with embed., keeps the order of the model, and passes check_groups.'),
 ('seven-against-four', 'evaluation', M, 'test_the_old_list_decays_seven_parameters_where_the_shape_rule_decays_four',
  'The old list decays seven parameters where the shape rule decays four; the three it gets wrong are the normalization weights, 96 values of 71,584, and it spares nothing that the shape rule decays.'),
 ('piece-in-no-name', 'evaluation', M, 'test_one_piece_of_the_old_list_is_in_no_name_of_this_model',
  'The piece bias is in 5 names of the model and the piece LayerNorm.weight is in none.'),
 ('three-namings', 'evaluation', M, 'test_the_same_model_named_three_ways',
  'With the same shapes under three ways of naming the normalization layers, the old list gives the right groups for the LayerNorm naming only, and the shape rule gives four and eight for all three.'),
 ('longer-list', 'evaluation', M, 'test_a_longer_list_fixes_this_model_and_not_the_next',
  'With ln_ added, the list gives the groups of the shape rule on this model, and misses the normalization weights again on a model that names them norm1.'),
 ('match-by-accident', 'evaluation', M, 'test_a_name_can_also_match_by_accident',
  'A matrix called h.0.rel_bias.weight loses its decay under the old list, because its name contains bias, and keeps it under the shape rule.'),
 ('pull-depends-on-run', 'evaluation', M, 'test_the_pull_of_decay_depends_on_the_rate_the_decay_and_the_steps',
  'Decay alone leaves 0.5488 of a weight after 20,000 steps at a rate of 0.0003 and a decay of 0.1, 0.7408 after 10,000, and 0.9960 after 20,000 at a rate of 0.00002 and a decay of 0.01; each equals taking rate times decay of the weight away at every step.'),
 ('embeddings-are-matrices', 'evaluation', M, 'test_the_embeddings_are_matrices_so_the_shape_rule_decays_them',
  'The shape rule decays the embeddings, which have the shape of the head; the practice rule spares them, 3 and 9, and matches nothing on a model that calls its table tok_emb.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'weight-decay-groups-by-parameter-shape',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a small language model with a training script from an older project. The script holds a list of name pieces that get no weight decay, bias and LayerNorm.weight. The new model calls its normalization layers ln_1, ln_2, and ln_f, so the second piece matched no name, and three normalization weights were decayed at every step of the run. Nothing failed and nothing was logged.',
  'request': 'A worked Python example of one action: split_by_shape(parameters), which gives weight decay to a parameter whose shape has two or more dimensions and none to every other one, with check_groups, which refuses a grouping in which a parameter is not exactly once; beside split_by_name, what shipped, and matched, which counts what a piece of the old list is in; with the exact output for a model of twelve parameters, and one practice variation, split_sparing_embeddings.',
  'inputs': [
   'PARAMETERS, written inline in solution.py: a dictionary from the name of a parameter to its shape, a tuple of whole numbers, for twelve parameters',
   'NO_DECAY_NAMES: the list from the older project, bias and LayerNorm.weight',
   'RATE 0.0003, DECAY 0.1, and STEPS 20000, for the sum of what decay alone leaves of a weight',
  ],
  'outputs': [
   'split_by_shape and split_by_name return two lists of names, with decay and without, in the order of the model',
   'python solution.py prints for each parameter its shape, its number of values, and its group under both rules, that the piece bias is in 5 names and the piece LayerNorm.weight in 0, 7 and 5 as shipped against 4 and 8 by shape, the three parameters decayed by mistake, that decay alone leaves 55% of such a weight after 20,000 steps, the refusal of a grouping without the head, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the group of every parameter by shape and with the embeddings spared, 4 and 8 against 3 and 9, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, network, or tensor library',
   'The number of dimensions decides, and neither the name nor the sizes; a single number and a vector get no decay; both groups keep the order of the model; a grouping in which a parameter is missing or listed more than once raises ValueError that names it; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two rules can be compared on the same model',
   'Ordinary Python only: tuples as shapes and len, a dictionary and items(), in for a piece of text, a flag, two lists built in one loop and returned as a pair, list.count, raise ValueError with try and except, a slice, math.prod, a power, a conditional expression, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of twelve parameters, the two counts of matches, the sizes of the groups, the mistaken parameters, the pull, the refusal, and OK',
   'On five hundred seeded random models with shapes of zero to four dimensions the shape rule equals a split written another way and every parameter is in the groups exactly once; on five hundred models with names removed from or added to their groups, check_groups raises exactly when a count of the names says it must',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for a version that drops the embeddings from both groups, one that leaves them in both, and one that goes by the size of the table; a version that moves the name after the split prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured: the old list decays seven parameters where the shape rule decays four, is right for one of three ways of naming the same model, and with one more piece is right for this model and wrong for the next',
  ],
 },
 'python': {'package': 'decay_groups', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/parameters.json', 'description': 'The twelve parameters with their shapes, the old list of name pieces, and the rate, decay, and steps exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('parameters.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What each piece of the old list matched, for every parameter its shape as Python prints it, its dimensions, its values, and its group under the old list, the shape rule, and the practice answer, the sizes of the groups, the parameters decayed by mistake, what decay leaves, and the refusal message, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/DecayGroupsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-five seconds in all. A table of the twelve parameters appears, each with its name, its shape, and a small picture of the shape, a block for a matrix and a line for a vector. The old list is tried first: a mark appears beside each of the five names that contain the piece bias, and the piece LayerNorm.weight is counted in 0 names. An amber column then shows the groups as shipped, a filled label for decay and an outline for none: 7 with decay and 5 without, and the three normalization weights that were decayed by mistake are red. Then the length of each shape is shown, and a green column gives the groups by shape, 4 with decay and 8 without. The three rows in which the two columns differ are marked. Below the table a bar shrinks from the whole weight to 55% while 20,000 steps are counted, a line reports that every parameter is in the groups exactly once and that a grouping without the head is refused, and the last step adds a third column for the practice variation, in which the embeddings are spared as well, 3 and 9. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/decayGroupsModel.js, a JavaScript port of matched, split_by_name, split_by_shape, check_groups, kept, and the practice answer\'s split_sparing_embeddings, that runs on python/fixtures/parameters.json. tests/weight-decay-groups-by-parameter-shape-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port of each rule equals the same rule written another way, that the sums shown are the rows counted, that the weight of the pull is what the function gives for the steps played and only shrinks, that the old list is tried before its groups are shown and a difference waits for both groups, that the captions carry the measured results in the numbers solution.py prints, and that no step takes anything back. drawScene is exercised against a bare context at sampled moments.',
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
