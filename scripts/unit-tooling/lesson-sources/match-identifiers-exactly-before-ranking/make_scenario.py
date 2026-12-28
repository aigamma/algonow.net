"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/match-identifiers-exactly-before-ranking')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_chunks_and_two_queries_with_their_similarities',
  'The input is six help chunks and two queries, each with the similarity of every chunk; no two chunks have one similarity, one chunk has its code in small letters, and no chunk holds the code of the second query.'),
 ('python-constructs', 'correctness', L, 'test_strip_takes_signs_off_the_ends_and_a_set_can_be_asked_whether_it_lies_in_another',
  'strip with signs takes those signs off both ends of a token and none out of its middle; a set holds a value once; the empty set lies in every set; an empty text counts as false; and a dictionary that is taken apart gives its keys.'),
 ('is-identifier', 'correctness', L, 'test_is_identifier_wants_a_digit_and_a_letter',
  'is_identifier is true for E-4012, v2, and A113, and false for a plain number, a version of digits and dots, a date, and a word; 3rd is taken for an identifier.'),
 ('identifiers', 'correctness', L, 'test_identifiers_gives_the_codes_of_a_text_in_capitals_and_without_the_ends',
  'identifiers gives the codes of every chunk and of both queries, equal to ones found with patterns; the same code written three ways, in brackets, in small letters, and with a full stop, is one identifier.'),
 ('shipped-similarity', 'failure', L, 'test_what_shipped_hands_over_the_most_similar_chunks_and_another_error_comes_first',
  'by_similarity hands over the chunks 1 and 2 for both queries, and the chunk that the model reads first is about E-4021; of equal similarities the earlier chunk comes first.'),
 ('by-identifier', 'correctness', L, 'test_by_identifier_ranks_only_the_chunks_that_hold_the_code',
  'by_identifier hands over the chunks 2 and 6 for the first query, and 2, 6, and 3 when six are asked for, equal to a ranking made another way for every number of chunks; every chunk it gives holds the code, in the order of similarity, and the code of the query in small letters finds the same chunks.'),
 ('no-chunk-holds-it', 'failure', L, 'test_no_chunk_holds_the_code_and_none_is_handed_over',
  'For the code that no chunk holds, by_identifier hands over nothing, where what shipped hands over two chunks about other errors; one chunk that holds the code is handed over, however low its similarity.'),
 ('no-identifier', 'correctness', L, 'test_a_query_without_an_identifier_gets_what_shipped',
  'A query without an identifier, with a plain number, or with a version of digits and dots gets the chunks that shipped.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A code written without its hyphen finds nothing; an order number is not seen as an identifier; two codes have to stand in one chunk; a range of codes is not understood; and 3rd is taken for a code.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions build new lists and new sets, sort nothing in place, and change neither the chunks nor the similarities.'),
 ('told-and-numbers', 'correctness', L, 'test_told_puts_numbers_into_words_and_the_two_queries_in_numbers',
  'told joins numbers with the word and; for the two queries what shipped gives the chunks 1 and 2 both times, and the rule gives 2 and 6, and nothing.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what is_identifier gave, and writes nothing to stderr; as shipped the order number is not seen, and the chunk about another order comes first.'),
 ('starter-catches-six-digits', 'failure', L, 'test_starter_check_catches_a_version_that_wants_six_digits',
  'A version that wants more than five digits does not see 88123, and the first check catches it.'),
 ('starter-catches-every-number', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_number_for_an_identifier',
  'A version that takes every token with a digit for an identifier takes 14 and 2024 for one, and the second check catches it.'),
 ('starter-catches-signs-counted', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_signs_and_not_the_digits',
  'A version that counts the signs of a token takes the version 4.0.12 for an identifier, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a list of the digits and a list of the letters, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-five-digits', 'correctness', L, 'test_answer_takes_five_digits_or_more_for_an_identifier_too',
  'The answer takes a token with five digits or more for an identifier, however the digits are written, and decides every token with fewer digits as the worked example does; for the order query it hands over the chunks 2 and 4, and the codes of the worked example are found as before. A date in digits and an amount of money are taken for identifiers too.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the identifiers and the two rankings of the worked example, and the starter has its is_identifier.'),
 ('chunks-fixture', 'correctness', L, 'test_chunks_fixture_is_the_lesson_input',
  'chunks.json, which the animation runs on, holds exactly the chunks, the queries with their similarities, and the number of chunks to hand over that solution.py defines, and the input of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the chunks with their identifiers, and for each query its identifiers, the similarities, what shipped hands over, the chunks that hold the identifiers, and what the rule hands over; and the practice variation.'),
 ('simulated-set', 'evaluation', M, 'test_the_set_is_390_pages_and_310_queries',
  'The measurement is 390 seeded help pages, one for each of 300 error codes, 30 overviews that name three codes each, and 60 guides without a code, and 310 queries: 200 about a code that has a page, 50 about a code that has none, and 60 without a code.'),
 ('simulated-oracle', 'correctness', M, 'test_the_identifiers_and_the_rankings_are_the_ones_made_another_way',
  'For all 390 pages the identifiers equal the ones found with patterns, and for every seventh query the rankings equal the ones made another way.'),
 ('simulated-similarity', 'evaluation', M, 'test_by_similarity_the_first_chunk_holds_the_code_for_52_of_200_queries',
  'With a similarity over letter triples, the most similar page holds the code that was asked for 52 of 200 queries, and one of the first two for 63.'),
 ('simulated-rule', 'evaluation', M, 'test_by_the_rule_the_first_chunk_holds_the_code_for_all_200',
  'By the rule every chunk that is handed over holds the code, for all 200 queries; for 159 the first chunk is the page of the code itself, and for the others an overview that names it.'),
 ('simulated-no-page', 'evaluation', M, 'test_for_a_code_without_a_page_what_shipped_answers_with_another_code_50_times_of_50',
  'For 50 queries about a code that has no page, the most similar page, the page with the most shared words, and the first page of their fusion are each about another code 50 times, and the rule hands over nothing 50 times.'),
 ('simulated-no-code', 'evaluation', M, 'test_a_query_without_a_code_gets_the_same_chunks_both_ways',
  'For 60 queries without a code, the rule gives exactly the chunks that shipped.'),
 ('simulated-rivals', 'evaluation', M, 'test_shared_words_put_the_code_first_for_162_queries_and_fusion_for_158',
  'A ranking by shared words puts a chunk with the code first for 162 of 200 queries, and its fusion with the similarity for 158.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_two_queries_of_the_lesson_in_numbers',
  'For the lesson: the chunks 1 and 2 as shipped for both queries, and by the rule the chunks 2 and 6, and none.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'match-identifiers-exactly-before-ranking',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s support assistant finds help chunks by similarity, and hands the two most similar ones to the model. A customer asked what error E-4012 means. The most similar chunk was about E-4021, another error, on a page that happens to be worded like the question, and the assistant explained the wrong error. Asked about a code that has no page at all, it was handed two chunks about other errors.',
  'request': 'A worked Python example of one action: by_identifier(query, chunks, scores, k), which hands over the k most similar chunks among those that hold every identifier of the query, with is_identifier and identifiers, which find the identifiers of a text; beside by_similarity, which is what shipped; with the exact output for six chunks and two queries and one practice variation, in which an order number without a letter is an identifier too.',
  'inputs': [
   'CHUNKS, QUERIES, K, and ENDS, written inline in solution.py: six help chunks, a dictionary from each of two queries to the similarity of every chunk, the number of chunks to hand over, and the punctuation that can stand at the ends of a token',
   'The practice variation has four chunks about orders, one query, and its similarities',
  ],
  'outputs': [
   'is_identifier returns True or False; identifiers returns a set of texts; by_similarity and by_identifier return a list of chunk numbers from 1, the most similar first',
   'python solution.py prints the identifiers of each chunk, then for each query the chunks that shipped and the chunks by the rule, or that no chunk holds the identifier, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the query, its identifier, the chunks that shipped, the chunks by the rule, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the similarities are given',
   'Capitals and punctuation at the ends do not hide an identifier; a plain number is no identifier; a query without an identifier gets what shipped; if no chunk holds the identifier, the result is an empty list; of equal similarities the earlier chunk comes first; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same chunks',
   'Ordinary Python only: a dictionary from a text to a list, isdigit and isalpha on single signs with two names set in a loop, split, strip with signs, upper, a set with add, one set inside another, sorted with a key and a minus sign, a slice for the first few, or for an empty text, a list as a condition, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the identifiers of each chunk, the chunks that each way hands over for each query, and OK',
   'The identifiers equal ones found with patterns, and every ranking equals one made by a filter and a stable sort, for the lesson and for 390 seeded pages with 310 queries',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded pages: the most similar page holds the code that was asked for 52 of 200 queries, and for a code without a page it is about another code 50 times of 50, where the rule holds the code for all 200 and hands over nothing 50 times',
  ],
 },
 'python': {'package': 'exact_ids', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chunks.json', 'description': 'The six chunks, the two queries with their similarities, the number of chunks to hand over, and the punctuation exactly as solution.py defines them, and the input of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('chunks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The chunks with their identifiers, for each query its identifiers and similarities with what each way hands over, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ExactIdsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The query stands at the top, and the six chunks come in as rows of text, each with its number and a bar for its similarity to the query. In a column for what shipped, the two most similar chunks are marked as handed over; the first of them is about E-4021. Then the code of the query turns green in the query, and the codes in the chunks are colored row by row: green where it is the code of the query, in the chunks 2, 3, and 6, and violet for another code. The chunks that do not hold the code fade, and in a column for the rule the chunks 2 and 6 are marked as handed over. Below, a second query asks about E-4099: what shipped hands over the chunks 1 and 2 again, and by the rule no chunk holds that code. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/exactIdsModel.js, a JavaScript port of is_identifier, identifiers, by_similarity, and by_identifier, and of the is_identifier of the practice answer, that runs on python/fixtures/chunks.json. tests/match-identifiers-exactly-before-ranking-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that the identifiers and every ranking equal ones made another way, with patterns and by picking the most similar chunk again and again, for the lesson and for sixty seeded cases with codes that look alike and equal similarities. The test also asserts that every row holds the whole text of its chunk and a bar as long as its similarity, that the code of the query is green wherever it stands and another code violet, that a row is colored only when the marking has reached it, that the chunks that do not hold the code fade only when the rule has made its candidates, that the marks of both columns stand at the right rows, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
