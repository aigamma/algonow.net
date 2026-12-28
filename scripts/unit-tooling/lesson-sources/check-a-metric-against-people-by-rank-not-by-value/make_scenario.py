"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/check-a-metric-against-people-by-rank-not-by-value')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_summaries_with_a_score_and_the_points_of_three_raters',
  'The input is twelve summaries: eleven with scores from 58 to 90 and 10 to 14 points, and an empty one with a score of 4 and 3 points; five summaries have 12 points and three have 13.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'Tuples sort by their first part and then by their second; a list times a number repeats it; a tuple inside a tuple is taken apart in the line of a loop; zip stops at the shorter list.'),
 ('shipped-values', 'failure', L, 'test_what_shipped_is_the_correlation_of_the_values',
  'The correlation of the values is 0.8207 with the empty summary and -0.0961 without it, the same whichever list comes first, and equal to the correlation of the statistics module.'),
 ('ranks', 'correctness', L, 'test_ranks_gives_equal_values_the_mean_of_the_ranks_they_take_up',
  'ranks gives 1 to the smallest value and lets equal values share the mean of the ranks that they take up; for the points of the lesson, five summaries get 6 and three get 10; for 400 seeded lists every rank equals one made from its definition, and the ranks add up to the same sum with ties or without.'),
 ('correlation', 'correctness', L, 'test_correlation_is_the_one_of_the_statistics_module',
  'correlation is 1 for a rising line, -1 for a falling one, 0.806 for a rising curve, and None for a list that does not vary; for 400 seeded pairs of lists it equals the correlation of the statistics module, lies between -1 and 1, and does not change with another unit or another zero.'),
 ('by-rank', 'correctness', L, 'test_by_rank_is_the_correlation_of_the_ranks',
  'by_rank is 0.1023 with the empty summary and -0.183 without it, and 1 for a rising curve; for 400 seeded pairs of lists it equals the correlation of ranks made from their definition and the ranked correlation of the statistics module, and a change of scale that keeps the order changes nothing.'),
 ('far-out', 'failure', L, 'test_one_summary_far_out_moves_the_values_and_not_the_ranks',
  'With the empty summary at a score of 54, 4, or -1000, the correlation of the values is 0.443, 0.8207, or 0.9307; the correlation of the ranks is the same for all three.'),
 ('two-numbers', 'failure', L, 'test_on_the_lesson_summaries_the_two_numbers_differ',
  'As shipped the number is 0.82 and by the rule 0.10, and neither sits on a rounding edge.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the summary with ranks made from their definition, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A rank does not say how far apart two values lie; with three summaries the result can take four values only; raters who give every summary the same mark leave nothing to compare.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave both lists and the scores as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the result is measured once, with every summary in.'),
 ('starter-catches-last-only', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_the_last_pair_only',
  'A version that leaves out the last pair only is caught by the second check, in which the pair far out comes first.'),
 ('starter-catches-one-list', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_a_pair_out_of_one_list_only',
  'A version that leaves a pair out of one list only pairs the wrong values, and the first check sees it.'),
 ('starter-catches-none', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_pass_over_none',
  'A version that compares None with a number raises an error, which the last check reports without a traceback.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with del on copies of the lists and min over pairs, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-lowest', 'correctness', L, 'test_answer_gives_the_lowest_result_and_the_place_that_was_left_out',
  'Without s12 the correlation of the values falls to -0.0961 and that of the ranks to -0.183; when no result is left the answer gives None for both; of equal results it gives the first place; for 300 seeded pairs of lists and both measures it equals the lowest of all results made one by one.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the functions of the worked example.'),
 ('scores-fixture', 'correctness', L, 'test_scores_fixture_is_the_lesson_input',
  'scores.json, which the animation runs on, holds exactly the twelve summaries that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each summary with its score, its points, and its two ranks, both correlations, and the practice variation.'),
 ('seeded-worlds', 'evaluation', M, 'test_the_worlds_are_1000_seeded_sets_of_twelve_summaries_of_four_kinds',
  'The measurement is 1,000 seeded sets of twelve summaries for each of four kinds of metric; the same seed gives the same sets, and in every set both lists vary.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_sets_both_numbers_are_the_ones_made_another_way',
  'For all 4,000 sets the correlation equals the one of the statistics module, and the correlation of the ranks equals one made from ranks by their definition.'),
 ('seeded-broken', 'evaluation', M, 'test_one_broken_summary_makes_unrelated_numbers_look_related_by_value',
  'With a metric that has nothing to do with the quality and one empty summary among twelve, the correlation of the values is 0.723 on average and at least 0.5 in 978 of 1,000 sets; that of the ranks is 0.237 on average and at least 0.5 in 156.'),
 ('seeded-luck', 'failure', M, 'test_without_a_broken_summary_both_say_nothing_and_twelve_summaries_are_few',
  'With nothing broken both are 0 on average; by luck the correlation of the ranks is 0.5 or more in 47 of 1,000 sets and that far from 0 either way in 94; with 50 summaries in none.'),
 ('seeded-related', 'evaluation', M, 'test_where_the_metric_does_follow_the_quality_the_ranks_lose_little',
  'For a metric that follows the quality in a straight line the correlation of the ranks is 0.779 where that of the values is 0.802; for one that follows it on a curve, 0.829 against 0.803.'),
 ('seeded-leave-one-out', 'evaluation', M, 'test_leaving_one_summary_out_shows_what_hangs_on_it',
  'With one broken summary the correlation of the values falls by 0.5 or more in 797 of 1,000 sets when one summary is left out, always the broken one; the correlation of the ranks never falls by more than 0.445.'),
 ('seeded-fifty', 'evaluation', M, 'test_with_fifty_summaries_one_broken_one_weighs_less',
  'With one empty summary among 50 the correlation of the values is still 0.37 on average and at least 0.5 in 78 of 1,000 sets; that of the ranks is 0.061 and never that high.'),
 ('seeded-pairs', 'evaluation', M, 'test_the_share_of_pairs_that_both_order_alike_is_as_steady_as_the_ranks',
  'Of the 66 pairs of twelve summaries about 55 are tied in neither list; both lists order 59.7 in 100 of them alike with one broken summary, 49.8 with none, and 85.6 to 88.4 where the metric follows the quality.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'check-a-metric-against-people-by-rank-not-by-value',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit scores summaries of support conversations with an automatic metric, from 0 to 100. Before the metric was used to choose between prompts, twelve summaries were also rated by three people. The comparison that shipped was the correlation of the values, 0.82, and the metric was trusted. One of the twelve was an empty summary, which the metric and the people both put at the very bottom; without it the correlation is -0.10.',
  'request': 'A worked Python example of one action: by_rank(xs, ys), which replaces each value by its rank, lets equal values share the mean of the ranks that they take up, and correlates the ranks; beside the correlation of the values, which is what shipped; with the exact output for twelve summaries and one practice variation that leaves each summary out in turn.',
  'inputs': [
   'SCORES, written inline in solution.py: twelve summaries, each with the score of the metric from 0 to 100 and the points of three raters added, from 3 to 15',
   'The practice variation has the same scores and the functions of the worked example',
  ],
  'outputs': [
   'ranks returns a list of ranks as floats; correlation and by_rank return a number from -1 to 1, or None for a list that does not vary',
   'python solution.py prints each summary with its score, its points, and its two ranks, then both correlations, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints, for each correlation, its value with all summaries and its lowest value with one left out, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called and no person is asked: the scores and the points are given',
   'The ranks begin at 1 and add up to the same sum with ties or without; a change of scale that keeps the order does not change the correlation of the ranks; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two numbers can be compared on the same summaries',
   'Ordinary Python only: a dictionary of pairs taken apart in the line of a loop, three running sums in one loop over zip, a power and math.sqrt, a guard that returns None, enumerate and a list of pairs that is sorted, a list of a given length filled by place, a while loop inside a while loop, a slice, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the twelve rows, the two results, and OK',
   'Every rank equals one made from its definition and every correlation equals the one of the statistics module, for the lesson, for 400 seeded pairs of lists, and for 4,000 seeded sets of summaries',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'Both numbers are measured on seeded sets: with one empty summary among twelve and no relation, the correlation of the values is at least 0.5 in 978 of 1,000 sets and that of the ranks in 156, and the limit of twelve summaries is measured too',
  ],
 },
 'python': {'package': 'rank_agreement', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/scores.json', 'description': 'The twelve summaries with their score and their points exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('scores.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each summary with its score, its points, and its two ranks, both correlations, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RankAgreementViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. At the left the twelve summaries come in as dots at their values: the score of the metric across and the points of the raters up; eleven form a cloud and the empty one lies far out. A red line that fits the dots best is drawn, with the correlation that shipped. Then every dot moves to the picture at the right, to the place of its rank by the metric and its rank by the people, and the empty summary is one step from its neighbors. Rings mark the summaries that share a rank. A green line that fits the ranks best is drawn, nearly level, with the correlation of the rule. Lines at the bottom give both results and the result of the practice variation, with an amber ring around the summary that is left out. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/rankAgreementModel.js, a JavaScript port of correlation, ranks, and by_rank, and of the lowest of the practice answer, that runs on python/fixtures/scores.json. tests/check-a-metric-against-people-by-rank-not-by-value-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 500 seeded pairs of lists every rank equals one made from its definition, every correlation equals one made from sums of values, squares, and products, the line that fits goes through the middle of its cloud, and the lowest result with one summary left out equals the lowest of all results made one by one. The test also asserts that every summary is a dot at its two values and then at its two ranks, worked out from the scales, that halfway through the move every dot is halfway, that the red and the green line are the lines of least squares of their pictures, that the rings stand around exactly the summaries that share a rank, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
