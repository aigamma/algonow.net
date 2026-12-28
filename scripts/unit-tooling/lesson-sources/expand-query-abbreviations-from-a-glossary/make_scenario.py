"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/expand-query-abbreviations-from-a-glossary')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_pages_four_abbreviations_and_eight_queries',
  'The input is ten pages, a glossary of four abbreviations, and eight queries with the page that answers each; one page uses an abbreviation and four write one out.'),
 ('python-constructs', 'correctness', L, 'test_a_text_becomes_words_and_pairs_sort_by_a_key',
  'strip takes marks off the two ends of a word only; in asks a dictionary for a key, a list for an item, and a text for letters, so that a phrase needs spaces around it; join puts words together; sorted with a key of two parts gives the higher score first and then the id; a number is added to with += and written with one decimal; and an empty list counts as false.'),
 ('words', 'correctness', L, 'test_words_are_small_letters_without_the_marks_around_them',
  'words gives the words of a text in small letters without the marks before or after them, and an empty list for a text of marks or no text.'),
 ('once', 'correctness', L, 'test_once_keeps_the_first_of_two_equal_items',
  'once keeps each item the first time only, in the order given, and returns a new list.'),
 ('expand', 'correctness', L, 'test_expand_adds_the_long_form_of_each_typed_word_once',
  'expand adds the long form of each typed word that the glossary knows, in the order of the query, once for two words with one long form, nothing for an unknown word, and it does not expand what was added.'),
 ('holds', 'correctness', L, 'test_holds_finds_a_phrase_only_as_words_one_after_another',
  'holds finds a phrase only as whole words one after another: not in another order, not with a word between, and not as part of a longer word.'),
 ('score', 'correctness', L, 'test_score_gives_a_point_for_a_typed_word_and_half_for_an_added_phrase',
  'score gives one point for each typed word that the page holds, once however often the page says it, and half a point for each added long form that it holds as a phrase.'),
 ('search', 'correctness', L, 'test_search_gives_the_pages_best_first_and_by_id',
  'search gives for each of the eight queries the pages that a search written another way gives, the best first and by id for pages with one score whatever order they are handed in; capitals, marks, and a word typed twice change nothing; and a page that holds what was typed stands before one that holds only what was added.'),
 ('shipped-as-typed', 'failure', L, 'test_what_shipped_finds_nothing_for_three_queries_and_another_page_for_one',
  'search_shipped, the same search without a glossary, finds nothing for sso, wfh, and 2fa, has the page about the balance first for pto rules, and has the right page first for four of the eight queries.'),
 ('glossary-first-right', 'correctness', L, 'test_with_the_glossary_every_query_has_its_page_first',
  'With the glossary all eight queries have their page first, ten pages are found where the words as typed find six, and a query without an abbreviation is not changed.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'The search knows no word forms, so rule does not find rules; a long form that is typed is not turned into its abbreviation; the glossary of the worked example knows one long form for a word, so the page about annual leave is not found for pto; the words of a phrase have to stand in its order; and a phrase is found across the end of a sentence.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the pages, the glossary, the queries, or a list of typed words, and every call builds a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the one long form it added for wfh, and writes nothing to stderr; as shipped it finds what the worked example finds.'),
 ('starter-catches-twice', 'failure', L, 'test_starter_check_catches_a_version_that_adds_a_shared_long_form_twice',
  'A version that adds every long form without keeping each once is caught by the second check.'),
 ('starter-catches-glossary-order', 'failure', L, 'test_starter_check_catches_a_version_that_follows_the_order_of_the_glossary',
  'A version that loops over the glossary and not over the query is caught by the third check.'),
 ('starter-catches-unknown-word', 'failure', L, 'test_starter_check_catches_a_version_that_adds_an_unknown_word_itself',
  'A version that adds a typed word itself when the glossary does not know it is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which puts the lists together with + and get, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-every-long-form', 'correctness', L, 'test_answer_adds_every_long_form_of_a_typed_word',
  'The answer adds every long form of each typed word in the order of the query and then of the glossary, each once; with the practice glossary the eight queries find 14 pages, each list equal to that of a search written another way, all eight have their page first, and the lists of the glossary are not changed.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the pages, the queries, and the other functions of the worked solution, and the starter adds the first long form only.'),
 ('queries-fixture', 'correctness', L, 'test_queries_fixture_is_the_lesson_input',
  'queries.json, which the animation runs on, holds exactly the pages, the glossary, and the queries that solution.py defines, with the glossary of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every query the long forms that are added, the pages found as typed and with the glossary, and whether the page that answers it is first; the totals; the points of the two pages for one query; and the practice variation.'),
 ('simulated-handbook', 'evaluation', M, 'test_the_handbook_is_800_pages_of_200_topics',
  'The measurement is a seeded handbook of 800 pages on 200 topics; 238 pages name their topic by its short form, 382 by the first long form, and 180 by the second.'),
 ('simulated-oracle', 'correctness', M, 'test_every_result_is_the_one_that_a_search_written_another_way_gives',
  'For 60 topics the results as typed, with one long form, and with every long form equal those of a search written another way, which finds a phrase by sliding along the words of a page and takes the best page again and again.'),
 ('simulated-typed-before-added', 'correctness', M, 'test_what_was_typed_stands_before_what_was_added',
  'For all 200 queries a page has a point or more exactly when it holds the typed word, and no such page stands after a page that holds only an added long form.'),
 ('simulated-as-typed', 'evaluation', M, 'test_as_typed_42_of_200_queries_find_nothing',
  'As typed, 42 of the 200 queries find nothing and 158 have a page of their topic first; 238 of the 800 pages are found, 29.8 percent, and every page that is found is about the topic.'),
 ('simulated-one-long-form', 'evaluation', M, 'test_one_long_form_as_a_phrase_finds_three_quarters_of_the_pages_of_a_topic',
  'With one long form as a phrase no query finds nothing, 193 have a page of their topic first, 620 of the 800 pages are found, 77.5 percent, and 525 of the 561 results among the first three are about the topic, 93.6 percent.'),
 ('simulated-every-long-form', 'evaluation', M, 'test_every_long_form_finds_every_page_of_a_topic',
  'With every long form all 800 pages of the topics are found, 190 queries have a page of their topic first, and 549 of the 600 results among the first three are about the topic, 91.5 percent.'),
 ('simulated-loose-words', 'evaluation', M, 'test_loose_words_flood_the_results',
  'With the long form added as loose words the 200 queries get 126,204 results, 64 have a page of their topic first, and 85 of the 600 results among the first three are about the topic, 14.2 percent.'),
 ('simulated-full-point', 'evaluation', M, 'test_a_full_point_for_a_phrase_lets_a_chance_page_stand_first',
  'With a full point for an added phrase 169 queries have a page of their topic first, where half a point gives 193.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_eight_queries_of_the_lesson_in_numbers',
  'For the eight queries of the lesson: four have their page first as typed and eight with the glossary; as loose words sso also finds the page about the sign on the door; and a query of the measurement gets 3.4 results with one long form, 4.6 with every long form, and 631 with loose words.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'expand-query-abbreviations-from-a-glossary',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s handbook search matches the words of a question against the words of each page. Staff type abbreviations, such as PTO and SSO, and the handbook mostly writes them out. So a question with an abbreviation found nothing, or it found a page that happened to share another word.',
  'request': 'A worked Python example of one action: search(query, pages, glossary), which looks each typed word up in a glossary, adds its long form to the query, and gives the pages best first; an added long form has to stand in a page as a phrase and counts half as much as a typed word; beside search_shipped, the same search with an empty glossary; with the exact output for eight queries and one practice variation, a glossary with several long forms for a word.',
  'inputs': [
   'PAGES, written inline in solution.py: ten pairs of an id and a text; GLOSSARY, a dictionary from four abbreviations to their long forms; QUERIES, eight pairs of a query and the id of the page that answers it; and ADDED, the half point of an added long form',
   'The practice variation gives each abbreviation a list of long forms',
  ],
  'outputs': [
   'words returns the words of a text in small letters without marks; once returns each item the first time only; expand returns the long forms to add; holds returns whether a page holds a phrase; score returns the points of a page; search returns (page, points) pairs with a score above zero, the best first and by id for equal scores',
   'python solution.py prints a row for each query with the long form that is added and the pages found as typed and with the glossary; that 4 of 8 queries have their page first as typed and 8 of 8 with the glossary; that 6 and 10 pages are found; that for pto the page with the typed word stands first; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the pages found for each query with every long form, 14 in all, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Only typed words are looked up in the glossary; a long form counts only as a phrase and for less than a typed word; a query without an abbreviation gives the same results as before; the functions never modify their inputs',
   'What shipped is kept in the file as the same search with an empty glossary, so that the two ways can be compared on the same queries',
   'Ordinary Python only: a dictionary as a table with in and square brackets, lower, split, strip with marks, not in on a list, join and in for a phrase inside a text, += on a number, a list of pairs, sorted with key=lambda, and with a list that may be empty, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each query, the counts, and OK',
   'Every list of results equals that of a search written another way, which finds a phrase by sliding along the words of a page, for the lesson and for a seeded handbook of 800 pages',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded handbook: 42 of 200 queries find nothing and 29.8 percent of the pages of a topic are found, against 77.5 percent with one long form as a phrase; with loose words a query gets 631 results and 14.2 percent of the first three are about the topic',
  ],
 },
 'python': {'package': 'query_glossary', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/queries.json', 'description': 'The pages, the glossary, the queries, and the half point exactly as solution.py defines them, with the glossary of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('queries.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every query the long forms that are added, the pages found as typed and with the glossary, and whether the page that answers it is first; the totals; the points of the two pages for one query; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/QueryGlossaryViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The eight queries appear in rows as they were typed. Then the long form that the glossary adds is written beside seven of them, and the eighth has nothing to add. A column gives the pages found as typed, the first of them in a box: green when it is the page that answers the query and red when it is another; three queries read nothing in red. The last column gives the pages found with the glossary, and all eight boxes are green. Below the table the points of two pages for the query pto rules are added up: 1.0 for the page that holds pto, and 1.5 for the page that holds rules and the phrase paid time off. Lines at the bottom give the count of each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/queryGlossaryModel.js, a JavaScript port of words, once, expand, holds, score, search, and the practice answer\'s expand, that runs on python/fixtures/queries.json. tests/expand-query-abbreviations-from-a-glossary-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for thirteen queries the results as typed, with the glossary, and with every long form equal those of a search written another way. The test also asserts that every query stands in its row with the long form that is added, that the first page of each list is in a box whose color says whether it answers the query, that an empty list reads nothing, that the points below the table are those of the trace, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
