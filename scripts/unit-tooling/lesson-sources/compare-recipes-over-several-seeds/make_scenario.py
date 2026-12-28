"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/compare-recipes-over-several-seeds')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_three_recipes_with_five_runs_each',
  'The input is three recipes with five runs each, every run a whole number of right answers of 1,000, and a limit of 0.05; every run of wide is above every run of old, the runs of old and new lie across each other, and new is ahead with three seeds and behind with two.'),
 ('python-constructs', 'correctness', L, 'test_combinations_gives_every_group_once_and_a_list_is_split_by_place',
  'itertools.combinations gives every group of places once, 252 for five of ten, and equal values in different places are different picks; enumerate with in on a tuple splits a list by place; a list plus a list is a new list; a pair is unpacked inside the for line; three results are taken by three names; and the formats of the output are checked.'),
 ('mean-and-shipped', 'failure', L, 'test_mean_and_what_shipped',
  'mean is the sum over the count; shipped looks at the first run of each recipe and at nothing else, which gives 14 for new against old, where the five seeds one at a time give 14, -18, 20, -4, and 13.'),
 ('gap', 'correctness', L, 'test_gap_is_the_difference_of_the_means_as_a_whole_number',
  'gap is the difference of the two means times both sizes, equal to exact fractions for groups of one size and of different sizes, a whole number for whole runs, above zero when the second group is ahead and below zero when it is behind.'),
 ('chance', 'correctness', L, 'test_chance_counts_the_splits_that_are_at_least_as_far_apart',
  'chance gives 96 of 252 for new and 2 of 252 for wide, equals for every pair of four recipes the count found another way, with the groups chosen by a recursion and their means as exact fractions, and does not depend on which recipe is named first.'),
 ('ties', 'correctness', L, 'test_a_tie_counts_and_the_split_as_given_is_one_of_them',
  'A recipe against itself has a chance of 1; with one run of each recipe both splits are as far apart; a split that ties with the two recipes counts, and so does every split that puts an equal value from another place in the group.'),
 ('different-sizes', 'correctness', L, 'test_groups_of_different_sizes_are_compared_by_their_means',
  'Three runs against one give 1 of 4 splits, where a comparison of the sums would give 4 of 4; groups of different sizes equal the count found another way, and the number of splits is the number of ways to choose the first group.'),
 ('lowest-chance', 'failure', L, 'test_the_number_of_splits_sets_the_lowest_possible_chance',
  'With every run of one recipe above every run of the other, 2 splits are as far apart, so the lowest possible chance is 1.0, 0.3333, 0.1, 0.0286, 0.0079, and 0.0022 for one to six seeds: three seeds for each recipe can show nothing at a limit of 0.05.'),
 ('shipped-against-five-seeds', 'failure', L, 'test_what_shipped_names_a_winner_that_five_seeds_do_not_show',
  'What shipped puts new 1.4 points ahead, while the runs of one recipe spread over 2.3 and 2.1 points; over five seeds new is 0.50 points ahead with 96 of 252 splits as far apart, which is not below the limit, and wide is 2.42 points ahead, which is.'),
 ('words-for-the-output', 'correctness', L, 'test_percent_and_ahead_put_right_answers_into_words',
  'percent gives right answers as a percentage of the examples, and ahead says so many points ahead, so many points behind, or level.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the runs: the two lists are pooled into a new one.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the two counts it gave, and writes nothing to stderr; as shipped its chance is the one of the worked example, which says that thin differs from old.'),
 ('starter-catches-halving', 'failure', L, 'test_starter_check_catches_a_version_that_halves_the_count_of_both_directions',
  'A version that halves the count for both directions, which is right for a recipe that is ahead, is caught by the second check: it says that thin is ahead.'),
 ('starter-catches-dropped-direction', 'failure', L, 'test_starter_check_catches_a_version_that_drops_the_direction_of_the_recipes',
  'A version that takes abs of what was observed and not of the splits is caught by the second check.'),
 ('starter-catches-all-for-behind', 'failure', L, 'test_starter_check_catches_a_version_that_gives_every_split_to_a_recipe_that_is_behind',
  'A version that gives every split to any recipe that is behind is caught by the last check: old is 0.5 points behind new, and 208 of the 252 splits are at least as far ahead as that.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which compares the sum of the second group with the sum of the second recipe, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-one-direction', 'correctness', L, 'test_answer_counts_the_splits_in_which_the_second_group_is_as_far_ahead',
  'The answer gives 48 of 252 for new, 1 for wide, 252 for thin, and 208 for old against new, equals for every pair of nine groups, of one size and of different sizes, the count found another way, and for a recipe that is ahead it is half of the count for both directions.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the functions of the worked example, and as shipped the starter counts as the worked example does.'),
 ('runs-fixture', 'correctness', L, 'test_runs_fixture_is_the_lesson_input',
  'runs.json, which the animation runs on, holds exactly the runs that solution.py defines and the runs of thin from the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every recipe with its runs, mean, lowest and highest run, what shipped and the difference one seed at a time, for new and for wide the gap, the two counts, the chance, and every split by its gap, which add up to the two counts and mirror each other, and the practice variation.'),
 ('simulated-runs', 'evaluation', M, 'test_the_runs_are_1000_pairs_with_the_spread_of_the_lesson',
  'The measurement is 1,000 seeded pairs of recipes with five runs each, 10,000 runs with a mean of 800.01 and a spread of 8.93, where the runs of the lesson spread by 8.75 and 8.15.'),
 ('simulated-oracle', 'correctness', M, 'test_every_count_is_the_one_that_exact_fractions_give',
  'For 160 simulated pairs with three, four, and five seeds the count of the solution and the count of the practice answer equal the ones found another way.'),
 ('simulated-one-seed', 'evaluation', M, 'test_one_seed_names_a_better_recipe_where_there_is_none',
  'For 1,000 pairs of equal recipes the first seed alone has the second ahead in 460, level in 40, and behind in 500, so it names a better recipe in 960; in 290 pairs the two first runs are at least 1.4 points apart.'),
 ('simulated-false-alarms', 'evaluation', M, 'test_five_seeds_call_a_difference_in_51_of_1000_pairs_of_equal_recipes',
  'Five seeds call a difference in 51 of 1,000 pairs of equal recipes, 5.1 percent, and in one direction in 39.'),
 ('simulated-one-point', 'evaluation', M, 'test_one_seed_picks_the_worse_recipe_in_216_of_1000_pairs_that_differ_by_a_point',
  'For recipes that differ by one point the first seed alone has the worse one ahead in 216 of 1,000 pairs and the mean of five seeds in 54; five seeds show the difference in 302, never in the wrong direction; for two points it is 51 and 1.'),
 ('simulated-seeds', 'evaluation', M, 'test_three_seeds_can_show_nothing_and_more_seeds_show_more',
  'A difference of one point is shown in 0, 148, 302, and 388 of 1,000 pairs with three, four, five, and six seeds, and in 95 of 200 with eight; a difference of two points in 0, 561, 835, 923, and 200 of 200; the number of splits is 20, 70, 252, 924, 12,870, and 184,756 for three to ten seeds.'),
 ('simulated-rates', 'evaluation', M, 'test_runs_stored_as_rates_count_some_ties_wrong',
  'With every run stored as a rate between 0 and 1 and the means compared as floats, the count differs in 44 of 1,000 pairs, and no verdict changes at this limit; the runs of the lesson are counted alike.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_recipes_of_the_lesson_in_numbers',
  'For the recipes of the lesson: 14, -18, 20, -4, and 13 one seed at a time, 96 and 2 of 252 splits, chances of 0.381 and 0.008, and 48, 1, and 252 splits in one direction.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'compare-recipes-over-several-seeds',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a ticket classifier, and every training recipe was trained and evaluated once, with the seed 0. The new recipe got 812 of 1,000 answers right where the old one got 798, and it shipped as the better one. Trained again with the seed 1, the new recipe got 791 and the old one 809: two runs of one recipe differ by more than the two recipes did.',
  'request': 'A worked Python example of one action: chance(first, second), which pools the runs of two recipes, splits them into two groups of the same sizes in every possible way, and returns the share of the splits in which the groups are at least as far apart as the two recipes are, with the two counts; with gap, the difference of two means as a whole number, and mean; beside shipped, the first run of each recipe one against the other; with the exact output for three recipes with five seeds each and one practice variation, which counts one direction only.',
  'inputs': [
   'RUNS, written inline in solution.py: a dictionary from the name of a recipe to the right answers of its five runs, with the seeds 0 to 4, for the recipes old, new, and wide; EXAMPLES, 1,000; and LIMIT, 0.05',
   'The practice variation adds a fourth recipe, thin, every run of which is below every run of old',
  ],
  'outputs': [
   'mean returns a float; shipped and gap return whole numbers; chance returns the share of the splits, the number of splits that are at least as far apart, and the number of splits',
   'python solution.py prints new against old one seed at a time, the mean of each recipe with its lowest and highest run, and for new and for wide the difference of the means, the count of the splits, the chance, and whether the difference is shown; then OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints, for new, wide, and thin, the splits in which the recipe is at least as far ahead, the chance, and whether it is shown to be ahead, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is trained: the runs are given',
   'Every split is counted, and none is drawn at random; the groups are picked by place, so equal values are different runs; a run is a whole number of right answers and the gap is a whole number, so that a tie is a tie; the split as given counts; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same runs',
   'Ordinary Python only: import itertools and combinations, a list plus a list, enumerate with in on a tuple, a whole number in place of a division, abs, three results from one function, a pair unpacked in the for line with zip and enumerate, min and max, a sign in a format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the five seeds one at a time, the three means with their lowest and highest run, the two verdicts, and OK',
   'Every count equals the one found another way, with the groups chosen by a recursion and their means as exact fractions, for the lesson, for groups of different sizes, and for seeded pairs of simulated recipes',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 1,000 seeded pairs: for equal recipes one seed names a better one in 960 pairs where five seeds call a difference in 51, and for recipes one point apart one seed has the worse one ahead in 216 pairs where five seeds show the difference in 302 and three seeds in none',
  ],
 },
 'python': {'package': 'seed_spread', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/runs.json', 'description': 'The runs of the three recipes exactly as solution.py defines them, with the number of examples and the limit, and the runs of thin from the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('runs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every recipe with its runs, its mean, and its lowest and highest run; what shipped and the difference one seed at a time; for new and for wide the gap, the two counts, the chance, and every split by its gap; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SeedSpreadViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Each recipe is a row of dots on an axis of right answers, in percent, and the digit over a dot is its seed. First the two runs of the seed 0 stand alone in red rings, with a red line over them: 1.4 points apart, which is what shipped. Then the other four seeds of old and new come, and the runs of the two recipes lie across each other; a white mark under a row is its mean, 79.80 and 80.30. Under the rows a bar chart gives all 252 splits of the ten runs by how far the second group is ahead of the first, in quarter points, with white bars for the splits at least as far apart as the two recipes: 96 of them, a chance of 0.381. Then wide comes, with every run above every run of old, and a second bar chart in which only the two outermost splits are white: 2 of 252, a chance of 0.008. Lines at the bottom give what shipped, what five seeds say, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/seedSpreadModel.js, a JavaScript port of mean, gap, and chance, and of the chance of the practice answer, that runs on python/fixtures/runs.json. tests/compare-recipes-over-several-seeds-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for every pair of nine groups both counts equal ones found another way, where a bit pattern says which runs form the first group. The test also asserts that every run is a dot at its number of right answers in the color of its recipe with its seed over it, that the mark of each mean stands under its row, that the two rings and the red line are on the runs of the seed 0, that the bars hold every split once at its difference and mirror each other, that the white part of the bars is exactly the splits at least as far apart, that the two lines of each chart stand at the gap of the two recipes, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
