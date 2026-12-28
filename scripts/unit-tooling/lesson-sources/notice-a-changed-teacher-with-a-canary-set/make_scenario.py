"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/notice-a-changed-teacher-with-a-canary-set')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_canary_labels_and_four_parts_with_one_name',
  'The input is ten canary labels of four kinds, and four parts that all carry the name teacher-large, each with ten labels; on monday the labels are those of the start; the limit is 0.8.'),
 ('python-constructs', 'correctness', L, 'test_zip_stops_at_the_shorter_list_unless_it_is_strict',
  'zip leaves out the third item of a longer list without a word, and with strict=True it raises ValueError; a triple gives three names in the line of a loop; 8 of 10 reaches a limit of 0.8 and 7 of 10 does not; and a pair can be the key of a dictionary.'),
 ('shipped-name-check', 'failure', L, 'test_what_shipped_checks_the_name_and_the_name_never_changed',
  'same_name is True on all four days, because the name never changed, and False for another name or other capital letters.'),
 ('same', 'correctness', L, 'test_same_counts_the_places_where_both_lists_have_the_same_label',
  'same gives 10, 9, 6, and 6 for the four days; the labels are compared place by place, so the same labels in another order do not count; equal to a count made by the place in the lists, both ways round.'),
 ('same-refuses-lengths', 'failure', L, 'test_same_refuses_two_lists_of_different_lengths',
  'same raises ValueError for four pairs of lists of different lengths, where a zip that is not strict would count 9 same labels for a canary with one label missing.'),
 ('goes-on', 'correctness', L, 'test_goes_on_from_the_limit_and_refuses_an_empty_canary',
  'goes_on is True, True, False, False for the four days; exactly at the limit the run goes on, with 8 of 10 and with 4 of 5; an empty canary raises ValueError with its message, and a list with labels missing is refused.'),
 ('shipped-all-run', 'failure', L, 'test_as_shipped_all_four_parts_run_and_by_the_rule_the_run_stops_before_wednesday',
  'As shipped all four parts run, two of them after the canary fell under the limit; by the rule the run stops before wednesday, after two parts.'),
 ('what-changed', 'correctness', L, 'test_the_labels_that_changed_on_wednesday_are_the_four_refund_tickets',
  'No label differs on monday, one on tuesday, the four refund tickets on wednesday, all of them filed under billing, and four tickets on thursday.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the day with its name, the decision as shipped, the count made another way, and the decision by the rule, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A change that touches two tickets in ten passes under this limit; another model that gives the same labels goes on, since the canary looks at labels and not at names; and with four tickets one label that differs stops the run.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the canary labels or the parts.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the value it got, and writes nothing to stderr; as shipped the count says which labels changed and not what they became.'),
 ('starter-catches-unchanged-pairs', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_labels_that_stayed',
  'A version that counts every pair counts the labels that stayed as well, and the second check catches it.'),
 ('starter-catches-reversed-pair', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_new_label_first',
  'A version that puts the new label first in the pair is caught by the last check, which shows the pair it got.'),
 ('starter-catches-joined-text', 'failure', L, 'test_starter_check_catches_a_version_that_joins_the_two_labels_into_one_text',
  'A version that joins the two labels into one text passes the first two checks and is caught by the last one.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with continue for a label that stayed and a test for a pair that is new, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-pairs', 'correctness', L, 'test_answer_counts_the_changed_labels_by_what_they_were_and_what_they_became',
  'The answer gives refund to billing 3 times and login to order once for the practice labels, and the right pairs for each of the four days; every label is either the same or in one pair; equal to a Counter over the changed pairs; lists of different lengths are refused.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the starter counts by the old label alone, and both carry the canary of the worked example and its labels of thursday.'),
 ('canary-fixture', 'correctness', L, 'test_canary_fixture_is_the_lesson_input',
  'canary.json, which the animation runs on, holds exactly the name, the canary labels, the four parts, and the limit that solution.py defines, and the labels of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each part with its labels, the places that differ, the count of same labels, and both decisions; where the run stops; and the practice variation as answered and as shipped.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_2000_seeded_checks_of_a_teacher_that_repeats_nine_labels_in_ten',
  'The measurement is 2,000 seeded checks for each setting, with tickets of four kinds: two runs of the same teacher give the same label for 18,080 of 20,000 canary tickets, and a changed teacher for 13,202.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_checks_the_count_is_the_one_made_another_way',
  'For 4,000 seeded checks the count of same labels equals one made by the place in the lists.'),
 ('seeded-shipped', 'failure', M, 'test_what_shipped_notices_none_of_2000_changes',
  'The name is the same in every check, so as shipped none of 2,000 changes is noticed; a canary of ten tickets notices 1,437 of them.'),
 ('seeded-sizes', 'evaluation', M, 'test_a_small_canary_misses_changes_and_raises_false_alarms',
  'In 2,000 checks each, a canary of 5, 10, 20, 50, and 100 tickets stops 158, 106, 75, 17, and 2 runs of an unchanged teacher, and misses 832, 563, 241, 37, and 0 changes.'),
 ('seeded-limits', 'evaluation', M, 'test_the_limit_trades_false_alarms_for_misses',
  'With 20 tickets, limits of 0.7, 0.8, 0.9, and 1.0 stop 5, 75, 578, and 1,723 runs of an unchanged teacher, and miss 847, 241, 24, and 0 changes.'),
 ('seeded-rare-kind', 'failure', M, 'test_a_change_in_a_rare_kind_passes_under_one_limit_for_all_kinds',
  'With one limit for all tickets at least 1,297 of 2,000 changes in the rarest kind pass, whatever the size of the canary; with 25 tickets of each kind and a limit for each kind none passes, and 224 runs of an unchanged teacher are stopped.'),
 ('seeded-shares', 'evaluation', M, 'test_the_shares_of_the_labels_notice_a_change_and_take_a_changed_mix_for_one',
  'A rule without a canary, on the shares of the labels of 500 tickets, raises 25 false alarms, misses no change in the most frequent kind and 93 in the rarest, and stops 1,968 of 2,000 runs on a day with another mix of tickets and the same teacher.'),
 ('seeded-pairs', 'evaluation', M, 'test_the_pairs_of_the_practice_answer_name_the_change',
  'In 1,979 of 2,000 changed checks with 20 tickets the most frequent pair of the practice answer is refund to billing; as the practice file ships, the count names the old label alone.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'notice-a-changed-teacher-with-a-canary-set',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit labels support tickets with a large teacher model, to train a small student on the labels. The run takes four days, one part a day. The teacher is called by a name, and on the third day another model stood behind that name. The script that shipped checked the name, which was the same, and went on: half of the labels come from a teacher that files refund tickets under billing, and the student learned two rules for the same tickets.',
  'request': 'A worked Python example of one action: same(before, now), which counts the canary tickets that get the label that they got at the start, and goes_on(before, now, limit), which lets the run go on when the share of same labels reaches the limit; beside same_name, which is what shipped; with the exact output for four parts of a run and one practice variation that counts what changed by pairs.',
  'inputs': [
   'NAME, CANARY, PARTS, and LIMIT, written inline in solution.py: the name of the teacher, ten canary labels from the start, four parts with the name of the teacher and its ten labels of that day, and a limit of 0.8',
   'The practice variation has the canary labels of the start and of the day the run was stopped',
  ],
  'outputs': [
   'same_name returns True or False; same returns a count; goes_on returns True or False',
   'python solution.py prints each part with the name of the teacher, the decision as shipped, the count of same labels, and the decision by the rule, then the two results, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each pair of what a label was and what it became with its count, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'The labels are compared place by place; two lists of different lengths raise ValueError, and so does an empty canary; exactly at the limit the run goes on; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two checks can be compared on the same days',
   'Ordinary Python only: a loop over triples that takes each apart into three names, zip with strict=True, a count in a loop, not on an empty list with raise ValueError, a share compared with a limit, is None, append, a conditional expression, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the four rows, the two results, and OK',
   'Every count equals one made by the place in the lists, for the lesson and for 4,000 seeded checks',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on seeded checks: the name check notices none of 2,000 changes; a canary of ten tickets misses 563 of them and stops 106 runs of an unchanged teacher, and one of fifty misses 37 and stops 17',
  ],
 },
 'python': {'package': 'canary_set', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/canary.json', 'description': 'The name, the canary labels, the four parts, and the limit exactly as solution.py defines them, and the labels of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('canary.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each part with its labels, the places that differ from the start, the count of same labels, and both decisions, where the run stops, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/CanarySetViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The ten labels of the start come in as a row of boxes, one for each canary ticket. Then the four days appear, each with the decision as shipped, which is go on all of them because the name is the same. Then the labels of each day fill their row, in red where a label is another one than at the start: one on tuesday, four on wednesday, and four on thursday. The counts of same labels follow, then the decision by the rule, go, go, stop, stop, and a green line above wednesday, where the run stops. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/canarySetModel.js, a JavaScript port of same_name, same, and goes_on, and of the moved of the practice answer and of the practice file as shipped, that runs on python/fixtures/canary.json. tests/notice-a-changed-teacher-with-a-canary-set-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 500 seeded pairs of lists every count, every decision at four limits, and every pair that changed equal those made another way, and that lists of different lengths and an empty canary are refused. The test also asserts that every box holds the label of its ticket and its day, that the red boxes are exactly the places that differ from the start, that the count of a day is ten less its red boxes, that the decision as shipped is go on all four days and red on the two that the summary counts, that the decision by the rule follows the count and the limit, that the green line lies in the gap above the first day that stops, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
