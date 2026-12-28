"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-a-probability-with-the-brier-score')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_tickets_and_three_models_of_which_two_make_the_same_calls',
  'The input is twelve tickets of which four were urgent, and three models: the flat one calls no ticket urgent, and the bold and the careful one call the same four, of which ticket 4 was not urgent, and both miss ticket 12.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number repeats it and + joins two lists; setdefault makes the list the first time a probability is seen; a comparison of two truth values counts as 1 when it is added; zip with strict=True refuses lists of different lengths.'),
 ('accuracy', 'correctness', L, 'test_accuracy_counts_the_calls_that_were_right',
  'accuracy is the share of right calls: 8 of 12 for the flat model and 10 of 12 for the two others; a probability that is exactly the bar is a call of urgent, and 0.45 is not one when no bar is given.'),
 ('calibration-error', 'correctness', L, 'test_calibration_error_is_the_distance_between_a_probability_and_the_share_of_its_tickets_that_were_urgent',
  'calibration_error groups the tickets by the probability that they got, wherever they stand, and weighs a group by its tickets: 0.033 for the flat model, 0.157 for the bold one and 0.058 for the careful one, as a calculation group by group gives them.'),
 ('brier', 'correctness', L, 'test_brier_is_the_mean_squared_distance_from_what_happened',
  'brier is the mean squared distance from what happened: 0.223, 0.163 and 0.108 for the three models, as a calculation ticket by ticket gives them, 0.0375 for the example of the documentation of scikit-learn, and one third times two thirds for saying one third where a third were urgent.'),
 ('three-parts', 'evaluation', L, 'test_the_brier_score_is_the_calibration_part_less_the_part_for_telling_tickets_apart_plus_what_the_tickets_bring',
  'For each model the Brier score is a part for being off, less a part for telling tickets apart, plus what the tickets bring: for the flat model 0.001, 0 and 0.222, and for the careful one 0.004, 0.118 and 0.222.'),
 ('expected', 'evaluation', L, 'test_expected_is_smallest_when_a_model_says_what_it_believes',
  'expected is least when a model says what it believes, for seven beliefs from 0 to 1 and every hundredth that could be said; by the distance without the square the least is at 0 or at 1.'),
 ('scored-and-best', 'correctness', L, 'test_scored_gives_every_model_its_score_and_best_names_all_that_tie',
  'scored gives every model its score in the order of the models, and best names every model with the best score, in that order: the lowest, or the highest when max is given. Two scores that are the same to about nine digits tie, as do two calibration errors that are both 0.2 on paper and differ in their last digit.'),
 ('shipped-picks-flat', 'failure', L, 'test_as_shipped_the_flat_model_is_picked_and_accuracy_cannot_tell_the_two_others_apart',
  'By the calibration error the model that says 0.30 for every ticket is picked, and by accuracy the bold and the careful model tie at 83.3 percent.'),
 ('rule-picks-careful', 'evaluation', L, 'test_with_the_rule_the_careful_model_is_picked_and_a_sure_and_wrong_answer_costs_most',
  'By the Brier score the careful model is picked, before the bold one and the flat one; for ticket 12, which was urgent, the bold model pays 0.98, the flat one 0.49 and the careful one 0.36.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets and the models as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a model that is sure and right, and writes nothing to stderr.'),
 ('starter-catches-no-division', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_divide_by_the_score_of_the_share',
  'A version that gives one minus the Brier score is reported by the second check: saying the share has a skill of 0.778 where 0 is meant.'),
 ('starter-catches-one-half', 'failure', L, 'test_starter_check_catches_a_version_that_measures_against_saying_one_half',
  'A version that measures against the quarter that saying one half costs is reported by the second check.'),
 ('starter-catches-low-score', 'failure', L, 'test_starter_check_catches_a_version_that_measures_against_a_score_that_is_too_low',
  'A version that measures against a score of 0.20 gives saying the share a skill under 0, and is reported by the second check.'),
 ('starter-catches-file-score', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_score_of_the_share_from_the_tickets_of_the_file',
  'A version that takes the score of the share from the tickets of the file is reported by the fourth check, with a skill under 0 for other tickets.'),
 ('starter-catches-clamp', 'failure', L, 'test_starter_check_catches_a_version_that_never_goes_under_zero',
  'A version that never goes under 0 is reported by the third check: a model that is sure and wrong about every ticket is worse than the share.'),
 ('starter-catches-no-sign', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_size_of_the_skill_without_its_sign',
  'A version that gives the size of the skill without its sign is reported by the third check, with a skill of 3.5 for a model that is sure and wrong about every ticket.'),
 ('starter-catches-file-share', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_share_of_the_tickets_of_the_file',
  'A version that takes the share of urgent tickets from the tickets of the file is reported by the fourth check.'),
 ('starter-catches-no-guard', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_zero_and_one_that_gives_a_number',
  'A version that divides by zero when every ticket came out the same, and one that gives 0 for that case, are reported by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one with the share times one minus the share for the score of the share, and one that counts the urgent tickets in a loop, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-skill', 'evaluation', L, 'test_answer_gives_the_share_of_the_score_of_the_share_that_a_model_takes_away',
  'The answer gives a skill of -0.005 for the flat model, 0.265 for the bold one and 0.514 for the careful one, 1 for a model that is sure and right, -3 for one that is sure and wrong about two tickets, and ValueError when every ticket came out the same.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with brier, the tickets and the models of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'python/fixtures/tickets.json is the tickets and the models of the worked example, the bar of 0.50 for a call, and the tickets and the models of the practice files.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: what each model says and pays for every ticket, its right calls and its three scores, the models that each score names as the best, and both versions of the practice variation.'),
 ('seeded-world', 'correctness', M, 'test_the_seeded_world_has_300_evaluations_of_400_tickets_and_three_of_four_models_make_the_same_calls',
  'The seeded world has 300 evaluations of 400 tickets, 30.1 percent of them urgent, and four made-up models: the bold, the careful and the shy one make the same calls, the careful one says 19 values, and the shy one puts the tickets in the same order.'),
 ('seeded-accuracy', 'failure', M, 'test_by_accuracy_three_models_tie_in_every_evaluation',
  'By accuracy the three models that make the same calls tie in all 300 evaluations, at 78.7 percent, and the flat one has 69.9 percent.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_flat_model_is_picked_in_298_of_300_evaluations',
  'By the calibration error the flat model is picked in 298 of 300 evaluations; the careful model, whose numbers are right by construction, shows an error of 0.066.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_careful_model_is_picked_in_all_300_evaluations',
  'By the Brier score the careful model is picked in all 300 evaluations, at 0.147 against 0.184, 0.208 and 0.210; the bold model is under the flat one in 161 of them.'),
 ('seeded-oracle', 'correctness', M, 'test_the_scores_are_those_of_a_separate_calculation',
  'The three scores of the four models, summed over the evaluations, are those of a separate calculation with the mean of the statistics module.'),
 ('seeded-three-parts', 'evaluation', M, 'test_the_brier_score_is_three_parts_in_every_evaluation',
  'In every evaluation and for every model the part for being off, less the part for telling tickets apart, plus what the tickets bring is the Brier score; the shy model tells the tickets apart as well as the careful one and is off like the bold one.'),
 ('seeded-uses', 'evaluation', M, 'test_only_the_careful_model_serves_both_the_pager_and_the_staffing_plan',
  'Of 80 tickets that the pager takes, 24 are urgent with the flat model and 57 with the careful one; the sum of the probabilities misses the number of urgent tickets by 7 with those two, by 15 with the bold one and by 50 with the shy one.'),
 ('seeded-skill', 'evaluation', M, 'test_skill_is_near_zero_for_the_flat_and_the_bold_model',
  'With the answer of the practice variation the careful model has a skill of 0.298, the shy one 0.120, the bold one 0.007 and the flat one -0.002; the bold model is under 0 in 140 of 300 evaluations.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the flat model is again picked 298 times by the calibration error and the careful one 300 times by the Brier score.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-a-probability-with-the-brier-score',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit has three candidate models that give every ticket a probability that it is urgent. The pager takes the tickets with the highest probabilities, and the staffing plan adds the probabilities up. The script that picks a candidate took the one with the smallest calibration error, and that candidate says 0.30 for every ticket: nearly right as a number, and no help in telling one ticket from another.',
  'request': 'A worked Python example of one action: score a probability by the square of its distance from what happened and take the mean, the Brier score. With accuracy and the calibration error beside it on the same twelve tickets, the exact output, and one practice variation that measures skill against saying the share of urgent tickets for every ticket.',
  'inputs': [
   'URGENT and MODELS, written inline in solution.py: twelve tickets, each 1 for urgent or 0 for not, and three models with a probability for each ticket',
   'The flat model says 0.30 for every ticket; the bold one says 0.99 or 0.01; the careful one says 0.80, 0.40 or 0.05 and makes the same calls as the bold one',
   'No files and no network: the models are lists of numbers',
  ],
  'outputs': [
   'accuracy returns the share of right calls at a bar; calibration_error the distance between a probability and the share of its tickets that were urgent; brier the mean squared distance from what happened; expected what a model expects to pay when it believes one probability and says another; scored the score of every model; best the names of the models with the best score',
   'python solution.py prints the three scores of each model, the model that each score picks, what the last ticket costs each model, what a model that believes 0.70 expects to pay for three things that it could say, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the Brier score and the skill of each model, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Lists of different lengths are refused; models that tie are all named, and two scores tie when they are the same to about nine digits; the tickets and the models are not changed',
   'What shipped is in the file as the calibration error, on the same tickets',
   'Ordinary Python only: a list repeated with * and joined with +, zip with strict=True, two truth values compared and added as a number, a dictionary of lists with setdefault, abs, ** for a square, a function passed by its name, min as a default argument, math.isclose in place of ==, a percent and a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the calibration error picks the flat model, accuracy cannot tell the bold model from the careful one, and the Brier score picks the careful one',
   'brier gives 0.0375 for the example of the documentation of scikit-learn, and a model expects to pay least when it says what it believes',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for nine wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 300 seeded evaluations of 400 tickets the calibration error picks the flat model 298 times and the Brier score picks the careful one every time; the limits are measured too: the bold model, right for 78.7 percent of the tickets, scores like the flat one',
  ],
 },
 'python': {'package': 'brier_score', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The tickets and the models exactly as the file defines them, the bar of 0.50 for a call, and the tickets and the models of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What each model says and pays for every ticket, its right calls and its three scores kept to nine digits, the models that each score names as the best, and what both versions of the practice variation give for each model, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/BrierScoreViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Twelve tickets come in, with a 1 for each that was urgent, and three rows show what each model says. Accuracy comes first, and the bold and the careful model tie. Then the calibration error, by which the flat model was picked as shipped, in red. Then a square under each probability, whose side is the distance from what happened, so that its area is what the ticket costs the model. The Brier score is the mean of the squares, and the squares of the model that it picks turn green. Amber shows the skill of the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/brierScoreModel.js, a JavaScript port of accuracy, calibration_error, brier, scored and best, and of both versions of skill of the practice variation, that really computes on python/fixtures/tickets.json. tests/score-a-probability-with-the-brier-score-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, and checks what is drawn at every sampled moment.',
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
