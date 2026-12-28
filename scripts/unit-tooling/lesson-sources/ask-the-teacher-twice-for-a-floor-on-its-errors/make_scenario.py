"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/ask-the-teacher-twice-for-a-floor-on-its-errors')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_tickets_with_two_askings_and_a_label_by_hand',
  'The input is twenty tickets with two askings and a label by hand: three tickets got two labels, of which one is the label by hand each time, and four tickets got the same wrong label twice.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'zip walks two lists together and with strict=True refuses lists of two lengths; a sorted pair is the same key whichever label came first; a key with a minus sign puts the largest count first; .1% prints a share as a percentage; zip with a star gives the labels of one ticket at a time.'),
 ('shipped-agreement', 'failure', L, 'test_as_shipped_the_tickets_with_the_same_label_twice_are_taken_for_right',
  'As shipped 17 of 20 tickets with the same label twice are read as 85 percent of the labels right, where the first asking is right for 70 percent by hand; a teacher that gives the same wrong label twice counts as right all the time.'),
 ('floor', 'evaluation', L, 'test_the_tickets_that_differ_are_a_floor_under_the_wrong_labels',
  'Three tickets differ, so at least 3 of the 40 labels are wrong, where 11 are by hand; on 500 seeded pairs of askings no fewer labels are wrong than tickets differ, and the floor is reached when one asking is right throughout.'),
 ('pairs', 'correctness', L, 'test_wavering_names_the_pairs_of_labels_the_most_frequent_first',
  'wavering counts a pair whichever label came first, puts the pair with the most tickets first and pairs with as many tickets by name, and its counts add up to the tickets that differ.'),
 ('by-hand', 'evaluation', L, 'test_wrong_and_hidden_count_against_the_labels_by_hand',
  'By hand the first asking is wrong six times and the second five times; four tickets got the same wrong label twice, which is 8 of the 11 wrong labels.'),
 ('lengths', 'failure', L, 'test_two_askings_of_different_lengths_are_refused',
  'Every function stops with a ValueError when its lists are of different lengths, where plain zip would compare as far as the shorter list goes.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the three lists of labels as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK with the count that it found, and writes nothing to stderr.'),
 ('starter-catches-neighbors', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_neighbors_that_differ',
  'A version that counts every label that differs from the one before it finds 6 where 5 is right, and is caught by the first check.'),
 ('starter-catches-three', 'failure', L, 'test_starter_check_catches_a_version_written_for_three_askings_alone',
  'A version that takes the most frequent count from three is right for three askings and wrong for two, and is caught by the second check.'),
 ('starter-catches-one-each', 'failure', L, 'test_starter_check_catches_a_version_that_counts_one_for_every_ticket_that_is_not_of_one_mind',
  'A version that counts one for every ticket with more than one label is caught by the third check, a ticket with three different labels.'),
 ('starter-catches-different', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_different_labels',
  'A version that counts the different labels of a ticket less one is caught by the fourth check, a ticket with two labels twice each.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version with a dictionary of counts for every ticket, and one written in one line, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-floor', 'evaluation', L, 'test_answer_counts_all_labels_of_a_ticket_but_the_most_frequent_one',
  'The answer counts 5 of the 60 labels of three askings, 3 of the 40 of two, and none of one; on 300 seeded sets of askings it is the fewest wrong labels that any choice of right labels leaves, and never more than are wrong.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with differing of the worked example and its two askings.'),
 ('askings-fixture', 'correctness', L, 'test_askings_fixture_is_the_lesson_input',
  'python/fixtures/askings.json is the labels of the lesson files: the two askings, the labels by hand, and the third asking of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the tickets that differ, the share as shipped, the floor, the pairs, the counts against the labels by hand, and what both versions of the practice variation count.'),
 ('seeded-teacher', 'correctness', M, 'test_the_seeded_teacher_is_asked_nine_times_about_6000_tickets',
  'The seeded teacher is asked nine times about 6,000 tickets of four labels, and the same seed gives the same answers.'),
 ('seeded-two-askings', 'failure', M, 'test_two_askings_differ_for_498_tickets_and_the_plan_would_call_917_in_1000_labels_right',
  'Two askings differ for 498 of 6,000 tickets, most often between billing and refund: read as shipped 91.7 percent of the labels are right, and the floor is 4.15 percent wrong.'),
 ('seeded-floor', 'evaluation', M, 'test_the_floor_is_4_percent_where_12_point_7_percent_of_the_labels_are_wrong',
  '1,519 of the 12,000 labels are wrong, 12.66 percent, where the floor says 4.15: 1,020 of them are in the 510 tickets with the same wrong label twice.'),
 ('seeded-both-directions', 'failure', M, 'test_read_as_the_share_of_right_labels_agreement_errs_in_both_directions',
  'Read as shipped, two askings say 8.3 percent wrong where 12.66 are; for a teacher that errs by chance alone 10.97 where 7.65 are, and for one that errs by habit alone 4.2 where 14.23 are.'),
 ('seeded-more-askings', 'evaluation', M, 'test_more_askings_raise_the_floor_a_little_and_never_to_the_truth',
  'With three, five, and nine askings the floor is 4.1, 4.48, and 4.84 percent of the labels, where 12.7 percent are wrong.'),
 ('seeded-floor-holds', 'evaluation', M, 'test_the_floor_holds_for_every_pair_of_askings_of_every_teacher',
  'Over 108 pairs of askings of three teachers no fewer labels are wrong than tickets differ.'),
 ('seeded-samples', 'evaluation', M, 'test_on_200_tickets_the_floor_is_between_2_and_6_percent',
  'On 200 tickets drawn from the 6,000 the floor is between 2.25 and 6.25 percent in 950 of 1,000 draws.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 453 tickets differ where 1,576 labels are wrong, and again more than half of the wrong labels are in tickets with the same label twice.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'ask-the-teacher-twice-for-a-floor-on-its-errors',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a ticket classifier from a large teacher model, and the teacher does not always give the same answer. Before the labels of a whole run were bought, the teacher was asked twice about twenty tickets. It gave the same label twice for 17 of them, and the plan said that 85 percent of its labels are right. Checked by hand, 70 percent of the first asking were right: a label that comes twice can be wrong twice.',
  'request': 'A worked Python example of one action: count the tickets whose two labels differ, and read that count as a floor under the wrong labels of both askings. With the reading that shipped beside it, the pairs of labels between which the teacher wavers, the counts against labels by hand, the exact output for twenty tickets, and one practice variation that counts for any number of askings.',
  'inputs': [
   'FIRST, SECOND and BY_HAND, written inline in solution.py: for twenty tickets the label of the first asking of the teacher, the label of the second asking, and a label written by hand afterwards',
   'No files and no network: an asking is a list of labels, and the pairs are counted in a dictionary',
  ],
  'outputs': [
   'differing returns the number of tickets with two different labels; right_as_shipped the share with the same label twice; wrong_at_least the floor as a share of the labels of both askings; wavering the pairs of labels with their counts; wrong and hidden the counts against the labels by hand',
   'python solution.py prints the share that shipped as right, the floor with its count, the pairs, what the labels by hand show, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the floor of three askings, the floor of the first two, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The floor is the tickets that differ, of the labels of both askings; lists of different lengths raise a ValueError; a pair counts the same whichever label came first; the lists are not changed',
   'What shipped is in the file as right_as_shipped, on the same tickets',
   'Ordinary Python only: zip with strict=True in the for line, a count in a loop, tuple and sorted for a key, get, sorted with a key function, a pair inside a pair taken apart, .1% in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: 85.0 percent right as shipped, at least 3 of the 40 labels wrong with the rule, and 11 wrong by hand, 8 of them in tickets with the same label twice',
   'On seeded askings no fewer labels are wrong than tickets differ, and the floor is reached when one asking is right throughout',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded teacher and 6,000 tickets the floor is 4.15 percent where 12.66 percent of the labels are wrong, the reading that shipped errs in both directions for three teachers, and the floor holds for every pair of askings; the limits are measured too: nine askings leave the floor at 4.84 percent, and on 200 tickets it is between 2.25 and 6.25 percent',
  ],
 },
 'python': {'package': 'ask_twice', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/askings.json', 'description': 'The labels of twenty tickets exactly as the files define them: the first asking, the second asking, the labels by hand, and the third asking of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('askings.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The tickets that differ, the share that shipped as right, the floor of the rule, the pairs with their counts, the wrong labels of each asking and the tickets with the same wrong label twice, and the counts of both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AskTwiceViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each of twenty columns is a ticket, with the label of the first asking and of the second. A red mark appears under the 17 tickets with the same label twice, which shipped as right, and a green mark under the 3 that differ, of which one label is wrong at the least. Then the labels by hand come in, and the cells of the wrong labels go dark: both labels of four tickets with a red mark. Three bars on one scale compare the share of wrong labels as the plan has it, at the least, and by hand. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/askTwiceModel.js, a JavaScript port of differing, right_as_shipped, wrong_at_least, wavering, told, wrong, and hidden, and of both versions of at_least_wrong of the practice variation, that really counts the labels of python/fixtures/askings.json. tests/ask-the-teacher-twice-for-a-floor-on-its-errors-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded askings against counts worked out another way, and checks what is drawn at every sampled moment.',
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
