"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/check-the-gold-labels-where-two-models-differ')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_cases_whose_wrong_gold_labels_are_answers_of_the_old_model',
  'The input is twelve cases with three labels; three gold labels are wrong, and each of them is the answer of the old model; by what the person says the old model is wrong four times and the new one twice.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A for line takes a tuple apart; dict makes a copy that can be changed without changing the first; a loop over a dictionary gives its keys in the order they were put in; a function gives two results; != is true when two values differ.'),
 ('score', 'correctness', L, 'test_score_counts_the_answers_that_are_the_gold_label',
  'score counts the answers that are the gold label of their case: 11 and 9 on the gold labels as they are, 8 and 10 by what the person says.'),
 ('differing', 'correctness', L, 'test_differing_lists_the_cases_where_the_two_models_give_different_answers',
  'differing lists four cases in the order of the cases, whichever model is named first, without a look at the gold labels.'),
 ('checked', 'correctness', L, 'test_checked_corrects_a_copy_and_says_which_cases_changed',
  'checked corrects two of the four labels in a copy, leaves the labels that were given as they were, and does not look at a case that is not in the list.'),
 ('shipped-and-rule', 'failure', L, 'test_as_shipped_the_old_model_is_ahead_and_with_the_rule_the_new_one',
  'As shipped the old model is 2 cases ahead; after a person has looked at 4 cases and changed 2 labels, the new model is 2 ahead.'),
 ('true-difference', 'evaluation', L, 'test_the_difference_after_the_check_is_the_true_one_and_each_score_is_one_too_high',
  'After the check the difference is the one by what the person says about every case; one wrong label is left, on which both models give the answer of the gold label, and it adds one to each score.'),
 ('old-only-changes-nothing', 'failure', L, 'test_checking_only_where_the_old_model_and_the_gold_label_differ_changes_nothing',
  'The one case where the old model and the gold label differ has a right label, so a check of those cases changes nothing; the cases where either model and the gold label differ are here the four of the rule.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the gold labels, the answers, what the person says, and the list of cases as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the sample that is expected and says that the list has none, and writes nothing to stderr; as shipped it checks the cases of the worked example.'),
 ('starter-catches-every-third-of-all', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_third_case_of_all',
  'A version whose count goes on with every case takes another sample and is caught by the second check.'),
 ('starter-catches-step-or-start', 'failure', L, 'test_starter_check_catches_a_version_with_another_step_or_another_start',
  'A version that begins with the second case and one that takes every second case are caught by the second check.'),
 ('starter-catches-every-case', 'failure', L, 'test_starter_check_catches_a_version_that_checks_every_case',
  'A version whose count never goes on sends all twelve cases to the person and is caught by the second check.'),
 ('starter-catches-missing-cases', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_the_cases_where_the_models_differ',
  'A version that lists only the sample is caught by the first check: every case where the models differ is checked.'),
 ('starter-catches-twice', 'failure', L, 'test_starter_check_catches_a_version_that_lists_a_case_twice',
  'A version that lists a case twice is caught by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version with two lists and a slice with a step gives the same cases in another order and prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-sample', 'evaluation', L, 'test_answer_also_checks_every_third_case_on_which_the_models_agree',
  'The answer lists seven cases in the order of the cases; the sample finds the wrong label of c09, and then both scores are the ones by what the person says; of the cases on which the models agree it takes the first, the fourth, and so on.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the cases, score, and checked of the worked example.'),
 ('cases-fixture', 'correctness', L, 'test_cases_fixture_is_the_lesson_input',
  'python/fixtures/cases.json is the twelve cases of the lesson files and the sample that the practice variation expects.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the scores as shipped, the cases that the rule checks, the labels that change, the scores after that, the true scores with the label that is left, and both versions of the practice variation.'),
 ('seeded-test-set', 'correctness', M, 'test_the_test_set_is_2000_seeded_cases_with_169_wrong_gold_labels',
  'The seeded test set has 2,000 cases; 169 gold labels are wrong, and 155 of them are the answer of the old model; in truth the old model is right for 1,682 and the new one for 1,754.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_old_model_looks_153_cases_ahead_when_it_is_72_behind',
  'On the gold labels as they are the old model has 1,823 and the new one 1,670; in truth the new one is 72 cases ahead.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_a_person_looks_at_376_cases_and_the_difference_is_the_true_one',
  'With the rule a person looks at 376 of 2,000 cases and changes 115 labels; the scores are 1,710 and 1,782, 72 apart as in truth; 54 wrong labels are left, and each score is 28 too high.'),
 ('seeded-other-lists', 'evaluation', M, 'test_other_lists_of_cases_to_check',
  'The cases where either model and the gold label differ: 437 to look at, each score 41 too high; only where the old model and the gold label differ: 177, and the old model stays ahead; every label: 2,000, and the truth.'),
 ('seeded-200-test-sets', 'evaluation', M, 'test_in_200_seeded_test_sets_the_rule_always_gives_the_true_difference',
  'In 200 seeded test sets the new model is ahead in none as shipped and in all 200 with the rule, with the true difference each time, for 315 to 401 cases to look at; a check of only the cases where the new model and the gold label differ is off in 49.'),
 ('seeded-fallible-person', 'failure', M, 'test_a_person_who_is_sometimes_wrong_moves_the_difference_and_not_the_winner',
  'With a person who is wrong about 5 cases in 100, the difference is off by 19 at the most where the true one is 72, and the new model stays ahead in 200 of 200 runs.'),
 ('seeded-independent-labels', 'evaluation', M, 'test_gold_labels_made_without_either_model_rank_the_models_right_as_they_are',
  'With 152 wrong gold labels that have nothing to do with either model, both scores are too low and the better model is ahead in 200 of 200 test sets.'),
 ('seeded-practice-sample', 'evaluation', M, 'test_the_sample_of_the_practice_variation_estimates_what_is_left',
  'Of the 1,624 cases on which the models agree the sample is 542; it finds 20 wrong labels, which says about 40 among the 1,082 that nobody looked at, where there are 34.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_test_sets_tell_the_same_story',
  'Two other seeded test sets: as shipped the old model is ahead, and with the rule the new one is ahead by the true 124 and 116 cases after 360 and 362 cases to look at.'),
 ('seeded-true-difference', 'correctness', M, 'test_after_a_check_of_the_differing_cases_the_difference_is_always_the_true_one',
  'On 300 seeded sets of cases with any labels at all, the difference after the check is the true one, each score is off by the same number, and a wrong label is left only where the models agree.'),
 ('seeded-with-sets', 'correctness', M, 'test_score_differing_and_checked_against_counts_made_with_sets',
  'On 300 seeded sets of cases score, differing, and checked give what counts made with sets give.'),
 ('seeded-answer-third', 'correctness', M, 'test_the_practice_answer_takes_a_third_of_the_cases_on_which_the_models_agree',
  'On 60 seeded test sets the practice answer lists the cases where the models differ and every third of the others, each once, in the order of the cases.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'check-the-gold-labels-where-two-models-differ',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compares a new ticket model with the old one on a test set with a gold label for every ticket. The gold labels were made in a hurry: the old model proposed a label, and a person kept it or changed it, so some gold labels are copies of the old model\'s mistakes. On those labels the old model scored 11 of 12 and the new one 9, and the new model was about to be rejected.',
  'request': 'A worked Python example of one action: differing, which lists the test cases where the two models give different answers, and checked, which corrects a copy of the gold labels by what a person says about those cases, so that both models can be scored again. With the scores on the gold labels as they are beside it, the exact output for twelve cases, and one practice variation that also samples the cases on which the models agree.',
  'inputs': [
   'CASES, written inline in solution.py: twelve test cases, each with its name, its gold label, the answer of the old model, the answer of the new model, and what a careful person says when asked',
   'No model and no annotator: the answers and what the person says are in the table',
  ],
  'outputs': [
   'score returns how many answers are the gold label; differing returns the cases where the two models differ; checked returns a corrected copy of the gold labels and the cases that changed',
   'python solution.py prints the two scores on the gold labels as they are, the four cases that a person checks with what is found for each, the two scores after the correction with the number of labels that changed, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the cases checked, the labels changed, the two scores, an estimate of the wrong labels that nobody checked, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Only the cases where the two models give different answers are checked; the gold labels that were given are not changed, a copy is; the labels that changed are reported',
   'What shipped is the score on the gold labels as they are, with the same score function',
   'Ordinary Python only: a table of tuples taken apart in the for line, four dictionaries filled in one loop, a loop over a dictionary, == and !=, a count in a loop, a copy with dict, two results from one function, in on a list, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped old model 11 of 12 and new model 9; with the rule 4 cases checked, 2 labels changed, old model 9 and new model 11',
   'After a check of the cases where the models differ, the difference between the scores is the true one for any labels at all, each score is off by the same number, and a wrong label is left only where the models agree',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded cases the old model looks 153 ahead as shipped and is 72 behind; with the rule a person looks at 376 cases and the difference is 72; the limits are measured too: each score stays 28 too high, a person who is wrong about 5 in 100 moves the difference by up to 19, and labels made without the models rank them right as they are',
  ],
 },
 'python': {'package': 'gold_audit', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/cases.json', 'description': 'The twelve cases exactly as the files define them, with the sample that the practice variation expects; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('cases.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The scores on the gold labels as they are, the cases that the rule checks, the labels that change and the labels after the correction, the scores after it, the scores by what the person says with the label that is left, and what both versions of the practice variation check, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/GoldAuditViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A column for each of the twelve cases, with its gold label, the answer of the old model, and the answer of the new one. First every answer that is not the gold label turns red: one of the old model and three of the new. Then a thin bar marks the four cases where the two models differ, and a fourth row shows what a person says about each. Two gold labels turn green with the corrected label, and the answers are judged again: three red for the old model and one for the new. A red line names the wrong label that is left, where both models give the same answer. Three lines at the bottom give the results, and a last line the practice variation, whose sample is marked in amber.',
  'correctness': 'The animation is driven by visuals/goldAuditModel.js, a JavaScript port of score, differing, and checked, and of both versions of to_check of the practice variation, that really scores and corrects the cases of python/fixtures/cases.json. tests/check-the-gold-labels-where-two-models-differ-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded cases against counts made another way, and checks what is drawn at every sampled moment.',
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
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
