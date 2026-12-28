"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/compare-teacher-samples-by-log-probability-per-token')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_three_tickets_of_three_samples_with_a_token_for_each_word_and_each_mark',
  'The input is three tickets of three samples: each of the first two has a sample of two tokens, every log probability is under 0, a sample has a token for each word and each mark, and no two samples of a ticket are level by either count.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'The sum of an empty list is 0; max and min take a function as key and give the first of equal items; minus infinity is under every number; an empty list counts as false; and the formats put a number at the right end of its places.'),
 ('total', 'failure', L, 'test_total_is_the_sum_over_the_tokens_and_falls_with_every_token',
  'total is the sum over the tokens, checked against exact fractions for the nine samples; for 300 seeded lists, a token more lowers the total whatever the token is.'),
 ('per-token', 'evaluation', L, 'test_per_token_is_the_total_divided_by_the_number_of_tokens_and_does_not_fall_with_length',
  'per_token is the total divided by the number of tokens, checked against exact fractions; for 300 seeded lists, a text written twice over has the same log probability per token and twice the total.'),
 ('kept', 'correctness', L, 'test_kept_gives_for_each_ticket_the_sample_with_the_highest_score',
  'kept gives for each ticket the sample with the highest score for any function of a sample, the first of samples that are level, and refuses a ticket without samples.'),
 ('shipped-keeps-short', 'failure', L, 'test_as_shipped_a_sample_of_two_tokens_is_kept_for_each_of_the_first_two_tickets',
  'By the total, Thanks. and Sorry. are kept, each with two tokens, and for two of three tickets the pick is the shortest sample; Thanks. has the highest total of its ticket and not the highest per token.'),
 ('rule-keeps-answers', 'evaluation', L, 'test_with_the_rule_the_whole_answers_are_kept_and_never_the_shortest_sample',
  'Per token the answers of 7, 9 and 7 tokens are kept, with -0.20, -0.22 and -0.15 a token, never the shortest sample; for ticket 3 both ways keep the same sample; -0.20 a token is a probability of 0.82.'),
 ('shortest-kept', 'correctness', L, 'test_shortest_kept_counts_the_tickets_whose_pick_is_as_short_as_their_shortest_sample',
  'shortest_kept counts the tickets whose pick is as short as their shortest sample, also when the pick is level with it and not the first, and refuses lists of two lengths.'),
 ('empty-sample', 'failure', L, 'test_an_empty_sample_wins_as_shipped_and_is_never_kept_with_the_rule',
  'A sample without tokens has a total of 0 and wins as shipped wherever it stands; with the rule it has minus infinity, and is kept only when every sample of the ticket is empty.'),
 ('table', 'correctness', L, 'test_row_and_report_write_the_table_and_the_picks',
  'row writes the tokens, the total and the number per token at the right end of their columns; report prints a line for each pick and how often it was the shortest.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the tickets and their samples as they were, and a pick is the sample itself.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a sample of 2 tokens that was kept, and writes nothing to stderr.'),
 ('starter-catches-no-way-back', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_no_sample_when_none_is_long_enough',
  'A version that leaves no sample when none is long enough is reported by the second check, for the ticket whose two samples have two tokens each.'),
 ('starter-catches-exact', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_a_sample_of_exactly_the_least_number_of_tokens',
  'A version that asks for more than the least number of tokens leaves out the sample of exactly five tokens, and is reported by the fourth check.'),
 ('starter-catches-changed-list', 'failure', L, 'test_starter_check_catches_a_version_that_takes_samples_out_of_the_list_it_was_given',
  'A version that takes the short samples out of the list it was given is reported by the first check.'),
 ('starter-catches-one-left', 'failure', L, 'test_starter_check_catches_a_version_that_falls_back_to_one_sample',
  'Two versions that fall back to a single sample when none is long enough, the longest or the first, keep the worse of two short samples and are reported by the fifth check.'),
 ('starter-catches-letters', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_letters_of_the_text',
  'A version that counts the letters of the text keeps Done., which has five letters and two tokens, and is reported by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, with or, with a count first, and with a copy from which the short samples are taken, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-leaves-out', 'evaluation', L, 'test_answer_leaves_out_the_samples_that_are_too_short_and_keeps_all_when_none_is_long_enough',
  'The answer keeps the samples that are long enough in their order, all of them when none is, and does not change the list it is given; per token alone a sample of two tokens is kept for all three tickets of the practice file.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with per_token and tokens of the worked example.'),
 ('samples-fixture', 'correctness', L, 'test_samples_fixture_is_the_lesson_input',
  'python/fixtures/samples.json is the samples of the worked example and the tickets and the least number of tokens of the practice files.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for every sample its tokens, its total and its log probability per token, the sample that each way keeps, and what both versions of the practice variation keep.'),
 ('seeded-tickets', 'correctness', M, 'test_the_seeded_tickets_are_2000_tickets_of_four_samples_of_three_kinds',
  'The seeded tickets are 2,000 tickets of four samples: 3,985 answers, 1,627 stubs and 2,388 rambles of 17.5 tokens on average; 1,191 tickets have a stub and 1,870 an answer.'),
 ('seeded-oracle', 'correctness', M, 'test_the_picks_are_those_of_a_separate_calculation',
  'For every seeded ticket the sample that each way keeps is the one that a separate calculation with exact sums names.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_shortest_sample_wins_1679_tickets_of_2000_and_an_answer_is_kept_in_891_of_1870',
  'By the total the shortest sample of the ticket is kept 1,679 times of 2,000, a stub 1,094 times, and an answer in 891 of the 1,870 tickets that have one; a pick has 7.4 tokens where a sample has 17.5.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_an_answer_is_kept_in_1273_of_1870_tickets',
  'Per token an answer is kept in 1,273 of the 1,870 tickets that have one, 68.1 percent against 47.6, and the shortest sample still wins 965 tickets.'),
 ('seeded-short-share', 'evaluation', M, 'test_per_token_a_sample_of_few_tokens_still_wins_more_often_than_its_share',
  'Samples of six tokens or fewer are 25.9 percent of all samples and 44.3 percent of the picks per token: a mean of few numbers is more a matter of luck.'),
 ('seeded-stub-likelihood', 'evaluation', M, 'test_the_rule_does_less_when_a_stub_is_more_likely_per_token_than_an_answer',
  'When the tokens of a stub are more likely than those of an answer, per token keeps an answer in 1,013 of 1,870 tickets and the total in 837; when they are less likely, in 1,548 and 993.'),
 ('seeded-more-samples', 'failure', M, 'test_more_samples_for_a_ticket_make_the_total_worse',
  'With eight samples a ticket the total keeps an answer in 547 of 1,990 tickets and a pick has 4.7 tokens; per token it is 1,095.'),
 ('seeded-practice', 'evaluation', M, 'test_leaving_out_samples_under_five_tokens_keeps_an_answer_in_1579_tickets_and_a_ramble_in_80',
  'With samples under five tokens left out, an answer is kept in 1,579 of 1,870 tickets; a ramble is kept 80 times against 17, and in 23 tickets every answer was among the samples left out.'),
 ('seeded-penalty', 'evaluation', M, 'test_a_length_penalty_with_a_power_above_one_keeps_more_answers_until_the_rambles_win',
  'The total divided by the number of tokens raised to a power keeps an answer in 891, 968, 1,273, 1,466, 1,651 and 1,647 tickets for powers of 0, 0.5, 1, 1.2, 1.5 and 2, and at 2 a ramble 300 times.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the total keeps an answer in 901 of 1,894 tickets and the shortest sample 1,728 times; per token it is 1,303 and 982.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'compare-teacher-samples-by-log-probability-per-token',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a model that writes replies to support tickets. For each ticket the teacher writes three samples, and the pipeline keeps the one that the teacher itself found most likely as the target for the student. The job that shipped compared the samples by their total log probability. A log probability is never above 0, so every token more lowers the total: a short sample nearly always won, and the student learned to write Thanks. and Sorry.',
  'request': 'A worked Python example of one action: compare teacher samples of different lengths by their log probability per token, the total divided by the number of tokens, and never keep a sample with no tokens. With what shipped beside it, the exact output for three tickets, and one practice variation that leaves samples that are too short out of the choice.',
  'inputs': [
   'TICKETS, written inline in solution.py: three tickets with three samples each, a sample being a text and the log probability of each of its tokens',
   'The numbers are made up: each of the first two tickets has a sample of two tokens whose total is the highest of its ticket',
   'No files and no network: a ticket is a list of samples',
  ],
  'outputs': [
   'total returns the sum over the tokens of a sample; per_token the sum divided by the number of tokens, and minus infinity for a sample with no tokens; kept the sample with the highest score for each ticket, for any function of a sample; shortest_kept in how many tickets the pick is as short as the shortest sample',
   'python solution.py prints the samples of the first ticket as a table, the sample that each way keeps for every ticket, how often that sample is the shortest of its ticket, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the sample that is kept for each of three tickets when samples under five tokens are left out, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Of samples that are level the first is kept; a sample with no tokens is never kept with the rule; the tickets and their samples are not changed',
   'What shipped is in the file as total, on the same tickets, and both ways run through the same function kept',
   'Ordinary Python only: a tuple taken apart, sum and len, not for an empty list, -math.inf, max and min with a function as the key, a function passed by its name, zip with strict=True, enumerate with start=1, a width and decimals in an f-string, math.exp, math.isclose, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: by the total the shortest sample of its ticket is kept 2 times of 3, and per token 0 times of 3',
   'For seeded lists a token more always lowers the total, and a text written twice over has the same log probability per token',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded tickets the total keeps an answer in 891 of the 1,870 tickets that have one and the rule in 1,273; the limits are measured too: short samples still win more than their share per token, and the rule does less when the tokens of a stub are more likely than those of an answer',
  ],
 },
 'python': {'package': 'per_token', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/samples.json', 'description': 'The samples of the three tickets exactly as the file defines them, each a text and the log probability of each token, and the tickets and the least number of tokens of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('samples.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every sample its tokens, its total and its log probability per token, kept to nine digits, the sample that each way keeps for each ticket, how often it is the shortest, and what both versions of the practice variation keep, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/PerTokenViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Nine samples come in, three for each ticket, each with a column for every token: the higher the column, the less likely the teacher found the token. The total of each sample appears, and the word kept in red at the highest total of each ticket: twice that is a text of two tokens. Then the log probability per token appears, and the word kept in green at the highest of each ticket: the whole answers. A line says what a number per token means, amber marks the samples that the practice variation leaves out of the choice, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/perTokenModel.js, a JavaScript port of total, per_token, tokens, kept, and shortest_kept, and of both versions of long_enough of the practice variation, that really computes on python/fixtures/samples.json. tests/compare-teacher-samples-by-log-probability-per-token-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded samples, and checks what is drawn at every sampled moment.',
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
