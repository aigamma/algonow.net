"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/match-batched-teacher-answers-by-id')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_tickets_and_a_teacher_with_two_faults',
  'The input is four labels, four tickets in a call, three rounds, and twelve tickets; the stand-in teacher has a valid label for each, leaves t06 out of call 1, and begins call 2 with a line that is no answer; t10 and t11 have the same label.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'range with a step gives the start of every call and a slice may run past the end; zip stops at the shorter list and says nothing, and with strict=True it raises ValueError; partition gives three parts whether or not the separator is there; update adds to a dictionary.'),
 ('batches', 'correctness', L, 'test_batches_cuts_a_list_into_calls',
  'batches cuts twelve tickets into three calls of four, leaves a shorter last call when the items do not divide, and gives no call for no items.'),
 ('prompt', 'correctness', L, 'test_prompt_puts_every_ticket_in_with_its_id',
  'prompt gives two lines of task, which name the labels and ask for an id on every line, and then every ticket of the call with its id.'),
 ('teacher', 'correctness', L, 'test_the_stand_in_teacher_answers_from_its_table_and_plays_two_faults',
  'The stand-in teacher answers every ticket from its table, with or without ids; call 1 has no line for t06, call 2 begins with a line that is no answer, and any other call is one line for each ticket.'),
 ('shipped-shift', 'failure', L, 'test_as_shipped_one_missing_line_shifts_every_label_after_it',
  'As shipped t06 gets the label of t07 and t07 the label of t08; t08 gets none, and nothing says that the lines ran out.'),
 ('shipped-not-a-label', 'failure', L, 'test_as_shipped_a_line_that_is_no_answer_is_stored_as_a_label',
  'As shipped the line that is no answer is stored as the label of t09 and all four labels of the call move down by one; t11 is right only because t10 has the same label: 5 of 11 labels are not what the teacher said.'),
 ('read', 'correctness', L, 'test_read_takes_a_label_by_its_id',
  'read gives the same labels whatever the order of the lines; a line with no id of the call, a label that is none of the four, a second line for an id, or no colon and space does not count and is counted as left out.'),
 ('rule-asks-again', 'evaluation', L, 'test_by_the_rule_asks_again_for_a_ticket_without_a_line',
  'With the rule four calls give every ticket what the teacher said: three calls of four tickets and one of t06 alone, with one line left out.'),
 ('rule-gives-back', 'evaluation', L, 'test_a_ticket_that_never_gets_a_line_is_given_back_after_three_rounds',
  'A ticket that the teacher leaves out of every call is asked three times and then given back without a label: the loop has an end.'),
 ('wrong', 'correctness', L, 'test_wrong_counts_labels_that_are_not_what_the_teacher_said',
  'wrong counts 0 for no labels and for the table itself, 2 for two labels that differ, and 5 for what shipped.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets, the table, and the faults as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it read, and writes nothing to stderr; as shipped the first of two lines for t03 is taken, billing, where the teacher says refund.'),
 ('starter-catches-last-line', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_last_of_two_lines',
  'A version that takes the last of two lines is caught by the first check: it is as much a guess as the first.'),
 ('starter-catches-forgetful', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_what_it_dropped',
  'A version that deletes the label and forgets the id is caught by the second check: a third line brings the label back.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which collects the labels of every id first and keeps an id with exactly one, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-two-labels', 'evaluation', L, 'test_answer_gives_no_label_to_an_id_with_two_different_labels',
  'The answer gives no label to an id with two different labels, keeps one with the same label twice, does not take a text that is no label for a second label, and with the rule asks t03 again alone and gets what the teacher says.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the practice file cuts its calls and runs the rule as the worked example does, and as shipped it reads a reply as the worked example does.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the labels, the tickets, the table, and the faults that the files define, with the tickets of the practice variation, which are the first eight of the worked example.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each way every call with the tickets asked and the lines of the reply, written down while the real function runs, and the labels at the end; and the same for both versions of the practice variation.'),
 ('seeded-run', 'evaluation', M, 'test_the_run_is_2000_seeded_tickets_asked_ten_in_a_call',
  'The seeded run has 2,000 tickets and a table of what the teacher says about each, and is the same for the same seed.'),
 ('seeded-position', 'failure', M, 'test_by_position_155_labels_are_on_the_wrong_ticket',
  'By position, 155 of 1,988 labels are not what the teacher says about that ticket, 37 of them are no label at all, and 12 tickets have none.'),
 ('seeded-id', 'evaluation', M, 'test_by_id_4_labels_are_wrong_and_39_tickets_are_asked_again',
  'By id every ticket has a label after 204 calls and 4 are wrong: 2 that the teacher wrote under each other\'s ids, and 2 that it wrote twice with the slip first; 39 tickets are asked again.'),
 ('seeded-count', 'failure', M, 'test_a_check_of_the_count_alone_asks_whole_calls_again_and_still_stores_26_wrong_labels',
  'A check of the count of lines refuses 31 calls and asks 310 tickets again, and still stores 26 wrong labels, 21 of them texts that are no label; with tickets left out as the only fault it is enough, and asks 130 tickets again where the ids ask 13.'),
 ('seeded-size', 'evaluation', M, 'test_the_larger_the_call_the_more_one_gap_shifts',
  'By position 140, 155, 228, and 440 labels are wrong with 5, 10, 20, and 50 tickets in a call; by id 7, 4, 1, and 0.'),
 ('seeded-one-a-call', 'evaluation', M, 'test_one_ticket_in_a_call_costs_three_times_the_words',
  'One ticket in a call sends 67,220 words where ten in a call send 23,302, and a reply taken whole still gives 123 wrong labels.'),
 ('seeded-swaps', 'failure', M, 'test_a_label_that_the_teacher_writes_under_the_wrong_id_cannot_be_seen',
  'When the teacher swaps the labels of two neighbours and the ids stay, in 5 calls of 100, all three ways of reading store the same 14 wrong labels and ask nothing again.'),
 ('seeded-no-faults', 'evaluation', M, 'test_without_faults_the_ids_cost_words_and_nothing_else',
  'A teacher that makes no fault is read rightly either way; with ids its replies are twice as long, 4,000 words against 2,000.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_answer_asks_again_when_the_teacher_says_two_things',
  'When the teacher writes a ticket twice in one call of ten, it says two different things in 17 calls: taken as shipped that leaves 13 wrong labels, and with the answer none, for 17 tickets asked again.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs give 152 and 150 wrong labels by position, 27 and 33 with a check of the count, and 2 and 4 by id.'),
 ('seeded-read-another-way', 'correctness', M, 'test_read_is_the_reading_made_another_way',
  'On 1,500 seeded replies read gives the labels and the count of a reading made another way, and so does the practice file as shipped.'),
 ('seeded-answer-another-way', 'correctness', M, 'test_the_practice_answer_is_the_reading_made_another_way',
  'On 1,500 seeded replies the practice answer keeps an id exactly when every line that counts for it holds the same label; 514 ids come with two different labels and get none.'),
 ('seeded-no-loss', 'correctness', M, 'test_every_ticket_has_a_label_or_is_given_back',
  'With a teacher that leaves out 3 tickets in 10, every ticket has a label or is given back and never both, and nothing that is no label is ever stored; 98 tickets are given back after three rounds.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'match-batched-teacher-answers-by-id',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a large model into a small one that sorts support tickets. To save money the labeling script put several tickets into one call to the teacher, asked for one line for each, and took the lines in order. One reply was a line short and one began with a line that was no answer: of the twelve tickets here, five labels went to the wrong ticket and one ticket got none, and nothing said so.',
  'request': 'A worked Python example of one action: read, which takes the labels of a reply by the id on each line, and by_the_rule, which asks again for a ticket without a line; with batches, a prompt that gives every ticket its id, a stand-in teacher, as_shipped, the exact output for twelve tickets, and one practice variation for a ticket that the teacher writes twice with two labels.',
  'inputs': [
   'LABELS, SIZE, ROUNDS, and TICKETS, written inline in solution.py: the four labels, the tickets in one call, the rounds of asking, and twelve tickets of an id and a text',
   'No model and no network: the teacher is a stand-in in the file, which answers from the table SAYS and plays the two faults of SKIPS and PREFACE. The practice variation has a teacher that writes one ticket twice',
  ],
  'outputs': [
   'batches returns the calls; prompt returns the text of one call; as_shipped returns the labels by position and the number of calls; read returns the labels of one reply by id and the number of lines that did not count; by_the_rule returns the labels, the counts, and the tickets that are given back',
   'python solution.py prints for each way the calls, the tickets with a label, and the labels that are not what the teacher said, then eight tickets with what each way stored, then what the rule asked again and left out, the prompt of the last call, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the tickets with a label, the label of the ticket that was asked again, the calls, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A line of a reply counts only as an id of the call, a colon and a space, and one of the labels; nothing is guessed for a ticket without such a line, and a ticket is asked at most three times',
   'What shipped is in the file as as_shipped, and both ways are held against the same table of what the teacher says',
   'Ordinary Python only: range with a step and a slice, a tuple taken apart in the for line, lines joined into one text, get that gives None and continue, zip that stops at the shorter list, partition, a condition of three parts, update, a loop with a fixed number of rounds and break, three results from one function, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both ways, the table of eight tickets, the prompt, and OK',
   'read gives what a reading made another way gives on 1,500 seeded replies; with the rule every ticket has a label or is given back, never both, and nothing that is no label is stored',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for two wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded tickets with a teacher that makes seeded faults the wrong labels go from 155 by position to 4 by id; the limits are measured too: a label that the teacher writes under the wrong id cannot be seen by any reading, the ids double the words of a reply, and a check of the count alone still stores 26 wrong labels',
  ],
 },
 'python': {'package': 'by_id', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The labels, the twelve tickets, what the teacher says about each, and its two faults exactly as the files define them, with the tickets of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each way every call with the tickets asked and the lines of the reply, and the labels at the end; and the same for both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ByIdViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Three calls of four tickets stand side by side, and beside every ticket stands what the teacher says about it. In the upper half each reply is read in order: the first call is right, the second has three lines, so that two tickets get the line of the ticket after them and one gets none, and the third has five lines, so that all four labels move down by one. Wrong labels are red. In the lower half the same replies carry ids: every label is green and on its own ticket, the ticket without a line is asked again in a fourth call, and the line without an id is named as left out. A last line shows the practice variation, and three lines at the bottom give the results.',
  'correctness': 'The animation is driven by visuals/byIdModel.js, a JavaScript port of batches, the stand-in teacher, as_shipped, read, and by_the_rule, and of both versions of the practice variation, that really reads the replies for python/fixtures/tickets.json. tests/match-batched-teacher-answers-by-id-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks both readers on seeded replies against readings made another way, and checks what is drawn at every sampled moment.',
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
