"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/serve-the-student-at-temperature-one')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_tickets_of_the_seeded_student',
  'The scores of the six tickets are those of six tickets of the seeded student of the measurement, to one decimal; the labels are billing, access, and bug, the temperature of the distillation is 4, and the threshold 0.90.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A parameter with a default can be left out, handed over by its place, or by its name; items gives each name with its list; True counts as one when added; index of max is the first place of the largest value; the formats print what the page shows.'),
 ('softmax', 'correctness', L, 'test_softmax_turns_scores_into_shares_and_a_temperature_flattens_them',
  'softmax gives shares that add up to one, does not overflow for scores of a thousand, and the higher the temperature the smaller the largest share; a temperature of 4 turns 0.99, 0.00, and 0.01 into 0.66, 0.16, and 0.18, as in the trace on the page.'),
 ('softmax-another-way', 'correctness', L, 'test_softmax_agrees_with_one_made_another_way',
  'For 300 seeded sets of scores and five temperatures, softmax agrees to twelve places with one made another way, and with a plain softmax of the scores divided by the temperature.'),
 ('shipped-never-sure', 'failure', L, 'test_as_shipped_no_ticket_is_sure_enough_to_be_answered_alone',
  'As shipped the six tickets are 0.6583, 0.5515, 0.5511, 0.5507, 0.4563, and 0.4204 sure, so none is answered alone.'),
 ('rule-three-alone', 'correctness', L, 'test_by_the_rule_three_of_six_tickets_are_answered_alone',
  'With the rule the six tickets are 0.9909, 0.9479, 0.9190, 0.8574, 0.5963, and 0.5399 sure, so the first three are answered alone; the labels are the ones as shipped.'),
 ('label-never-changes', 'correctness', L, 'test_the_temperature_never_changes_the_label',
  'For 500 seeded sets of three scores, the label is the same at temperatures of 0.25, 1, 2, 4, and 16.'),
 ('lead', 'correctness', L, 'test_at_a_temperature_of_four_a_label_needs_four_times_the_lead',
  'With three labels a share of 0.90 takes a lead of 2.89 over both others at a temperature of 1 and of 11.56 at 4; no label of the six tickets leads the next one by more than 5.2.'),
 ('answer', 'correctness', L, 'test_answer_gives_the_label_how_sure_and_whether_alone',
  'answer returns the label, its share, and whether the share is at least the threshold: a share of exactly the threshold answers alone, and of two equal shares the first label is given.'),
 ('lower-threshold', 'failure', L, 'test_a_lower_threshold_lets_more_tickets_through_but_does_not_make_the_shares_right',
  'As shipped a threshold of 0.55 lets four of the six tickets through and one of 0.60 a single one, where with the rule the same thresholds let five and four through.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the scores as they are, and softmax returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK, and writes nothing to stderr; as shipped the practice file has the softmax of the worked example, which takes the temperature with or without its name.'),
 ('starter-catches-other-name', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_temperature_another_name',
  'A version that gives the parameter another name is caught by the second check: a call that names the temperature fails.'),
 ('starter-catches-no-default', 'failure', L, 'test_starter_check_catches_a_version_without_a_default',
  'A version without a default is caught by the third check: a plain call fails.'),
 ('starter-catches-training-code', 'failure', L, 'test_starter_check_catches_a_version_whose_training_code_still_gives_no_name',
  'A version whose training code still hands the temperature over by its place is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which collects extra arguments and refuses them itself, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-by-name-only', 'correctness', L, 'test_answer_takes_the_temperature_by_its_name_only',
  'The answer raises TypeError for a temperature without its name, even for 1.0; by its name at 4 it gives 0.5622 and 0.4378, with no temperature 0.7311 and 0.2689, and its training code names the temperature; its numbers are those of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both have the body of the softmax of the worked example, line for line.'),
 ('scores-fixture', 'correctness', L, 'test_scores_fixture_is_the_lesson_input',
  'scores.json, from which the animation computes its shares, holds exactly the temperature, the threshold, the labels, and the scores that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every ticket its shares, its label, how sure the student is, and whether it answers alone, as shipped and with the rule; the counts; and the three calls of the practice variation.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_a_seeded_teacher_and_a_student_distilled_at_a_temperature_of_4',
  'The seeded world is a teacher that is right about 81.5 percent of 2,000 tickets and a student trained on 600 others at a temperature of 4; served with a plain softmax the student gives the shares of the teacher to five decimals on every ticket.'),
 ('seeded-same-labels', 'failure', M, 'test_the_label_and_so_the_accuracy_are_the_same_at_every_temperature',
  'All 2,000 labels are the same at serving temperatures of 1, 2, and 4, so the accuracy is 0.815 at each: accuracy cannot show the mistake.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_no_ticket_of_2000_is_answered_alone',
  'Served at 4, the surest of 2,000 tickets is 0.8628 sure, so none is answered alone; the mean confidence is 0.5465 where the accuracy is 0.815, a calibration error of 0.2685.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_930_tickets_are_answered_alone_and_974_in_1000_of_them_are_right',
  'Served at 1, 930 tickets are answered alone and 97.4 percent of them are right; the mean confidence is 0.8219 and the calibration error 0.0194.'),
 ('seeded-two', 'evaluation', M, 'test_a_temperature_of_2_at_serving_is_wrong_by_less',
  'Served at 2, 270 tickets are answered alone, with a mean confidence of 0.6907 and a calibration error of 0.1243.'),
 ('seeded-moved-threshold', 'evaluation', M, 'test_a_threshold_moved_to_the_softened_shares_gets_most_of_the_tickets_back',
  'With the threshold moved to 0.5392 on the softened shares, 930 tickets are answered alone again: 96.1 percent of them right, and 856 of them the same tickets as with the rule.'),
 ('seeded-large-model', 'evaluation', M, 'test_the_large_model_is_asked_for_every_ticket_as_shipped_and_for_535_in_1000_with_the_rule',
  'The large model is asked for all 2,000 tickets as shipped and for 1,070, 53.5 percent, with the rule.'),
 ('seeded-second-seed', 'evaluation', M, 'test_a_second_seed_shows_the_same',
  'A second seeded world shows the same: 983 tickets answered alone at a serving temperature of 1, none at 4, where the surest ticket is 0.8696 sure.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'serve-the-student-at-temperature-one',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distilled a small model that sorts support tickets from a large one. The student answers alone when it is at least 0.90 sure of its label and asks the large model otherwise. During distillation the scores are divided by a temperature of 4 before the softmax, and the serving code used the same function, temperature and all. The labels did not change, so accuracy showed nothing; but no ticket was ever 0.90 sure, every ticket went to the large model, and the bill did not fall.',
  'request': 'A worked Python example of one action: by_the_rule, which serves the student with a plain softmax, beside as_shipped, which uses the softmax at the temperature of the distillation; with a softmax whose temperature is an argument that is one by default, and answer, which gives the label, how sure the student is, and whether it answers alone; the exact output for six tickets, and one practice variation that makes the temperature an argument that has to be named.',
  'inputs': [
   'TRAINED_AT, LEAST, LABELS, and SCORES, written inline in solution.py: the temperature of the distillation, the threshold, three labels, and the scores of the student for six tickets, one score for each label',
   'The scores are given; no model is run in the lesson file. The practice variation has the same softmax and a pair of scores of its own',
  ],
  'outputs': [
   'softmax returns shares that add up to one; as_shipped and by_the_rule return the shares at the temperature of the distillation and at one; answer returns the label, its share, and whether the share is at least the threshold',
   'python solution.py prints for every ticket its label and how sure the student is as shipped and with the rule, the counts of tickets answered alone, in how many cases the label is the same, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that a temperature without its name is refused, the shares by name, with no temperature, and of the training code, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The six tickets are tickets of a seeded student, a made-up model with twelve weights that was distilled from a teacher at a temperature of 4; their scores are given to one decimal',
   'What shipped is kept in the file, so that both ways can be run on the same scores; the threshold is the same for both',
   'Ordinary Python only: a dictionary of lists with items in a loop, a parameter with a default, max before exp, two loops that build two lists, index of max, three values from one function, a comparison as a value, True counted as one, a width in a format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of six tickets, the three result lines, and OK',
   'The softmax equals one made another way on seeded scores, and no temperature changes a label',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 tickets of a seeded student no ticket is answered alone at a serving temperature of 4 and 930 are at 1, with the same 2,000 labels; the limits are measured too: a threshold moved to the softened shares gets 930 tickets back with 96.1 percent right where the rule has 97.4',
  ],
 },
 'python': {'package': 'serving_temperature', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/scores.json', 'description': 'The temperature of the distillation, the threshold, the labels, the scores of the six tickets, and the scores of the practice variation exactly as the files define them; the animation computes its shares from this copy and a Python test pins it to the files.', 'sha256': sha('scores.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every ticket its shares, its label, how sure the student is, and whether it answers alone, as shipped and with the rule, with the counts and the three calls of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ServingTemperatureViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The left picture shows one ticket, label by label: its three scores, a green bar for the share of each label with a plain softmax, and then under each a red bar for its share at the temperature of the distillation, which moves the shares toward one another. The right picture shows six tickets, each with its label, and a line at the threshold of 0.90: red bars grow to how sure the student is as shipped, and none reaches the line, so every ticket is marked asks; then green bars grow to how sure it is with the rule, three pass the line, and their tickets are marked alone. Two lines say that the label is the same either way and how far a label has to lead to pass the threshold at each temperature, the practice variation adds a line about a temperature that has to be named, and lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/servingTemperatureModel.js, a JavaScript port of softmax, as_shipped, by_the_rule, and answer, and of the softmax of the practice answer, which refuses a temperature without its name, that really computes the shares of python/fixtures/scores.json. tests/serve-the-student-at-temperature-one-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, for 300 seeded sets of scores, that the softmax equals one made another way in the test, that no temperature changes a label, and that a higher temperature makes the largest share smaller; four other students, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every bar is as long as its share, by the softmax of the test, while it grows and when it is full; that no red bar reaches the line of the threshold and three green ones pass it; that the steps come in order; and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
