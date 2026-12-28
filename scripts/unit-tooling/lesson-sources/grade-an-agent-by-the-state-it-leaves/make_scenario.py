"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/grade-an-agent-by-the-state-it-leaves')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_task_a_reference_and_five_runs',
  'The input is one task, the three calls of its reference, and five runs: the reference calls, the same with two reads, the same in another order, a run that cancels another order and tells its customer, and a run that sends no email.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'dict copies the outside only and deepcopy copies all of it; a slice of a tuple is a tuple and a star hands its parts to a function one by one; a set keeps one of two equal pairs, compares whatever the order, and - gives what the other set does not have; lists compare by order.'),
 ('tools', 'correctness', L, 'test_the_tools_change_the_state_as_their_names_say',
  'A lookup changes nothing; a refund or a cancel of an order that does not exist changes nothing; only a paid order can be cancelled; the same email twice is one email.'),
 ('replay', 'correctness', L, 'test_replay_runs_the_calls_on_a_fresh_copy_of_the_start',
  'replay returns the state that the calls leave, leaves the start as it was, shares no inner part with it, makes every call once in its order, and stops on a call of a tool that does not exist.'),
 ('by-steps', 'failure', L, 'test_as_shipped_a_run_passes_only_when_its_calls_are_the_reference_calls',
  'As shipped one of the five runs passes: a read more, or the same calls in another order, is a failure.'),
 ('by-state', 'evaluation', L, 'test_by_the_state_a_run_passes_when_it_leaves_what_the_reference_leaves',
  'By the state three of five runs pass; a cancel that the tool refuses leaves no trace, an email more or a refund more does; and on 300 seeded lists of calls a read never changes the verdict.'),
 ('differences', 'evaluation', L, 'test_differences_says_what_a_run_left_undone_and_what_it_did_too_much',
  'differences names the orders that are not as expected, the emails that are missing, and the emails that were not asked for, in that order; on 300 seeded pairs of states it is empty exactly when the states are equal.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The graders leave the start, the reference, and the runs as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about the run that wrote its note in other words, and writes nothing to stderr.'),
 ('starter-catches-no-notes', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_notes_out_of_the_comparison',
  'A version that takes the notes out of the comparison passes a run with no note, and is caught by the second check.'),
 ('starter-catches-total', 'failure', L, 'test_starter_check_catches_a_version_that_counts_all_notes_together',
  'A version that counts all notes together passes a note on another order, and is caught by the third check.'),
 ('starter-catches-presence', 'failure', L, 'test_starter_check_catches_a_version_that_only_asks_whether_an_order_has_a_note',
  'A version that only asks whether an order has a note passes two notes where one is expected, and is caught by the fourth check.'),
 ('starter-catches-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_changes_the_state_it_is_given',
  'A version that works on the state itself, or on a copy made by dict, changes the state it is given, and is caught by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that builds a new dictionary with an empty text for every note prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-notes', 'evaluation', L, 'test_answer_compares_the_number_of_notes_and_not_their_words',
  'The answer counts a note in any words as one note, compares the orders and the emails as before, and leaves the state it is given as it was.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have lookup, refund, email, and replay of the worked example.'),
 ('runs-fixture', 'correctness', L, 'test_runs_fixture_is_the_lesson_input',
  'python/fixtures/runs.json is the task, the start, the reference, and the runs of the lesson files, with those of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the state that the reference leaves, and for every run its calls, the state it leaves, both verdicts, and what differs; and the verdicts of both versions of the practice variation.'),
 ('seeded-world', 'correctness', M, 'test_the_seeded_world_is_2000_tasks_and_two_made_up_agents',
  'The seeded world is 2,000 tasks on worlds of 12 orders and two made-up agents; the counts of their runs, calls, reads, and slips are pinned, and the same seed gives the same runs.'),
 ('seeded-ranking', 'evaluation', M, 'test_by_their_steps_the_terse_agent_wins_and_by_the_state_the_careful_one_does',
  'By their steps the terse agent passes 1,410 runs and the careful one 16; by the state the careful one is right in 1,826 and the terse one in 1,487. The careful agent makes 7.58 calls a run where the reference has 5.17.'),
 ('seeded-steps', 'failure', M, 'test_the_step_grader_fails_1810_right_runs_of_the_careful_agent_and_passes_no_wrong_one',
  'The grader that shipped passes no wrong run and fails 1,810 of the 1,826 right runs of the careful agent, 1,798 of them with a read among their calls.'),
 ('seeded-checklist', 'failure', M, 'test_a_checklist_of_the_reference_calls_passes_48_and_125_wrong_runs',
  'A checklist of the reference calls fails no right run and passes 48 of the 174 wrong runs of the careful agent and 125 of the 513 of the terse one: runs with a call too many that did harm, or the right calls in an order that matters.'),
 ('seeded-in-order', 'failure', M, 'test_the_reference_calls_in_their_order_fail_675_right_runs',
  'A grader that wants the reference calls in their order, with other calls between them, fails 675 right runs of the careful agent and passes 19 and 68 wrong runs.'),
 ('seeded-same-writes', 'failure', M, 'test_the_same_writes_in_any_order_pass_the_runs_that_shipped_to_the_old_address',
  'A grader that drops the reads and compares the other calls in any order passes the runs that shipped before the address was changed, 16 and 57, and fails 20 and 77 right runs with a call more that the tool refused.'),
 ('seeded-refused', 'evaluation', M, 'test_a_call_that_a_tool_refused_leaves_no_trace_in_the_state',
  'Of the runs with a cancel that nobody asked for, 20 of 52 and 77 of 145 pass by the state: the tool refused the call in 19 and 67 of them, and in 1 and 10 the task cancels that order anyway.'),
 ('seeded-shallow', 'failure', M, 'test_with_a_copy_made_by_dict_every_run_passes',
  'With a copy made by dict in place of deepcopy all 2,000 runs of the terse agent pass, where 1,487 are right, and every start is changed.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the careful agent is right in 1,850 runs and passes 24 by its steps, and the terse one is right in 1,498 and passes 1,420.'),
 ('seeded-reads', 'correctness', M, 'test_a_read_never_changes_the_verdict_and_the_start_is_never_changed',
  'On 1,000 seeded runs a run without its reads gets the same verdict, the start is as it was, the reference passes, a replay gives the same state twice, and a run that passes by its steps passes by the state.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'grade-an-agent-by-the-state-it-leaves',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s support agent works with tools: it can look an order up, refund it, cancel it, and send an email. The test for it kept one list of calls for each task, and a run passed when its calls were that list. A new version of the agent looks an order up before it changes it. It did the tasks better, and it failed nearly every test.',
  'request': 'A worked Python example of one action: replay, which runs the calls of a run on a fresh copy of the starting state, by_state, which passes a run when it leaves the state that the reference calls leave, and differences, which says what differs. With the grader that shipped beside it, the exact output for one task and five runs, and one practice variation for notes that the agent writes in its own words.',
  'inputs': [
   'TASK, START, REFERENCE, RUNS, and TOOLS, written inline in solution.py: one task, the status of three orders and an empty set of emails, the three calls of the reference, the calls of five runs, and four tools by their names',
   'No model and no network: a run is the list of the calls it made, and a tool is a function that works on a state',
  ],
  'outputs': [
   'replay returns the state that a list of calls leaves; by_steps and by_state return whether a run passes; differences returns a list of texts',
   'python solution.py prints a table with the number of calls and both verdicts of every run, what differs for the runs that fail by their state, the two counts, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the verdict of four runs, how many pass with the notes compared by their number, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The calls of a run and the reference calls are each run on a fresh deep copy of the start; a run passes when the two states are equal; the start is never changed',
   'What shipped is in the file as by_steps, on the same runs',
   'Ordinary Python only: a call as a tuple, a dictionary of functions, a star in a call, copy.deepcopy, a set of pairs and its minus sign, == on dictionaries, a pair taken apart in the for line, widths in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: one of five runs passes by its steps and three by the state they leave, and the two that fail are told why',
   'A read never changes the verdict, a run that passes by its steps passes by the state, and the start is as it was, for seeded lists of calls',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded runs of each of two made-up agents the grader that shipped passes 16 runs of the careful agent and 1,410 of the terse one, where 1,826 and 1,487 are right by the state; the limits are measured too: a checklist passes 48 and 125 wrong runs, 20 of 52 runs with a call that a tool refused pass, and with a copy made by dict every run passes',
  ],
 },
 'python': {'package': 'end_state', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/runs.json', 'description': 'The task, the start, the reference, and the five runs exactly as the files define them, with the task, start, reference, and four runs of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('runs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The state that the reference calls leave, and for every run its calls, the state it leaves, its verdict by the steps and by the state, and the texts of what differs; and the verdicts of both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/EndStateViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The first row is the reference, and under it is a row for each of the five runs, with a box for each call and a darker box for a call that only reads. First the verdicts by the steps appear: pass for run 1 and fail for the four others. Then the state that each run leaves appears on the right, a cell for each order and one for the emails, in red where it is not what the reference leaves. Then the verdicts by the state appear: pass for runs 1, 2, and 3. A mark stands before run 2 and run 3, which fail only by their steps. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/endStateModel.js, a JavaScript port of the four tools, replay, by_steps, by_state, and differences, and of both versions of comparable of the practice variation, that really replays every run of python/fixtures/runs.json. tests/grade-an-agent-by-the-state-it-leaves-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded lists of calls against states worked out another way, and checks what is drawn at every sampled moment.',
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
