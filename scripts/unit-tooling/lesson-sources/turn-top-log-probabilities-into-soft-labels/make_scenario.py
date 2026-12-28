"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/turn-top-log-probabilities-into-soft-labels')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_answers_with_their_five_most_likely_tokens',
  'The input is three labels, a least share of 0.90, and six answers with five tokens each: the most likely token first, every log probability under 0, no token twice, and no more than the whole probability among the five.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'math.exp turns a log probability back into a probability and gives 0.0 for -9999 without an error; strip and lower make the forms alike, and in looks for the exact text; get has a default; a function hands back two values; a format pads at the left or at the right.'),
 ('label-of', 'correctness', L, 'test_label_of_takes_the_space_and_the_capital_off_a_token',
  'label_of names the label for a token with a space in front, a capital, or a line end; a word that is no label, an empty token, a longer word, a token with a full stop, and a piece of a label count for none; the labels are the ones handed over.'),
 ('shipped-exact-only', 'failure', L, 'test_as_shipped_counts_only_a_token_that_is_exactly_a_label',
  'As shipped, billing is 1.00 for t1, t2, and t5 and bug 1.00 for t3, t4 has no label, and t6 is access 0.51; for t1 it sees 0.02 of the probability while 0.83 of the same label goes by in two other forms.'),
 ('held', 'correctness', L, 'test_held_adds_up_every_form_of_a_label_and_everything_that_is_seen',
  'For t2 held gives billing 0.53, access 0.40, and bug 0.05 of 0.98 seen; for t5 billing 0.17 of 0.97; without tokens every label holds 0; and for 300 seeded answers the labels hold no more than what is seen.'),
 ('soft-label', 'correctness', L, 'test_soft_label_adds_up_to_one_and_names_the_label_with_the_largest_sum',
  'soft_label gives the six rows of the page, each adding up to one with the labels in their order, and None for t5; the label of t6 is bug where what shipped and the most likely token say access; no printed probability sits on a rounding edge.'),
 ('soft-label-another-way', 'correctness', L, 'test_soft_label_agrees_with_one_made_another_way',
  'For 1,500 seeded answers and three least shares, soft_label makes the same decision and the same probabilities as a soft label made another way, and scaling never changes which label is the largest; 972 are kept and 528 set aside.'),
 ('set-aside', 'failure', L, 'test_an_answer_is_set_aside_when_the_labels_hold_too_little_of_what_is_seen',
  't5 is set aside with 0.18 of what is seen on labels, where what shipped made a certain billing of it; a share of 0.91 is kept and one of 0.89 set aside at a least share of 0.90; an answer without any label or any token is set aside also at 0; and the share is of what is seen, not of the whole probability.'),
 ('top-label', 'correctness', L, 'test_top_label_takes_the_largest_and_of_equal_ones_the_first',
  'top_label names the largest probability and of equal ones the first, and None for no labels; row prints the probabilities in columns of nine, or dashes.'),
 ('fewer-tokens', 'correctness', L, 'test_fewer_tokens_and_very_unlikely_ones_are_no_trouble',
  'An answer with one or two tokens, and a token with a log probability of -9999, give a soft label or are set aside without an error; the answers and the labels are not changed.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped only a whole label counts; its copies of held and soft_label agree with the worked example.'),
 ('starter-catches-first', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_first_label_that_begins_with_the_token',
  'A version that takes the first label that begins with the token is caught by the second check: it gives a token that begins access and account to access.'),
 ('starter-catches-empty', 'failure', L, 'test_starter_check_catches_a_version_that_lets_an_empty_token_begin_a_label',
  'A version without a refusal of the empty token is caught by the third check, with a single label, which an empty text begins.'),
 ('starter-catches-shorter', 'failure', L, 'test_starter_check_catches_a_version_that_no_longer_counts_a_whole_label',
  'A version that asks for a token shorter than the label is caught by the fourth check: a whole label no longer counts.'),
 ('starter-catches-longer', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_token_longer_than_a_label',
  'A version that also lets the token begin with the label is caught by the last check: it counts a longer word for billing.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a list of the labels that match and a slice, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-beginning', 'correctness', L, 'test_answer_counts_the_beginning_of_one_label_and_of_one_only',
  'The answer counts a token for the one label that begins with it, and for none when it begins two labels, has nothing in it, is longer than the label, or is a piece from the middle; the soft label of the practice answer is billing 0.91 with 0.94 of what is seen on labels; on the tokens of the worked example it agrees with label_of.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has held and soft_label of the worked example.'),
 ('answers-fixture', 'correctness', L, 'test_answers_fixture_is_the_lesson_input',
  'answers.json, from which the animation makes its labels, holds exactly the labels, the least share, the six answers, and the answer of the practice variation that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each answer its tokens with their probability and label, what shipped, the sums, what is seen, and the soft label; the totals; and the practice variation; no number sits on the edge of its sixth place.'),
 ('seeded-teacher', 'evaluation', M, 'test_the_teacher_is_5000_seeded_answers_of_which_193_are_no_label',
  'The made-up teacher has 5,000 answers of 15 tokens each: 4,807 with a label and 193 without; it is sure of its first label in 2,846 answers and gives it under 0.6 in 1,098; opinions and tokens add up to one.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_600_first_labels_are_wrong_and_3649_answers_look_certain',
  'With the 5 most likely tokens, what shipped has no label for 392 answers, names the wrong first label for 600, gives 3,649 answers a probability of one, and lies 0.429 from the opinion in the mean.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_98_first_labels_are_wrong_and_every_answer_that_is_no_label_is_set_aside',
  'The rule sets 194 answers aside, all 193 that are no label and 1 that is; it names the wrong first label for 98 and lies 0.118 from the opinion in the mean.'),
 ('seeded-top-token', 'failure', M, 'test_the_top_token_alone_names_the_wrong_label_for_230_answers',
  'The most likely token is a form of the wrong label in 230 of 4,807 answers, 213 of them among the 796 whose two best labels are less than 0.2 apart.'),
 ('seeded-more-tokens', 'evaluation', M, 'test_more_tokens_give_a_closer_soft_label',
  'With 3, 5, 10, and 20 tokens the rule names the wrong first label for 151, 98, 17, and 0 answers and lies 0.223, 0.118, 0.023, and 0.0 from the opinion; what shipped is wrong for 268, 600, 737, and 744.'),
 ('seeded-least-share', 'failure', M, 'test_the_least_share_decides_what_is_set_aside',
  'Without a least share all 193 answers that are no label are kept; from 0.5 on all are set aside; at 0.95 so are 247 answers that are a label, and at 0.99 1,038; a least share of the whole probability would set aside 3,170 answers with a label when 5 tokens are seen.'),
 ('seeded-hard-label', 'evaluation', M, 'test_a_hard_label_lies_further_from_the_opinion_than_the_soft_label',
  'The right label given as certain lies 0.458 from the teacher\'s opinion in the mean, and the soft label of the rule 0.118 with 5 tokens and 0.023 with 10.'),
 ('seeded-another-way', 'correctness', M, 'test_on_the_seeded_answers_the_soft_label_is_the_one_made_another_way',
  'For a fifth of the seeded answers, with 5 and with 10 tokens, the soft label, its share, and the decision to set aside equal the ones made another way.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'turn-top-log-probabilities-into-soft-labels',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a model that sorts support tickets into three labels. The teacher answers with one word, and the API also hands over the most likely tokens at that place, each with its log probability: how sure the teacher was. What shipped counted a token only when it was exactly a label. But a label comes in several forms, with a space in front or with a capital, and most of its probability sat on forms that were not counted, so four of five labels came out as certain.',
  'request': 'A worked Python example of one action: soft_label(top, labels, least), which turns the log probabilities of an answer\'s most likely tokens into probabilities, adds up the forms of each label, scales the sums to one, and sets the answer aside when the labels hold too little of what is seen; with what shipped, the exact output for six answers, and one practice variation for a teacher whose tokenizer cuts a label in two.',
  'inputs': [
   'LABELS, LEAST, and TOP, written inline in solution.py: three labels, a least share of 0.90, and for each of six answers its five most likely tokens with their log probabilities, the most likely first',
   'A token is text and may have a space in front or a capital; the practice variation has four labels and one answer',
  ],
  'outputs': [
   'label_of returns a label or None; as_shipped returns a dictionary of probabilities or None; held returns the sums by label and what is seen; soft_label returns the probabilities, or None, and the share on labels',
   'python solution.py prints a table of the labels as shipped, a table with the rule and the share on labels, the totals of both, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the label each token counts for, the soft label, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'The probabilities of an answer that is kept add up to one, in the order of the labels; the least share is a share of what is seen among the tokens, not of the whole probability; an answer without any label is set aside',
   'What shipped is kept in the file, so that both tables can be made from the same answers',
   'Ordinary Python only: a dictionary of lists of pairs taken apart in the line of a loop, math.exp, strip and lower before a test with in, a dictionary with a zero for every key that is added to in place, two values from one function, sum over the values of a dictionary, a guard before a division, None beside a number, the largest value found in a loop, a width in a format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both tables, the totals, and OK',
   'The soft label equals one made another way on the six answers and on 1,500 seeded ones; an answer with fewer tokens, or with a log probability of -9999, raises no error',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 5,000 answers of a made-up teacher, with 5 tokens seen, what shipped names the wrong first label for 600 answers and the rule for 98, and the rule sets aside all 193 answers that are no label; the limits are measured too: 17 wrong with 10 tokens, and none with 20',
  ],
 },
 'python': {'package': 'logprob_labels', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/answers.json', 'description': 'The labels, the least share, the six answers with their tokens and log probabilities, and the answer of the practice variation exactly as the files define them; the animation makes its labels from this copy and a Python test pins it to the files.', 'sha256': sha('answers.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each answer its tokens with their probability and label, what shipped, the sums of the forms, what is seen, and the soft label, with the totals and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SoftLabelsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. At the left the five most likely tokens of the answer to ticket t2 appear one after another, each in quotes with its log probability, and then a bar grows for the probability of each. A red box marks the one token that is exactly a label, and at the right the labels as shipped are drawn in red: billing 1.00. Then each token gets the label that it counts for, and the bars of the rule are built in green from one piece for each form, first as sums and then scaled to one: billing 0.54, access 0.41, bug 0.05. A table under the tokens fills with all six answers, as shipped and with the rule, with the share of what is seen that the labels hold. Lines at the bottom give both results and the practice variation, with a row of tokens of a teacher that cuts a label in two. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/softLabelsModel.js, a JavaScript port of label_of, as_shipped, held, soft_label, and top_label, and of the label_of of the practice answer, that really makes its labels from python/fixtures/answers.json. tests/turn-top-log-probabilities-into-soft-labels-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, for 600 seeded answers, that the soft label equals one made another way in the test, that the labels hold no more than what is seen, and that as shipped only the exact tokens hold anything; six other answers, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every bar of a token is as long as its probability, that the red box stands on the one exact token, that the bar as shipped is as long as a probability of one, that the pieces of the rule are one for each form in the order of the tokens, as long as their probability before the scaling and longer by the same share after it, that together they are as long as a probability of one, that the table holds the labels and probabilities of the trace, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
