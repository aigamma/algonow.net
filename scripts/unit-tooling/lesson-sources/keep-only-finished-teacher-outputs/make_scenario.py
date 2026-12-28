import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-only-finished-teacher-outputs')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_seven_outputs_of_a_teacher_with_a_limit_of_32_tokens',
  'The input is seven outputs with an id, a reason for ending, tokens, the words of the ticket, and a text; an output has 32 tokens exactly when its reason is length, and every text has about four characters to a token.'),
 ('seven-verdicts', 'correctness', L, 'test_the_verdict_for_each_of_the_seven_outputs',
  'problem gives None for t1, t3, and t4, length for t2 and t5, broken for t6, and filtered for t7, and is None exactly when the reason is stop and a scan of brackets and quotes finds the object closed.'),
 ('unfinished-dropped', 'correctness', L, 'test_an_output_the_teacher_did_not_finish_is_dropped_whatever_its_text',
  'An output whose reason is not stop is dropped with that reason even when its text is a complete object; a reason the lesson has not heard of is returned as it is, and an empty reason is neither stop nor None.'),
 ('complete-object-needed', 'failure', L, 'test_the_text_has_to_be_a_complete_json_object_also_when_the_teacher_said_stop',
  'With the reason stop, six complete objects are kept; an empty text, a text that breaks off, prose around the JSON, single quotes, and a trailing comma are broken; and a list, a number, a string, null, and true are broken as well.'),
 ('every-cut-caught', 'correctness', L, 'test_every_way_of_cutting_a_finished_answer_short_is_caught',
  'Each of the three finished answers, cut at every one of its 276 positions, is refused as broken, and the scan agrees.'),
 ('split-three-and-four', 'correctness', L, 'test_split_keeps_three_outputs_and_says_what_is_wrong_with_the_other_four',
  'split keeps t1, t3, and t4 as the same dictionaries, and returns t2 and t5 with length, t6 with broken, and t7 with filtered, in the order of the outputs.'),
 ('shipped-all-targets', 'failure', L, 'test_as_shipped_four_of_the_seven_training_targets_are_not_finished_answers',
  'As shipped all seven texts are training targets, and four of them are not closed objects: two end in the middle of a sentence at the limit, one breaks off, and one is empty.'),
 ('counts-by-reason', 'correctness', L, 'test_the_dropped_outputs_counted_by_reason',
  'by_reason counts 2 for length, 1 for broken, and 1 for filtered, in the order in which the reasons came up, and the counts add up to the dropped outputs.'),
 ('mean-and-refusal', 'failure', L, 'test_the_mean_length_of_tickets_and_its_refusal_of_no_outputs',
  'mean_words gives 45 for the kept outputs and 196 for those cut off, and raises ValueError for an empty list.'),
 ('unknown-reason-printed', 'correctness', L, 'test_a_reason_that_has_no_sentence_is_printed_as_it_is',
  'With an eighth output whose reason is timeout, solution.py still exits 0 and prints that reason itself as the verdict and in the counts.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the outputs or the list of dropped pairs.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that asks for t2 and t5 and shows that it got nothing, and writes nothing to stderr.'),
 ('starter-catches-first-only', 'failure', L, 'test_starter_check_catches_a_version_that_stops_at_the_first_output_it_finds',
  'A version that returns at the first output that was cut off sends t2 alone, and is caught by the first check.'),
 ('starter-catches-everything', 'failure', L, 'test_starter_check_catches_a_version_that_sends_everything_that_was_dropped',
  'A version that sends every dropped output again includes t7, and is caught by the second check: the filter would stop it again.'),
 ('starter-catches-reason-only', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_finish_reason_only',
  'A version that looks at the reason for ending only misses t6, and is caught by the third check.'),
 ('starter-catches-all-but-filtered', 'failure', L, 'test_starter_check_catches_a_version_that_sends_everything_but_the_filtered',
  'A version that sends everything but the filtered output sends the three that are fine as well, and is caught by the fourth check.'),
 ('tuple-version-reaches-output', 'correctness', L, 'test_a_version_that_tests_membership_in_a_tuple_also_prints_the_expected_output',
  'A version written another way, which tests whether the reason is in a tuple of two, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-second-try', 'correctness', L, 'test_answer_lists_what_is_worth_a_second_try',
  'The answer lists t2, t5, and t6, nothing for no outputs, and for other outputs those with the reason length or a broken text, and not one with a reason it has not heard of.'),
 ('two-comparisons', 'correctness', L, 'test_two_reasons_need_two_comparisons',
  'The form with one comparison and a bare text after or is true for every reason, where two comparisons joined by or are true for length and broken only.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s limit, outputs, sentences, and problem unchanged.'),
 ('outputs-fixture', 'correctness', L, 'test_outputs_fixture_is_the_lesson_input',
  'outputs.json, which the animation runs on, holds exactly the limit, the sentences, and the outputs that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every output its reason, tokens, words, the end of its text, what is wrong with it and the sentence for that, and whether it is sent again, then the kept ids, the counts by reason, the two mean lengths, and the two lists of the practice variation.'),
 ('random-cuts', 'correctness', M, 'test_random_answers_are_kept_whole_and_dropped_when_cut_anywhere',
  'Three hundred seeded random answers, with quotes, braces, and backslashes inside their texts, are kept whole and refused at every one of more than thirty thousand cuts, and the scan agrees each time.'),
 ('random-splits', 'correctness', M, 'test_random_outputs_are_split_into_two_lists_that_hold_every_output_once',
  'On three hundred seeded random lists of outputs every output is in exactly one of the two lists, is kept exactly when its reason is stop and its object is closed, has the reason the rule gives it, and the practice answer lists those dropped for length or a broken text.'),
 ('mean-is-mean', 'correctness', M, 'test_the_mean_is_the_sum_over_the_count',
  'On two hundred seeded random lists mean_words equals the sum of the words over the number of outputs.'),
 ('simulated-run', 'evaluation', M, 'test_the_simulated_run_has_2000_tickets_and_30_of_their_outputs_are_cut_off',
  'In a simulated teacher run on 2,000 tickets with a limit of 32 tokens, 1,970 outputs are kept and 30 are dropped, all of them cut off at the limit, exactly those whose answer needed more than 32 tokens.'),
 ('simulated-as-shipped', 'evaluation', M, 'test_as_shipped_thirty_training_targets_stop_in_the_middle',
  'As shipped, 30 of the 2,000 training targets of the simulated run are not closed objects, which is 1.5%.'),
 ('simulated-longest', 'evaluation', M, 'test_the_outputs_that_are_cut_off_belong_to_the_longest_tickets',
  'The tickets of the outputs that were cut off have 273.2 words on average against 67.9 for the kept ones; all 30 are among the 100 longest tickets, the shortest of them has 181 words, and none of the 19 tickets above 242 words keeps its target.'),
 ('simulated-limit-64', 'evaluation', M, 'test_a_limit_of_64_finishes_every_answer_for_180_more_tokens',
  'With a limit of 64 tokens every one of the 2,000 answers finishes, for 40,733 tokens against 40,553: the limit of 32 saved 180 tokens, 0.4%, and 960 tokens were paid for outputs that are thrown away.'),
 ('simulated-second-try', 'evaluation', M, 'test_sending_the_cut_outputs_again_with_a_limit_of_64_recovers_all_thirty',
  'The practice answer lists exactly the 30 cut outputs of the simulated run, and asked for again with a limit of 64 tokens all of them finish, for 1,140 tokens.'),
 ('lesson-four-times', 'evaluation', M, 'test_in_the_lesson_the_cut_tickets_are_more_than_four_times_as_long',
  'In the lesson the tickets of the outputs that were cut off have 196 words on average and those of the kept ones 45, more than four times as many.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-only-finished-teacher-outputs',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a large model into a small one that turns a support ticket into a short JSON answer. To save money the teacher was run with a limit of 32 output tokens, and for long tickets its answer was cut off in the middle. Every output was written to the training file, so the student was shown answers that stop in the middle and learned to write them.',
  'request': 'A worked Python example of one action: problem(output), which says why a teacher output cannot be a training target, or None when it can: the teacher has to have ended with the reason stop, and the text has to be a complete JSON object; with split, which keeps the outputs that are fine and returns the others with their reasons, by_reason, and mean_words; the exact output for seven outputs, and one practice variation, to_send_again.',
  'inputs': [
   'OUTPUTS, written inline in solution.py: seven dictionaries with an id, the reason the teacher gave for ending (stop, length, or filtered), the tokens it wrote, the words of the ticket, and the text',
   'LIMIT 32, the output tokens the teacher was allowed, and WHY, a sentence for each reason',
   'The practice variation uses the same outputs',
  ],
  'outputs': [
   'problem returns None, the reason for ending when it is not stop, or broken; split returns the kept outputs and a list of pairs of an id and what is wrong',
   'python solution.py prints for each output its reason, its tokens, the end of its text, and its verdict, that all 7 were targets as shipped and 4 of them were not finished answers, that 3 of 7 are kept, 2 dropped for the limit, 1 for a text that is not a complete object, and 1 for a filter, and that the tickets of the kept outputs have 45 words on average and those of the outputs cut off 196, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that t2, t5, and t6 are sent to the teacher again, that t7 is dropped for good, and that the tickets with a second try have 433 of the 632 words, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'An output is kept exactly when its reason is stop and its text parses as a JSON object; a reason other than stop is returned as the problem whatever the text; an empty reason is not None; the kept outputs keep their order and are not copied; an empty list has no mean and raises ValueError; the functions never modify their inputs',
   'What shipped kept every output, so the same seven outputs show both',
   'Ordinary Python only: a list of dictionaries, a function that returns a text or None, is None, json.loads under try and except json.JSONDecodeError, isinstance, two lists built in one loop and returned as a pair, dict made from a list of pairs, dict.get with a default, a slice from the end, f-string formats, raise ValueError, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the seven verdicts, what shipped, the counts, the two mean lengths, and OK',
   'Every cut of the three finished answers and of three hundred seeded random answers is refused, and a scan of brackets and quotes agrees with the parser each time',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for a version that stops at the first output, one that sends everything dropped, one that looks at the reason only, and one that sends everything but the filtered; a version that tests membership in a tuple prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured in a simulated run of 2,000 tickets: 30 outputs are cut off at a limit of 32 tokens, all of them among the 100 longest tickets, no ticket above 242 words keeps its target, and the limit saved 180 of 40,733 tokens',
  ],
 },
 'python': {'package': 'finished_outputs', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/outputs.json', 'description': 'The seven outputs, the limit, and the sentence for each reason exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('outputs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every output its reason, tokens, words, the end of its text, what is wrong with it, and whether the practice answer sends it again, then the kept ids, the counts by reason, the two mean lengths, and the lists of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FinishedOutputsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A table of the seven teacher outputs appears, each with its id, its reason for ending, and a bar for the tokens it wrote; a dashed line marks the limit of 32 tokens, and the bars of t2 and t5 reach it. The end of each text then appears, with an amber label for what shipped: every output was a training target, and 4 of the 7 are not finished answers. The first check looks at the reasons: t2 and t5, cut off at the limit, and t7, stopped by a filter, are marked as dropped in red. The second check parses the texts of the other four: the ends of t1, t3, and t4 turn green and they are kept, and the end of t6 turns red, because it is not a complete object although its reason is stop. Two lines give the counts, 3 of 7 kept, and 2, 1, and 1 dropped by reason. Two bars compare the tickets: 45 words on average behind the kept outputs, and 196 behind the outputs that were cut off. The last step marks t2, t5, and t6, which the practice variation sends to the teacher again. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/finishedOutputsModel.js, a JavaScript port of problem, split, by_reason, mean_words, and the practice answer\'s to_send_again, that runs on python/fixtures/outputs.json. tests/keep-only-finished-teacher-outputs-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port refuses every one of the 276 cuts of the finished answers and agrees with a scan of brackets and quotes, that the finished picture writes the end of every text and three kept and four dropped labels, that the bars are drawn to scale, two of them reaching the limit and the two mean lengths at two pixels a word, that the reasons are checked before the texts and the counts wait for every verdict, that the captions carry the measured results in the numbers solution.py prints, and that no step takes anything back. drawScene is exercised against a bare context at sampled moments.',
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
