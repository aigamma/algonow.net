"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/size-a-test-set-for-the-difference-that-matters')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_pilot_of_forty_questions_and_two_comparisons',
  'The input is a pilot of forty questions, on 26 of which both prompts are right, on 6 neither, on 5 only the new one, and on 3 only the old one; two comparisons; a difference that matters of 0.03; and 2.8 standard errors, which is 1.96 for the range and 0.84 more.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'split with nothing in its brackets cuts at every run of spaces and line ends; math.ceil gives the next whole number up, as an int; two stars are a power; a comma in a format prints thousands with a comma; a chained comparison holds only when both of its parts hold.'),
 ('tally', 'correctness', L, 'test_tally_counts_the_questions_that_only_one_prompt_got_right',
  'tally returns 5 questions won, 3 lost, and 40 in all for the pilot, counts nothing for a text without marks, does not depend on where the lines break, and agrees with a count made another way on 60 seeded texts.'),
 ('interval', 'correctness', L, 'test_interval_is_the_difference_and_1_96_standard_errors_to_either_side',
  'interval returns 0.015 with a range from -0.046166 to 0.076166 for the comparison that shipped, its mirror with the prompts changed over, and no width where the prompts never disagree; on 200 seeded comparisons it agrees to nine decimals with the mean of one number for each question and 1.96 times its standard error; the numbers of the trace on the page are those of the function.'),
 ('as-shipped', 'failure', L, 'test_as_shipped_names_whoever_is_ahead',
  'as_shipped names the new prompt when it is ahead by one question of any number, the old one when that one is, and a tie otherwise.'),
 ('verdict', 'correctness', L, 'test_verdict_names_a_prompt_only_when_the_whole_range_is_on_its_side',
  'verdict says cannot tell for 26 to 14 of 200 questions and names the new prompt for 27 to 13; a range that ends at zero cannot tell; on 200 seeded comparisons the verdict is that of a range worked out another way.'),
 ('shipped-cannot-tell', 'failure', L, 'test_as_shipped_two_hundred_questions_name_a_winner_that_their_range_cannot_tell',
  'For the comparison that shipped, ahead by 3 of 200 questions, as_shipped names the new prompt while the range is 12.2 points wide and holds zero; on the next 200 questions, 2 points behind, as_shipped names the old prompt, and the rule says cannot tell both times.'),
 ('needed', 'correctness', L, 'test_needed_is_the_smallest_number_of_questions_that_puts_the_difference_far_from_zero',
  'needed returns 1,735 for a disagreement of 0.2 and a difference of 0.03, 620 for 0.05, and 15,673 for 0.01, the same for a difference the other way, and raises ZeroDivisionError for a difference of zero; on 200 seeded pairs it is the smallest number that puts the difference 2.8 standard errors from zero, found by trying.'),
 ('needed-scales', 'evaluation', L, 'test_half_the_difference_takes_four_times_the_questions_and_the_size_is_only_as_good_as_the_pilot',
  'Half the difference takes 4.05 and 4.01 times the questions; a disagreement of 0.1, 0.2, 0.302, and 0.4 takes 864, 1,735, 2,623, and 3,477 questions; and one disagreement more or fewer among the 40 questions of the pilot moves the size by about 218.'),
 ('visible', 'correctness', L, 'test_visible_is_the_smallest_difference_that_so_many_questions_can_show',
  'visible returns 8.69 points for 200 questions, 3.0 for 1,735, and 2.21 for 3,200; on 200 seeded pairs the needed questions can show the difference and one fewer cannot, and needed undoes visible to within one question.'),
 ('range-narrows', 'evaluation', L, 'test_the_range_narrows_with_the_square_root_of_the_questions',
  'With the same shares, the range is 12.37 points wide on 200 questions, 6.18 on 800, and 3.09 on 3,200: four times the questions, half the width.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped needed_apart gives the number for prompts that answer the same questions and disagree on a fifth of them.'),
 ('starter-catches-one-spread-twice', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_spread_of_one_prompt_twice',
  'A version that counts the spread of the old prompt twice passes the first check, where both shares are equally far from a half, and is caught by the second: 2,788 where 2,623 are needed.'),
 ('starter-catches-one-way-guard', 'failure', L, 'test_starter_check_catches_a_version_that_gives_nothing_when_the_new_prompt_is_the_worse_one',
  'A version whose guard also gives None when the new prompt is the worse one is caught by the third check.'),
 ('starter-catches-no-none', 'failure', L, 'test_starter_check_catches_a_version_without_none_for_equal_shares',
  'A version without a guard is caught by the last check as an error and without a traceback, and so is a version that returns 0 for equal shares.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which compares the shares first and multiplies where the answer uses a power, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-apart', 'correctness', L, 'test_answer_gives_the_questions_for_each_of_two_prompts_on_different_questions',
  'The answer returns 2,623 questions for shares of 0.80 and 0.83 either way around, 4,348 for 0.50 and 0.53, 585 for 0.95 and 0.98, and None for equal shares; on seeded shares it is the smallest number found by trying; and for two prompts whose answers have nothing to do with each other it equals needed, so the same questions save nothing then.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the two numbers and the needed of the worked example.'),
 ('comparison-fixture', 'correctness', L, 'test_comparison_fixture_is_the_lesson_input',
  'comparison.json, on which the animation works, holds exactly the pilot, the two comparisons, the difference that matters, and the standard errors that the files define, with the 31 question counts of the curve and the 30 differences of the practice curve.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the count of the pilot, the needed number of questions, each comparison with its range and both verdicts, the smallest difference that each number of questions can show, and the practice variation with its own curve.'),
 ('seeded-comparisons', 'evaluation', M, 'test_the_comparisons_are_seeded_with_a_true_difference_of_three_points',
  'The seeded comparisons: 2,000 of each size, in which the new prompt is truly 3 points better and the prompts disagree on 20 percent of the questions; on 200 questions the new prompt comes out anywhere from 16 questions behind to 27 ahead.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_200_questions_name_the_wrong_prompt_in_293_of_2000_comparisons',
  'With 200 questions the new prompt is ahead in 1,639 comparisons, the old one in 293, and neither in 68; with the rule the new prompt is named in 302, the old one in 4, and 1,694 cannot tell.'),
 ('seeded-needed', 'evaluation', M, 'test_the_needed_questions_show_the_difference_four_times_in_five',
  'With 1,735 questions the range is clear of zero for the new prompt in 1,634 of 2,000 comparisons and never for the old one; with 200, 620, 1,000, and 3,000 questions in 302, 775, 1,143, and 1,921; the same holds for 5 points and for a disagreement of 10 percent; and with 1.96 standard errors alone the size is 850 questions and the range is clear in 1,021.'),
 ('seeded-no-difference', 'failure', M, 'test_with_no_difference_as_shipped_still_names_a_winner',
  'Two equally good prompts on 200 questions: as shipped one of them is ahead in 1,866 of 2,000 comparisons, and with the rule one is named in 91; on 1,735 questions in 1,955 and 80.'),
 ('seeded-coverage', 'evaluation', M, 'test_the_range_holds_the_true_difference_in_about_95_of_100_comparisons',
  'The range holds the true difference in 1,892 to 1,920 of 2,000 comparisons, for every size and with or without a true difference.'),
 ('seeded-pilot', 'failure', M, 'test_a_pilot_of_forty_questions_puts_the_size_between_1299_and_2170',
  'Of 2,000 seeded pilots of 40 questions, two in three give a size from 1,299 to 2,170, the smallest gives 210 and the largest 3,695; pilots of 200 questions give 1,474 to 1,996.'),
 ('seeded-looking-early', 'failure', M, 'test_looking_again_and_again_names_a_winner_where_there_is_none',
  'Two equally good prompts, read after every 100 questions and stopped at the first clear range: a winner in 498 of 2,000 comparisons, where one reading at the end names 96; with a true difference of 3 points the same reading names the worse prompt 13 times and one reading never.'),
 ('seeded-apart', 'evaluation', M, 'test_on_different_questions_2623_each_show_the_difference_four_times_in_five',
  'Prompts that are 80 and 83 percent right on questions of their own: 2,623 questions each show the difference in 800 of 1,000 seeded comparisons, and 1,735 each in 609.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'size-a-test-set-for-the-difference-that-matters',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compared a new prompt with the old one on 200 questions. The new one had 3 more right, 1.5 points, and it shipped as the better prompt. On the next 200 questions it was 2 points behind. Nobody had asked how many questions such a comparison needs: with 200 questions, the range in which the true difference could well lie is more than 12 points wide, so a difference of 3 points cannot be seen in it at all.',
  'request': 'A worked Python example of one action: needed, which gives the number of questions a comparison of two prompts needs from the smallest difference that matters and the share of questions on which the prompts disagree, and verdict, which names a prompt only when the whole range of the difference lies on its side of zero; with tally, interval, as_shipped, and visible, the exact output for a pilot of forty questions and two comparisons, and one practice variation for prompts that answer different questions.',
  'inputs': [
   'MATTERS, FAR, PILOT, and COMPARISONS, written inline in solution.py: the smallest difference that matters, the number of standard errors, a pilot of forty questions as two marks for each question with the old prompt first, and two comparisons, each with a name, the questions that only the new prompt got right, the questions that only the old one got right, and the number of questions',
   'The marks are given; no model answers anything in the lesson file. The practice variation has the same two numbers and two shares of right answers',
  ],
  'outputs': [
   'tally returns the questions won, the questions lost, and the number of questions; interval returns the difference and both ends of its range; as_shipped and verdict return a sentence; needed returns a whole number of questions; visible returns a difference',
   'python solution.py prints the count of the pilot and the number of questions that a comparison needs, then for each comparison its difference and range, what so many questions can show, what shipped says, and what the rule says, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the questions that each of two prompts needs on different questions, the number for the same questions, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Each answer is right or wrong, both prompts answer the same questions, and the questions are taken to be independent of each other; the range is the plain one, 1.96 standard errors to either side, read once',
   'What shipped is in the file as as_shipped, so that both readings are printed for the same comparison',
   'Ordinary Python only: a string over several lines and split, counting with if and elif, three values from one function, a power with two stars, math.sqrt and math.ceil, a return for each case, a list of tuples with four names in the line of a loop, a comma for thousands in a format, two strings side by side in brackets, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the count of the pilot, the size, both comparisons with their ranges and both verdicts, and OK',
   'The count, the range, and the number of questions equal ones worked out another way on seeded numbers; the needed questions can show the difference and one fewer cannot',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded comparisons of each size, 200 questions name the worse prompt in 293 as shipped and in 4 with the rule, and 1,735 questions show a true difference of 3 points in 1,634; the limits are measured too: the size is only as good as the pilot, and reading again and again names a winner between two equal prompts in 498 comparisons where one reading names 96',
  ],
 },
 'python': {'package': 'comparison_size', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/comparison.json', 'description': 'The pilot, the two comparisons, the difference that matters, and the standard errors exactly as the files define them, with the question counts of the curve and the shares and differences of the practice curve; the animation works on this copy and a Python test pins it to the files.', 'sha256': sha('comparison.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The count of the pilot, the needed number of questions, each comparison with its range and both verdicts, the smallest difference that each number of questions can show, and the practice variation with its own curve, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ComparisonSizeViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. At the top left the pilot appears as a grid of forty squares, one for each question, bright where only one of the two prompts was right, with the count beside it: 8 of 40, 20 percent. Under it stands a scale of points with zero in the middle. The comparison that shipped appears as a dot at 1.5 points, with what shipped says in red; then its range grows from the dot to both sides until it reaches across zero, and the verdict of the rule appears in green: cannot tell. On the right, a chart draws the smallest difference that a comparison can show against its number of questions, with a red mark at 200 questions and 8.7 points. A dotted line is drawn at the difference that matters, 3 points, and a green mark with a line down to the axis shows where the curve meets it: 1,735 questions. Then the comparison run again on that many questions appears on the scale, with a short range that lies clear of zero. For the practice variation a second curve is drawn, for two prompts that answer different questions, with its own mark at 2,623 questions. Lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/comparisonSizeModel.js, a JavaScript port of tally, interval, as_shipped, verdict, needed, and visible, and of the needed_apart of the practice answer, that really counts the pilot and works out the ranges on python/fixtures/comparison.json. tests/size-a-test-set-for-the-difference-that-matters-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, on 120 seeded rounds, that the count, the range, the verdict, and both numbers of questions equal ones worked out another way in the test, and that with one question fewer than needed the difference cannot be shown; eight other inputs, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every square stands at the place of its question and is bright exactly where the two marks differ, that every dot and every end of a range stands at its value on the scale, that the range grows from the dot, that the curve runs through the 31 values of the trace, that the dotted line and each mark stand at their values, that the steps come in order, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
