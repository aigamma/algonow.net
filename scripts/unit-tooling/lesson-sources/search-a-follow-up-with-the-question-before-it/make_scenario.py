"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/search-a-follow-up-with-the-question-before-it')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_pages_and_a_conversation_of_four_questions',
  'The input is eight pages with names of their own and four questions that each have a page; the second question has no word of the first, and the fourth none of the third.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A negative index counts from the end; a slice that begins before the list is empty and not an error; join of nothing is an empty text; strip takes marks from the ends only; tuples sort by their first part and then by the next; a division gives a number with a fraction.'),
 ('words', 'correctness', L, 'test_words_keeps_the_words_that_carry_meaning',
  'words gives the words of a text in lower case, without the marks ? : . , at their ends, each once in the order of the text, and without stop words.'),
 ('shared', 'correctness', L, 'test_shared_counts_the_asked_words_that_are_on_the_page',
  'shared counts the asked words that the page has as that very word: month is not on a page that says monthly.'),
 ('best', 'correctness', L, 'test_best_gives_the_names_of_the_highest_scores_and_keeps_the_order_of_a_tie',
  'best gives the names of the k highest scores, the earlier page first in a tie, and no more names than there are pages.'),
 ('shipped-last-alone', 'failure', L, 'test_as_shipped_sees_the_last_question_alone',
  'As shipped the two follow-ups get pages that share their words and not their topic: a report and a calendar for the invoices, a card and an archive for the plan.'),
 ('rule-half', 'evaluation', L, 'test_by_the_rule_adds_the_question_before_at_half_the_weight',
  'With the rule all four questions find their page; for the second, the page about a schedule has 2 words of the question and 3 of the one before it, 3.5 in all, before the two pages with 3. Only the last two questions are seen.'),
 ('rule-new-topic', 'evaluation', L, 'test_a_question_on_a_new_topic_keeps_its_page_because_the_earlier_question_counts_half',
  'With the two questions as one text, the report and the calendar have as many words as the two pages about the plan and come first; at half the weight they have 1.5, and the question on a new topic keeps its page.'),
 ('tie-order', 'correctness', L, 'test_the_order_of_the_pages_decides_a_tie',
  'With the pages in the other order, pages with one score change places, and the page that the rule puts first stays first.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the conversation and the pages as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names how many questions find their page and what the third one finds, and writes nothing to stderr; as shipped the third question is searched with the second, and neither has a word about invoices.'),
 ('starter-catches-full-weight', 'failure', L, 'test_starter_check_catches_a_version_in_which_every_question_counts_fully',
  'A version in which every question counts fully is caught by the check of a new topic: the old topic never fades.'),
 ('starter-catches-oldest-first', 'failure', L, 'test_starter_check_catches_a_version_in_which_the_oldest_question_counts_most',
  'Two versions that halve in the wrong direction are caught by the check of a new topic.'),
 ('starter-catches-reverse-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_turns_the_conversation_round_in_place',
  'A version that turns the list of the caller round in place is caught by the first check: the search changed the conversation that it was given.'),
 ('starter-catches-other-weights', 'failure', L, 'test_starter_check_catches_a_version_with_another_weight_for_each_step_back',
  'A third for each step back loses the topic by the third question, and three quarters bring the page of the second question back in: both are caught.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version with a weight that doubles with every question, from the first one on, ranks the pages the same way and prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-halves', 'evaluation', L, 'test_answer_counts_every_question_each_half_as_much_as_the_one_after_it',
  'The answer finds the page of a third question in a row; two words of the oldest of three questions count exactly as much as one word of the middle one; with two questions it is the rule of the worked example; and the conversation is left as it was.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have the pages, the stop words, and the search of the worked example, and three pages more.'),
 ('conversation-fixture', 'correctness', L, 'test_conversation_fixture_is_the_lesson_input',
  'python/fixtures/conversation.json is the pages, the questions, and the stop words of the lesson files, with the pages and questions of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for every question, the words that each page shares with it and with the question before, the pages that both searches give, and what both versions of the practice variation find.'),
 ('seeded-world', 'correctness', M, 'test_the_world_is_400_seeded_conversations_over_200_seeded_pages',
  'The seeded world is 200 pages and 400 conversations with 1,431 questions; a follow-up has no word of its topic, a question that stands alone has two, and the same seed gives the same world.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_a_follow_up_finds_its_page_by_luck',
  'As shipped 965 of 1,431 questions find their page: nearly every question that stands alone, 43 of 340 follow-ups after such a question, and 19 of 186 after a follow-up.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_more_than_half_of_the_follow_ups_find_their_page',
  'With the rule 1,112 questions find their page: 186 of 340 follow-ups where 43 did, and one fewer of the 905 questions that stand alone.'),
 ('seeded-question-by-question', 'evaluation', M, 'test_question_by_question_the_rule_costs_two_questions_that_stand_alone_their_page',
  'Question by question, 2 of the 905 questions that stand alone lose their page with the rule and 1 finds it that had not; 143 follow-ups after a question that stands alone find their page and none loses it.'),
 ('seeded-joined', 'failure', M, 'test_the_two_questions_as_one_text_find_more_follow_ups_and_lose_new_topics',
  'With the last two questions as one text 272 of 340 follow-ups find their page, and 90 of 301 questions on a new topic lose theirs.'),
 ('seeded-whole', 'failure', M, 'test_the_whole_conversation_as_one_text_loses_more_than_half_of_the_new_topics',
  'With the whole conversation as one text 129 of 301 questions on a new topic find their page.'),
 ('seeded-weights', 'evaluation', M, 'test_the_weight_of_the_earlier_question_is_a_dial',
  'At a quarter, a half, three quarters, and the full weight, 94, 186, 251, and 247 of 340 follow-ups find their page, and 301, 300, 288, and 196 of 301 questions on a new topic.'),
 ('seeded-practice-answer', 'evaluation', M, 'test_the_practice_answer_finds_more_of_the_follow_ups_that_come_after_a_follow_up',
  'With every earlier question at half the weight of the one after it, 41 of 186 follow-ups after a follow-up find their page where the rule finds 24.'),
 ('seeded-five-pages', 'evaluation', M, 'test_with_five_pages_for_a_question_the_same_order_holds',
  'With five pages for a question, 65, 261, and 323 of 340 follow-ups find their page as shipped, with the rule, and with the two questions as one text, which still loses 34 of 301 questions on a new topic.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_worlds_tell_the_same_story',
  'Two other seeded worlds give 173 of 308 and 213 of 351 follow-ups with the rule where 47 and 47 found their page as shipped.'),
 ('seeded-rule-with-sets', 'correctness', M, 'test_the_rule_ranks_the_pages_as_a_count_made_with_sets_does',
  'On 200 seeded conversations the rule and the search as it shipped rank the pages as a count made with sets does.'),
 ('seeded-first-question', 'correctness', M, 'test_a_first_question_is_searched_alone_by_every_way',
  'On 200 seeded first questions the rule and both practice files give what the search as it shipped gives.'),
 ('seeded-answer-two-questions', 'correctness', M, 'test_the_practice_answer_with_two_questions_is_the_rule_and_leaves_the_conversation_alone',
  'On 200 seeded conversations the practice answer with the last two questions is the rule, gives three different pages, and leaves the conversation as it was.'),
 ('seeded-words', 'correctness', M, 'test_words_of_words_are_the_same_words',
  'On 100 seeded pages the words of the words of a text are the same words, in capital letters and with a mark at the end as well.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'search-a-follow-up-with-the-question-before-it',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help chat looks up pages for every question that a user asks. The search that shipped saw the last question alone. The second question of a conversation often leans on the first: "Can I get them every month?" has no word about invoices, so the search brought back a usage report and a calendar, and the chat answered from those.',
  'request': 'A worked Python example of one action: by_the_rule, which searches with the last question and, at half the weight, the one before it, so that a follow-up keeps its topic and a question on a new topic keeps its page. With the search as it shipped beside it, the exact output for a conversation of four questions over eight pages, and one practice variation in which every earlier question counts, each half as much as the one after it.',
  'inputs': [
   'PAGES, QUESTIONS, STOP, and K, written inline in solution.py: eight pages of a help center, four questions of one conversation with the page that answers each, fourteen stop words, and the 2 best pages for a question',
   'No index and no model: a page matches a question by the words that both have',
  ],
  'outputs': [
   'words returns the words of a text that count; shared returns how many of them a page has; best returns the names of the k pages with the highest scores; as_shipped and by_the_rule return the names of the k best pages for the last question of a conversation',
   'python solution.py prints, for each question, the two pages that the search as it shipped gives and the two that the rule gives, with found or the page that was not found, the two counts, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that three of three questions find their page, the pages of a question on a new topic, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The score of a page is the words that it shares with the last question plus half of the words that it shares with the question before; the rule is the same for every question; of two pages with one score the earlier one comes first',
   'What shipped is in the file as as_shipped, with the same words, shared, and best',
   'Ordinary Python only: a set and not in, lower, split, and strip, a list that keeps each word once, a negative index, a slice that cannot fail, join, a division, tuples that sort, enumerate, a width in an f-string, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 2 of 4 questions find their page, and with the rule 4 of 4',
   'The rule ranks pages as a count made with sets does, searches a first question as the search that shipped does, and leaves its inputs as they are',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 400 seeded conversations 43 of 340 follow-ups find their page as shipped and 186 with the rule, while 2 of 905 questions that stand alone lose theirs; the limits are measured too: the two questions as one text find 272 and cost 90 of 301 questions on a new topic their page, and a follow-up after a follow-up is hardly helped',
  ],
 },
 'python': {'package': 'follow_up', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/conversation.json', 'description': 'The eight pages, the four questions, the stop words, and the number of pages for a question exactly as the files define them, with the three pages and the questions of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('conversation.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every question, its words, the words of the question before, how many of each every page shares, the pages that the search as it shipped and the search with the rule give, and what both versions of the practice variation find, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FollowUpViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A row for each of the eight pages, and one question of the conversation at a time over the rows. A bar shows how many words a page shares with the question; the two best pages are numbered, and the page that answers the question is marked. The second question is first searched alone: a report and a calendar are the two best pages, and the page that answers it is marked in red as not found. Then the rule adds a green part to each bar, half of the words that the page shares with the question before, and the page about a schedule comes first. The third question, on a new topic, keeps its two pages, and the fourth finds its page only with the rule. Three lines at the bottom give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/followUpModel.js, a JavaScript port of words, shared, best, as_shipped, and by_the_rule, and of both versions of search of the practice variation, that really searches the pages of python/fixtures/conversation.json. tests/search-a-follow-up-with-the-question-before-it-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded pages and questions against rankings made another way, and checks what is drawn at every sampled moment.',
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
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
