"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/label-the-text-the-student-will-see')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_tickets_of_nine_to_26_words',
  'The input is twelve tickets of 9 to 26 words, eight of them longer than the twelve words that the student reads, and three signs in a fixed order.'),
 ('python-constructs', 'correctness', L, 'test_words_are_cut_with_split_a_slice_and_join',
  'lower gives small letters and in finds letters inside a text; split gives the words, a slice past the end takes what there is, a slice from minus zero takes everything, and join puts words together; a dictionary takes a value under a key; and two lists compare with not equal.'),
 ('teacher-stand-in', 'correctness', L, 'test_the_teacher_stand_in_gives_the_first_sign_that_a_text_holds',
  'The stand-in teacher gives the label of each of the twelve tickets, tries the signs in their order whatever the order in the text, ignores capitals, says question for a text without a sign, and agrees with labels found another way from the places of the signs among the words.'),
 ('cut', 'correctness', L, 'test_cut_gives_the_first_words_of_a_text',
  'cut gives the first words of a text with single spaces, the whole text when it is shorter, and nothing for a limit of zero; the twelve words of ticket t04 do not hold its request.'),
 ('shipped-whole-text', 'failure', L, 'test_what_shipped_labels_the_whole_ticket',
  'labels_shipped gives the label of each whole ticket, and an empty dictionary for no tickets.'),
 ('labels-seen', 'correctness', L, 'test_labels_seen_are_the_labels_of_the_cut_texts',
  'labels_seen gives the label of each cut text, equal to the label found another way from the signs among the first twelve words; a cut as long as the longest ticket changes nothing, and a cut of zero words makes every label a question.'),
 ('changed', 'failure', L, 'test_changed_names_the_tickets_whose_label_depends_on_words_past_the_cut',
  'changed names the five tickets whose label differs, t04, t06, t07, t09, and t11, and for cuts of 0, 6, 12, 18, 20, and 26 words the count is 10, 6, 5, 4, 0, and 0.'),
 ('limits', 'failure', L, 'test_the_count_has_its_limits',
  'A label can change into another label and not only into a question, when a ticket holds two signs on the two sides of the cut; and the stand-in looks for letters and knows no meaning, so it finds a sign inside another word.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the tickets or the signs, and every call builds a new dictionary.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the first four words where the first two and the last two were wanted, and writes nothing to stderr; as shipped, its cut is that of the worked example.'),
 ('starter-catches-short-text', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_a_short_text_as_well',
  'A version that cuts a text that is not longer than the limit, and so repeats its words, is caught by the second check.'),
 ('starter-catches-even-halves', 'failure', L, 'test_starter_check_catches_a_version_that_takes_half_from_each_end',
  'A version that takes half the limit from each end, and so loses a word when the limit is odd, is caught by the third check.'),
 ('starter-catches-minus-zero', 'failure', L, 'test_starter_check_catches_a_version_that_slices_from_minus_zero',
  'A version that slices from minus the tail, which takes the whole list when the tail is zero, is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which keeps each word by its place in a loop, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-both-ends', 'correctness', L, 'test_answer_keeps_the_start_and_the_end_of_a_long_text',
  'The answer keeps the first half of the limit and the rest from the end, returns a short text as it is with single spaces, never keeps more words than the limit, agrees for every ticket with the label found another way from the signs among the visible words, and leaves one label, that of t11, depending on unseen words.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the tickets, the teacher, and the three functions of the worked solution, and the starter takes the first words only.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the twelve tickets, the signs, and the limit that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every ticket its number of words, the place of the word that decides its label, its label from the whole text and from the cut text, and whether the two differ; the tickets that change; and the practice variation.'),
 ('simulated-tickets', 'evaluation', M, 'test_the_tickets_are_5000_of_which_4207_hold_a_request',
  'The measurement is 5,000 seeded tickets of eight to forty words that tell a story, of which 4,207 hold one request, beside 5,000 with the request at any place, of which 4,213 hold one.'),
 ('simulated-oracle', 'correctness', M, 'test_every_label_is_the_one_that_the_places_of_the_signs_give',
  'For 2,500 tickets of each kind and cuts of 8, 12, and 20 words, every label from the whole text, from the first words, and from the two ends equals the label found another way from the places of the signs.'),
 ('simulated-exactly-past-the-cut', 'correctness', M, 'test_a_label_changes_exactly_when_the_request_is_past_the_cut',
  'For all 5,000 tickets the label changes exactly when the ticket holds a request and it stands after the twelfth word.'),
 ('simulated-story', 'evaluation', M, 'test_in_tickets_that_tell_a_story_a_third_of_the_labels_depend_on_unseen_words',
  'In tickets that tell a story, the labels that depend on words the student never sees are 2,071, 1,751, 1,154, and 369 of 5,000 for cuts of 8, 12, 20, and 32 words from the start, which is 35.0 percent at twelve words; and 1,065, 294, 132, and 22 with the words taken from the two ends, which is 5.9 percent at twelve.'),
 ('simulated-ceiling', 'evaluation', M, 'test_a_reader_of_twelve_words_agrees_with_65_percent_of_the_labels_as_shipped',
  'A reader of twelve words that reads them as the teacher does agrees with 3,249 of the 5,000 labels as shipped, 65.0 percent; among the 2,544 texts without a visible sign no single answer is right more often than question, which is right 793 times; and a label only ever changes into a question.'),
 ('simulated-anywhere', 'evaluation', M, 'test_where_the_request_stands_anywhere_reading_both_ends_does_not_help',
  'Where the request stands at any place, 1,759 labels depend on unseen words with the first twelve words and 1,761 with six from each end.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_tickets_of_the_lesson_in_numbers',
  'For the twelve tickets of the lesson: five labels depend on unseen words with the cut at the start and one with the two ends, so seven of twelve, 58.3 percent, can be read from what the student sees.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'label-the-text-the-student-will-see',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a large model into a small classifier of support tickets. The teacher read each ticket whole. The student reads only the first twelve words, to be fast. In many tickets the request comes at the end, after the story, so the label named something that the student never saw. Its agreement with the teacher stopped rising, and more training did not help.',
  'request': 'A worked Python example of one action: labels_seen(tickets, limit), which has the teacher label each text as the student will see it, cut by one function; with changed, which names the tickets whose label depends on words past the cut; beside labels_shipped, what shipped; with the exact output for twelve tickets and one practice variation, a cut that keeps the start and the end of a long ticket.',
  'inputs': [
   'TICKETS, written inline in solution.py: twelve pairs of an id and a text of 9 to 26 words; LIMIT, the twelve words that the student reads; and SIGNS, the three words that the stand-in teacher looks for, in their order',
   'The practice variation uses the same tickets and the same limit',
  ],
  'outputs': [
   'teacher returns the label of the text it is given; cut returns the first words of a text; labels_shipped and labels_seen return a dictionary from the id of each ticket to its label; changed returns the ids of the tickets whose two labels differ, in the order of the input',
   'python solution.py prints a row for each ticket with its number of words, its label from the whole text, its label from the cut text, and what the student sees; that 5 of 12 labels name something that the student never sees; that with the cut 5 tickets are known to need a longer look; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that one label depends on words the student never sees, which ticket it is, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the teacher is a stand-in of five lines, so that no model is called',
   'The student and the labels use one cut function with one limit; every ticket gets a label both ways; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same tickets',
   'Ordinary Python only: a list of pairs taken apart in a loop, lower, in on a text, a return inside a loop, split, a slice of a list, join, a dictionary built in a loop, not equal with append, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each ticket, the two counts, and OK',
   'Every label equals the one found another way, from the places of the signs among the words that can be seen, for the lesson and for 5,000 seeded tickets of each of two kinds',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded tickets: 35.0 percent of the labels depend on words that the student never sees, so a reader of twelve words agrees with 65.0 percent of them; with six words from each end it is 5.9 percent where tickets tell a story, and 35.2 percent where the request stands anywhere',
  ],
 },
 'python': {'package': 'seen_text', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The twelve tickets, the signs, and the limit exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every ticket its number of words, the place of the word that decides its label, its label from the whole text and from the cut text, and whether the two differ; the tickets that change; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SeenTextViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve tickets appear in rows, each drawn as small boxes, one for each of its words, from 9 to 26. Then one box in ten of the rows turns bright: the word that carries the request; two tickets ask a question and have none. A white line is drawn after the twelfth word, and the boxes to its right turn dark, because the student does not read them. In five rows the bright box is among the dark ones, and it gets a red outline. Then the label from the whole text is written beside each row, in red for those five, and after it the label from the cut text in green, which is question for the five. Lines at the bottom give the count of each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/seenTextModel.js, a JavaScript port of teacher, cut, labels_shipped, labels_seen, changed, and the practice answer\'s cut, that runs on python/fixtures/tickets.json. tests/label-the-text-the-student-will-see-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for six cuts every label is the one found another way from the places of the signs among the visible words. The test also asserts that every ticket is a row of one box for each of its words, that the bright box is the word that decides the label, that the boxes past the twelfth word are dark once the cut is shown and that the line stands between the twelfth box and the thirteenth, that a red outline marks exactly the five requests that are cut off, that the two labels beside each row are those of the trace in their colors, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
