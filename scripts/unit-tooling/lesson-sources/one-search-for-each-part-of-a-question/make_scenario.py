"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/one-search-for-each-part-of-a-question')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_question_in_two_parts_and_eight_chunks',
  'The input is one question in two parts, the chunk that answers each part, room for three, and eight chunks; the question is its two parts with and between them, and its first part has 9 words where its second has 4.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'lower, split, and strip with marks make words; & gives the words that two sets share; a key that is a pair sorts by its first place and equal ones by its second; a slice, a list of zeros, enumerate with start, and join do what the page says.'),
 ('match', 'correctness', L, 'test_words_and_match_agree_with_a_match_made_another_way',
  'words gives a set in lower case without marks; the match of the whole question with refunds-1 is 0.5189 and of its first part 0.6472; for every pair of the texts of the lesson the match equals one made from two lists of counts and is the same both ways around.'),
 ('search', 'correctness', L, 'test_search_gives_the_best_matches_first_and_leaves_out_a_chunk_without_a_word_in_common',
  'search gives the three lists of the page, the best first; equal matches come in the order of their names; only two chunks share a word with the second part; no room, no match, and no chunks give an empty list; no printed match sits on a rounding edge.'),
 ('shipped-longer-part', 'failure', L, 'test_as_shipped_the_longer_part_takes_the_room',
  'One search for the whole question takes refunds-1, refunds-2, and exceptions-2, so one part of two can be answered; the chunk that says who approves is fourth, at 0.356.'),
 ('take-turns', 'correctness', L, 'test_take_turns_gives_each_list_its_turn_and_passes_over_a_taken_name',
  'take_turns gives each list its turn, passes over a name that is taken, lets a list that is used up give its turns away, and stops when the room is full; no room, no lists, empty lists, and a name twice in one list give what is expected.'),
 ('take-turns-another-way', 'correctness', L, 'test_take_turns_agrees_with_turns_made_another_way',
  'For 400 seeded sets of lists and rooms, take_turns equals turns made another way with queues, never takes more than the room, and takes no name twice.'),
 ('by-parts', 'correctness', L, 'test_by_parts_finds_the_answer_of_both_parts',
  'by_parts takes refunds-1, exceptions-1, and refunds-2, so both parts can be answered; with room for 2 and for 1, with the parts the other way around, and with room for 5 it takes what the turns give.'),
 ('one-part', 'correctness', L, 'test_one_part_is_the_same_as_the_whole_question',
  'A question in one part is searched as what shipped searches it; no parts give nothing; and a part that matches nothing gives its turns away.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the chunks, the parts, and the lists as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped a chunk about exceptions goes to the model for a question about the office dog; its copies of the search and the turns agree with the worked example.'),
 ('starter-catches-strict', 'failure', L, 'test_starter_check_catches_a_version_that_drops_a_match_that_is_exactly_the_floor',
  'A version with a strict comparison is caught by the second check: a match that is exactly the floor is lost.'),
 ('starter-catches-break', 'failure', L, 'test_starter_check_catches_a_version_that_stops_at_the_first_weak_match',
  'A version that stops at the first weak match is caught by the third check, with a list that is not sorted.'),
 ('starter-catches-remove', 'failure', L, 'test_starter_check_catches_a_version_that_removes_from_the_list_it_was_given',
  'A version that removes from the list it was given is caught by the last check: the list of the caller has changed.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which copies the list and deletes by place in a while loop, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-above', 'correctness', L, 'test_answer_keeps_the_pairs_that_reach_the_floor_in_their_order',
  'The answer keeps the pairs whose match is at least the floor, in their order, in a new list, and leaves the list it was given alone; for 200 seeded lists it equals a filter; its copies of the search and the turns agree with the worked example.'),
 ('answer-floor', 'correctness', L, 'test_the_floor_keeps_a_part_without_an_answer_out_of_the_room',
  'With a floor of 0.35 the question about the office dog takes refunds-1 and refunds-2 only, where without a floor it takes a chunk about exceptions; the question of the worked example is answered as before.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the search and the turns of the worked example.'),
 ('question-fixture', 'correctness', L, 'test_question_fixture_is_the_lesson_input',
  'question.json, which the animation searches, holds exactly the question, its parts, the answers, the room, the chunks, and the question of the practice variation that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every chunk with its match for the whole question and for each part, what one search takes, the list of each part, the turns with the part that gave each chunk, the counts, and the practice variation.'),
 ('seeded-handbook', 'evaluation', M, 'test_the_handbook_is_170_seeded_chunks_and_1000_questions_in_two_parts',
  'The seeded handbook is 170 chunks about 40 topics, 3 to 6 for each, with 1,000 questions in two parts of 3 to 7 words; searched alone, the first part has its answer in first place for 920 questions and among four for all.'),
 ('seeded-whole', 'failure', M, 'test_one_search_for_the_whole_question_answers_both_parts_for_347_of_1000',
  'With room for 4, one search for the whole question has the answer of both parts for 347 of 1,000 questions; the answer of the second, shorter part is missing for 653.'),
 ('seeded-turns', 'evaluation', M, 'test_one_search_for_each_part_answers_both_parts_for_982',
  'One search for each part with turns answers both parts for 982 questions; the first part misses its answer for 5 and the second for 13.'),
 ('seeded-best-of-all', 'failure', M, 'test_the_best_matches_of_both_lists_together_answer_both_parts_for_512',
  'The 4 best matches of both lists together answer both parts for 512 questions, since a part with more words has the higher matches; one list after the other answers both for 1.'),
 ('seeded-three-parts', 'evaluation', M, 'test_three_parts_need_more_room',
  'Of 300 questions in three parts, turns answer every part for 208 with room for 4 and for 292 with room for 6; one search for 5 and 34.'),
 ('seeded-one-chunk', 'evaluation', M, 'test_with_one_chunk_for_a_topic_the_whole_question_is_enough',
  'With one chunk for each topic one search answers both parts for all of 500 questions; with one or two chunks for 491, and with two or three for 412.'),
 ('seeded-no-answer', 'failure', M, 'test_a_part_that_the_handbook_does_not_answer_fills_its_turns_with_other_topics',
  'For 300 questions whose second part is about a topic that is not in the handbook, 592 chunks of other topics go to the model without a floor, and none with a floor of 0.2; such a part matches at 0.154 at most.'),
 ('seeded-floor', 'failure', M, 'test_a_floor_that_is_too_high_loses_the_answers_of_short_parts',
  'On the questions that the handbook does answer, floors of 0.2 and 0.3 lose nothing and a floor of 0.4 loses the answers of 422 questions; on 150 seeded questions the turns and the match equal the ones made another way.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'one-search-for-each-part-of-a-question',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s handbook assistant finds the three chunks that match a question best and hands them to a model. A question with two parts was searched as one text: the part with more words drew all three chunks to itself, the chunk that answers the other part was fourth, and the model made up the answer to that part.',
  'request': 'A worked Python example of one action: by_parts(parts, chunks, k), which searches each part of a question alone and lets the results take turns until the room is full, passing over a chunk that is already taken; with take_turns, a small search by shared words, and as_shipped, one search for the whole question; the exact output for one question in two parts and eight chunks, and one practice variation with a floor under the matches.',
  'inputs': [
   'QUESTION, PARTS, ANSWERS, ROOM, and CHUNKS, written inline in solution.py: one question, its two parts, the name of the chunk that answers each part, room for three chunks, and eight chunks by name',
   'The parts are given; cutting a question into parts is not part of the lesson. The practice variation has a question whose second part the handbook does not answer',
  ],
  'outputs': [
   'words returns a set; match returns a number from 0 to 1; search returns (name, match) pairs, the best first; take_turns and by_parts return a list of names; answered returns a count',
   'python solution.py prints what one search takes with its matches, the list of each part, the chunks taken in turns, how many parts can be answered each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the lists above the floor, the chunks taken in turns, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the search is a count of shared words and calls no model',
   'No chunk is taken twice and no more chunks are taken than there is room for; equal matches come in the order of their names, so that the same question gives the same chunks every run',
   'What shipped is kept in the file, so that both results can be made from the same chunks',
   'Ordinary Python only: a set of words made with lower, split, and strip, the words that two sets share, math.sqrt behind a guard, sort with a key function that returns a pair, a slice, a list of places, a while loop inside a for loop inside a while loop, a flag that ends a loop, enumerate with start and join, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: what one search takes, the lists of the parts, the turns, both counts, and OK',
   'The match equals one made from two lists of counts, and the turns equal turns made another way on 400 seeded sets of lists; no name is taken twice and the room is never exceeded',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded handbook that is really searched, one search for the whole question answers both parts for 347 of 1,000 questions and one search for each part for 982; the limits are measured too: three parts need more room, and a part without an answer fills its turns with other topics',
  ],
 },
 'python': {'package': 'question_parts', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/question.json', 'description': 'The question, its parts, the answers, the room, the chunks, and the question of the practice variation exactly as the files define them; the animation searches this copy and a Python test pins it to the files.', 'sha256': sha('question.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every chunk with its match for the whole question and for each part, what one search takes, the list of each part, the turns with the part that gave each chunk, the counts, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/QuestionPartsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The eight chunks appear in rows, with a dot before the two that answer a part. A first column of bars grows: how well each chunk matches the whole question. The three best turn red, each with its place, and a red box marks the chunk that says who approves, in fourth place and left out. Then two more columns grow: how well each chunk matches each part alone. The turns are taken one by one and turn green, each with its number: the best of part 1, the best of part 2, and the next of part 1. Lines at the bottom give both results and the result of the practice variation, with an amber line in the column of each part for the floor, drawn in pieces between the rows. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/questionPartsModel.js, a JavaScript port of words, match, search, take_turns, and by_parts, and of the above of the practice answer, that really searches python/fixtures/question.json. tests/one-search-for-each-part-of-a-question-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts that the match equals one made from two lists of counts for every pair of the texts, and that the turns equal turns made another way for 400 seeded sets of lists; three other questions, on which the words fall another way, are traced and captioned, and one of them is drawn. The test also asserts that every bar is as long as its match, that the red bars are the three chunks that one search takes in their order, that the box stands on the answer that is left out with its place, that the green bars are the chunks taken in turns in the column of the part that gave each, with the number of the turn, that the pieces of the floor run through no row, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
