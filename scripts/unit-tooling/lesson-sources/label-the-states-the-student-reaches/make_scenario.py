"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/label-the-states-the-student-reaches')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_tasks_of_four_moves_and_five_slips',
  'The input is a refund of four stages, ten tasks, and five slips in five tasks, each a move that is wrong at its stage; a task may take 8 moves.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A pair can be a key of a dictionary; get gives a fallback for a key that is not there; dict() makes a copy that can grow alone; an empty string counts as false; a set keeps each pair once and sorted puts pairs in a steady order; in on a dictionary asks for a key.'),
 ('teacher', 'correctness', L, 'test_teacher_gives_the_right_move_of_a_stage_and_a_recap_after_any_wrong_move',
  'The teacher gives the right move of each stage and a recap in every state after a wrong move.'),
 ('step', 'correctness', L, 'test_step_goes_one_stage_on_for_the_right_move_and_remembers_a_wrong_one_until_a_recap',
  'The right move leads one stage on; any other move stays in the state; from there only a recap leads back.'),
 ('teacher-runs', 'failure', L, 'test_the_runs_of_the_teacher_show_four_states_however_many_there_are',
  'One run of the teacher shows the four states of the way through, and a hundred runs show the same four.'),
 ('shipped-lost', 'failure', L, 'test_as_shipped_a_task_with_a_slip_is_never_done',
  'As shipped a task with no slip is done in four moves, and after a slip the student stays in a state it has no row for until its eight moves are used up.'),
 ('reached', 'correctness', L, 'test_reached_gives_the_states_that_the_student_was_in_and_the_table_has_no_row_for',
  'reached gives three states in a steady order, each once, nothing for tasks with no slip, and nothing once the table has rows for them.'),
 ('with-labels', 'correctness', L, 'test_with_labels_gives_a_larger_copy_with_the_moves_of_the_teacher',
  'with_labels returns a copy with a recap for each of the three states and leaves the table that shipped with its four rows.'),
 ('rule-all-done', 'evaluation', L, 'test_with_the_rule_every_task_is_done_and_a_slip_costs_two_moves',
  'As shipped 5 of 10 tasks are done in 60 moves; with the rule all 10 in 50, where the teacher needs 40.'),
 ('second-round', 'evaluation', L, 'test_a_table_with_more_rows_takes_the_student_further_where_it_can_slip_again',
  'For one task with two slips the first round finds the state after the first slip, and only a second round, run with that row, finds the state after the second.'),
 ('limit-and-fallback', 'correctness', L, 'test_a_slip_during_a_recap_costs_one_more_move_and_the_limit_ends_a_task',
  'A slip during a recap costs one more move; a task that is done with its last move counts as done; and a student whose fallback happened to be a recap would need no labels.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the table, the tasks, and the slips as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the states it gives, and writes nothing to stderr; as shipped the states come in the order of their names.'),
 ('starter-catches-moves', 'failure', L, 'test_starter_check_catches_a_version_that_counts_moves_and_not_tasks',
  'A version that counts every move in a state is caught by the second check: tasks that slipped early stayed lost for more moves.'),
 ('starter-catches-fewest', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_fewest_first',
  'A version that puts the states with the fewest tasks first is caught by the first check.'),
 ('starter-catches-no-budget', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_stop_at_the_budget',
  'A version that returns every new state is caught by the first check.'),
 ('starter-catches-known', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_states_that_have_a_row',
  'A version that also counts the states that have a row is caught by the first check: the teacher has answered there already.'),
 ('starter-catches-names', 'failure', L, 'test_starter_check_catches_a_version_that_puts_its_choice_in_the_order_of_names',
  'A version that chooses the right states and returns them in the order of their names is caught by the third check.'),
 ('starter-catches-none', 'failure', L, 'test_starter_check_catches_a_version_that_asks_about_all_when_there_is_room_for_none',
  'A version that takes room for no state as no limit is caught by the fourth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that takes the state with the largest count out of a dictionary again and again prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-most-first', 'evaluation', L, 'test_answer_asks_first_about_the_states_in_which_the_most_tasks_were_lost',
  'With room for 1, 2, and 3 states the answer gets 9, 11, and 12 of the 12 tasks done; states with equal counts come in the order of their names, whatever the order of the tasks.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the teacher, the steps, and the student of the worked example.'),
 ('tasks-fixture', 'correctness', L, 'test_tasks_fixture_is_the_lesson_input',
  'python/fixtures/tasks.json is the stages, the tasks, the limit, the fallback, and the slips of the lesson files, with those of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the states that the teacher shows, every task as shipped and with the rule, the states asked about, and what both versions of the practice variation ask about.'),
 ('seeded-world', 'correctness', M, 'test_the_world_is_tasks_of_twelve_stages_and_a_student_with_two_habits',
  'The seeded world has tasks of 12 stages and 2,248 slips, 1,360 and 661 of them the two habits of the student; the same seed gives the same world.'),
 ('seeded-teacher-runs', 'failure', M, 'test_two_thousand_runs_of_the_teacher_show_what_twenty_show_and_the_student_does_613_of_1000_tasks',
  'Twenty runs of the teacher show 12 states and 2,000 runs show the same 12; as shipped the student does 613 of 1,000 tasks and reaches 53 states that it has no row for.'),
 ('seeded-rounds', 'evaluation', M, 'test_six_rounds_of_twenty_tasks_ask_about_24_states_and_919_tasks_are_done',
  'Six rounds of 20 runs of the student ask about 7, 5, 6, 2, 1, and 3 states, and the tasks done rise to 695, 765, 859, 890, 901, and 919 of 1,000.'),
 ('seeded-left', 'failure', M, 'test_after_six_rounds_81_tasks_still_end_in_a_state_with_no_row_and_29_tasks_of_the_rounds_failed',
  'After six rounds 81 tasks are not done, each in a state that no round has shown, and the students that did the 120 tasks of the rounds did not finish 29 of them.'),
 ('seeded-one-round', 'evaluation', M, 'test_one_round_on_all_120_tasks_at_once_asks_about_fewer_states_and_leaves_more_tasks_undone',
  'The same 120 tasks in one round find 22 states and get 886 tasks done, against 24 states and 919: two states were reached only after earlier labels.'),
 ('seeded-planted', 'evaluation', M, 'test_runs_of_the_teacher_with_wrong_moves_put_in_need_many_more_moves_of_the_teacher',
  'Runs of the teacher with wrong moves of every kind put in get 632 tasks done with 28 moves of the teacher, 870 with 308, and all 1,000 with 2,012.'),
 ('seeded-planted-kinds', 'evaluation', M, 'test_wrong_moves_that_are_not_the_ones_the_student_makes_help_little',
  'With only the four wrong moves that are not the habits of the student, 2,012 moves of the teacher get 647 tasks done, fewer than one round of 7 labels at the states of the student.'),
 ('seeded-budget', 'evaluation', M, 'test_with_room_for_five_states_the_ones_where_the_most_tasks_were_lost_do_more',
  'Of 32 new states from 200 runs of the student, the five in which the most tasks were lost get 679 tasks done, and the first five in the order of their names 652.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_worlds_tell_the_same_story',
  'Two other seeded worlds: 640 and 592 tasks done as shipped, and 935 and 898 after six rounds.'),
 ('seeded-reached', 'correctness', M, 'test_what_reached_gives_is_what_the_runs_show_and_the_table_lacks',
  'For 60 seeded tables and sets of tasks, reached equals the states of the runs that the table lacks, and with_labels adds exactly those rows with the moves of the teacher.'),
 ('seeded-every-row', 'correctness', M, 'test_a_table_with_a_row_for_every_state_does_every_task_and_summed_adds_up_the_runs',
  'A table with a row for each of the 84 states is stopped only by the limit of moves, and summed equals the sums over its runs.'),
 ('seeded-monotone', 'correctness', M, 'test_more_rows_never_leave_fewer_tasks_done_and_rounds_come_to_an_end',
  'Over twelve rounds the tasks done never fall and the table never has more rows than there are states.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'label-the-states-the-student-reaches',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a refund assistant from the transcripts of a teacher that works through a refund in four moves and never makes a wrong one. The student copies them, but now and then it slips, and then it is in a state that no transcript shows. There it does something it knows, which does not help, and the task is never done. More transcripts of the teacher show the same states again.',
  'request': 'A worked Python example of one action: reached and with_labels, which collect the states that the student was in and its table has no row for, and add the move of the teacher for each. With the student as it shipped beside it, the exact output for ten tasks with five slips, and one practice variation that spends a budget of two states where the most tasks were lost.',
  'inputs': [
   'RIGHT, NEXT, TASKS, LIMIT, FALLBACK, and SLIPS, written inline in solution.py: a refund of four stages, ten tasks, eight moves at the most for a task, the move of the student in a state it has no row for, and five slips with the wrong move made at each',
   'No model and no network: the student is a table of moves, and its slips are data in the file',
  ],
  'outputs': [
   'teacher returns the move of the teacher in a state; step returns the state after a move; shown_by_teacher returns the table that the runs of the teacher give; run returns whether a task was done, its moves, and its states; reached returns the new states in a steady order; with_labels returns a larger copy of a table; summed returns the tasks done and the moves',
   'python solution.py prints what the runs of the teacher show, the tasks done as shipped, the states asked about, the tasks done and the moves with the rule, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the two states asked about with the tasks done, the same for the order of names, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The states to ask about come from runs of the student and are the ones its table has no row for; the labels go into a copy of the table; every run has a limit of moves',
   'What shipped is in the file as shown_by_teacher, on the same tasks',
   'Ordinary Python only: a pair as a state and as a key of a dictionary, an empty string that counts as false, get with a fallback, in on a dictionary, a loop with a limit, three results from one function, a set and sorted, dict() for a copy, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: 5 of 10 tasks done as shipped, 3 states asked about, and 10 of 10 done in 50 moves with the rule',
   'reached equals the states of the runs that the table lacks on seeded tables, with_labels leaves its input as it is, and a second round finds a state that the first could not show',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'In a seeded world of longer tasks 2,000 runs of the teacher show what 20 show, and six rounds with 24 answers of the teacher take the student from 613 to 919 of 1,000 tasks; the limits are measured too: 81 tasks still end in a state that no round has shown, 29 tasks of the rounds failed, and runs of the teacher with every kind of wrong move put in get all tasks done with 2,012 moves',
  ],
 },
 'python': {'package': 'student_states', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tasks.json', 'description': 'The stages of a refund, the ten tasks, the limit of moves, the fallback, and the five slips exactly as the files define them, with the twelve tasks and six slips of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tasks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The states that the runs of the teacher show, every task as the student does it as shipped and with the rule, with its states move by move, the states that the teacher is asked about, the states that are new once more, and what both versions of the practice variation ask about, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StudentStatesViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two grids have a row for each of the ten tasks and a box for each move of the student. In the left grid the student has the four rows that the runs of the teacher gave it: a task with no slip is four dark boxes and a green one, and after a slip every box is red to the eighth move, because the student is in a state that it has no row for. Marks show the three states that the teacher is asked about. In the right grid the student has those three rows more: after a slip one light box follows, then dark boxes again, and every task ends with a green box. Lines under the grids give the rows of each table and the states asked about, three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/studentStatesModel.js, a JavaScript port of teacher, step, shown_by_teacher, run, reached, with_labels, and summed, and of both versions of to_ask of the practice variation, that really runs the student on python/fixtures/tasks.json. tests/label-the-states-the-student-reaches-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded tasks against runs made another way, and checks what is drawn at every sampled moment.',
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
