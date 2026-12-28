"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/group-a-sorted-stream-and-refuse-one-that-is-not')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_records_of_two_sorted_files',
  'The input is five records of a first file and three of a second, each sorted by customer and not sorted when one is read after the other; two customers are in both files.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A pair can be taken apart in the for line beside the place that enumerate counts; text is compared letter by letter and a capital letter comes before every small one; raise stops a function and except takes the error up; dict of a list of pairs keeps the last value of a key.'),
 ('shipped-two-totals', 'failure', L, 'test_as_shipped_a_customer_that_comes_twice_gets_two_totals_and_the_table_keeps_the_last',
  'As shipped six totals are written for four customers and the table keeps the last of each: 4,300 tokens are billed of 6,800, and nothing is refused.'),
 ('groups-totals', 'evaluation', L, 'test_groups_gives_one_total_for_every_customer_of_a_sorted_stream',
  'groups gives one total for every customer of a sorted stream, the last one too, also for a stream that can be read only once; on 300 seeded sorted streams the totals are those of a dictionary.'),
 ('groups-refuses', 'evaluation', L, 'test_groups_refuses_a_stream_that_is_not_sorted_and_says_where',
  'groups raises a ValueError that names the first record that comes after a later customer, with names compared as text; on 400 seeded streams it raises exactly when the stream is not sorted, at the first such record.'),
 ('told-and-used', 'correctness', L, 'test_told_writes_the_totals_in_one_line_and_used_adds_up_every_record',
  'told writes customers and totals in one line in the order given, and used adds up the tokens of every record.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the stream as it was read.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK with the record at which the job stops, and writes nothing to stderr.'),
 ('starter-catches-dropped', 'failure', L, 'test_starter_check_catches_a_version_that_drops_a_record_that_comes_twice',
  'A version that puts the records through a set drops one of two equal records, and is caught by the second check.'),
 ('starter-catches-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_changes_a_list_it_is_given',
  'A version that extends and sorts the first list is caught by the third check.'),
 ('starter-catches-order', 'failure', L, 'test_starter_check_catches_a_version_that_reads_the_files_in_the_wrong_order_or_not_to_their_end',
  'A version that reads the second file first is stopped by the job, and one that does not read a file to its end is caught by the second check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version with two places that move through the files by hand, one that sorts both files together, and one that gives the records of the merge one at a time print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-common-order', 'evaluation', L, 'test_answer_reads_two_sorted_files_in_their_common_order',
  'The answer gives every record of two sorted files in the order of their customers, the records of the first file first for a customer, and leaves the lists as they were; on 300 seeded pairs of files one pass over it gives the totals of a dictionary.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have groups, told, and used of the worked example.'),
 ('stream-fixture', 'correctness', L, 'test_stream_fixture_is_the_lesson_input',
  'python/fixtures/stream.json is the eight records of the lesson files, with the two files of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the totals written as shipped and the table they leave, where the rule stops, the records in order with their totals, and what both versions of the practice variation read.'),
 ('seeded-day', 'correctness', M, 'test_the_seeded_day_is_30794_records_of_2000_customers_in_four_sorted_files',
  'The seeded day is 30,794 records of 2,000 customers in four files that are each sorted by customer; 1,625 customers have records in several files, and the same seed gives the same day.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_1625_customers_get_a_wrong_total_and_38_percent_is_billed',
  'Read one file after the other, the job writes 4,940 totals for 2,000 customers; 1,625 customers are billed too little, and 38.3 percent of the tokens are billed.'),
 ('seeded-stopped', 'evaluation', M, 'test_the_rule_stops_at_the_first_record_of_the_second_file',
  'The rule stops at record 7,609, the first record of the second file, and writes no total; so does the job on what the practice file reads as shipped.'),
 ('seeded-merged', 'evaluation', M, 'test_with_the_files_read_in_their_common_order_every_total_is_right',
  'With the four files read in their common order by the practice answer, one pass gives every one of 2,000 customers the tokens it used.'),
 ('seeded-one-record', 'failure', M, 'test_one_record_out_of_place_costs_a_customer_most_of_its_total_and_is_found_at_the_end',
  'One record moved to the end of the stream bills its customer 1,905 tokens of 56,214 as shipped; the rule finds it at the last record of 30,794.'),
 ('seeded-no-order', 'evaluation', M, 'test_a_stream_in_no_order_is_stopped_at_its_second_record',
  'With the records in no order 1,938 customers of 2,000 get a wrong total as shipped, and the rule stops at the second record.'),
 ('seeded-other-order', 'failure', M, 'test_a_stream_that_is_grouped_in_another_order_is_refused_though_its_totals_would_be_right',
  'A stream whose customers each come in one run, in another order than that of Python, is refused though one pass would give right totals; so is a stream sorted with no regard to capital letters.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 1,611 customers get a wrong total as shipped, the rule stops at the first record of the second file, and the files in their common order give every total right.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'group-a-sorted-stream-and-refuse-one-that-is-not',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit bills its customers by the tokens they used in a day. The job reads the usage records of the day, which come sorted by customer, and adds up the tokens in one pass: when the customer changes, it writes the total of the one before. One day the records came as two files, each sorted, and the job read one after the other. A customer in both files got two totals, the table kept the last one, and customers were billed for a part of what they used.',
  'request': 'A worked Python example of one action: groups, which adds up a sorted stream in one pass and raises an error that says where when a customer comes after a later one. With the pass that shipped beside it, the exact output for eight records of two files, and one practice variation that reads two sorted files in their common order.',
  'inputs': [
   'STREAM, written inline in solution.py: eight usage records in the order they were read, each a customer and the tokens of one request; the first five are a first file and the last three a second',
   'No files and no network: a stream is a list of pairs, and the table is a dictionary',
  ],
  'outputs': [
   'groups_as_shipped returns the total of every run of records with one customer; groups returns one total for every customer of a sorted stream and raises a ValueError for a stream that is not sorted; told and used return a line of text and a sum',
   'python solution.py prints the totals as shipped, the table they leave and the tokens billed, the record at which the rule stops, the totals of the records in order and the tokens billed, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the number of records, the totals, the tokens billed, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The pass holds one open group; a customer that comes after a later one raises a ValueError with the number of the record, counted from 1; no total of a refused stream is returned; the stream is not changed',
   'What shipped is in the file as groups_as_shipped, on the same records',
   'Ordinary Python only: a pair taken apart beside a counted place, None and is not None, the total after the loop, < on text, raise with try and except, dict of a list of pairs, sorted, sum, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: six totals for four customers and 4,300 tokens billed of 6,800 as shipped, a stop at record 6 with the rule, and one total for every customer with the records in order',
   'groups raises exactly when a stream is not sorted by customer, at the first record out of place, and gives the totals of a dictionary when it is, for seeded streams',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded day of 30,794 records in four sorted files 1,625 of 2,000 customers get a wrong total as shipped and 38.3 percent of the tokens are billed; the rule stops at record 7,609; the limits are measured too: one late record is found at the last record, and a stream that is grouped in another order is refused though its totals would be right',
  ],
 },
 'python': {'package': 'sorted_groups', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/stream.json', 'description': 'The eight usage records exactly as the files define them, in the order they were read, with the two sorted files of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('stream.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The totals that are written as shipped, the table they leave and the tokens billed, the message with which the rule stops, the records in order with their totals, and the stream, the totals, and the error of both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SortedGroupsViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The upper row has a box for each of the eight records in the order they were read. Under it a red box appears for every total that is written as shipped, as wide as the records it adds up: six totals for four customers. A line gives the table that keeps the last total of a customer, with two of them in red, and a green bar marks the sixth record, where the rule stops. The lower row has the same records in order, and under it a green box for each of the four customers. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/sortedGroupsModel.js, a JavaScript port of groups_as_shipped, groups, told, and used, and of both versions of read of the practice variation, that really adds up the records of python/fixtures/stream.json. tests/group-a-sorted-stream-and-refuse-one-that-is-not-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded streams against totals worked out another way, and checks what is drawn at every sampled moment.',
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
