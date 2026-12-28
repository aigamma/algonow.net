"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/weigh-a-label-by-one-over-the-chance-it-was-picked')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_prompts_in_the_order_of_their_margins',
  'Twenty prompts with margins of two places in rising order: 4 with a chance of 1, on 1 of which the student agrees with the teacher, 6 with a chance of one half, on 4 of which it agrees, and 10 with a chance of one in four, on 9 of which it agrees; 14 of 20 in all, and a seed of 1.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'An index of minus one gives the last part of a row, however long the row is; one over a chance is a number with a point; a number that ends exactly on a 5 after the last place that is kept goes to the even digit; two generators with the same seed hand out the same numbers, each at least 0 and below 1; and a comparison with two signs asks both things.'),
 ('chance-of', 'correctness', L, 'test_chance_of_steps_down_as_the_margin_grows',
  'chance_of gives 1.0 below a margin of 0.2, 0.5 from 0.2 on and 0.25 from 0.5 on; a margin of exactly 0.2 or 0.5 belongs to the step above it; no chance is zero, and a larger margin never has a larger chance.'),
 ('picked', 'correctness', L, 'test_picked_sends_a_prompt_when_its_draw_is_below_its_chance',
  'picked gives each prompt whose draw is below its chance, with that chance, in the order of the prompts; a draw equal to its chance does not pick and a draw of zero always does; every prompt uses up one draw, also one with a chance of 1; with the seed of the lesson eleven prompts are sent, and another seed or a second use of the same generator sends others.'),
 ('plain', 'correctness', L, 'test_plain_counts_every_row_for_one',
  'plain gives on how many rows the student agrees and how many rows there are, as whole numbers: 6 of the 11 labeled prompts and 14 of all 20; it reads the last part of a row, so it takes rows of four parts and rows of three.'),
 ('weighted', 'correctness', L, 'test_weighted_counts_a_label_for_one_over_its_chance',
  'weighted gives the agreeing weight and the whole weight, both with a point: 17.0 of 24.0 for the labels of the lesson; labels of one chance give the plain share; and on 200 seeded lists both sums equal the exact sums of one over each chance.'),
 ('weighted-refuses', 'failure', L, 'test_weighted_refuses_a_chance_that_is_no_chance',
  'A chance of zero, below zero or above 1, or one that is no number, raises ValueError with the id of the first such prompt and the chance in the message; a chance of exactly 1 and a very small one are accepted; a text in the place of a chance raises TypeError.'),
 ('share', 'correctness', L, 'test_share_gives_a_part_of_a_whole_in_percent_with_one_place',
  'share gives 54.5% for 6 of 11, 70.8% for 17 of 24 and 70.0% for 14 of 20; 1 of 16 is told as 6.2% and 3 of 16 as 18.8%; and a share of nothing raises ZeroDivisionError.'),
 ('shipped', 'failure', L, 'test_as_shipped_the_share_of_the_labels_is_15_points_below_the_share_of_all_prompts',
  'As shipped 6 of 11 is told, 54.5%, where the table has 14 of 20, 70.0%: 15.5 points less. The four unsure prompts are more than a third of the labels and a fifth of the prompts. Over a thousand draws of the twenty prompts the plain share is 54.3% on average.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_the_labels_of_each_chance_stand_for_about_the_prompts_of_that_chance',
  'With the rule the 4 labels with a chance of 1 weigh 4 for 4 prompts, the 4 with one half weigh 8 for 6, and the 3 with one in four weigh 12 for 10: 24 for the 20 prompts, of which 17 agree, 70.8%, within a point of the 70.0% of the table.'),
 ('rule-many-draws', 'evaluation', L, 'test_over_a_thousand_draws_the_weighted_share_is_near_the_truth_on_average_and_wide_in_one_draw',
  'Over a thousand draws of the twenty prompts the weighted share is 68.6% on average, where the plain one is 54.3% and the table has 70.0%, and it is the closer one in 773 draws; in a single draw it lies between 12.5% and 91.2%.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the prompts and the labeled prompts as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about three labels with a weight of 1 and one with a weight of 4, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_counts_every_label_in_full',
  'The practice files hold the eleven labeled prompts of the worked example; as shipped they count as 11.0, as if every label had the same weight.'),
 ('starter-catches-wrong-sum', 'failure', L, 'test_starter_check_catches_a_version_that_adds_up_the_weights_or_forgets_the_square',
  'Seven wrong versions are reported by the first check, each with the number it gives: among them the sum of the weights, the sum over the squares, a rounded count, the chances in the place of the weights, and a version that returns nothing.'),
 ('starter-catches-no-label', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_zero_without_a_label',
  'A version that divides by zero when there is no label, and two that give something else than 0.0 for no label, are reported by the second check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Four versions written another way, among them one with lists and sum and one that walks the labels twice, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: 11 labels count as 8.5 labels of equal weight.'),
 ('answer-worth', 'evaluation', L, 'test_answer_gives_the_number_of_labels_of_equal_weight',
  'With the answer the eleven labels count as 576 over 68, 8.47; labels of one weight count in full; one label with a weight of 100 beside 99 with a weight of 1 leaves under 4; on 300 seeded lists the count is never above the number of labels or below 1, is the same when every chance is a fifth, and equals a second way to it.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same labeled prompts.'),
 ('seeded-traffic', 'correctness', M, 'test_the_traffic_has_20000_prompts_and_the_student_agrees_more_often_when_its_margin_is_large',
  'The seeded traffic has 20,000 prompts on 14,315 of which the student agrees with the teacher: on 40.8% of the 2,109 with a chance of 1, on 58.0% of the 5,262 with a chance of one half, and on 82.4% of the 12,629 with a chance of one in four.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_traffic_is_the_same_every_time_and_another_seed_gives_another',
  'The traffic is the same every time, another seed gives another, and each of the 400 draws has a seed of its own.'),
 ('seeded-labels', 'correctness', M, 'test_the_labels_of_a_draw_are_every_unsure_prompt_and_a_part_of_the_others',
  'The first draw sends 7,896 prompts: all 2,109 with a chance of 1, 2,622 of the 5,262 with one half and 3,165 of the 12,629 with one in four; their weights add up to 20,013 for the 20,000 prompts, and a draw has 7,897 labels on average.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_share_of_the_labels_is_8_points_low_in_every_draw',
  'Counted plain, the labels say 63.1% on average where the traffic has 71.6%: 8.4 points less, and less in every one of the 400 draws; a sum over the three chances gives the same share.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_share_is_right_on_average_and_closer_in_every_draw',
  'With the rule the labels say 71.6% on average, with a spread of 0.4 points, which the formula for that spread gives too; the worst of 400 draws is 1.3 points off, and the weighted share is the closer one in every draw.'),
 ('seeded-by-the-size', 'evaluation', M, 'test_dividing_by_the_number_of_all_prompts_is_right_on_average_and_twice_as_loose',
  'The agreeing weight over the 20,000 prompts, and not over the sum of the weights, is right on average too, with a spread of 0.9 points, more than twice that of the rule.'),
 ('seeded-even', 'evaluation', M, 'test_an_even_sample_of_as_many_labels_is_a_little_tighter_and_holds_fewer_unsure_prompts',
  'As many labels picked evenly say 71.6% with a spread of 0.0040, against 0.0043 for the rule; an even sample holds 847 of the 2,109 unsure prompts, where the chances of the lesson send all of them.'),
 ('seeded-smallest', 'failure', M, 'test_labels_of_the_smallest_margins_only_cannot_be_weighed',
  'Sending only the 7,896 prompts with the smallest margins gives labels that say 54.1%; the 12,104 prompts with a larger margin have a chance of zero and no weight.'),
 ('seeded-smaller-chances', 'evaluation', M, 'test_smaller_chances_buy_fewer_labels_and_a_wider_spread',
  'With a chance of one in twenty for the sure prompts 5,373 labels are bought; with the rule they say 71.5%, with a spread of 1.0 point, more than twice that of the chances of the lesson.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_on_the_traffic_the_count_of_equal_labels_is_a_cautious_rule_of_thumb',
  'By the count of the practice answer 7,897 labels are worth 6,334 of equal weight, and 5,373 labels with smaller chances 1,508; measured, the weighted share was as tight as an even sample of 7,011 and of 1,849 labels.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  '6 of 11 as shipped, 17.0 of 24.0 with the rule and 14 of 20 in the table; eleven labels with weights of 1, 2 and 4; 576 over 68 is 8.5 labels of equal weight; and the fifth draw, 0.4954, is just below its chance of one half.'),
 ('prompts-fixture', 'correctness', M, 'test_prompts_fixture_is_the_lesson_input',
  'python/fixtures/prompts.json is the seed and the twenty prompts of the worked example, the twenty numbers that a generator with that seed hands out first, and the labeled prompts of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each prompt its chance, its draw, whether it was sent and its weight; for each chance the prompts, the ones that were sent and their weight; the three shares; and what the labels are worth by both versions of the practice variation.'),
 ('checks-fixture', 'correctness', M, 'test_checks_fixture_is_what_the_lesson_files_give_for_other_inputs',
  'python/fixtures/checks.json holds what the lesson files give for 12 margins, 23 shares, 12 lists of labeled prompts and 6 lists of draws made by hand; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'weigh-a-label-by-one-over-the-chance-it-was-picked',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a small router, the student, from its large assistant, the teacher. A label of the teacher costs a call, so only some prompts are sent to it: every prompt on which the student is unsure, and a part of the others. Then the team asked how often the student agrees with the teacher, and counted on the labeled prompts. But the labeled prompts are not the traffic: the hard ones are all there, and of the easy ones one in four. The count made the student look worse than it is, and no error was raised.',
  'request': 'A worked Python example of one action: count a label for one over the chance it was picked with, and take the share of the agreeing weight in the whole weight. With the count that shipped, every label for one, beside it on the same twenty prompts, the exact output, and one practice variation that tells what labels of unequal weight are worth.',
  'inputs': [
   'PROMPTS, written inline in solution.py: twenty prompts, each an id, the margin of the student, and whether the student agrees with the teacher',
   'SEED: the seed of the generator whose draws pick the prompts; chance_of: the chance of a prompt by its margin, 1.0, 0.5 or 0.25',
   'No files, no network and no clock: the prompts and the seed are in the file',
  ],
  'outputs': [
   'chance_of returns the chance of a margin; picked returns the prompts that were sent, each with its chance; plain returns the agreeing rows and all the rows; weighted returns the agreeing weight and the whole weight; share returns a part of a whole in percent',
   'python solution.py prints the eleven labeled prompts with their margin, chance, weight and whether the student agrees, then the share as shipped, the share with the rule, the share of all twenty prompts, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints how many labels have each weight, what the labels count as in labels of equal weight, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A chance that is not above 0 and at most 1 stops the count with ValueError and the id of the prompt; a share of nothing stops with ZeroDivisionError; the prompts that are handed in are not changed by the functions',
   'What shipped is in the file as plain, and is run on the same labels',
   'Ordinary Python only: a function that leaves at the first test that holds, a row taken apart in a for line, a generator with a seed handed over as a value, a row of four put into a list, the last part of a row with an index of minus one, a comparison that asks two things at once, raise with a message, division with one slash, two values returned and taken apart, a choice between two values in one line, widths and places in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 6 of 11 labeled prompts, 54.5%; with the rule 17.0 of 24.0 by weight, 70.8%; on all 20 prompts 14 of 20, 70.0%',
   'On 200 seeded lists the two sums of weighted equal the exact sums of one over each chance, and a draw equal to its chance does not pick',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for ten wrong versions; four versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On seeded traffic of 20,000 prompts whose labels are bought 400 times, the plain share is 8.4 points low on average and low in every draw; the weighted share is right on average, with a spread of 0.4 points, and closer in every draw; the rivals are measured too: the agreeing weight over the number of all prompts, an even sample of as many labels, labels of the smallest margins only, and smaller chances',
  ],
 },
 'python': {'package': 'pick_weights', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/prompts.json', 'description': 'The seed and the twenty prompts exactly as the file defines them, the twenty numbers that a generator with that seed hands out first, and the labeled prompts of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('prompts.json')},
  {'path': 'python/fixtures/checks.json', 'description': 'What the lesson files give for inputs made by hand: the chance of 12 margins; 23 shares, three of them of nothing; for 12 lists of labeled prompts the plain count, the weighted one and what the labels are worth by both versions of the practice variation; and the prompts that are picked with 6 lists of draws; the test of the animation holds its port of the functions against this file.', 'sha256': sha('checks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the twenty prompts its margin, its chance, its draw, whether it was sent and its weight; for each chance how many prompts have it, how many were sent and what those weigh; the share as shipped, with the rule and of all the prompts; then what the labels are worth by both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/PickWeightsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each prompt has a line, ten lines to a half of the picture: its id and its margin. Then the chance of each, by its margin, and the number it draws: a prompt is sent when its draw is below its chance, and the others say not sent. In red, as shipped, every label counts for 1, with a red box where the rule gives another weight. In green, the rule: the weight of each label, with a green box. Under the prompts stand how many of each chance were sent and what the weights make. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/pickWeightsModel.js, a JavaScript port of chance_of, picked, plain, weighted and share, and of the effective of both practice files, that really picks and weighs the prompts of python/fixtures/prompts.json with the draws of the lesson\'s seed. tests/weigh-a-label-by-one-over-the-chance-it-was-picked-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/checks.json for other inputs, and checks what is drawn at every sampled moment.',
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
