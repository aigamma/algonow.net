import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/relevance-floor-for-retrieved-chunks')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_questions_with_six_scored_chunks_each',
  'The input is four questions with the similarity of the same six chunks each, in two decimals between 0 and 1, a k of 3, and a floor of 0.35; two, none, two, and four chunks reach the floor.'),
 ('ranking', 'correctness', L, 'test_ranked_puts_the_highest_score_first_and_equal_scores_in_the_order_of_their_names',
  'ranked returns pairs with the highest score first and equal scores in the order of their names, as two stable sorts written another way do, for six sets of scores.'),
 ('shipped-always-k', 'failure', L, 'test_what_shipped_returns_k_chunks_however_low_they_score',
  'top_k_shipped returns three chunks for every question, also for the question that no chunk is about, whose best chunk scores 0.31, and even chunks that score 0.'),
 ('floor-and-k', 'correctness', L, 'test_with_a_floor_a_question_gets_the_chunks_that_reach_it_and_at_most_k',
  'top_k returns two chunks, none, two, and three for the four questions, and for six values of k and six floors it equals a selection written another way, which filters first and sorts afterwards.'),
 ('edge-of-the-floor', 'correctness', L, 'test_a_chunk_at_the_floor_is_kept_and_one_just_below_it_is_not',
  'A chunk that scores exactly the floor is kept and one just below it is not: with a floor of 0.36 the refund question keeps one chunk, and with 0.33 three.'),
 ('start-of-shipped', 'correctness', L, 'test_the_result_is_the_start_of_what_shipped_and_a_floor_of_zero_changes_nothing',
  'The result with a floor is the start of the shipped result, everything it cuts is below the floor, and a floor of 0 changes nothing.'),
 ('none-and-many', 'correctness', L, 'test_no_chunks_no_k_and_a_k_larger_than_the_index',
  'No chunks give an empty result; a k of 0 or below returns no chunk; a k larger than the index returns every chunk that reaches the floor; a floor above every score returns none.'),
 ('empty-is-false', 'failure', L, 'test_an_empty_result_is_false_and_any_other_is_true',
  'The result for the question that nothing is about is an empty list, which is false in an if, and not None; a list with one chunk is true whatever the chunk scores.'),
 ('twelve-and-seven', 'correctness', L, 'test_the_four_questions_hand_over_twelve_chunks_as_shipped_and_seven_with_the_floor',
  'The four questions hand twelve chunks to the model as shipped, five of them below the floor, and seven with the floor, and one question gets none.'),
 ('shown', 'correctness', L, 'test_shown_writes_chunks_with_two_decimals_and_nothing_for_no_chunks',
  'shown writes chunks and scores with two decimals and two spaces between, and nothing for no chunks.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the questions or the order of their scores, and every call returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says q1 keeps c1 alone and shows c1 and c2, and writes nothing to stderr.'),
 ('starter-catches-second-floor', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_ratio_for_a_second_floor',
  'A version that takes the ratio for a second floor keeps nothing for q4, and is caught by the second check.'),
 ('starter-catches-chunk-before', 'failure', L, 'test_starter_check_catches_a_version_that_measures_against_the_chunk_before',
  'A version that measures every chunk against the one before it keeps all three of the scores 1.0, 0.85, and 0.72, and is caught by the third check.'),
 ('starter-catches-no-floor', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_the_floor',
  'A version that forgets the floor gives q2 its best chunk, and is caught by the fourth check.'),
 ('starter-catches-fixed-ratio', 'failure', L, 'test_starter_check_catches_a_version_with_the_ratio_written_into_it',
  'A version with the ratio 0.8 written into it still cuts with a ratio of 0, and is caught by the fourth check.'),
 ('starter-catches-best-only', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_only_the_best_chunk',
  'A version that keeps only the best chunk gives q4 one chunk, and is caught by the second check.'),
 ('raised-floor-version-reaches-output', 'correctness', L, 'test_a_version_that_raises_the_floor_and_calls_top_k_also_prints_the_expected_output',
  'A version written another way, which finds the best score in a loop and calls top_k with the higher of the two bars, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-close-to-best', 'correctness', L, 'test_answer_also_cuts_the_chunks_far_below_the_best_one',
  'With a ratio of 0.8 the answer keeps c1, nothing, c3, and c5 with c6; it measures against the best chunk and not the one before; for six sets of scores, four values of k, three floors, and four ratios it equals the selection with both bars written another way; and the practice file ranks and selects as the worked example does.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s questions, ranked, top_k, and shown unchanged.'),
 ('questions-fixture', 'correctness', L, 'test_questions_fixture_is_the_lesson_input',
  'questions.json, which the animation runs on, holds exactly the questions and scores that solution.py defines, in their order, with k, the floor, and the ratio of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every question its chunks in ranked order with their scores, the chunks that shipped, the chunks that reach the floor, and the chunks of the practice variation, then the chunks handed over, those below the floor, and the questions that go to a person.'),
 ('random-ranking', 'correctness', M, 'test_random_scores_are_ranked_highest_first_with_ties_in_the_order_of_names',
  'For two thousand seeded random sets of scores, 1,258 of them with ties, the ranking has the highest score first and equal scores in the order of their names.'),
 ('random-selection', 'correctness', M, 'test_random_selections_equal_the_one_that_filters_first_and_sorts_afterwards',
  'For three thousand seeded random sets of scores, values of k, and floors, top_k equals the selection that filters first and sorts afterwards, never returns more than k chunks or one below the floor, is the start of what shipped, and returns fewer than k only when no more chunks reach the floor.'),
 ('random-shipped', 'failure', M, 'test_random_selections_as_shipped_are_the_first_k_of_the_ranking',
  'For two thousand seeded random sets what shipped is the first k of the ranking, k chunks whenever there are that many, 1,080 of them below the floor.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_equals_the_selection_with_both_bars',
  'For three thousand seeded random sets of scores, floors, and ratios the practice answer equals the selection with both bars written another way, and is the start of the selection with the floor alone.'),
 ('simulated-index', 'evaluation', M, 'test_the_simulated_index_has_200_chunks_and_5000_questions_of_which_1505_are_not_covered',
  'The simulated index has 200 chunks and 5,000 questions, of which 3,495 are covered by one to three chunks each, 7,021 in all, and 1,505 are not covered.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_every_question_that_is_not_covered_gets_three_chunks_of_noise',
  'As shipped every one of the 1,505 questions that are not covered gets context, no question goes to a person, and 8,146 chunks of noise are handed over, 1.63 for a question.'),
 ('simulated-floor', 'evaluation', M, 'test_a_floor_of_045_stops_all_but_13_and_sends_104_covered_questions_to_a_person',
  'With a floor of 0.45 only 13 of the 1,505 uncovered questions still get context, 0.9%, and 104 of the 3,495 covered questions go to a person, 3.0%.'),
 ('simulated-small-floor', 'evaluation', M, 'test_the_floor_that_suits_six_chunks_stops_one_question_in_five_among_200',
  'The floor of 0.35 stops 20.5% of the uncovered questions in the index of 200 chunks, because the best of its chunks of noise averages 0.37 and reaches 0.35 for 79.3% of the questions.'),
 ('simulated-sweep', 'evaluation', M, 'test_every_floor_trades_questions_answered_from_noise_against_questions_sent_away',
  'For floors from 0.30 to 0.55 the uncovered questions that still get context fall from 1,505 to 0 while the covered questions sent to a person rise from 0 to 455.'),
 ('simulated-ratio-only', 'evaluation', M, 'test_a_cut_relative_to_the_best_chunk_alone_cannot_say_no',
  'A cut relative to the best chunk alone still gives context to all 1,505 uncovered questions, since the best chunk always passes; with the floor as well it is the floor that says no.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_four_questions_of_the_lesson_in_numbers',
  'For the four questions of the lesson twelve chunks ship, seven reach the floor, five that shipped are below it, and one question gets no chunk.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'relevance-floor-for-retrieved-chunks',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help assistant looks up the three chunks of the help center that are most similar to a question and hands them to the model. For a question that the help center does not cover, three chunks are returned all the same, and the model writes an answer from them: a customer who asked whether Orbit takes bitcoin was told how to update a card.',
  'request': 'A worked Python example of one action: top_k(scores, k, floor), which ranks the chunks by similarity, walks down from the best one, stops at the first chunk below the floor or when it has k, and returns an empty list when no chunk reaches the floor; beside top_k_shipped, what shipped; with the exact output for four questions and one practice variation, top_k_close.',
  'inputs': [
   'QUESTIONS, written inline in solution.py: four questions, each with the similarity of the same six chunks as a retriever returned them',
   'K, 3: at most this many chunks go to the model; FLOOR, 0.35: a chunk has to be at least this similar to be context',
   'The practice variation adds a ratio: a chunk also has to reach that share of the best chunk\'s score',
  ],
  'outputs': [
   'top_k returns a new list of pairs of a chunk and its score, the most similar first, at most k of them and none below the floor; an empty list when no chunk reaches the floor',
   'python solution.py prints for each question the chunks as shipped and the chunks with a floor, with their scores, and for the question about bitcoin that there is no chunk and the question goes to a person, then that 12 chunks are handed to the model as shipped and 7 with a floor, that 5 of the 12 are below the floor, that 1 question goes to a person, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each question the chunks with the floor and the chunks that are also close to the best one, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the scores are given, and nothing is embedded or retrieved',
   'A chunk at the floor is kept and one below it is not; the result is the start of the ranking; equal scores are ranked in the order of their names; a k of 0 or below returns no chunk; no chunk is an empty list and never an error; the functions return new lists and never modify their input',
   'What shipped is kept in the file, so that the two selections can be compared on the same questions',
   'Ordinary Python only: dict.items, sorted with a lambda that returns a tuple, a slice, a loop with break, or between two conditions, a tuple appended to a list, the truth of an empty list, several names assigned in one line, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both selections for the four questions, the three closing lines, and OK',
   'For three thousand seeded random sets of scores top_k equals a selection written another way, which filters first and sorts afterwards, and is the start of what shipped',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version that raises the floor and calls top_k prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a simulated index of 200 chunks and 5,000 questions: each of the 1,505 questions that are not covered gets three chunks of noise as shipped; a floor of 0.45 stops all but 13 of them and sends 104 of the 3,495 covered questions to a person; the floor of 0.35 stops only one in five',
  ],
 },
 'python': {'package': 'relevance_floor', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/questions.json', 'description': 'The four questions and their scores exactly as solution.py defines them, in their order, with k, the floor, and the ratio of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('questions.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every question its chunks in ranked order with their scores, the chunks that shipped, the chunks that reach the floor, and the chunks of the practice variation, then the counts over the four questions, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RelevanceFloorViz.jsx',
  'description': 'A short animation of the worked example, about thirty-four seconds in all. Each of the four questions has a panel with its six chunks as horizontal bars, the most similar first, each bar as long as its score and labeled with the chunk and the score. First the bars appear. Then an amber outline marks the three most similar chunks of every question, which is what shipped. Then the question about bitcoin is singled out: its three outlined bars, scoring 0.31, 0.24, and 0.19, turn red one by one. Then the floor of 0.35 is drawn as a dotted line through every panel, and in the other panels the outlined bars that end before the line turn red as well: five chunks in all. Then the chunks that reach the floor turn green, question by question: two for the password question, two for the refund question, one of which ends exactly on the line, and three for the plan question. The bitcoin question gets no green bar, and the line under its panel says that it goes to a person. Under every panel the two results are written out, and lines at the bottom give the totals: 5 of the 12 chunks that shipped are below the floor, and 7 chunks go to the model with the floor. The last step marks, with a small pink bar, the three chunks that the practice variation cuts for being far behind the best one. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/relevanceFloorModel.js, a JavaScript port of ranked, top_k_shipped, top_k, and the practice answer\'s top_k_close that runs on python/fixtures/questions.json. tests/relevance-floor-for-retrieved-chunks-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port equals a selection written another way for seven sets of scores, four values of k, five floors, and four ratios, that the chunks are judged in the order of the steps, with the uncovered question in a step of its own before the floor is drawn, that the bars are as long as the scores and that the red, green, amber, and pink marks are exactly the results of the functions, 5, 7, 12, and 3 of them, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
