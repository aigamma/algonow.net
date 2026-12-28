"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/put-what-never-changes-at-the-front-of-the-prompt')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_requests_and_three_parts_that_never_change',
  'The input is three stable parts of 3,000 tokens, a write at 125 percent, a read at 10 percent, a life of 5 minutes, and eight requests at minutes 0, 1, 2, 3, 4, 12, 13, and 14: one gap of eight minutes, and no two with the same time of day.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A slice of a list as a tuple is a key that holds every block in its order, and a list raises TypeError as a key; two names are set in one line; whole percent keep the bill free of rounding; a comma in a format writes 3,008.'),
 ('two-ways', 'correctness', L, 'test_both_ways_send_the_same_blocks_and_only_the_rule_has_one_front',
  'For every request both ways send the same blocks with the same tokens; as shipped the mark stands after four blocks and the eight fronts are eight different ones, each beginning with its time of day; with the rule the mark stands after three and there is one front.'),
 ('tokens-of', 'correctness', L, 'test_tokens_of_adds_up_the_tokens_of_blocks',
  'tokens_of adds up the tokens of blocks: 0 for none, 3,000 for the stable parts, and 3,168 for the first prompt.'),
 ('shipped-all-writes', 'failure', L, 'test_as_shipped_every_front_is_written_and_none_is_read',
  'As shipped the eight fronts of 3,008 tokens are all written, and the eight requests are billed like 31,410 plain tokens.'),
 ('rule-six-hits', 'correctness', L, 'test_with_the_rule_six_of_eight_fronts_are_read',
  'With the rule the front is written at minutes 0 and 12 and read six times; the requests are billed like 10,694 plain tokens, 58 percent less than the 25,394 without a cache, where what shipped is 24 percent more.'),
 ('bill-another-way', 'correctness', L, 'test_bill_agrees_with_a_bill_made_another_way',
  'For 300 seeded requests and four ways of building a prompt, bill gives the kinds and the hundredths of a bill made another way, which looks back for the latest request with the same front; hits and writes add up to the requests.'),
 ('lifetime', 'correctness', L, 'test_a_front_lives_five_minutes_after_its_last_use',
  'A front is read 4.999 minutes after its last use and written again after exactly 5; every use begins the five minutes again, so a front used every four minutes is written once.'),
 ('summary', 'correctness', L, 'test_summary_counts_hits_and_writes_and_adds_up_the_bill',
  'summary counts the hits and the writes and adds up the hundredths; no lines give zeros.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the requests and the stable parts as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the bill of the short front counts 6 hits and comes out at 3,564, about half of what the provider asks for.'),
 ('starter-catches-known-first', 'failure', L, 'test_starter_check_catches_a_version_that_reads_a_short_front_from_the_cache',
  'A version that asks first whether the front is known is caught by the second check: a front under the minimum is never read.'),
 ('starter-catches-edge', 'failure', L, 'test_starter_check_catches_a_version_that_refuses_a_front_of_exactly_the_minimum',
  'A version with the comparison one off is caught by the third check: a front of exactly the minimum is written.'),
 ('starter-catches-no-hit', 'failure', L, 'test_starter_check_catches_a_version_that_never_reads',
  'A version without the line for a hit is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which sets a name and changes it twice, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-kind-of', 'correctness', L, 'test_answer_bills_a_front_under_the_minimum_at_the_plain_price',
  'The answer gives plain for a front under 1,024 tokens whether it is known or not, and a hit or a write from 1,024 on; the short front is billed like 6,994 with no hits and no writes, and the longer one like 4,804 with six hits.'),
 ('answer-longer-front', 'correctness', L, 'test_a_longer_front_costs_less_once_it_passes_the_minimum',
  'With 400 more tokens in every prompt the bill is 31 percent lower; for the front of the worked example the practice bill is the one of the worked example; a front that is not cached is not in the cache for the next request.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the requests and tokens_of of the worked example.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation bills, holds exactly the prices, the life of the cache, the stable parts, the eight requests, and the fronts of the practice variation that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for both ways every request with its blocks, its front, its kind, and its bill; the totals, the bill without a cache, and the practice variation.'),
 ('seeded-traffic', 'evaluation', M, 'test_the_traffic_is_2000_seeded_requests_a_minute_apart_in_the_mean',
  'The seeded traffic is 2,000 requests in 2,034 minutes, with 14 gaps of five minutes or more, 19 requests in the same second as the one before, 40 customers, and questions of 80 to 299 tokens.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_cache_costs_22_percent_more_than_no_cache',
  'As shipped 19 fronts are read and 1,981 written: 22.4 percent more than without a cache.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_1985_of_2000_fronts_are_read',
  'With the rule 1,985 fronts are read and 15 written, for the same tokens: 83.4 percent less than without a cache.'),
 ('seeded-gaps', 'failure', M, 'test_with_requests_twenty_minutes_apart_the_cache_saves_nothing',
  'With mean gaps of 0.5, 1, 2, 5, 10, 20, and 30 minutes the rule saves 84.1, 83.4, 74.8, 42.7, and 18.0 percent, costs 0.4 percent more at twenty minutes, and 8.2 percent more at thirty.'),
 ('seeded-customer', 'failure', M, 'test_the_customer_in_the_front_makes_a_front_for_each_customer',
  'With the customer before the mark there are 40 fronts, 396 reads, and a bill 2.1 percent over no cache.'),
 ('seeded-orders', 'failure', M, 'test_two_orders_of_the_same_parts_are_two_fronts',
  'When two processes put the same stable parts in two orders, 178 fronts are written in place of 15; with three orders, 390.'),
 ('seeded-longer-life', 'evaluation', M, 'test_a_longer_life_at_a_higher_price_pays_when_requests_are_far_apart',
  'A life of 60 minutes with writes at 200 percent saves 84.1, 83.6, and 59.1 percent at gaps of two, ten, and thirty minutes, where the life of 5 minutes saves 74.8 and 18.0 percent and costs 8.2 percent more.'),
 ('seeded-minimum', 'evaluation', M, 'test_a_front_under_the_minimum_is_not_cached_and_padding_it_pays_only_with_dense_traffic',
  'A front of 700 tokens is never cached; padded to 1,100 tokens it costs 64 percent less at a gap of one minute and 21 percent more at ten; on 400 seeded requests the bill is the one made another way.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'put-what-never-changes-at-the-front-of-the-prompt',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s support assistant sends the same rules, tools, and examples with every question: three thousand tokens. Its provider can keep the front of a prompt in a cache and bills it at a tenth when the same front comes again within five minutes. Orbit marked the end of the examples as the end of the front, but every prompt began with the time of day, so no two fronts were the same: every request wrote the cache again, at a quarter more than the plain price, and not one read it.',
  'request': 'A worked Python example of one action: by_the_rule, which builds a prompt with the parts that never change first and the mark after them, beside as_shipped; with bill, which bills requests the way a provider with a cache for fronts does and names each front a hit or a write, so that the hits can be counted; the exact output for eight requests, and one practice variation about the least length that is cached.',
  'inputs': [
   'WRITE, READ, LIFETIME, STABLE, and REQUESTS, written inline in solution.py: the price of a write and of a read in percent of the plain price, the minutes a front lives after its last use, three stable parts with their tokens, and eight requests with their minute, the time of day in the prompt, the customer, and the tokens of the question',
   'Tokens are given; no tokenizer and no provider is called. The practice variation has the same requests and two fronts of a small assistant',
  ],
  'outputs': [
   'as_shipped and by_the_rule return the blocks of a prompt and the number of them that make up the front; bill returns a line for each request with its minute, the tokens of its front, hit or write, and hundredths of a plain token; summary returns hits, writes, and the bill',
   'python solution.py prints both bills request by request, the bill without a cache, the hits and writes of both ways with their share against no cache, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the bills of a short front and of a longer one, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The model of the cache is the simplest that shows the effect: one mark, a front that must be the same from its first block on, a life that begins again with every use; the prices and the life are the ones that one provider documents, and others differ',
   'What shipped is kept in the file, so that both bills can be made from the same requests; both ways send the same blocks, and only their order differs',
   'Ordinary Python only: a list of tuples with four names in the line of a loop, a function that returns two things, two slices, a tuple of a slice as a dictionary key, in before and, two names set in one line, whole numbers for money, a function handed over as a value, a comma in a format, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both tables, the three bills, and OK',
   'The bill equals one made another way on seeded requests and four ways of building a prompt; a front is read 4.999 minutes after its last use and written again after 5',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 2,000 seeded requests the bill as shipped is 22.4 percent over no cache and the bill with the rule 83.4 percent under it; the limits are measured too: at thirty minutes between requests the cache costs 8.2 percent more than no cache',
  ],
 },
 'python': {'package': 'stable_front', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The prices, the life of the cache, the stable parts, the eight requests, and the fronts of the practice variation exactly as the files define them; the animation bills this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For both ways of building a prompt, every request with its blocks, its front, hit or write, and its bill, with the totals, the bill without a cache, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StableFrontViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two pictures stand side by side, each with the names of the six blocks of a prompt over it. In the left one the eight requests as shipped appear row by row: the time of day in the first box, the three stable blocks after it, a mark, and the customer and the question; every front is filled in red, written. A frame then surrounds the eight times of day. In the right one the requests with the rule appear: the three stable blocks first and the mark after them; the front is filled in green at minutes 0 and 12, where it is written, and drawn as an outline where it is read. A note names the request after the gap of eight minutes. Then three bars compare the bills without a cache, as shipped, and with the rule, and lines at the bottom give both results and the practice variation, with two lines for a short front and a longer one. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/stableFrontModel.js, a JavaScript port of as_shipped, by_the_rule, tokens_of, bill, plain, and summary, and of the kind_of and bill of the practice answer, that really bills python/fixtures/requests.json. tests/put-what-never-changes-at-the-front-of-the-prompt-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, for seeded traffic at three gaps and three ways of building a prompt, that the bill equals one made another way in the test; two other sets of requests, on which the words fall another way, are traced and captioned, and one is drawn. The test also asserts that every row has a box for each block in the order of its picture, that the front is filled where it is written and an outline where it is read, that the mark stands after the front, that the frame surrounds the times of day, that the bars are as long as the bills, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
