"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/pareto-front-of-accuracy-and-cost')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_configurations_in_order_of_cost',
  'The input is eight configurations written from the cheapest to the dearest, with eight different costs; the accuracy does not rise all the way with the cost: medium-rag-8k and large are less accurate than a cheaper configuration; the target is 85.0.'),
 ('pairs-compare', 'correctness', L, 'test_a_pair_of_numbers_is_compared_from_the_left',
  'A pair of numbers is compared from the left: the cost decides first, and of two equal costs the higher accuracy written with a minus sign comes first; and and or give True and False; sorted with a key of cost and name puts the cheapest first.'),
 ('beats', 'correctness', L, 'test_beats_needs_no_worse_on_both_counts_and_better_on_one',
  'beats is true for better on both counts, for equal on one and better on the other, and false for a twin, for itself, for more accurate and dearer, for cheaper and less accurate, and for worse on both; no two of the eight configurations beat each other both ways.'),
 ('shipped-most-accurate', 'failure', L, 'test_what_shipped_is_the_most_accurate_one_whatever_it_costs',
  'best_shipped returns large-rag for the eight configurations, the first of two equal accuracies though it costs nine times as much, and a configuration a tenth of a point better at a thousand times the cost.'),
 ('beaten-by', 'correctness', L, 'test_beaten_by_names_the_cheapest_configuration_that_beats_one',
  'beaten_by returns medium-rag for medium-rag-8k and for large and None for the other six; of three configurations that beat one it returns the cheapest, of two that cost the same the more accurate one in either order of the list, and the configuration itself, not a copy.'),
 ('front', 'correctness', L, 'test_the_front_is_what_no_other_configuration_beats',
  'front returns small, small-rag, small-rag-8k, medium, medium-rag and large-rag, cheapest first and rising in accuracy, the configurations that beaten_by finds nothing for, and for every prefix of the list the front found another way, by sorting once and walking the costs upward.'),
 ('twins-and-ties', 'correctness', L, 'test_twins_stay_together_and_equal_accuracy_keeps_the_cheapest',
  'Two configurations that are equal on both counts both stay on the front in the order of their names; of equal accuracies only the cheapest is left, and of equal costs only the most accurate.'),
 ('any-order', 'correctness', L, 'test_the_order_of_the_list_does_not_matter',
  'A shuffled and a reversed list give the same front and the same choice.'),
 ('cheapest-reaching', 'correctness', L, 'test_the_cheapest_configuration_that_is_accurate_enough',
  'cheapest_reaching returns the right configuration for thirteen targets, medium-rag for 85.0, large-rag for 86.1, and None for 86.5; for 84.0 it returns medium-rag and never large, which reaches the target and is not on the front.'),
 ('two-choices', 'failure', L, 'test_the_two_choices_are_both_on_the_front_and_4_20_apart',
  'What shipped is large-rag and the rule picks medium-rag: both on the front, 0.4 points and 4.20 apart, the one at more than 3.2 times the cost of the other; accuracy for a dollar would pick small, at 71.0.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the configurations, every call of front returns a new list, and the configurations themselves are handed on.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says nothing beats large on all three and shows the six configurations it has on the front, and writes nothing to stderr.'),
 ('starter-catches-all-strict', 'failure', L, 'test_starter_check_catches_a_version_that_wants_the_winner_better_on_all_three',
  'A version that wants the winner better on all three is caught by the third check, in which a configuration that is only faster beats its slower equal.'),
 ('starter-catches-slow-is-better', 'failure', L, 'test_starter_check_catches_a_version_that_takes_more_seconds_for_better',
  'A version that takes more seconds for better is caught by the first check.'),
 ('starter-catches-better-only', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_seconds_only_as_a_way_to_be_better',
  'A version that counts the seconds only as a way to be better still lets a slower configuration beat large, and is caught by the first check.'),
 ('starter-catches-worse-only', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_seconds_only_as_a_way_to_be_worse',
  'A version that counts the seconds only as a way to be worse is caught by the third check.'),
 ('starter-catches-one-is-enough', 'failure', L, 'test_starter_check_catches_a_version_in_which_one_good_count_is_enough',
  'A version in which being no worse on one count is enough is caught by the first or the second check.'),
 ('starter-catches-equals-beat', 'failure', L, 'test_starter_check_catches_a_version_in_which_a_configuration_beats_its_equal',
  'A version in which a configuration beats its equal makes every configuration beat itself, leaves the front empty, and is caught by the first check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_that_compares_three_numbers_at_once_also_prints_the_expected_output',
  'A version written another way, which compares three numbers place by place, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-three-counts', 'correctness', L, 'test_answer_counts_the_seconds_as_a_third_thing_to_be_better_or_worse_on',
  'With the seconds counted seven configurations are on the front, large among them and medium-rag-8k not, as the front worked out from its definition on triples; beats gives the right verdict for seven pairs that differ in one or more counts, and no two configurations beat each other both ways.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the worked solution\'s beaten_by and front unchanged, and the starter begins from the worked solution\'s beats.'),
 ('configs-fixture', 'correctness', L, 'test_configs_fixture_is_the_lesson_input',
  'configs.json, which the animation runs on, holds exactly the target and the configurations that solution.py defines, and the configurations of the practice variation with their seconds.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every configuration with whether it is on the front and what beats it, the front, the two choices and the difference between them, and the front of the practice variation.'),
 ('random-fronts', 'correctness', M, 'test_random_configurations_have_the_front_that_another_way_finds',
  'For three thousand seeded random sets of configurations, 1,436 of them with two equal configurations, the front equals the one found by sorting once and walking the costs upward, and each of the 16,506 beaten configurations is beaten by one that is on the front.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_has_the_front_of_three_counts',
  'For two thousand seeded random sets the practice answer has the front that the definition on triples gives; a third count puts more on the front in 1,028 sets and fewer in 149.'),
 ('simulated-evaluations', 'evaluation', M, 'test_the_simulated_evaluations_are_200_of_24_configurations_each',
  'The measurement is 200 simulated evaluations of 24 configurations each, costing between a quarter of a dollar and eight dollars, and in each the front equals the one found another way.'),
 ('simulated-beaten', 'evaluation', M, 'test_more_than_half_of_the_configurations_are_beaten_on_both_counts',
  '2,265 of the 4,800 simulated configurations are on a front and 2,535 are beaten on both counts.'),
 ('simulated-dearest', 'evaluation', M, 'test_the_dearest_configuration_is_beaten_in_160_of_200_evaluations',
  'The dearest configuration of an evaluation is beaten on both counts in 160 of the 200, and is the most accurate one in 42.'),
 ('simulated-costs', 'evaluation', M, 'test_the_most_accurate_one_costs_5_41_and_one_that_reaches_85_costs_2_14',
  'The most accurate configuration costs 5.405 on average at an accuracy of 92.0; the cheapest one on the front that reaches 85 costs 2.138, and the one that reaches 88 costs 3.126; some configuration reaches both targets in every evaluation.'),
 ('simulated-ratio', 'evaluation', M, 'test_accuracy_for_a_dollar_picks_the_cheapest_configuration_in_174_evaluations',
  'Accuracy for a dollar picks the cheapest configuration in 174 of the 200 evaluations, 23.4 points under the most accurate one on average.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_eight_configurations_of_the_lesson_in_numbers',
  'For the eight configurations of the lesson, six are on the front and two are beaten; what shipped costs 6.10 and the choice of the rule 1.90, 3.21 times apart, which is 4,200 dollars on a million requests.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'pareto-front-of-accuracy-and-cost',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit evaluated eight configurations of its support assistant, each with an accuracy on the evaluation set and a cost for a thousand requests. The report that shipped listed them by accuracy, and the team took the first one: 0.4 points above the next, at more than three times its cost. Two of the eight were worse than another one on both counts, and the report did not show it.',
  'request': 'A worked Python example of one action: front(configs), which returns the configurations that no other one beats on accuracy and cost, cheapest first, with beats, the test for one pair, beaten_by, which names what beats a configuration, and cheapest_reaching, which picks the cheapest configuration on the front that is accurate enough; beside best_shipped, what shipped; with the exact output for eight configurations and one practice variation, a third count.',
  'inputs': [
   'CONFIGS, written inline in solution.py: eight configurations, each with a name, an accuracy in percent, and a cost in dollars for a thousand requests',
   'TARGET = 85.0: the accuracy that the assistant needs',
   'The practice variation gives every configuration the seconds that a reply takes',
  ],
  'outputs': [
   'beats returns True or False; beaten_by returns a configuration or None; front returns a list of configurations sorted by cost and name; cheapest_reaching returns a configuration or None',
   'python solution.py prints one line for each configuration with its accuracy, its cost, and whether it is on the front (medium-rag-8k and large are not: medium-rag is better on both counts), then what shipped (large-rag, 86.4 at 6.10), the choice of the rule (medium-rag, 86.0 at 1.90), the difference (0.4 points, 4.20), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the eight configurations with their seconds and whether each is on the front of three counts (7 of 8, large among them), and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Two configurations that are equal on both counts do not beat each other; what beats a configuration is named from the front; the front does not depend on the order of the list; a target that nothing reaches gives None; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two choices can be compared on the same configurations',
   'Ordinary Python only: a list of dictionaries, and and or, a function that returns True or False, None for nothing yet, continue, pairs compared from the left, a loop inside a loop, sorted with a key, return inside a loop, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of eight configurations, the two choices, the difference, and OK',
   'For three thousand seeded random sets of configurations with twins and equal values the front equals one found another way, by sorting once and walking the costs upward, and every beaten configuration is beaten by one that is on the front',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version that compares three numbers place by place prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 200 simulated evaluations of 24 configurations each: 2,535 of 4,800 configurations are beaten on both counts, the dearest one is beaten in 160 evaluations, and the most accurate one costs 5.41 on average where the cheapest that reaches 85 costs 2.14',
  ],
 },
 'python': {'package': 'pareto_front', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/configs.json', 'description': 'The target and the eight configurations exactly as solution.py defines them, and the same configurations with the seconds of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('configs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every configuration with whether it is on the front and what beats it, the front, the two choices and the difference between them, and the front of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ParetoFrontViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. A plot has the cost for a thousand requests to the right and the accuracy upward, and the eight configurations appear as named points from the cheapest to the dearest. An amber ring marks the one that was taken as shipped: large-rag, the highest point, far to the right. Then medium-rag-8k and large turn red, and a line joins each to medium-rag, which is more accurate than either and costs less. A green line of steps is drawn through the other six, the front: to the right at the accuracy of one configuration, then up to the next. A dotted green line marks the accuracy that the assistant needs, 85.0, and a green ring marks medium-rag, the first point of the front above it. Lines at the bottom name what shipped, the two beaten configurations, the choice of the rule, and the difference of 0.4 points for 4.20, and the last step gives the result of the practice variation, in which the seconds are counted and large is back on the front. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/paretoFrontModel.js, a JavaScript port of best_shipped, beats, beaten_by, front, cheapest_reaching, and the practice answer\'s beats with the seconds, that runs on python/fixtures/configs.json. tests/pareto-front-of-accuracy-and-cost-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port has the front found another way for every prefix of the list and in reversed order, that the points come before the marks and the front after the beaten ones are named, that every point is drawn at its cost and accuracy with its name beside it, that red marks the two beaten configurations only and the two rings stand on the two choices, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
