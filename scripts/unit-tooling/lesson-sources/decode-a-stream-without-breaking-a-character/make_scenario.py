"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/decode-a-stream-without-breaking-a-character')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_reply_of_forty_bytes_with_two_cuts_inside_a_character',
  'The input is a reply of 37 characters in 40 bytes, with a euro sign of three bytes and an e with a circumflex of two, and three cuts, of which the second and the third fall after the first byte of one of those characters.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A text and its encoding are not as long as each other; a slice of bytes is bytes; decode writes a mark, drops the byte or raises, as it is told; a decoder gives nothing for the first bytes of a character and the character when its last byte comes.'),
 ('reads', 'correctness', L, 'test_reads_of_cuts_the_bytes_at_the_given_places',
  'reads_of gives one read more than there are cuts, a read of no bytes for a cut at the start, at the end or given twice, and leaves the list of cuts as it was.'),
 ('alone', 'failure', L, 'test_decoded_alone_gives_marks_where_a_cut_left_bytes_without_their_character',
  'Decoded alone, the bytes of a character before a cut are one mark and each byte of it after the cut is a mark of its own, for characters of three and of four bytes cut at every place; a cut between two characters does no harm.'),
 ('in-step', 'correctness', L, 'test_decoded_in_step_keeps_the_bytes_of_an_unfinished_character_until_the_next_read',
  'decoded_in_step gives the text before an unfinished character and the character with the read that has its last byte, also when its bytes come one by one; for every pair of cuts in the reply of the lesson the three texts join to the reply.'),
 ('in-step-raises', 'evaluation', L, 'test_decoded_in_step_raises_for_a_stream_that_ends_inside_a_character_and_for_a_byte_that_is_no_utf8',
  'decoded_in_step raises UnicodeDecodeError with the reason unexpected end of data for a stream that ends inside a character, and with two other reasons for bytes that are no UTF-8; of the 41 places where the stream of the lesson can stop, exactly the three inside a character are an error.'),
 ('marks', 'correctness', L, 'test_marks_counts_the_marks_of_all_texts',
  'marks counts the marks of all texts together, and a question mark is no mark.'),
 ('shipped-five-marks', 'failure', L, 'test_as_shipped_five_bytes_of_two_characters_become_marks',
  'As shipped the four reads give five marks, one for each byte of the euro sign and of the e with a circumflex, so 40 characters come out where 37 went in.'),
 ('rule-whole', 'evaluation', L, 'test_with_the_rule_the_reply_arrives_as_it_was_sent',
  'With the rule the four texts join to the reply with no mark; one byte waits after the second read and one after the third, and nothing waits at the end.'),
 ('joined', 'evaluation', L, 'test_the_joined_text_is_that_of_one_decode_wherever_the_cuts_are',
  'For 300 seeded pieces of replies cut at seeded places, the texts of decoded_in_step join to what one decode of all the bytes gives, with one text for each read, and a piece that ends inside a character is an error.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the bytes, the reads and the list of cuts as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about an error for a byte that cannot be read, and writes nothing to stderr.'),
 ('starter-catches-ignore', 'failure', L, 'test_starter_check_catches_a_version_that_drops_the_bad_byte_without_a_mark',
  'A version that ignores bytes that cannot be read is reported by the second check: no mark stands where the byte was.'),
 ('starter-catches-alone', 'failure', L, 'test_starter_check_catches_a_version_that_decodes_each_read_alone',
  'A version that decodes each read alone is reported by the third check: the stream with cut characters has four marks.'),
 ('starter-catches-no-end', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_tell_the_decoder_that_the_stream_is_over',
  'A version that does not tell the decoder that the stream is over is reported by the fourth check: the stream that ends inside a character has no mark at its end.'),
 ('starter-catches-whole', 'failure', L, 'test_starter_check_catches_a_version_that_waits_for_the_whole_stream',
  'A version that joins all reads before it decodes is reported by the fifth check: one text where one for each read is meant.'),
 ('starter-catches-last-text', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_end_of_the_stream_into_the_last_text',
  'A version that adds what the end of the stream gives to the last text is reported by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one with the decoder looked up through codecs.lookup, and one that keeps the bytes of an unfinished character by hand, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-marks', 'evaluation', L, 'test_answer_gives_a_mark_for_a_bad_byte_and_keeps_a_cut_character_whole',
  'The answer gives one text more than there are reads; the bytes of a character that never gets its last byte are one mark, written when it is clear that the character will not be finished, and a character cut into four reads arrives whole.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and relayed of the starter is decoded_in_step of the worked example.'),
 ('stream-fixture', 'correctness', L, 'test_stream_fixture_is_the_lesson_input',
  'python/fixtures/stream.json is the reply and the cuts of the worked example, the number of reads after which the stream of the picture stops, and the streams of the practice files.'),
 ('decoding-fixture', 'correctness', L, 'test_decoding_fixture_is_what_python_makes_of_240_seeded_streams',
  'python/fixtures/decoding.json is 240 seeded streams with what Python makes of them alone, in step, and in step with marks; 107 of them cannot be decoded in step, for each of three reasons.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the bytes and the characters of the reply, for every read its text both ways, its marks and the bytes that wait after it, what happens to a stream that stops early, and both versions of the practice variation.'),
 ('seeded-world', 'correctness', M, 'test_the_seeded_world_has_3000_replies_in_three_kinds_of_writing',
  'The seeded world has 3,000 replies of 20 to 60 words in three kinds of writing, cut into 38,108 reads of 4 to 32 bytes; 11.4 percent of the bytes of a reply with accents and 31.3 percent of those of a wide one belong to a character of more than one byte.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_no_plain_reply_is_damaged_and_1391_of_the_2000_others_are',
  'Decoded read by read, no plain reply is damaged, 479 of 1,000 with accents and 912 of 1,000 wide ones are, with 8,254 marks in all.'),
 ('seeded-oracle', 'correctness', M, 'test_the_marks_are_those_of_a_separate_count',
  'A reply is damaged when a cut falls inside a character and only then, and the marks are those of a separate count: one for the bytes before such a cut and one for each byte of the character after it.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_every_reply_arrives_whole_and_at_most_three_bytes_wait',
  'With the rule all 3,000 replies arrive as they were sent; bytes wait after 3,347 reads, exactly those that end inside a character, and never more than three.'),
 ('seeded-strict', 'failure', M, 'test_decoding_each_read_strictly_raises_for_the_replies_that_the_other_way_damages',
  'Decoding each read alone without a mark for what cannot be read raises for the same 1,391 replies.'),
 ('seeded-early', 'evaluation', M, 'test_a_stream_that_stops_inside_a_character_is_an_error_and_no_other_is',
  'Of 3,000 streams that stop at a seeded byte, 246 stop inside a character; the rule raises for those 246 and gives every other stream as far as it came.'),
 ('seeded-tokens', 'evaluation', M, 'test_reads_as_short_as_a_token_damage_nearly_every_reply_that_is_not_plain',
  'With reads of 1 to 8 bytes, 913 of 1,000 replies with accents and 998 of 1,000 wide ones are damaged as shipped, and with the rule all arrive whole.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_answer_gives_one_mark_for_a_bad_byte_and_the_rest_of_the_reply',
  'With one byte that is no UTF-8 between two characters, the answer of the practice variation gives all 3,000 replies with one mark in that place; as the starter ships, all 3,000 raise.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed 475 and 915 replies are damaged as shipped and all 3,000 arrive whole with the rule.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'decode-a-stream-without-breaking-a-character',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s gateway passes the reply of the model on to the browser while it arrives. What arrives is bytes, and a read from the network ends where it ends. The gateway that shipped turned each read into text on its own, so when a read ended inside a character of several bytes, the customer saw marks for bytes that could not be read. Replies in English were never touched, so nobody at Orbit saw it.',
  'request': 'A worked Python example of one action: give the whole stream one decoder, which keeps the bytes of an unfinished character until the next read and raises an error when the stream ends inside one. With each read decoded alone beside it on the same four reads, the exact output, and one practice variation that turns a byte that cannot be read into one mark.',
  'inputs': [
   'REPLY and CUTS, written inline in solution.py: a reply in French of 37 characters and 40 bytes, and three places where a read from the network ends',
   'The second cut falls after the first of the three bytes of a euro sign, and the third after the first of the two bytes of an e with a circumflex',
   'No files and no network: the reads are slices of the bytes of the reply',
  ],
  'outputs': [
   'reads_of returns the bytes cut at the given places; decoded_alone the text of each read on its own, with a mark for bytes that cannot be read; decoded_in_step the text that each read completes with one decoder for the stream; marks the number of marks in the texts',
   'python solution.py prints the four reads with their text both ways, the number of marks, whether the text is the reply, what happens to a stream that stops after three reads, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints three streams with their texts, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The files are ASCII: characters outside it are written as their numbers, and output is printed with ascii(); the reads and the list of cuts are not changed',
   'What shipped is in the file as decoded_alone, on the same reads',
   'Ordinary Python only: a character written as its number, encode and decode, a slice of bytes, a list joined with +, errors="replace", codecs.getincrementaldecoder and final=True, try and except with a name, !r and a width in an f-string, ascii(), and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped five marks, with the rule none, and UnicodeDecodeError for the stream that stops after three reads',
   'Wherever the reply of the lesson is cut once or twice, the texts of decoded_in_step join to the reply, and for seeded pieces of replies they join to what one decode of all the bytes gives',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 3,000 seeded replies no plain one is damaged as shipped, 479 of 1,000 with accents and 912 of 1,000 wide ones are, and all arrive whole with the rule, with never more than three bytes waiting; a stream that stops inside a character is an error, and no other is',
  ],
 },
 'python': {'package': 'stream_decode', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/stream.json', 'description': 'The reply and the cuts exactly as the file defines them, the number of reads after which the stream of the picture stops, and the streams of the practice variation as lists of bytes; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('stream.json')},
  {'path': 'python/fixtures/decoding.json', 'description': '240 seeded streams of up to 40 bytes, half of them with a byte or two changed so that they are no UTF-8, each with what Python makes of it: every read decoded alone, the stream decoded in step or the reason why it cannot be, and the stream decoded in step with marks; the port of the decoder in the animation is held against every one.', 'sha256': sha('decoding.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The bytes and the characters of the reply, for every read its text decoded alone and in step, its marks and the bytes that wait after it, what happens to a stream that stops early, and what both versions of the practice variation give for each of its streams, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StreamDecodeViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Forty cells stand for the forty bytes of the reply, each with its byte as two hexadecimal digits, and over them the characters, each over the bytes that spell it. Lines show where the four reads end, bright where a read ends inside a character. The row of what shipped fills read by read, with a red box for every mark, and the row of the rule fills read by read in green, with a bar under each byte that waited for the next read. A line shows a stream that stops after three reads, which the decoder reports as an error, amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/streamDecodeModel.js, a JavaScript port of reads_of, decoded_alone, decoded_in_step and marks, of both versions of relayed of the practice variation, and of the UTF-8 decoder of Python that they use, that really computes on python/fixtures/stream.json. tests/decode-a-stream-without-breaking-a-character-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port of the decoder against the 240 streams of python/fixtures/decoding.json and against the decoder of the platform, and checks what is drawn at every sampled moment.',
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
