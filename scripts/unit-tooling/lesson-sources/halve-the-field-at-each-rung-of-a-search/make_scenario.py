"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/halve-the-field-at-each-rung-of-a-search')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_trials_with_a_loss_after_each_of_eight_epochs',
  'Eight trials numbered 1 to 8, each with a loss of three places after each of 8 epochs. Trial 7 leads after 1 epoch and is third at the end; trial 6 ends lowest and trial 5 second; trials 5 and 7 report the same loss after 6 epochs.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'Pairs are sorted by their first part and then by their second; a dictionary gives its names in the order they were written; whole-number division rounds down; a slice of a list is a new list; an index of minus 1 is the last entry; and a loss that is not a number is not equal to itself and neither below nor above any number.'),
 ('ranked', 'correctness', L, 'test_ranked_orders_a_field_by_the_loss_after_an_epoch_and_ties_by_the_number_of_the_trial',
  'ranked gives the trials of a field with the lowest loss first and the lower number first on a tie, in whatever order the field was given, and only the trials of the field; for 200 seeded fields it is the order that a sort by loss and number gives.'),
 ('ranked-refuses', 'failure', L, 'test_ranked_refuses_a_trial_that_is_not_in_the_table_and_an_epoch_that_no_row_has',
  'A trial that is not in the table raises KeyError and an epoch that a row does not have IndexError; an epoch of 0 reads the last loss, which is why the search refuses a first rung of 0.'),
 ('first-epoch', 'correctness', L, 'test_first_epoch_ranks_once_and_lets_the_leader_run_to_the_end',
  'first_epoch ranks every trial after 1 epoch and lets the leader run to the end: 8 + 7 = 15 epochs on the table of the lesson; an empty table raises IndexError.'),
 ('halving', 'correctness', L, 'test_halving_keeps_the_better_half_at_each_rung_and_doubles_the_epochs',
  'halving ranks 8 trials after 1 epoch, 4 after 2, 2 after 4 and 1 after 8, and pays 20 epochs; of 5 trials 2 go on and of 3 trials 1; the last rung is the last epoch also when the doubling would pass it; and a field of 1 runs on alone.'),
 ('halving-cost', 'correctness', L, 'test_halving_pays_only_for_the_epochs_that_a_trial_runs',
  'For 300 seeded tables the winner, the epochs paid and the epoch each trial reached are what a second way gives, which counts for every trial how many are ahead of it; the rungs double up to the last epoch, and each field is the better half of the one before.'),
 ('halving-refuses', 'failure', L, 'test_halving_refuses_a_first_rung_that_is_not_between_1_and_the_last_epoch',
  'A first rung of 0, below 0 or after the last epoch raises ValueError with its message; an empty table and a last epoch that the rows do not have raise IndexError; a first rung at the last epoch is every trial to the end.'),
 ('halving-later', 'correctness', L, 'test_halving_with_a_later_first_rung_and_with_fields_that_are_not_a_power_of_two',
  'With the first rung after 2 epochs the search pays 32 epochs, and after 3 epochs its rungs are 3, 6 and 8, where a tie is decided by the number of the trial; the better half is rounded down, and 1 trial at least goes on.'),
 ('stops-told', 'correctness', L, 'test_stops_and_told_say_how_far_each_trial_ran',
  'stops gives for each trial the last rung at which it was ranked, and told names the winner and the epoch after which every other trial stopped; a trial that was never ranked raises KeyError.'),
 ('shipped', 'failure', L, 'test_as_shipped_the_leader_after_one_epoch_wins_and_ends_third',
  'As shipped trial 7 leads after 1 epoch by 0.008 and runs on alone for 15 epochs in all; it ends at 0.379, third of the eight and 0.034 above the lowest loss.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_the_trial_with_the_lowest_loss_at_the_end_wins_for_20_epochs',
  'With the rule the winner is trial 6, the trial with the lowest loss at the end, for 20 of the 64 epochs; trial 5, which would have ended second, was last of four after 2 epochs and stopped there.'),
 ('rule-can-miss', 'failure', L, 'test_the_rule_can_stop_the_trial_that_would_have_won',
  'A trial that is last after 1 epoch and has the lowest loss at the end is stopped at the first rung; with the first rung after 2 epochs it goes on and wins.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the table and a field that is handed in as they were, and every rung keeps the field that was ranked at it.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about losses of 0.4, nan and 0.5, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_names_the_trial_without_a_number_the_winner',
  'The practice table is that of the worked example but for trial 8, which leads after 1 epoch and reports no number from then on; as shipped it stays at the head of the field at every rung and wins the search; and both practice files search as the worked example does on tables in which every loss is a number.'),
 ('starter-catches-comparison', 'failure', L, 'test_starter_check_catches_a_version_that_compares_the_loss_with_nan',
  'Four versions that compare the loss with nan, by equality or by identity, rank it as shipped and are reported by the first check.'),
 ('starter-catches-first', 'failure', L, 'test_starter_check_catches_a_version_that_ranks_a_loss_that_is_not_a_number_first',
  'Two versions that rank a loss that is not a number by 0 or by minus infinity put it first and are reported by the first check.'),
 ('starter-catches-only-nan', 'failure', L, 'test_starter_check_catches_a_version_that_ranks_only_by_whether_the_loss_is_a_number',
  'A version that ranks only by whether the loss is a number loses the order of the numbers and is reported by the second check.'),
 ('starter-catches-large', 'failure', L, 'test_starter_check_catches_a_version_that_puts_a_large_number_in_the_place_of_nan',
  'Three versions that put a large number in the place of nan rank it before a loss that is larger still and are reported by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Five versions written another way, among them one that ranks by a pair and one that asks whether the loss is equal to itself, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: the winner is trial 6, with a loss of 0.345, for 20 epochs.'),
 ('answer-ranks-last', 'evaluation', L, 'test_answer_ranks_a_loss_that_is_not_a_number_behind_every_number',
  'With the answer a loss that is not a number is ranked by infinity and every other loss by itself; trial 8 is last of four after 2 epochs and stops there; and for 300 seeded fields every loss that is a number comes before those that are not, in order.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same table and the same search.'),
 ('world-table', 'correctness', M, 'test_the_table_of_the_lesson_is_the_bowl_of_the_world_read_with_seeded_noise',
  'The table that the lesson files hold is the first bowl of the made-up world with the eight learning rates, read with the noise of one seed and rounded to three places.'),
 ('world-curves', 'correctness', M, 'test_the_curves_of_the_world_are_those_of_gradient_descent_on_the_bowl',
  'The loss after an epoch that the world gives by a formula is what gradient descent gives step by step on the same bowl, to ten places.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_searches_are_the_same_every_time_and_another_seed_gives_others',
  'The 1,000 seeded searches are the same every time, each with eight trials and 8 epochs, and another seed gives others.'),
 ('world-fast-start', 'correctness', M, 'test_in_the_world_the_trial_that_leads_after_one_epoch_has_a_higher_rate_than_the_one_that_ends_lowest',
  'Without the noise the leader after 1 epoch is trial 7 in 646 of 1,000 searches and the lowest loss at the end is that of trial 5 or 6 in 867; the leader ends lowest in 19 searches and has a higher rate than the trial that does in the other 981.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_leader_after_one_epoch_is_seldom_the_trial_that_ends_lowest',
  'The leader after 1 epoch is the trial with the lowest loss at the end in 31 of 1,000 searches and ends 0.042 above that loss on average, for 15 epochs.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_pick_ends_four_times_closer_to_the_lowest_loss_for_five_epochs_more',
  'The rule picks the trial with the lowest loss at the end in 342 of 1,000 searches and ends 0.009 above it on average, for 20 epochs; it stops that trial after 1 epoch in 100 searches, after 2 in 501 and after 4 in 57; another seed gives 319 and 0.009.'),
 ('seeded-later-rung', 'evaluation', M, 'test_a_first_rung_after_two_epochs_does_as_well_as_every_trial_to_the_end_for_half_the_epochs',
  'With the first rung after 2 epochs the pick is the best trial in 749 of 1,000 searches and ends 0.0015 above the lowest loss, for 32 epochs; every trial to the end gives 769 and 0.0014 for 64.'),
 ('seeded-three-in-full', 'evaluation', M, 'test_three_trials_in_full_do_as_well_as_the_rule_for_four_epochs_more',
  'Three of the eight rates, a power of ten apart, each to the end: 24 epochs, the best trial of the eight in 451 of 1,000 searches, and 0.008 above the lowest loss on average.'),
 ('seeded-median-rule', 'evaluation', M, 'test_the_median_rule_ends_closer_than_the_rule_for_nearly_twice_the_epochs',
  'The median stopping rule, with trials one after another, pays 37 epochs a search on average and ends 0.005 above the lowest loss.'),
 ('seeded-random-rates', 'evaluation', M, 'test_with_rates_drawn_at_random_the_rule_ends_closer_than_three_trials_in_full',
  'With eight rates drawn at random the leader after 1 epoch ends 0.036 above the lowest loss, the rule 0.012, three trials in full 0.020, the rule with its first rung after 2 epochs 0.004, and every trial to the end 0.0016.'),
 ('seeded-second-calculation', 'correctness', M, 'test_a_second_way_to_work_out_the_search_agrees_on_every_seeded_search',
  'On all 2,000 seeded tables, with the first rung after 1 and after 2 epochs, the winner, the epochs paid and the epoch each trial reached are what the second way gives.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_with_the_answer_a_trial_without_a_number_never_wins_a_seeded_search',
  'With trial 8 made to lead after 1 epoch and to report no number after it, the answer ranks it last at the second rung of every one of 1,000 searches, and it wins none.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'The 15, 20, 32 and 64 epochs; the losses at the end of trials 7, 6 and 5; the fields of 8, 4, 2 and 1 and what each rung costs; the winners of the practice variation; the eight learning rates and the losses that the table of the page names.'),
 ('losses-fixture', 'correctness', M, 'test_losses_fixture_is_the_lesson_input',
  'python/fixtures/losses.json is the table of the worked example and that of the practice files, with a loss that is not a number written null.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each trial its losses and the epoch after which each search stops it; the winner, the epochs and the rungs as shipped and with the rule; what every trial to the end gives; and the rungs of the practice answer.'),
 ('searches-fixture', 'correctness', M, 'test_searches_fixture_is_what_the_lesson_files_give_for_other_tables',
  'python/fixtures/searches.json holds what the lesson files give for 7 tables made by hand under 37 settings, for 5 tables with losses that are not a number, and for inputs that are refused; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'halve-the-field-at-each-rung-of-a-search',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit searches the learning rate of a fine-tune over eight settings. A run to the end takes 8 epochs and eight of them 64, so the search that shipped ran every setting for 1 epoch and let the one with the lowest loss run on alone. The setting that leads after 1 epoch is the one with the fastest start, a large learning rate, and here it ended third: two settings that started more slowly passed it later.',
  'request': 'A worked Python example of one action: rank the field of trials at rungs after 1, 2, 4 and 8 epochs and let the better half go on at each, so that a trial is ranked several times before it wins and no rung costs more than the first. With the search that shipped, the leader after 1 epoch, beside it on the same table of losses, the exact output, and one practice variation in which a loss that is not a number is ranked behind every number.',
  'inputs': [
   'LOSSES, written inline in solution.py: for each of eight trials the loss that it reports after each of 8 epochs; trial 1 has the lowest learning rate of the search and trial 8 the highest',
   'EPOCHS: the 8 epochs of a full run',
   'No files, no network and no training: the table stands in for the training, and a search reads only the losses that it pays for',
  ],
  'outputs': [
   'ranked returns the trials of a field in the order of their loss after an epoch; first_epoch returns the search as shipped and halving the search of the rule, each as the winner, the epochs paid for and the rungs; stops returns the epoch after which each trial stopped, and told puts that into words',
   'python solution.py prints for each trial its loss after 1, 2, 4 and 8 epochs and how far each search lets it run, then the epochs, the winner and its loss at the end as shipped, with the rule and for every trial to the end, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the field as it is ranked at each rung, the winner with its loss and the epochs, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A first rung that is not between epoch 1 and the last epoch stops with ValueError; a trial that is not in the table stops with KeyError, and an empty table or an epoch that a row does not have with IndexError; the table that is handed in is not changed by the functions',
   'What shipped is in the file as first_epoch, and is run on the same table',
   'Ordinary Python only: a list of pairs sorted by its first part and then by its second, a pair taken apart in a for line, a slice of the better half with whole-number division, a comparison that asks two things at once, raise with a message, a while loop that ends from inside, min and max, three values returned and taken apart, a dictionary written in a loop inside a loop, default arguments, widths and places in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the winner is trial 7 for 15 epochs and ends at 0.379, and with the rule trial 6 for 20 epochs, which ends at 0.345, the lowest loss of the eight',
   'For 300 seeded tables the winner, the epochs paid for and the epoch each trial reached are what a second way to work the search out gives, and the same holds on all 2,000 tables of the measurement',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for ten wrong versions; five versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 1,000 seeded searches over made-up learning curves the pick of the leader after 1 epoch ends 0.042 above the lowest loss and the pick of the rule 0.009, for 20 epochs in place of 15; the rivals are measured too: the first rung after 2 epochs, every trial to the end, three settings in full, and the median stopping rule',
  ],
 },
 'python': {'package': 'rung_halving', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/losses.json', 'description': 'The 8 epochs of a full run, the table of the worked example exactly as the file defines it, and the table of the practice variation with a loss that is not a number written null; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('losses.json')},
  {'path': 'python/fixtures/searches.json', 'description': 'What the lesson files give for 7 tables made by hand under 37 settings of the first rung and the last epoch: the search as shipped and with the rule, where each trial stops, what is told of it and the ranking after every epoch; for 5 tables with losses that are not a number the ranking and the search of the practice answer; and what is refused; the test of the animation holds its port of the functions against this file.', 'sha256': sha('searches.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the eight trials its losses and the epoch after which each search stops it; the winner, the epochs paid for and the rungs as shipped and with the rule; what a run of every trial to the end gives; then the rungs, the winner and the epochs of the practice answer, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/HalvingViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each trial has a line: its number and its loss after 1 epoch. In red, as shipped, the leader after 1 epoch is the winner, with a red box, and the others stop. Then every trial is run to the end: the losses after 2, 4 and 8 epochs come in dim, and the leader ends third. In green, the rule: at each rung the better half goes on, the losses that a rung ranks by turn bright, and the winner gets a green box. Two lines give what the rule pays and what a run of every trial to the end costs. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/halvingModel.js, a JavaScript port of ranked, first_epoch, halving, stops and told, and of the sort_value of the practice answer, that really runs both searches on python/fixtures/losses.json. tests/halve-the-field-at-each-rung-of-a-search-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/searches.json for other tables, and checks what is drawn at every sampled moment.',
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
