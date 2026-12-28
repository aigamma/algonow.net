"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_slices_with_the_questions_that_the_new_model_lost_and_won',
  'Eight slices, each with two counts; in each slice between 11 and 17 questions changed, 67 lost and 35 won in all, and the bar is 0.05.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'math.comb counts the ways to choose and refuses a negative number; range with two ends stops before the second; a slash between whole numbers gives a number with a fraction; a pair inside a pair is taken apart in the line of a loop; sorted with the get of a dictionary as its key gives the names in the order of their values, and equal values keep their order; an empty dictionary counts as false.'),
 ('chance', 'correctness', L, 'test_chance_is_the_share_of_the_ways_with_at_least_so_many_losses',
  'chance gives 154 / 131072 for billing and 1 / 8 for three losses in three; for 300 seeded pairs of counts it is the fraction that a second calculation in whole numbers gives, and for every pair up to six it is the share of all ways the questions could have fallen, counted one by one.'),
 ('chance-order', 'correctness', L, 'test_chance_falls_as_the_losses_grow_and_adds_up_to_one_with_its_mirror',
  'With twelve changed questions every loss more makes the chance smaller; the chance of at least so many losses and the chance of fewer add up to exactly one, for the lesson and for 200 seeded pairs.'),
 ('chance-refuses', 'failure', L, 'test_chance_refuses_a_negative_count',
  'A negative number of losses or of wins raises ValueError with a message, and a count with a fraction raises TypeError.'),
 ('chances', 'correctness', L, 'test_chances_gives_each_slice_its_chance_by_its_name',
  'chances gives a new dictionary with the chance of each slice under its name, in the order of the slices, and leaves the slices as they were.'),
 ('flagged', 'correctness', L, 'test_flagged_gives_the_slices_at_or_under_the_bar_the_smallest_first',
  'flagged gives the names whose chance is at most the bar, from the smallest chance on, with equal chances in the order of the dictionary; a chance that is the bar is flagged.'),
 ('shipped', 'failure', L, 'test_as_shipped_three_of_eight_slices_are_flagged_each_held_to_five_in_a_hundred',
  'Held to 0.05 by itself each, billing, login and account are flagged, with chances of 0.0012, 0.0065 and 0.0327; shipping with 0.073 is not.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_one_of_eight_slices_is_flagged_each_held_to_five_in_a_hundred_over_eight',
  'Held to 0.05 / 8 = 0.00625 each, billing alone is flagged, and login misses the bar by 0.00022; for 300 seeded lists the rule flags what a second calculation in whole numbers flags, and never a slice that is not flagged by itself.'),
 ('bars-add-up', 'evaluation', L, 'test_eight_bars_of_the_rule_add_up_to_five_in_a_hundred_and_eight_bars_as_shipped_to_forty',
  'Eight bars of 0.05 / 8 add up to 0.05, and eight bars of 0.05 to 0.4; eight checks that are each wrong one time in twenty and have nothing to do with each other are wrong at least once in 0.3366 of the cases.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the slices and the chances as they were, and every call gives a list of its own.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about what in_turn flags, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_flags_as_the_worked_example_flags',
  'The practice file has the slices of the worked example in their order; as shipped its in_turn flags billing alone, and for 300 seeded inputs both practice files work chances out as the worked example does, refuse what it refuses in the same words, and the practice file as shipped flags what the rule flags.'),
 ('starter-catches-no-stop', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_stop_at_the_first_slice_over_its_bar',
  'A version that gives every slice the bar of its place and does not stop at the first slice over its bar is reported by the second check.'),
 ('starter-catches-wrong-bars', 'failure', L, 'test_starter_check_catches_a_version_whose_first_bar_is_too_loose_and_one_whose_bars_get_stricter',
  'A version whose bars are one step too loose, and one whose bars get stricter with every flag, are each reported by the third check.'),
 ('starter-catches-order', 'failure', L, 'test_starter_check_catches_a_version_that_goes_in_the_order_of_the_dictionary',
  'A version that takes the slices in the order of the dictionary is reported by the fourth check.'),
 ('starter-catches-one-step', 'failure', L, 'test_starter_check_catches_a_version_that_loosens_the_bar_once_and_not_again',
  'A version that loosens the bar after the first flag and not again is reported by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, one that counts the places, one without a break, and one with a while loop, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: flagged in turn: billing, login.'),
 ('answer-in-turn', 'evaluation', L, 'test_answer_flags_in_turn_each_slice_held_to_five_in_a_hundred_over_the_slices_still_open',
  'The answer flags billing at 0.05 / 8 and login at 0.05 / 7, and account at 0.05 / 6 ends it; for 300 seeded lists it flags what a second calculation in whole numbers flags, never fewer slices than the rule and never one that is not flagged by itself, and in 46 of them more than the rule.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same slices and the same bar.'),
 ('seeded-releases', 'correctness', M, 'test_a_case_has_10000_releases_of_eight_slices_each_in_two_halves_of_150_questions',
  'A case has 10,000 seeded releases of eight slices with 300 questions in two halves; when nothing has changed 36 questions of a slice differ between the models on average, and in a slice with a real drop the new model loses 36 of 300 where it loses 18 in the others.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_releases_are_the_same_every_time_and_another_case_gives_another',
  'The releases are the same every time, and another case or another number of questions gives others.'),
 ('seeded-draw', 'correctness', M, 'test_the_draw_follows_the_exact_chances',
  'The number of lost and won questions is drawn from the exact chances of each number, added up; of 20,000 draws no count is farther from its exact share than chance allows.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_a_release_that_changes_nothing_gets_a_flag_one_time_in_four',
  'With every slice held to 0.05 by itself, 2,507 of 10,000 releases that change nothing have a flagged slice.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_it_gets_a_flag_three_times_in_a_hundred',
  'With every slice held to 0.05 / 8, 289 of 10,000 releases that change nothing have a flagged slice, under the 500 that 5 in 100 allow; with 600 questions a slice the two numbers are 2,665 and 342.'),
 ('seeded-power', 'evaluation', M, 'test_the_rule_finds_a_real_drop_less_often_and_twice_the_questions_bring_that_back',
  'With one slice that drops, the check by itself finds it in 7,634 of 10,000 releases and flags a slice without a drop in 2,358; the rule finds it in 4,359 and flags a slice without one in 266; with 600 questions a slice the rule finds it in 8,190.'),
 ('seeded-second-calculation', 'correctness', M, 'test_a_second_calculation_in_whole_numbers_agrees',
  'A second calculation in whole numbers gives the same counts for every slice alone, all together and in turn, in three cases.'),
 ('seeded-in-turn', 'evaluation', M, 'test_in_turn_a_few_more_drops_are_found_when_several_slices_drop',
  'With three slices that drop, all together 12,988 of 30,000 real drops are found and in turn 13,570, with a slice without a drop flagged in 204 and in 258 releases; with one drop the two find 4,359 and 4,363, and with no change the same 289 releases have a flag.'),
 ('seeded-by-share', 'evaluation', M, 'test_by_the_share_of_false_flags_more_drops_are_found_and_more_slices_without_one_are_flagged',
  'A rule that bounds the share of the flags that are false finds 16,330 of the 30,000 drops and flags a slice without a drop in 556 releases, where the flags in turn do so in 258.'),
 ('seeded-halves', 'evaluation', M, 'test_a_flag_that_has_to_come_again_on_a_second_half_finds_half_as_many_drops_as_the_rule',
  'With each slice cut in two halves and a flag only when both halves are under 0.05, the drop is found in 2,249 of 10,000 releases where the rule finds it in 4,359, and a release that changes nothing has a flag in 82.'),
 ('seeded-whole-set', 'failure', M, 'test_one_check_of_the_whole_test_set_misses_a_drop_when_the_other_slices_gain',
  'One check of all 2,400 questions is under 0.05 in 430 of 10,000 releases that change nothing and in 2,522 when one slice drops, and names no slice; when the other seven slices gain a little it is under 0.05 in 10, where the rule finds the drop in 4,405.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'The eight chances as they are printed, the slices that are flagged each way and in turn, the three bars 0.00625, 0.00714 and 0.00833, and the 154 ways of 131,072 of the billing slice.'),
 ('slices-fixture', 'correctness', M, 'test_slices_fixture_is_the_lesson_input',
  'python/fixtures/slices.json is the eight slices and the bar of the worked example, and the practice files have the same.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the slices from the smallest chance on with their counts, their chances and whether each is flagged by itself and with the rule; the two bars; and the practice variation with the slices flagged in turn, the bar of each and the slice that ends it.'),
 ('checking-fixture', 'correctness', M, 'test_checking_fixture_is_what_the_lesson_files_give_for_other_counts_and_chances',
  'python/fixtures/checking.json holds what the lesson files give for 177 pairs of counts, with the way Python prints each chance, for 85 lists of chances at several bars, and for counts that are refused; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'hold-each-slice-to-a-stricter-bar-when-you-check-many',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'The release gate of Orbit compares a new model with the old one on a test set that is cut into eight slices, one for each kind of support ticket. For every slice it asks how likely so many lost questions would be if nothing had changed, and it flags the slice when that chance is at most 5%. Eight such checks are eight chances to be wrong: a release that changes nothing gets a flag far more often than one time in twenty, and the gate is soon ignored.',
  'request': 'A worked Python example of one action: hold each slice to 5% divided by the number of slices, so that the 5% is for all the checks of a release together. With the check of every slice by itself that shipped beside it on the same eight slices, the exact output, and one practice variation in which the slices are taken in turn and each is held to 5% divided by the number of slices still open.',
  'inputs': [
   'SLICES, written inline in solution.py: eight slices, each with the number of questions that only the old model got right (lost) and that only the new model got right (won)',
   'ALPHA: the 0.05 of the gate',
   'No files and no network: a slice is a name with two whole numbers',
  ],
  'outputs': [
   'chance returns how likely at least so many losses are among the changed questions if a loss and a win were equally likely; chances returns that for every slice by name; flagged returns the names at or under a bar, the smallest chance first; each_alone and all_together return the flagged names as shipped and with the rule',
   'python solution.py prints for each slice its counts, its chance and whether it is flagged each way, then how many slices are flagged as shipped and with the rule and the bar of the rule, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the slices that are flagged in turn with the bar of each, the slice that ends it, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A negative count stops with ValueError; a chance that is the bar is flagged; no slice gives no flag and no division by zero; the slices and the chances that are handed in are not changed by the functions',
   'What shipped is in the file as each_alone, and is run on the same slices',
   'Ordinary Python only: math.comb in a loop, range with two ends, a power and a division of whole numbers, raise with a message, a pair inside a pair taken apart in a for line, a dictionary filled in a loop, sorted with the get of a dictionary as its key, a default argument, an empty dictionary as false, a choice between two values in one line, widths and places in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 3 of 8 slices are flagged, and with the rule 1 of 8, each held to 0.05 / 8 = 0.00625',
   'chance is the fraction of a second calculation in whole numbers for 300 seeded pairs of counts and the share of all ways counted one by one for small ones, and the flags are those of a second calculation for 300 seeded lists',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'Of 10,000 seeded releases that change nothing, 2,507 have a flagged slice as shipped and 289 with the rule; a real drop in one slice is found in 7,634 and in 4,359, and in 8,190 with the rule and twice the questions; the rivals are measured too: the slices in turn, a rule for the share of false flags, a flag confirmed on a second half, and one check of the whole test set',
  ],
 },
 'python': {'package': 'stricter_bar', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/slices.json', 'description': 'The eight slices exactly as the file defines them, with the 0.05 of the gate; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('slices.json')},
  {'path': 'python/fixtures/checking.json', 'description': 'What the lesson files give for 177 pairs of counts, with the way Python prints each chance, for lists of chances made by hand and seeded ones at several bars, each flagged by itself, all together and in turn by both versions of the practice variation, and for counts that are refused; the test of the animation holds its port of the functions against this file.', 'sha256': sha('checking.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The slices from the smallest chance on with their counts, their chances and whether each is flagged by itself and with the rule; the two bars; then the practice variation with the slices that are flagged in turn, the bar of each and the slice that ends it, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StricterBarViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each slice has a line, from the smallest chance on: its name, its lost and won questions, the chance of so many losses, and a bar that is longer the smaller that chance is. In red, as shipped, a line stands where a chance of 0.05 reaches, and the three bars that reach it are flagged. In green, the rule: a second line stands where 0.05 / 8 reaches, and only the bar of billing gets there. Amber shows the practice variation, with a tick on each line for the bar that the slice is held to in turn, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/stricterBarModel.js, a JavaScript port of chance, chances, flagged, each_alone and all_together, and of the in_turn of both practice files, that really works the chances of python/fixtures/slices.json out. tests/hold-each-slice-to-a-stricter-bar-when-you-check-many-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/checking.json for other counts and chances, and checks what is drawn at every sampled moment.',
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
