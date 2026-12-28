"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-the-end-marker-when-a-target-is-cut')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_replies_and_room_for_twelve_tokens',
  'The input is eight replies of 5, 8, 11, 14, 23, 8, 19, and 9 words, a room of 12 tokens, and the end marker; three replies have more words than a target has room for, and none holds the marker.'),
 ('python-constructs', 'correctness', L, 'test_a_slice_never_fails_and_a_slice_to_minus_one_drops_the_last_item',
  'A slice gives what is there and never fails, and a slice to minus one is everything but the last item; append adds to the list itself; an index of minus one is the last item; and stops early for an empty list; enumerate can count from one; split drops the spaces; and raise carries a message.'),
 ('shipped-loses-the-marker', 'failure', L, 'test_what_shipped_cuts_the_marker_off_a_reply_that_is_too_long',
  'As shipped the targets have 6, 9, 12, 12, 12, 9, 12, and 10 tokens, and those of the three long replies end with the words nine, problem, and then: 5 of 8 end with the marker.'),
 ('target', 'correctness', L, 'test_target_cuts_first_and_ends_afterwards',
  'target gives eight targets that end with the marker, and for eleven replies and limits of 1 to 30 it equals the target made another way, token by token, is never longer than the limit, holds the first words of the reply, and holds one marker.'),
 ('two-ways-compared', 'correctness', L, 'test_the_two_ways_differ_only_for_a_reply_that_is_too_long',
  'For a reply that fits, the two ways give the same target; for a reply that is too long they share the first eleven tokens, and the marker stands where the twelfth word stood.'),
 ('limit-below-one', 'failure', L, 'test_a_limit_below_one_is_refused',
  'A limit of 0, -1, or -12 raises a ValueError that names the limit, and with room for one token the marker is the target.'),
 ('ends-and-is-cut', 'correctness', L, 'test_ends_and_is_cut_ask_about_the_marker_and_the_room',
  'ends is true only when the last token is the marker, and false for an empty target; is_cut says that eleven words fit beside the marker in twelve places, and twelve do not.'),
 ('told', 'correctness', L, 'test_told_puts_a_target_into_words',
  'told gives the number of tokens of a target and its last token, for the table.'),
 ('limits', 'failure', L, 'test_the_cut_has_its_limits',
  'A long reply is cut in the middle of a sentence; a reply that holds the marker as a word gets a target with two markers; an empty reply gives the marker alone; and a token is a word here.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the replies, and every call builds a new list.'),
 ('lesson-counts', 'correctness', L, 'test_as_shipped_five_of_eight_targets_end_with_the_marker_and_by_the_rule_all_eight',
  'For the eight replies, 5 targets end with the marker as shipped and 8 by the rule, and 3 replies are cut.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the target it made, and writes nothing to stderr; as shipped its target is the plain cut of the worked example.'),
 ('starter-catches-first-sentence', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_at_the_first_end_of_a_sentence',
  'A version that walks forward cuts at the first end of a sentence and throws away a second sentence that fits, and the second check catches it.'),
 ('starter-catches-nothing-kept', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_nothing_when_no_sentence_ends_in_the_room',
  'A version without a way back to the plain cut leaves a target that is the marker alone when no sentence ends in the room, and the third check catches it.'),
 ('starter-catches-cut-of-fitting', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_a_reply_that_fits',
  'A version that walks back in a reply that fits cuts off its last words, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which collects whole sentences, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-sentence-cut', 'correctness', L, 'test_answer_cuts_a_long_reply_at_the_end_of_the_last_sentence_that_fits',
  'The answer gives targets of 6, 9, 12, 5, 5, 9, 9, and 10 tokens that end after today., again., link., fixed., report., menu., May., and plan.; for fifteen replies and limits of 1 to 30 it equals the target made sentence by sentence; a question mark and an exclamation mark end a sentence; and a limit of 0 is refused.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the replies of the worked example and its target under the name plain_cut, and the starter hands back the plain cut.'),
 ('replies-fixture', 'correctness', L, 'test_replies_fixture_is_the_lesson_input',
  'replies.json, which the animation runs on, holds exactly the replies, the limit, and the end marker that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each reply its words, its target as shipped, its target by the rule, whether it is cut, and its target in the practice variation, with the counts 5, 8, 3, 5, 8, 74, and 57.'),
 ('simulated-replies', 'evaluation', M, 'test_the_replies_are_5000_and_1648_are_longer_than_the_room',
  'The measurement is 5,000 seeded replies of 18.9 words on average and a room of 24 tokens: 1,648 replies are longer than the room.'),
 ('simulated-oracle', 'correctness', M, 'test_every_target_is_the_one_made_token_by_token',
  'For all 5,000 replies the target of the rule and the target of the practice answer equal the ones made another way, and for 300 of them at five other limits as well.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_1648_targets_lose_their_marker',
  'As shipped 3,352 of 5,000 targets end with the marker: every reply that is too long loses it, and no other.'),
 ('simulated-rule', 'evaluation', M, 'test_by_the_rule_every_target_has_its_marker_and_1497_end_in_the_middle_of_a_sentence',
  'By the rule all 5,000 targets end with the marker and none is longer than 24 tokens; 3,503 end a sentence, so 1,497 stop in the middle of one; 82,572 words of the teacher are kept.'),
 ('simulated-sentence-cut', 'evaluation', M, 'test_cut_at_the_end_of_a_sentence_every_target_ends_one_and_fewer_words_are_kept',
  'Cut at the end of a sentence, all 5,000 targets end one and 75,293 words are kept; only the 1,497 targets that were cut in the middle of a sentence change.'),
 ('simulated-student-shipped', 'evaluation', M, 'test_a_student_of_what_shipped_hits_the_cap_in_157_of_2000_replies',
  'A small student of the targets as shipped, which only counts which token follows which, reaches the marker in 1,843 of 2,000 replies and is still writing at 60 tokens in 157; its replies are 23.8 tokens long on average.'),
 ('simulated-student-rule', 'evaluation', M, 'test_a_student_of_the_plain_cut_stops_in_the_middle_of_a_sentence_in_581_replies',
  'A student of the targets of the rule reaches the marker in 1,943 of 2,000 replies and hits the cap in 57, with a mean of 17.3 tokens, and only 1,362 of its replies stop at the end of a sentence.'),
 ('simulated-student-sentence', 'evaluation', M, 'test_a_student_of_the_sentence_cut_stops_at_the_end_of_a_sentence_every_time',
  'A student of the targets of the practice variation reaches the marker in 1,978 of 2,000 replies, always at the end of a sentence, and hits the cap in 22.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-the-end-marker-when-a-target-is-cut',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a large model into a small one that writes short replies to tickets. The replies of the teacher are the training targets, and a target has room for 12 tokens. The script that made the targets added the end marker to each reply and then cut the target to 12 tokens, so every reply of more than 11 words lost its marker, and the student learned that a long reply never ends.',
  'request': 'A worked Python example of one action: target(reply, limit), which keeps at most limit - 1 words of a reply and puts the end marker after them, and refuses a limit that has no room for the marker; with ends, which says whether a target ends with the marker, and is_cut; beside target_shipped, which adds the marker and then cuts; with the exact output for eight replies and one practice variation, which cuts at the end of a sentence.',
  'inputs': [
   'REPLIES, written inline in solution.py: eight replies of the teacher as text; END, the end marker; and LIMIT, 12 tokens, the marker included. A token is a word',
   'The practice variation uses the same replies',
  ],
  'outputs': [
   'target_shipped and target return a list of tokens; ends and is_cut return True or False; told returns a line for the table',
   'python solution.py prints a row for each reply with its number of words and the length and the last token of its target each way, how many targets end with the marker each way, how many are cut in the middle of a sentence, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the length and the last word of each target by the plain cut and by the cut at the end of a sentence, the targets that end a sentence and the words kept each way, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is trained: a reply is a text and a token is a word',
   'The marker is appended after the cut; the limit counts the marker; a limit below 1 raises an error; the functions never modify the replies',
   'What shipped is kept in the file, so that the two ways can be compared on the same replies',
   'Ordinary Python only: split, a slice for the first few, append and the order of two lines, one place less for the marker, why a slice to minus one is not empty, raise ValueError, the last item with a negative index, and that stops early, enumerate from one, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each reply, the two counts, and OK',
   'Every target equals the one made another way, token by token, for limits of 1 to 30, and every target of the practice answer the one made sentence by sentence, for the lesson and for 5,000 seeded replies',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded replies: 1,648 of 5,000 targets lose their marker, and a small student of them is still writing at a cap of 60 tokens in 157 of 2,000 replies, against 57 for the rule and 22 for the practice variation',
  ],
 },
 'python': {'package': 'end_marker', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/replies.json', 'description': 'The eight replies, the limit, and the end marker exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('replies.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each reply its words, its target as shipped, its target by the rule, whether it is cut, and its target in the practice variation, with the counts, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/EndMarkerViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each reply is a row of boxes, one for each token, and a word that ends a sentence has a white edge. First every reply stands whole with its end marker, the green box after its last word. Then the cut as shipped comes: a line after the twelfth token, and every box past it fades into an outline; for the three long replies the marker is one of those, drawn in red, and the row is marked no marker; the count is 5 of 8. The lower chart is the rule: the words are cut to eleven first and the green box follows them, so every row has its marker at or before the line, with the words that were cut away as outlines past it; the count is 8 of 8, with 3 cut in a sentence. Lines at the bottom give the counts each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/endMarkerModel.js, a JavaScript port of target_shipped, target, and ends, and of the target of the practice answer, that runs on python/fixtures/replies.json. tests/keep-the-end-marker-when-a-target-is-cut-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for thirteen replies and limits of 1 to 30 every target equals one made another way, token by token or sentence by sentence. The test also asserts that as shipped every token of a reply is a box in its place, a filled one up to the limit and an outline past it, with a red outline for a marker that was cut away and a note on exactly those rows, that by the rule the marker follows at most eleven words and no filled box stands past the line, that a white edge stands on exactly the kept words that end a sentence, that before the cut every reply is whole, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
