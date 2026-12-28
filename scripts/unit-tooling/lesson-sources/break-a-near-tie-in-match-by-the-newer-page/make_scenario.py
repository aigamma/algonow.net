"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/break-a-near-tie-in-match-by-the-newer-page')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_questions_with_three_chunks_each',
  'The input is four questions with three chunks each, a chunk being a page, a day, and a match, and a margin of 0.05; every right page is among the chunks of its question; in three questions the second best match is within the margin of the best, and in all four it is a newer page.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'Days compare as days, where text without a leading zero would sort wrongly; 0.8 less 0.75 is over 0.05 in floats and equal to it once rounded; sorted keeps equal items in their order, also in reverse; remove takes the first equal item out; list makes a copy.'),
 ('shipped-by-match', 'failure', L, 'test_what_shipped_ranks_by_the_match_alone',
  'by_match puts the best match first for the four questions, whatever the order in which the chunks were found; the day of a page plays no part, and equal matches stay in their order.'),
 ('next-one', 'correctness', L, 'test_next_one_takes_the_newest_of_the_near_ties',
  'next_one takes the newer of two near ties and the best match when nothing is near; a chunk at exactly the margin is a near tie and one past it is not; of three near ties the newest is taken, and of two that are as new the better match.'),
 ('ranked', 'correctness', L, 'test_ranked_does_the_same_again_with_the_chunks_that_are_left',
  'ranked gives the order of the rule for the four questions; the margin is measured from the best match that is left, so a chain of near ties does not pull a far worse match to the front; for 400 seeded lists and five margins every ranking equals one made from the definition of the rule.'),
 ('clear-best-stays', 'correctness', L, 'test_a_page_that_matches_clearly_best_stays_first_however_old_it_is',
  'A page with no near tie stays first however old it is; for 400 seeded lists every chunk comes exactly once, the first chunk is never more than the margin under the best match, and with no near tie the best match is first.'),
 ('no-margin', 'correctness', L, 'test_with_no_margin_the_order_is_the_order_by_match',
  'With a margin of zero, or under zero, the order is the order by match; of chunks with equal matches the newer page comes first.'),
 ('two-and-three', 'failure', L, 'test_on_the_lesson_questions_the_right_page_comes_first_for_two_as_shipped_and_three_by_the_rule',
  'As shipped the right page comes first for 2 of 4 questions and by the rule for 3 of 4: the rule puts two outdated notes right and pays with the guide of the fourth question.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every block of the printed output equals the chunks of its question, the order by match, and the order of the rule made another way, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A newer page that matches about as well and is about something else comes first; with a wide margin every newer page does; and the margin is in the units of the match, so scores a hundred times larger need a margin a hundred times larger.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the chunks of every question as they are and give new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped it ranks as the worked example does, with the right page first for 3 of 5 questions.'),
 ('starter-catches-always-review', 'failure', L, 'test_starter_check_catches_a_version_that_always_gives_the_day_of_the_review',
  'A version that always gives the day of the review gives None for a page that was never reviewed, and the second check catches it.'),
 ('starter-catches-unguarded-max', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_later_day_without_asking_for_none',
  'A version that takes the later of the two days without asking for None first raises an error, which the second check reports without a traceback.'),
 ('starter-catches-early-review', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_review_from_before_the_page_was_published',
  'A version that counts a review dated before the page was published is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a list of the days that there are and max, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-review-counts', 'correctness', L, 'test_answer_counts_a_review_and_ranks_with_it',
  'The answer counts a review that is later than the day of the page and no other; the right page comes first for 4 of 5 questions, the guide that was never reviewed still losing; as shipped the practice file ranks as the worked example; for 400 seeded lists with reviews every ranking equals one made from the definition.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region.'),
 ('found-fixture', 'correctness', L, 'test_found_fixture_is_the_lesson_input',
  'found.json, which the animation runs on, holds exactly the questions, the chunks, the right pages, and the margin that solution.py defines, and the reviews and the fifth question of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each question its chunks, the order by match and by the rule, the near ties of the best match, and the right page; the totals; and the practice variation.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_2000_seeded_questions_of_two_kinds',
  'The measurement is 2,000 seeded questions: 1,166 about a fact that changes, 885 of them with at least one outdated note, and 834 that an old guide answers, 493 of which were reviewed in the last year.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_questions_every_ranking_is_the_one_made_another_way',
  'For all 2,000 questions and three margins every ranking of the rule and of the practice answer equals one made from the definition, and the practice file as shipped ranks as the worked example.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_an_outdated_note_comes_first_for_572_questions',
  'By the match alone the right page is first for 1,428 of 2,000 questions and among the first two for 1,751; an outdated note is first for 572.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_206_more_questions_get_the_right_page_first',
  'With a margin of 0.05 the right page is first for 1,634 questions and an outdated note for 366; 206 questions get better and none worse, since in this world no page about something else comes that close to a right guide.'),
 ('seeded-margins', 'failure', M, 'test_a_wider_margin_wins_more_and_then_loses_the_guides',
  'For margins of 0.02, 0.1, 0.15, 0.2, and 0.3 the right page is first for 1,506, 1,788, 1,838, 1,709, and 1,090 questions; with 0.1, 28 questions that were right as shipped go wrong, and with 0.2, 281.'),
 ('seeded-decay', 'failure', M, 'test_a_weight_that_halves_with_age_buries_the_guides',
  'A match that counts half after a year and never less than a quarter gets 615 of 2,000 right and 92 of 834 guides first; the best of five settings gets 1,487.'),
 ('seeded-rivals', 'evaluation', M, 'test_buckets_newest_first_and_a_cut_at_one_year',
  'Matches sorted into buckets of 0.05 and then by day get 1,539 right, 95 fewer than the margin; only pages of the last year get 698; the newest page first gets 76.'),
 ('seeded-review', 'evaluation', M, 'test_a_review_that_counts_gives_some_guides_back',
  'Of 834 evergreen questions, with margins of 0.05, 0.1, and 0.2: as the practice file ships 834, 806, and 599 get the guide first, and with a review that counts 834, 816, and 692; the other questions are the same both ways.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'break-a-near-tie-in-match-by-the-newer-page',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help center holds release notes and guides, and the assistant answers from the chunks that a search finds. A user asked how many rows an export may have. A release note from 2024 that says 1,000 rows matched the question with 0.82, and the note from 2026 that says 10,000 with 0.79. The search that shipped ranked by the match alone, and the assistant answered 1,000.',
  'request': 'A worked Python example of one action: ranked(found, margin), which calls the chunks within a small margin of the best match near ties, puts the newest page of them first, and does the same again with the chunks that are left; beside by_match, which is what shipped; with the exact output for four questions and one practice variation in which a review counts as the day of a page.',
  'inputs': [
   'FOUND, RIGHT, and MARGIN, written inline in solution.py: four questions, each with three chunks as tuples of a page, the day it was published, and its match; the page that holds the answer of today; and a margin of 0.05',
   'The practice variation adds the day of the last review of a page, or None, and a fifth question',
  ],
  'outputs': [
   'by_match and ranked return a list of the chunks in a new order; next_one returns one chunk',
   'python solution.py prints each question with its chunks, the order by match, the order by the rule, and the right page, then for how many questions the right page comes first each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the first page of each question with the day that counts for it, the count of right pages, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called and no search is run: the matches are given',
   'Every chunk comes exactly once; the first chunk is never more than the margin under the best match; a chunk at exactly the margin is a near tie; of two near ties that are as new the better match comes first; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two orders can be compared on the same chunks',
   'Ordinary Python only: a dictionary of lists of tuples, date from datetime, a tuple taken apart in one line, sorted with a key function in reverse, a rounded difference before a comparison, a truth value kept in a name, the best so far in a loop, a while loop on a copy that shrinks, join, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the four blocks, the two results, and OK',
   'Every ranking equals one made from the definition of the rule, for the lesson, for 400 seeded lists, and for 2,000 seeded questions',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded questions: the right page comes first for 1,428 of 2,000 as shipped and for 1,634 by the rule, and the price of a wider margin and of a weight that halves with age is measured too',
  ],
 },
 'python': {'package': 'near_tie', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/found.json', 'description': 'The questions, their chunks, the right pages, and the margin exactly as solution.py defines them, and the reviews and the fifth question of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('found.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each question its chunks, the order by match and by the rule, the near ties of the best match, and the right page, the totals, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/NearTieViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The four questions come in, each with its three chunks as rows: the page, the day it was published, and a dot at its match on an axis from 0.40 to 0.90. A square marks the page that holds the answer of today. Then the order that shipped is written at the right, with a red ring around each best match. Then a band appears that begins 0.05 under the best match of each question and ends at it: the chunks inside it are near ties. Then the order of the rule is written, with a green ring around the newest chunk in each band. A note marks the one best match that has no near tie. Lines at the bottom give both results and the result of the practice variation, with an amber ring around the chunk that comes first when a review counts. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/nearTieModel.js, a JavaScript port of by_match, next_one, and ranked, and of the counted of the practice answer, that runs on python/fixtures/found.json. tests/break-a-near-tie-in-match-by-the-newer-page-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 500 seeded lists of chunks, with five margins, every ranking equals one made from the definition of the rule with the matches as whole hundredths, with and without reviews; a second set of chunks, with a chunk at exactly the margin and no best match that stands alone, is traced, captioned, and drawn. The test also asserts that every chunk is a row with its page, its day, and a dot at its match, that the square stands before the right page and no other, that the red ring is around the dot furthest to the right and the places by match count the chunks that match better, that each band begins 0.05 under the best match and holds exactly the near ties, that the green ring is around the newest dot inside the band, that the amber ring stands where a review changes the first place, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
