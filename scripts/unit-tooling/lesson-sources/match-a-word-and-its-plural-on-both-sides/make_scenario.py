"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/match-a-word-and-its-plural-on-both-sides')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_pages_and_four_queries_that_have_the_other_form_of_their_words',
  'Four pages of six or eight words and a query for each; a query writes the plural where its page has the singular, or the other way round, so as written a query and its page share no word or one small word, and without the plural endings two or three.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'endswith takes one ending or a tuple of endings; a slice with a negative end leaves the last letters off; split without an argument cuts at blanks of any length; a set holds each word once, and & gives the words that two sets share; a truth value adds one or nothing; and an f-string pads a text and chooses between two texts.'),
 ('plain', 'correctness', L, 'test_plain_gives_the_words_of_a_text_in_small_letters',
  'plain gives the words of a text in small letters, cut at blanks, tabs and line ends of any length, and an empty list for an empty text.'),
 ('stem', 'correctness', L, 'test_stem_cuts_a_plural_ending_and_leaves_short_words_and_words_in_ss_and_us',
  'stem gives refund for refunds and policy for policies; ties gives tie; address, status, bus and gas are left as they are; news gives new and movies gives movy; and for 400 seeded words a second call changes nothing, and only a word that ends in s is changed.'),
 ('stemmed', 'correctness', L, 'test_stemmed_reads_a_text_word_by_word',
  'stemmed makes the letters small before a word is looked at, so a word in capital letters loses its ending too; and addresses gives addresse, which is the case of the practice variation.'),
 ('best', 'correctness', L, 'test_best_gives_the_page_with_the_most_words_of_the_query',
  'best gives the page with the most words of the query and their number, as a pair; of pages with as many words the first; a word that stands twice counts once; no page and no word in common give None and 0; and for 100 seeded searches it gives what a second count gives.'),
 ('shipped', 'failure', L, 'test_as_shipped_one_query_finds_its_page_by_a_small_word_two_find_another_page_and_one_nothing',
  'As written the query about a refund and the query about invoices both find the page about a policy, by the word for; the query about deliveries finds nothing; and the query about addresses finds its page by the word on: the right page for 1 of 4.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_every_query_finds_its_page_by_two_or_three_words',
  'With the rule on both sides each query finds its page: by card and refund, by delivery and policy, by for, invoice and order, and by account and on.'),
 ('one-side', 'failure', L, 'test_the_rule_on_one_side_alone_finds_no_more_than_no_rule_and_can_find_less',
  'A query for refunds and cards shares one word with the page about refunds as written, and two with the rule on both sides; with the rule on the page alone it shares none, since the page then says refund and the query refunds.'),
 ('told', 'correctness', L, 'test_told_says_what_a_search_found',
  'told gives the name of the page with the number of words in brackets, word for one and words for any other number, and nothing when no page was found.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the pages and the queries as they were, and every call gives a list of its own.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about what stem gives for boxes, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_cuts_as_the_worked_example_cuts',
  'The practice file has the pages of the worked example and its last query; as shipped boxes gives boxe and addresses gives addresse, the query finds its page by two words, and for 300 seeded words and searches both practice files do what the worked example does, apart from the words that the answer cuts another way.'),
 ('starter-catches-late', 'failure', L, 'test_starter_check_catches_a_version_whose_new_test_comes_after_the_test_for_an_s',
  'A version whose new test comes after the test for a plain s never reaches it, and is reported by the first check.'),
 ('starter-catches-x-alone', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_after_x_alone_and_one_that_cuts_a_letter_too_many',
  'A version that cuts es after x alone, and one that cuts three letters after ss, are each reported by the second check.'),
 ('starter-catches-every-es', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_es_from_every_word',
  'A version that cuts es from every word is reported by the third check: invoices gives invoic.'),
 ('starter-catches-one-s', 'failure', L, 'test_starter_check_catches_a_version_that_looks_for_one_s_before_the_es',
  'A version that looks for one s before the es is reported by the fourth check: cases gives cas.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one with a test for each ending and one that compares slices, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: addresses on accounts finds address by 3 words.'),
 ('answer-es', 'evaluation', L, 'test_answer_cuts_es_after_ss_and_after_x',
  'The answer gives address for addresses and box for boxes; invoices, cases and houses lose their s alone; wishes, batches and bonuses are not joined with their words by it either; and the query about addresses finds its page by account, address and on.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same pages, query and words.'),
 ('word-list', 'correctness', M, 'test_the_list_has_sixty_words_with_their_plurals_and_five_pairs_that_are_no_plural',
  'The list has sixty real words with their plurals, 30 that add an s, 10 that change y to ies, 10 that add es, 4 that end in ie and 6 that follow no rule, and five pairs that are not one word and its plural, like news and new.'),
 ('rule-joins', 'evaluation', M, 'test_the_rule_joins_forty_of_the_sixty_pairs_and_also_five_pairs_that_are_not_one_word',
  'The rule brings all 30 plurals in s and all 10 in ies to the form of their word, and none of the 10 in es, of the 4 words in ie and of the 6 that follow no rule: 40 of 60. It also reads news as new, customs as custom, goods as good, premises as premise and means as mean.'),
 ('answer-and-harsh-join', 'evaluation', M, 'test_the_answer_of_the_practice_variation_joins_six_more_and_a_harsh_rule_joins_fewer_and_mixes_more',
  'The answer of the practice variation joins 46 of the 60 pairs: address, box, tax, class, process and inbox more, and not batch, wish, bonus and crash. A rule that cuts the first of fourteen endings joins 36, and makes one word of police and policy, of universe and university, of organ and organization, and of bus and busy.'),
 ('one-letter-apart', 'evaluation', M, 'test_a_match_of_words_one_letter_apart_joins_the_plurals_that_add_one_letter_and_takes_change_for_charge',
  'One letter apart are the 30 plurals in s, the 4 words in ie and 2 of the odd ones, 36 of 60 pairs, and no plural in ies or es; and 13 more pairs of the list, among them change and charge, wish and with, and get and set.'),
 ('seeded-runs', 'correctness', M, 'test_a_run_has_300_pages_of_seven_or_eight_words_and_2000_queries_of_two_or_three',
  'A seeded run has 300 pages, each with two of the sixty words in their singular or plural and five small words, now and then with a word like news, and 2,000 queries that ask for the two words of a page; of 10,000 queries 2,421 write both words as their page does, 5,054 one of them, and 2,525 neither.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_runs_are_the_same_every_time_and_another_seed_gives_another',
  'The runs are the same every time, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_a_search_finds_its_page_for_36_in_100_queries',
  'Read as written, 3,575 of 10,000 queries find their page: 2,381 of the 2,421 that write both words as the page does, 1,194 of the 5,054 that write one of them so, and none of the 2,525 that write neither.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_on_both_sides_it_finds_68_in_100_and_on_one_side_alone_fewer_than_with_no_rule',
  'With the rule on both sides 6,829 of 10,000 queries find their page: 3,993 of the 4,221 whose two words have a plural in s or ies, and 2,836 of the others. With the rule on the query alone 3,144 find it, and on the pages alone 2,934: fewer than the 3,575 with no rule.'),
 ('seeded-second-calculation', 'correctness', M, 'test_a_second_calculation_by_a_slow_search_agrees',
  'A slow search that scores every page for every query gives the same two numbers for the first run: 711 as written and 1,378 with the rule.'),
 ('seeded-rivals', 'evaluation', M, 'test_the_answer_finds_more_a_harsh_rule_fewer_and_a_match_one_letter_apart_nearly_as_many_as_the_rule',
  'With the answer of the practice variation 7,486 of 10,000 queries find their page; with the rule of fourteen endings 6,390; and with a match of words that are one letter apart, on the words as written, 6,611, where the rule finds 6,829.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'What each query finds as written and with the rule, how the rule reads the query about deliveries, what stem and the answer give for addresses, what the answer finds for the last query, and the sums 40, 46 and 36 of the pairs that the three rules join.'),
 ('search-fixture', 'correctness', M, 'test_search_fixture_is_the_lesson_input',
  'python/fixtures/search.json is the four pages and the four queries of the worked example, with the query and the words of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the words of each page as written and with the rule; for each query its words, the count of every page, the page that is found and what it is called, both ways; how many queries find their page each way; and the practice variation with both versions.'),
 ('matching-fixture', 'correctness', M, 'test_matching_fixture_is_what_the_lesson_files_give_for_other_words_and_searches',
  'python/fixtures/matching.json holds what the lesson files give for 212 words, with both versions of the practice variation, for 8 texts, for 8 searches made by hand and for 40 seeded searches; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'match-a-word-and-its-plural-on-both-sides',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'The help center of Orbit has a keyword search: it cuts a question and every page into words and gives the page that has the most words of the question. A customer asks about a refund, and the page says refunds; to the search those are two words. So a question finds a page by a small word like for, or it finds nothing. Nothing fails, and the customer reads the wrong page.',
  'request': 'A worked Python example of one action: cut the plural ending from a word with one function, and read the words of the question and the words of every page with that same function, so that a word and its plural match. With the search on the words as written beside it on the same four pages and four queries, the exact output, and one practice variation in which the ending es is cut after ss and after x.',
  'inputs': [
   'PAGES, written inline in solution.py: four help pages, each a name with a short text',
   'QUERIES: four queries, each with the name of the page that it is for; a query writes the plural where its page has the singular, or the other way round',
   'No files and no network: a page is a text, and a query is a text',
  ],
  'outputs': [
   'plain returns the words of a text in small letters; stem returns a word without its plural ending; stemmed returns the words of a text with that rule; best returns the page that has the most words of a query, with their number, for whichever of the two functions it is handed; told returns that as a text',
   'python solution.py prints for each query what it finds as shipped and with the rule, for how many queries the right page is found each way, how the rule reads one query, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the stems of five words, what the last query finds, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'One function reads the words of the query and of every page; a short word and a word that ends in ss or us are left as they are; of pages with as many words the first is found, and no word in common gives None and 0; the pages and queries that are handed in are not changed by the functions',
   'What shipped is in the file as plain, and is run on the same pages and queries',
   'Ordinary Python only: lower and split in a row, endswith with one ending and with a tuple of endings, a slice with a negative end, and with not, a list built in a loop, sets and the words that two sets share, a function handed over as a value, the items of a dictionary, two names set in one line and a pair returned, a choice inside an f-string and widths, a truth value added as a number, join, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the right page is found for 1 of 4 queries, by 1 word at most, and with the rule for 4 of 4',
   'stem is checked by hand on words made for one purpose each and on 400 seeded words, and best is that of a second count for 100 seeded searches',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'The rule joins 40 of sixty real words with their plurals, and in a seeded search 6,829 of 10,000 queries find their page with the rule on both sides, where 3,575 find it as written; the rivals are measured too: the rule on one side alone, the answer of the practice variation, a rule of fourteen endings, and a match of words that are one letter apart',
  ],
 },
 'python': {'package': 'plural_match', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/search.json', 'description': 'The four pages and the four queries exactly as the file defines them, with the query and the five words of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('search.json')},
  {'path': 'python/fixtures/matching.json', 'description': 'What the lesson files give for 212 words, with both versions of the practice variation, for texts and searches made by hand, and for 40 seeded searches; the test of the animation holds its port of the functions against this file.', 'sha256': sha('matching.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The words of each page as written and with the rule; for each query its words, the count of every page, the page that is found and what it is called, both ways; how many queries find their page each way; then the practice variation with both versions, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/PluralMatchViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. At the top stand the four pages, each with its words. Under them each query has a line: what the search finds for it, and under the name of each page how many words of the query that page has. In red, as shipped, the words are compared as they are written: a small box marks the page that is found, and a thin line the page that the query is for. In green, the rule: the words of the pages and of the queries stand again without their plural endings, each query is searched again, and every green box stands over the line of its query. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/pluralMatchModel.js, a JavaScript port of plain, stem, stemmed, best and told, and of the stem of the practice answer, that really searches the pages of python/fixtures/search.json both ways. tests/match-a-word-and-its-plural-on-both-sides-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/matching.json for other words and searches, and checks what is drawn at every sampled moment.',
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
