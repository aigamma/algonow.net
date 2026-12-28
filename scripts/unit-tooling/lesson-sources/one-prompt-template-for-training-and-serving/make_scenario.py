"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/one-prompt-template-for-training-and-serving')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_chats_and_one_has_two_questions',
  'The input is four chats that end with an answer; the third has an earlier question and answer.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'repr writes a line break as two characters and shows a space at the end before the closing quote; a slice past the end of a text is empty, where an index raises; enumerate can start at 1; a slice gives all but the last item.'),
 ('render-lines', 'correctness', L, 'test_render_writes_a_line_for_each_message_and_the_end_token_after_an_answer',
  'render writes one line for each message, an answer ends with a space and the end token, and nothing is written for no message.'),
 ('render-open-answer', 'correctness', L, 'test_render_with_an_open_answer_stops_after_the_name_of_the_role',
  'With an open answer the text ends with the name of the role and a colon, with no space and no line break after it; serving with the rule is render and nothing else.'),
 ('shipped-three-ways', 'failure', L, 'test_the_prompt_as_shipped_differs_from_the_training_text_in_three_ways',
  'The prompt as shipped has an empty line after every message, a space after the last colon, and no end token after an earlier answer: no training text begins as its prompt does.'),
 ('first-difference', 'correctness', L, 'test_first_difference_finds_the_first_place_or_none',
  'first_difference gives the first place at which two texts differ, the end of a text that ends early, and None for the same text.'),
 ('check-counts', 'evaluation', L, 'test_check_passes_every_chat_with_the_rule_and_none_as_shipped',
  'The check passes for 4 of 4 chats with the rule and for none as shipped; with no chat it passes for none of none.'),
 ('check-notes', 'failure', L, 'test_check_reports_the_first_difference_of_each_chat',
  'As shipped the note of every chat names the place of the empty line after its first message, 25, 33, 27, and 25, and up to that place the two texts are the same.'),
 ('check-each-way', 'evaluation', L, 'test_check_catches_each_way_of_differing',
  'Each difference alone fails every chat that it touches: an empty line, a space after the last colon, a missing opening of the answer, capital letters, a system line; a missing end token after an earlier answer fails the one chat that has one. A prompt written in another function, and written the same, passes.'),
 ('check-whole-text', 'failure', L, 'test_check_needs_the_whole_text_and_not_only_a_beginning_of_it',
  'A prompt that leaves out the later messages of a chat is followed by the right answer, and still does not pass: the training text goes on where serving has ended.'),
 ('prompt-at-every-answer', 'correctness', L, 'test_a_training_text_is_its_prompt_and_then_the_answer_at_every_answer',
  'At every answer of every chat, the prompt of the rule followed by the answer and the end token is a beginning of the training text.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the chats as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK with the first note, and writes nothing to stderr; as shipped the check passes for 2 of 4 chats.'),
 ('starter-catches-end-only', 'failure', L, 'test_starter_check_catches_a_version_that_cleans_only_the_end',
  'A version that cleans only the end of a message is caught by the first check: a message can also begin with a space.'),
 ('starter-catches-cleaning-outside', 'failure', L, 'test_starter_check_catches_a_version_that_cleans_before_render_and_not_in_it',
  'A version that cleans before render is called, and not in it, is caught by the second check.'),
 ('starter-catches-every-space', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_space_out',
  'A version that takes every space out of a message is caught by the first check: the answer that follows the prompt has its spaces.'),
 ('starter-catches-user-only', 'failure', L, 'test_starter_check_catches_a_version_that_cleans_only_what_the_user_wrote',
  'A version that cleans only the messages of the user is caught by the second check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with two loops that take one character off at a time, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-cleans-in-render', 'evaluation', L, 'test_answer_cleans_both_ends_of_every_message_inside_render',
  'With the answer the spaces and line breaks at both ends of a message are gone and those inside it stay, the check passes for 4 of 4 chats, and the four chats give the training texts of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, as shipped the practice file writes a message as it came, and its chats are those of the worked example with two stray ends.'),
 ('chats-fixture', 'correctness', L, 'test_chats_fixture_is_the_lesson_input',
  'chats.json, which the animation runs on, holds exactly the end token and the four chats that the files define, with the chats of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the training text of every chat, and for each way of serving its prompts, the place of the first difference of every chat, and how many pass; and the same for the practice variation.'),
 ('seeded-run', 'evaluation', M, 'test_the_run_is_300_seeded_chats_and_200_questions',
  'The seeded run has 300 chats, 53 of them with a second question, and 200 questions of which none is in a training chat word for word; it is the same for the same seed.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_stand_in_answers_every_question',
  'With the prompt of the rule the stand-in answers 200 of 200 questions and 60 of 60 that come after an earlier question, and the check passes for 300 of 300 chats.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_stand_in_gives_one_answer_to_every_question',
  'With the prompt that shipped the stand-in writes the same thing after all 200 questions, a line break, the name of its role, and one answer, and the check passes for 0 of 300 chats.'),
 ('seeded-one-difference', 'failure', M, 'test_one_difference_alone_is_enough',
  'An empty line, a space after the last colon, or capital letters: each alone leaves the stand-in with one answer for all 200 questions, right for 1 or for none.'),
 ('seeded-no-opening', 'failure', M, 'test_without_the_opening_the_answer_stands_behind_the_name_of_the_role',
  'After a prompt that does not open the answer, the stand-in writes the name of the role and then the right answer, 200 times of 200.'),
 ('seeded-strict', 'evaluation', M, 'test_the_check_refuses_two_differences_that_the_stand_in_does_not_mind',
  'With no end token after an earlier answer, or with a system line in front, the stand-in answers all 200 questions; the check refuses the 53 chats with an earlier answer, and every chat with the system line.'),
 ('seeded-practice', 'failure', M, 'test_stray_spaces_and_line_breaks_cost_the_practice_file_fifteen_answers',
  'With a space or a line break at an end of a message in 28 chats and 21 questions, the practice file as shipped passes 272 of 300 chats and the stand-in answers 185 of 200 questions; with the answer, 300 and 200.'),
 ('seeded-both-ways', 'evaluation', M, 'test_training_on_both_ways_of_writing_does_not_cover_a_prompt_that_ends_with_a_space',
  'A stand-in trained on every chat in both ways of writing, at 13,449 tokens for 6,548, answers 191 of 200 questions after the empty line alone and none after the prompt that shipped.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs give 200 of 200 answers with the rule and none as shipped.'),
 ('seeded-depth', 'failure', M, 'test_the_stand_in_needs_a_long_ending_to_answer_at_all',
  'A limit of the stand-in: with endings of up to 8 tokens it answers 145 of 200 questions with the right prompt, and with 4 tokens 5.'),
 ('seeded-common-beginning', 'correctness', M, 'test_first_difference_is_the_length_of_the_common_beginning',
  'On 400 seeded pairs of texts, first_difference is the length of their common beginning, or None when they are the same, whichever text is given first.'),
 ('seeded-every-answer', 'correctness', M, 'test_every_seeded_text_is_its_prompt_and_then_the_answer_at_every_answer',
  'In every seeded chat, at every one of 353 answers, the prompt of the rule followed by the answer and the end token is a beginning of the training text.'),
 ('seeded-stand-in-repeats', 'correctness', M, 'test_the_stand_in_repeats_what_it_was_trained_on',
  'After the prompt of a training chat the stand-in writes the answer of that chat; after nothing at all it writes what it writes after the prompt that shipped.'),
 ('seeded-tokens', 'correctness', M, 'test_the_tokens_of_the_stand_in_join_back_to_the_text',
  'The tokens of the stand-in join back to the text; a word carries the space before it, a line break is a token, and a space with no word after it is a token of its own.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'one-prompt-template-for-training-and-serving',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tuned its assistant on support chats. The training script wrote every chat as one text, and months later the serving code built its prompt in its own way: an empty line between the messages, a space after the last colon, and no end token after an earlier answer. Both look like a chat, but the model continues the text that it is given, and it had never seen a text that begins as the serving prompt does.',
  'request': 'A worked Python example of one action: render, the one function that writes a chat as text for training and, with the answer left open, for serving; and check, which holds the two together by comparing every training text, character by character, with the prompt that serving builds for its last answer followed by that answer. With the prompt as it shipped beside it, the exact output for four chats, and one practice variation that cleans the ends of a message inside render.',
  'inputs': [
   'END and CHATS, written inline in solution.py: the end token, and four chats, each a list of messages that are pairs of a role and the words; one chat has an earlier question and answer',
   'No model and no tokenizer: the texts are compared as characters. A stand-in for a fine-tuned model is used only in the measurement',
  ],
  'outputs': [
   'render returns a text; prompt_by_the_rule and prompt_as_shipped return a prompt; first_difference returns a place or None; check returns how many chats pass and a note for each one that does not',
   'python solution.py prints one training text and the two prompts for its question as repr shows them, the result of the check as shipped with the first difference of every chat, the result with the rule, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the result of the check, the prompt of the chat that had a stray end, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'One function writes the text for training and for serving; serving stops after the name of the role and a colon; the check compares the whole training text and names the first place that differs',
   'What shipped is in the file as prompt_as_shipped, and both ways of serving are checked by the same check on the same chats',
   'Ordinary Python only: a list of lists of pairs, a text built in a loop, a function that calls another, all but the last item and the last, a slice of one character, return inside a loop and None, enumerate from 1, a function handed in, repr inside an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the check passes for 0 of 4 chats, with the first difference at characters 25, 33, 27, and 25, and with the rule for 4 of 4',
   'The check fails every chat that a difference touches, for six kinds of difference one at a time, and a prompt that leaves out later messages does not pass though the right answer follows it',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 300 seeded chats and 200 questions, a stand-in that continues text answers 200 with the prompt of the rule and writes one and the same thing after all 200 with the prompt that shipped; the limits are measured too: the check refuses two differences that the stand-in does not mind, and training on both ways of writing does not cover a prompt that ends with a space',
  ],
 },
 'python': {'package': 'one_template', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chats.json', 'description': 'The end token and the four chats exactly as the files define them, with the chats of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('chats.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The training text of every chat, and for each way of serving the prompt of every chat, the place of its first difference, how many chats pass, and the notes; and the same counts for the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OneTemplateViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The first chat stands in three rows of cells, one character in a cell, with a dot for a space and a hook for a line break. The training text comes first, 65 cells. Then the prompt that shipped is compared with it cell by cell: a green line runs under the 25 cells that are the same, the cell of the first difference turns red, and the rest of the prompt stands dim. Then a line for each of the four chats names the place at which it differs. Then the prompt of the rule comes, the first 35 cells of the text, and a green line marks what follows them in the text: the answer and the end token. Then the last cell of the prompt that shipped turns red as well, the space at its end. A last line gives the practice variation, and three lines at the bottom the results.',
  'correctness': 'The animation is driven by visuals/oneTemplateModel.js, a JavaScript port of render, prompt_by_the_rule, prompt_as_shipped, first_difference, and check, and of the render and check of the practice variation, that really builds and compares the texts of python/fixtures/chats.json. tests/one-prompt-template-for-training-and-serving-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded texts against counts made another way, and checks what is drawn at every sampled moment.',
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
