"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/read-a-misspelled-query-word-as-the-closest-index-word')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_five_pages_and_three_searches_with_one_word_each_that_the_index_does_not_have',
  'The input is five pages with 24 words between them and three searches; each search has one word of a page and one word that no page has: refnud, pasword and opera.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'setdefault makes the set the first time a word is seen; & keeps what is in both sets; get_close_matches gives the closest first, as many as n, and none under the cutoff, as in the example of its documentation.'),
 ('index', 'correctness', L, 'test_index_of_gives_for_each_word_the_pages_that_have_it',
  'index_of gives for each word the set of pages that have it: a word that stands twice on a page is on that page once, and blanks around and between words make no words.'),
 ('found', 'correctness', L, 'test_found_gives_the_pages_that_have_every_word',
  'found gives the pages that have every word, in order; a word that the index does not have is on no page wherever it stands, no word finds no page, and the index is as it was.'),
 ('how-close', 'correctness', L, 'test_how_close_counts_as_get_close_matches_does_and_the_way_round_matters',
  'how_close is twice the letters that match over the letters of both words; for 300 seeded slips get_close_matches gives the word that how_close finds closest, and for the pairs whose count differs with the way round it follows how_close.'),
 ('closest', 'correctness', L, 'test_closest_gives_the_closest_word_of_the_index_or_none_under_the_bar',
  'closest gives the closest word of the index, or None under the bar; a word that is exactly as close as the bar is close enough, and of two equally close words difflib gives the later in the alphabet.'),
 ('read', 'evaluation', L, 'test_read_changes_only_the_words_that_the_index_does_not_have',
  'read never changes a word of the index and gives a note for every word that the index does not have, in the order of the search; form, which the index does not have, is read as for.'),
 ('shipped-finds-nothing', 'failure', L, 'test_as_shipped_the_three_searches_find_no_page',
  'Looked up as they were typed, the three searches find no page, though the pages about refunds, passwords and delivery are there.'),
 ('rule-finds', 'evaluation', L, 'test_with_the_rule_the_two_slips_find_their_pages_and_the_strange_word_still_finds_none',
  'With the rule the two slips find P1 and P2 and the search with opera finds no page; with a bar of 0.60 opera is read as order and the search finds P4.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the pages and the index as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about erport read as report, and writes nothing to stderr.'),
 ('starter-catches-none', 'failure', L, 'test_starter_check_catches_a_version_that_gives_no_word_when_two_are_equally_close',
  'A version that gives no word when two are equally close is reported by the second check: the search could not ask.'),
 ('starter-catches-order', 'failure', L, 'test_starter_check_catches_a_version_that_gives_the_two_words_as_difflib_orders_them',
  'A version that gives the two words as difflib orders them, report before export, is reported by the third check.'),
 ('starter-catches-always-asks', 'failure', L, 'test_starter_check_catches_a_version_that_asks_whenever_two_words_are_close',
  'A version that asks whenever two words are close, also when one is closer, does not read ordr as order and is reported by the fourth check.'),
 ('starter-catches-lower-bar', 'failure', L, 'test_starter_check_catches_a_version_that_lowers_the_bar',
  'A version that lowers the bar to 0.60 gives order for opera, and is reported by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that walks the index and keeps the words with the highest count, and one that tests for a closer first word, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-asks', 'evaluation', L, 'test_answer_gives_both_words_only_when_the_two_closest_are_equally_close',
  'The answer gives export and report for erport, order alone for ordr, and no word for opera; a word that could be two words stays as typed, so its search finds no page and asks.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with index_of, found and how_close of the worked example.'),
 ('searches-fixture', 'correctness', L, 'test_searches_fixture_is_the_lesson_input',
  'python/fixtures/searches.json is the pages, the searches and the bar of the worked example, the lower bar, and the pages and the word of the practice files.'),
 ('closeness-fixture', 'correctness', L, 'test_closeness_fixture_is_what_difflib_counts',
  'python/fixtures/closeness.json is 180 pairs of a word with a slip and a word of the index with the count that difflib gives, close ones and far ones, among them pairs whose count differs with the way round.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for every search the word that the index does not have, its three closest words with their counts, what the search finds as shipped, with the rule and with a lower bar, and both versions of the practice variation.'),
 ('seeded-help-center', 'correctness', M, 'test_the_seeded_help_center_has_300_pages_and_3000_searches',
  'The seeded help center has 300 pages of six words from 262 real words, 2,000 searches with one slip in a word and 1,000 searches for one of 60 words that no page has.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_no_search_with_a_slip_finds_a_page',
  'Looked up as typed, none of the 2,000 searches with one slip finds a page.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_1821_of_2000_slips_are_read_as_the_word_that_was_meant',
  'With a bar of 0.80, 1,821 of the 2,000 searches find the pages that were wanted, 18 words are read as another word of the index, and 161 have no close word.'),
 ('seeded-oracle', 'correctness', M, 'test_the_counts_are_those_of_a_separate_calculation',
  'The counts at the bars of 0.60 and 0.80 are those of a separate calculation with get_close_matches alone.'),
 ('seeded-short-words', 'evaluation', M, 'test_a_short_word_is_often_too_far_from_its_slip',
  'Of 312 words of three or four letters, 161 are too far from their slip for a bar of 0.80; every word of five letters or more is read as some word, 1,674 rightly and 14 wrongly.'),
 ('seeded-bars', 'evaluation', M, 'test_the_bar_trades_slips_that_find_nothing_against_strange_words_that_find_something',
  'At a bar of 0.60, 740 of 1,000 words that no page has are read as a word of the index and 94 searches show pages; at 0.80 it is 41 and 2, and 161 slips find nothing; at 0.90, 1,229 slips find nothing.'),
 ('seeded-practice', 'evaluation', M, 'test_asking_when_two_words_are_equally_close_takes_8_of_18_wrong_readings_away',
  'With the answer of the practice variation the search asks 20 times: 8 of the 18 wrong readings were guesses between two equally close words, and so were 12 of the right ones.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 1,830 searches find their pages, 17 words are read as another, 153 have no close word, and 21 words that no page has are read as a word.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'read-a-misspelled-query-word-as-the-closest-index-word',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help center has a keyword search: a search finds the pages that have every word of it. The search that shipped looked each word up as it was typed. A customer who typed refnud policy got no page at all, and so did everyone whose finger slipped once.',
  'request': 'A worked Python example of one action: read a word that the index does not have as the closest word that the index has, if one is at least as close as a bar, never change a word that the index has, and leave a word with no close word as it is. With the exact lookup beside it, the exact output for three searches, and one practice variation that asks when two words are equally close.',
  'inputs': [
   'PAGES and SEARCHES, written inline in solution.py: five pages, each a name and a line of text, and three searches',
   'Each search has one word that no page has: two slips of the finger, refnud and pasword, and opera, which the help center has nothing about',
   'No files and no network: the index is a dictionary from a word to the set of pages that have it',
  ],
  'outputs': [
   'index_of returns for each word the pages that have it; found the pages that have every word of a list; how_close the count of difflib for two words; closest the closest word of the index or None under the bar; read the words of a search as the index reads them, with a note for every word that the index does not have',
   'python solution.py prints what each search finds as it was typed and with the rule, how close two of the words are, what a bar of 0.60 would do, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints three searches, one of which asks whether erport is export or report, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A word that the index has is never changed; a word that is exactly as close as the bar is close enough; the pages and the index are not changed',
   'What shipped is in the file as found on the words as they were typed, on the same searches',
   'Ordinary Python only: a dictionary of sets with setdefault, get with a fallback, the & of two sets, sorted, is None, difflib.get_close_matches with n and cutoff, difflib.SequenceMatcher, a default argument, continue, a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped no search finds a page; with the rule two find P1 and P2, and the search with opera finds none',
   'For seeded slips, get_close_matches gives the word that how_close counts as closest, also for pairs of words whose count depends on the order in which they are given',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 300 seeded pages none of 2,000 searches with one slip finds a page as shipped and 1,821 do with the rule; the limits are measured too: 161 short words are not repaired, 18 words are read as another, and at a bar of 0.60, 740 of 1,000 words that no page has are read as a word',
  ],
 },
 'python': {'package': 'closest_word', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/searches.json', 'description': 'The pages, the searches and the bar exactly as the file defines them, the lower bar of 0.60, and the pages and the word of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('searches.json')},
  {'path': 'python/fixtures/closeness.json', 'description': '180 pairs of a word with a slip and a word of the seeded index, each with the count that difflib gives for them; the port of difflib in the animation is held against every pair.', 'sha256': sha('closeness.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every search the word that the index does not have, the three closest words of the index with their counts kept to nine digits, what the search finds as shipped, with the rule and with the lower bar, and what both versions of the practice variation give for its word, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ClosestWordViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Three searches come in, each with one word that the index does not have, and as shipped each finds no page, in red. Bars then show how close the three closest words of the index are to the word that was typed, and a line marks the bar of 0.80: refund and password reach it and turn green, and order, the closest word to opera, stays under it. The rule then finds a page for two of the three searches. A second line shows the lower bar of 0.60, at which opera would be read as order, amber shows the two equally close words of the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/closestWordModel.js, a JavaScript port of index_of, found, how_close, closest, and read, of both versions of closest of the practice variation, and of the two things of difflib that they use, that really computes on python/fixtures/searches.json. tests/read-a-misspelled-query-word-as-the-closest-index-word-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port of difflib against the 180 pairs of python/fixtures/closeness.json, and checks what is drawn at every sampled moment.',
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
