"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/drop-teacher-refusals-before-training')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_pairs_and_four_phrases',
  'The input is ten pairs of a prompt and a teacher output and a tuple of four refusal phrases in small letters; one target has spaces in front, and one is in capitals.'),
 ('python-constructs', 'correctness', L, 'test_startswith_takes_a_tuple_and_none_is_asked_for_with_is',
  'startswith takes one text or a tuple of texts, and a list raises a TypeError; strip takes the spaces off both ends and lower makes every letter small, each as a new text; None is asked for with is; and get with a default counts.'),
 ('is-refusal', 'correctness', L, 'test_is_refusal_looks_at_the_start_of_a_target_whatever_its_capitals',
  'is_refusal is true for the targets 2, 5, and 7; capitals, spaces, a tab in front, and a line end do not hide a phrase; an empty target is no refusal; and a phrase further on in the target is not found.'),
 ('reason', 'correctness', L, 'test_reason_gives_the_phrase_that_a_target_begins_with_or_none',
  'reason gives the phrase that each target begins with, or None, equal to a comparison made another way, letter by letter, for the ten targets and eleven other texts; it gives the phrase at the start, and not one that comes later.'),
 ('shipped-everything', 'failure', L, 'test_what_shipped_trains_on_every_target',
  'What shipped trains on all ten targets, and three of them are refusals: 30 percent.'),
 ('split', 'correctness', L, 'test_split_gives_the_pairs_to_train_on_and_the_pairs_that_are_dropped',
  'split keeps the pairs 1, 3, 4, 6, 8, 9, and 10 and drops 2, 5, and 7, each list in the order of the file; every pair is in one of the two lists and in one only, and a pair comes out as it went in, with its spaces.'),
 ('by-phrase', 'correctness', L, 'test_by_phrase_counts_the_targets_under_the_phrase_they_begin_with',
  'by_phrase counts one target under each of three phrases, in the order in which the phrases first occur, and nothing for the targets that are kept.'),
 ('near-refusals-kept', 'failure', L, 'test_an_answer_that_only_begins_like_a_refusal_is_kept',
  'An answer that begins with I can\'t find, or with I\'m sorry about that, is kept: the whole phrase has to be there.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A refusal in other words and a refusal after a polite first sentence are kept, an answer that begins with a phrase is dropped, and a curly apostrophe hides a phrase.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'split builds two new lists on every call and changes neither the pairs nor the phrases; a target keeps its spaces, because strip gives a new text.'),
 ('lesson-numbers-in-suite', 'correctness', L, 'test_the_ten_pairs_in_numbers',
  'For the ten pairs: seven kept and three dropped, 30 percent, and three targets counted by phrase.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what reason gave, and writes nothing to stderr; as shipped the late refusal is kept, and 9 of 12 targets are trained on.'),
 ('starter-catches-no-lower', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_the_small_letters',
  'A version that splits into sentences and forgets to make the letters small finds no phrase after a capital, and the first check catches it.'),
 ('starter-catches-anywhere', 'failure', L, 'test_starter_check_catches_a_version_that_looks_for_a_phrase_anywhere',
  'A version that looks for a phrase anywhere in the target takes a mention in the middle of a sentence for a refusal, and the second check catches it.'),
 ('starter-catches-full-stop-only', 'failure', L, 'test_starter_check_catches_a_version_that_splits_at_the_full_stop_only',
  'A version that splits at the full stop only misses a sentence after an exclamation mark, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which splits at each of the three marks in turn, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-any-sentence', 'correctness', L, 'test_answer_finds_a_refusal_phrase_at_the_start_of_any_sentence',
  'The answer finds a refusal phrase at the start of any sentence, after a full stop, an exclamation mark, or a question mark and a space, and none in the middle of a sentence. At the start of a target it finds what the worked example finds. Of the twelve pairs it drops 2, 5, 7, and 11 and keeps eight; an answer that begins with a phrase is still dropped.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the phrases, the first nine pairs, and the by_phrase of the worked example, and the starter looks at the start of the target only.'),
 ('pairs-fixture', 'correctness', L, 'test_pairs_fixture_is_the_lesson_input',
  'pairs.json, which the animation runs on, holds exactly the phrases and the ten pairs that solution.py defines, and the twelve pairs of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the phrases, each target with its decision and its phrase, what shipped and what the rule train on, the dropped targets by phrase, and the practice variation.'),
 ('simulated-set', 'evaluation', M, 'test_the_set_is_5000_pairs_with_564_refusals',
  'The measurement is 5,000 seeded pairs whose kind is known: 4,122 answers, 216 answers that begin almost like a refusal, 48 that begin with a phrase, 50 that mention one, and 564 refusals: 334 at the start, 68 in other words, and 162 after a polite first sentence.'),
 ('simulated-oracle', 'correctness', M, 'test_the_decisions_are_the_ones_made_another_way',
  'For all 5,000 targets the decision and the phrase equal the ones made another way, and the two lists of split hold every pair once, in the order of the file.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_one_target_in_nine_is_a_refusal',
  'What shipped trains on all 5,000 targets, 564 of them refusals: 11.3 percent.'),
 ('simulated-rule', 'evaluation', M, 'test_the_rule_drops_334_refusals_and_48_answers_and_leaves_230_refusals',
  'The rule drops 382 targets, 334 refusals and 48 answers that begin with a phrase, and leaves 230 refusals in the set; 181 of the dropped targets began with as an ai.'),
 ('simulated-any-sentence', 'evaluation', M, 'test_the_start_of_any_sentence_finds_the_162_late_refusals',
  'The practice variation drops 544 targets, 496 refusals and the same 48 answers, and leaves 68 refusals, the ones in other words.'),
 ('simulated-rivals', 'evaluation', M, 'test_a_phrase_anywhere_drops_98_answers_and_two_whole_sentences_miss_463_refusals',
  'A phrase anywhere in the target drops 98 answers, 50 of them answers that only mention a phrase; a list of two whole sentences drops no answer and finds 101 of the 564 refusals.'),
 ('simulated-student', 'evaluation', M, 'test_a_student_fit_to_the_targets_repeats_their_refusals',
  'A small student that is fit to the targets and sampled 2,000 times gives 141 replies with a refusal phrase at the start of a sentence when it is fit to everything, 45 after the rule, and 4 after the practice variation.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_ten_pairs_of_the_lesson_in_numbers',
  'For the lesson: 10 pairs, 7 kept and 3 dropped; for the practice variation: 12 pairs, 8 kept and 4 dropped.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'drop-teacher-refusals-before-training',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a support assistant from a larger teacher model. The teacher answers a set of prompts, and its outputs become the targets that the student is trained on. The teacher sometimes refuses an ordinary request, such as a change to an account. What shipped put every output into the training set. The student learned the refusals too, and now it refuses requests that it could answer.',
  'request': 'A worked Python example of one action: split(pairs), which gives the pairs to train on and the pairs that are dropped because their target begins with a refusal phrase, with is_refusal, reason, which names the phrase, and by_phrase, which counts the dropped targets under their phrase; with the exact output for ten pairs and one practice variation, in which a refusal after a polite first sentence is found too.',
  'inputs': [
   'REFUSALS and PAIRS, written inline in solution.py: a tuple of four phrases that a refusal begins with, in small letters, and ten pairs of a prompt and what the teacher answered',
   'The practice variation has the same ten pairs and two more',
  ],
  'outputs': [
   'is_refusal returns True or False; reason returns a phrase or None; split returns two lists of pairs; by_phrase returns a dictionary from a phrase to a count',
   'python solution.py prints each target with the decision, then what shipped trains on, what the rule trains on, the dropped targets counted by phrase, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the twelve targets with the decisions, what the rule trains on, the count by phrase, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the outputs of the teacher are given',
   'Capitals and spaces in front do not hide a phrase, and the whole phrase has to be there; a pair is passed on as it came; what is dropped is returned and counted, and not thrown away; the functions never modify their inputs',
   'What shipped is kept in view: the output says how many targets it trained on and how many of them are refusals',
   'Ordinary Python only: a tuple of texts, strip and lower in a chain, startswith with a tuple, a function that returns a value or None, is None, two lists from one loop returned together, counting with get, enumerate from one with a pair taken apart in the for line, a value chosen in one line, a percent format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the decision for each target, what each way trains on, the count by phrase, and OK',
   'Every decision equals one made another way, letter by letter, for the lesson and for 5,000 seeded pairs',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded pairs: it trains on 564 refusals in 5,000 targets, where the rule leaves 230 and the practice variation 68',
  ],
 },
 'python': {'package': 'refusal_filter', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/pairs.json', 'description': 'The phrases and the ten pairs exactly as solution.py defines them, and the twelve pairs of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('pairs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The phrases, each target with its decision and its phrase, what shipped and what the rule train on, the dropped targets by phrase, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RefusalFilterViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The ten outputs of the teacher come in one by one as rows of text, each with its number. In a column for what shipped, every row is marked as trained on. Then the four refusal phrases are listed, and the rule checks the rows one by one: where an output begins with a phrase, those opening words turn red and the row is marked as dropped, the second, the fifth, and the seventh; the other rows are marked as kept. A line is then drawn under the opening words of the fourth and the ninth row, which share their first letters with a phrase and are answers. Lines at the bottom give what shipped trains on, what the rule trains on, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/refusalFilterModel.js, a JavaScript port of is_refusal, reason, split, and by_phrase, and of the reason of the practice answer, that runs on python/fixtures/pairs.json. tests/drop-teacher-refusals-before-training-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every decision, at the start of a target and at the start of any sentence, equals one made another way, letter by letter, for the lesson and for seeded texts with capitals and spaces in front. The test also asserts that every row holds the whole target and nothing else, that the red opening words of a dropped row are its phrase, that every row is marked as trained on in the column of what shipped and as kept or dropped in the column of the rule, that the lines stand under the letters that the fourth and the ninth target share with a phrase, that a row gets its decision only when the check has reached it, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
