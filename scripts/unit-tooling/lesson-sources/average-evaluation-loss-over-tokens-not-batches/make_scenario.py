"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/average-evaluation-loss-over-tokens-not-batches')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_examples_shortest_first',
  'The input is ten examples of 8 to 220 tokens, 650 in all, shortest first, with mean losses that fall from 3.10 to 1.85 as the examples get longer; the batch sizes are 1, 4, and 10.'),
 ('python-constructs', 'correctness', L, 'test_range_steps_by_the_size_and_a_slice_past_the_end_is_just_shorter',
  'range with a step gives the start of every batch; a slice that reaches past the end stops at the end; a pair is taken apart into two names; += adds to a running sum; minus one is the last place of a list; and the widths of the output are those of the f-strings.'),
 ('batched', 'correctness', L, 'test_batched_reports_the_tokens_and_the_mean_loss_of_every_batch',
  'batched gives 46, 224, and 380 tokens with mean losses of 2.8761, 2.1357, and 1.8711 for batches of four, a last batch that holds what is left, the examples themselves for batches of one, one batch of 650 tokens for a size of ten or more, and an empty list for no examples.'),
 ('shipped-counts-batches', 'failure', L, 'test_what_shipped_counts_every_batch_once',
  'loss_shipped gives 2.43, 2.2943, and 2.0334 for batches of one, four, and ten, 2.5 for one token at 4.0 beside 999 tokens at 1.0, and the mean of the examples when every batch holds one.'),
 ('rule-counts-tokens', 'correctness', L, 'test_the_rule_counts_every_batch_by_its_tokens',
  'loss_by_tokens gives 2.0334 for the ten examples, the plain mean of a list with the loss of every single token, 1.003 for one token at 4.0 beside 999 at 1.0, and the same as what shipped when the batches are equal.'),
 ('any-batch-size', 'correctness', L, 'test_the_rule_does_not_depend_on_the_batch_size_or_the_order',
  'For batch sizes of 1 to 12, and for the examples shuffled and reversed, loss_by_tokens gives the same mean to twelve places, while what shipped moves with the order as well.'),
 ('no-tokens', 'correctness', L, 'test_no_tokens_at_all_is_an_error_and_an_empty_batch_adds_nothing',
  'loss_by_tokens raises ValueError with a message for no batches and for batches without tokens, is not moved by a batch without tokens beside others, and returns 0.0 for a loss of zero; as shipped the empty batch counts as much as any other.'),
 ('two-ways', 'failure', L, 'test_the_two_ways_on_the_ten_examples',
  'As shipped the loss is 2.43, 2.2943, and 2.0334 for the three batch sizes, a spread of 0.3966, and 12.8 percent too high with batches of four; by tokens it is 2.0334 every time; the two agree when one batch holds everything.'),
 ('too-high-or-too-low', 'failure', L, 'test_what_shipped_is_too_high_for_most_batch_sizes_and_too_low_for_one',
  'What shipped is above the mean of a token for batches of one to eight and below it, at 1.9886, for batches of nine, whose last batch is the one longest example; it is the other way round when long examples have the higher loss, and right when every example has the same loss.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the examples, and every call of batched returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says two batches of 10 tokens have a perplexity of 7.39 and that it got 11.40, and writes nothing to stderr.'),
 ('starter-catches-sum', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_exponential_of_the_summed_loss',
  'A version that takes the exponential of the summed loss, without dividing by the tokens, is caught by the first check.'),
 ('starter-catches-unweighted', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_weight_the_losses',
  'A version that adds up the batch means without weighting them, and divides by the tokens, is caught by the first check.'),
 ('starter-catches-weighted-perplexities', 'failure', L, 'test_starter_check_catches_a_version_that_weights_the_perplexities_of_the_batches',
  'A version that weights the perplexities of the batches by tokens, still a mean of exponentials, is caught by the second check.'),
 ('starter-catches-mean-of-means', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_exponential_of_the_mean_of_the_batch_means',
  'A version that takes the exponential of the mean of the batch means has the two equal batches right and is caught by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, as a product of every batch\'s exponential raised to its share of the tokens, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-perplexity', 'correctness', L, 'test_answer_is_the_exponential_of_the_mean_loss_over_tokens',
  'perplexity gives 7.64 for the ten examples and for batches of every size from 1 to 12, e for one batch at a loss of 1.0, and the exponential of 1.5 for 30 tokens at 1.0 with 10 at 3.0; perplexity_shipped gives 12.51, 10.90, and 7.64 for the three batch sizes.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the examples, the sizes, and the batched of the worked solution unchanged, and the starter\'s perplexity is perplexity_shipped.'),
 ('examples-fixture', 'correctness', L, 'test_examples_fixture_is_the_lesson_input',
  'examples.json, which the animation runs on, holds exactly the batch sizes and the ten examples that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the ten examples, and for every batch size the batches with their tokens and their mean loss, the loss both ways, and the perplexity both ways.'),
 ('random-means', 'correctness', M, 'test_random_batches_have_the_mean_that_token_by_token_gives',
  'For three thousand seeded random sets of examples and batch sizes, loss_by_tokens equals the plain mean of a list with the loss of every single token, no token is lost or counted twice, and what shipped differs from it in 2,110.'),
 ('equal-batches', 'correctness', M, 'test_what_shipped_equals_the_rule_when_every_batch_has_the_same_tokens',
  'For two thousand seeded random lists of batches that all hold the same number of tokens, what shipped equals the rule.'),
 ('means-in-range', 'correctness', M, 'test_both_means_lie_between_the_lowest_and_the_highest_loss',
  'For three thousand seeded random sets, both means lie between the lowest and the highest loss of an example.'),
 ('random-perplexity', 'correctness', M, 'test_the_practice_answer_is_the_exponential_of_the_mean_of_a_token',
  'For three thousand seeded random sets the practice answer is the exponential of the mean loss found token by token, and what shipped is above it in 1,466; for batches of equal tokens a mean of exponentials is never under the exponential of the mean.'),
 ('simulated-sets', 'evaluation', M, 'test_the_simulated_sets_are_1_000_of_200_examples_sorted_by_length',
  'The measurement is 1,000 simulated evaluation sets of 200 examples each from a fixed seed, sorted by length, with 20,898.8 tokens on average and a mean loss of a token of 1.7084; the mean over examples is 2.1634.'),
 ('simulated-sorted-loader', 'evaluation', M, 'test_with_a_loader_that_sorts_by_length_what_shipped_is_too_high_in_every_set',
  'With a loader that sorts by length, what shipped is too high in all 1,000 sets: by 0.452 on average with batches of 8, 0.4278 with 16, 0.3802 with 32, and 0.2881 with 64; with one batch of 200 there is no gap.'),
 ('simulated-rule', 'evaluation', M, 'test_the_rule_gives_the_same_loss_for_every_batch_size',
  'For six batch sizes from 1 to 200 and all 1,000 sets, loss_by_tokens differs from the mean found token by token by less than one part in a million million.'),
 ('simulated-shuffled-loader', 'evaluation', M, 'test_with_a_shuffled_loader_the_gap_is_smaller_and_still_there',
  'With a shuffled loader the gap is 0.0383 on average with batches of 8, too high in all 1,000 sets, and 0.0109 with batches of 32, too high in 743 and off by as much as 0.1471.'),
 ('simulated-checkpoints', 'evaluation', M, 'test_a_better_checkpoint_looks_worse_when_its_batches_are_smaller',
  'A checkpoint that is better by 0.03 on every token looks worse as shipped in all 1,000 sets when it is evaluated with batches of 8 and the other with batches of 32, in none with the same batch size, and in none by tokens.'),
 ('simulated-perplexity', 'evaluation', M, 'test_perplexity_as_shipped_is_far_above_the_exponential_of_the_mean_loss',
  'In the simulated sets the perplexity as shipped is 9.831 on average with batches of 8 and 9.154 with batches of 32, against 5.522 from the mean loss of a token, and higher in every set.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_ten_examples_of_the_lesson_in_numbers',
  'For the ten examples of the lesson: 650 tokens, a mean loss of a token of 2.0334, a mean over examples of 2.43, and 380 tokens, 58 percent, in the two longest; perplexity 10.90 as shipped with batches of four and 7.64 from the mean loss.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'average-evaluation-loss-over-tokens-not-batches',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit evaluates every checkpoint of its fine-tuned model on a held-out set. The loop that shipped asked the model for the mean loss of each batch and averaged those means. Batches do not hold the same number of tokens, so a batch of short examples counted as much as a batch of long ones, the reported loss moved when only the batch size changed, and two checkpoints evaluated on different machines could not be compared.',
  'request': 'A worked Python example of one action: loss_by_tokens(batches), which weights the mean loss of every batch by its tokens and divides once, at the end; with batched, which makes the batches a model would report for a batch size; beside loss_shipped, what shipped; with the exact output for ten examples and three batch sizes, and one practice variation, perplexity from the mean loss of a token.',
  'inputs': [
   'EXAMPLES, written inline in solution.py: ten pairs of the tokens of an example and the mean loss of a token in it, shortest first',
   'SIZES = [1, 4, 10]: the examples in a batch',
   'The practice variation takes the same examples and batch sizes',
  ],
  'outputs': [
   'batched returns a list of pairs, the tokens of each batch and the mean loss of a token in it; loss_shipped and loss_by_tokens return a number',
   'python solution.py prints the tokens (650) and the mean loss of a token (2.0334), a table of the loss as shipped (2.4300, 2.2943, 2.0334) and by tokens (2.0334 three times) for batches of 1, 4, and 10, the spread of each (0.3966 and 0.0000), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the perplexity as shipped (12.51, 10.90, 7.64) and from the mean loss of a token (7.64 three times), and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A set with no tokens raises ValueError; a batch without tokens does not move the mean; a loss of zero is a loss; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two averages can be compared on the same batches',
   'Ordinary Python only: a list of pairs, range with a step, a slice, two names in a for, += for running sums, a tuple appended to a list, raise ValueError, the last place of a list, max and min, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the first line, the table for three batch sizes, the spread both ways, and OK',
   'For three thousand seeded random sets of examples and batch sizes the rule equals the plain mean of a list with the loss of every single token, and no token is lost or counted twice',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 1,000 simulated evaluation sets of 200 examples each: too high in every set with a loader that sorts by length, by 0.38 on average with batches of 32 on a true loss of 1.71; a checkpoint that is better by 0.03 on every token looks worse in all 1,000 when its batches are smaller',
  ],
 },
 'python': {'package': 'token_mean_loss', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/examples.json', 'description': 'The batch sizes and the ten examples exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('examples.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The ten examples, and for every batch size the batches with their tokens and their mean loss, the loss both ways, and the perplexity both ways, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/TokenMeanLossViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The ten examples rise as columns that are as wide as their tokens and as high as their mean loss, so the short examples are narrow and high. The columns level into three batches of four at 2.88, 2.14, and 1.87, with the tokens of each batch written under it: 46, 224, and 380. A red dotted line is drawn at the mean of the three heights, 2.2943, which is what shipped, and then a green line at the mean loss of a token, 2.0334, the area of the bars over their width. The batches change to ten of one example, and the red line moves up to 2.4300; then to one batch of ten, and it comes down to meet the green line at 2.0334. A table fills in with both numbers for the three batch sizes, and a line gives the spread of each. For the last step the picture returns to the batches of four, and a line gives the result of the practice variation: a perplexity of 10.90 as a mean over the batches, and 7.64 from the mean loss of a token. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/tokenMeanLossModel.js, a JavaScript port of batched, loss_shipped, loss_by_tokens, and the practice file\'s two perplexities, that runs on python/fixtures/examples.json. tests/average-evaluation-loss-over-tokens-not-batches-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port gives the mean of a list with the loss of every single token for twelve batch sizes, that at the end of every step each column stands at the mean of its batch and the line of what shipped rests at the value for that batch size, that every bar is drawn as wide as its tokens and as high as its mean loss so that the area of the bars over their width is the mean loss of a token and the mean of their heights is what shipped, that the two lines stand at the two averages and their names do not meet when the lines do, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
