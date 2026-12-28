"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/count-adapter-parameters-before-the-run')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_layers_of_which_four_are_square',
  'The input is ten layers: an embedding and a head of 30000 by 512, and in each of two blocks two layers of 512 by 512, one of 2048 by 512, and one of 512 by 2048; 35,962,880 parameters in all; a rank of 16, a hidden width of 512, and five kinds of layer as targets.'),
 ('python-constructs', 'correctness', L, 'test_split_gives_the_parts_of_a_name_and_max_can_ask_a_dictionary',
  'split gives the parts of a name and minus one the last of them; a tuple of three is taken apart into three names; max with a key asks a dictionary for the value of each key; and the output has the commas, widths, and decimals of its f-strings.'),
 ('targeted', 'correctness', L, 'test_targeted_looks_at_the_last_part_of_a_name',
  'targeted is true for nine of the ten layers and false for the embedding; the whole kind has to match, so a layer named query is not a q, and it is the last part of the name that counts.'),
 ('shipped-one-size', 'failure', L, 'test_what_shipped_multiplies_one_size_by_the_number_of_layers',
  'estimate_shipped gives 147,456, which is 2 times 16 times 512 times 9, and the same when every layer is three times as tall: the shapes are never looked at.'),
 ('adapter-size', 'correctness', L, 'test_adapter_size_is_the_rank_times_rows_and_columns_together',
  'adapter_size gives 16,384 for 512 by 512, 40,960 for 2048 by 512 either way round, and 488,192 for 30000 by 512, and for six shapes and ranks the number of cells in the two matrices of the adapter, built and counted.'),
 ('count', 'correctness', L, 'test_count_gives_the_model_the_adapters_and_the_size_of_each',
  'count gives 35,962,880 parameters for the model, 717,568 for the adapters, and the size of each adapter by name in the order of the layers; nothing for no targets or no layers; and 229,376 without the head.'),
 ('square-only', 'failure', L, 'test_the_estimate_is_right_for_square_layers_and_for_nothing_else',
  'For the four square layers alone the estimate equals the count; for the nine layers the count is 4.87 times the estimate, 2.00 percent of the model against 0.41, with 68 percent of it in the head.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the layers or the targets, and every call of count returns a new dictionary.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says the head has a rank of its own and that it got 16, and writes nothing to stderr.'),
 ('starter-catches-whole-name', 'failure', L, 'test_starter_check_catches_a_version_that_looks_up_the_whole_name',
  'A version that looks up the whole name has the head right, since its name has no point, and is caught by the second check, with a layer inside a block.'),
 ('starter-catches-no-default', 'failure', L, 'test_starter_check_catches_a_version_that_has_no_default',
  'A version that uses square brackets raises KeyError for a kind without a rank of its own, and is caught by the third check and reported without a traceback.'),
 ('starter-catches-zero-default', 'failure', L, 'test_starter_check_catches_a_version_whose_default_is_nothing',
  'A version whose default is zero is caught by the last check, with a rank of 0 where 16 is wanted.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which cuts the kind off the name with rfind and asks with in, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-rank-of', 'correctness', L, 'test_answer_gives_each_kind_of_layer_its_own_rank_or_the_default',
  'rank_of gives 4 for the head, 8 for a q inside a block, and the default for a kind without a rank of its own; with a rank of 4 for the head the adapters are 351,424 parameters and the head 122,048; with no rank set the count is that of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the layers, targeted, and adapter_size of the worked solution, and the starter gives every layer the default.'),
 ('layers-fixture', 'correctness', L, 'test_layers_fixture_is_the_lesson_input',
  'layers.json, which the animation runs on, holds exactly the rank, the hidden width, the targets, and the ten layers that solution.py defines, with the ranks of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every layer with its shape and the size of its adapter, the estimate that shipped with what it assumes for a layer, the count, and the practice variation.'),
 ('random-layers', 'correctness', M, 'test_random_layers_have_the_count_that_their_matrices_give',
  'For 3,000 seeded random lists of layers, targets, and ranks, count gives for the model the sum of rows times columns, and for each of 3,936 adapters the number of cells in its two matrices, 74,400 in all.'),
 ('random-ranks', 'correctness', M, 'test_the_practice_answer_counts_with_the_rank_of_each_kind',
  'For 2,000 seeded random lists with a rank for some kinds of layer, the practice answer counts every adapter with the rank of its kind, or the default, and the adapters are smaller than with the default in 193.'),
 ('simulated-models', 'evaluation', M, 'test_the_models_are_600_with_three_choices_of_layers',
  'The measurement is 600 seeded models of several widths, depths, and vocabularies: in 198 only the square layers get adapters, in 214 the wide layers of the blocks as well, and in 188 the head too.'),
 ('simulated-square', 'evaluation', M, 'test_the_estimate_is_exact_when_only_square_layers_get_adapters',
  'When only the square layers get adapters, the count equals the estimate in all 198 models.'),
 ('simulated-blocks', 'evaluation', M, 'test_with_the_wide_layers_of_the_blocks_the_count_is_1_75_times_the_estimate',
  'With the wide layers of the blocks as well, the count is 1.75 times the estimate in all 214 models, whatever their width and depth.'),
 ('simulated-head', 'evaluation', M, 'test_with_the_head_the_count_is_two_to_twelve_times_the_estimate',
  'With the head too, the count is between 1.8 and 12.46 times the estimate, 2.81 in the middle model and more than three times in 74 of the 188, and the head is between 5 and 88 percent of the adapters.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_ten_layers_of_the_lesson_in_numbers',
  'For the ten layers of the lesson: 35,962,880 parameters, an estimate of 147,456, a count of 717,568 with 488,192 in the head, 4.87 times the estimate and 2,870,272 bytes at four bytes for a parameter; 351,424 with a rank of 4 for the head.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'count-adapter-parameters-before-the-run',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes its model with low-rank adapters: beside a weight of rows by columns, an adapter of rank r adds r times rows plus columns parameters, and only those are trained. The plan that shipped took two times the rank times the hidden width for each layer, as if every weight were square. The widest layer of the model is 30,000 by 512, and the run was nearly five times the size that the plan had promised.',
  'request': 'A worked Python example of one action: count(layers, targets, rank), which gives the parameters of the model, the parameters of its adapters, and the size of each adapter by the name of its layer, from the shape of every layer; with targeted, which says whether a layer gets an adapter, and adapter_size; beside estimate_shipped, what shipped; with the exact output for ten layers and one practice variation, a rank for each kind of layer.',
  'inputs': [
   'LAYERS, written inline in solution.py: ten triples of a name, rows, and columns',
   'RANK = 16, HIDDEN = 512, and TARGETS, the kinds of layer that get an adapter',
   'The practice variation adds RANKS, a rank of 4 for the head',
  ],
  'outputs': [
   'targeted returns True or False; estimate_shipped and adapter_size return a number of parameters; count returns the parameters of the model, of the adapters, and a dictionary of adapter sizes by layer name',
   'python solution.py prints a row for each layer with its shape and the size of its adapter (16,384 for the square layers, 40,960 for the wide ones, 488,192 for the head, none for the embedding), the estimate that shipped (147,456, 0.41 percent of the model), the count (717,568, 2.00 percent), the share of the head (68 percent), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the adapter of the head at rank 4 (122,048), all adapters together (351,424, 0.98 percent of the model), and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A layer is a target by the whole of the last part of its name; the sizes are kept by the full name of the layer, in the order of the layers; the functions never modify their inputs',
   'What shipped is kept in the file, so that the estimate and the count can be compared on the same layers',
   'Ordinary Python only: a list of triples, split with an index of minus one, in on a list, a function of one line, brackets in arithmetic, a dictionary filled in a loop, three values returned at once, max with a key, f-string commas and widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each layer, the estimate, the count, the largest adapter, and OK',
   'For 3,000 seeded random lists of layers the size of every adapter equals the number of cells in its two matrices, built and counted',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 600 seeded models: exact when only square layers get adapters, 1.75 times too low with the wide layers of the blocks, and between 1.8 and 12.46 times too low when the head is a target as well',
  ],
 },
 'python': {'package': 'adapter_count', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/layers.json', 'description': 'The rank, the hidden width, the targets, and the ten layers exactly as solution.py defines them, with the ranks of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('layers.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every layer with its shape and the size of its adapter, the estimate that shipped, the count, the largest adapter, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AdapterCountViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The ten layers appear in a list, each with its name and its shape, and the words no adapter beside the embedding. A thin red bar is drawn beside each of the other nine layers, the same length every time, with 16,384 written at its end: the estimate that shipped. Then green bars are drawn under the red ones, as long as the adapters that are counted. For the four square layers the green bar ends where the red one does. For the four layers of 2048 by 512 it is two and a half times as long, and 40,960 is written beside it. For the head it grows across the whole picture to 488,192, thirty times the red bar. Lines at the bottom give the estimate and the count with their shares of the model, the share of the head, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/adapterCountModel.js, a JavaScript port of targeted, estimate_shipped, adapter_size, count, and the practice answer\'s rank_of, that runs on python/fixtures/layers.json. tests/count-adapter-parameters-before-the-run-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port gives for six shapes the number of cells in the two matrices of an adapter, built and counted, that every green bar is as long as the adapter of its layer on one scale and every red bar the same length, with the head thirty times its estimate and the square layers equal to theirs, that the estimate is shown before the count and the square layers are counted first, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
