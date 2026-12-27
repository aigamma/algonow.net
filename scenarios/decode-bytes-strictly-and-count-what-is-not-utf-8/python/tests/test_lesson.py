"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every decoded record is
compared with one made another way, with UTF-8 checked by hand against its
rules and Windows-1252 read from its table (lesson_support.py). The
measurement of what shipped on seeded records lives beside this file in
test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, decode_another_way, expected, ignoring_another_way, run_alone, run_source_alone
from strict_decode import practice_answer, starter
from strict_decode.solution import ENCODINGS, RECORDS, decode, ignoring

CAFE, NAIVE, EURO = "caf\u00e9", "na\u00efve", "\u20ac"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))
        self.assertTrue(expected("expected-output.txt").isascii(), "the output is plain ASCII, so it prints the same on every console")

    def test_the_lesson_input_is_seven_records_as_bytes(self):
        self.assertEqual([len(RECORDS), [type(data) for data in RECORDS] == [bytes] * 7, [len(data) for data in RECORDS], ENCODINGS, [data.isascii() for data in RECORDS]],
                         [7, True, [20, 25, 30, 20, 24, 22, 15], ("utf-8", "cp1252"), [True, False, False, False, False, False, False]], "one record is plain ASCII, and six hold a byte from 0x80 on")
        self.assertEqual([RECORDS[1].count(b"\xc3\xa9"), RECORDS[4].count(b"\xe9"), RECORDS[3][:3], RECORDS[5][12:13], RECORDS[6][7]], [1, 1, b"\xe2\x82\xac", b"\x80", 0x81],
                         "the same word, written with two bytes for its accented letter in one record and with one byte in another")

    def test_bytes_are_not_text_until_they_are_decoded(self):
        self.assertEqual([len(b"caf\xc3\xa9"), len(CAFE), b"abc"[0], b"abc" == "abc", CAFE.encode("utf-8"), CAFE.encode("cp1252"), b"caf\xc3\xa9".decode("utf-8") == b"caf\xe9".decode("cp1252"), ascii(CAFE), ascii(EURO), ascii("plain")],
                         [5, 4, 97, False, b"caf\xc3\xa9", b"caf\xe9", True, "'caf\\xe9'", "'\\u20ac'", "'plain'"], "five bytes and four characters; a byte is a number; and ascii() writes a character outside plain letters by its number")
        self.assertEqual([b"caf\xe9".decode("utf-8", errors="ignore"), b"caf\xe9".decode("utf-8", errors="replace"), b"caf\xe9".decode("latin-1"), issubclass(UnicodeDecodeError, ValueError)], ["caf", "caf\ufffd", CAFE, True])
        with self.assertRaises(UnicodeDecodeError):
            b"caf\xe9".decode("utf-8")
        tried = []
        for encoding in ("utf-8", "cp1252"):
            try:
                tried.append(b"caf\xe9".decode(encoding))
            except UnicodeDecodeError:
                pass
        counts = {"utf-8": 0, None: 0}
        counts[None] += 1
        self.assertEqual([tried, counts, all(bytes([byte]).decode("latin-1") == chr(byte) for byte in range(256))], [[CAFE], {"utf-8": 0, None: 1}, True], "pass does nothing, so the loop goes on; None can be a key; and latin-1 reads every byte, right or not")

    def test_what_shipped_drops_every_byte_that_is_not_utf_8(self):
        self.assertEqual([ignoring(data) for data in RECORDS], ["the invoice is wrong", f"{CAFE} order not delivered", f"{NAIVE} question about the plan", f"{EURO} 20 refund please", "caf order not delivered", "price is 20  too high", "broken  record"])
        self.assertEqual([len(data) - len(ignoring(data).encode("utf-8")) for data in RECORDS], [0, 0, 0, 0, 1, 1, 1], "one byte is dropped from each of the last three records, and nothing says so")
        for data in RECORDS + [b"", b"\xff\xfe", b"caf\xc3", b"\xe2\x82", b"a\x80b\x81c"]:
            self.assertEqual(ignoring(data), ignoring_another_way(data), data)

    def test_decode_reads_a_record_with_the_first_encoding_that_fits(self):
        self.assertEqual([decode(data) for data in RECORDS], [("the invoice is wrong", "utf-8"), (f"{CAFE} order not delivered", "utf-8"), (f"{NAIVE} question about the plan", "utf-8"), (f"{EURO} 20 refund please", "utf-8"),
                                                              (f"{CAFE} order not delivered", "cp1252"), (f"price is 20 {EURO} too high", "cp1252"), (None, None)])
        self.assertEqual(decode(RECORDS[1])[0], decode(RECORDS[4])[0], "the two ways to write the word give the same text")
        for data in RECORDS + [b"", b"plain", b"\xff\xfe", b"caf\xc3", b"\x80\x81"]:
            self.assertEqual(decode(data), decode_another_way(data), data)

    def test_a_record_is_read_whole_with_one_encoding_and_never_in_parts(self):
        mixed = b"caf\xc3\xa9 and caf\xe9"
        self.assertEqual([decode(mixed), ignoring(mixed)], [("caf\u00c3\u00a9 and caf\u00e9", "cp1252"), f"{CAFE} and caf"], "a record that holds both ways of writing is no UTF-8 as a whole, so all of it is read as Windows-1252")

    def test_utf_8_is_tried_first_because_it_refuses_what_is_not_utf_8(self):
        self.assertEqual([RECORDS[1].decode("cp1252"), RECORDS[3].decode("cp1252"), ENCODINGS[0]], ["caf\u00c3\u00a9 order not delivered", "\u00e2\u201a\u00ac 20 refund please", "utf-8"],
                         "read as Windows-1252, the UTF-8 records come out with two or three wrong signs for each letter, and no error")
        accepted = 0
        for byte in range(0x80, 0x100):
            try:
                bytes([byte]).decode("cp1252")
                accepted += 1
            except UnicodeDecodeError:
                pass
        refused = sum(1 for byte in range(0x80, 0x100) if decode_another_way(bytes([byte]))[1] != "utf-8")
        self.assertEqual([accepted, refused], [123, 128], "Windows-1252 reads 123 of the 128 bytes from 0x80 on, and UTF-8 reads none of them when it stands alone")

    def test_a_record_that_fits_neither_is_set_aside(self):
        self.assertEqual([decode(bytes([byte])) for byte in (0x81, 0x8D, 0x8F, 0x90, 0x9D)], [(None, None)] * 5, "the five bytes that Windows-1252 leaves undefined")
        self.assertEqual([decode(b"broken \x81 record"), decode(b"\x9d"), decode(b"\x80")], [(None, None), (None, None), (EURO, "cp1252")])
        self.assertEqual(RECORDS[6], b"broken \x81 record", "the bytes of a record that is set aside are still there for someone to look at")

    def test_as_shipped_three_bytes_are_dropped_and_by_the_rule_none(self):
        dropped = sum(len(data) - len(ignoring(data).encode("utf-8")) for data in RECORDS)
        encodings = [decode(data)[1] for data in RECORDS]
        self.assertEqual([dropped, encodings.count("utf-8"), encodings.count("cp1252"), encodings.count(None)], [3, 4, 2, 1])
        for data in RECORDS:
            text, encoding = decode(data)
            if text is not None:
                self.assertEqual(text.encode(encoding), data, "a record that is read can be written back to the very same bytes")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["7 records as bytes, read as shipped and by the rule", ["as", "shipped", "read", "as", "by", "the", "rule"], 15, "OK"])
        for row, data in zip(lines[3:10], RECORDS):
            text, encoding = decode_another_way(data)
            right = f"{'neither':<9}set aside, with its {len(data)} bytes" if text is None else f"{encoding:<9}{ascii(text)}"
            self.assertEqual(row, f"{ascii(ignoring_another_way(data)):<36}{right}")
        self.assertEqual(lines[11:13], ["as shipped: 3 bytes dropped without a word", "by the rule: 4 records read as utf-8, 2 as cp1252, and 1 set aside"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([decode(b"caf\xc3"), decode(b"caf\xc3\xa9 \xa9")], [("caf\u00c3", "cp1252"), ("caf\u00c3\u00a9 \u00a9", "cp1252")], "a UTF-8 record that was cut in the middle of a character, or has one bad byte, passes as Windows-1252 with wrong signs")
        self.assertEqual([decode(b"plain text from the old helpdesk"), b"\x80".decode("cp1252"), b"\x80".decode("latin-1")], [("plain text from the old helpdesk", "utf-8"), EURO, "\x80"],
                         "a plain record of the old helpdesk counts as utf-8, which is harmless; and which second encoding is the right one has to be known: the same byte is a euro sign in one and a control sign in another")

    def test_inputs_are_not_modified(self):
        before = list(RECORDS)
        for data in RECORDS:
            ignoring(data)
            text, encoding = decode(data)
            self.assertTrue(text is None or type(text) is str)
        self.assertEqual([RECORDS, len(before)], [before, 7])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its text_of replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def text_of(data):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a mark at the start is skipped: 'id-1'; got '\\ufeffid-1'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.text_of(data).split()[0] in starter.KNOWN for data in starter.RECORDS], [False, True, True, False], "as shipped the first id of the file begins with an invisible sign and is not known, like the id of another team")

    def test_starter_check_catches_a_version_that_cuts_the_first_sign_off_every_record(self):
        body = '''def text_of(data):
    return data.decode("utf-8")[1:]'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a record without a mark keeps its first sign: 'id-2'; got 'd-2'")

    def test_starter_check_catches_a_version_that_takes_every_mark_out(self):
        body = '''def text_of(data):
    return data.decode("utf-8").replace("\\ufeff", "")'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a mark that is not at the start stays; got 'id-3  mark'")

    def test_starter_check_catches_a_version_that_strips_the_three_bytes_as_a_set(self):
        body = '''def text_of(data):
    return data.lstrip(b"\\xef\\xbb\\xbf").decode("utf-8")'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a character that begins with the byte EF is no mark; got 'an error'")
        self.assertEqual(b"\xef\xbc\x81 urgent".lstrip(b"\xef\xbb\xbf"), b"\xbc\x81 urgent", "lstrip takes any of the three bytes off the start, so it breaks the character that follows")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def text_of(data):
    return data.removeprefix(b"\\xef\\xbb\\xbf").decode("utf-8")'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_skips_one_mark_at_the_start_and_nothing_else(self):
        text_of = practice_answer.text_of
        self.assertEqual([text_of(b"\xef\xbb\xbfid-1"), text_of(b"id-2"), text_of(b"id-3 \xef\xbb\xbf mark"), text_of(b"\xef\xbc\x81 urgent"), text_of(b"\xef\xbb\xbf\xef\xbb\xbfid-4"), text_of(b""), text_of(b"\xef\xbb\xbf")],
                         ["id-1", "id-2", "id-3 \ufeff mark", "\uff01 urgent", "\ufeffid-4", "", ""], "one mark at the start is skipped; a second one, or one in the middle, is text")
        self.assertEqual([[text_of(data).split()[0] for data in practice_answer.RECORDS], practice_answer.RECORDS == starter.RECORDS, practice_answer.KNOWN, practice_answer.RECORDS[0][:3]], [["id-1001", "id-1002", "id-1003", "id-9001"], True, {"id-1001", "id-1002", "id-1003"}, b"\xef\xbb\xbf"])
        for data in RECORDS[:4]:
            self.assertEqual(text_of(data), decode(data)[0], "a UTF-8 record without a mark is read as the worked example reads it")
        with self.assertRaises(UnicodeDecodeError):
            text_of(b"caf\xe9")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def text_of(data):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn('    return data.decode("utf-8")\n', source)
        self.assertTrue(answer.isascii() and source.isascii(), "the bytes outside plain ASCII are written with escapes")


def probes(count=60, seed=10600):
    """Seeded byte strings for the port of the functions to JavaScript: short
    runs of plain letters with bytes from 0x80 on among them, some of them
    pieces of UTF-8 and some not."""
    rng = random.Random(seed)
    pieces = [b"a", b"b ", b"\xc3\xa9", b"\xe2\x82\xac", b"\xf0\x9f\x98\x80", b"\xe9", b"\x80", b"\x81", b"\xc3", b"\xe2\x82", b"\xa9", b"\xed\xa0\x80", b"\xc0\xaf", b"\xf4\x90\x80\x80", b"\x9d", b"z"]
    return [b"".join(rng.choice(pieces) for _ in range(rng.randint(1, 6))) for _ in range(count)]


def derive_trace():
    """Everything the animation shows, from the real functions: each record
    with its bytes, its text as shipped, its text and its encoding by the
    rule, and the bytes that were dropped; the totals; the same for seeded
    byte strings, to hold the port to Python; and the practice variation."""
    rows = []
    for data in RECORDS:
        text, encoding = decode(data)
        rows.append({"hex": data.hex(), "shipped": ignoring(data), "text": text, "encoding": encoding, "dropped": len(data) - len(ignoring(data).encode("utf-8"))})
    checks = []
    for data in probes():
        text, encoding = decode(data)
        checks.append([data.hex(), ignoring(data), text, encoding])
    return {"encodings": list(ENCODINGS), "rows": rows, "dropped": sum(row["dropped"] for row in rows), "counts": [sum(1 for row in rows if row["encoding"] == encoding) for encoding in ("utf-8", "cp1252", None)], "probes": checks,
            "practice": {"rows": [[data.hex(), starter.text_of(data), practice_answer.text_of(data)] for data in practice_answer.RECORDS],
                         "known": sum(1 for data in practice_answer.RECORDS if practice_answer.text_of(data).split()[0] in practice_answer.KNOWN),
                         "knownShipped": sum(1 for data in starter.RECORDS if starter.text_of(data).split()[0] in starter.KNOWN)}}


class AnimationFixtures(unittest.TestCase):
    def test_records_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"records": [record.hex() for record in RECORDS], "encodings": list(ENCODINGS), "probes": [probe.hex() for probe in probes()],
                                "practice": {"records": [record.hex() for record in practice_answer.RECORDS], "known": sorted(practice_answer.KNOWN)}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["encoding"] for row in trace["rows"]], [row["dropped"] for row in trace["rows"]], trace["dropped"], trace["counts"], len(trace["probes"]), [check[3] for check in trace["probes"]].count(None) > 5, trace["practice"]["known"], trace["practice"]["knownShipped"]],
                         [["utf-8", "utf-8", "utf-8", "utf-8", "cp1252", "cp1252", None], [0, 0, 0, 0, 1, 1, 1], 3, [4, 2, 1], 60, True, 3, 2])
        self.assertTrue((FIXTURES / "expected-trace.json").read_text(encoding="utf-8").isascii(), "the fixture is plain ASCII: every other character is written by its number")


if __name__ == "__main__":
    unittest.main()
