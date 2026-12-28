"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/count-a-title-match-for-more-than-a-body-match')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_pages_and_a_query_of_two_words',
  'The page with the title has each word of the query once in a body of 59 words; the note about orders has three matches in 13 words; and one more page has half the title.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number is the list that many times, and no list at all for 0 or less; count and in ask for a whole item of a list; sorted puts pairs in order by their first value and then their second; and zip stops with the shortest list.'),
 ('scores-by-hand', 'correctness', L, 'test_scores_are_what_a_calculation_by_hand_gives',
  'For sixteen small queries and texts the scores are those of a calculation by hand: a word once in a text of mean length adds its whole weight, a word of the query in capitals is the word in small letters, and a text without the word adds nothing.'),
 ('scores-second-calculation', 'correctness', M, 'test_scores_agree_with_a_second_calculation_written_another_way',
  'On the pages of the lesson with four weights, on the texts made by hand and on 60 random texts, with three settings of the two numbers of the formula, the scores are those of a second calculation with counters.'),
 ('saturation', 'correctness', M, 'test_a_word_adds_less_each_time_it_comes_again_and_never_passes_a_ceiling',
  'In texts of one length a word that comes once adds its whole weight, each time it comes again adds less than the time before, and sixty times add less than 2.2 times the weight.'),
 ('page-table', 'correctness', M, 'test_the_table_of_the_page_is_what_one_word_adds_in_a_text_of_mean_length_and_in_one_twice_as_long',
  'The table of the lesson page: a word that comes once, twice and six times adds 1.00, 1.38 and 1.83 of its worth in a text of mean length, and 0.71, 1.07 and 1.63 in one twice as long.'),
 ('length', 'correctness', M, 'test_a_longer_text_scores_less_for_the_same_count_unless_length_is_switched_off',
  'The same word once scores less in each longer text, by the formula, and the same in all of them when the length is switched off.'),
 ('text-of', 'correctness', L, 'test_text_of_writes_the_title_weight_times_and_then_the_body',
  'text_of writes the title weight times before the body, with one blank between the parts; a weight of 0 or less leaves the title out; no other field is read; and a page without a title or a body, or a weight that is no whole number, raises an error.'),
 ('matches', 'correctness', L, 'test_matches_counts_each_word_of_the_query_in_the_text_and_the_words_of_the_text',
  'matches counts each word of the query once however often the query has it, without regard to capitals and only whole: 4 of 61 as shipped and 12 of 69 with the rule for the page with the title.'),
 ('ranked', 'correctness', L, 'test_ranked_puts_the_best_score_first_and_keeps_the_order_of_a_tie',
  'ranked gives the titles by their score, the best first; pages with one score keep the order in which they came; and more scores than pages raise an error.'),
 ('scored', 'correctness', L, 'test_scored_is_the_score_of_the_texts_with_the_title_weight_times',
  'scored is scores over the texts that text_of writes, for five weights; with no weight given it uses that of the file; and with a weight of 0 the note is ahead of the page with the title.'),
 ('shipped', 'failure', L, 'test_as_shipped_the_note_about_orders_comes_before_the_page_with_the_title',
  'With the title once the note about orders scores 1.89 and the page with the title 1.33, as a calculation by hand gives: each word of the query has the weight log 2, and the page with the title is two and a half times as long as the mean.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_the_page_with_the_title_comes_first',
  'With the title five times the page with the title scores 2.22 and the note 1.82, as a calculation by hand gives, and the order is the page with the title, the note, the page with half the title.'),
 ('dial', 'evaluation', L, 'test_the_weight_is_a_dial_and_half_a_title_never_passes_the_note',
  'With a weight of 0, 1 or 2 the note is first, and from 3 to 200 the page with the title; for no weight up to 200 does the page with half the title pass the note, since one word adds less than 2.2 times its weight.'),
 ('rounding', 'correctness', M, 'test_no_printed_score_is_near_a_rounding_edge_and_no_two_pages_are_near_a_tie',
  'No printed score of the three lesson files is within 0.0005 of a rounding edge, and no two pages with a score are within 0.02 of each other.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the pages, the texts and the scores as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about a page whose text has no word of the query though its tags have one, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_writes_the_text_of_the_worked_example',
  'As shipped the practice file writes the text of the worked example and does not read the tags: the page about sending an item back has no word of the query in its text and comes last.'),
 ('starter-catches-every-field', 'failure', L, 'test_starter_check_catches_a_version_that_asks_every_page_for_every_field',
  'A version that asks every page for every field is reported by the first check: a page without tags raised KeyError.'),
 ('starter-catches-unread-tags', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_read_the_tags',
  'A version that reads a field of another name in place of the tags is reported by the second check.'),
 ('starter-catches-miscounted', 'failure', L, 'test_starter_check_catches_a_version_that_writes_the_tags_once_or_glues_the_copies',
  'Versions that write the tags once, that multiply the text and so glue its copies together, that write every field once too often, or that give the tags their weight and the title none are reported by the third check, with the counts that they give.'),
 ('starter-catches-fields-by-name', 'failure', L, 'test_starter_check_catches_a_version_that_knows_three_fields_by_name',
  'A version that knows three fields by name is reported by the fourth check: with a weight for the tags alone it raised KeyError.'),
 ('starter-catches-field-without-weight', 'failure', L, 'test_starter_check_catches_a_version_that_writes_a_field_without_a_weight',
  'A version that writes the body also when it has no weight is reported by the fourth check, with the counts that it gives.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Three versions written another way, one that skips a field that a page lacks, one with a counting loop and one that builds the parts from the last field, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: the page about sending an item back is number 4 of 7.'),
 ('answer-writes-fields', 'evaluation', L, 'test_answer_writes_every_field_that_has_a_weight_as_often_as_the_weight_says',
  'The answer writes the fields in the order of the weights, each as often as its weight says; a field that the page lacks adds no word, and a field without a weight is not written; with weights for the title and the body alone it writes the text of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with scores, matches and ranked of the worked example.'),
 ('pages-fixture', 'correctness', M, 'test_pages_fixture_is_the_lesson_input',
  'python/fixtures/pages.json is the pages, the query and the weight of the worked example and those of the practice files, which have the six pages of the worked example, tags on four of them, and a seventh page whose tags have a word of the query.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each page its matches, its words and its score both ways, the order of the pages, the first page for every weight up to 5, and both versions of the practice variation.'),
 ('scoring-fixture', 'correctness', M, 'test_scoring_fixture_is_what_the_lesson_files_give_for_other_texts_and_pages',
  'python/fixtures/scoring.json holds what the lesson files give for 26 queries with texts made by hand, 8 small pages with several weights, 36 seeded pages with 40 queries and three weights, and four pages on which the first page changes twice; the port of the functions that the animation runs on is held against it.'),
 ('seeded-world', 'correctness', M, 'test_the_help_center_has_long_manuals_short_notes_and_very_long_index_pages',
  'The seeded help center has 250 pages: 60 manuals of 216 words on average, 180 notes of 45 and 10 index pages of 427; every manual has a tag that stands nowhere else on it.'),
 ('seeded-queries', 'correctness', M, 'test_the_queries_are_of_three_kinds_and_each_has_a_page_that_is_wanted',
  'Of 300 queries 174 are the title of a manual, 60 are its two words of detail, which stand on that page alone and in no title, and 66 are the words of two topics from a note about both, for 48 of which an index page lists both words as well.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_help_center_is_the_same_on_every_run_and_another_seed_gives_another',
  'The help center is the same on every run, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_manual_comes_first_for_26_of_174_queries_that_are_its_title',
  'With the title once in the text a note comes first for 148 of the 174 queries that are the title of a manual; without the title at all the manual is first for 16.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_a_weight_of_10_puts_a_wanted_page_first_for_all_300_queries',
  'With a weight of 2 the manual is first for 32 of 174, with the 5 of the worked example for 131, and with 10 for all 174; up to 10 no query of another kind is lost, so that 300 of 300 are right.'),
 ('seeded-too-heavy', 'failure', M, 'test_a_weight_that_is_too_heavy_loses_queries_that_name_two_topics',
  'From a weight of 15 on, a page that has one of the two words in its title, or an index page, begins to pass the note about both: 64, 61 and 52 of 66 are right with 15, 30 and 50.'),
 ('seeded-title-alone', 'failure', M, 'test_the_title_alone_finds_nothing_for_a_query_whose_words_stand_in_no_title',
  'Scored by their titles alone the manuals are right for every query that is a title, no page is found for the 60 queries of detail, and a manual with one of the two words comes first for all 66 queries of two topics.'),
 ('seeded-two-scores', 'failure', M, 'test_two_scores_that_are_added_have_no_weight_that_is_right_for_both_kinds',
  'The title scored among the titles and the body among the bodies, and the two added: at half weight 34 queries that are a title are lost, and at the weight that gets all of them a manual with one word in its title passes the note about both for 34 of 66.'),
 ('seeded-no-length', 'failure', M, 'test_one_text_with_its_length_switched_off_gives_the_queries_of_two_topics_to_the_index_pages',
  'With no length held against a text the manual is first for every query that is its title, and an index page is first for 47 of the 66 queries of two topics.'),
 ('seeded-oracle', 'correctness', M, 'test_the_rule_is_a_count_in_which_a_word_of_the_title_counts_several_times',
  'For 45 seeded queries and three weights the scores of the rule are those of a separate calculation that writes no text: a word of the title counts weight times, the length of a page is counted the same way, and one formula makes a score of the counts.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_gives_the_same_picture',
  'With other pages and other queries a weight of 10 is right for 170 of 173 queries that are a title, where the title once is right for 21.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_the_tags_must_be_read_and_must_have_a_weight',
  'Of 60 queries that ask with a tag the manual is first for none as the starter ships; with the tags written once for 16, with a weight of 3 for 53, and with 5 and with 10 for all; and with the tags read the 300 other queries are all still right.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'count-a-title-match-for-more-than-a-body-match',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help search made one text of each page, its title and then its body, and scored that text with BM25. BM25 holds its length against a text. The page called Refund policy is long, and a short note about orders mentions refunds twice, so for the query refund policy the note came first: the two words of the title counted like any other two words of the page.',
  'request': 'A worked Python example of one action: write the title into the text of a page several times, so that a word of the title counts that many times and one score still judges the page. With what shipped beside it on the same pages, the exact output, and one practice variation that takes its fields and their weights from a dictionary.',
  'inputs': [
   'PAGES, written inline in solution.py: six help pages, each a dictionary with a title and a body; one has the title Refund policy and a body of 59 words, and one is a note of 13 words that mentions refunds twice',
   'QUERY, the words refund policy, and WEIGHT, how many times the title is written: 5',
   'No files and no network: the index is a list of texts',
  ],
  'outputs': [
   'scores returns a BM25 score for each text; text_of the text of a page with its title weight times; scored the score of each page; matches how often the words of the query stand in a text and how long the text is; ranked the titles by their score',
   'python solution.py prints for each page its matches and its score as shipped and with the rule, the first three pages each way, the first page with a weight of 2, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the matches and the score of seven pages, the first three, the place of the page whose tags have a word of the query, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'One score for a page: the title and the body stay one text, and the formula is not changed; the pages and the query are not changed by the functions',
   'What shipped is in the file as a weight of 1: the title once',
   'Ordinary Python only: a list times a number, join, lower and split, count, a truth value added as a number, a dictionary with items, two values returned and taken apart, a set, sorted on pairs, zip, math.log, widths in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped the note about orders is first with 1.89 against 1.33, and with the title five times the page with the title is first with 2.22 against 1.82',
   'The scores are those of a calculation by hand and of a second calculation written another way, and the rule gives the scores of a separate calculation that counts a word of the title several times and writes no text',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for eight wrong versions; three versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded help center of 250 pages and 300 queries the manual comes first for 26 of 174 queries that are its title as shipped and for all 174 with a weight of 10, with every other query still right; the rivals are measured too: two scores that are added lose 34 queries at half weight and 40 of 66 at full weight, and with the length switched off an index page is first for 47 of 66 queries of two topics',
  ],
 },
 'python': {'package': 'title_weight', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/pages.json', 'description': 'The query, the weight and the six pages exactly as the file defines them, and the query, the weights and the seven pages of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('pages.json')},
  {'path': 'python/fixtures/scoring.json', 'description': 'What the lesson files give for 26 queries with texts made by hand, for 8 small pages with several weights and both versions of the practice variation, for 36 seeded pages with 40 queries and three weights, for the practice pages with nine sets of weights, and for four pages on which the first page changes twice; the test of the animation holds its port of the functions against this file.', 'sha256': sha('scoring.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each page its matches, its words and its score kept to nine digits, as shipped and with the rule; the order of the pages each way; the first page for every weight up to that of the lesson; then both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/TitleWeightViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Six pages come with their matches: how often the words of the query stand in the text of a page, against the words of that text. Red bars grow to the scores as shipped, and the short note about orders is marked as the first. Then the title is written five times: the counts on the right change, green bars grow to the new scores, and the page with the title is marked as the first. Three lines say why each page is first and what lighter weights do. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/titleWeightModel.js, a JavaScript port of scores, text_of, scored, matches and ranked, and of both versions of text_of of the practice variation, that really scores the pages of python/fixtures/pages.json. tests/count-a-title-match-for-more-than-a-body-match-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/scoring.json for other queries, texts and pages, and checks what is drawn at every sampled moment.',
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
