"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/gate-a-release-on-must-pass-cases')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_24_cases_of_which_6_must_pass',
  'The input is 24 cases, 6 that must pass and 18 others, an allowance of one case, and the failures of the baseline and of three candidates; every failure names a case, and the baseline passes every case that must pass.'),
 ('python-constructs', 'correctness', L, 'test_lists_are_asked_with_in_and_numbers_are_written_with_a_format',
  'in and not in ask a list for an item, + puts two lists together, and not is true for an empty list; a share is written as a percentage and a whole number with its sign; a function gives two lists and two names take them; and the difference of two rates is a floating point number, 0.8 minus 0.78 being more than 0.02, where the difference of two counts is exact.'),
 ('passes-and-rate', 'correctness', L, 'test_passes_counts_the_cases_that_are_not_in_the_list_of_failures',
  'passes counts the cases that are not in the list of failures, for all cases, the must-pass cases, and the others, and ignores a failure of a case that is not asked about; rate is that count as a share.'),
 ('shipped-average', 'failure', L, 'test_what_shipped_releases_on_the_average',
  'gate_shipped releases A and B and blocks C, releases at an equal average, and releases a run with four failures for four also when all four are cases that must pass.'),
 ('gate-must-pass', 'correctness', L, 'test_the_gate_blocks_for_each_must_pass_case_that_fails',
  'The gate gives one reason for each must-pass case that fails, in the order of the must-pass cases, also for a single failure at 95.8 percent, does not count those cases again among the others, gives no reason for B or for the baseline itself, and agrees with a gate written another way.'),
 ('gate-others', 'correctness', L, 'test_the_gate_counts_the_other_cases_together',
  'The gate counts the other cases together: C passes one fewer and is released with one allowed and blocked with none; two fewer block with one allowed; as many as allowed is not a reason; both kinds of reason come with the must-pass cases first; and no allowance buys a must-pass case.'),
 ('flips', 'correctness', L, 'test_flips_names_the_cases_that_changed',
  'flips names the cases that went from pass to fail and from fail to pass for A, B, and C, in the order of the cases, and verdict turns a truth value into release or block.'),
 ('limits', 'failure', L, 'test_the_gate_has_its_limits',
  'A must-pass case that the baseline fails as well still blocks; three releases in a row that each pass one case fewer than the last all pass, and compared with the first of them the second is blocked; a case that never ran counts as passed; and four cases broken for four repaired are not seen by the count.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the cases or the failures, and every call builds a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the empty list of reasons, and writes nothing to stderr; as shipped the run that stopped early is released, and a complete run is judged as in the worked example.'),
 ('starter-catches-two-loops', 'failure', L, 'test_starter_check_catches_a_version_that_lists_the_missing_cases_first',
  'A version with two loops, which names the cases that did not run before the cases that fail, is caught by the second check.'),
 ('starter-catches-every-case', 'failure', L, 'test_starter_check_catches_a_version_that_asks_every_case_whether_it_ran',
  'A version that asks every case whether it ran, and so blocks for the four others that did not, is caught by the third check.'),
 ('starter-catches-lost-rule', 'failure', L, 'test_starter_check_catches_a_version_that_lost_the_rule_for_the_other_cases',
  'A version that lost the count of the other cases is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with continue in place of elif, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-did-not-run', 'correctness', L, 'test_answer_blocks_for_a_must_pass_case_that_did_not_run',
  'The answer blocks the run that stopped after 19 of 24 cases because must-pass case c06 did not run, names such a case once and in the order of the must-pass cases, blocks a run that ran nothing six times over, keeps the count of the others, judges a complete run as the worked example does, and agrees with a gate written another way.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the cases, the runs, and the other functions of the worked solution, and the starter does not look at the list of what ran.'),
 ('runs-fixture', 'correctness', L, 'test_runs_fixture_is_the_lesson_input',
  'runs.json, which the animation runs on, holds exactly the cases, the allowance, and the failures that solution.py defines, with the run of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the cases, and for every run the cases that it fails, its average, its counts, the cases that changed, and the verdict of each gate with its reasons; and the practice variation.'),
 ('simulated-candidates', 'evaluation', M, 'test_the_candidates_are_5000_runs_of_120_cases',
  'The measurement is 5,000 seeded candidates on 20 must-pass cases and 100 others, of which the baseline fails 20; the candidates break 11,917 of the other cases and repair 30,187 in all.'),
 ('simulated-oracle', 'correctness', M, 'test_every_verdict_is_the_one_that_a_gate_written_another_way_gives',
  'For all 5,000 candidates the reasons of the gate and the verdict of what shipped equal those of gates written another way, with sets.'),
 ('simulated-shipped', 'evaluation', M, 'test_the_average_releases_1362_candidates_that_fail_a_must_pass_case',
  'The average releases 4,615 of the 5,000 candidates, and 1,362 of them, 29.5 percent, fail a case that must pass.'),
 ('simulated-gate', 'evaluation', M, 'test_the_gate_releases_3412_and_none_of_them_fails_a_must_pass_case',
  'The gate releases 3,412 candidates, none of which fails a must-pass case; it blocks 1,569 for a must-pass case and 31 for the others, 12 of them for both, 1,588 in all, and it releases 159 that the average blocks.'),
 ('simulated-stability', 'evaluation', M, 'test_a_third_of_the_candidates_fail_a_must_pass_case_at_two_in_a_hundred',
  'With 20 must-pass cases that each fail with a chance of 2 in 100, 31.4 percent of the simulated candidates are blocked, against 33.2 percent expected: unstable must-pass cases would block a third of the releases.'),
 ('simulated-float-edge', 'evaluation', M, 'test_a_gate_written_with_two_rates_blocks_61_candidates_at_the_edge',
  'A gate written with two rates and a tolerance of 0.02 blocks all 61 candidates that pass exactly two fewer of the 100 others, which the counting gate allows, and 40 verdicts differ.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_three_candidates_of_the_lesson_in_numbers',
  'For the lesson: the four runs pass 20, 21, 21, and 19 of 24 cases, which is 83.3, 87.5, 87.5, and 79.2 percent; the gate blocks A and releases B and C; and one case of the others is 5.6 points.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'gate-a-release-on-must-pass-cases',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit releases a new version of its support assistant when its average on the evaluation set is not lower than that of the version in use. A candidate scored 21 of 24 where the baseline scored 20, and it shipped. Two of the three cases that it failed were cases that must never fail: one hands a large refund to a person, and one keeps the data of another customer private. A higher average had hidden them.',
  'request': 'A worked Python example of one action: gate(baseline, candidate, must, other, allowed), which gives the reasons to block a release: each must-pass case that fails, and a count of the other cases that fell by more than is allowed; with flips, which names the cases that went from pass to fail and back; beside gate_shipped, what shipped; with the exact output for three candidates and one practice variation, a run that stopped early.',
  'inputs': [
   'MUST and OTHER, written inline in solution.py: the 6 cases that must pass and the 18 others; FAILED, a dictionary from the name of each run to the list of the cases that it fails, for the baseline and three candidates; and ALLOWED, the one case that the others may lose',
   'The practice variation adds a run that stopped early: D_RAN, the 19 cases that ran, and D_FAILED, the one of them that failed',
  ],
  'outputs': [
   'passes returns a count and rate a share; gate_shipped returns True for a release; gate returns a list of reasons, empty for a release; flips returns two lists, the cases that went from pass to fail and from fail to pass',
   'python solution.py prints a row for each run with its average, its must-pass cases, the others, the cases that changed, and the verdict of each gate; that A is blocked for c03 and c05; that B and C are released; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that D is blocked because must-pass case c06 did not run, that the three candidates keep their verdicts, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A must-pass case that fails blocks whatever the average and whatever is allowed; the other cases are compared as two counts and never as a difference of two rates; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two gates can be compared on the same runs',
   'Ordinary Python only: lists and a dictionary of lists, + on two lists, in and not in, a division, a comparison as a result, a list of reasons with append, two results from one function, not on a list, the formats .1% and +d, join, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each run, the reasons, and OK',
   'Every verdict equals that of a gate written another way, with sets, for the lesson and for 5,000 seeded candidates',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded candidates: the average releases 4,615, and 1,362 of them fail a case that must pass; the gate releases 3,412 and none of them does; and a gate written with two rates gets 61 candidates wrong at the edge of its tolerance',
  ],
 },
 'python': {'package': 'release_gate', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/runs.json', 'description': 'The cases, the allowance, and the failures of each run exactly as solution.py defines them, with the run of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('runs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The cases, and for every run the cases that it fails, its average, its counts, the cases that changed, and the verdict of each gate with its reasons; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ReleaseGateViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The 24 cases are columns, the six that must pass set apart on the left, and each run is a row of cells: red where the run fails a case. The baseline appears first, then the candidates A, B, and C, and a white edge marks a case that passed in the baseline and fails now. Then the average of each run is written with the verdict as shipped in a box beside it: release in green for A and B, block in red for C. A frame is drawn around the six must-pass columns, where A has two red cells, and the verdict of the gate for A is block. Then the others are counted, and the gate releases B and C. Under the grid each verdict of the gate stands with its reasons, and lines at the bottom sum up each way and give the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/releaseGateModel.js, a JavaScript port of passes, gate_shipped, gate, flips, and the practice answer\'s gate, that runs on python/fixtures/runs.json. tests/gate-a-release-on-must-pass-cases-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for thirteen runs and three allowances the reasons equal those of a gate written another way. The test also asserts that every run is a row of 24 cells that are red exactly where the run fails, that a white edge marks exactly the cases that went from pass to fail, that the frame holds the six must-pass columns and no seventh, that the average and both verdicts beside each row and the reasons under the grid are those of the trace, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
