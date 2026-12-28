"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/mix-old-examples-into-the-new-fine-tuning-set')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_old_and_six_new_tickets_and_one_word_changes_sides',
  'The input is six old and six new tickets; in the old ones the word refund stands in two tickets about billing, and in the new ones, which all begin with the name of the new product, in four about shipping.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'get gives its second value for a word that the dictionary does not have; dict makes a copy that changes alone; enumerate with start=1 counts from 1; and a plus sign in a format writes the sign of a number over 0.'),
 ('score', 'correctness', L, 'test_score_is_the_sum_of_the_weights_of_the_words_and_of_the_weight_of_every_ticket',
  'score adds the weight kept under the empty word and the weights of the words: a word that the model has not seen weighs nothing, a word that stands twice counts twice, and blanks make no words.'),
 ('trained', 'correctness', L, 'test_trained_moves_the_weight_of_each_word_of_a_ticket_and_gives_back_a_copy',
  'trained moves each weight of a ticket by the rate times how far the model was off, as a calculation by hand gives it for one and for two rounds; the order of the tickets changes the result, and the weights that were given are left as they were.'),
 ('misread', 'correctness', L, 'test_misread_gives_the_tickets_on_the_wrong_side',
  'misread gives the texts of the tickets on the wrong side, in their order, and a score of exactly 0 is read as shipping.'),
 ('mixed', 'correctness', L, 'test_mixed_puts_one_old_example_after_every_so_many_new_ones_and_takes_the_old_ones_in_turn',
  'mixed puts one old example after every so many new ones and takes the old ones in turn, with the first again after the last; with fewer new examples than the step none is mixed in, and both lists are left as they were.'),
 ('before', 'evaluation', L, 'test_the_old_model_reads_two_of_the_six_new_tickets',
  'The model trained on the old tickets reads all six of them and two of the six new ones, and holds a new ticket with the word refund to be about billing.'),
 ('shipped-forgets', 'failure', L, 'test_as_shipped_the_model_forgets_what_the_word_refund_meant',
  'After training on the new tickets alone the weight of refund is -0.68, where it was +1.48, and the two old tickets that hang on the word are read as shipping, while all six new tickets are read rightly.'),
 ('rule-reads-both', 'evaluation', L, 'test_with_the_rule_the_model_reads_the_old_and_the_new_tickets',
  'With one old ticket after every two new ones the model reads all twelve tickets, the weight of refund is +0.13, and the name of the new product has a weight under 0.'),
 ('how-often', 'evaluation', L, 'test_how_often_an_old_ticket_is_mixed_in_decides_what_the_word_keeps',
  'On the twelve tickets every mix reads all of them; with an old ticket after every one or two new ones the weight of refund stays over 0, and after every three or six it is under 0 again.'),
 ('row', 'correctness', L, 'test_row_writes_one_line_of_the_table',
  'row writes the name, how many old and new tickets a model reads rightly, and its weight of refund with a sign, in columns of fixed width.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets and the weights as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a start of 3 that mixes in old tickets 1, 2, 3, and writes nothing to stderr.'),
 ('starter-catches-late', 'failure', L, 'test_starter_check_catches_a_version_that_begins_one_old_ticket_too_late',
  'A version that begins one old ticket too late is reported by the first check: without a start the old tickets mixed in are 2, 3, 4.'),
 ('starter-catches-turned', 'failure', L, 'test_starter_check_catches_a_version_that_turns_the_whole_mix',
  'A version that turns the whole mix, new tickets and all, is reported by the second check: a start changes only which old tickets come.'),
 ('starter-catches-past', 'failure', L, 'test_starter_check_catches_a_version_that_looks_past_the_last_old_ticket',
  'A version that does not go back to the first old ticket after the last looks past the end of the list, and is reported without a traceback.'),
 ('starter-catches-stays', 'failure', L, 'test_starter_check_catches_a_version_that_stays_at_the_last_old_ticket',
  'A version that stays at the last old ticket is reported by the fourth check: with a start of 11 it mixes in 12, 12, 12.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that turns a copy of the old list and one that counts the old tickets taken, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-in-turn', 'evaluation', L, 'test_answer_takes_up_the_old_tickets_where_the_last_round_stopped',
  'With a start of 3 the answer mixes in old tickets 4, 5, 6, and four rounds take each of the twelve once; as the starter ships, the ticket where is my receipt is forgotten, and with the answer all twelve old tickets are read rightly.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with score, trained, misread and the body of mixed of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'python/fixtures/tickets.json is the tickets, the rounds, the rate and the step of the worked example, the word refund, and the tickets and settings of the practice files.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the score that each of three models gives every ticket, the tickets that each misreads, its weight of refund, the order of a round of the mix, and both versions of the practice variation.'),
 ('seeded-worlds', 'correctness', M, 'test_the_seeded_worlds_have_old_tickets_and_new_ones_that_use_one_old_word_the_other_way_round',
  'The 100 seeded worlds have 200 old and 100 new tickets to train on and 200 of each to test on; the word refund stands in 21.9 percent of the old tickets about billing and in 80.7 percent of the new ones about shipping.'),
 ('seeded-before', 'evaluation', M, 'test_the_old_model_reads_every_old_ticket_and_six_new_ones_in_ten',
  'The model trained on the old tickets reads all 20,000 old test tickets and 12,352 of 20,000 new ones.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_model_forgets_nine_in_ten_of_the_tickets_that_hang_on_the_word',
  'After training on the new tickets alone the model reads 19,005 of 20,000 old test tickets; all 995 that it lost are among the 1,114 that hang on the word refund, of which 119 are still read.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_more_old_tickets_in_the_mix_keep_more_of_what_the_word_meant',
  'With one old ticket after every ten, four, two and one new ones the model reads 272, 513, 796 and 1,027 of the 1,114 tickets, for 110, 125, 150 and 200 examples a round.'),
 ('seeded-oracle', 'correctness', M, 'test_the_counts_are_those_of_a_separate_calculation',
  'In the first world a separate calculation of the training gives the same weights, the same mix and the same misread ticket as the functions of the lesson.'),
 ('seeded-rivals', 'evaluation', M, 'test_a_tenth_of_the_rate_forgets_little_and_learns_too_little_and_training_on_everything_costs_three_times_the_examples',
  'At a tenth of the rate the model keeps the old tickets and reads 17,893 of 20,000 new ones; training on all old and new tickets from nothing reads 1,019 of the 1,114, for 300 examples a round.'),
 ('seeded-practice', 'evaluation', M, 'test_taking_the_old_tickets_in_turn_does_not_hang_on_which_come_first',
  'With the old tickets as they were drawn, taking them in turn reads 19,753 old test tickets where the same first ones read 19,682; sorted by kind the same first ones are all about billing, which helps the word and, with as many old as new tickets, costs 90 tickets about shipping.'),
 ('seeded-coverage', 'evaluation', M, 'test_in_turn_every_old_ticket_is_mixed_in_and_as_shipped_a_quarter_of_them',
  'Five rounds as shipped mix in the same 50 of 200 old tickets, and in turn every one of the 200.'),
 ('seeded-order', 'evaluation', M, 'test_what_the_model_sees_last_weighs_most',
  'The same 150 examples a round in three orders: with the old tickets in a block before the new ones 676 of the 1,114 tickets are kept, mixed in 796, and in a block after them 873.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the model reads 123 of 1,131 such tickets after the new tickets alone, 830 with the mix, and 1,030 with as many old tickets as new ones.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'mix-old-examples-into-the-new-fine-tuning-set',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit routes tickets with a small model of words that was trained on the tickets of its old product. When a new product was launched, the model was trained further on a week of new tickets alone. In those tickets the word refund stands in complaints about shipping, and the model unlearned that refund means billing: old customers who asked for a refund were sent to shipping.',
  'request': 'A worked Python example of one action: mix old examples into the new fine-tuning set, one after every two new ones, the old ones taken in turn, and read the old tickets again after training. With training on the new tickets alone beside it on the same twelve tickets, the exact output, and one practice variation that takes up the old tickets where the last round stopped.',
  'inputs': [
   'OLD and NEW, written inline in solution.py: six old and six new tickets, each a text and a 1 for billing or a 0 for shipping',
   'The word refund stands in two old tickets about billing and in four new tickets about shipping; every new ticket begins with the name of the new product',
   'No files and no network: the model is a dictionary from a word to a weight',
  ],
  'outputs': [
   'score returns the sum of the weights of the words of a ticket; trained a copy of the weights after rounds of training; misread the tickets that a model puts on the wrong side; mixed the new examples with one old example after every so many of them',
   'python solution.py prints, for the model trained on the old tickets, for what shipped and for the rule, how many old and new tickets it reads rightly and its weight of refund, then the tickets that what shipped misreads, the size of a round, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints which old tickets four rounds mix in, how many tickets the model reads, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Training gives back a copy and leaves the weights that it was given as they were; the lists of tickets are not changed; nothing is drawn at random, so every run prints the same',
   'What shipped is in the file as training on the new tickets alone, from the same first model',
   'Ordinary Python only: pairs taken apart in a loop, get with a fallback, a copy with dict, a list joined with +, math.exp, enumerate with start=1, % and //, two truth values that differ, a sign and a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: what shipped misreads refund my order and refund please, and the rule reads all twelve tickets with nine examples a round',
   'One step of training is what a calculation by hand gives, and on a seeded world a separate calculation gives the same weights',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 100 seeded worlds the model reads 119 of the 1,114 old tickets that hang on the word after the new tickets alone, 796 with the mix and 1,027 with as many old tickets as new ones; the limits are measured too: a tenth of the rate reads 17,893 of 20,000 new tickets, and the order of a round moves the result',
  ],
 },
 'python': {'package': 'old_and_new', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The old and the new tickets, the rounds, the rate and the step exactly as the file defines them, the word that the picture follows, and the tickets and settings of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of three models the score of every ticket kept to nine digits, the tickets that it misreads, its weight of refund and the examples of one round of its training; the order of a round of the mix; and what both versions of the practice variation mix in and misread, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OldAndNewViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Twelve tickets come in rows, six old and six new. Each of three models has a column with a line down its middle, and the score that it gives a ticket is a bar from that line: to the right the ticket is read as billing, to the left as shipping, and the word wrong stands beside a ticket on the wrong side. The model that was trained on the old tickets misreads four new ones. The model that shipped, in red, misreads two old ones. Small boxes show the examples of one round, and for the rule every third box is an old ticket; that model, in green, reads all twelve. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/oldAndNewModel.js, a JavaScript port of score, trained, misread and mixed, and of both versions of mixed with tuned of the practice variation, that really trains on python/fixtures/tickets.json. tests/mix-old-examples-into-the-new-fine-tuning-set-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, and checks what is drawn at every sampled moment.',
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
