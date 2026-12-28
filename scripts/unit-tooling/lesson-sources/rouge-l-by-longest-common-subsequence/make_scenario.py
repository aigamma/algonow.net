import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/rouge-l-by-longest-common-subsequence')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_reference_and_four_candidates',
  'The input is a reference of ten words and four candidates named close, jumbled, short, and swapped; the jumbled and the swapped one have exactly the words of the reference.'),
 ('words-of-a-text', 'correctness', L, 'test_words_are_in_lower_case_and_lose_the_punctuation_around_them',
  'words gives lower case words without the punctuation around them, keeps what stands inside a word, and gives no words for an empty text or for punctuation alone.'),
 ('table-of-short', 'correctness', L, 'test_the_table_of_the_short_summary',
  'The table of the short summary against the reference has six rows of eleven entries with exactly the values worked out by hand, and tables of empty lists have one row or one column of zeros.'),
 ('last-entry', 'correctness', L, 'test_the_last_entry_is_the_longest_common_subsequence',
  'The last entry is 8, 4, 5, and 8 for the four candidates, equal to a search that tries every subsequence and to a recursion with a memory, and the same whichever text comes first.'),
 ('every-entry', 'correctness', L, 'test_every_entry_is_the_answer_for_the_words_before_it',
  'Each of the 121 entries of the table for the jumbled summary equals the longest common subsequence of the words before it, found by trying every subsequence.'),
 ('table-is-small', 'correctness', L, 'test_the_table_is_small_where_trying_every_subsequence_is_not',
  'Ten words have 1,024 subsequences and forty have more than a trillion, where the tables have 100 and 1,600 entries.'),
 ('rows-of-their-own', 'failure', L, 'test_every_row_of_the_table_is_a_list_of_its_own',
  'The rows of a table are separate lists, where a row repeated with a star is one list under two names: an entry changed in one changes in the other.'),
 ('rouge-l-values', 'correctness', L, 'test_rouge_l_is_the_f1_of_the_words_in_common_in_the_same_order',
  'rouge_l gives 0.80, 0.40, 0.67, and 0.80 for the four candidates, 1 for the reference against itself whatever its capitals and punctuation, 0 for no word in common, and the same from both sides.'),
 ('shipped-overlap', 'failure', L, 'test_what_shipped_gives_full_marks_to_the_right_words_in_any_order',
  'overlap gives 0.80, 1.00, 0.67, and 1.00: the jumbled summary beats the close one, where with rouge_l it is the other way round; a word counts as often as both texts have it.'),
 ('f1-of-counts', 'correctness', L, 'test_f1_is_the_harmonic_mean_of_precision_and_recall',
  'f1 gives two thirds for 5 matches of 5 and 10 words, 0.4 for 4 of 10 and 10, 1 and 0 at the ends, and the same when the two lengths change places.'),
 ('empty-texts', 'failure', L, 'test_an_empty_text_scores_zero_and_divides_nothing_by_zero',
  'An empty candidate, an empty reference, both, and a text of punctuation alone score 0 with both metrics, and f1 returns 0 for no matches whatever the lengths.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the candidates or a list of words it is given.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that says the close summary has 8 words in common in the same order and shows that it got none, and writes nothing to stderr.'),
 ('starter-catches-any-place', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_shared_word_whatever_its_place',
  'A version that takes every shared word wherever it stands returns 10 words for the jumbled summary, and is caught by the first check.'),
 ('starter-catches-counted', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_first_shared_words_up_to_the_right_number',
  'A version that takes the first shared words up to the right number returns four words that are not in the order of the reference, and is caught by the second check.'),
 ('starter-catches-backwards', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_turn_the_words_round',
  'A version that walks back and does not reverse its list returns the right words last to first, and is caught by the second check.'),
 ('front-version-reaches-output', 'correctness', L, 'test_a_version_that_puts_each_word_in_front_also_prints_the_expected_output',
  'A version written another way, which puts each word in front of the list, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('left-first-version-passes', 'correctness', L, 'test_a_version_that_goes_left_first_passes_the_checks_with_other_words_of_the_same_number',
  'A version that settles a tie by going left passes both checks and prints the same counts, with other words where two subsequences are as long.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-names-words', 'correctness', L, 'test_answer_names_the_words_that_are_in_common_in_the_same_order',
  'The answer names customer, asked, of, the for the jumbled summary and the expected words for the other three, each list as long as the last entry of the table and in order in both texts; empty lists give no words.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s texts, words, and lcs_table unchanged.'),
 ('texts-fixture', 'correctness', L, 'test_texts_fixture_is_the_lesson_input',
  'texts.json, which the animation runs on, holds exactly the reference and the candidates that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every candidate its words, the words it shares with the reference in any order and in the same order, both scores, and the words the practice answer names, then the whole table of the jumbled summary and the fifteen entries the walk back visits.'),
 ('random-tables', 'correctness', M, 'test_the_last_entry_of_random_tables_is_found_by_trying_every_subsequence',
  'For four hundred seeded random pairs of short lists the last entry of the table equals a search that tries every subsequence, and is the same with the lists exchanged.'),
 ('random-longer', 'correctness', M, 'test_longer_random_lists_agree_with_the_recursion',
  'For two hundred seeded random pairs of lists of up to forty items the last entry equals a recursion with a memory.'),
 ('table-shape', 'correctness', M, 'test_an_entry_never_falls_along_a_row_or_down_a_column_and_rises_by_one_at_most',
  'In two hundred seeded random tables the first row and column are zeros, and an entry is the same as or one more than the entry above it and the entry to its left.'),
 ('random-walks', 'correctness', M, 'test_the_practice_answer_names_a_common_subsequence_of_the_full_length',
  'For four hundred seeded random pairs the practice answer names a list that is in order in both and as long as the last entry of the table.'),
 ('order-never-more', 'correctness', M, 'test_words_in_the_same_order_are_never_more_than_words_in_any_order',
  'On five hundred seeded random pairs of texts rouge_l is never above overlap, is below it in many, and is 1 only for the same words in the same order.'),
 ('ranking-reversed', 'evaluation', M, 'test_word_overlap_ranks_the_jumbled_summary_above_the_close_one',
  'Word overlap gives the jumbled summary 1.00 and the close one 0.80, and puts the jumbled and the swapped one first; ROUGE-L gives 0.40 and 0.80 and puts the jumbled one last.'),
 ('shuffles-overlap', 'evaluation', M, 'test_a_thousand_shuffles_of_the_reference_all_get_full_marks_for_overlap',
  'The words of the reference in a thousand seeded random orders, none of them the original order, all score exactly 1 on word overlap.'),
 ('shuffles-rouge-l', 'evaluation', M, 'test_the_same_shuffles_average_047_on_rouge_l',
  'The same thousand shuffles average 0.47 on ROUGE-L, between 0.30 and 0.80, with 850 below 0.60, each equal to a tenth of a count found by trying every subsequence.'),
 ('backwards', 'evaluation', M, 'test_the_reference_read_backwards_scores_030',
  'The reference read backwards scores 1.00 on word overlap and 0.30 on ROUGE-L: the word that is there twice gives it three words in order.'),
 ('swapped-limit', 'evaluation', M, 'test_two_swapped_nouns_change_the_meaning_and_cost_no_more_than_two_other_words',
  'The summary with two nouns swapped has the words of the reference in another order and scores 0.80 on ROUGE-L, the same as the close one.'),
 ('short-precision-recall', 'evaluation', M, 'test_a_short_summary_has_every_word_right_and_half_of_the_reference',
  'The short summary has precision 1 and recall one half, which gives 0.67.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'rouge-l-by-longest-common-subsequence',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compares the summaries a model writes with reference summaries written by people. The dashboard used word overlap, the share of words the two texts have in common, and a new model scored higher on it while its summaries read worse: it had the right words in the wrong order, which word overlap cannot see.',
  'request': 'A worked Python example of one action: rouge_l(candidate, reference), an F1 whose matches are the words the two texts have in common in the same order, their longest common subsequence, found with lcs_table(first, second), a table filled row by row; beside overlap, what shipped; with the exact output for one reference and four candidates, and one practice variation, lcs_words.',
  'inputs': [
   'REFERENCE, written inline in solution.py: one sentence of ten words',
   'CANDIDATES: four pairs of a name and a text: close, jumbled, short, and swapped',
   'The practice variation uses the same texts',
  ],
  'outputs': [
   'lcs_table returns a list of lists of whole numbers with one row and one column more than the two lists have items; rouge_l and overlap return a number from 0 to 1',
   'python solution.py prints for each candidate its word overlap and its ROUGE-L: 0.80 and 0.80, 1.00 and 0.40, 0.67 and 0.67, 1.00 and 0.80, then that the jumbled summary has every word of the reference with overlap 1.00 and ROUGE-L 0.40, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each candidate how many words it has in common with the reference in the same order, and which, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Every entry of the table is the longest common subsequence of the items before it; the first row and column are zeros; every row is a list of its own; a text with no words scores 0 and nothing divides by zero; capital letters and the punctuation around a word do not count; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two scores can be compared on the same texts',
   'Ordinary Python only: a list of lists built one row at a time, two loops with one inside the other, indexes one below a loop counter, max, negative indexes, a helper shared by two functions, list.remove on a copy, str.lower, split, and strip, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the four rows of scores, the line about the jumbled summary, and OK',
   'The last entry of the table equals a search that tries every subsequence for the texts of the lesson and four hundred seeded random pairs, and all 121 entries of the jumbled table equal that search on the words before them',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version that puts each word in front prints expected-practice-output.txt byte for byte, and one that settles ties the other way passes the checks; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured: the jumbled summary scores 1.00 on word overlap and 0.40 on ROUGE-L, and a thousand shuffles of the reference all score 1.00 on word overlap and 0.47 on average on ROUGE-L',
  ],
 },
 'python': {'package': 'rouge_l', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/texts.json', 'description': 'The reference and the four candidates exactly as solution.py defines them, and the name of the candidate whose table the animation shows; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('texts.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every candidate its words, the words it shares with the reference in any order and in the same order, both scores, and the words the practice answer names, then the whole table of the jumbled summary and the entries the walk back visits, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RougeLViz.jsx',
  'description': 'A short animation of the worked example, about thirty-five seconds in all. A table appears with the ten words of the reference across the top and the ten words of the jumbled summary down the side; its first row and first column are zeros. Beside it the word overlap that shipped is counted first: 10 of 10 words are shared, so the overlap is 1.00. Then the table fills entry by entry, row by row: the first two rows slowly, a fifth of a second for an entry, and the other eight quickly. An entry where the two words are the same has a green outline. The last entry, 4, turns green, and beside the table stands that 4 words are in the same order and that ROUGE-L is 0.40. A list of the four summaries follows with both scores: close 0.80 and 0.80, jumbled 1.00 and 0.40, short 0.67 and 0.67, swapped 1.00 and 0.80, with a line about the swapped one, which says something else and still scores 0.80. The last step walks back from the last entry for the practice variation, outlines the fifteen entries it visits, and fills the four where it takes a word: customer, asked, of, the. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/rougeLModel.js, a JavaScript port of words, lcs_table, f1, rouge_l, overlap, and the practice answer\'s lcs_words, that runs on python/fixtures/texts.json. tests/rouge-l-by-longest-common-subsequence-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that every entry of the table drawn follows from its neighbors by the rule and equals a recursion on the words before it, that the entries only come and an entry is written exactly when it has been filled, that the walk back moves one step at a time by the rule and takes the words the answer names, that the scores wait for the full table, that the captions carry the measured results in the numbers solution.py prints, and that no step takes anything back. drawScene is exercised against a bare context at sampled moments.',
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
