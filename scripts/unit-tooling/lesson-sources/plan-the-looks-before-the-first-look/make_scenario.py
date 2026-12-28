"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/plan-the-looks-before-the-first-look')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_looks_at_500_tickets',
  'The input is ten looks, fifty tickets apart, with counts that only grow; the prompts are further apart than 1.96 at the third look and at no other, and never as far as 2.81.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'enumerate counts from 1 beside a triple that is taken apart; inv_cdf gives 1.96 for 0.975 and refuses a chance of 1; a return inside a loop ends a function at the first value that fits, and None comes back when none does.'),
 ('shipped-first-look', 'failure', L, 'test_as_shipped_the_first_look_beyond_the_bound_for_one_look_ends_the_evaluation',
  'As shipped the third look, at 2.12, ends the evaluation and prompt B ships after 150 tickets, though no later look is beyond the bound and the last one is at 0.41.'),
 ('apart', 'correctness', L, 'test_apart_counts_only_the_tickets_that_one_prompt_got_right',
  'apart is the tickets that speak for prompt B less the half that chance would give, in units of the spread of as many coin tosses, nothing when no ticket is apart, and below nothing when prompt A is ahead.'),
 ('bound', 'evaluation', L, 'test_bound_for_shares_one_chance_of_a_false_alarm_among_the_looks',
  'bound_for gives 1.96 for one look and 2.81 for each of ten; every look more raises the bound, and for any number of looks the chances that the looks spend add up to the one chance.'),
 ('rule-runs-on', 'evaluation', L, 'test_with_the_rule_no_look_is_beyond_the_shared_bound_and_the_evaluation_runs_to_its_end',
  'With the shared bound no look of the lesson stops the evaluation; a look that is exactly at the bound counts as beyond it, and a look at which prompt A is far ahead stops it for prompt A.'),
 ('lines', 'correctness', L, 'test_better_and_told_say_which_prompt_a_distance_speaks_for',
  'better names prompt B above nothing and prompt A below it, and told writes the line of a look that was found or of none.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the list of looks as it was.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about bounds that do not go down, and writes nothing to stderr.'),
 ('starter-catches-zero', 'failure', L, 'test_starter_check_catches_a_version_that_numbers_the_looks_from_nothing',
  'A version that numbers the looks from nothing gives the first look a share of nothing, and is reported without a traceback.'),
 ('starter-catches-sum', 'failure', L, 'test_starter_check_catches_a_version_whose_shares_do_not_add_up_to_the_one_chance',
  'A version whose shares are not divided by their sum, and one that takes one side of the bell alone, spend more than the one chance and are caught by the first check.'),
 ('starter-catches-reversed', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_early_looks_the_larger_shares',
  'A version that gives the early looks the larger shares has bounds that go up, and is caught by the second check.'),
 ('starter-catches-other-growth', 'failure', L, 'test_starter_check_catches_a_version_whose_shares_grow_another_way',
  'A version whose shares grow with the square of the number of the look is caught by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that adds up the parts with sum and range and builds the bounds in one line prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-shares', 'evaluation', L, 'test_answer_gives_every_look_a_share_in_proportion_to_its_number',
  'The answer gives bounds from 3.32 down to 2.61, and the tenth look of its evaluation, at 2.76, is the first beyond its own; for any number of looks the shares are in proportion to the number of the look and add up to the one chance.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with apart and bound_for of the worked example and another evaluation of ten looks.'),
 ('looks-fixture', 'correctness', L, 'test_looks_fixture_is_the_lesson_input',
  'python/fixtures/looks.json is the ten looks of the worked example and the ten of the practice variation, with the chance of a false alarm.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: how far apart the prompts are at every look, the bound for one look and for ten, where each of them stops the evaluation, and the bounds and the result of both versions of the practice variation.'),
 ('seeded-evaluations', 'correctness', M, 'test_the_seeded_evaluations_are_2000_runs_of_500_tickets_with_up_to_twenty_looks',
  'The seeded evaluations are 2,000 runs of 500 tickets with a tally after every 25, and the same seed gives the same runs.'),
 ('seeded-shipped', 'failure', M, 'test_stopping_at_the_first_look_beyond_1_96_calls_a_difference_in_366_of_2000_evaluations_of_equal_prompts',
  'With two equally good prompts and ten looks, stopping at the first look beyond 1.96 calls a winner in 366 of 2,000 evaluations, where one look at the end calls a difference in 93.'),
 ('seeded-shared', 'evaluation', M, 'test_with_a_shared_bound_49_of_2000_evaluations_of_equal_prompts_are_stopped',
  'With the shared bound 2.81, 49 of 2,000 evaluations of equal prompts are stopped; the one bound for all ten looks that stops 94 is 2.555.'),
 ('seeded-more-looks', 'failure', M, 'test_every_look_more_adds_false_alarms_as_shipped_and_none_with_the_rule',
  'As shipped 93, 148, 243, 282, 366, and 468 evaluations of equal prompts are stopped with 1, 2, 4, 5, 10, and 20 looks; with the rule 93, 76, 68, 55, 49, and 26.'),
 ('seeded-price', 'evaluation', M, 'test_when_prompt_b_is_better_by_5_points_the_shared_bound_finds_it_half_as_often_as_one_look_at_the_end',
  'With prompt B better by 5 points, one look at the end finds it in 862 of 2,000 evaluations and the shared bound in 444; as shipped 1,192 are stopped, 27 of them for prompt A.'),
 ('seeded-gain', 'evaluation', M, 'test_when_prompt_b_is_better_by_10_points_looking_early_saves_two_fifths_of_the_tickets',
  'With prompt B better by 10 points the shared bound stops 1,706 of 2,000 evaluations and the 2,000 use 299.5 tickets on average, where one look at the end uses 500.'),
 ('seeded-growing', 'evaluation', M, 'test_shares_that_grow_with_the_number_of_the_look_find_more_than_equal_shares',
  'With shares in proportion to the number of the look, 41 of 2,000 evaluations of equal prompts are stopped, and a difference of 5 points is found in 525 where equal shares find it in 444.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 394 of 2,000 evaluations of equal prompts are stopped as shipped and 47 with the rule.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'plan-the-looks-before-the-first-look',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compares a new prompt with the one in use, on tickets that are graded as they come in. The team looked at the result after every fifty tickets, and stopped at the first look at which the two prompts were further apart than 1.96, the bound for one look. That was the third look, and the new prompt shipped. After 500 tickets nothing was left of the difference.',
  'request': 'A worked Python example of one action: decide the number of looks before the first one, share the one chance of a false alarm among them, and find the first look that is beyond the shared bound, if there is one. With the stop that shipped beside it, the exact output for ten looks, and one practice variation in which later looks get a larger share.',
  'inputs': [
   'LOOKS, written inline in solution.py: ten looks at one evaluation, each with the tickets so far, how many of them only prompt A got right, and how many only prompt B got right; and ALARM, the chance of a false alarm, 0.05',
   'No files and no network: a look is a tuple of three counts',
  ],
  'outputs': [
   'apart returns how far apart the prompts are at a look; bound_for the bound for each of several looks that share one chance; first_beyond the number, the tickets, and the distance of the first look beyond a bound, or None',
   'python solution.py prints the bound for one look and the look that ended the evaluation as shipped, the shared bound and that no look is beyond it, the distance at the last look, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the bounds from the first look to the last, the look that is beyond its bound, what one bound for all looks finds, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The bound for each of k looks is the value that a normal number stays under with the chance 1 - alarm / (2 k); a look at the bound counts as beyond it, for either prompt; the list of looks is not changed',
   'What shipped is in the file as first_beyond with the bound for one look, on the same looks',
   'Ordinary Python only: a triple taken apart beside a counted place, statistics.NormalDist and inv_cdf, abs, math.sqrt, a return inside a loop, None and is None, three values as one result, the last item of a list, .2f, and assert with a message; no classes of its own, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: look 3 at 2.12 ends the evaluation as shipped, and with the shared bound 2.81 no look does',
   'For any number of looks the chances that the looks spend add up to the one chance, and every look more raises the bound',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded evaluations of two equally good prompts with ten looks, 366 are stopped as shipped and 49 with the shared bound; the price is measured too: a difference of 5 points is found in 444 evaluations where one look at the end finds it in 862',
  ],
 },
 'python': {'package': 'planned_looks', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/looks.json', 'description': 'The ten looks of the worked example and the ten looks of the practice variation exactly as the files define them, with the chance of a false alarm; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('looks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'How far apart the prompts are at every look, the bound for one look and the shared bound, the look at which each of them stops the evaluation or none, and for both versions of the practice variation the bounds and the look that is beyond its bound, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/PlannedLooksViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A red line stands at 1.96, the bound for one look. Three squares come in, one for each look, as high as the prompts are apart, and the third is above the red line: as shipped the evaluation ends there. Then a green line appears at 2.81, the bound that ten looks share, the seven other squares come in, and none reaches it; the last one, after 500 tickets, is at 0.41. Amber marks show the bounds of the practice variation, three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/plannedLooksModel.js, a JavaScript port of apart, bound_for, first_beyond, and better, of the formulas behind statistics.NormalDist().inv_cdf, and of both versions of bounds of the practice variation, that really computes on python/fixtures/looks.json. tests/plan-the-looks-before-the-first-look-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port against values of the standard library and on seeded looks, and checks what is drawn at every sampled moment.',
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
