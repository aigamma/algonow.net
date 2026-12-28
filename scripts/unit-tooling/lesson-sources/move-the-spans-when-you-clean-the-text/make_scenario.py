"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/move-the-spans-when-you-clean-the-text')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_ticket_with_three_spans_and_six_blanks_that_cleaning_takes_out',
  'The ticket has 72 characters and three spans that mark A-5512, Ana Ruiz and 12 Mill Lane; cleaning takes out the six blanks at places 22, 44 to 47 and 62, and leaves 66 characters.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'split without an argument takes runs of blanks as one and leaves none at the ends; a slice past the end of a text is shorter or empty and never an error; bisect_left counts the items of a sorted list that are under a value; and a space of no width is no blank.'),
 ('cleaned-text', 'correctness', L, 'test_cleaned_is_the_text_with_one_space_for_every_run_of_blanks_and_none_at_its_ends',
  'cleaned gives the same text as split and join for nineteen small texts, with tabs, line ends and other blanks, with blanks at the ends, and with none.'),
 ('cleaned-places', 'correctness', L, 'test_cleaned_writes_down_the_place_of_each_character_that_it_keeps',
  'The space that is kept of a run has the place of the first blank of the run, and a blank at the end is not kept; the kept places of the ticket are 0 to 21, 23 to 43, 48 to 61 and 63 to 71, and each character but a blank stands at its place.'),
 ('moved', 'correctness', L, 'test_moved_counts_the_kept_characters_before_the_start_and_before_the_end',
  'A span that begins in a blank that was taken out begins at the next kept character; a span of such blanks alone is empty; a run of blanks inside a span makes it shorter; and the label comes along as it is.'),
 ('marked', 'correctness', L, 'test_marked_is_a_slice_and_never_fails',
  'A span that reaches past the end marks what there is, and one that begins past the end marks nothing: no error tells that a span is wrong.'),
 ('shipped', 'failure', L, 'test_as_shipped_one_span_of_three_still_marks_its_text',
  'With the old places in the cleaned text the order number is still marked, the span of the name marks na Ruiz with the comma, and the span of the address marks ll Lane. Tha.'),
 ('rule', 'evaluation', L, 'test_with_the_rule_every_span_marks_its_text',
  'Moved, the spans stand at 6 to 12, 33 to 41 and 43 to 55 and mark A-5512, Ana Ruiz and 12 Mill Lane; a span over the whole text is the whole cleaned text, and a span of blanks that were taken out is empty.'),
 ('moves-by-count', 'evaluation', L, 'test_a_span_moves_by_the_characters_that_were_taken_out_before_it',
  'The three spans move by 0, 1 and 5 places, which is the number of characters that were taken out before each of them.'),
 ('count-oracle', 'correctness', L, 'test_the_rule_is_what_a_count_one_by_one_gives_for_every_span_of_small_texts',
  'For all 908 spans of nine small texts, also those that reach past the end, moved gives the places that a count one by one gives, and the moved span marks the kept characters whose places lie in the span.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the spans and the list of places as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about 4 characters that cannot be seen and an order number that reads with one of them in it, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_cleans_as_the_worked_example_does',
  'As shipped the practice file cleans as the worked example does: the four characters are kept, and the one that stands between two blanks keeps both of them.'),
 ('starter-catches-one-kind', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_one_kind_only',
  'A version that leaves out the space of no width only is reported by the first check: 2 characters that cannot be seen are still there.'),
 ('starter-catches-afterwards', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_characters_out_of_the_cleaned_text_only',
  'A version that takes the characters out of the cleaned text and leaves the list of places as it was is reported by the second check: 71 places for 67 characters.'),
 ('starter-catches-before', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_characters_out_before_it_counts_places',
  'A version that takes the characters out of the text before it counts places is reported by the third check: the places are those of another text.'),
 ('starter-catches-two-passes', 'failure', L, 'test_starter_check_catches_a_version_that_cleans_in_two_passes',
  'A version that takes the characters out in a second pass is reported by the fourth check: two spaces in a row where one of them stood between blanks.'),
 ('starter-catches-too-much', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_too_much',
  'A version that leaves out every character that cannot be printed also loses the line ends, and is reported by the last check with the text that it made.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one with elif and one that asks the standard library for the kind of a character, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-leaves-out', 'evaluation', L, 'test_answer_leaves_out_the_characters_that_cannot_be_seen_and_keeps_the_places_of_the_others',
  'A character that is left out between two blanks does not keep them apart, and one at an end of the text does not keep a blank there; the cleaned practice ticket is the text of the worked example, and its spans move to the same places.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with moved and marked of the worked example; the answer is the cleaned of the worked example with two more lines.'),
 ('ticket-fixture', 'correctness', L, 'test_ticket_fixture_is_the_lesson_input',
  'python/fixtures/ticket.json is the ticket and the spans of the worked example, and the ticket, the spans and the characters to leave out of the practice files, in ASCII.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the cleaned text, the place of each kept character, and for each span what it marked, what its old places mark, where it moved and what it marks there; then both versions of the practice variation.'),
 ('cleaning-fixture', 'correctness', L, 'test_cleaning_fixture_is_what_the_lesson_files_give_for_other_texts',
  'python/fixtures/cleaning.json holds every character that Python holds to be a blank, and what the lesson files give for 26 texts made by hand and 120 seeded tickets; the port of the functions that the animation runs on is held against it.'),
 ('seeded-tickets', 'correctness', M, 'test_the_seeded_tickets_have_untidy_blanks_and_marked_spans',
  'The 4,000 seeded tickets have 329,986 characters and 9,823 marked spans; cleaning changes 3,736 of them and takes out 13,003 characters; 932 spans have something other than one space between their words.'),
 ('seeded-cleaned', 'correctness', M, 'test_cleaned_is_the_same_text_as_the_usual_way_gives_and_has_a_place_for_each_character',
  'For every ticket of two seeds, and for those with characters that cannot be seen, cleaned gives the text that split and join give, with places that go up and point at the same characters.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_six_spans_in_ten_mark_other_characters_and_most_of_those_are_off_by_a_little',
  'With the old places 3,737 of 9,823 spans still mark their words and 6,086 do not: 5,899 still touch the right place, 187 lie apart from it, and 3 mark nothing; 2,936 of 4,000 tickets have a wrong span, and in 2,264 the first span is still right.'),
 ('seeded-words', 'failure', M, 'test_as_shipped_one_word_in_twelve_gets_another_label',
  'A model that puts a label on every word would get another label for 5,364 of 65,795 words, 8.2 in 100.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_every_span_marks_its_words_and_a_separate_calculation_gives_the_same_places',
  'With the rule all 9,823 spans mark the words that were marked, and the cleaned text before each span, made with split and join, is as long as its new place says.'),
 ('seeded-search', 'evaluation', M, 'test_a_search_for_the_marked_words_finds_another_place_for_one_span_in_eight',
  'The first place where the marked words stand is another place for 1,241 spans, and a search that goes on from the span before is wrong for 253.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_variation_on_tickets_with_characters_that_cannot_be_seen',
  '2,700 of 4,000 tickets hold 4,465 characters that cannot be seen: as shipped 620 of 9,812 spans do not mark their words and with the answer all do; a version in two passes leaves two spaces in a row in 1,084 tickets, and one that takes the characters out first moves 5,317 spans to the wrong place.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 3,709 of 9,830 spans still mark their words with the old places, all do with the rule, and a search finds another place for 1,129.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'move-the-spans-when-you-clean-the-text',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a model to find the order number, the name and the address in a ticket, from spans that people marked: the place where a piece of the text starts and the place where it ends, counted in characters. A cleaning step that makes one space of every run of blanks was added to the pipeline. The text got shorter and the spans stayed where they were, so most of them marked other characters, and no line failed.',
  'request': 'A worked Python example of one action: clean the text one character at a time, write down the place of each character that is kept, and move each span by counting the kept characters before its start and before its end. With the old places beside it on the same ticket, the exact output, and one practice variation that also leaves out characters that cannot be seen.',
  'inputs': [
   'TEXT and SPANS, written inline in solution.py: a ticket of 72 characters with untidy blanks, and three spans as a start, an end and a label',
   'The order number stands before the first blank that is taken out, one blank is taken out before the name, and five before the address',
   'No files and no network',
  ],
  'outputs': [
   'cleaned returns the text with one space for every run of blanks and none at its ends, and the place that each of its characters had; moved returns a span of the cleaned text; marked returns the piece that a span marks',
   'python solution.py prints, for each span, what it marked, what its old places mark after cleaning and what it marks after it was moved, then how many spans are still right as shipped, where two spans moved, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints how many characters cannot be seen, what the three spans mark, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'cleaned gives the same text as split and join give, and one place for each character of it; the spans and the list of places are not changed',
   'What shipped is in the file as split and join with the spans as they were',
   'Ordinary Python only: enumerate, isspace, a list with [-1] and pop, continue, two values returned and taken apart, bisect.bisect_left, a slice, split and join, !r and a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 1 of 3 spans still marks its text, and with the rule the name is at 33 to 41 and the address at 43 to 55',
   'For every span of nine small texts the moved places are those that a count one by one gives, and on 4,000 seeded tickets a separate calculation with split and join gives the same place for all 9,823 spans',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On the seeded tickets 6,086 of 9,823 spans mark other characters with the old places and none with the rule; the rival is measured too: a search for the marked words finds another place for 1,241 spans',
  ],
 },
 'python': {'package': 'moved_spans', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/ticket.json', 'description': 'The ticket and its spans exactly as the file defines them, and the ticket, the spans and the characters to leave out of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('ticket.json')},
  {'path': 'python/fixtures/cleaning.json', 'description': 'Every character that Python holds to be a blank, and for 26 texts made by hand and 120 seeded tickets the cleaned text, the place of each kept character, the spans moved and what they mark, with the cleaning of the worked example and with that of the practice answer; the test of the animation holds its port of the functions against this file.', 'sha256': sha('cleaning.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The cleaned text, the place of each kept character, and for each span what it marked, what its old places mark in the cleaned text, where it moved and what it marks there, then both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/MovedSpansViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The first row is the ticket as it came, each character in its own cell, with a dot for a blank and a line under each of the three spans; dark boxes then mark the six blanks that cleaning takes out. The second row, in red, is the cleaned text with the spans where they were: the lines of the name and of the address lie under other characters. The third row, in green, is the cleaned text with the spans moved. Two lines give the places that were kept and the count before each span. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/movedSpansModel.js, a JavaScript port of cleaned, moved and marked, and of both versions of cleaned of the practice variation, that really cleans python/fixtures/ticket.json. tests/move-the-spans-when-you-clean-the-text-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/cleaning.json for 146 other texts and for every character, and checks what is drawn at every sampled moment.',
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
