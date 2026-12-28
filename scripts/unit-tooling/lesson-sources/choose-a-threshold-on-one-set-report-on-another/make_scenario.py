"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/choose-a-threshold-on-one-set-report-on-another')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_draw_of_24_tickets_and_nine_thresholds',
  'The input is 24 tickets with 24 different scores, none on a threshold, 11 of them urgent, 4 in the first twelve and 7 in the others, and nine thresholds from 0.1 to 0.9; the tickets are one draw from the model that the measurement draws from.'),
 ('python-constructs', 'correctness', L, 'test_a_slice_cuts_a_list_and_a_comparison_is_a_value',
  'A slice gives the first items of a list or the rest; a comparison gives True or False, which can be compared again; or does not look at its second part when the first is true; an empty list counts as false; a share is printed as a percentage with one decimal; and three values come back into three names.'),
 ('right', 'correctness', L, 'test_right_counts_the_tickets_that_a_threshold_decides_rightly',
  'right gives the right decisions of every threshold on all the tickets and on each part, equal to the hits and the passes counted another way; a score that reaches the threshold is flagged; with every ticket flagged the 11 urgent ones are right, and with none the other 13.'),
 ('accuracy', 'correctness', L, 'test_accuracy_is_the_share_of_right_decisions',
  'accuracy is the right decisions over the number of tickets, and raises ValueError with a message when there are no tickets.'),
 ('best-threshold', 'correctness', L, 'test_best_threshold_is_the_first_of_the_candidates_with_the_most_right_decisions',
  'best_threshold gives 0.5 on all 24 tickets, 0.7 on the first twelve, and 0.5 on the others; of several candidates that are equally good it gives the one that was tried first, in whatever order they come; and None when there is no candidate.'),
 ('shipped-same-tickets', 'failure', L, 'test_what_shipped_reports_on_the_tickets_that_the_threshold_was_chosen_on',
  'report_shipped gives the threshold 0.5 and 20 of 24, which is the highest of the nine accuracies on those tickets by construction; on the first twelve alone it would have reported 11 of 12.'),
 ('report', 'correctness', L, 'test_report_chooses_on_one_part_and_reports_on_the_other',
  'report gives the threshold 0.7 with 11 of 12 on the part it was chosen on and 8 of 12 on the other; the other way round it gives 0.5 with 11 of 12 and 9 of 12; and it reports the chosen threshold where another would have looked better on the report part.'),
 ('limits', 'failure', L, 'test_the_report_has_its_limits',
  'One ticket is more than eight points of a report on twelve, and another split of the same tickets gives another threshold and another report: 0.5, with 91.7 percent on the part it was chosen on and 75 percent on the other.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the tickets or the thresholds.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says a missed urgent ticket was worth 0 where -5 is wanted, and writes nothing to stderr; as shipped, the worth of a threshold is the number of its right decisions.'),
 ('starter-catches-free-alarm', 'failure', L, 'test_starter_check_catches_a_version_that_lets_a_false_alarm_cost_nothing',
  'A version in which a false alarm costs nothing is caught by the second check.'),
 ('starter-catches-paid-hits', 'failure', L, 'test_starter_check_catches_a_version_that_pays_for_right_decisions',
  'A version that gives a point for every right decision is caught by the third check, where two right decisions have to be worth nothing.'),
 ('starter-catches-last-cost', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_only_the_last_cost',
  'A version that assigns each cost where it has to add it is caught by the last check, with two misses and one false alarm.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which counts the misses and the false alarms and multiplies at the end, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-worth', 'correctness', L, 'test_answer_makes_a_miss_cost_five_times_a_false_alarm',
  'worth is minus five for each miss and minus one for each false alarm, equal to the count by the four kinds of decision for every threshold on every part; the best threshold on the first twelve is 0.4, which costs 4 there and 2 on the others, where 0.7 costs 20.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the tickets and thresholds of the worked solution, and the starter counts the right decisions.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the thresholds, the place of the split, and the 24 tickets that solution.py defines, with the two costs of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every ticket with its score, its label, and its part, the right decisions of every threshold on all the tickets and on each part, what shipped and what the rule report, the tickets that each chosen threshold decides wrongly, and the practice variation.'),
 ('random-right', 'correctness', M, 'test_right_is_the_hits_and_the_passes_for_random_tickets',
  'For 5,000 seeded sets of up to thirty tickets and a random threshold, right equals the hits and the passes counted another way, the four kinds add up to the tickets, and the practice answer is minus five for each miss and minus one for each false alarm: 46,182 right decisions in all.'),
 ('random-best', 'correctness', M, 'test_the_best_threshold_is_the_first_with_the_most_right_decisions',
  'For 3,000 seeded sets of tickets and random lists of candidates, best_threshold is the first candidate with the highest count; in 1,360 of the sets more than one candidate is best.'),
 ('model-truth', 'evaluation', M, 'test_the_model_and_what_a_threshold_is_really_worth_under_it',
  'Under the model of scores, the nine thresholds are really right for 42.2, 46.7, 55.3, 66.3, 74.8, 76.6, 72.4, 66.6, and 62.6 percent of the tickets, and a sample of 200,000 tickets agrees with each to within 0.4 points.'),
 ('simulated-shipped', 'evaluation', M, 'test_what_shipped_reports_seven_points_more_than_the_threshold_is_worth',
  'Over 5,000 seeded draws of 24 tickets, what shipped reports 80.68 percent on average for thresholds that are really worth 73.46 percent, 7.23 points too much, and too much in 4,259 draws.'),
 ('simulated-rule', 'evaluation', M, 'test_the_rule_reports_what_the_threshold_is_worth_on_average',
  'Over the same draws, a threshold chosen on the first twelve has 83.53 percent there; the rule reports 71.79 percent on the other twelve for thresholds that are really worth 71.59 percent, and the report is above the true value in 2,841 draws.'),
 ('simulated-price', 'evaluation', M, 'test_the_price_of_the_rule_is_a_wider_report_and_a_slightly_worse_threshold',
  'A report on twelve tickets has a spread of 14.66 points from draw to draw, and a threshold chosen on twelve tickets is really worth 1.87 points less than one chosen on 24.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_24_tickets_of_the_lesson_in_numbers',
  'For the 24 tickets of the lesson: as shipped the threshold 0.5 with 20 of 24; with the rule 0.7 with 11 of 12 and 8 of 12; under the model 0.5 is really worth 74.8 percent and 0.7 is worth 72.4.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'choose-a-threshold-on-one-set-report-on-another',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant gives every ticket a score, and a ticket is flagged as urgent when its score reaches a threshold. The team had 24 labeled tickets, tried nine thresholds, kept the one with the most right decisions, and reported its accuracy on those same 24 tickets. The number was the best of nine tries on the tickets that the tries were made on, so it was too high, and the next week\'s tickets showed it.',
  'request': 'A worked Python example of one action: report(choose_on, report_on, candidates), which chooses the threshold with the most right decisions on one part of the tickets and gives its accuracy there and on the part that the choice never saw; with right, accuracy, and best_threshold; beside report_shipped, what shipped; with the exact output for 24 tickets and one practice variation, a cost for each kind of wrong decision.',
  'inputs': [
   'TICKETS, written inline in solution.py: 24 pairs of a score and whether the ticket was urgent',
   'CANDIDATES, the nine thresholds from 0.1 to 0.9, and SPLIT, the number of tickets in the first part',
   'The practice variation adds MISS and ALARM, what a missed urgent ticket and a false alarm cost',
  ],
  'outputs': [
   'right returns a count; accuracy returns a share and raises ValueError for no tickets; best_threshold returns a threshold; report_shipped returns a threshold and an accuracy; report returns a threshold and two accuracies',
   'python solution.py prints the right decisions of every threshold on all 24 tickets, on the first twelve, and on the other twelve; what shipped (threshold 0.5, 83.3%); what the rule chooses (threshold 0.7, 91.7% on the twelve it was chosen on) and reports (66.7% on the other twelve); and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that 0.4 is chosen on the first twelve tickets, where it costs 4, and that it costs 2 on the other twelve where 0.7 costs 20, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The tickets are split by place before anything is counted; the threshold that is reported is the one that was chosen; of candidates that are equally good the first is taken; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two reports can be compared on the same tickets',
   'Ordinary Python only: a list of pairs, a comparison kept as a value, two truth values compared, a guard with not and raise ValueError, the best so far with None and is None, two and three values returned at once, slices, a share printed as a percentage, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of right decisions, the three lines of the two reports, and OK',
   'Every count of right decisions equals the hits and the passes counted another way, for the lesson and for 5,000 seeded sets of tickets, and best_threshold is the first candidate with the highest count for 3,000 seeded sets',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 5,000 seeded draws from a known model of scores: it reports 7.2 points more than its thresholds are really worth, where the rule reports their worth to within 0.2 points on average',
  ],
 },
 'python': {'package': 'threshold_choice', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The thresholds, the place of the split, and the 24 tickets exactly as solution.py defines them, with the two costs of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every ticket with its score, its label, and its part, the right decisions of every threshold on all the tickets and on each part, what shipped and what the rule report, the tickets that each chosen threshold decides wrongly, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ThresholdChoiceViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The 24 tickets appear as dots on two lines of scores from 0 to 1, the first twelve on the upper line and the other twelve on the lower one; an urgent ticket is a filled teal dot and another a gray ring. Under the lines, the right decisions of the nine thresholds are written from the lowest threshold to the highest, in three rows: on all 24 tickets, on the first twelve, and on the other twelve. A red vertical line is drawn at 0.5 through both lines of scores, and the count 20 in the first row turns red: what shipped. A green vertical line is drawn at 0.7 through the upper line of scores, and the count 11 in the second row turns green. Then the green line runs on through the lower line of scores, the four tickets there that 0.7 decides wrongly get a red ring, and the count 8 in the third row turns green. Lines at the bottom give what each way reports and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/thresholdChoiceModel.js, a JavaScript port of right, accuracy, best_threshold, report_shipped, report, and the practice answer\'s worth, that runs on python/fixtures/tickets.json. tests/choose-a-threshold-on-one-set-report-on-another-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port counts the right decisions of every threshold on every part as a count by kinds of decision does, that every ticket is a dot at its score on the line of its part and filled only when it is urgent, that the red line stands at the threshold that shipped across both parts and the green one at the threshold of the rule in two pieces, the second drawn in the step of the report, that exactly the tickets of the report part that the chosen threshold decides wrongly have a ring, that every count stands under its threshold with the three that matter in their colors, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
