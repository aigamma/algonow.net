"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-shards-with-the-counts-of-the-whole-index')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_documents_in_two_shards',
  'The input is five documents of three words in each of two shards: every billing page says invoice and four say download, one API page has each word, and four billing pages have both words of the query.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A set holds a word once and answers in; empty braces are a dictionary; update puts the documents of every shard into one dictionary; pairs sort by their first part and then by their second; a function hands back two values; a word in every document weighs log 2.'),
 ('shipped-own-counts', 'failure', L, 'test_as_shipped_every_shard_scores_with_its_own_counts_and_two_pages_with_one_word_come_first',
  'As shipped the API shard gives each word of the query a weight of log 6 and the billing shard log 2 and log 2.25, so two API pages with one word each come before the four billing pages with both.'),
 ('counts', 'correctness', L, 'test_counts_tells_the_documents_of_a_shard_and_those_that_have_each_word',
  'counts gives the number of documents of a shard and, in the order of the query, how many of them have each word; a word that no document has counts nothing.'),
 ('score', 'correctness', L, 'test_score_adds_a_weight_for_every_word_of_the_query_that_a_document_has',
  'score adds log(1 + total / count) for every word of the query that a document has, and nothing for a document with no word of it, so a count of nothing is never divided by.'),
 ('best', 'correctness', L, 'test_best_puts_the_highest_score_first_and_equal_scores_by_name',
  'best gives the k highest scores as pairs of a name and a score, equal scores by name, the whole list for a k beyond it, and leaves the list it was given as it was.'),
 ('whole-counts-search', 'evaluation', L, 'test_with_the_counts_of_the_whole_index_the_shards_do_not_matter',
  'With the counts of the whole index the four billing pages with both words come first; on 300 seeded indexes the search gives the best of one shard with every document, however the documents are put into shards.'),
 ('whole', 'correctness', L, 'test_whole_adds_up_the_counts_of_the_shards',
  'whole adds up the documents and the counts of every word over the shards; a shard with no document adds nothing.'),
 ('lines', 'correctness', L, 'test_matched_told_complete_and_counted_say_what_the_lines_of_the_output_say',
  'matched gives the words of the query that a document has in the order of the query, told and counted write the lines of the output, and complete counts the results with every word.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the index and the query as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK with the four results that it found, and writes nothing to stderr.'),
 ('starter-catches-share', 'failure', L, 'test_starter_check_catches_a_version_that_rounds_the_share_up',
  'A version in which every shard sends its share and one more still leaves out a billing page with both words, and is caught by the first check.'),
 ('starter-catches-everything', 'failure', L, 'test_starter_check_catches_a_version_in_which_a_shard_sends_every_document',
  'A version in which a shard sends every document that has a word, and one that asks no shard at all, are caught by the second check.'),
 ('starter-catches-order', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_put_in_order_what_the_shards_send',
  'A version that keeps the first k of what the shards sent, in the order of the shards, is caught by the third check, a query whose best page is in the second shard.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that adds the lists of the shards together and sorts them with a key function prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-best-k', 'evaluation', L, 'test_answer_gives_the_best_k_of_the_whole_index_and_no_shard_sends_more_than_k',
  'The answer gives the four billing pages with both words while the shards send 4 and 2 results; on 300 seeded indexes it gives the best k of one shard with every document, and no shard sends more than k.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with counts, score, best, and whole of the worked example and its index.'),
 ('index-fixture', 'correctness', L, 'test_index_fixture_is_the_lesson_input',
  'python/fixtures/index.json is the ten documents and the query of the lesson files, with the words of a document in the order of the alphabet.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the counts of every shard and of the whole index, both scores of every document, the best three of both searches, and what both versions of the practice variation give and send.'),
 ('seeded-index', 'correctness', M, 'test_the_seeded_index_is_1200_documents_of_four_products_and_400_queries',
  'The seeded index is 1,200 documents of four products with 400 queries, in four shards by product or at random, and the same seed gives the same index.'),
 ('seeded-by-product', 'failure', M, 'test_by_product_the_counts_of_a_shard_put_a_page_with_every_word_first_for_259_of_400_queries',
  'With shards by product the first result has both words of the query for 259 of 400 queries as shipped, and 614 of 1,171 places among the best three are filled by a document with both; with the counts of the whole index all are.'),
 ('seeded-word', 'evaluation', M, 'test_a_word_of_a_product_is_everywhere_in_its_own_shard_and_rare_in_the_others',
  'The word of a product that a query has is in 80.6 documents of the shard of its product and in 3.5 of each other shard, on average.'),
 ('seeded-first-query', 'failure', M, 'test_the_first_query_gets_three_pages_with_one_word_as_shipped',
  'For the first query the word of the product is in 84 documents of its own shard and in 3 of another: as shipped the best three are pages of that other shard with one word, and with the rule pages with both.'),
 ('seeded-random', 'evaluation', M, 'test_with_the_documents_spread_at_random_both_ways_find_the_same',
  'With the same documents spread at random into four shards, both ways put a document with every word first for all 400 queries.'),
 ('seeded-unequal', 'evaluation', M, 'test_shards_of_different_sizes_tell_the_same_story',
  'With shards of 600, 300, 200, and 100 documents the first result has both words for 273 of 400 queries by product as shipped, and for 400 at random.'),
 ('seeded-practice', 'evaluation', M, 'test_a_share_of_the_best_eight_from_every_shard_keeps_1328_of_3200',
  'For the best 8 of four shards a share of 2 from each shard keeps 1,328 of 3,200 results and gives no query its right list; 8 from each shard gives the best 8 of the index and sends 12,781 results where the shares send 3,200.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the first result has both words for 269 of 400 queries by product as shipped, and for all 400 at random.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-shards-with-the-counts-of-the-whole-index',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help center search keeps its documents in two shards, one for each product. A word of the query weighs more the fewer documents have it, and every shard counted in its own documents. Nearly every billing page says invoice, so the word weighed little there, and it weighed much in the API shard, where one page has it. For the query download invoice two API pages with one of the words came before every billing page that has both.',
  'request': 'A worked Python example of one action: ask every shard in how many of its documents each word of the query is, add the counts up, and score every shard with those same counts. With the search that shipped beside it, the exact output for ten documents in two shards, and one practice variation in which every shard sends its best k results.',
  'inputs': [
   'SHARDS, written inline in solution.py: two shards of five documents each, every document a set of three words; and QUERY, two words',
   'No files and no network: a shard is a dictionary from the name of a document to the set of its words',
  ],
  'outputs': [
   'counts returns the number of documents and the count of every word of the query; score the sum of the weights of the words that a document has; whole the counts of all shards added up; search_as_shipped and search the best k as pairs of a name and a score',
   'python solution.py prints the counts of each shard, the best three as shipped with their scores and words, the counts of the whole index, the best three with the rule, how many of each three have every word of the query, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the best four with their scores, how many results each shard sent, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A word weighs log(1 + total / count), worked out only for a document that has it; equal scores come by name; the index and the query are not changed',
   'What shipped is in the file as search_as_shipped, on the same index',
   'Ordinary Python only: a set with braces and in, a dictionary of dictionaries with values and items, two values from one function, math.log, get, a sort of pairs with a minus sign, a slice, update, .2f, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: a1, a2, and b1 as shipped, of which one has every word, and b1, b2, and b3 with the rule, of which all three have',
   'On seeded indexes the search of the rule gives what one shard with every document gives, however the documents are put into shards',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded index of 1,200 documents in four shards by product the first result has every word for 259 of 400 queries as shipped and for all 400 with the rule; the limit is measured too: with the documents spread at random both ways give 400 of 400',
  ],
 },
 'python': {'package': 'whole_counts', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/index.json', 'description': 'The ten documents in two shards and the query exactly as the files define them, with the words of a document in the order of the alphabet; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('index.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The counts of every shard and of the whole index, for every document the words of the query that it has and its score with each set of counts, the best three and their number with every word for both searches, and what both versions of the practice variation give and send, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/WholeCountsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Ten documents come in under their two shards, each with the words of the query that it has, and each shard gets its own counts. Red bars grow for the scores as shipped: two API pages with one word each have the longest, and a billing page with both words is third. Then the counts of the whole index appear and green bars grow for the scores of the rule: the four billing pages with both words have the longest. A line compares one page of each kind both ways, three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/wholeCountsModel.js, a JavaScript port of counts, score, best, search_as_shipped, whole, search, and matched, and of both versions of the search of the practice variation, that really scores the documents of python/fixtures/index.json. tests/score-shards-with-the-counts-of-the-whole-index-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded indexes against scores worked out another way, and checks what is drawn at every sampled moment.',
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
