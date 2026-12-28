"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/pad-on-the-left-when-a-model-writes-on-from-a-batch')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_three_prompts_of_different_lengths_and_a_table_for_a_model',
  'The input is three prompts of 2, 1, and 3 tokens and a table that knows three sentences word by word and has no entry for a pad.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number repeats it and times 0 or less it is empty; + joins two lists into a new one; list makes a copy; an empty text counts as false; break leaves a loop; an index of -1 is the last item and a slice from -2 the last two.'),
 ('next-token', 'correctness', L, 'test_next_token_follows_the_last_token_and_ends_after_one_it_never_saw',
  'The stand-in goes by the last token of a row alone, and ends the answer after a pad or any token that its table does not have.'),
 ('pad', 'correctness', L, 'test_pad_brings_every_row_to_the_width_of_the_longest',
  'pad gives every row the pads it lacks to the width of the longest, on the left or on the right, and leaves the rows it was given as they were.'),
 ('generate', 'correctness', L, 'test_generate_writes_on_from_the_right_end_of_every_row',
  'generate asks the model with the row as it has grown, stops a row at the end token without asking again, stops at the limit, and treats a pad that a model writes as a token like any other.'),
 ('shipped-longest-only', 'failure', L, 'test_as_shipped_only_the_longest_prompt_of_the_batch_gets_its_answer',
  'With the pads on the right two of the three rows end with a pad and get no word: one answer of three is what the prompt gets alone.'),
 ('left-is-alone', 'evaluation', L, 'test_with_the_pads_on_the_left_every_prompt_gets_what_it_gets_alone',
  'With the pads on the left every prompt gets what it gets alone, for the batch of the lesson and for 300 seeded batches; with the pads on the right only the rows that need no pad do.'),
 ('same-and-show', 'correctness', L, 'test_same_counts_the_answers_that_are_what_was_wanted_and_show_prints_a_batch',
  'same counts the answers that are the wanted ones token for token, and show prints a row in 22 places beside its answer, with the word nothing for an empty one.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the prompts, the table, and the rows of a batch as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about the prompt that was cut at its end, and writes nothing to stderr.'),
 ('starter-catches-first-dropped', 'failure', L, 'test_starter_check_catches_a_version_that_drops_the_first_token_of_every_prompt',
  'A version that drops the first token of every prompt cuts a prompt that fits, and is caught by the second check.'),
 ('starter-catches-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_the_list_it_is_given',
  'A version that cuts the list it is given is caught by the third check.'),
 ('starter-catches-wrong-tokens', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_wrong_tokens',
  'A version that drops as many tokens as the width, or that turns the prompt round, is caught by the first check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that keeps the last tokens with a loop prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-last-tokens', 'evaluation', L, 'test_answer_keeps_the_last_tokens_of_a_prompt_that_is_too_long',
  'The answer keeps the last tokens of a long prompt, gives a prompt that fits back whole as a new list, and all three prompts get what the whole prompt gets alone.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the functions of the worked example.'),
 ('batch-fixture', 'correctness', L, 'test_batch_fixture_is_the_lesson_input',
  'python/fixtures/batch.json is the prompts, the table, the tokens, and the limit of the lesson files, with the prompts and the context of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: what every prompt gets alone, the rows of the batch with the pads on each side and what is written for them, and the same for both versions of the practice variation.'),
 ('seeded-world', 'correctness', M, 'test_the_seeded_world_is_200_prompts_and_a_stand_in_that_writes_44_of_them_right_alone',
  'The seeded world is 200 prompts of 2 to 6 tokens and a stand-in that writes the held out words for 44 of them when it is asked alone; the same seed gives the same world.'),
 ('seeded-right', 'failure', M, 'test_with_the_pads_on_the_right_only_the_longest_prompts_of_a_batch_get_their_answer',
  'In batches of 8 with the pads on the right 51 of 200 prompts get what they get alone, the 44 longest of their batch among them, and 162 answers are empty; every row that ends with a pad gets no word.'),
 ('seeded-score', 'failure', M, 'test_the_score_falls_from_44_to_15_with_the_pads_on_the_right',
  'Scored in batches of 8 with the pads on the right the stand-in gets 15 where it gets 44 alone, and 13 in batches of 16.'),
 ('seeded-left', 'evaluation', M, 'test_with_the_pads_on_the_left_every_prompt_gets_in_a_batch_what_it_gets_alone',
  'With the pads on the left every prompt gets in a batch what it gets alone, in batches of 2, 4, 8, 16, and 200.'),
 ('seeded-steps', 'evaluation', M, 'test_batches_are_worth_it_170_steps_where_one_prompt_at_a_time_takes_759',
  'Batches of 8 take 170 steps of the model where one prompt at a time takes 759.'),
 ('seeded-sorted', 'evaluation', M, 'test_batches_of_prompts_of_one_length_need_few_pads',
  'With the prompts in the order of their lengths, batches of 8 have 13 pads where they had 373, and 187 of 200 prompts get what they get alone even with the pads on the right.'),
 ('seeded-cut', 'failure', M, 'test_a_prompt_cut_at_its_end_never_gets_the_answer_of_the_whole_prompt',
  'With a context of 3 tokens 116 prompts are too long: cut at the end none gets the answer of the whole prompt, and cut at the start all do, for a stand-in that looks at the last two tokens.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 47 of 200 prompts get what they get alone with the pads on the right and all 200 with the pads on the left; the scores are 12 and 33.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'pad-on-the-left-when-a-model-writes-on-from-a-batch',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit scores its fine-tuned model during training by giving it the first words of held out answers, in batches, and comparing what it writes with what it should write. The shorter prompts of a batch were padded on the right, as they are in training. The model writes on from the right end of a row, found a pad there, and wrote nothing for every prompt but the longest of its batch, so the score said that the fine-tune had failed.',
  'request': 'A worked Python example of one action: pad, which brings the rows of a batch to one width with the pads on the left, and generate, which writes on from the right end of every row. With the padding that shipped beside it, the exact output for three prompts and a small table that stands in for the model, and one practice variation that cuts a prompt that is too long at its start.',
  'inputs': [
   'PAD, END, LIMIT, NEXT, and PROMPTS, written inline in solution.py: the pad and end tokens, the most tokens written for a prompt, a table from a word to the word that follows it, and three prompts of 2, 1, and 3 tokens',
   'No model and no tokenizer: a token is a word, and the stand-in for the model is a lookup of the last token of a row',
  ],
  'outputs': [
   'next_token returns the token that the stand-in writes after a row; pad returns the rows of a batch at one width; generate and alone return what is written for each row or prompt; same returns how many answers are the wanted ones',
   'python solution.py prints the batch with the pads on the right and what is written for each row, the same with the pads on the left, how many prompts get what they get alone each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the batch of the cut prompts with what is written for each, how many get what the whole prompt gets alone, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'When the model is to write on from a batch, the pads go on the left, so that every row ends with the last token of its prompt; the rows that are given are not changed',
   'What shipped is in the file as pad with the side right, on the same prompts',
   'Ordinary Python only: a list times a number, + on lists, the last item, get with a fallback, a function handed to a function, a copy with list, break, an empty text that counts as false, a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: one of three prompts gets what it gets alone with the pads on the right, and three of three with the pads on the left',
   'With the pads on the left every prompt of 300 seeded batches gets what it gets alone, and with the pads on the right only the rows that need no pad do',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 200 seeded prompts for a small stand-in model the score in batches of 8 is 15 with the pads on the right and 44 with the pads on the left, which is what the stand-in gets alone; the limits are measured too: batches of prompts of one length need 13 pads where the others need 373, and one prompt at a time takes 759 steps where batches of 8 take 170',
  ],
 },
 'python': {'package': 'left_pad', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/batch.json', 'description': 'The pad and end tokens, the limit, the table that stands in for the model, and the three prompts exactly as the files define them, with the prompts and the context of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('batch.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What every prompt gets alone, the rows of the batch with the pads on the right and on the left, what is written for each row and how many answers are what the prompt gets alone, and the same for both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LeftPadViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. First comes what each prompt gets when it is asked alone. Then the batch appears as rows of cells, one cell for each token. In the left half the pads are on the right, as shipped: two rows end with a pad, the model writes nothing for them, and only the third row gets its word. In the right half the pads are on the left: every row ends with the last token of its prompt, and cells are added one for every row at a time until each prompt has what it gets alone. A bar stands where the model writes on. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/leftPadModel.js, a JavaScript port of next_token, pad, generate, alone, and same, and of both versions of fit of the practice variation, that really pads the prompts of python/fixtures/batch.json and writes on from them. tests/pad-on-the-left-when-a-model-writes-on-from-a-batch-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded batches against answers worked out another way, and checks what is drawn at every sampled moment.',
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
