"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-the-best-checkpoints-not-the-latest')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_checkpoints_whose_loss_falls_and_then_rises',
  'The input is ten checkpoints at steps 1000 to 10000 with ten different losses: the loss falls until step 4000, where it is 1.07, and rises from there; there is room for three.'),
 ('slices-and-sort', 'correctness', L, 'test_a_slice_from_the_end_and_a_sort_by_loss_and_then_step',
  'A slice from minus three is the last three entries, or all of two; a slice from minus zero is the whole list and a slice to minus one leaves out the last entry; a sort by loss and then step puts the earlier of two equal losses first; a slice past the end is the whole list; and sorted makes an ordered list of a set.'),
 ('shipped-latest', 'failure', L, 'test_what_shipped_keeps_the_latest_whatever_their_loss',
  'kept_shipped returns the steps of the latest checkpoints, 8000, 9000 and 10000 for the whole run, for every prefix of the run and five values of keep, and the same when every loss is turned upside down: the loss is never looked at.'),
 ('rule-lowest-and-latest', 'correctness', L, 'test_the_rule_keeps_the_lowest_losses_and_the_latest',
  'kept returns steps 4000, 5000, 6000 and 10000 for the whole run with room for three, counts a latest checkpoint that is also one of the best once, returns nothing for no checkpoints, and for every prefix of the run and five values of keep equals steps found another way, by taking the lowest loss again and again.'),
 ('steps-in-order', 'correctness', L, 'test_the_steps_come_back_in_order_and_each_one_once',
  'The steps come back in rising order whatever order the best were found in, for steps that a set would hand out in another order, and the last entry of the list is the latest checkpoint.'),
 ('equal-losses', 'correctness', L, 'test_of_two_equal_losses_the_earlier_checkpoint_is_kept',
  'Of two equal losses the earlier checkpoint is kept, for four values of keep against the steps found by taking, and when every loss is the same the earliest checkpoints stay.'),
 ('keep-below-one', 'failure', L, 'test_a_keep_below_one_is_refused_and_what_shipped_keeps_everything_for_zero',
  'kept raises ValueError naming the value for a keep of 0, -1 and -3, also when nothing is saved, and accepts 1; kept_shipped with a keep of 0 returns every step, because a slice from minus zero is the whole list.'),
 ('run-history', 'correctness', L, 'test_run_saves_one_after_another_and_deletes_after_every_save',
  'run returns the steps on disk after each of the ten saves under both rules: the same for the first six saves, and from step 7000 on 5000 6000 7000 and so on as shipped against 4000 5000 6000 and the latest with the rule; an empty run gives an empty history.'),
 ('rule-sees-the-disk', 'correctness', L, 'test_a_rule_is_given_only_what_is_still_on_disk',
  'A rule that writes down what it is given sees what was kept after the save before and the new checkpoint, never more than five files, and the history never has more than four steps with the rule and three as shipped.'),
 ('never-misses', 'correctness', L, 'test_the_rule_never_misses_a_checkpoint_that_it_deleted',
  'For five values of keep, saving and deleting one by one leaves after every save the steps that kept returns for every checkpoint saved so far; for a loss that only rises the first three checkpoints and the latest stay.'),
 ('best-deleted-at-7000', 'failure', L, 'test_as_shipped_the_best_checkpoint_is_deleted_at_step_7000',
  'As shipped step 4000 is on disk after the saves at steps 4000 to 6000 and gone from step 7000 on, and the lowest loss on disk goes from 1.07 back up to 1.31; with the rule step 4000 stays to the end; the latest checkpoint is on disk after every save either way.'),
 ('lowest', 'correctness', L, 'test_lowest_finds_the_lowest_loss_among_the_steps_it_is_given',
  'lowest returns the checkpoint with the lowest loss among the steps it is given, a list or a set, the earlier one of two equal losses, the checkpoint itself and not a copy, and None when no step is given or none was saved.'),
 ('any-rule', 'correctness', L, 'test_run_takes_any_rule',
  'run takes any function as a rule and hands the keep on to it: a rule that keeps the first checkpoint only, one that deletes nothing, and one that deletes everything; shown joins steps with spaces.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the checkpoints, every call returns a new list, and run deletes from its own list, never from the one it was given.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says step 4000 has no loss to be ranked by and shows the five steps it kept, and writes nothing to stderr.'),
 ('starter-catches-nan-comparison', 'failure', L, 'test_starter_check_catches_a_version_that_compares_a_loss_with_nan',
  'A version that compares a loss with a value that is not a number filters nothing, because every loss differs from such a value, and is caught by the first check.'),
 ('starter-catches-ranked-last', 'failure', L, 'test_starter_check_catches_a_version_that_ranks_a_failed_evaluation_last',
  'A version that ranks an evaluation that failed last, in place of leaving it out, keeps it when there is room, and is caught by the first check.'),
 ('starter-catches-highest', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_highest_losses',
  'A version that keeps the highest usable losses is caught by the second check.'),
 ('starter-catches-latest-dropped', 'failure', L, 'test_starter_check_catches_a_version_that_drops_the_latest_one_when_its_evaluation_failed',
  'A version that hands only the usable checkpoints to the worked function drops a latest checkpoint whose evaluation failed, and is caught by the fourth check.'),
 ('starter-catches-latest-usable', 'failure', L, 'test_starter_check_catches_a_version_that_also_keeps_the_latest_usable_one',
  'A version that keeps the latest usable checkpoint beside the latest one keeps a file too many after the evaluation that failed, and is caught by the fourth check.'),
 ('starter-catches-reads-the-run', 'failure', L, 'test_starter_check_catches_a_version_that_reads_the_run_and_not_what_it_is_given',
  'A version that reads the whole run in place of the checkpoints it is given is caught by the fourth check, at the first save.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_that_tests_whether_a_loss_equals_itself_also_prints_the_expected_output',
  'A version written another way, which tests whether a loss equals itself, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('not-a-number', 'failure', L, 'test_a_loss_that_is_not_a_number_is_neither_below_nor_above_any_other',
  'A loss that is not a number is neither below, above, nor equal to any value, itself included; min of the same three values gives 0.9 in one order and no number in another; in some order of the practice run a plain sort does not put the two lowest losses first; and an infinite loss is a number that is ranked last.'),
 ('answer-usable-only', 'correctness', L, 'test_answer_ranks_only_the_checkpoints_whose_loss_is_a_number',
  'The answer keeps steps 2000, 3000 and 5000 with room for two and the four usable checkpoints with room for five, keeps a latest checkpoint whose evaluation failed and nothing else when none worked, equals the steps found by taking for every prefix and in every order of the run, equals the worked function when every loss is a number, and refuses a keep below one.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s kept and shown unchanged.'),
 ('checkpoints-fixture', 'correctness', L, 'test_checkpoints_fixture_is_the_lesson_input',
  'checkpoints.json, which the animation runs on, holds exactly the room on disk and the checkpoints that solution.py defines, and the run of the practice variation with null for its one loss that is not a number.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the checkpoints, the steps on disk after every save as shipped and with the rule, the best checkpoint of the run and the best one left either way, the save at which the rules part, and the result of the practice variation.'),
 ('random-runs', 'correctness', M, 'test_random_runs_keep_the_best_of_everything_saved_and_the_latest',
  'For two thousand seeded random runs, 1,504 of them with two equal losses, the steps on disk after every save equal the best by taking of everything saved so far and the latest, and what shipped equals the latest steps; 1,402 of the 1,876 runs with a checkpoint end with other files on disk.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_never_ranks_an_evaluation_that_failed',
  'For two thousand seeded random runs, 1,346 of them with an evaluation that failed, the practice answer keeps after every save the best usable checkpoints by taking and the latest, and saving and deleting one by one leaves the same files as with every checkpoint at hand.'),
 ('simulated-runs', 'evaluation', M, 'test_the_simulated_runs_turn_between_evaluations_5_and_16',
  'The 1,000 simulated runs have twenty evaluations each; their real loss is lowest between the fifth and the sixteenth evaluation, 10.69 on average, never at one of the last three; the measured loss is lowest at that same evaluation in 447 runs; and the last checkpoint is 0.2422 above the best one in real loss on average.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_best_checkpoint_is_on_disk_at_the_end_of_7_of_1000_runs',
  'As shipped the checkpoint with the lowest measured loss is on disk at the end of 7 of 1,000 runs and the one with the lowest real loss of none, the best one left is 0.1849 of real loss above the best of the run on average, and three files are on disk.'),
 ('simulated-rule', 'evaluation', M, 'test_with_the_rule_it_is_on_disk_at_the_end_of_every_run',
  'With the rule the checkpoint with the lowest measured loss is on disk at the end of all 1,000 runs and the one with the lowest real loss of 838, the best one left is 0.0012 above the best of the run on average, and never more than four files are on disk.'),
 ('simulated-room', 'evaluation', M, 'test_with_room_for_one_the_truly_best_checkpoint_is_kept_in_447_runs',
  'With room for one best checkpoint the truly best one is on disk at the end of 447 runs, with room for two of 678, and with room for five of 968.'),
 ('simulated-more-latest', 'evaluation', M, 'test_more_of_the_latest_checkpoints_do_not_help',
  'With the four latest checkpoints the one with the lowest measured loss is on disk at the end of 19 runs, and with the ten latest of twenty, of 512.'),
 ('simulated-parting', 'evaluation', M, 'test_the_two_rules_part_between_the_sixth_and_the_eighteenth_save',
  'In every simulated run the two rules keep the same files for the first three saves and part somewhere between the sixth and the eighteenth save.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_ten_checkpoints_of_the_lesson_in_numbers',
  'For the ten checkpoints of the lesson the two rules first differ at the seventh save, three files are on disk as shipped and four with the rule from there on, and the run ends with steps 8000, 9000 and 10000 against 4000, 5000, 6000 and 10000.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-the-best-checkpoints-not-the-latest',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s fine-tuning job saves a checkpoint after every evaluation and deletes old ones to save disk. The rule that shipped kept the three latest. The evaluation loss of the run fell until step 4000 and then rose again, as it does when a model starts to overfit, so by the end of the run the best checkpoint had been deleted and what was left to ship was one of the last three.',
  'request': 'A worked Python example of one action: kept(on_disk, keep), which returns the steps of the checkpoints to leave on disk after a save: the keep lowest evaluation losses, the earlier one of two equal ones, and the latest checkpoint for resuming; beside kept_shipped, what shipped, and run, which saves one checkpoint after another and deletes after every save what a rule does not keep; with the exact output for ten checkpoints and one practice variation, kept_usable.',
  'inputs': [
   'CHECKPOINTS, written inline in solution.py: ten checkpoints at steps 1000 to 10000, each with its evaluation loss, which falls to 1.07 at step 4000 and rises to 1.55',
   'KEEP = 3: how many of the best checkpoints the disk has room for',
   'The practice variation has a run of five checkpoints whose fourth evaluation failed and reports a loss that is not a number, and room for two',
  ],
  'outputs': [
   'kept returns the steps to leave on disk in rising order: at most keep of the best and the latest; run returns the steps on disk after every save under the rule it is given',
   'python solution.py prints one line for each save with the step, its loss, the steps on disk as shipped and the steps on disk with the rule, then the lowest loss of the run (1.07 at step 4000), the lowest loss left on disk (1.31 as shipped, 1.07 with the rule), the number of checkpoints on disk at the end (3 and 4), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the five checkpoints of its run, how a loss that is not a number compares, the steps on disk with room for two (2000 3000 5000) and for five (1000 2000 3000 5000), and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A rule is given only the checkpoints that are still on disk, in the order in which they were saved; the steps it returns are in rising order and each one once; the latest checkpoint always stays; a keep below one is refused with ValueError; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two rules can be compared on the same run with the same function',
   'Ordinary Python only: slices from the end and the front of a list, sorted with a key that is a tuple, a set, a function passed as an argument, None for nothing yet, raise ValueError, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the ten lines of the table, the three lines of the summary, and OK',
   'For two thousand seeded random runs in which equal losses are common, the steps kept after every save equal steps found another way, by taking the lowest loss again and again, and saving and deleting one by one leaves the same files as with every checkpoint at hand',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version that tests whether a loss equals itself prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 1,000 simulated runs whose real loss falls, turns, and rises and is measured with noise: the checkpoint with the lowest measured loss is on disk at the end of 7 runs as shipped and of all 1,000 with the rule, and the truly best one is among three best in 838 runs and is the single best in 447',
  ],
 },
 'python': {'package': 'best_checkpoints', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/checkpoints.json', 'description': 'The room on disk and the ten checkpoints exactly as solution.py defines them, and the run of the practice variation with null for its loss that is not a number; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('checkpoints.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The checkpoints, the steps on disk after every save as shipped and with the rule, the best checkpoint of the run and the best one left either way, the save at which the two rules part, and the result of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/BestCheckpointsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-two seconds in all. A chart shows the evaluation loss after every save, one point at a time, joined by a line: it falls from 1.92 to 1.07 at step 4000 and rises to 1.55. Under the chart two rows show what is on disk after the latest save, a tile under its step: with an amber band as shipped, and with a green band with the rule; an empty outline is left where a checkpoint was deleted. For the first six saves the two rows are the same. A green ring then marks the lowest loss of the run. At the save at step 7000 the row as shipped loses step 4000, which gets a red outline and the word deleted, while the row of the rule keeps 4000, 5000 and 6000 and 7000 as the latest. For the last three saves the row as shipped follows the rising loss to 8000, 9000 and 10000, and in the row of the rule only the latest checkpoint changes. Lines at the bottom say that the lowest loss left on disk is 1.31 as shipped and 1.07 with the rule, and the last step gives the result of the practice variation, in which a loss that is not a number is never ranked. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/bestCheckpointsModel.js, a JavaScript port of kept_shipped, kept, run, lowest, and the practice answer\'s kept_usable that runs on python/fixtures/checkpoints.json. tests/keep-the-best-checkpoints-not-the-latest-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port keeps the steps found another way, by taking the lowest usable loss again and again, for every prefix of both runs, that the saves come one after another and a mark comes after what it speaks of, that at every moment between two saves the tiles of the two rows are the steps the functions keep and the outlines are the deleted ones, that red marks one checkpoint only, the best one, in the row as shipped, that every point of the chart stands at its loss above its step, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
