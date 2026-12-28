"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/train-on-halves-of-the-labels-before-buying-more')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_the_runs_of_four_sizes_each_the_double_of_the_one_before',
  'The input is 8, 4, 2, and 1 runs for 400, 800, 1,600, and 3,200 labels, so that every size uses each of the 3,200 labels exactly once; a run is a whole number of right answers among 1,000 gold tickets; students of one size lie up to 5.4 points apart, and one run with 400 labels beats one run with 800.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list zipped with its own tail gives each item with the next one, and nothing for a list of one; sorted on a dictionary gives its keys in order; a range with a step and a slice give the parts; a plus sign in a format shows the sign of a gain.'),
 ('parts', 'correctness', L, 'test_parts_cuts_a_list_into_equal_parts_in_order',
  'parts cuts eight tickets into 2, 4, 8, and 1 parts in order; what is left over at the end is not used; a cut into no parts, or into more parts than there are items, raises ValueError with a message; for 3,200 labels every label is in exactly one part, and the parts of one size lie inside the parts of the next.'),
 ('shipped-one-run', 'failure', L, 'test_what_shipped_is_one_run_of_the_whole_after_the_first_run_of_the_half',
  'gained_once is 0.6 points on the lesson runs; only the first run of each of the two largest sizes is looked at; with the other half first, the same labels say 2.6 points.'),
 ('gains', 'correctness', L, 'test_gains_takes_the_mean_of_every_run_of_each_size',
  'gains gives 3.1125, 2.525, and 1.6 points for the three doublings; for 300 seeded curves every gain equals one computed in exact fractions, and the gains of all doublings add up to the way from the first size to the last.'),
 ('order-of-runs', 'failure', L, 'test_the_order_of_the_runs_changes_what_shipped_and_not_the_rule',
  'With the runs of each size shuffled 50 times, the rule gives the same gains every time, and what shipped says 0.6 points or 2.6, by which half comes first.'),
 ('answers-differ', 'failure', L, 'test_on_the_lesson_runs_the_two_answers_differ',
  'As shipped the gain of 0.6 points is under the bar and the plan is dropped; by the rule the gain of 1.6 points is over it and the next 3,200 labels are bought; the first half was the lucky one, with 82.9% where the other half has 80.9%.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of both printed tables equals the numbers computed in exact fractions, no printed number sits on a rounding edge, and the two lines of the result are the ones the page quotes.'),
 ('sizes-in-order', 'correctness', L, 'test_sizes_are_read_in_order_and_a_size_with_one_run_is_its_own_mean',
  'The order in which the sizes were written down does not matter to either function, and a size with one run is its own mean.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'With one size there is no doubling; the largest size has one run, so its luck is in the last gain, which can come out under zero; and nothing checks that one size is the double of the other.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the runs and the tickets as they are, and parts gives new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped enough says that every label was needed.'),
 ('starter-catches-largest', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_largest_size_when_no_doubling_is_under_the_bar',
  'A version that gives the largest size when no doubling is under the bar is caught by the second check.'),
 ('starter-catches-last', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_last_doubling_under_the_bar',
  'A version that gives the last doubling under the bar in place of the first is caught by the third check.'),
 ('starter-catches-at-the-bar', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_gain_at_the_bar_as_too_little',
  'A version that counts a gain of exactly the bar as too little is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with an index into the sorted sizes, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-enough', 'correctness', L, 'test_answer_gives_the_size_before_the_first_doubling_under_the_bar',
  'On the lesson runs the answer gives None for bars up to 1.6 points, 1,600 up to 2.525, then 800, then 400; a gain of exactly the bar was worth it; for 300 seeded curves and five bars it equals the first doubling under the bar in exact fractions.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the gains of the worked example.'),
 ('runs-fixture', 'correctness', L, 'test_runs_fixture_is_the_lesson_input',
  'runs.json, which the animation runs on, holds exactly the runs, the gold count, the bar, and the tickets that solution.py defines, and the bar of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the runs of each size with their lowest, mean, and highest, the gain of each doubling, what shipped, both answers, the cut, and the practice variation.'),
 ('real-runs', 'evaluation', M, 'test_the_runs_of_the_lesson_are_real_runs_of_a_small_student_in_a_seeded_world',
  'The fifteen runs of the lesson equal the runs of a small student trained again in the seeded world; on 5,000 other gold tickets the last doubling gained 1.44 points and the next one gains 1.3.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_seeded_and_the_student_learns_from_a_teacher_that_is_right_nine_times_in_ten',
  '611 of the 6,400 labels of the teacher are wrong; a student with 8 labels gets 308 of 1,000 gold tickets right and one with 3,200 gets 835; the same seed gives the same world; the 60 worlds of the measurement run from a student at 50.8% to one at 97.0%, and in every one the last doubling and the next truly gain.'),
 ('both-halves-closer', 'evaluation', M, 'test_the_mean_of_both_halves_lies_closer_to_the_truth_than_one_half',
  'One run of each size is off the true gain of the last doubling by 0.835 points on average and by a point or more in 18 of 60 worlds; the mean of both halves by 0.542 and in 8; the single run lies closer in 17 worlds; one run says no gain at all in 5 worlds and the mean in 3.'),
 ('decisions', 'evaluation', M, 'test_at_the_bar_the_two_ways_decide_differently_in_eleven_worlds',
  'At the bar the two ways decide differently in 11 worlds; where the rule says stop the next doubling truly gains 0.63 points on average, and where what shipped says stop 0.9; of 11 worlds whose next doubling gains under half a point the rule still buys in 4.'),
 ('spread-fails', 'failure', M, 'test_the_spread_of_two_halves_is_no_measure_of_the_noise',
  'Buying only when the gain is more than the two halves lie apart stops 19 purchases whose next doubling truly gains 1.15 points on average; two runs lie under 0.3 points apart in 6 worlds and over 2 in 9.'),
 ('forecast', 'evaluation', M, 'test_the_last_gain_forecasts_the_next_better_than_a_line_or_a_carried_bend',
  'As a forecast of the next doubling the last gain is off by 0.662 points on average, a straight line over the three doublings by 0.985, and the bend carried on by 0.972; the next doubling truly gains 0.83 of the last on average.'),
 ('gold-ruler', 'failure', M, 'test_a_gold_set_of_1000_tickets_is_a_coarse_ruler',
  'Read on 4,000 gold tickets the last doubling is off by 0.29 points on average and never by a point; after buying, one run on the 1,000 gold tickets of the team shows no gain or a loss in 11 of 60 worlds, and in the world of the lesson it shows 83.5% again.'),
 ('looking-back', 'evaluation', M, 'test_looking_back_how_many_labels_were_enough_depends_on_the_bar',
  'With a bar of 2 points every doubling was worth its price in 26 of 60 worlds, and 400, 800, and 1,600 labels were enough in 18, 8, and 8; with a bar of 1 point in 41, 5, 8, and 6; in 30 worlds each doubling gained less than the one before.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'train-on-halves-of-the-labels-before-buying-more',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit bought 3,200 teacher labels and trained a student on them. The plan to buy 3,200 more was dropped on the strength of two single runs: the student trained on all the labels scored 0.6 points over the student of last month, trained on the first half, and a doubling has to gain a point to be worth its price. One run is one draw: the other half of the same labels gives a student 2 points worse.',
  'request': 'A worked Python example of one action: train the student on every equal part of the labels that are there, take the mean of the runs of each size as one point of a learning curve, and read with gains(runs) what each doubling gained; beside gained_once, which is what shipped; with parts, the cut into equal parts, the exact output for fifteen real runs, and one practice variation that finds how many labels were enough.',
  'inputs': [
   'RUNS, GOLD, LEAST, and TICKETS, written inline in solution.py: the right answers of 8, 4, 2, and 1 runs for 400, 800, 1,600, and 3,200 labels on the same 1,000 gold tickets, a bar of 1.0 points, and eight tickets to show the cut',
   'The runs are recorded from a small student in a seeded world, which the tests train again; the practice variation has the same runs and a bar of 2.0 points',
  ],
  'outputs': [
   'parts returns a list of lists; gained_once returns points; gains returns a list of triples: the size before, the size after, and the points gained',
   'python solution.py prints the cut of eight tickets, the curve with the lowest, mean, and highest accuracy of each size, the gain of each doubling, both answers, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the gains, how many labels were enough for two bars, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called in the lesson files, and the student of the tests is a word counter in plain Python',
   'The parts are equal and do not overlap, so that every label is used exactly once at each size; every run is scored on the same gold tickets; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two readings can be compared on the same runs',
   'Ordinary Python only: a dictionary of lists, a guard that raises ValueError, whole division, a range with a step and a slice, sorted on a dictionary, indexes from the end, sum, len, min and max, zip of a list with its own tail, a tuple of three taken apart in a loop, a sign in a format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the cut, the two tables, the two answers, and OK',
   'Every gain equals one computed in exact fractions, for the lesson and for 300 seeded curves, and the fifteen runs of the lesson equal the runs of the student trained again',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'Both readings are measured against the truth in 60 seeded worlds: one run of each size is off by 0.835 points on average and the mean of both halves by 0.542, and the limits are measured too: a gold set of 1,000 tickets is a coarse ruler',
  ],
 },
 'python': {'package': 'label_curve', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/runs.json', 'description': 'The runs, the gold count, the bar, and the tickets exactly as solution.py defines them, and the bar of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('runs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The runs of each size with their lowest, mean, and highest, the gain of each doubling, what shipped, both answers, the cut, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LabelCurveViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Four columns stand for 400, 800, 1,600, and 3,200 labels, a doubling apart, over a bar that shows the cut of the labels into 8, 4, 2, and 1 parts. A dot for every student comes in at the height of its accuracy. Brackets show how far the students of one size lie apart. Then a red line joins the two runs that were compared as shipped, the first half and the whole, with its gain, and the two parts of the labels are marked. Then a green bar marks the mean of each column, a green curve joins the means, and each step gets the gain of its doubling. A table at the right lists the means and the gains beside the bar. Lines at the bottom give both answers and the result of the practice variation, and an amber frame marks the size that was enough. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/labelCurveModel.js, a JavaScript port of parts, gained_once, and gains, and of the enough of the practice answer, that runs on python/fixtures/runs.json. tests/train-on-halves-of-the-labels-before-buying-more-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 400 seeded curves every gain equals one computed with crossed sums of whole numbers, what shipped is the first run of each of the two largest sizes, and enough is the size before the first doubling under the bar; a second set of runs, in which the two answers fall the other way round, is traced, captioned, and drawn. The test also asserts that every run is a dot in the column of its size at the height of its accuracy, that the bar of each size is cut into as many equal parts as it has runs, that the brackets span the lowest and the highest run, that the red line joins the first run of the half to the run of the whole and marks their parts, that the green bars stand at the means computed from whole numbers and the gains under the middle of each step, that the table lists the same numbers, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
