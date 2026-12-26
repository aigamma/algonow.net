"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the shards have to be whole
lines, within the limit, and together exactly the lines of the records, in
order, and the grouping is compared with a packer written another way, which
sees only sizes (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import hashlib
import json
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


def described(shard):
    """One shard as the animation shows it."""
    return {"ids": ids_in(shard), "chars": len(shard.decode("utf-8")), "bytes": len(shard), "over": len(shard) > LIMIT}


def derive_trace():
    """Everything the animation shows, from the real functions: the size of
    every line in characters and in bytes, the shards as shipped and the
    shards measured in bytes, the record that is too big, how many shards
    are over the limit, and the manifest of the practice variation."""
    shipped = [described(text.encode("utf-8")) for text in pack_shipped(RECORDS, LIMIT)]
    shards, too_big = pack(RECORDS, LIMIT)
    packed = [described(shard) for shard in shards]
    return {
        "limit": LIMIT,
        "lines": [{"id": record["id"], "chars": len(line_of(record)), "bytes": utf8(line_of(record))} for record in RECORDS],
        "shipped": shipped,
        "packed": packed,
        "tooBig": too_big,
        "over": {"shipped": sum(shard["over"] for shard in shipped), "packed": sum(shard["over"] for shard in packed)},
        "manifest": [{"name": entry["name"], "records": entry["records"], "bytes": entry["bytes"], "sha256": entry["sha256"][:12]}
                     for entry in practice_answer.manifest(shards)],
    }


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


if __name__ == "__main__":
    unittest.main()
