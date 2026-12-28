"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/scale-scores-before-adding-two-rankings')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_two_lists_on_two_scales_with_three_chunks_in_both',
  'The input is a keyword list of five chunks with scores from 14.2 down to 3.0 and a vector list of five chunks with similarities from 0.83 down to 0.40: seven chunks in all, three of them in both lists, and the lowest keyword score above the highest similarity; chunks c2 and c6 answer the question.'),
 ('get-and-set', 'correctness', L, 'test_get_with_a_default_and_a_set_of_the_names_of_both_lists',
  'get gives the default for a chunk that a list does not have where square brackets raise KeyError, the union of two sets of names holds each name once, min and max read the values, and a key of the negated score and the name sorts by falling score and then name.'),
 ('weighted-sum', 'correctness', L, 'test_the_weighted_sum_gives_a_chunk_nothing_from_a_list_that_lacks_it',
  'weighted_sum returns one entry for every chunk of either list in the order of the names, equal to the sum worked out in exact fractions for two weights, with 0 from a list that lacks the chunk; a weight of 1 is the keyword score alone and a weight of 0 the vector score alone.'),
 ('shipped-keyword-order', 'failure', L, 'test_what_shipped_is_the_keyword_order',
  'As shipped the chunks stand in the order of the keyword list with the two chunks that only the vector search found at the bottom, one of the two answering chunks is among the first three, and those three are the same for the weights 0.2, 0.3, 0.5, 0.7 and 0.9; only a weight of 0.02 lets the similarity decide.'),
 ('scaled', 'correctness', L, 'test_scaled_puts_the_lowest_score_at_0_and_the_highest_at_1',
  'scaled puts the lowest score of a list at 0 and the highest at 1, equals the scale worked out in exact fractions, keeps the order of the list and of its entries, and gives the same result for the list written in percent or shifted by a constant.'),
 ('scaled-edges', 'failure', L, 'test_scaled_with_one_chunk_equal_scores_and_no_chunk',
  'A list of one chunk and a list of equal scores are scaled to 1.0 each without dividing by zero, an empty list stays empty, and negative scores are scaled like any others.'),
 ('fused', 'correctness', L, 'test_fused_adds_the_two_scaled_lists',
  'fused equals the weighted sum of the two scaled lists and the sum worked out in exact fractions for seven weights, puts the chunks in the order c2 c1 c6 c7 c3 c4 c5, holds both answering chunks in its first three, and with all the weight on one list gives the order of that list.'),
 ('scale-free', 'correctness', L, 'test_the_scale_of_a_list_does_not_matter_to_the_rule',
  'With the keyword scores ten times as large, the similarities in percent, or both, fused returns the same sums; as shipped the similarities in percent turn the order over.'),
 ('lowest-as-missing', 'failure', L, 'test_the_lowest_chunk_of_a_list_gets_what_a_missing_one_gets',
  'The lowest chunk of the keyword list gets 0 from it, as a missing chunk does; when it is taken out, the list is scaled anew, the next lowest chunk falls to 0, and c2 goes from 0.846 to 0.784 though neither of its scores has changed.'),
 ('helpers', 'correctness', L, 'test_ranked_found_and_cell',
  'ranked puts the earlier name first of two equal scores, found counts the answering chunks among some names, and cell prints a score with two decimals or a dash for a chunk the list lacks.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_dictionary',
  'No function changes the two lists or the order of their entries, and every call returns a new dictionary.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that gives the order with the third list and the order it got, and writes nothing to stderr.'),
 ('starter-catches-raw', 'failure', L, 'test_starter_check_catches_a_version_that_adds_the_scores_as_they_come',
  'A version that adds the scores as they come is caught by the first check.'),
 ('starter-catches-late-scale', 'failure', L, 'test_starter_check_catches_a_version_that_scales_the_sum_and_not_the_lists',
  'A version that scales the sum and not the lists is caught by the first check, with the keyword order in what it got.'),
 ('starter-catches-equal-weights', 'failure', L, 'test_starter_check_catches_a_version_that_gives_every_list_the_same_weight',
  'A version that gives every list the same weight puts c6 first, and is caught by the second check.'),
 ('starter-catches-one-unscaled', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_one_list_unscaled',
  'A version that scales the first two lists only is caught by the second or the third check.'),
 ('starter-catches-silent-zip', 'failure', L, 'test_starter_check_catches_a_version_that_lets_zip_drop_a_list_without_a_word',
  'A version whose zip is not strict drops the third list when it has two weights, and is caught by the fourth check.'),
 ('starter-catches-shared-weight', 'failure', L, 'test_starter_check_catches_a_version_that_shares_a_weight_among_the_lists_that_have_a_chunk',
  'A version that divides by the weights of the lists that have a chunk, in place of giving 0 for a missing one, is caught by the first check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_with_a_check_of_its_own_and_an_index_also_prints_the_expected_output',
  'A version written another way, with a length check of its own and an index in place of zip, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-any-number', 'correctness', L, 'test_answer_adds_any_number_of_lists_each_on_one_scale',
  'The answer equals the sum worked out in exact fractions for the three lists and puts the chunks in the order c2 c6 c1 c7 c4 c3 c5; with two lists and a weight of 0.5 each it returns what fused returns to the last digit; one list, no list, and an empty list work; and three unfitting numbers of weights raise ValueError.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s weighted_sum, scaled, fused, and ranked unchanged.'),
 ('scores-fixture', 'correctness', L, 'test_scores_fixture_is_the_lesson_input',
  'scores.json, which the animation runs on, holds exactly the question, the weight, the two lists in their order, and the answering chunks that solution.py defines, and the third list and the weights of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every chunk its two scores, its sum as shipped, its two scaled scores, and its sum with the rule; the three orders; the answering chunks among each first three; and the sums and the order of the practice variation.'),
 ('random-lists', 'correctness', M, 'test_random_lists_are_added_as_exact_fractions_add_them',
  'For two thousand seeded random pairs of lists both sums equal the ones worked out in exact fractions, every sum with the rule lies between 0 and 1, and the order is the order of the exact sums; in 1,394 runs the first three as shipped are the first three of the keyword list, and in 1,604 the rule has other first three.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_adds_one_to_four_random_lists_as_exact_fractions_do',
  'For a thousand seeded random sets of one to four lists with weights, 2,501 lists in all, the practice answer equals the sum worked out in exact fractions.'),
 ('simulated-queries', 'evaluation', M, 'test_the_simulated_queries_are_600_of_two_kinds_with_twenty_chunks_from_each_search',
  'The measurement is 600 simulated queries, 300 of them in the words of the documents, each with twenty chunks from either search and three answering chunks.'),
 ('simulated-single', 'evaluation', M, 'test_each_search_alone_finds_the_answers_of_its_own_kind_of_query',
  'Among its first five the keyword search alone has 961 of 1,800 answering chunks, 859 of them for the queries in the words of the documents, and the vector search alone 1,142, with 242 for those queries.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_sum_finds_1004_of_1800_like_the_keyword_search',
  'The sum that shipped has 1,004 of 1,800 answering chunks among its first five; 2,775 of its 3,000 first-five chunks are the keyword search\'s own first five, and not one is a chunk that only the vector search found.'),
 ('simulated-rule', 'evaluation', M, 'test_with_the_rule_it_finds_1483',
  'The sum with the rule has 1,483 of 1,800 answering chunks among its first five, 726 for the queries in the words of the documents, and 1,317, 1,457, 1,318 and 1,104 with weights of 0.3, 0.4, 0.6 and 0.7.'),
 ('simulated-small-weight', 'evaluation', M, 'test_a_small_weight_hides_the_scale_until_the_scale_changes',
  'A weight of 0.02 on the scores as they come finds 1,453 answering chunks, and 1,289 when every keyword score doubles; the rule finds 1,483 either way.'),
 ('simulated-rank-fusion', 'evaluation', M, 'test_adding_the_places_in_the_two_lists_finds_944',
  'Reciprocal rank fusion of the same two lists finds 944 of 1,800 answering chunks, 564 for the queries in the words of the documents.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_seven_chunks_of_the_lesson_in_numbers',
  'For the seven chunks of the lesson, one of the two answering chunks is among the first three as shipped and both are with the rule, and the most that the similarity can add as shipped is 0.415.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'scale-scores-before-adding-two-rankings',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help search ranks chunks by the sum of a keyword score and a vector similarity. The keyword score has no upper end and runs past ten; the similarity stays between zero and one. So the sum that shipped was the keyword order: the similarity could move a chunk by less than one point, and a chunk that only the vector search had found stood at the bottom.',
  'request': 'A worked Python example of one action: fused(keyword, vector, weight), which brings each list of scores to the scale from 0 to 1 by itself and then returns their weighted sum, with 0 from a list that lacks a chunk; beside fused_shipped, what shipped, which adds the scores as they come; with the exact output for seven chunks and one practice variation, fused_all.',
  'inputs': [
   'KEYWORD and VECTOR, written inline in solution.py: a keyword score for five chunks and a vector similarity for five chunks, seven chunks in all, three of them in both lists',
   'WEIGHT = 0.5, the part of the keyword score in the sum; TOP = 3, the chunks that go to the model; ANSWERS, the two chunks that answer the question',
   'The practice variation adds a third list, how lately a chunk was updated, and one weight for each of the three lists',
  ],
  'outputs': [
   'scaled returns a list on the scale from 0 to 1; fused and fused_shipped return a dictionary with the sum of every chunk of either list; ranked returns the names best first, the earlier name of two equal sums',
   'python solution.py prints for each of the seven chunks its two scores and their sum as shipped, then its two scaled scores and their sum with the rule; then the first three chunks by the keyword score alone (c1 c2 c3), as shipped (c1 c2 c3), and with the rule (c2 c1 c6); then that 1 of 2 answering chunks is among them as shipped and 2 of 2 with the rule; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the sums of two lists and of three, the first three chunks of each (c2 c1 c6 and c2 c6 c1), and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Each list is scaled by itself; a list of one chunk or of equal scores is scaled to 1.0 without a division by zero; a chunk that a list lacks gets 0 from it; of two equal sums the earlier name goes first; the functions never modify their inputs',
   'What shipped is kept in the file, and both versions use the same function for the sum, so that the whole difference between them is what is handed to it',
   'Ordinary Python only: dictionaries of scores, get with a default, a union of two sets, min and max of the values, a guard before a division, sorted with a key, a slice, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of seven chunks, the three lines of first three chunks, the count of answering chunks, and OK',
   'For two thousand seeded random pairs of lists both sums equal sums worked out another way, in exact fractions, and the order is the order of the exact sums',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version with a length check of its own and an index prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 600 simulated queries of two kinds: among the first five it finds 1,004 of 1,800 answering chunks, where the keyword search alone finds 961, the vector search alone 1,142, and the sum with the rule 1,483',
  ],
 },
 'python': {'package': 'score_fusion', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/scores.json', 'description': 'The question, the weight, the two lists of scores in their order, and the answering chunks exactly as solution.py defines them, and the third list and the weights of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('scores.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every chunk its two scores, its sum as shipped, its two scaled scores, and its sum with the rule; the three orders; the answering chunks among each first three; and the sums and the order of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ScoreFusionViz.jsx',
  'description': 'A short animation of the worked example, about thirty-five seconds in all. Seven rows appear, one for each chunk, with its keyword score and its similarity, or a dash for a list that lacks it. On the left the sum as shipped is drawn as a bar in two parts: first the part of the keyword score, then the part of the similarity, which is a sliver at the end of the bar, and the sum is written beside it. The first three by that sum are marked 1st, 2nd and 3rd in amber: c1, c2 and c3, the keyword order; a white dot then marks the two chunks that answer the question, c2 and c6, and a line says that c6 is 6th of 7. On the right each list is brought to the scale from 0 to 1: the parts of the keyword score are drawn, then the parts of the similarity, of like size, with the sums beside them, and the first three are marked in green: c2, c1 and c6. Lines at the bottom name both sets of three and say that the similarity can add 0.415 at most as shipped and each list up to 0.5 on one scale, and the last step gives the first three of the practice variation, with a third list. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/scoreFusionModel.js, a JavaScript port of weighted_sum, scaled, fused, ranked, and the practice answer\'s fused_all that runs on python/fixtures/scores.json and does its arithmetic in the order the Python has it. tests/scale-scores-before-adding-two-rankings-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json to the last digit, which the cited Python check derives from the real functions, that the port scales lists of one chunk, of equal scores, and of none as the Python does, that a row comes before its bars and the parts before their sum, that the widths of the bars are the parts of the sums and the widest part of a similarity as shipped is narrower than the narrowest part of a keyword score, that the places marked are those of the functions, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
