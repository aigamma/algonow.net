"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/measure-drift-bin-by-bin')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_2000_training_prompts_and_200_live_prompts',
  'The input is the lengths of 2,000 training prompts and of 200 live prompts, each as ten lengths with their counts, rounded to ten tokens, with four edges, a limit of 10% for the means, a limit of 0.25 for the index, and a floor of 0.001; one live length lies on an edge.'),
 ('python-constructs', 'correctness', L, 'test_bisect_gives_the_bin_of_a_length_and_a_dictionary_counts_as_often_as_it_says',
  'bisect_right gives the number of edges that a length has reached, so a length on an edge is in the bin that starts there; the items of a dictionary of counts give a sum with weights; zip pairs a list with itself moved by one; max works as a floor; and a percent format multiplies by 100.'),
 ('mean', 'correctness', L, 'test_mean_counts_every_length_as_often_as_it_occurs',
  'mean gives 220.4 and 222.5 tokens for the two sets, equal to the mean of a plain list with one entry for each prompt.'),
 ('shipped-means', 'failure', L, 'test_what_shipped_compares_two_means_and_sees_nothing',
  'means_apart gives 0.0095 for the two sets, which is no alert at a limit of 10%; it is a share of the training mean, above it or below it.'),
 ('shares', 'correctness', L, 'test_shares_puts_every_prompt_into_the_bin_of_its_length',
  'shares gives 10, 30, 40, 15, and 5 percent for the training data and 35, 15, 10, 10, and 30 for the live day, equal to shares made another way, by counting for each prompt the edges that it has reached; a length on an edge belongs to the bin that starts there, a bin can be empty, and seven times as many prompts of every length give the same shares.'),
 ('parts', 'correctness', L, 'test_parts_is_the_difference_of_two_shares_times_the_logarithm_of_their_ratio',
  'parts gives 0.313, 0.104, 0.416, 0.020, and 0.448 for the five bins; a part is never below 0, and it is 0 where the two shares are equal.'),
 ('psi', 'correctness', L, 'test_psi_is_zero_for_equal_shares_and_the_same_both_ways_round',
  'psi gives 1.301 for the two sets, an alert at 0.25; it is 0 for equal shares, the same both ways round, and equal to the sum of two relative entropies.'),
 ('floor', 'correctness', L, 'test_an_empty_bin_counts_as_the_floor',
  'A share of 0 on either side raises no error and counts as the floor: a bin that went from a half to nothing adds 3.101. A bin that is empty in both sets adds nothing, a lower floor makes an empty bin count more, and a share above the floor is not changed by it.'),
 ('index-and-mean', 'failure', L, 'test_the_index_and_the_mean_see_different_changes',
  'A change inside one bin leaves the shares and the index as they were, while the means are 3.6% apart. With every prompt 30 tokens longer the means are 13.6% apart, over their limit, and the index is 0.174, under its own. For the day of the lesson it is the other way round.'),
 ('names-and-verdict', 'correctness', L, 'test_names_puts_the_bins_into_words_and_verdict_alerts_above_the_limit',
  'names gives under 100, 100 to 199, and so on up to 400 and up, one name for each bin; verdict says alert only above the limit, so a value on the limit is no alert.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions build new lists and change neither the counts nor the edges nor the shares that are handed in.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what shares_by_name gave, and writes nothing to stderr; as shipped the new language is not counted, and the index of the day is 0.025, no alert.'),
 ('starter-catches-floor-in-shares', 'failure', L, 'test_starter_check_catches_a_version_that_gives_a_missing_name_the_floor',
  'A version that puts the floor into the shares gives 0.001 where the share is 0, and the first check catches it.'),
 ('starter-catches-live-names-only', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_names_of_the_live_data_only',
  'A version that takes the names from the live data only leaves out a name that has vanished, and the second check catches it.'),
 ('starter-catches-order-of-counts', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_order_of_the_counts',
  'A version that keeps the names in the order of the counts gives en before de, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which adds the new names to a list and sorts it, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-shares-by-name', 'correctness', L, 'test_answer_makes_a_bin_of_every_name_in_either_set',
  'The answer gives the four languages de, en, fr, and ja with shares of 20, 70, 10, and 0 percent for the training data and 17, 60, 8, and 15 for the live day; the language that only the live data has adds 0.747 of an index of 0.771. The three lists are in step, each list of shares adds up to one, and the same names come out both ways round.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the parts, the psi, and the verdict of the worked example, and the starter takes the names of the training data only.'),
 ('lengths-fixture', 'correctness', L, 'test_lengths_fixture_is_the_lesson_input',
  'lengths.json, which the animation runs on, holds exactly the counts, the edges, the limits, and the floor that solution.py defines, and the counts of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the sizes and the means of the two sets and what shipped says, the bins with the two shares and the part of each, the index and its verdict, and the practice variation as answered and as shipped.'),
 ('simulated-data', 'evaluation', M, 'test_the_training_data_is_5000_lengths_and_a_day_is_200',
  'The measurement is the seeded lengths of 5,000 training prompts, a bell around 220 tokens, with shares of 11.6, 31.3, 35.4, 18.4, and 3.2 percent in the five bins, and 1,000 seeded days of 200 live prompts for each of three kinds of day.'),
 ('simulated-oracle', 'correctness', M, 'test_the_shares_and_the_index_are_the_ones_made_another_way',
  'For the training data and for 90 seeded days the shares, the index, and the mean equal the ones made another way.'),
 ('simulated-unchanged', 'evaluation', M, 'test_on_days_like_the_training_data_the_index_is_not_zero',
  'On 1,000 days like the training data the index is 0.023 on average, 0.053 at the 95th percentile, and at most 0.151: a limit of 0.25 never fires, a limit of 0.1 fires on 6 days, and what shipped alerts on 1 day.'),
 ('simulated-more-values', 'evaluation', M, 'test_with_2000_prompts_a_day_the_index_wanders_six_times_less',
  'With 2,000 prompts a day the index of unchanged data is 0.004 on average and at most 0.011.'),
 ('simulated-two-groups', 'evaluation', M, 'test_two_groups_with_the_same_mean_pass_the_mean_and_not_the_index',
  'On 1,000 days with two groups, short prompts and long ones with the same mean, what shipped alerts on 18 days and the index on 995; the index is 0.466 on average.'),
 ('simulated-longer', 'evaluation', M, 'test_every_prompt_30_tokens_longer_passes_the_index_and_not_the_mean',
  'On 1,000 days with every prompt 30 tokens longer, what shipped alerts on 913 days and the index on 9; the index is 0.115 on average, and a limit of 0.1 would fire on 600 days.'),
 ('simulated-largest-gap', 'evaluation', M, 'test_the_largest_gap_between_the_cumulative_distributions_sees_both',
  'The largest gap between the two cumulative distributions, held against a limit of 0.098, alerts on 1,000 days with two groups, on 969 days with longer prompts, and on 47 days of 1,000 that are like the training data.'),
 ('simulated-twenty', 'evaluation', M, 'test_twenty_prompts_are_too_few_to_act_on',
  'Two sets of twenty prompts from the same data have an index of 0.571 on average and are over 0.25 in 737 trials of 1,000; the lesson has 2,000 and 200 prompts, and its index is 1.301.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'measure-drift-bin-by-bin',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit watches the length of the prompts that reach its model, because the model was trained on prompts of a certain length. What shipped compares the mean length of a day of live prompts with the mean in the training data, and alerts when the two are more than 10% apart. Then the traffic changed: many short questions and many long ones, where the training data has mostly prompts of a middle length. The mean stayed where it was, and the alert stayed silent.',
  'request': 'A worked Python example of one action: psi(expected, actual), the population stability index of two lists of shares, with shares, which puts a set of lengths into bins, and parts, which gives what each bin adds; beside means_apart, which is what shipped; with the exact output for 2,000 training prompts and 200 live prompts and one practice variation, for a feature with names, in which a name that only one set has must count as a bin.',
  'inputs': [
   'TRAINING, LIVE, EDGES, MEAN_LIMIT, PSI_LIMIT, and FLOOR, written inline in solution.py: two dictionaries from a prompt length in tokens to the number of prompts of that length, the four edges of five bins, the two limits, and the share that an empty bin counts as',
   'The practice variation has two dictionaries from the language of a prompt to the number of prompts in that language',
  ],
  'outputs': [
   'mean and means_apart return a number; shares returns a list with the share of each bin; parts returns a list with what each bin adds; psi returns their sum',
   'python solution.py prints the size and the mean of each set and what shipped says, then for each bin the share of each set and what the bin adds to the index, then the index with its verdict, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each language the share of each set and what it adds to the index, the index with its verdict, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the lengths are given as counts',
   'Both sets go into the same bins; a length on an edge belongs to the bin that starts there; an empty bin counts as the floor and raises no error; the index is 0 for equal shares and the same both ways round; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same data',
   'Ordinary Python only: a dictionary of counts with items and values, a mean with weights, abs, a list times a number, bisect_right for the bin of a value, zip over two lists and over a list beside itself, max as a floor, math.log of a ratio, percent formats, a value chosen in one line, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the two means and what shipped says, the shares and the parts of the five bins, the index, and OK',
   'The shares equal ones made by counting the edges that a length has reached, and the index equals the sum of two relative entropies, for the lesson and for seeded days',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on seeded days of 200 prompts: on 1,000 days with two groups and the same mean it alerts on 18 and the index on 995, and on 1,000 unchanged days the index never passes its limit',
  ],
 },
 'python': {'package': 'bin_drift', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/lengths.json', 'description': 'The counts of the two sets, the edges, the limits, and the floor exactly as solution.py defines them, and the counts of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('lengths.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The sizes and the means of the two sets, what shipped says, the bins with their shares and parts, the index, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/BinDriftViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. At the top is an axis of tokens from 0 to 500. The mean of the training prompts is marked on it, then the mean of the live prompts, less than three pixels away, and then what shipped says: 1.0% apart, no alert at 10%. Below, the same axis is cut into five bins. In each bin a bar grows for the share of the training prompts, 10, 30, 40, 15, and 5 percent, and then a bar for the share of the live prompts, 35, 15, 10, 10, and 30 percent. Under each bin a green bar comes in, as wide as what the bin adds to the index, with the number: 0.313, 0.104, 0.416, 0.020, and 0.448. Lines at the bottom give what shipped says, the index of 1.301 with its alert, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/binDriftModel.js, a JavaScript port of mean, means_apart, shares, parts, psi, and names, and of the shares_by_name of the practice answer, that runs on python/fixtures/lengths.json. tests/measure-drift-bin-by-bin-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that the shares and the index equal ones made another way, by walking the edges for every single prompt and as the sum of two relative entropies, for the lesson and for seeded counts that hold lengths on an edge and empty bins. The test also asserts that the two means are marked where they stand on the axis of tokens, that every bin starts where its first token stands on that axis, that each bar is as high as its share with the share over it, that the green bar under a bin is as wide as the part of that bin, that the bars grow bin by bin and the parts come only after both sets are drawn, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
