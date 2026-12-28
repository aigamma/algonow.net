"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_examples_of_a_prompt_and_an_answer',
  'The input is four examples with prompts of 4, 15, 11, and 4 tokens and answers of 7, 6, 9, and 16; every answer ends with the end marker; one example fits into 14 tokens, and one prompt is longer than the limit by itself.'),
 ('python-constructs', 'correctness', L, 'test_a_slice_from_the_end_takes_the_newest_items_and_minus_zero_takes_them_all',
  'A slice from the end takes the last items, a slice from minus zero on is the whole list, a slice past either end is cut to the list, and two lists added give a new list; True counts as one, and max with zero keeps a count from going under zero.'),
 ('shipped-cut-right', 'failure', L, 'test_what_shipped_keeps_the_first_tokens_and_cuts_whatever_comes_last',
  'cut_right keeps 7, 0, 3, and 10 tokens of the four answers: one answer is gone and two stop in the middle with no end marker; a prompt that fills the room by itself leaves no token of the answer.'),
 ('fit', 'correctness', L, 'test_fit_keeps_the_answer_whole_after_the_end_of_the_prompt',
  'fit gives 11, 14, and 14 tokens and None for the four examples, with the newest tokens of the prompt before the whole answer; for every limit from 1 to 23 it equals an example built from the end token by token, and an example that is kept is the last tokens of prompt and answer.'),
 ('fit-no-room', 'failure', L, 'test_fit_drops_an_example_whose_answer_leaves_no_room_for_any_prompt',
  'An answer that fills the room, or more, makes the example None; with room for one token the last token of the prompt is kept; a slice from minus zero would have kept the whole prompt, 16 tokens where 14 fit.'),
 ('fit-unchanged', 'correctness', L, 'test_an_example_that_fits_stays_as_it_is',
  'An example that fits comes back as prompt and answer, for three limits; fitting a second time changes nothing.'),
 ('shipped-one-whole', 'failure', L, 'test_as_shipped_one_example_has_its_whole_answer_and_by_the_rule_three',
  'As shipped 1 of 4 examples has its whole answer and by the rule 3, with 1 dropped; by the rule the prompts keep 4 of 4, 8 of 15, and 5 of 11 tokens.'),
 ('which-end', 'correctness', L, 'test_the_rule_cuts_the_oldest_tokens_and_what_shipped_cuts_the_newest',
  'By the rule the first seven tokens of the long prompt are cut; as shipped the model is shown an answer that stops after three words.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the example with its lengths and both results made another way, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A prompt may be cut to its last token, the cut falls in the middle of a sentence, and an answer that is too long is dropped whole.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'Both functions give a new list, and changing it does not change the example.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped it is the fit of the worked example, which keeps a prompt of five tokens.'),
 ('starter-catches-short-prompts', 'failure', L, 'test_starter_check_catches_a_version_that_drops_every_short_prompt',
  'A version that compares the length of the kept prompt alone drops a short prompt that fits whole, and the second check catches it.'),
 ('starter-catches-room', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_room_and_not_at_the_prompt',
  'A version that compares the room with the least drops a prompt of two tokens that has room for four, and the second check catches it.'),
 ('starter-catches-exact-least', 'failure', L, 'test_starter_check_catches_a_version_that_drops_a_prompt_cut_to_exactly_the_least',
  'A version that drops a prompt cut to exactly the least is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which tests the room only for a prompt that is longer than the room, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-least', 'correctness', L, 'test_answer_drops_an_example_whose_prompt_would_be_cut_under_the_least',
  'The answer keeps 2 of 4 examples; a prompt cut under the least is dropped, a short prompt that fits whole and a prompt cut to exactly the least are kept; equal to an example built another way for five leasts and three limits; with a least of one token it is the rule of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the starter has the fit of the worked example.'),
 ('examples-fixture', 'correctness', L, 'test_examples_fixture_is_the_lesson_input',
  'examples.json, which the animation runs on, holds exactly the examples and the limit that solution.py defines, and the least of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each example with how many tokens of its answer are kept as shipped and how many of its prompt by the rule, the totals, and the practice variation.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_5000_seeded_examples_of_which_1366_are_too_long',
  'The measurement is 5,000 seeded examples with room for 512 tokens: half of the prompts have 241 tokens or fewer and the longest has 4,399; 1,366 examples are too long.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_examples_every_fitted_example_is_the_one_built_another_way',
  'For all 5,000 examples and two limits every fitted example equals one built from the end token by token, and so does the practice answer with a least of 64.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_a_fifth_of_the_examples_have_no_token_of_their_answer',
  'As shipped 3,634 answers are whole, 336 stop in the middle, and 1,030 are gone; 330,946 of 443,847 answer tokens are left.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_every_example_that_is_kept_has_its_whole_answer',
  'By the rule 4,995 examples are kept, all within the limit and with their whole answer after the end of their prompt; 5 are dropped, and 1,361 prompts are cut.'),
 ('seeded-limits', 'evaluation', M, 'test_a_longer_limit_makes_the_loss_smaller_and_does_not_end_it',
  'For limits of 256, 512, 1,024, and 2,048 tokens, 2,362, 1,030, 280, and 48 answers are gone as shipped and 951, 336, 74, and 10 stop in the middle; the rule drops 96, 5, 0, and 0 examples.'),
 ('seeded-price', 'failure', M, 'test_the_rule_pays_for_the_answers_with_tokens_of_the_prompts',
  'What shipped cut 443,013 tokens of prompts and 112,901 of answers; the rule cuts 553,104 tokens of prompts, and a prompt that is cut keeps 62 in 100 of its tokens on average.'),
 ('seeded-drop-long', 'evaluation', M, 'test_dropping_every_example_that_is_too_long_leaves_the_short_conversations',
  'Dropping every example that is too long leaves 3,634 of 5,000, with prompts of 195 tokens on average where the whole set has 365.'),
 ('seeded-least', 'evaluation', M, 'test_a_least_number_of_prompt_tokens_drops_a_few_examples_more',
  'With at least 32, 64, and 128 tokens of a prompt that is cut, 6, 7, and 17 examples are dropped, where the practice file as shipped drops 5.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'cut-the-prompt-not-the-answer-when-an-example-is-too-long',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a model on support conversations. An example is a prompt, the conversation so far, and the answer that the model should learn to give. The model takes a limited number of tokens, and the script that shipped joined prompt and answer and kept the first tokens that fit. A long conversation filled the room by itself: its answer was cut in the middle, or was gone, so the model was trained on answers that stop halfway.',
  'request': 'A worked Python example of one action: fit(prompt, answer, limit), which keeps the answer whole, gives the room that is left to the end of the prompt, and returns None for an example whose answer leaves no room for any prompt; beside cut_right, which is what shipped; with the exact output for four examples and one practice variation that drops an example whose prompt would be cut too short.',
  'inputs': [
   'EXAMPLES and LIMIT, written inline in solution.py: four examples, each a prompt and an answer as lists of tokens with words standing in for tokens, and room for 14 tokens',
   'The practice variation adds LEAST, 6: the fewest tokens that a prompt may be cut to',
  ],
  'outputs': [
   'cut_right returns a list of tokens; fit returns a list of tokens, or None for an example that is dropped',
   'python solution.py prints each example with the lengths of its prompt and its answer, how much of the answer is kept as shipped, and how much of the answer and of the prompt by the rule, then the two results, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each example as kept or dropped, the count of examples kept, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called and none is trained',
   'An example that is kept is never longer than the limit, ends with its whole answer, and has the newest tokens of its prompt before it; an example that fits stays as it is; the functions give new lists and never modify their inputs',
   'What shipped is kept in the file, so that the two cuts can be compared on the same examples',
   'Ordinary Python only: a dictionary of pairs of lists, two lists added, a slice from the start and a slice from the end, a test that keeps a slice from minus zero from being taken, None for an example that is dropped, max with zero, True counted as one, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the four rows, the two results, and OK',
   'Every fitted example equals one built from the end token by token, for the lesson with every limit from 1 to 23 and for 5,000 seeded examples',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded examples: 1,030 of 5,000 answers are gone and 336 stop in the middle as shipped, and by the rule 4,995 examples are kept with their whole answer and 5 are dropped',
  ],
 },
 'python': {'package': 'cut_prompt', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/examples.json', 'description': 'The examples and the limit exactly as solution.py defines them, and the least of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('examples.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each example with how many tokens of its answer are kept as shipped and how many of its prompt by the rule, the totals, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/CutPromptViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The four examples come in as lines of words, the prompt in grey and the answer in white. A mark appears after the fourteenth word of each long example, and then the words after it are struck out, as shipped: for three examples those are words of the answer, in red. Then each example is shown a second time on a line under the first, and the cut of the rule is made: the oldest words of the prompt are struck out, and the answer stays whole, in green; one example is struck out as a whole and marked as dropped. A count at the right says how much of each answer is kept. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/cutPromptModel.js, a JavaScript port of cut_right and fit, and of the fit of the practice answer, that runs on python/fixtures/examples.json. tests/cut-the-prompt-not-the-answer-when-an-example-is-too-long-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 500 seeded pairs of a prompt and an answer, with five limits and four leasts, every fitted example equals one built from the end token by token and is the last tokens of prompt and answer. The test also asserts that every word stands in its place on its line, the prompt in grey and the answer in white, that as shipped exactly the words after the fourteenth are struck out and the cut words of the answer are red, that by the rule exactly the oldest words are struck out and what is left is the last 14 tokens with the answer in green, that the dropped example is struck out as a whole, that the counts at the right are those of the Python output, that no word is struck out before its count is written, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
