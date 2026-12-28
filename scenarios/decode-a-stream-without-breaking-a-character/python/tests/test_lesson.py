"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the reply of the lesson and on small streams made for one
purpose each. The same functions on seeded replies are measured in
test_measurements.py."""
import codecs
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, world
from trace_support import derive_trace
from stream_decode import practice_answer, starter
from stream_decode.solution import CUTS, MARK, REPLY, decoded_alone, decoded_in_step, marks, reads_of

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = ('    decoder = codecs.getincrementaldecoder("utf-8")()\n    texts = []\n    for read in reads:\n        texts.append(decoder.decode(read))\n    decoder.decode(b"", final=True)\n    return texts\n')
REPLACING = '    decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")\n    texts = []\n    for read in reads:\n        texts.append(decoder.decode(read))\n'
EURO = "\u20ac".encode("utf-8")
FACE = "\U0001f600".encode("utf-8")


def edited(body):
    """The starter with another body of relayed."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, body)


def raised(function, stream):
    """The reason of the error that a function raises for a stream."""
    try:
        function(stream)
    except UnicodeDecodeError as error:
        return error.reason
    return None


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_reply_of_forty_bytes_with_two_cuts_inside_a_character(self):
        data = REPLY.encode("utf-8")
        self.assertEqual([ascii(REPLY), len(REPLY), len(data), CUTS, data[26:29], data[36:38], [character for character in REPLY if ord(character) > 127], [len(character.encode("utf-8")) for character in REPLY if ord(character) > 127],
                          [cut for cut in CUTS if 0x80 <= data[cut] <= 0xBF], reads_of(data, CUTS), MARK, len(MARK)],
                         ["'Votre remboursement de 12 \\u20ac est pr\\xeat.'", 37, 40, [10, 27, 37], b"\xe2\x82\xac", b"\xc3\xaa", ["\u20ac", "\u00ea"], [3, 2], [27, 37],
                          [b"Votre remb", b"oursement de 12 \xe2", b"\x82\xac est pr\xc3", b"\xaat."], "\ufffd", 1],
                         "37 characters in 40 bytes: the euro sign is three bytes and the e with a circumflex two; the second cut falls after the first byte of the euro sign, and the third after the first byte of the e")

    def test_the_python_constructs_do_what_the_page_says(self):
        decoder = codecs.getincrementaldecoder("utf-8")()
        pieces = [decoder.decode(b"\xe2"), decoder.decode(b"\x82"), decoder.decode(b"\xac!"), decoder.decode(b"", final=True)]
        self.assertEqual([b"caf\xc3\xa9".decode("utf-8"), len("caf\u00e9"), len("caf\u00e9".encode("utf-8")), "caf\u00e9".encode("utf-8"), b"caf\xc3".decode("utf-8", errors="replace"), b"caf\xc3".decode("utf-8", errors="ignore"), b"\x80abc".decode("utf-8", "replace"),
                          repr(b"caf\xc3\xa9"), f"{b'ab'!r:<8}|", ascii("\u20ac \u00ea \U0001f600 \ufffd"), "a\ufffdb\ufffd".count("\ufffd"), b"abcdef"[2:4], b"abc"[1], [1, 2] + [3], "".join(["a", "", "b"]), pieces, "".join(pieces)],
                         ["caf\u00e9", 4, 5, b"caf\xc3\xa9", "caf\ufffd", "caf", "\ufffdabc", "b'caf\\xc3\\xa9'", "b'ab'   |", "'\\u20ac \\xea \\U0001f600 \\ufffd'", 2, b"cd", 98, [1, 2, 3], "ab", ["", "", "\u20ac!", ""], "\u20ac!"],
                         "a text has characters and its encoding has bytes, and they are not as many; a slice of bytes is bytes and one item of bytes is a number; a decoder gives nothing for the first bytes of a character and the character when its last byte comes")
        with self.assertRaises(UnicodeDecodeError):
            b"caf\xc3".decode("utf-8")
        with self.assertRaises(UnicodeDecodeError):
            codecs.getincrementaldecoder("utf-8")().decode(b"caf\xc3", final=True)
        with self.assertRaises(LookupError):
            codecs.getincrementaldecoder("no such encoding")

    def test_reads_of_cuts_the_bytes_at_the_given_places(self):
        cuts = [2, 4]
        self.assertEqual([reads_of(b"abcdef", cuts), cuts, reads_of(b"abcdef", []), reads_of(b"abcdef", [0]), reads_of(b"abcdef", [6]), reads_of(b"", []), reads_of(b"abcdef", [3, 3]), reads_of(b"abcdef", [1, 2, 3, 4, 5]),
                          [len(read) for read in reads_of(REPLY.encode("utf-8"), CUTS)], b"".join(reads_of(REPLY.encode("utf-8"), CUTS)) == REPLY.encode("utf-8")],
                         [[b"ab", b"cd", b"ef"], [2, 4], [b"abcdef"], [b"", b"abcdef"], [b"abcdef", b""], [b""], [b"abc", b"", b"def"], [b"a", b"b", b"c", b"d", b"e", b"f"], [10, 17, 10, 3], True],
                         "one read more than there are cuts; a cut at the start or at the end, or the same cut twice, makes a read of no bytes; and the list of cuts is as it was")

    def test_decoded_alone_gives_marks_where_a_cut_left_bytes_without_their_character(self):
        data = REPLY.encode("utf-8")
        self.assertEqual([decoded_alone(reads_of(data, CUTS)), decoded_alone([EURO[:1], EURO[1:]]), decoded_alone([EURO[:2], EURO[2:]]), decoded_alone([FACE[:1], FACE[1:]]), decoded_alone([FACE[:2], FACE[2:]]), decoded_alone([FACE[:3], FACE[3:]]),
                          decoded_alone([b"", b"ab"]), decoded_alone([]), decoded_alone([b"\xff"]), decoded_alone([b"a\xc3", b"b"]), decoded_alone([EURO]), decoded_alone(reads_of(data, [10, 26, 29]))],
                         [["Votre remb", "oursement de 12 \ufffd", "\ufffd\ufffd est pr\ufffd", "\ufffdt."], ["\ufffd", "\ufffd\ufffd"], ["\ufffd", "\ufffd"], ["\ufffd", "\ufffd\ufffd\ufffd"], ["\ufffd", "\ufffd\ufffd"], ["\ufffd", "\ufffd"],
                          ["", "ab"], [], ["\ufffd"], ["a\ufffd", "b"], ["\u20ac"], ["Votre remb", "oursement de 12 ", "\u20ac", " est pr\u00eat."]],
                         "the bytes of a character that begins before a cut are one mark, and each byte of it after the cut is a mark of its own; a cut between two characters does no harm")

    def test_decoded_in_step_keeps_the_bytes_of_an_unfinished_character_until_the_next_read(self):
        data = REPLY.encode("utf-8")
        self.assertEqual([decoded_in_step(reads_of(data, CUTS)), decoded_in_step([EURO[:1], EURO[1:]]), decoded_in_step([EURO[:2], EURO[2:]]), decoded_in_step([FACE[:1], FACE[1:2], FACE[2:3], FACE[3:]]), decoded_in_step([b"", b"ab", b""]), decoded_in_step([]),
                          decoded_in_step([EURO[:1], b"", EURO[1:]]), decoded_in_step([b"a" + FACE[:3], FACE[3:] + b"b"]), decoded_in_step([data])],
                         [["Votre remb", "oursement de 12 ", "\u20ac est pr", "\u00eat."], ["", "\u20ac"], ["", "\u20ac"], ["", "", "", "\U0001f600"], ["", "ab", ""], [], ["", "", "\u20ac"], ["a", "\U0001f600b"], [REPLY]],
                         "a read that ends inside a character gives the text before that character, and the character comes with the read that has its last byte, also when its bytes come one by one")
        for first in range(0, len(data) + 1):
            for second in range(first, len(data) + 1):
                texts = decoded_in_step(reads_of(data, [first, second]))
                self.assertEqual(["".join(texts), len(texts), marks(texts)], [REPLY, 3, 0], f"cuts at {first} and {second}")

    def test_decoded_in_step_raises_for_a_stream_that_ends_inside_a_character_and_for_a_byte_that_is_no_utf8(self):
        data = REPLY.encode("utf-8")
        self.assertEqual([raised(decoded_in_step, reads_of(data, CUTS)[:3]), raised(decoded_in_step, [b"a\xc3"]), raised(decoded_in_step, [b"\xe2\x82"]), raised(decoded_in_step, [b"\xf0\x9f", b"\x98"]), raised(decoded_in_step, [b"\xff"]), raised(decoded_in_step, [b"\x80"]),
                          raised(decoded_in_step, [b"a\xc3", b"b"]), raised(decoded_in_step, [b"\xe2", b"\x82", b"x"]), raised(decoded_in_step, reads_of(data, CUTS)), raised(decoded_in_step, reads_of(data, CUTS)[:1]), raised(decoded_in_step, [data[:27]]),
                          raised(decoded_in_step, [data[:29]]), [raised(decoded_in_step, [data[:stop]]) is not None for stop in range(len(data) + 1)].count(True), [stop for stop in range(len(data) + 1) if raised(decoded_in_step, [data[:stop]])]],
                         ["unexpected end of data", "unexpected end of data", "unexpected end of data", "unexpected end of data", "invalid start byte", "invalid start byte", "invalid continuation byte", "invalid continuation byte", None, None,
                          "unexpected end of data", None, 3, [27, 28, 37]],
                         "of the 41 places where the stream of the lesson can stop, three are inside a character, and those three are an error")

    def test_marks_counts_the_marks_of_all_texts(self):
        self.assertEqual([marks([]), marks([""]), marks(["abc"]), marks(["a\ufffd", "\ufffd\ufffdb"]), marks(["?"]), marks(decoded_alone(reads_of(REPLY.encode("utf-8"), CUTS))), marks(decoded_in_step(reads_of(REPLY.encode("utf-8"), CUTS)))],
                         [0, 0, 0, 3, 0, 5, 0])

    def test_as_shipped_five_bytes_of_two_characters_become_marks(self):
        data = REPLY.encode("utf-8")
        alone = decoded_alone(reads_of(data, CUTS))
        self.assertEqual([marks(alone), "".join(alone), [text.count(MARK) for text in alone], sum(1 for byte in data if byte > 127), len("".join(alone)), "".join(alone) == REPLY],
                         [5, "Votre remboursement de 12 \ufffd\ufffd\ufffd est pr\ufffd\ufffdt.", [0, 1, 3, 1], 5, 40, False],
                         "every byte of the euro sign and of the e with a circumflex is a mark of its own, since each read has only a part of the character: 40 characters come out where 37 went in")

    def test_with_the_rule_the_reply_arrives_as_it_was_sent(self):
        data = REPLY.encode("utf-8")
        in_step = decoded_in_step(reads_of(data, CUTS))
        kept = []
        arrived = sent = 0
        for read, text in zip(reads_of(data, CUTS), in_step, strict=True):
            arrived += len(read)
            sent += len(text.encode("utf-8"))
            kept.append(arrived - sent)
        self.assertEqual(["".join(in_step) == REPLY, marks(in_step), kept, [len(text) for text in in_step], 10 + 16 + 8 + 3], [True, 0, [0, 1, 1, 0], [10, 16, 8, 3], len(REPLY)],
                         "one byte waits after the second read and one after the third, and nothing waits at the end; the four texts have the 37 characters of the reply between them")

    def test_the_joined_text_is_that_of_one_decode_wherever_the_cuts_are(self):
        rng = random.Random(1581)
        replies = world()
        for _ in range(300):
            kind, text, data, cuts = replies[rng.randrange(len(replies))]
            data = data[: rng.randrange(1, 120)]
            try:
                whole = data.decode("utf-8")
            except UnicodeDecodeError:
                whole = None
            places = sorted(rng.sample(range(len(data) + 1), min(len(data), rng.randint(0, 6))))
            if whole is None:
                self.assertEqual(raised(decoded_in_step, reads_of(data, places)), "unexpected end of data")
            else:
                texts = decoded_in_step(reads_of(data, places))
                self.assertEqual(["".join(texts), len(texts)], [whole, len(places) + 1])
            self.assertEqual(len("".join(decoded_alone(reads_of(data, places))).replace(MARK, "")) <= len(data.decode("utf-8", errors="ignore")), True)

    def test_inputs_are_not_modified(self):
        data, cuts = REPLY.encode("utf-8"), list(CUTS)
        reads = reads_of(data, cuts)
        before = list(reads)
        decoded_alone(reads)
        decoded_in_step(reads)
        marks(decoded_alone(reads))
        self.assertEqual([reads, cuts, data], [before, CUTS, REPLY.encode("utf-8")])


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"),
                         "NOT OK: relayed raised UnicodeDecodeError for a byte that cannot be read; the customer gets the rest of the reply, with one mark where the byte was\n")

    def test_starter_check_catches_a_version_that_drops_the_bad_byte_without_a_mark(self):
        result = run_source_alone(edited(REPLACING.replace('errors="replace"', 'errors="ignore"') + '    texts.append(decoder.decode(b"", final=True))\n    return texts\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [1, "", "NOT OK: the stream with a bad byte became 're\\xe7u envoy\\xe9'; one mark stands where the byte was, and nothing else is changed\n"])

    def test_starter_check_catches_a_version_that_decodes_each_read_alone(self):
        result = run_source_alone(edited('    texts = []\n    for read in reads:\n        texts.append(read.decode("utf-8", errors="replace"))\n    texts.append("")\n    return texts\n'))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the stream with cut characters became 're\\ufffd\\ufffdu envoy\\ufffd\\ufffd'; a character that is cut by a read arrives whole\n"])

    def test_starter_check_catches_a_version_that_does_not_tell_the_decoder_that_the_stream_is_over(self):
        result = run_source_alone(edited(REPLACING + '    texts.append("")\n    return texts\n'))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the stream that ends inside a character became 're\\xe7u envoy'; it ends with one mark, so that the customer sees that something is missing\n"])

    def test_starter_check_catches_a_version_that_waits_for_the_whole_stream(self):
        result = run_source_alone(edited('    return [b"".join(reads).decode("utf-8", errors="replace"), ""]\n'))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the stream with cut characters came as 're\\xe7u envoy\\xe9', ''; one text for each read, as it arrives, and one for the end of the stream\n"])

    def test_starter_check_catches_a_version_that_puts_the_end_of_the_stream_into_the_last_text(self):
        result = run_source_alone(edited(REPLACING + '    texts[-1] += decoder.decode(b"", final=True)\n    return texts\n'))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the stream with cut characters came as 're', '\\xe7u envoy', '\\xe9'; one text for each read, as it arrives, and one for the end of the stream\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        looked_up = ('    decoder = codecs.lookup("utf-8").incrementaldecoder("replace")\n    texts = [decoder.decode(read) for read in reads]\n    return texts + [decoder.decode(b"", True)]\n')
        by_hand = ('    texts = []\n    waiting = b""\n    for read in reads + [None]:\n        if read is not None:\n            waiting += read\n        keep = 0\n        if read is not None:\n            for back in (1, 2, 3):\n'
                   '                if back <= len(waiting) and waiting[-back] >= 0xC0:\n                    need = 2 + (waiting[-back] >= 0xE0) + (waiting[-back] >= 0xF0)\n                    if need > back and waiting[-back] < 0xF8:\n'
                   '                        keep = back\n                    break\n                if back <= len(waiting) and waiting[-back] < 0x80:\n                    break\n'
                   '        texts.append(waiting[: len(waiting) - keep].decode("utf-8", errors="replace"))\n        waiting = waiting[len(waiting) - keep:]\n    return texts\n')
        for body in (looked_up, by_hand):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], body)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_a_mark_for_a_bad_byte_and_keeps_a_cut_character_whole(self):
        relayed = practice_answer.relayed
        self.assertEqual([relayed(stream) for stream in starter.STREAMS.values()] + [relayed([FACE[:1], FACE[1:2], FACE[2:3], FACE[3:]]), relayed([b"\xe2\xff\xac"]), relayed([b"\xe2", b"\xff", b"\xac"]), relayed([]), relayed([b""]), relayed([b"ok"]), relayed([b"\xc3"]),
                          relayed([b"\xc3", b"\xc3"]), relayed([b"\xf0\x9f\x98"]), relayed([b"a\xf0", b"\x9f\x98", b"b"]), relayed([b"a\xc3", b"b"]), relayed(reads_of(REPLY.encode("utf-8"), CUTS))],
                         [["re", "\u00e7u envoy", "\u00e9", ""], ["re\u00e7u \ufffd", "envoy\u00e9", ""], ["re\u00e7u envoy", "\ufffd"], ["", "", "", "\U0001f600", ""], ["\ufffd\ufffd\ufffd", ""], ["", "\ufffd\ufffd", "\ufffd", ""], [""], ["", ""], ["ok", ""],
                          ["", "\ufffd"], ["", "\ufffd", "\ufffd"], ["", "\ufffd"], ["a", "", "\ufffdb", ""], ["a", "\ufffdb", ""], ["Votre remb", "oursement de 12 ", "\u20ac est pr", "\u00eat.", ""]],
                         "one text more than there are reads; the bytes of a character that never gets its last byte are one mark, written when it is clear that the character will not be finished")
        self.assertEqual([raised(starter.relayed, stream) for stream in starter.STREAMS.values()] + [starter.relayed(starter.STREAMS["cut"]), list(starter.STREAMS), practice_answer.STREAMS == starter.STREAMS, starter.MARK],
                         [None, "invalid start byte", "unexpected end of data", ["re", "\u00e7u envoy", "\u00e9"], ["cut", "bad byte", "ends early"], True, "\ufffd"],
                         "as the starter ships, it is the worked example: right for the stream with cut characters, and an error for the two others")
        self.assertEqual([[module.shown([]), module.shown(["a"]), module.shown(["\u00e7", "", "\ufffd"])] for module in (starter, practice_answer)], [["", "'a'", "'\\xe7', '', '\\ufffd'"]] * 2)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def relayed("), STUB.index("def shown(")
        self.assertEqual(answer_text[answer_text.index("import codecs"):begin], STUB[STUB.index("import codecs"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertIn(SHIPPED_BODY.replace("    return texts\n", ""), lesson, "relayed of the starter is decoded_in_step of the worked example")
        self.assertIn(SHIPPED_BODY, STUB)


class Fixtures(unittest.TestCase):
    def test_stream_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "stream.json").read_text(encoding="utf-8"))
        self.assertEqual([data["reply"], data["cuts"], data["early"], data["practice"], list(data["practice"])], [REPLY, CUTS, 3, {name: [list(read) for read in stream] for name, stream in starter.STREAMS.items()}, list(starter.STREAMS)])

    def test_decoding_fixture_is_what_python_makes_of_240_seeded_streams(self):
        cases = json.loads((FIXTURES / "decoding.json").read_text(encoding="utf-8"))
        for case in cases:
            reads = [bytes(read) for read in case["reads"]]
            reason = raised(decoded_in_step, reads)
            self.assertEqual([case["alone"], case["step"], case["relayed"]], [decoded_alone(reads), decoded_in_step(reads) if reason is None else f"UnicodeDecodeError: {reason}", practice_answer.relayed(reads)])
        reasons = [case["step"] for case in cases if isinstance(case["step"], str)]
        self.assertEqual([len(cases), len(reasons), sorted(set(reasons)), sum(1 for case in cases if MARK in "".join(case["alone"])) > 100, sum(1 for case in cases if len(case["reads"]) > 2) > 100,
                          sum(1 for case in cases if not isinstance(case["step"], str) and MARK in "".join(case["alone"])) > 5, max(len(read) for case in cases for read in case["reads"]) <= 40],
                         [240, 107, ["UnicodeDecodeError: invalid continuation byte", "UnicodeDecodeError: invalid start byte", "UnicodeDecodeError: unexpected end of data"], True, True, True, True],
                         "240 streams, of which 107 cannot be decoded in step, for each of the three reasons; the port of the figure is held against every one")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        reads = trace["reads"]
        self.assertEqual([trace["reply"], bytes(trace["bytes"]), trace["cuts"], len(trace["characters"]), trace["characters"][26], trace["characters"][34], "".join(one[0] for one in trace["characters"]), [(read["start"], read["end"]) for read in reads],
                          [read["alone"] for read in reads], [read["marks"] for read in reads], [read["step"] for read in reads], [read["kept"] for read in reads], trace["shipped"], trace["rule"], trace["early"],
                          {name: (one["shipped"], one["answer"]) for name, one in trace["practice"].items()}],
                         [REPLY, REPLY.encode("utf-8"), CUTS, 37, ["\u20ac", 26, 29], ["\u00ea", 36, 38], REPLY, [(0, 10), (10, 27), (27, 37), (37, 40)], ["Votre remb", "oursement de 12 \ufffd", "\ufffd\ufffd est pr\ufffd", "\ufffdt."], [0, 1, 3, 1],
                          ["Votre remb", "oursement de 12 ", "\u20ac est pr", "\u00eat."], [0, 1, 1, 0], {"text": "Votre remboursement de 12 \ufffd\ufffd\ufffd est pr\ufffd\ufffdt.", "marks": 5}, {"text": REPLY, "marks": 0, "same": True},
                          {"reads": 3, "result": "UnicodeDecodeError: unexpected end of data"},
                          {"cut": (["re", "\u00e7u envoy", "\u00e9"], ["re", "\u00e7u envoy", "\u00e9", ""]), "bad byte": ("UnicodeDecodeError: invalid start byte", ["re\u00e7u \ufffd", "envoy\u00e9", ""]),
                           "ends early": ("UnicodeDecodeError: unexpected end of data", ["re\u00e7u envoy", "\ufffd"])}])


if __name__ == "__main__":
    unittest.main()
