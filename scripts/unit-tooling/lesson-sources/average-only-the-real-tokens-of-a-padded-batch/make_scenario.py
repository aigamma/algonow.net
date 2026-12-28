"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/average-only-the-real-tokens-of-a-padded-batch')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_batch_of_three_texts_filled_up_to_six_places',
  'Three texts with 2, 6 and 3 real tokens, each row filled up to the 6 places of the longest with the vector of a pad, minus 2.0 and 2.0; the mask of a row has its ones first; and the query has the two tokens of the first text in the other order.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number is that many of its parts; a place of a list can be divided where it stands; zip with strict stops when one of its lists is shorter; join puts texts together; and a number with two places is rounded, a 5 after the last place going to the even digit.'),
 ('mean-of-row', 'correctness', L, 'test_mean_of_row_takes_every_vector_of_a_row',
  'mean_of_row gives 0.0 and 1.67 for the first row, 3.0 and 3.0 for the second and minus 0.5 and 3.0 for the third; a text alone, without pads, gives 4.0 and 1.0; and on 200 seeded rows each place equals the mean of that place.'),
 ('mean-of-real', 'correctness', L, 'test_mean_of_real_takes_the_vectors_where_the_mask_is_one',
  'mean_of_real gives 4.0 and 1.0, 3.0 and 3.0, and 1.0 and 4.0 for the three texts; a pad in the middle of a row is left out like one at its end; and on 200 seeded rows the result is exactly the mean of the same text alone, whatever stands at the pads.'),
 ('mean-of-real-refuses', 'failure', L, 'test_mean_of_real_refuses_a_row_without_a_real_token_and_a_mask_of_another_length',
  'A row whose mask has no 1 raises ValueError and is not given a vector of zeros; a mask that is shorter or longer than its row raises ValueError too.'),
 ('cosine', 'correctness', L, 'test_cosine_tells_how_nearly_two_vectors_point_the_same_way',
  'cosine gives 1.0 for the same direction, also for a vector twice as long, minus 1.0 for the opposite direction and 0.0 for a right angle; 4 and 1 against 3 and 3 is 0.857; a vector of zeros raises ZeroDivisionError; and on 200 seeded pairs it equals a second way to it and does not change when a vector is made three times as long.'),
 ('closest', 'correctness', L, 'test_closest_gives_the_first_text_with_the_largest_cosine',
  'closest gives the name and the cosine of the nearest text; of two texts that are equally near the first is given; one text is the closest however far it is; and an index without a text gives no name.'),
 ('shown', 'correctness', L, 'test_shown_writes_a_vector_with_two_places',
  'shown writes each number with two places at the right of a width of 5, with a comma and a space between the numbers, inside square brackets.'),
 ('shipped', 'failure', L, 'test_as_shipped_a_short_text_in_a_batch_is_mostly_the_vector_of_a_pad',
  'As shipped the vector of the first text is two parts its own mean and four parts the vector of a pad; the query, which has the same two tokens, finds billing and plans with a cosine of 0.86, and the right page has 0.24; and the vector changes with the number of pads beside the text.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_a_text_has_the_same_vector_alone_and_in_any_batch',
  'With the rule the first text is 4.0 and 1.0 in the batch, alone, with another vector at its pads, and in a batch ten places wider; that is the vector of the query, which finds it with a cosine of 1.00.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the batch, the query and the vector of a pad as they were, though every pad of the batch is the same list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about the vector 3.0 and 4.0, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_gives_the_vector_back_and_a_long_vector_wins',
  'As shipped unit gives a copy of the vector; in the practice files the vector of billing and plans is twice as long as in the worked example, so its dot product with the query is 30 where that of the right page is 17, though its cosine is 0.86.'),
 ('starter-catches-wrong-length', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_the_wrong_length',
  'Six wrong versions are reported by the first check, each with what it gives: among them a division by the sum of the numbers, by the sum of the squares without its root, and by the largest number, and a version that returns nothing.'),
 ('starter-catches-changed-input', 'failure', L, 'test_starter_check_catches_a_version_that_changes_the_vector_it_was_given',
  'A version that puts the right numbers into the list that was handed in, and one that empties that list, are reported by the second check.'),
 ('starter-catches-zeros', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_refuse_a_vector_of_zeros',
  'A version that divides by zero for a vector of zeros, one that gives the zeros back and one that gives nothing are reported by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Four versions written another way, among them one with math.hypot and one that copies the list and divides it where it stands, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: the closest text by dot product: reset a password.'),
 ('answer-unit', 'evaluation', L, 'test_answer_gives_a_vector_of_length_one_with_the_same_direction',
  'With the answer 3 and 4 become 0.6 and 0.8; a vector of zeros is refused with a ValueError; and on 200 seeded vectors the result has a length of one, the direction of the vector that was handed in, and a dot product with another unit vector that equals the cosine of the two.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same vectors and the same query.'),
 ('seeded-index', 'correctness', M, 'test_the_index_has_300_pages_of_ten_lengths_and_a_pad_that_is_no_vector_of_zeros',
  'The seeded index has 300 pages with 4,181 tokens in all, from 28 pages of 3 tokens to 31 pages of 45; a query has 3 to 6 tokens; every vector has 12 numbers, and the vector at a pad has a length of 2.27.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_index_is_the_same_every_time_and_another_seed_gives_another',
  'The index is the same every time, and another seed gives another.'),
 ('seeded-batches', 'correctness', M, 'test_a_batch_is_filled_up_to_its_longest_page_and_two_places_in_three_hold_a_pad',
  'In batches of 16 in the order the pages came there are 12,540 places, of which 8,359 hold a pad; only 38 pages are as long as their batch; sorted by length the batches have 407 pads, and in batches of 64 every row has 45 places.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_77_of_300_queries_find_their_page_and_no_page_of_three_tokens_is_found',
  'With the mean of the whole row 77 of 300 queries find their page: none of the 86 pages with 3, 4 or 5 tokens and all 31 pages of 45 tokens; the vector of a page of 3 tokens has a cosine of 0.99 with the vector of a pad.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_210_queries_find_their_page_and_the_vectors_are_those_of_pages_embedded_alone',
  'With the mean of the real tokens 210 of 300 queries find their page, and every one of the 300 vectors is the vector of its page embedded alone, which takes 300 calls of the model and not 19.'),
 ('seeded-batch-dependence', 'failure', M, 'test_the_vector_of_a_page_as_shipped_depends_on_the_batch_it_shares',
  'As shipped 262 pages have another vector in a batch of 16 than alone, and 64 yet another in batches of 64, which find 68 pages; with the rule all 300 have one vector.'),
 ('seeded-sorted', 'evaluation', M, 'test_sorting_the_pages_by_length_leaves_few_pads_and_nearly_repairs_what_shipped',
  'With the pages sorted by length before they are batched the mean of the whole row finds 203 pages, 7 fewer than the rule; 215 pages have the right vector and 85 do not; on another seed it finds 205, as many as the rule.'),
 ('seeded-zeros', 'evaluation', M, 'test_a_model_that_writes_zeros_at_a_pad_hides_the_fault_from_the_cosine',
  'If the model wrote zeros at a pad the mean of the whole row would have the direction of the mean of the real tokens, and the cosine would find the same 210 pages; by the dot product 38 pages are found where the vectors of the rule find 118.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_on_the_index_the_dot_product_of_unit_vectors_finds_what_the_cosine_finds',
  'By the plain dot product the vectors of the rule find 118 pages; made into vectors of length one by the answer they find 210, and for every one of the 300 queries the closest page by dot product is the closest page by cosine.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'As shipped the first text is 0.00 and 1.67 and the query finds billing and plans with 0.86; with the rule it is 4.00 and 1.00 and the query finds it with 1.00; the dot products of the practice file are 17, 30 and 8 as kept and 1.00, 0.86 and 0.47 with a length of one.'),
 ('batch-fixture', 'correctness', M, 'test_batch_fixture_is_the_lesson_input',
  'python/fixtures/batch.json is the vector of a pad, the three texts with their rows and masks, the query, and the vectors and the query of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each text its row, its mask, its mean as shipped and by the rule and how near each lies to the query; the query; the closest text each way; and the dot products of the practice variation by both versions.'),
 ('checks-fixture', 'correctness', M, 'test_checks_fixture_is_what_the_lesson_files_give_for_other_inputs',
  'python/fixtures/checks.json holds what the lesson files give for 13 rows, 13 pairs of vectors, 6 small indexes and 10 vectors made by hand; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'average-only-the-real-tokens-of-a-padded-batch',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'The search of Orbit keeps one vector for each help page: the mean of the vectors that the embedding model writes for the tokens of the page. To embed many pages at once they are sent as a batch, and every row of a batch is filled up with pads to the length of the longest text. The model writes a vector at every position, also at a pad. The code that shipped took the mean of each whole row, so a short page that shared a batch with a long one was mostly the vector of a pad, and a query, which is embedded alone, no longer found it. No error was raised.',
  'request': 'A worked Python example of one action: take the mean of the token vectors only where the mask of the row is 1, and divide by the number of ones. With the mean of the whole row that shipped beside it on the same batch of three texts, the exact output, and one practice variation that gives a vector a length of one.',
  'inputs': [
   'BATCH, written inline in solution.py: three texts, each a name, a row of token vectors filled up to six places, and the mask of the row',
   'PAD: the vector that the model writes at a pad; QUERY: the token vectors of a query that was embedded alone',
   'No files, no network and no clock: the batch and the query are in the file',
  ],
  'outputs': [
   'mean_of_row returns the mean of every vector of a row, as shipped; mean_of_real returns the mean of the vectors where the mask is 1; cosine returns how nearly two vectors point the same way; closest returns the name of the nearest text and its cosine; shown returns a vector as it is printed',
   'python solution.py prints for each text its real tokens, the length of its row, its vector as shipped and its vector with the rule; then the query, its closest text each way, the first text alone, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each text the dot product as kept and with a length of one, the closest text by dot product, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A row whose mask has no 1 stops with ValueError, and so does a mask of another length than its row; a vector of zeros stops the cosine with ZeroDivisionError; the batch that is handed in is not changed by the functions',
   'What shipped is in the file as mean_of_row, and is run on the same batch',
   'Ordinary Python only: a list of zeros made by multiplying, a loop over the places of a list, a division of a place where it stands, zip with strict over two lists, a number asked directly as true or false, raise with a message, the square root, a loop over the names of a dictionary, two names set in one line and a pair returned, join, an index and a slice in a row, widths and places in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the query finds billing and plans with a cosine of 0.86, and with the rule reset a password with 1.00',
   'On 200 seeded rows the mean of the real tokens is exactly the mean of the same text alone, whatever stands at the pads',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for eleven wrong versions; four versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded index of 300 pages embedded in batches of 16, 77 queries find their page as shipped and 210 with the rule, whose vectors are those of the pages embedded alone; the rivals are measured too: batches sorted by length, one page to a call, larger batches, and a model that writes zeros at a pad',
  ],
 },
 'python': {'package': 'masked_mean', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/batch.json', 'description': 'The vector of a pad, the three texts with their rows and masks exactly as the file defines them, the query, and the vectors and the query of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('batch.json')},
  {'path': 'python/fixtures/checks.json', 'description': 'What the lesson files give for inputs made by hand: for 13 rows the mean of the row and the mean of its real tokens, each also as it is printed; the cosine of 13 pairs of vectors; the closest text of 6 small indexes; and the unit vector of 10 vectors by both versions of the practice variation; the test of the animation holds its port of the functions against this file.', 'sha256': sha('checks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the three texts its row, its mask, its mean as shipped and by the rule, and how near each lies to the query; the query; the closest text each way; the first text alone; then the dot products of the practice variation by both versions, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/MaskedMeanViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each text has a line: its name and the vectors that the model writes for its tokens. Then the pads fill every row up to the six places of the longest text, dim, each with the vector that the model writes at a pad. In red, as shipped, the mean of each whole row, with a red box where it is not the mean of the real tokens. Then the mask under every vector, a 1 or a 0, and in green the rule: the mean where the mask is 1. Then the query and its closest text both ways. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/maskedMeanModel.js, a JavaScript port of mean_of_row, mean_of_real, cosine, closest and shown, and of the unit and dot of both practice files, that really takes the means of python/fixtures/batch.json. tests/average-only-the-real-tokens-of-a-padded-batch-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/checks.json for other inputs, and checks what is drawn at every sampled moment.',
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
