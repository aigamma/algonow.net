"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-what-the-teacher-could-not-place')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eleven_answers_of_which_four_name_no_queue',
  'Four answers name billing and three shipping; four name no queue, each in other words; and the tickets of no queue share only two small words with the others.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'in asks for the exact item of a list; setdefault gives back the dictionary that is there and puts one in when there is none; update with a dictionary adds its keys to a set; and max with the get of a dictionary as its key gives the first key of the largest value.'),
 ('placed', 'correctness', L, 'test_placed_keeps_the_name_of_a_queue_and_has_one_label_for_every_other_answer',
  'Only the exact name of a queue is a queue, also not with a capital, a blank or a full stop, and the queues are those of the list that is given.'),
 ('trained', 'correctness', L, 'test_trained_counts_the_rows_of_each_label_and_the_words_in_them',
  'trained counts the rows of each label and the words in them: a word that stands twice counts twice, a row with no word still counts as a row, and the labels stand in the order in which they first came.'),
 ('scores', 'correctness', L, 'test_scores_are_the_logarithms_that_a_calculation_by_hand_gives',
  'For a student of three small rows the scores of six texts are the logarithms that a calculation by hand gives, and with no word a label is as likely as its rows are many.'),
 ('shares', 'correctness', L, 'test_under_each_label_the_shares_of_all_known_words_and_of_no_other_are_one_together',
  'Under each label the shares of all known words are 1 together, and so are the shares of the labels before any word.'),
 ('label-of', 'correctness', L, 'test_label_of_is_the_label_with_the_largest_score_and_the_first_of_two_that_tie',
  'label_of gives the label with the largest score and the first of two that tie; a word that was never seen is most likely under the label with the fewest words; and a student with no label raises an error.'),
 ('shipped', 'failure', L, 'test_as_shipped_the_student_has_two_answers_and_sends_the_job_to_shipping',
  'The student that was trained on the seven rows knows 16 words and none of the seven words of the ticket about a job, and it sends that ticket and the one from an agency to shipping.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_the_student_has_a_third_answer_and_gives_it_for_the_job_and_for_the_agency',
  'With the four rows under the label other the student says billing, shipping, other and other for the four tickets, and no ticket of the lesson is near a tie.'),
 ('no-row-dropped', 'evaluation', L, 'test_no_row_is_dropped_and_the_tickets_of_a_queue_are_read_as_before',
  'The student of the rule learns from all eleven rows, counts the words of billing and of shipping as the first student does, and says the same for the two tickets of a queue.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the answers, the rows and the student as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about an answer with a capital and a blank that was placed under other, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_places_as_the_worked_example_does',
  'As shipped the practice file places as the worked example does: five rows that name a queue untidily or name two land under other, and the student sends the ticket about an invoice to a person.'),
 ('starter-catches-small-letters', 'failure', L, 'test_starter_check_catches_a_version_that_makes_the_letters_small_and_no_more',
  'A version that makes the letters small and leaves the blank is reported by the first check.'),
 ('starter-catches-as-it-came', 'failure', L, 'test_starter_check_catches_a_version_that_gives_back_the_answer_as_it_came',
  'Versions that give back the answer as it came, the name in capitals, or the right name for one form only are reported by the second check: the label of a queue is its name as the list has it.'),
 ('starter-catches-full-stop', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_full_stop',
  'A version that leaves the full stop, and one that takes the full stops off before the blanks, are reported by the third check.'),
 ('starter-catches-name-inside', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_first_name_inside_an_answer',
  'A version that takes the first name that stands inside an answer is reported by the fourth check: an answer that names two queues places the ticket in none.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one with casefold and one that compares the cleaned answer with each queue, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-reads-names', 'evaluation', L, 'test_answer_reads_the_name_of_a_queue_in_its_untidy_forms_and_nothing_else',
  'Of 34 answers made by hand the answer reads the name of a queue with blanks around it, with capitals and with full stops at its ends, and nothing else: not a blank inside the full stops, another mark, a second word or a space of no width.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with trained, scores and label_of of the worked example; the starter ships the placed of the worked example.'),
 ('answers-fixture', 'correctness', L, 'test_answers_fixture_is_the_lesson_input',
  'python/fixtures/answers.json is the queues, the answers and the tickets of the worked example and those of the practice files, which have the tickets of the worked example and one more.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the label of each row, and for each student its rows, how many each label has, what it says for each ticket and its scores; then both versions of the practice variation.'),
 ('placing-fixture', 'correctness', L, 'test_placing_fixture_is_what_the_lesson_files_give_for_other_answers_and_tickets',
  'python/fixtures/placing.json holds, for 90 other answers, the label that both versions of placed give, and a student that was trained on 300 seeded rows with what it says for 63 tickets; the port of the functions that the animation runs on is held against it.'),
 ('seeded-world', 'correctness', M, 'test_the_seeded_teacher_cannot_place_one_ticket_in_seven',
  'Of 3,000 seeded tickets 538 belong to no queue; the stand-in teacher says so for 458 of them, in six ways, names a queue for the 80 others, and names another queue for 98 tickets of a queue.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_every_ticket_of_no_queue_goes_to_a_queue',
  'The student that was trained without the 458 rows sends all 1,077 served tickets of no queue to a queue, and all 600 of a new kind; of 4,923 tickets of a queue it sends 4,847 to the right one.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_student_sends_what_the_teacher_could_not_place_to_a_person',
  'With the 458 rows under a label of their own the student puts 1,041 of the 1,077 tickets of no queue there and no ticket of a queue, and is right for the same 4,847; of a kind that it never saw it catches 334 of 600.'),
 ('seeded-forced', 'failure', M, 'test_forced_into_the_largest_queue_the_tickets_of_no_queue_all_land_there',
  'Rows that the teacher could not place, put into the largest queue, teach the student to send such tickets there: 1,054 of 1,077.'),
 ('seeded-floor', 'evaluation', M, 'test_a_floor_on_the_best_score_catches_a_new_kind_and_costs_tickets_of_a_queue',
  'A floor on how well the best label explains a ticket, set so that 49 of 4,923 tickets of a queue fall under it, catches 1,023 of the 1,077 tickets of no queue and 597 of 600 of a new kind; 31 of the 49 were tickets that the student had right.'),
 ('seeded-oracle', 'correctness', M, 'test_the_scores_are_those_of_a_separate_calculation',
  'For 200 seeded tickets the scores are those of a separate calculation with a Counter for each label, and under each label the shares of all known words are 1 together.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_variation_on_answers_that_do_not_keep_to_the_form',
  '599 of 3,000 answers name a queue untidily: as shipped each of those rows lands under other, and the student sends 111 tickets of a queue to a person and is right for 62 fewer; with the answer 76 rows are left there, those that name two queues, of which a version that takes the first name inside puts 34 into the wrong queue.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the teacher could not place 454 rows; without them all 1,100 served tickets of no queue go to a queue, and with them 1,068 go under the label and no ticket of a queue.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-what-the-teacher-could-not-place',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a small student model to send tickets to a queue, from the answers that a large teacher model gave for old tickets. The teacher was told to answer with the name of a queue. For a ticket that belongs in none it said so, each time in other words, and the pipeline dropped those rows as bad rows. So the student never saw such a ticket, and it sends every ticket to a queue.',
  'request': 'A worked Python example of one action: keep the rows whose answer is no queue under one label of its own, train the student with that label as a class, and send what it puts there to a person. With the student that was trained without those rows beside it on the same answers, the exact output, and one practice variation that reads the name of a queue also with capitals, blanks and full stops.',
  'inputs': [
   'ANSWERS, written inline in solution.py: eleven old tickets, each with the answer of the teacher; four answers name billing, three shipping, and four name no queue',
   'TICKETS: four new tickets, one about an invoice, one about a parcel, one about a job and one from an agency',
   'No files and no network: the student is two dictionaries of counts',
  ],
  'outputs': [
   'placed returns the label of a row; trained a student of word counts; scores how likely the words of a ticket are under each label, as logarithms; label_of the label with the largest score',
   'python solution.py prints how many answers name a queue and which do not, what both students say for each of the four tickets, how many rows and answers each student has, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints how many rows each label has, what the student says for the four tickets, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'No row is dropped: every answer that is no queue has the one label; the answers, the rows and the student are not changed by the functions',
   'What shipped is in the file as a student that is trained on the rows whose answer is the name of a queue',
   'Ordinary Python only: in on a list, a default argument, get and setdefault of a dictionary, two values returned and taken apart, a set with update, math.log, sum, max with key, a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the tickets about a job and from an agency go to shipping, and with the rule both get the label other',
   'The scores are the logarithms that a calculation by hand gives, and on seeded tickets those of a separate calculation with a Counter',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 3,000 seeded tickets with a stand-in teacher the student sends all 1,077 served tickets of no queue to a queue without the rows and puts 1,041 under the label with them; the limits are measured too: 334 of 600 of a new kind, against 597 for a floor on the best score that costs 49 tickets of a queue',
  ],
 },
 'python': {'package': 'other_class', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/answers.json', 'description': 'The queues, the label for what could not be placed, the answers and the tickets exactly as the file defines them, and the answers and tickets of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('answers.json')},
  {'path': 'python/fixtures/placing.json', 'description': 'For 34 answers made by hand and 56 of the seeded teacher the label that both versions of placed give, and a student that was trained on 300 seeded rows with its counts, what it says and its scores for 63 tickets; the test of the animation holds its port of the functions against this file.', 'sha256': sha('placing.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The label of each row, and for the student that was trained without the rows that the teacher could not place and for the one that was trained with them the rows, how many each label has, what it says for each ticket and its scores kept to nine digits; then both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OtherClassViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. On the left the eleven old tickets come with what the teacher said; a column in red shows what shipped did with each row, kept or dropped. On the right four new tickets come, and the student that shipped names a queue for each, in red. Then a column in green gives each row its label under the rule, with the label other for the four rows that were dropped, and the second student says other for two of the new tickets. Two lines give the rows that each student learns from. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/otherClassModel.js, a JavaScript port of placed, trained, scores and label_of, and of both versions of placed of the practice variation, that really trains both students on python/fixtures/answers.json. tests/keep-what-the-teacher-could-not-place-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/placing.json for 90 other answers and 63 other tickets, and checks what is drawn at every sampled moment.',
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
