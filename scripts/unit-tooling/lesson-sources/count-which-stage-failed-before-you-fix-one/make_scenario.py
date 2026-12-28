"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/count-which-stage-failed-before-you-fix-one')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_log_of_twelve_questions',
  'The input is a log of twelve questions, each with the chunk that holds its answer, three different retrieved chunks, and a grade; seven answers are right, the passage was retrieved for seven questions, q7 is right without its passage, and q4 is wrong with it.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'in and not in ask whether a chunk is in a list; a pair of two truth values is a key like any other; a line of four names takes a record apart; None or an empty text gives the empty text; a percent in a format rounds to a whole percent.'),
 ('as-shipped', 'correctness', L, 'test_as_shipped_one_number_for_the_whole_pipeline',
  'as_shipped returns the right answers and the number of questions: 7 and 12 for the log of the lesson, and 0 and 0 for an empty log.'),
 ('stage', 'correctness', L, 'test_stage_names_the_stage_that_failed',
  'stage names the retriever when the passage is not among the chunks and the answer is wrong, the generator when it is there, wherever it stands, and no stage for a right answer, with the passage or without it; c1 is not found in c11.'),
 ('by-the-rule', 'correctness', L, 'test_by_the_rule_counts_the_wrong_answers_by_stage',
  'by_the_rule gives 4 wrong answers to the retriever and 1 to the generator for the log of the lesson, and keeps a stage with no failure in the result with a zero.'),
 ('table', 'correctness', L, 'test_table_counts_every_question_under_two_answers',
  'table counts 6, 1, 1, and 4 questions under the four pairs of answers, in a fixed order of keys, and every question is in exactly one count.'),
 ('ceilings', 'correctness', L, 'test_ceilings_say_what_a_perfect_stage_could_reach',
  'ceilings gives 0.857143 for a perfect retriever and 0.666667 for a perfect generator on the log of the lesson, 1 and 1 when nothing is wrong, and no estimate for the retriever when nothing was retrieved.'),
 ('shipped-says-too-little', 'failure', L, 'test_as_shipped_two_logs_with_the_same_number_need_different_work',
  'Two logs both have 7 of 12 right as shipped; with the rule one has 4 of its 5 wrong answers on the retriever and the other all 5 on the generator.'),
 ('rule-names-the-stage', 'evaluation', L, 'test_with_the_rule_the_retriever_has_more_to_gain',
  'With the rule every wrong answer has a stage, 4 of 5 had no passage, a perfect retriever could gain about 27.4 points, and a perfect generator at most 8.3.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the log as it is.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; the practice file has the log of the worked example with the six candidates of every question, and the three kept chunks are among them.'),
 ('starter-catches-names-changed-over', 'failure', L, 'test_starter_check_catches_the_two_names_changed_over',
  'A version that calls the cut the candidates and the candidates the cut is caught by the first check.'),
 ('starter-catches-always-cut', 'failure', L, 'test_starter_check_catches_a_version_that_blames_the_cut_for_every_miss',
  'A version that blames the cut for every miss is caught by the second check: a passage that was never a candidate.'),
 ('starter-catches-no-generator', 'failure', L, 'test_starter_check_catches_a_version_that_never_names_the_generator',
  'A version that never names the generator is caught by the third check: a passage that was kept and a wrong answer.'),
 ('starter-catches-step-for-right-answer', 'failure', L, 'test_starter_check_catches_a_step_named_for_a_right_answer',
  'A version that names a step for a right answer is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which begins with the generator and changes its answer step by step, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-names-the-step', 'evaluation', L, 'test_answer_names_the_step_that_lost_the_passage',
  'Of the 4 failures that the worked example gives to the retriever, the answer names the cut for q2, q9, and q11 and the candidates for q5; every other question is named as before.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and as shipped the practice file names the retriever for every miss.'),
 ('log-fixture', 'correctness', L, 'test_log_fixture_is_the_lesson_input',
  'log.json, which the animation counts, holds exactly the log of the practice file: the log of the worked example with the six candidates of every question.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every question the chunk with its answer, the retrieved chunks, the grade, whether the passage was retrieved, and the stage that failed; the number as shipped; the wrong answers by stage; the four counts; the two ceilings; and the steps of the practice variation.'),
 ('seeded-log', 'evaluation', M, 'test_the_log_is_2000_seeded_questions_and_the_passage_is_retrieved_for_1173',
  'The seeded log has 2,000 questions and is the same for the same seed; the passage is among the three chunks for 1,173.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_938_wrong_answers_and_no_word_on_where',
  'As shipped the seeded log says 1,062 right and 938 wrong; with the rule 754 of the 938 had no passage and 184 had it.'),
 ('seeded-counts', 'evaluation', M, 'test_the_four_counts_and_what_each_stage_could_reach',
  'The four counts are 989, 184, 73, and 754; the split says a perfect retriever could reach about 84.31 percent and a perfect generator at most 62.3 percent.'),
 ('seeded-estimate', 'failure', M, 'test_the_estimate_for_a_perfect_retriever_is_three_points_too_high',
  'With every question given its passage 1,628 answers are right, 81.4 percent, where the split said 84.31: the questions the retriever misses are harder, and with the passage they are right for 639 of 827.'),
 ('seeded-generator-ceiling', 'evaluation', M, 'test_the_ceiling_of_the_generator_is_exact',
  'A generator that is right whenever it has the passage gives 1,246 right answers, which is what the split said.'),
 ('seeded-fixes', 'evaluation', M, 'test_a_better_retriever_gains_three_times_what_a_better_generator_gains',
  'A retriever that finds the passage 20 points more often gains 282 right answers; a generator that is 10 points better with the passage gains 88, and one that is 20 points better gains 148.'),
 ('seeded-shared-difficulty', 'evaluation', M, 'test_the_estimate_is_off_by_as_much_as_difficulty_is_shared',
  'When a hard question is no harder to retrieve for, the estimate for a perfect retriever is 0.08 points too high; when difficulty counts for more, it is 5.14 points too high.'),
 ('seeded-other-logs', 'evaluation', M, 'test_other_seeds_give_the_same_picture_and_a_small_log_a_rough_one',
  'Two other seeded logs give 753 and 728 failures of the retriever against 249 and 214 of the generator; in 40 logs of 25 questions the retriever has the most wrong answers in 39, and the estimate for a perfect retriever runs from 60 to 100 percent.'),
 ('seeded-practice', 'evaluation', M, 'test_of_754_failures_of_the_retriever_559_were_lost_at_the_cut',
  'On the seeded log the practice answer names the cut for 559 of the 754 failures of the retriever and the candidates for 195.'),
 ('seeded-stage', 'correctness', M, 'test_the_stage_is_the_one_looked_up_in_a_table_of_the_four_cases',
  'For every question of two seeded logs the stage is the one looked up in a table of the four cases.'),
 ('seeded-table', 'correctness', M, 'test_the_table_and_the_ceilings_are_those_made_another_way',
  'On 60 seeded logs of 1, 7, and 60 questions the table and both ceilings are those made another way, and every wrong answer has exactly one stage.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'count-which-stage-failed-before-you-fix-one',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant answers a question in two stages: a retriever picks three chunks, and a generator writes the answer from them. The evaluation reported one number, 7 of 12 questions right, and the team spent two weeks on the prompt of the generator. The log of the evaluation already said where the wrong answers came from: for 4 of the 5, the chunk that holds the answer had not been retrieved, so the generator had nothing to answer from.',
  'request': 'A worked Python example of one action: by_the_rule, which asks of every wrong answer whether the passage was among the retrieved chunks and counts the wrong answers by the stage that failed; with as_shipped, stage, table, and ceilings, which works out what a perfect version of each stage could reach, the exact output for a log of twelve questions, and one practice variation that names the step of the retriever that lost the passage.',
  'inputs': [
   'LOG, written inline in solution.py: twelve questions, each with a name, the chunk that holds its answer, the three chunks that were retrieved, and whether the answer was graded right',
   'No model and no network: the log is the whole input. The practice variation has the same log with the six candidates of every question before the cut to three',
  ],
  'outputs': [
   'as_shipped returns the right answers and the number of questions; stage returns the stage that failed for one question, or None; by_the_rule returns the wrong answers by stage; table returns four counts under pairs of truth values; ceilings returns two shares',
   'python solution.py prints for each question what was retrieved, the grade, and the stage that failed, then the one number as shipped, the wrong answers by stage, the four counts, what each perfect stage could reach, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the wrong answers by the step that failed, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The stages are asked in the order of the pipeline, and a right answer has no failed stage even when its passage was not retrieved',
   'What shipped is in the file as as_shipped; the ceiling of the retriever is an estimate and is called one in the code and in the output, and there is none when no passage was retrieved',
   'Ordinary Python only: a record taken apart in the for line, in and not in on a list, a function with three answers, None as a no, a pair of truth values as a key, a dictionary that starts with its zeros, a guard before a division, two results from one function, a percent in a format, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the twelve questions, the number as shipped, the wrong answers by stage, the counts, the two ceilings, and OK',
   'Every wrong answer has exactly one stage and every question is in exactly one of the four counts; the functions give what versions made another way give, on seeded logs',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded log of 2,000 questions 754 of 938 wrong answers had no passage; a better retriever gains three times what a better generator gains; the limits are measured too: the estimate for a perfect retriever is 2.91 points too high, and a log of 25 questions gives rough numbers',
  ],
 },
 'python': {'package': 'stage_split', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/log.json', 'description': 'The log of twelve questions exactly as the practice file defines it, with the six candidates of every question; the animation counts this copy and a Python test pins it to the files.', 'sha256': sha('log.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every question the chunk with its answer, the retrieved chunks, the grade, whether the passage was retrieved, and the stage that failed; the number as shipped, the wrong answers by stage, the four counts, the two ceilings, and the steps of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StageSplitViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Twelve rows appear, a question in each with its grade. The report that shipped had one number, and the five wrong answers turn red. Then the log is read row by row: the chunk that holds each answer and the three chunks that were retrieved, as boxes, with a frame around the passage in the seven rows where it is among them. Each wrong answer then gets the stage that failed: the retriever in the four rows without a frame, and the generator in the one row with a frame. On the right come the counts, 6 of 7 right with the passage and 1 of 5 without, and three bars: the score of today, 58 percent, and what a perfect generator and a perfect retriever could reach, 67 and about 86 percent, with the gain of each in green. Last, a column names the step of the practice variation for the four failures of the retriever. Lines at the bottom give both results and the practice variation.',
  'correctness': 'The animation is driven by visuals/stageSplitModel.js, a JavaScript port of as_shipped, stage, by_the_rule, table, and ceilings, and of the stage of the practice answer, that really counts python/fixtures/log.json. tests/count-which-stage-failed-before-you-fix-one-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the real functions, checks the port on seeded logs, runs it on four other logs, and checks the rows, the boxes and frames, the stages, the counts, the bars, the order of the steps, and the final frame.',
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
