"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-a-detector-by-counting-pairs')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_tickets_and_four_are_urgent',
  'The input is a threshold of 0.50 and twelve tickets, four of them urgent; no score of version B reaches the threshold, and under version A an urgent ticket and one that is not share the score 0.30.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'Two truth values can be compared with ==; two loops, one inside the other, visit every pair; sorted with set gives every score once, lowest first; pairs sort by their first part and then by their second.'),
 ('scored', 'correctness', L, 'test_scored_takes_one_column',
  'scored gives every ticket as a pair of its label and the score in the column that is asked for.'),
 ('right-at', 'correctness', L, 'test_right_at_counts_the_tickets_that_a_threshold_gets_right',
  'right_at flags a ticket whose score equals the threshold; a threshold of 0 is right for the 4 urgent tickets and one above every score for the 8 others; at 0.50 version A is right for 10 and version B for 8.'),
 ('ordered', 'correctness', L, 'test_ordered_counts_the_pairs_with_the_urgent_ticket_higher',
  'ordered gives 26.5 of 32 for version A and 31.0 of 32 for version B; a tie is half a pair, and two tickets of one kind are no pair.'),
 ('auc', 'correctness', L, 'test_auc_is_one_for_a_perfect_order_and_a_half_for_one_score',
  'auc is 1 for a perfect order, one half for one score for every ticket, and 0 for the order upside down; with no pair it raises ValueError with a message.'),
 ('order-only', 'evaluation', L, 'test_the_pairs_do_not_change_when_the_scores_keep_their_order',
  'Halving or squaring every score of version A leaves 26.5 of 32 pairs, and changes the count at 0.50 from 10 to 8 or 9.'),
 ('shipped-threshold', 'failure', L, 'test_at_one_threshold_the_version_with_lower_scores_looks_worse',
  'At 0.50 version B flags nothing and is right for 8 tickets where version A is right for 10; at 0.30 version B is right for 11, and it has the higher share of pairs.'),
 ('best-threshold', 'evaluation', L, 'test_best_threshold_is_the_lowest_of_the_best',
  'best_threshold gives 0.55 with 10 right for version A and 0.30 with 11 right for version B: of two thresholds that are equally good the lower one, and no threshold gets version A more than 10.'),
 ('strip', 'correctness', L, 'test_strip_shows_the_order_and_the_ties',
  'strip gives the tickets from the highest score down as u and n, with = between two tickets of one score.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets and the pairs as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the count it got, and writes nothing to stderr; as shipped every pair counts, 26 of 32, though 20 of them are pairs of two queues.'),
 ('starter-catches-total', 'failure', L, 'test_starter_check_catches_a_version_that_counts_every_pair_in_the_total',
  'A version that passes over a pair of two queues only after it was counted is caught by the first check: 8.0 of 32.'),
 ('starter-catches-tie', 'failure', L, 'test_starter_check_catches_a_version_that_loses_the_tie',
  'A version that lost the half for a tie is caught by the second check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which first puts the scores of each queue into two lists, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-inside-a-queue', 'evaluation', L, 'test_answer_counts_only_pairs_inside_a_queue',
  'The answer counts 3 of 6 pairs in the billing queue and 5 of 6 in the support queue, 8 of 12, where every pair gave 26 of 32; a queue whose tickets are all of one kind has no pair.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and as shipped the practice file counts every pair, whatever the queues.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the threshold and the twelve tickets that the files define, with the tickets of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each version the count at the threshold, the tickets that it flags, every pair with what it counts, the totals, the best threshold, and the order; and the two counts of the practice variation.'),
 ('seeded-run', 'evaluation', M, 'test_the_run_is_2000_seeded_tickets_and_711_are_urgent',
  'The seeded run has 2,000 tickets and is the same for the same seed; 711 are urgent, and 2 scores of detector B reach one half where 834 scores of detector A do.'),
 ('seeded-threshold', 'failure', M, 'test_at_one_threshold_detector_a_looks_better_by_198_tickets',
  'At 0.50 detector A is right for 1,489 tickets and detector B for 1,291, two more than a detector that flags nothing.'),
 ('seeded-pairs', 'evaluation', M, 'test_by_pairs_detector_b_orders_the_tickets_better',
  'Of 916,479 pairs detector A has 0.82 in the right order and detector B 0.96.'),
 ('seeded-held-out', 'evaluation', M, 'test_with_a_threshold_chosen_on_other_tickets_detector_b_gets_more_right',
  'With each threshold chosen on the first 1,000 tickets and used on the other 1,000, detector B is right for 893 and detector A for 735.'),
 ('seeded-order-only', 'evaluation', M, 'test_a_change_that_keeps_the_order_changes_the_count_at_a_threshold_and_not_the_pairs',
  'Squaring or halving every score of detector A leaves its pairs as they are, and changes its count at 0.50 from 1,489 to 1,510 or 1,289.'),
 ('seeded-ends', 'correctness', M, 'test_one_score_for_every_ticket_is_a_half_and_the_order_upside_down_is_the_rest',
  'One score for every ticket gives one half, a perfect order 1, and the scores of detector B upside down 0.04, which is 1 less its share; scores drawn by chance give between 0.49 and 0.51 on six seeds.'),
 ('seeded-small', 'failure', M, 'test_on_forty_tickets_the_share_of_pairs_moves_by_a_tenth',
  'On 300 samples of 40 tickets the share of pairs of detector B lies between 0.90 and 1.00 in 9 samples of 10 and is behind detector A in 4; at 0.50 it is behind in 262.'),
 ('seeded-rare', 'failure', M, 'test_with_few_urgent_tickets_a_high_share_of_pairs_still_means_many_false_alarms',
  'With 1 urgent ticket in 100 the share of pairs is 0.98, and to catch 8 urgent tickets in 10 the detector flags 1,442 tickets of which 160 are urgent; with 35 in 100 it is 5,610 of 6,402.'),
 ('seeded-queues', 'failure', M, 'test_pairs_across_queues_make_a_detector_look_better_than_it_is_in_any_queue',
  'On 1,500 seeded tickets in three queues the share is 0.80 over every pair and 0.66 over the pairs inside a queue, with no queue above 0.68.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs give 1,430 against 1,307 and 1,491 against 1,272 tickets right at 0.50, and shares of pairs of 0.81 against 0.96 and 0.83 against 0.96.'),
 ('seeded-ranks', 'correctness', M, 'test_the_share_of_pairs_is_the_one_made_from_ranks',
  'On 200 seeded samples, with scores to four places and to one, the share of pairs is the one made from the ranks of one sorted list.'),
 ('seeded-threshold-another-way', 'correctness', M, 'test_right_at_and_best_threshold_are_those_made_another_way',
  'On 200 seeded samples right_at gives the sum of the urgent tickets caught and the others passed, and best_threshold the result of a search with max and a key.'),
 ('seeded-answer-another-way', 'correctness', M, 'test_the_practice_answer_is_the_count_made_another_way',
  'On 200 seeded samples the practice answer counts what a count of one list for each queue gives, and with one queue for all it counts what the practice file counted as shipped.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-a-detector-by-counting-pairs',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit scores every support ticket for urgency and pages a person when the score reaches a threshold. Two versions of the detector were compared at the threshold 0.50 by how many tickets each got right, and version A shipped: 10 of 12 against 8. But the scores of version B are simply lower, and at 0.30 it is right for 11. The comparison measured where the scores sit, and not how well they tell urgent tickets from the rest.',
  'request': 'A worked Python example of one action: ordered, which counts for every pair of an urgent ticket and one that is not whether the urgent one has the higher score, a tie as half, and auc, the share of such pairs; with the count at a threshold as it shipped, the best threshold of each version, the exact output for twelve tickets, and one practice variation that counts only pairs inside a queue.',
  'inputs': [
   'THRESHOLD and TICKETS, written inline in solution.py: the threshold that shipped, and twelve tickets, each a name, urgent or not, the score of version A, and the score of version B',
   'No detector and no model: the scores are numbers in the file. The practice variation has twelve tickets with a queue and one score',
  ],
  'outputs': [
   'scored returns pairs of a label and a score; right_at returns how many tickets a threshold gets right; ordered returns the pairs in the right order and the number of pairs; auc returns their share or raises ValueError when there is no pair; best_threshold returns a threshold and its count; strip returns the order as text',
   'python solution.py prints the tickets right at 0.50 for both versions, the pairs of each, each version at its own best threshold, the order of the tickets under each, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the count over every pair and the count inside a queue, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A pair is one urgent ticket and one that is not; a tie counts as half; with no pair there is an error and not a number',
   'What shipped is in the file as right_at, and both versions are counted by the same functions',
   'Ordinary Python only: a part of a tuple by its place, two truth values compared, two lists filled in one loop, a loop inside a loop, if and elif, two results from one function, a guard before a division, sorted and set, a best so far, a text built piece by piece, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both versions at the threshold, by pairs, and at their own best thresholds, and OK',
   'The share of pairs is the one made from ranks on seeded samples, with and without ties; it is one half for one score, 1 for a perfect order, and does not change when the scores keep their order',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for two wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded tickets the detector that orders worse is right for 198 more tickets at 0.50, and the other one is right for 158 more with thresholds chosen on other tickets; the limits are measured too: on 40 tickets the share of pairs moves by a tenth, and with 1 urgent ticket in 100 a share of 0.98 goes with 9 false alarms in 10',
  ],
 },
 'python': {'package': 'count_pairs', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The threshold and the twelve tickets with both scores exactly as the files define them, with the tickets of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each version the count at the threshold, the tickets that it flags, every pair with what it counts, the totals, the best threshold, and the order; and the two counts of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/CountPairsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each version has a line from the score 0 to the score 1, with the urgent tickets over it and the others under it, and a bar at the threshold 0.50. When the threshold is counted, the tickets that it gets wrong turn red: two under version A, and all four urgent ones under version B. Then a grid fills for each version, one cell for every pair, green when the urgent ticket is higher, red when it is lower, and in two halves for a tie: 26.5 of 32 for A and 31 of 32 for B. Then each bar moves to the threshold that suits its version best, and the counts beside the lines follow. Two lines give the order of the tickets, a last line the practice variation, and three lines at the bottom the results.',
  'correctness': 'The animation is driven by visuals/countPairsModel.js, a JavaScript port of scored, right_at, ordered, auc, best_threshold, and strip, and of both versions of the practice variation, that really counts the pairs of python/fixtures/tickets.json. tests/score-a-detector-by-counting-pairs-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded tickets against counts made another way, and checks what is drawn at every sampled moment.',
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
