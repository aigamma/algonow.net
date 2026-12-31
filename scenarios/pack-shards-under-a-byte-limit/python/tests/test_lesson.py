"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the shards have to be whole
lines, within the limit, and together exactly the lines of the records, in
order, and the grouping is compared with a packer written another way, which
sees only sizes (lesson_support.py). The last pin the page's animation,
its further inputs and the limits of what it can draw. The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import hashlib
import json
import math
import re
import unicodedata
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, groups_by_size, run_alone, run_source_alone
from shard_packing import practice_answer
from shard_packing.solution import LIMIT, RECORDS, ids_in, line_of, pack, pack_shipped

IDS = [record["id"] for record in RECORDS]


def utf8(text):
    """The number of bytes of a text in UTF-8."""
    return len(text.encode("utf-8"))


def sizes_of(records):
    return [utf8(line_of(record)) for record in records]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))
        self.assertTrue(result.stdout.isascii(), "the output is plain letters and digits, whatever the terminal can show")

    def test_the_lesson_input_is_nine_tickets_in_several_languages(self):
        self.assertEqual((IDS, LIMIT), (["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"], 150))
        for record in RECORDS:
            self.assertEqual(sorted(record), ["id", "text"])
        # How many bytes each text has beyond its characters: none for English, some for accents, most for Japanese.
        self.assertEqual([utf8(record["text"]) - len(record["text"]) for record in RECORDS], [0, 3, 2, 36, 0, 0, 4, 28, 3])
        self.assertEqual([record["id"] for record in RECORDS if record["text"].isascii()], ["t1", "t5", "t6"])

    def test_a_character_is_one_to_four_bytes_in_utf8(self):
        self.assertEqual([utf8(character) for character in ("a", "é", "ü", "¿", "返", "カ", "。", "\U0001f64f")], [1, 2, 2, 2, 3, 3, 3, 4])
        self.assertEqual([len(character) for character in ("a", "é", "返", "\U0001f64f")], [1, 1, 1, 1], "and each of them is one character to len")
        self.assertEqual(RECORDS[8]["text"][-1], "\U0001f64f")
        self.assertEqual((len("返金"), len("返金".encode("utf-8")), len("返金".encode("utf-16-le"))), (2, 6, 4), "the number of bytes depends on the encoding")
        with self.assertRaises(TypeError):
            b"abc" + "abc"

    def test_every_line_is_one_record_as_json_with_one_newline_at_its_end(self):
        self.assertEqual(line_of(RECORDS[0]), '{"id": "t1", "text": "Refund for order 1182, please."}\n')
        self.assertEqual([(len(line_of(record)), utf8(line_of(record))) for record in RECORDS],
                         [(55, 55), (63, 66), (67, 69), (47, 83), (53, 53), (158, 158), (59, 63), (39, 67), (49, 52)])
        for record in RECORDS:
            line = line_of(record)
            self.assertEqual((line.count("\n"), line[-1]), (1, "\n"))
            self.assertEqual(json.loads(line), record)
            self.assertEqual(json.loads(line.encode("utf-8")), record, "json.loads reads bytes as well")
        self.assertEqual(line_of({"text": "a", "id": "t"}), line_of({"id": "t", "text": "a"}), "the keys are sorted, so the same record is always the same line")
        tricky = {"id": "x", "text": 'two\nlines, a "quote", and a tab\t'}
        self.assertEqual(line_of(tricky).count("\n"), 1, "a newline inside a text is escaped, so a record is never two lines")
        self.assertEqual(json.loads(line_of(tricky)), tricky)

    def test_no_shard_is_over_the_limit_and_every_shard_is_whole_lines(self):
        shards, too_big = pack(RECORDS, LIMIT)
        self.assertEqual([len(shard) for shard in shards], [121, 69, 136, 130, 52])
        self.assertEqual([ids_in(shard) for shard in shards], [["t1", "t2"], ["t3"], ["t4", "t5"], ["t7", "t8"], ["t9"]])
        self.assertEqual(too_big, ["t6"])
        for shard in shards:
            self.assertIsInstance(shard, bytes)
            self.assertLessEqual(len(shard), LIMIT)
            self.assertTrue(shard.endswith(b"\n"))
            for line in shard.splitlines():
                self.assertIn(json.loads(line), RECORDS)

    def test_the_shards_together_are_exactly_the_lines_that_fit_in_their_order(self):
        for limit in (60, 100, 150, 158, 200, 1000):
            shards, too_big = pack(RECORDS, limit)
            fitting = [record for record in RECORDS if utf8(line_of(record)) <= limit]
            self.assertEqual(b"".join(shards), "".join(line_of(record) for record in fitting).encode("utf-8"), limit)
            self.assertEqual(too_big, [record["id"] for record in RECORDS if utf8(line_of(record)) > limit], limit)
            packed = [name for shard in shards for name in ids_in(shard)]
            self.assertEqual(sorted(packed + too_big), sorted(IDS), "every record is in one shard or reported, and none twice")

    def test_a_new_shard_starts_only_when_the_next_line_would_not_fit(self):
        for limit in (60, 100, 150, 158, 200, 1000):
            shards, too_big = pack(RECORDS, limit)
            for shard, following in zip(shards, shards[1:]):
                first = following.splitlines(keepends=True)[0]
                self.assertGreater(len(shard) + len(first), limit, "the first line of the next shard did not fit in this one")
            groups, apart = groups_by_size(sizes_of(RECORDS), limit)
            self.assertEqual([ids_in(shard) for shard in shards], [[IDS[index] for index in group] for group in groups], limit)
            self.assertEqual(too_big, [IDS[index] for index in apart])

    def test_a_line_of_exactly_the_limit_fits_and_one_byte_more_does_not(self):
        self.assertEqual(pack(RECORDS, 158)[1], [], "the line of t6 has 158 bytes")
        self.assertEqual(pack(RECORDS, 157)[1], ["t6"])
        self.assertIn(["t6"], [ids_in(shard) for shard in pack(RECORDS, 158)[0]])
        record = {"id": "a", "text": "x" * 10}
        size = utf8(line_of(record))
        self.assertEqual(size, 34)
        self.assertEqual([len(shard) for shard in pack([record, record], 2 * size)[0]], [68], "two lines that are the limit together share a shard")
        self.assertEqual([len(shard) for shard in pack([record, record], 2 * size - 1)[0]], [34, 34])

    def test_a_record_that_is_too_big_is_reported_and_is_in_no_shard(self):
        shards, too_big = pack(RECORDS, LIMIT)
        self.assertEqual(too_big, ["t6"])
        self.assertNotIn(b'"t6"', b"".join(shards))
        self.assertEqual(utf8(line_of(RECORDS[5])), 158)
        everything, nothing = pack(RECORDS, 10)
        self.assertEqual((everything, nothing), ([], IDS), "below the size of every line there are no shards, and every record is reported")
        self.assertEqual(pack([RECORDS[5], RECORDS[0], RECORDS[5]], LIMIT)[1], ["t6", "t6"])
        self.assertEqual([ids_in(shard) for shard in pack([RECORDS[5], RECORDS[0], RECORDS[5]], LIMIT)[0]], [["t1"]], "no empty shard is left where a record was too big")

    def test_what_shipped_puts_three_of_five_shards_over_the_limit(self):
        shipped = pack_shipped(RECORDS, LIMIT)
        self.assertEqual([(ids_in(text.encode("utf-8")), len(text), utf8(text)) for text in shipped],
                         [(["t1", "t2"], 118, 121), (["t3", "t4"], 114, 152), (["t5"], 53, 53), (["t6"], 158, 158), (["t7", "t8", "t9"], 147, 182)])
        self.assertEqual(sum(utf8(text) > LIMIT for text in shipped), 3)
        self.assertEqual([len(text) <= LIMIT for text in shipped], [True, True, True, False, True], "in characters, only the record that is too big by itself is over")
        self.assertEqual("".join(shipped), "".join(line_of(record) for record in RECORDS), "it loses nothing: it measures wrongly")
        self.assertEqual(max(utf8(text) for text in shipped), 182)
        self.assertEqual(pack_shipped([RECORDS[5], RECORDS[0]], LIMIT), [line_of(RECORDS[5]), line_of(RECORDS[0])],
                         "a record that is too big gets a shard to itself as shipped, and no empty shard is made before it")

    def test_for_plain_english_text_the_two_packers_agree(self):
        english = [record for record in RECORDS if record["text"].isascii() and record["id"] != "t6"]
        self.assertEqual([record["id"] for record in english], ["t1", "t5"])
        more = english + [{"id": "e3", "text": "Card declined twice."}, {"id": "e4", "text": "Invoice 77 is missing."}, {"id": "e5", "text": "Cancel my plan."}]
        for limit in (60, 110, 150, 400):
            self.assertEqual([text.encode("utf-8") for text in pack_shipped(more, limit)], pack(more, limit)[0], limit)

    def test_no_records_no_shards_and_one_large_limit_one_shard(self):
        self.assertEqual((pack([], LIMIT), pack_shipped([], LIMIT)), (([], []), []))
        shards, too_big = pack(RECORDS, 100000)
        self.assertEqual(([len(shard) for shard in shards], too_big), ([sum(sizes_of(RECORDS))], []))
        self.assertEqual(sum(sizes_of(RECORDS)), 666)
        self.assertEqual(ids_in(shards[0]), IDS)

    def test_a_shard_is_split_as_bytes_because_text_has_more_line_ends_than_json_escapes(self):
        for character in ("\u2028", "\u2029", "\u0085"):
            record = {"id": "s", "text": f"before{character}after"}
            line = line_of(record)
            self.assertIn(character, line, "json.dumps leaves this character as it is")
            self.assertEqual(len(line.splitlines()), 2, "and str.splitlines cuts a line of text there")
            self.assertEqual(len(line.encode("utf-8").splitlines()), 1, "bytes.splitlines does not")
            shards, too_big = pack([record, RECORDS[0]], LIMIT)
            self.assertEqual(ids_in(shards[0]), ["s", "t1"])
            self.assertEqual(json.loads(shards[0].splitlines()[0]), record)
        self.assertEqual(b"one\ntwo\n".count(b"\n"), 2)

    def test_escaping_everything_makes_characters_and_bytes_the_same_and_the_lines_longer(self):
        escaped = [json.dumps(record, sort_keys=True) + "\n" for record in RECORDS]
        self.assertEqual([utf8(line) for line in escaped], [55, 78, 77, 137, 53, 158, 79, 109, 60])
        for line in escaped:
            self.assertTrue(line.isascii())
            self.assertEqual(len(line), utf8(line))
        self.assertEqual((utf8(line_of(RECORDS[3])), utf8(escaped[3])), (83, 137), "the Japanese ticket: 3 bytes for a character as it is, 6 when it is escaped")
        self.assertEqual([json.loads(line) for line in escaped], RECORDS, "both ways of writing read back as the same records")
        self.assertEqual((json.dumps("é"), json.dumps("返"), len(json.dumps("\U0001f64f")) - 2), ('"\\u00e9"', '"\\u8fd4"', 12),
                         "an escape is six plain characters, and an emoji needs two of them")

    def test_inputs_are_not_modified_and_every_call_returns_new_lists(self):
        records = copy.deepcopy(RECORDS)
        first, second = pack(RECORDS, LIMIT), pack(RECORDS, LIMIT)
        self.assertEqual(first, second)
        self.assertIsNot(first[0], second[0])
        self.assertIsNot(first[1], second[1])
        pack_shipped(RECORDS, LIMIT)
        practice_answer.manifest(first[0])
        self.assertEqual(RECORDS, records)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its manifest replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def manifest(shards):")
        end = starter.index("def column(entries, key):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, name='f"shard-{number:03d}.jsonl"', records='shard.count(b"\\n")', size="len(shard)", checksum="hashlib.sha256(shard).hexdigest()"):
        """A manifest with one of its four values written another way."""
        return f'''def manifest(shards):
    entries = []
    for number, shard in enumerate(shards):
        entries.append({{"name": {name}, "records": {records}, "bytes": {size}, "sha256": {checksum}}})
    return entries'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the manifest has one entry for each of the 5 shards; got 0 entries\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_returns_after_the_first_shard(self):
        early = '''def manifest(shards):
    entries = []
    for number, shard in enumerate(shards):
        entries.append({"name": f"shard-{number:03d}.jsonl", "records": shard.count(b"\\n"), "bytes": len(shard), "sha256": hashlib.sha256(shard).hexdigest()})
        return entries'''
        self.assertEqual(self.first_line_of(early), "NOT OK: the manifest has one entry for each of the 5 shards; got 1 entries")

    def test_starter_check_catches_names_without_three_digits_or_counted_from_one(self):
        self.assertEqual(self.first_line_of(self.version(name='f"shard-{number}.jsonl"')),
                         "NOT OK: the names are shard-000.jsonl to shard-004.jsonl, in the order of the shards; got: shard-0.jsonl shard-1.jsonl shard-2.jsonl shard-3.jsonl shard-4.jsonl")
        self.assertTrue(self.first_line_of(self.version(name='f"shard-{number + 1:03d}.jsonl"')).endswith("got: shard-001.jsonl shard-002.jsonl shard-003.jsonl shard-004.jsonl shard-005.jsonl"))

    def test_starter_check_catches_a_size_in_characters(self):
        self.assertEqual(self.first_line_of(self.version(size='len(shard.decode("utf-8"))')),
                         "NOT OK: the shards have 2 1 2 2 1 records and 121 69 136 130 52 bytes; got: 2 1 2 2 1 records and 118 67 100 98 49 bytes")

    def test_starter_check_catches_a_count_of_records_that_takes_the_newline_for_a_separator(self):
        self.assertEqual(self.first_line_of(self.version(records='shard.count(b"\\n") + 1')),
                         "NOT OK: the shards have 2 1 2 2 1 records and 121 69 136 130 52 bytes; got: 3 2 3 3 2 records and 121 69 136 130 52 bytes")

    def test_starter_check_catches_a_checksum_that_is_cut_short_or_of_the_wrong_thing(self):
        short = self.first_line_of(self.version(checksum="hashlib.sha256(shard).hexdigest()[:12]"))
        self.assertEqual(short, "NOT OK: the checksum of shard-000.jsonl is the SHA-256 of its bytes, as 64 characters of text; got: d3b76028451d")
        of_name = self.first_line_of(self.version(checksum='hashlib.sha256(f"shard-{number:03d}.jsonl".encode("utf-8")).hexdigest()'))
        self.assertTrue(of_name.startswith("NOT OK: the checksum of shard-000.jsonl is the SHA-256 of its bytes"))
        other = self.first_line_of(self.version(checksum="hashlib.md5(shard).hexdigest()"))
        self.assertTrue(other.startswith("NOT OK: the checksum of shard-000.jsonl is the SHA-256 of its bytes"))
        same = self.first_line_of(self.version(checksum="hashlib.sha256(shards[0]).hexdigest()"))
        self.assertTrue(same.startswith("NOT OK: the checksum of shard-001.jsonl is the SHA-256 of its bytes"), "the checksum of the first shard for every shard")

    def test_a_version_that_counts_lines_and_feeds_the_hash_in_two_steps_also_prints_the_expected_output(self):
        other = '''def manifest(shards):
    entries = []
    number = 0
    for shard in shards:
        digest = hashlib.sha256()
        digest.update(shard)
        entries.append({"name": "shard-" + str(number).zfill(3) + ".jsonl", "records": len(shard.splitlines()),
                        "bytes": len(shard), "sha256": digest.hexdigest()})
        number += 1
    return entries'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_describes_every_shard_by_name_records_bytes_and_checksum(self):
        shards, too_big = practice_answer.pack(practice_answer.RECORDS, practice_answer.LIMIT)
        self.assertEqual(shards, pack(RECORDS, LIMIT)[0], "the practice file packs as the worked example does")
        same = {"id": "a", "text": "x" * 10}
        for records, limit in ((RECORDS, 10), (RECORDS, 60), (RECORDS, 157), (RECORDS, 158), (RECORDS, 1000), ([same, same], 68), ([same, same], 67), ([], 150)):
            self.assertEqual(practice_answer.pack(records, limit), pack(records, limit), limit)
        self.assertEqual(practice_answer.line_of({"text": "é", "id": "k"}), '{"id": "k", "text": "é"}\n')
        entries = practice_answer.manifest(shards)
        self.assertEqual([sorted(entry) for entry in entries], [["bytes", "name", "records", "sha256"]] * 5)
        self.assertEqual([entry["name"] for entry in entries], [f"shard-00{number}.jsonl" for number in range(5)])
        self.assertEqual([(entry["records"], entry["bytes"]) for entry in entries], [(2, 121), (1, 69), (2, 136), (2, 130), (1, 52)])
        self.assertEqual(sum(entry["records"] for entry in entries) + len(too_big), len(RECORDS))
        for entry, shard in zip(entries, shards):
            self.assertEqual(entry["sha256"], hashlib.sha256(shard).hexdigest())
            self.assertEqual((len(entry["sha256"]), entry["sha256"].lower(), entry["sha256"].isalnum()), (64, entry["sha256"], True))
            self.assertEqual(entry["records"], len(ids_in(shard)))
        self.assertEqual(entries[0]["sha256"], "d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196")
        self.assertEqual(len({entry["sha256"] for entry in entries}), 5)
        self.assertEqual(practice_answer.manifest([]), [])
        self.assertEqual(practice_answer.manifest([b"", b"abc"]), [
            {"name": "shard-000.jsonl", "records": 0, "bytes": 0, "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"},
            {"name": "shard-001.jsonl", "records": 0, "bytes": 3, "sha256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"}],
            "the two published test values of SHA-256, for no bytes and for abc")
        self.assertEqual(practice_answer.manifest([b"x\n"] * 1001)[1000]["name"], "shard-1000.jsonl", "three digits at least, and more when they are needed")
        names = [entry["name"] for entry in practice_answer.manifest([b"x\n"] * 11)]
        self.assertEqual(sorted(names), names, "with three digits the names sort as text in the order of the shards")
        self.assertEqual(sorted(["shard-9.jsonl", "shard-10.jsonl"]), ["shard-10.jsonl", "shard-9.jsonl"], "without them, shard 10 comes before shard 9")

    def test_a_changed_digit_keeps_the_size_and_the_count_and_changes_the_checksum(self):
        shards, _ = pack(RECORDS, LIMIT)
        changed = shards[2].replace(b"3310", b"3311")
        self.assertNotEqual(changed, shards[2])
        self.assertEqual(sum(one != other for one, other in zip(changed, shards[2])), 1, "one byte differs")
        before, after = practice_answer.manifest([shards[2]])[0], practice_answer.manifest([changed])[0]
        self.assertEqual((after["records"], after["bytes"]), (before["records"], before["bytes"]))
        self.assertEqual((before["sha256"][:12], after["sha256"][:12]), ("24f056260cc0", "174362d4a970"))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import hashlib"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def manifest(shards):"))
        self.assertEqual(segment(answer, "def column(entries, key):"), segment(starter, "def column(entries, key):"))
        self.assertEqual(segment(starter, "LIMIT = 150", "def pack(records, limit):"), segment(text, "LIMIT = 150", "def pack_shipped("),
                         "the practice has the limit, the records, and line_of of the worked example")
        self.assertEqual(segment(starter, "def pack(records, limit):", "def manifest(shards):"), segment(text, "def pack(records, limit):", "def ids_in(shard):"), "and its pack, unchanged")


def described(shard, limit=LIMIT):
    """One shard as the animation shows it."""
    return {"ids": ids_in(shard), "chars": len(shard.decode("utf-8")), "bytes": len(shard), "over": len(shard) > limit}


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the size of
    every line in characters and in bytes, the shards as shipped and the
    shards measured in bytes, the record that is too big, how many shards
    are over the limit, and the manifest of the practice variation. Of the
    lesson's own limit and records, or of any input of the same fields."""
    limit, records = (LIMIT, RECORDS) if data is None else (data["limit"], data["records"])
    shipped = [described(text.encode("utf-8"), limit) for text in pack_shipped(records, limit)]
    shards, too_big = pack(records, limit)
    packed = [described(shard, limit) for shard in shards]
    return {
        "limit": limit,
        "lines": [{"id": record["id"], "chars": len(line_of(record)), "bytes": utf8(line_of(record))} for record in records],
        "shipped": shipped,
        "packed": packed,
        "tooBig": too_big,
        "over": {"shipped": sum(shard["over"] for shard in shipped), "packed": sum(shard["over"] for shard in packed)},
        "manifest": [{"name": entry["name"], "records": entry["records"], "bytes": entry["bytes"], "sha256": entry["sha256"][:12]}
                     for entry in practice_answer.manifest(shards)],
    }


def figure_trace(data):
    """The trace the figure draws of an input: derive_trace's, with the start of
    each checksum read from the digests the input carries, as the figure cannot
    work a checksum out in step with its drawing."""
    trace = derive_trace(data)
    for entry, digest in zip(trace["manifest"], data["digests"]):
        entry["sha256"] = digest[:12]
    return trace


# The limits of the figure (shardPackingModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any records whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these records cannot be drawn truthfully: "
FIELDS = ["limit", "records", "digests"]
MOST_LIMIT = 173
MOST_BYTES = 184
MOST_BIG = 174
MOST_ID = 20
SHARDS = 5
PACE = 60
KANA = [(0x3041, 0x3096), (0x309D, 0x309F), (0x30A1, 0x30FA), (0x30FD, 0x30FF), (0xFF66, 0xFF6F), (0xFF71, 0xFF9D)]
JAPANESE = [(0x3000, 0x30FF), (0x3400, 0x4DBF), (0x4E00, 0x9FFF), (0xFF01, 0xFF9F)]
DURATION = {"intro": 4.4, "hidden": 4.6, "shippedRest": 4.6, "bytes1": 4.6, "toobig": 4.0, "bytes2": 4.2, "totals": 4.2, "practice": 4.4}
PLAN_SHIPPED = [("intro", 1.0, 0.6), ("hidden", 0.5, 0.6), ("shippedRest", 0.4, 0.3), ("shippedRest", 1.1, 0.3), ("shippedRest", 1.9, 0.45)]
PLAN_PACKED = [("bytes1", 0.4, 0.4), ("bytes1", 1.6, 0.4), ("bytes1", 2.4, 0.5), ("bytes2", 0.5, 0.5), ("bytes2", 2.0, 0.5)]
ENTER, GROW, SETTLE, TOTAL_AT = 0.45, 0.5, 0.3, 3.8
LIMITS = ["fields", "limit", "records", "record", "id", "id twice", "text", "digests", "toobig", "shards", "first", "hidden", "japanese",
          "big", "last", "between", "after", "checksums", "timing", "layout", "slide", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "A shard may have 160 bytes. As shipped, lines are added while the characters fit: h1 and h2 make 125 characters, which are 126 bytes.",
        "h3 and h4 make 113 characters, so both go in. But a Japanese character is 3 bytes: the shard has 164 bytes, and that is over the limit.",
        "h6 has 165 characters by itself and gets a shard anyway. h7, h8 and h9 count as 129 characters, and are 168 bytes. 3 of 5 shards are over the limit.",
        "Measured in bytes, h4 does not fit after h3: 66 and 98 bytes are 164. So h3 is a shard, and h4 starts the next one.",
        "h6 has 165 bytes, more than a whole shard may have. It goes into no shard, and it is reported.",
        "h7 and h8 make 119 bytes. h9 would not fit after them, so it starts the last shard.",
        "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported.",
        "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.",
    ],
    [
        "A shard may have 140 bytes. As shipped, lines are added while the characters fit: p1 and p2 make 123 characters, which are 124 bytes.",
        "p3 and p4 make 110 characters, so both go in. But a Japanese character is 3 bytes: the shard has 149 bytes, and that is over the limit.",
        "p6 has 159 characters by itself and gets a shard anyway. p7, p8 and p9 count as 131 characters, and are 178 bytes. 3 of 5 shards are over the limit.",
        "Measured in bytes, p4 does not fit after p3: 85 and 64 bytes are 149. So p3 is a shard, and p4 starts the next one.",
        "p6 has 159 bytes, more than a whole shard may have. It goes into no shard, and it is reported.",
        "p7 and p8 make 107 bytes. p9 would not fit after them, so it starts the last shard.",
        "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported.",
        "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.",
    ],
]


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def whole(value):
    """A whole number, as JavaScript reads it from JSON: neither true nor false, 150.0 the same as 150, and no
    integer too large for a float, which JSON gives JavaScript as Infinity."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        return math.isfinite(float(value)) and float(value).is_integer()
    except OverflowError:
        return False


def count_in(text, ranges):
    """How many characters of a text lie in the ranges."""
    return sum(1 for character in text if any(low <= ord(character) <= high for low, high in ranges))


def js_number(value):
    """A number as a JavaScript template writes it: 150 for 150.0."""
    return str(int(value)) if float(value).is_integer() else repr(float(value))


def and_(words):
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def captions_of(trace):
    """The eight captions the model writes from a trace, each with its step and the seconds it lasts."""
    limit, shipped, packed, over = trace["limit"], trace["shipped"], trace["packed"], trace["over"]
    size = {line["id"]: line for line in reversed(trace["lines"])}
    hidden, last, big = shipped[1], shipped[-1], size[trace["tooBig"][0]]
    one, two = packed[1]["ids"][0], packed[2]["ids"][0]
    texts = [
        ("intro", f"A shard may have {js_number(limit)} bytes. As shipped, lines are added while the characters fit: {and_(shipped[0]['ids'])} "
                  f"make {shipped[0]['chars']} characters, which are {shipped[0]['bytes']} bytes."),
        ("hidden", f"{and_(hidden['ids'])} make {hidden['chars']} characters, so both go in. But a Japanese character is 3 bytes: the shard has "
                   f"{hidden['bytes']} bytes, and that is over the limit."),
        ("shippedRest", f"{big['id']} has {big['chars']} characters by itself and gets a shard anyway. {and_(last['ids'])} count as {last['chars']} "
                        f"characters, and are {last['bytes']} bytes. {over['shipped']} of {len(shipped)} shards are over the limit."),
        ("bytes1", f"Measured in bytes, {two} does not fit after {one}: {size[one]['bytes']} and {size[two]['bytes']} bytes are "
                   f"{size[one]['bytes'] + size[two]['bytes']}. So {one} is a shard, and {two} starts the next one."),
        ("toobig", f"{big['id']} has {big['bytes']} bytes, more than a whole shard may have. It goes into no shard, and it is reported."),
        ("bytes2", f"{and_(packed[3]['ids'])} make {packed[3]['bytes']} bytes. {packed[4]['ids'][0]} would not fit after them, so it starts "
                   f"the last shard."),
        ("totals", f"{over['packed']} of {len(packed)} shards are over the limit now, where {over['shipped']} of {len(shipped)} were. Every "
                   f"record is in a shard, or reported."),
        ("practice", "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever "
                     "downloads a shard can check it."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def measured_at(plan, lines):
    """The second of its step at which a shard is measured: its sizes are written."""
    _, start, pace = plan
    return start + lines * pace + SETTLE


def complete_at(plan, lines, counted, over):
    """The second of its step at which all of a shard is drawn: its last line slid in, its further bytes grown out as
    shipped, and its red if it is over the limit."""
    _, start, pace = plan
    ends = [start + (lines - 1) * pace + ENTER, start + lines * pace + SETTLE]
    if counted:
        ends.append(start + lines * pace + GROW)
    if over:
        ends.append(start + lines * pace + (GROW if counted else 0) + SETTLE)
    return max(ends)


def timing_broken(shipped, packed):
    """Whether a shard would be incomplete when its step ends, not measured when the next shard of its step comes
    in, or the last shard as shipped not measured when the shards over the limit are counted."""
    for shards, plans, counted in ((shipped, PLAN_SHIPPED, True), (packed, PLAN_PACKED, False)):
        for index, shard in enumerate(shards):
            plan, lines = plans[index], len(shard["ids"])
            if complete_at(plan, lines, counted, shard["over"]) > DURATION[plan[0]]:
                return True
            if index + 1 < len(plans) and plans[index + 1][0] == plan[0] and measured_at(plan, lines) > plans[index + 1][1]:
                return True
    return measured_at(PLAN_SHIPPED[-1], len(shipped[-1]["ids"])) > TOTAL_AT


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    limit, records, digests = (data[key] for key in FIELDS)
    if not (whole(limit) and 1 <= limit <= MOST_LIMIT):
        return "limit"
    if not isinstance(records, list):
        return "records"
    seen = set()
    for record in records:
        if not keyed(record, ["id", "text"]):
            return "record"
        if not (isinstance(record["id"], str) and re.fullmatch(r"[A-Za-z0-9]{1,20}", record["id"])):
            return "id"
        if record["id"] in seen:
            return "id twice"
        seen.add(record["id"])
        if not isinstance(record["text"], str) or any(0xD800 <= ord(character) <= 0xDFFF for character in record["text"]):
            return "text"
    if not (isinstance(digests, list) and all(isinstance(digest, str) and re.fullmatch(r"[0-9a-f]{64}", digest) for digest in digests)):
        return "digests"
    texts = pack_shipped(records, limit)
    shipped = [described(text.encode("utf-8"), limit) for text in texts]
    shards, too_big = pack(records, limit)
    packed = [described(shard, limit) for shard in shards]
    if len(too_big) != 1:
        return "toobig"
    if len(shipped) != SHARDS or len(packed) != SHARDS:
        return "shards"
    first, hidden, _, alone, last = shipped
    if len(first["ids"]) < 2 or first["over"]:
        return "first"
    if len(hidden["ids"]) != 2 or not hidden["over"]:
        return "hidden"
    written = [text for text in (next(record["text"] for record in records if record["id"] == id_) for id_ in hidden["ids"]) if count_in(text, KANA)]
    japanese = sum(count_in(text, JAPANESE) for text in written)
    if not written or hidden["bytes"] - 2 * japanese > limit or hidden["bytes"] - hidden["chars"] - 2 * japanese >= 2 * japanese:
        return "japanese"
    big = too_big[0]
    if alone["ids"] != [big] or alone["chars"] <= limit:
        return "big"
    if len(last["ids"]) < 2:
        return "last"
    at = {record["id"]: index for index, record in enumerate(records)}
    if not at[packed[2]["ids"][-1]] < at[big] < at[packed[3]["ids"][0]]:
        return "between"
    if len(packed[3]["ids"]) < 2:
        return "after"
    if len(digests) != len(packed):
        return "checksums"
    if timing_broken(shipped, packed):
        return "timing"
    if any(shard["bytes"] > MOST_BYTES for shard in shipped):
        return "layout"
    if shipped[3]["bytes"] > MOST_BIG:
        return "slide"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(figure_trace(data))):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
OWN = "@own@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# tickets, the hotel's messages or the game studio's reports with changes, a path and a value each (GONE takes the name
# away), or a whole input. Each carries the checksums of its own shards, unless it is about the digests: where its
# records or its limit change them, OWN stands for them, and they are worked out here with hashlib. Each is drawn
# (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "the lesson's tickets", "base": "lesson", "changes": [], "key": null},
  {"name": "the hotel's messages", "base": "hotel", "changes": [], "key": null},
  {"name": "the game studio's reports", "base": "game", "changes": [], "key": null},
  {"name": "an input without its digests", "base": "lesson", "changes": [[["digests"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "tickets"]], "key": "fields"},
  {"name": "an input whose digests are named checksums", "base": "lesson", "changes": [[["checksums"], ["d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196", "bcca635f9dabc53935c8274d652b9f6d9c341c37bd9e285c19416a8ec08d4167", "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b6", "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b", "43b4efeb1e920e7cb17154efacaed6bff50c1c9fbdea4627f607a4372b4240a2"]], [["digests"], "@gone@"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [150, [], []], "key": "fields"},
  {"name": "an input of null", "base": null, "input": null, "key": "fields"},
  {"name": "a limit of 0", "base": "lesson", "changes": [[["limit"], 0], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of 184", "base": "lesson", "changes": [[["limit"], 184], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of 174, one more than the figure takes", "base": "lesson", "changes": [[["limit"], 174], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of 150.5", "base": "lesson", "changes": [[["limit"], 150.5]], "key": "limit"},
  {"name": "a limit written as a text", "base": "lesson", "changes": [[["limit"], "150"]], "key": "limit"},
  {"name": "a limit of true", "base": "lesson", "changes": [[["limit"], true], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit of null", "base": "lesson", "changes": [[["limit"], null]], "key": "limit"},
  {"name": "a limit of minus 150", "base": "lesson", "changes": [[["limit"], -150], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit written with 400 digits", "base": "lesson", "changes": [[["limit"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000], [["digests"], "@own@"]], "key": "limit"},
  {"name": "a limit written as 150.0, which JSON gives JavaScript as 150", "base": "lesson", "changes": [[["limit"], 150.0]], "key": null},
  {"name": "the lesson's limit lowered to 147, the characters of its last shard as shipped", "base": "lesson", "changes": [[["limit"], 147]], "key": null},
  {"name": "the lesson's limit lowered to 146, where its tickets ship in 6 shards", "base": "lesson", "changes": [[["limit"], 146]], "key": "shards"},
  {"name": "the lesson's limit raised to 151", "base": "lesson", "changes": [[["limit"], 151]], "key": null},
  {"name": "the lesson's limit raised to 152, where its second shard fits and its tickets pack in 4 shards", "base": "lesson", "changes": [[["limit"], 152], [["digests"], "@own@"]], "key": "shards"},
  {"name": "the hotel's limit lowered to 152", "base": "hotel", "changes": [[["limit"], 152]], "key": null},
  {"name": "the hotel's limit lowered to 151, where h5 is packed with h7, after h6", "base": "hotel", "changes": [[["limit"], 151], [["digests"], "@own@"]], "key": "between"},
  {"name": "the hotel's limit raised to 163", "base": "hotel", "changes": [[["limit"], 163]], "key": null},
  {"name": "the hotel's limit raised to 164, where its second shard fits and its messages pack in 4 shards", "base": "hotel", "changes": [[["limit"], 164], [["digests"], "@own@"]], "key": "shards"},
  {"name": "the game studio's limit lowered to 131, the characters of its last shard as shipped", "base": "game", "changes": [[["limit"], 131]], "key": null},
  {"name": "the game studio's limit lowered to 130, where its reports ship in 6 shards", "base": "game", "changes": [[["limit"], 130]], "key": "shards"},
  {"name": "the game studio's limit raised to 148", "base": "game", "changes": [[["limit"], 148]], "key": null},
  {"name": "the game studio's limit raised to 149, where its second shard fits and its reports pack in 4 shards", "base": "game", "changes": [[["limit"], 149], [["digests"], "@own@"]], "key": "shards"},
  {"name": "records that are not a list", "base": "lesson", "changes": [[["records"], {"t1": "Refund"}]], "key": "records"},
  {"name": "no records at all", "base": "lesson", "changes": [[["records"], []], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "a record that is a list", "base": "lesson", "changes": [[["records", 0], ["t1", "Refund for order 1182, please."]]], "key": "record"},
  {"name": "a record of null", "base": "lesson", "changes": [[["records", 4], null]], "key": "record"},
  {"name": "a record with a further field", "base": "lesson", "changes": [[["records", 0, "lang"], "en"]], "key": "record"},
  {"name": "a record whose text is named body", "base": "lesson", "changes": [[["records", 4, "body"], "Password reset link expired."], [["records", 4, "text"], "@gone@"]], "key": "record"},
  {"name": "a record without its text", "base": "lesson", "changes": [[["records", 0, "text"], "@gone@"]], "key": "record"},
  {"name": "a record without its id", "base": "lesson", "changes": [[["records", 8, "id"], "@gone@"]], "key": "record"},
  {"name": "an id of 20 letters and digits", "base": "lesson", "changes": [[["records", 0, "id"], "ticket0000000000001a"], [["digests"], "@own@"]], "key": null},
  {"name": "an id of 21 letters and digits", "base": "lesson", "changes": [[["records", 0, "id"], "ticket0000000000001ab"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id written in capitals", "base": "lesson", "changes": [[["records", 0, "id"], "T1"], [["digests"], "@own@"]], "key": null},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["records", 0, "id"], "a"], [["digests"], "@own@"]], "key": null},
  {"name": "an id with a space", "base": "lesson", "changes": [[["records", 0, "id"], "t 1"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["records", 0, "id"], "t-1"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["records", 0, "id"], 1], [["digests"], "@own@"]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["records", 0, "id"], ""], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id with a letter beyond ASCII", "base": "lesson", "changes": [[["records", 0, "id"], "tü"], [["digests"], "@own@"]], "key": "id"},
  {"name": "an id that ends in a new line", "base": "lesson", "changes": [[["records", 0, "id"], "t1\n"], [["digests"], "@own@"]], "key": "id"},
  {"name": "the ids t1 and T1, which differ in case", "base": "lesson", "changes": [[["records", 1, "id"], "T1"], [["digests"], "@own@"]], "key": null},
  {"name": "two records with the id t1", "base": "lesson", "changes": [[["records", 1, "id"], "t1"], [["digests"], "@own@"]], "key": "id twice"},
  {"name": "the id of the last record taken by the first", "base": "game", "changes": [[["records", 8, "id"], "p1"], [["digests"], "@own@"]], "key": "id twice"},
  {"name": "a text that is a number", "base": "lesson", "changes": [[["records", 4, "text"], 5]], "key": "text"},
  {"name": "a text of null", "base": "lesson", "changes": [[["records", 4, "text"], null]], "key": "text"},
  {"name": "a text with a lone surrogate", "base": "lesson", "changes": [[["records", 4, "text"], "Password reset \ud800link expired."]], "key": "text"},
  {"name": "a text with a low surrogate before a high one", "base": "lesson", "changes": [[["records", 8, "text"], "Thanks, all sorted now \udc4f\ud83d"]], "key": "text"},
  {"name": "a text with a new line, which the line writes as an escape", "base": "lesson", "changes": [[["records", 4, "text"], "Password reset\nlink expired."], [["digests"], "@own@"]], "key": null},
  {"name": "a text with a quote, a backslash and a tab", "base": "lesson", "changes": [[["records", 0, "text"], "Refund \"1182\"\\\tplease."], [["digests"], "@own@"]], "key": null},
  {"name": "a text with a character below the space", "base": "lesson", "changes": [[["records", 0, "text"], "Refund for order 1182\u0001 please."], [["digests"], "@own@"]], "key": null},
  {"name": "an empty text", "base": "lesson", "changes": [[["records", 0, "text"], ""], [["digests"], "@own@"]], "key": null},
  {"name": "digests that are not a list", "base": "lesson", "changes": [[["digests"], "d3b76028451d"]], "key": "digests"},
  {"name": "a digest in capitals", "base": "lesson", "changes": [[["digests", 2], "24F056260CC0F8D48DB23012A9FA621C48098218398B5E9B6893AAE62FF7C3B6"]], "key": "digests"},
  {"name": "a digest of 63 digits", "base": "lesson", "changes": [[["digests", 2], "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b"]], "key": "digests"},
  {"name": "a digest that is a number", "base": "lesson", "changes": [[["digests", 0], 7]], "key": "digests"},
  {"name": "a digest of the right form that is not the shard's, which the figure draws as it is carried", "base": "lesson", "changes": [[["digests", 2], "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b"]], "key": null},
  {"name": "four digests for five shards", "base": "lesson", "changes": [[["digests"], ["d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196", "bcca635f9dabc53935c8274d652b9f6d9c341c37bd9e285c19416a8ec08d4167", "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b6", "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b"]]], "key": "checksums"},
  {"name": "six digests for five shards", "base": "lesson", "changes": [[["digests"], ["d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196", "bcca635f9dabc53935c8274d652b9f6d9c341c37bd9e285c19416a8ec08d4167", "24f056260cc0f8d48db23012a9fa621c48098218398b5e9b6893aae62ff7c3b6", "5d16a002484773099ac91dd49d063c74860b27a8f9aba72546f640d3ed2b313b", "43b4efeb1e920e7cb17154efacaed6bff50c1c9fbdea4627f607a4372b4240a2", "d3b76028451d1fdd924ae1ff7da8bcbfe51e7518b9ee2df99bfe42a6d00ff196"]]], "key": "checksums"},
  {"name": "no digests for five shards", "base": "game", "changes": [[["digests"], []]], "key": "checksums"},
  {"name": "no record too big, t6 cut down to fit", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; gave up."], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "two records too big, t9 as long as t6", "base": "lesson", "changes": [[["records", 8, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "a tenth record, which makes a sixth shard as shipped", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}, {"id": "t10", "text": "Can I change my delivery address?"}]], [["digests"], "@own@"]], "key": "shards"},
  {"name": "eight records, the lesson's without t9", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}]], [["digests"], "@own@"]], "key": "shards"},
  {"name": "t5 cut down to fit after t3 and t4, so that the tickets ship in 4 shards", "base": "lesson", "changes": [[["records", 4, "text"], "Ok."], [["digests"], "@own@"]], "key": "shards"},
  {"name": "t5 written in Russian, so that t4 and t5 do not fit together and the tickets pack in 6 shards", "base": "lesson", "changes": [[["records", 4, "text"], "Ссылка для сброса пароля устарела."], [["digests"], "@own@"]], "key": "shards"},
  {"name": "a first shard as shipped of one line", "base": "lesson", "changes": [[["records", 0, "text"], "Refund for order 1182, please. I paid twice for it, see the attached receipt."], [["digests"], "@own@"]], "key": "first"},
  {"name": "a first shard as shipped of exactly the limit in bytes", "base": "lesson", "changes": [[["records", 1, "text"], "Où €€€ €€ €€€€€€€€ ? Dé€été deux fois "], [["digests"], "@own@"]], "key": null},
  {"name": "a first shard as shipped one byte over the limit, the lesson's without t9", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}]], [["records", 1, "text"], "Où €€€ €€ €€€€€€€€ ? Dé€€té deux fois "], [["digests"], "@own@"]], "key": "first"},
  {"name": "a second shard as shipped within the limit in bytes, t4 written in English and t5 in Russian", "base": "lesson", "changes": [[["records", 3, "text"], "Please refund order 3310, thanks."], [["records", 4, "text"], "Ссылка для сброса пароля устарела."], [["digests"], "@own@"]], "key": "hidden"},
  {"name": "a second shard as shipped one byte over the limit", "base": "lesson", "changes": [[["records", 2, "text"], "Ruckerstattung für Bestellung 2291, bitte."], [["digests"], "@own@"]], "key": null},
  {"name": "a third shard as shipped of two lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Link expired"}, {"id": "t5b", "text": "Ok."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a second shard over the limit by Chinese, with no kana", "base": "lesson", "changes": [[["records", 3, "text"], "请退款，谢谢。订单号是3310，已经付了两次。"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard over the limit by Korean, with no kana", "base": "hotel", "changes": [[["records", 3, "text"], "주차장이 있나요? 예약 번호는 5521이고 밤에 도착합니다."], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard whose Russian letters take 2 bytes each beside the Japanese, which still put it over", "base": "lesson", "changes": [[["records", 2, "text"], "Возврат денег за заказ 2291, пожалуйста."], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard with a Chinese ticket beside a Japanese one of 4 characters, whose hanzi are not counted as Japanese", "base": "lesson", "changes": [[["records", 2, "text"], "订单号2291被扣了两次钱，请尽快退款，并告诉我处理进度。Order 2291, charged twice."], [["records", 3, "text"], "返金して"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard with a Chinese ticket whose 44 further bytes outnumber the 36 of the Japanese one", "base": "lesson", "changes": [[["records", 2, "text"], "请退款，订单2291被扣了两次钱，请尽快处理，谢谢！"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard whose Russian letters have 33 further bytes, fewer than the 34 of its 17 Japanese characters", "base": "lesson", "changes": [[["records", 2, "text"], "Верните мне деньги за заказ, пожалуйста"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard whose Russian letters have 34 further bytes, as many as its 17 Japanese characters", "base": "lesson", "changes": [[["records", 2, "text"], "Верните мне деньги за заказы, пожалуйста"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard whose kana are halfwidth katakana", "base": "lesson", "changes": [[["records", 3, "text"], "ﾍﾝｷﾝｦｵﾈｶﾞｲｼﾏｽ｡ 3310ﾃﾞｽ｡"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard whose only Japanese is a prolonged sound mark, which is no kana", "base": "lesson", "changes": [[["records", 3, "text"], "返金ー一八二三四五。注文番号六3310七五。"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "the record too big in the third shard as shipped", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]]], "key": "big"},
  {"name": "a record too big whose 150 characters fit the limit, in 151 bytes", "base": "lesson", "changes": [[["records", 5, "text"], "Téace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at"]], "key": "big"},
  {"name": "a fourth shard as shipped of one line, t5, that is not the record too big", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t7", "text": "Où €€€ €€ €€€mande ? Débité deux fois pour la même chose, merci de vérifi"}, {"id": "t8", "text": "A"}, {"id": "t9", "text": "B"}]], [["digests"], "@own@"]], "key": "big"},
  {"name": "a record too big of kanji, whose 98 characters share the fourth shard as shipped with t7", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検検"}, {"id": "t7", "text": "Wo ist meine Bestellung?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "big"},
  {"name": "the record too big with 151 characters, one more than the limit", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at "]], "key": null},
  {"name": "a last shard as shipped of one line, t5 written in Russian", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Ссылка для сброса пароля устарела."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}]], [["digests"], "@own@"]], "key": "last"},
  {"name": "the record too big within the third shard measured in bytes", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Link expired"}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "?"}, {"id": "t8", "text": "カードが二回請求されました。返金して"}, {"id": "t9", "text": "注文をキャンセルしたいです。番号は5"}]], [["digests"], "@own@"]], "key": "between"},
  {"name": "a fourth shard measured in bytes of one line, t7 written in Russian", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "Где мой заказ номер 4412? Жду неделю."}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Ok."}]], [["digests"], "@own@"]], "key": "after"},
  {"name": "a first shard as shipped of three lines", "base": "lesson", "changes": [[["records"], [{"id": "t0", "text": "Hi."}, {"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a first shard as shipped of five lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Hi."}, {"id": "t2", "text": "Hey."}, {"id": "ta", "text": "Yo."}, {"id": "tb", "text": "Ok."}, {"id": "tc", "text": "Hm."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a last shard as shipped of four lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks 🙏"}, {"id": "t10", "text": "Done."}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a last shard as shipped of five lines", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde?"}, {"id": "t8", "text": "カード"}, {"id": "t9", "text": "Bye 🙏"}, {"id": "t10", "text": "Ok."}, {"id": "t11", "text": "Hi."}]], [["digests"], "@own@"]], "key": "timing"},
  {"name": "a last shard as shipped of 184 bytes", "base": "lesson", "changes": [[["records", 8, "text"], "Téénks, all sorted now 🙏"], [["digests"], "@own@"]], "key": null},
  {"name": "a last shard as shipped of 185 bytes", "base": "lesson", "changes": [[["records", 8, "text"], "Téééks, all sorted now 🙏"], [["digests"], "@own@"]], "key": "layout"},
  {"name": "the record too big with 174 bytes", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect "]], "key": null},
  {"name": "the record too big with 175 bytes, whose block would slide in over its sizes", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect t"]], "key": "slide"},
  {"name": "the record too big with 173 characters in 175 bytes, whose block would slide in over its sizes", "base": "lesson", "changes": [[["records", 5, "text"], "T€ace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect"]], "key": "slide"},
  {"name": "the record too big with 185 bytes", "base": "lesson", "changes": [[["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect timed out a"]], "key": "layout"},
  {"name": "a second shard as shipped of 184 bytes", "base": "lesson", "changes": [[["records", 2, "text"], "Rü€€€€stattung für Bestellung 2291 und 2292, bitte prüfen Sie bei"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard as shipped of 185 bytes", "base": "lesson", "changes": [[["records", 2, "text"], "Rü€€€€étattung für Bestellung 2291 und 2292, bitte prüfen Sie bei"], [["digests"], "@own@"]], "key": "layout"},
  {"name": "a second shard that its 17 Japanese characters put over, at the limit without them", "base": "lesson", "changes": [[["records", 2, "text"], "Rückerstattung für Bestellung 2291 und 2292, bitte prüfen Sie beide Aufträg"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": null},
  {"name": "a second shard one byte over the limit even without its Japanese", "base": "lesson", "changes": [[["records", 2, "text"], "Rüékerstattung für Bestellung 2291 und 2292, bitte prüfen Sie beide Aufträg"], [["records", 3, "text"], "返金をお願いします。注文番号は3310です"], [["digests"], "@own@"]], "key": "japanese"},
  {"name": "a second shard as shipped of one line, t3 long enough that t4 does not fit after it", "base": "lesson", "changes": [[["records", 2, "text"], "Rückerstattung für Bestellung 2291 und 2292, bitte prüfen Sie beide Aufträge no"], [["digests"], "@own@"]], "key": "hidden"},
  {"name": "a second shard as shipped of three lines, t5 cut down to fit after t3 and t4", "base": "lesson", "changes": [[["records"], [{"id": "t1", "text": "Refund for order 1182, please."}, {"id": "t2", "text": "Où est ma commande ? Débité deux fois."}, {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."}, {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"}, {"id": "t5", "text": "Ok."}, {"id": "t5b", "text": "Password reset link expired."}, {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."}, {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"}, {"id": "t8", "text": "カードが二回請求されました。"}, {"id": "t9", "text": "Thanks, all sorted now 🙏"}]], [["digests"], "@own@"]], "key": "hidden"},
  {"name": "a limit of 173, the most there is, with the shards as shipped and the record too big at the edges of the figure", "base": "lesson", "changes": [[["limit"], 173], [["records", 0, "text"], "Please check the refund for order 1182 and tell me when it wil"], [["records", 1, "text"], "Please check the refund for order 1182 and tell me when it wi"], [["records", 2, "text"], "Péease check the refund for order 1182 and tell me when it will arrive in m"], [["records", 5, "text"], "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4. Trace: connect "], [["records", 6, "text"], "Please check the refund for or"], [["records", 7, "text"], "Please check the refund for order 1182 a"], [["records", 8, "text"], "Péease check the refund for "], [["digests"], "@own@"]], "key": null},
  {"name": "a second record too big by its bytes alone, h9 written in Greek within the limit in characters", "base": "hotel", "changes": [[["records", 8, "text"], "Ευχαριστούμε πολύ για τη διαμονή, θα έρθουμε ξανά το επόμενο καλοκαίρι με τα παιδιά μας."], [["digests"], "@own@"]], "key": "toobig"},
  {"name": "the hotel's channel log with a euro sign, 165 characters in 167 bytes", "base": "hotel", "changes": [[["records", 5, "text"], "Channel sync: r€te plan BAR-FLEX failed to update for 14 nights; retried at 02:00, 02:15 and 02:30; inventory left unchanged; see job 77310."]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
    hotel, game = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "hotel": hotel, "game": game}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        elif value == OWN:
            holder[path[-1]] = [hashlib.sha256(shard).hexdigest() for shard in pack(data["records"], data["limit"])[0]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_records_fixture_is_the_lesson_input_with_the_checksums_of_its_shards(self):
        data = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(sorted(data), ["digests", "limit", "records"])
        self.assertEqual((data["limit"], data["records"]), (LIMIT, RECORDS))
        self.assertEqual(data["digests"], [hashlib.sha256(shard).hexdigest() for shard in pack(RECORDS, LIMIT)[0]],
                         "the animation cannot work a checksum out in step with its drawing, so it carries these; they are recomputed here")
        self.assertEqual(practice_answer.RECORDS, RECORDS)

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "A shard may have 150 bytes. As shipped, lines are added while the characters fit: t1 and t2 make 118 characters, which are 121 bytes.",
    "t3 and t4 make 114 characters, so both go in. But a Japanese character is 3 bytes: the shard has 152 bytes, and that is over the limit.",
    "t6 has 158 characters by itself and gets a shard anyway. t7, t8 and t9 count as 147 characters, and are 182 bytes. 3 of 5 shards are over the limit.",
    "Measured in bytes, t4 does not fit after t3: 69 and 83 bytes are 152. So t3 is a shard, and t4 starts the next one.",
    "t6 has 158 bytes, more than a whole shard may have. It goes into no shard, and it is reported.",
    "t7 and t8 make 130 bytes. t9 would not fit after them, so it starts the last shard.",
    "0 of 5 shards are over the limit now, where 3 of 5 were. Every record is in a shard, or reported.",
    "Practice variation: a manifest names every shard with its records, its bytes, and a checksum, so that whoever downloads a shard can check it.",
]


def is_kana(character):
    """A letter of hiragana or katakana, found by its Unicode name."""
    return unicodedata.name(character, "").startswith(("HIRAGANA LETTER", "KATAKANA LETTER", "HALFWIDTH KATAKANA LETTER"))


def japanese_in(text):
    """The Japanese characters of a text, found by their Unicode names: none unless it holds kana, and then its kanji,
    its kana and its Japanese punctuation, each of them 3 bytes in UTF-8."""
    if not any(is_kana(character) for character in text):
        return 0
    names = ("CJK UNIFIED IDEOGRAPH", "HIRAGANA", "KATAKANA", "FULLWIDTH", "HALFWIDTH KATAKANA", "HALFWIDTH IDEOGRAPHIC", "HALFWIDTH LEFT CORNER",
             "HALFWIDTH RIGHT CORNER")
    return sum(1 for character in text if utf8(character) == 3
               and (unicodedata.name(character, "").startswith(names) or 0x3000 <= ord(character) <= 0x303F))


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: every line measured as the solution writes it, the
        shards as shipped grouped here by a walk over the characters, the shards measured in bytes by groups_by_size,
        and the Japanese characters found by their Unicode names. Lines are added as shipped while the characters fit,
        two of them or more, and the first shard is within the limit in bytes. The second has two lines within the
        limit in characters and over it in bytes; one of them is Japanese, and without the 2 further bytes of each of
        its Japanese characters the shard would be within the limit, the further bytes of its other characters being
        fewer. The record too big ships by itself as the fourth shard, over the limit in characters too, and the last
        has two lines or more. Measured in bytes the second shard is one line, after which the next does not fit; the
        record too big comes between the third shard and the fourth, which has two lines or more and after which the
        next does not fit. Every record is in a shard or reported, and the manifest shows the start of each checksum."""
        limit, records = data["limit"], data["records"]
        ids = [record["id"] for record in records]
        text = {record["id"]: record["text"] for record in records}
        place = {id_: index for index, id_ in enumerate(ids)}
        chars = [len(line_of(record)) for record in records]
        sizes = [utf8(line_of(record)) for record in records]
        walk = []
        for index, count in enumerate(chars):
            if walk and sum(chars[k] for k in walk[-1]) + count <= limit:
                walk[-1].append(index)
            else:
                walk.append([index])
        groups, apart = groups_by_size(sizes, limit)

        def shard(group):
            return {"ids": [ids[k] for k in group], "chars": sum(chars[k] for k in group), "bytes": sum(sizes[k] for k in group),
                    "over": sum(sizes[k] for k in group) > limit}

        self.assertEqual(trace["lines"], [{"id": id_, "chars": count, "bytes": size} for id_, count, size in zip(ids, chars, sizes)], what)
        self.assertEqual(trace["shipped"], [shard(group) for group in walk], f"{what}: the shards as shipped")
        self.assertEqual(trace["packed"], [shard(group) for group in groups], f"{what}: the shards measured in bytes")
        self.assertEqual(trace["tooBig"], [ids[k] for k in apart], what)
        self.assertEqual((len(walk), len(groups), len(apart)), (5, 5, 1), f"{what}: five shards each way, and one record too big")
        first, hidden, _, alone, last = trace["shipped"]
        _, one, two, three, four = trace["packed"]
        size = {line["id"]: line for line in trace["lines"]}
        big = trace["tooBig"][0]
        self.assertTrue(len(first["ids"]) >= 2 and first["chars"] <= limit < first["chars"] + chars[place[first["ids"][-1]] + 1] and not first["over"],
                        f"{what}: the first shard as shipped")
        japanese = sum(japanese_in(text[id_]) for id_ in hidden["ids"])
        self.assertTrue(len(hidden["ids"]) == 2 and hidden["chars"] <= limit < hidden["bytes"], f"{what}: both go in, and the shard is over the limit")
        self.assertTrue(any(is_kana(character) for id_ in hidden["ids"] for character in text[id_]), f"{what}: one of them is Japanese")
        self.assertLessEqual(hidden["bytes"] - 2 * japanese, limit, f"{what}: without the further bytes of its Japanese characters, within the limit")
        self.assertLess(hidden["bytes"] - hidden["chars"] - 2 * japanese, 2 * japanese, f"{what}: its other characters have fewer further bytes")
        self.assertTrue(alone["ids"] == [big] and alone["chars"] > limit and len(last["ids"]) >= 2, f"{what}: the record too big ships by itself")
        self.assertTrue(len(one["ids"]) == 1 and size[one["ids"][0]]["bytes"] + size[two["ids"][0]]["bytes"] > limit, f"{what}: the second shard measured in bytes")
        self.assertTrue(size[big]["bytes"] > limit and place[two["ids"][-1]] < place[big] < place[three["ids"][0]], f"{what}: the record too big, between")
        self.assertTrue(len(three["ids"]) >= 2 and three["bytes"] + size[four["ids"][0]]["bytes"] > limit, f"{what}: the fourth shard measured in bytes")
        self.assertEqual(trace["over"], {"shipped": sum(shipped["over"] for shipped in trace["shipped"]), "packed": 0}, what)
        self.assertEqual(sorted([*(id_ for packed in trace["packed"] for id_ in packed["ids"]), big]), sorted(ids), f"{what}: every record is in a shard, or reported")
        self.assertEqual([entry["sha256"] for entry in trace["manifest"]], [digest[:12] for digest in data["digests"]], what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): a hotel's nine messages with
        a limit of 160 bytes, whose second shard as shipped has 164 bytes as h4 asks in Japanese whether there is
        parking, and a game studio's nine reports with a limit of 140, whose second shard has 149 bytes as p3 reports a
        login error in Japanese. Each trace (alternate-traces.json) is what the real functions give with the records,
        each input carries the checksums of its own shards, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        self.assertEqual([figure_trace(data) for data in inputs], traces, "the figure shows the start of the checksums of their own shards")
        for data in inputs:
            self.assertEqual(sorted(data), ["digests", "limit", "records"])
            self.assertEqual(data["digests"], [hashlib.sha256(shard).hexdigest() for shard in pack(data["records"], data["limit"])[0]],
                             "the checksums it carries are those of its shards, recomputed here")
        own = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own records are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the hotel", "the game studio"]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, what)
        # The hotel's second shard as shipped holds Polish and Japanese, 23 Japanese characters among 113 characters,
        # and has 164 bytes where the limit is 160; its channel log h6 is 165 bytes. The game studio's holds Japanese
        # and French, 19 Japanese characters among 110, and has 149 bytes where the limit is 140; its crash dump p6 is
        # 159 bytes.
        rows = [[(" ".join(shard["ids"]), shard["chars"], shard["bytes"]) for shard in trace[side]] for trace in traces for side in ("shipped", "packed")]
        self.assertEqual(rows, [
            [("h1 h2", 125, 126), ("h3 h4", 113, 164), ("h5", 52, 54), ("h6", 165, 165), ("h7 h8 h9", 129, 168)],
            [("h1 h2", 125, 126), ("h3", 61, 66), ("h4 h5", 104, 152), ("h7 h8", 83, 119), ("h9", 46, 49)],
            [("p1 p2", 123, 124), ("p3 p4", 110, 149), ("p5", 49, 49), ("p6", 159, 159), ("p7 p8 p9", 131, 178)],
            [("p1 p2", 123, 124), ("p3", 47, 85), ("p4 p5", 112, 113), ("p7 p8", 88, 107), ("p9", 43, 71)]])
        self.assertEqual([(trace["limit"], trace["tooBig"], sum(japanese_in(next(record["text"] for record in data["records"] if record["id"] == id_))
                                                                   for id_ in trace["shipped"][1]["ids"]), [entry["sha256"] for entry in trace["manifest"]])
                          for data, trace in zip(inputs, traces)], [
            (160, ["h6"], 23, ["f7d33fc97440", "c83f4beac512", "af54721d5139", "1e7c873a470b", "a65b9b9d07d5"]),
            (140, ["p6"], 19, ["7a80e7fb606e", "6ba4f055cd4b", "6a176924bc5a", "4533a8382029", "58b1dfb153ef"])])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (115, 115))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 31)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or draw it alike. True is the number 1 in
        # Python, and in JavaScript no number; a JSON integer of 400 digits is no float in Python, where JavaScript
        # reads Infinity; 150.0 is 150 in both. A lone surrogate is a character of a Python text that UTF-8 cannot
        # encode; an id that ends in a new line would match the pattern of an id where $ allows a newline at the end.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, whole(True), whole(10 ** 400), whole(150.0), bool(re.match(r"^[A-Za-z0-9]{1,20}$", "t1\n"))), (True, False, False, True, True))
        for name, key in (("a limit of true", "limit"), ("a limit written with 400 digits", "limit"), ("a text with a lone surrogate", "text"),
                          ("a text with a low surrogate before a high one", "text"), ("an id that ends in a new line", "id"), ("an id with a letter beyond ASCII", "id")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        self.assertEqual(limits_broken(by_name["a limit written as 150.0, which JSON gives JavaScript as 150"]), [])
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, figure_trace(data), name)
                if not name.startswith("a digest of the right form"):
                    self.assertEqual(data["digests"], [hashlib.sha256(shard).hexdigest() for shard in pack(data["records"], data["limit"])[0]], name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an input
        the other limits let through. What a caption writes besides the lesson's words is ids, of 20 characters at the
        most, and numbers: the limit of at most 173, sizes of at most 184, and in the step measured in bytes a sum of
        two lines of at most 173 bytes each. The steps name at most three lines of a shard, as the last shard as
        shipped has three at the most, and the fourth measured in bytes two. A trace with every id of 20 characters
        and every number of three digits has its captions read at no more than 47.83 characters a second, the third
        step's the fastest, and no input drawn has a caption longer than it."""
        widest = copy.deepcopy(derive_trace())
        long = lambda id_: id_.ljust(MOST_ID, "x")  # noqa: E731
        widest["limit"] = MOST_LIMIT
        for line in widest["lines"]:
            line.update(id=long(line["id"]), chars=MOST_BYTES, bytes=MOST_BYTES)
        for shard in [*widest["shipped"], *widest["packed"]]:
            shard.update(ids=[long(id_) for id_ in shard["ids"]], chars=MOST_BYTES, bytes=MOST_BYTES)
        widest["tooBig"] = [long(id_) for id_ in widest["tooBig"]]
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(max(paces, key=paces.get), "shippedRest")
        self.assertEqual(round(paces["shippedRest"], 2), 47.83)
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(f"further input {index}", data) for index, data in enumerate(inputs, 2)], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = figure_trace(data)
            self.assertTrue(len(trace["shipped"][4]["ids"]) <= 3 and len(trace["packed"][3]["ids"]) == 2, f"{name}: the steps name at most three lines of a shard")
            for (kind, _, caption), (_, _, wide) in zip(captions_of(trace), captions_of(widest)):
                self.assertLessEqual(len(caption), len(wide), f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
