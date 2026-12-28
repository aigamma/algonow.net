"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/end-every-training-answer-with-the-end-token')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_answers_of_one_or_two_sentences',
  'The input is an end token, a start token, a limit of 16 tokens, and six answers of 6 to 9 tokens; every answer ends with a period, two have two sentences, and two begin with the same word.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'split cuts a text at its spaces; a list plus a list is a new list; minus one gives the last item and a slice all but the last; zip of a row with itself one place on gives every token with the one before it; get with a default counts; widths in a format line columns up.'),
 ('as-shipped', 'correctness', L, 'test_as_shipped_the_rows_are_the_tokens_and_nothing_after_them',
  'as_shipped gives every answer as its tokens, with no end token in any of the six rows.'),
 ('by-the-rule', 'correctness', L, 'test_by_the_rule_every_row_ends_with_the_end_token',
  'by_the_rule gives one end token for every row, after its last word, and the row is otherwise what shipped.'),
 ('check-refuses', 'failure', L, 'test_check_refuses_a_set_in_which_a_row_does_not_end_with_the_end_token',
  'check passes the rows of the rule and refuses what shipped; one row without the end token among five with it is enough, the message names the row, and an end token in the middle of a row or an empty row is refused too.'),
 ('learn', 'correctness', L, 'test_learn_counts_for_every_token_what_comes_after_it',
  'learn counts 54 pairs for the six rows of the rule; with the rule the end token follows a period 6 times and another step 2 times, and as shipped only another step ever follows a period.'),
 ('follow', 'correctness', L, 'test_follow_is_the_token_that_comes_most_often_after_another',
  'follow gives the most frequent follower, of two that come equally often the one that was seen first, and None after the end token or after a token that was never seen.'),
 ('reply', 'correctness', L, 'test_reply_goes_on_until_the_end_token_or_the_limit',
  'reply leaves the end token out of the reply; a reply that fills the limit before the model can say the end token counts as cut off, and so does one for which the model knows nothing more.'),
 ('shipped-never-stops', 'failure', L, 'test_as_shipped_no_reply_stops_by_itself',
  'As shipped each of five replies runs to the limit of 16 tokens, going round one step of one answer, and all but one are cut in the middle of a sentence.'),
 ('rule-stops', 'evaluation', L, 'test_with_the_rule_every_reply_stops_after_a_period',
  'With the rule the five replies stop by themselves after 9, 6, 6, 5, and 8 tokens, each a whole sentence.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the answers, the rows, and the table as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped one end token for a conversation of three answers, and the reply goes on to write the question of the user.'),
 ('starter-catches-every-turn', 'failure', L, 'test_starter_check_catches_an_end_token_after_every_turn',
  'A version that puts the end token after every turn, the turns of the user too, is caught by the first check.'),
 ('starter-catches-forced-end', 'failure', L, 'test_starter_check_catches_a_row_that_is_made_to_end_with_the_end_token',
  'A version that makes every row end with the end token is caught by the second check: a conversation that ends with a question of the user has no answer to end.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which appends token by token and tests for a role that is not the user, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-every-answer', 'evaluation', L, 'test_answer_puts_the_end_token_after_every_turn_of_the_assistant',
  'The answer gives three end tokens for three answers, each right after a period; after a period the end token always follows, and the reply stops after 7 tokens.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the practice file has the model of the worked example, and as shipped it puts the end token after the last turn only.'),
 ('answers-fixture', 'correctness', L, 'test_answers_fixture_is_the_lesson_input',
  'answers.json, which the animation runs on, holds exactly the end token, the start token, the limit, and the six answers that the files define, with the two conversations of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the rows, what follows a period each way, what the check says, five replies each way, how many stop, and the reply of the practice variation each way.'),
 ('seeded-answers', 'evaluation', M, 'test_the_answers_are_2000_seeded_ones_and_about_half_have_one_sentence',
  'The seeded set has 2,000 answers of 13.65 tokens in the mean and is the same for the same seed; 1,022 answers have one sentence.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_no_reply_of_a_thousand_stops_by_itself',
  'As shipped not one of 1,000 replies drawn by chance stops by itself: each runs to the limit of 60 tokens, and 857 are cut in the middle of a sentence.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_995_replies_stop_and_are_as_long_as_the_answers',
  'With the rule 995 of 1,000 replies stop by themselves, after a period; a reply has 14.61 tokens in the mean, where the answers it learned from have 13.65.'),
 ('seeded-partly-wrong', 'failure', M, 'test_a_set_with_some_rows_that_lack_the_end_token_gives_longer_replies_and_is_refused',
  'With 212 of 2,000 rows without the end token the replies are 5 percent longer, with 1,030 rows 39 percent longer, and with 1,797 rows only 566 replies stop; the check refuses every one of these sets.'),
 ('seeded-limit', 'evaluation', M, 'test_the_limit_is_what_ends_a_reply_as_shipped',
  'As shipped a reply is as long as the limit allows, at 20, 60, and 200 tokens; with the rule a limit of 200 tokens cuts no reply and a limit of 20 cuts 239 of 1,000.'),
 ('seeded-most-likely', 'failure', M, 'test_the_most_likely_reply_goes_round_one_sentence_for_ever_as_shipped',
  'With the most frequent token every time, as in the lesson, the reply as shipped is one sentence again and again to the limit, and with the rule that sentence once.'),
 ('seeded-stop-sequence', 'evaluation', M, 'test_a_stop_at_the_first_period_ends_every_reply_and_cuts_half_of_the_answers',
  'A server that cuts every reply at its first period gives replies of 7.11 tokens, one sentence, where 978 of the 2,000 answers have more.'),
 ('seeded-conversations', 'failure', M, 'test_a_conversation_with_one_end_token_teaches_the_model_to_write_the_next_question',
  'On 500 seeded conversations with 1,265 answers, one end token for a conversation lets 630 of 1,000 replies go on to write a turn of the user; one for every answer lets none, and a reply has 8.2 tokens where it had 21.1.'),
 ('seeded-table-another-way', 'correctness', M, 'test_the_table_and_the_most_frequent_follower_are_those_made_another_way',
  'On seeded rows the table and the most frequent follower of every token are those made another way, with the followers in the order in which they were first seen.'),
 ('seeded-reply-another-way', 'correctness', M, 'test_a_reply_is_the_one_made_another_way',
  'On seeded rows, for 40 first tokens and four limits each, a reply is the one made another way.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'end-every-training-answer-with-the-end-token',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tuned its assistant on answers from the support team. The fine-tuned model answered and then went on, until the limit on the length of a reply cut it off. The script that prepared the data had written every answer as its words and nothing after them, so the model never saw an answer end: of five replies from the six answers here, none stopped by itself.',
  'request': 'A worked Python example of one action: by_the_rule, which ends every training row with the end token, and check, which refuses a set in which a row does not; with as_shipped, a small model made of learn, follow, and reply, the exact output for six answers, and one practice variation for conversations of several turns.',
  'inputs': [
   'END, START, LIMIT, and ANSWERS, written inline in solution.py: the end token, a start token, the limit on the length of a reply, and six answers of one or two sentences, with a space around every word and period',
   'No tokenizer, no training run, and no language model: the model is a table of which token follows which, built by a function in the file. The practice variation takes a conversation as a list of turns, each a role and a text',
  ],
  'outputs': [
   'as_shipped and by_the_rule return the training rows as lists of tokens; check returns nothing or raises ValueError with the number of the row; learn returns the table; follow returns a token or None; reply returns the tokens and whether the model stopped by itself',
   'python solution.py prints what the check says about what shipped, then for each of five first words the length of the reply both ways and whether it stops, then one reply both ways, the count of replies that stop, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the number of end tokens in a conversation, a reply, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The end token is a token like any other in a row; a row has it once, as its last item, and the reply that a caller gets does not contain it',
   'What shipped is in the file as as_shipped, and both sets of rows go through the same learn and reply',
   'Ordinary Python only: split with no argument, a list plus a list, the last item of a list and all but the last, enumerate, raise ValueError, zip of a list with itself one place on, a dictionary of dictionaries with get, a pair as the best so far, try and except, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the refusal of what shipped, the five replies both ways, and OK',
   'The table, the most frequent follower, and the reply are those made another way on seeded rows; with the rule every reply of the six answers stops after a period, and as shipped every reply runs to the limit',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for two wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded answers, with 1,000 replies drawn by chance, the replies that stop by themselves go from 0 to 995; the limits are measured too: a set with a tenth of its rows wrong only gives replies 5 percent longer, which is why the check refuses it, and a stop at the first period cuts the 978 answers that have more than one sentence',
  ],
 },
 'python': {'package': 'end_token', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/answers.json', 'description': 'The end token, the start token, the limit, and the six answers exactly as the files define them, with the two conversations of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('answers.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The rows, what follows a period each way, what the check says, five replies each way, how many stop, and the reply of the practice variation each way, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/EndTokenViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Six training rows appear, token by token, and a bar marks every period; a note says that after a period the rows as shipped only ever have the word choose, 2 times. A reply that begins with reset is written token by token and goes round one step of another answer until it is cut off at 16 tokens. Then the rule writes the end token in green after every row, the note says that the end token now follows a period 6 times, a check refuses what shipped, and the same reply stops by itself after 9 tokens. A table gives five replies both ways, and a last line shows the practice variation: a model that saw one end token for a conversation writes the next question of the user itself.',
  'correctness': 'The animation is driven by visuals/endTokenModel.js, a JavaScript port of as_shipped, by_the_rule, check, learn, follow, and reply, and of both versions of the practice variation, that really builds the table and the replies from python/fixtures/answers.json. tests/end-every-training-answer-with-the-end-token-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the parts of the port on seeded rows, and checks what is drawn at every sampled moment.',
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
