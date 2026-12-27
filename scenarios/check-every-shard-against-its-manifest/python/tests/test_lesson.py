"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve records of the lesson and on small inputs made for
one purpose each. The same functions on 30 seeded shards and 800 damaged
copies of them are measured in test_measurements.py."""
import hashlib
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from shard_manifest import practice_answer, starter
from shard_manifest.solution import PER_SHARD, RECORDS, check, compared, copied, load, manifest_of, read, write

SHARDS = write(RECORDS, PER_SHARD)
MANIFEST = manifest_of(SHARDS)


def one_change(name, data):
    """The shards of the source with one of them replaced, or removed when `data` is None."""
    out = dict(SHARDS)
    if data is None:
        del out[name]
    else:
        out[name] = data
    return out


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_records_sorted_by_label_three_to_a_shard(self):
        labels = [record.split()[1] for record in RECORDS]
        self.assertEqual([len(RECORDS), PER_SHARD, labels == sorted(labels), sorted(set(labels)), [labels.count(label) for label in sorted(set(labels))], RECORDS[0], RECORDS[-1]],
                         [12, 3, True, ["account", "billing", "login", "refund"], [3, 3, 3, 3], "t01 account", "t12 refund"],
                         "twelve records with four labels, three of each, in the order of the labels: so a shard holds one label")

    def test_the_python_constructs_do_what_the_page_says(self):
        data = "t01 account\n".encode("utf-8")
        copy = dict(SHARDS)
        del copy["shard-003"]
        self.assertEqual([data, len(data), data[:3], type(data[:3]).__name__, b"a\nb\n".count(b"\n"), "a\nb\n".split("\n"), "a\nb\nc".split("\n")[:-1], b"t05 billing".replace(b"billing", b"bulling"), data.decode("utf-8"),
                          hashlib.sha256(b"abc").hexdigest(), len(hashlib.sha256(b"").hexdigest()), hashlib.sha256(b"abc").hexdigest() == hashlib.sha256(b"abd").hexdigest(), sorted(copy), "shard-003" in SHARDS,
                          sorted(["shard-001", "shard-000-again", "shard-000"]), list(range(0, 12, 3)), 9 // 3, sorted(["shard-2", "shard-10"]), sorted([f"shard-{2:03d}", f"shard-{10:03d}"])],
                         [b"t01 account\n", 12, b"t01", "bytes", 2, ["a", "b", ""], ["a", "b"], b"t05 bulling", "t01 account\n", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", 64, False,
                          ["shard-000", "shard-001", "shard-002"], True, ["shard-000", "shard-000-again", "shard-001"], [0, 3, 6, 9], 3, ["shard-10", "shard-2"], ["shard-002", "shard-010"]],
                         "encode gives bytes, and a slice of bytes is bytes; a text that ends with a line break splits into its lines and one empty piece; the SHA-256 of three known bytes is the known one, 64 hex digits; dict makes a copy that can lose a key while the first keeps it; as text shard-10 comes before shard-2, and with three digits the names sort as the numbers do")

    def test_write_cuts_the_records_into_shards_of_bytes(self):
        self.assertEqual([SHARDS, write([], 3), write(["a"], 3), write(["a", "b", "c", "d"], 3), write(RECORDS, 12) == {"shard-000": "".join(record + "\n" for record in RECORDS).encode("utf-8")}, len(write(RECORDS, 5))],
                         [{"shard-000": b"t01 account\nt02 account\nt03 account\n", "shard-001": b"t04 billing\nt05 billing\nt06 billing\n", "shard-002": b"t07 login\nt08 login\nt09 login\n", "shard-003": b"t10 refund\nt11 refund\nt12 refund\n"},
                          {}, {"shard-000": b"a\n"}, {"shard-000": b"a\nb\nc\n", "shard-001": b"d\n"}, True, 3], "every record is one line, and the last shard takes what is left")

    def test_manifest_of_holds_the_size_the_records_and_the_hash_of_every_shard(self):
        self.assertEqual([{name: (entry["bytes"], entry["records"], entry["sha256"][:12]) for name, entry in MANIFEST.items()}, list(MANIFEST), manifest_of({}), all(entry["sha256"] == hashlib.sha256(SHARDS[name]).hexdigest() for name, entry in MANIFEST.items()),
                          sum(entry["bytes"] for entry in MANIFEST.values()), sum(entry["records"] for entry in MANIFEST.values())],
                         [{"shard-000": (36, 3, "afcc12c13d90"), "shard-001": (36, 3, "487a19f928ad"), "shard-002": (30, 3, "df60db1d4d67"), "shard-003": (33, 3, "ca59567f49c7")}, ["shard-000", "shard-001", "shard-002", "shard-003"], {}, True, 135, 12])

    def test_copied_damages_the_copy_in_four_ways_and_leaves_the_source_alone(self):
        before = dict(SHARDS)
        arrived = copied(SHARDS)
        self.assertEqual([sorted(arrived), {name: len(data) for name, data in sorted(arrived.items())}, arrived["shard-002"], arrived["shard-001"], arrived["shard-000-again"] == SHARDS["shard-000"], arrived["shard-000"] == SHARDS["shard-000"], SHARDS == before,
                          sum(1 for one, other in zip(arrived["shard-001"], SHARDS["shard-001"]) if one != other)],
                         [["shard-000", "shard-000-again", "shard-001", "shard-002"], {"shard-000": 36, "shard-000-again": 36, "shard-001": 36, "shard-002": 15}, b"t07 login\nt08 l", b"t04 billing\nt05 bulling\nt06 billing\n", True, True, True, 1],
                         "shard-003 is gone, shard-002 stops in the middle of its second record, one byte of shard-001 is another, and shard-000 is there twice")

    def test_read_takes_every_whole_line_of_every_file(self):
        self.assertEqual([read(SHARDS) == RECORDS, read({}), read({"b": b"x\n", "a": b"y\nz\n"}), read({"a": b"x\ny"}), read({"a": b""}), read({"a": b"\n"})], [True, [], ["y", "z", "x"], ["x"], [], [""]],
                         "the files in the order of their names; what stands after the last line break is left out, without a word")

    def test_what_shipped_reads_ten_records_and_says_nothing(self):
        got = read(copied(SHARDS))
        self.assertEqual([got, compared(got, RECORDS), [record.split()[1] for record in got].count("refund"), len(got) == len(RECORDS) - 5 + 3],
                         [["t01 account", "t02 account", "t03 account", "t01 account", "t02 account", "t03 account", "t04 billing", "t05 bulling", "t06 billing", "t07 login"], (3, 1, 5), 0, True],
                         "ten records: three of them twice, one changed, five of the twelve missing, and none with the label refund")

    def test_check_names_everything_that_is_wrong_with_the_copy(self):
        self.assertEqual(check(MANIFEST, copied(SHARDS)), ["shard-001: the right size, and another hash", "shard-002: 15 bytes where the manifest has 30", "shard-003: missing", "shard-000-again: not in the manifest"],
                         "the shards of the manifest in the order of their names, and then the files that the manifest does not have")

    def test_check_finds_nothing_in_a_good_copy_and_each_kind_of_damage_alone(self):
        self.assertEqual([check(MANIFEST, SHARDS), check(MANIFEST, dict(SHARDS)), check(MANIFEST, one_change("shard-003", None)), check(MANIFEST, one_change("shard-002", SHARDS["shard-002"][:15])),
                          check(MANIFEST, one_change("shard-001", SHARDS["shard-001"].replace(b"t05 billing", b"t05 bulling"))), check(MANIFEST, one_change("shard-000-again", SHARDS["shard-000"])),
                          check(MANIFEST, one_change("shard-000", SHARDS["shard-000"] + b"t99 account\n")), check(MANIFEST, one_change("shard-001", b"")), check(MANIFEST, one_change("shard-000", SHARDS["shard-001"])), check({}, {}), check({}, SHARDS)[0], check(MANIFEST, {})[0]],
                         [[], [], ["shard-003: missing"], ["shard-002: 15 bytes where the manifest has 30"], ["shard-001: the right size, and another hash"], ["shard-000-again: not in the manifest"], ["shard-000: 48 bytes where the manifest has 36"],
                          ["shard-001: 0 bytes where the manifest has 36"], ["shard-000: the right size, and another hash"], [], "shard-000: not in the manifest", "shard-000: missing"],
                         "a shard that is too long or empty is named by its size, and a shard with the bytes of another one of the same size by its hash")

    def test_check_reports_in_the_order_of_the_names_however_the_manifest_was_built(self):
        backwards = {name: MANIFEST[name] for name in sorted(MANIFEST, reverse=True)}
        arrived = {name: data for name, data in reversed(list(copied(SHARDS).items()))}
        arrived["a-file"] = b"x\n"
        self.assertEqual([list(backwards)[0], check(backwards, arrived), check(backwards, SHARDS)],
                         ["shard-003", ["shard-001: the right size, and another hash", "shard-002: 15 bytes where the manifest has 30", "shard-003: missing", "a-file: not in the manifest", "shard-000-again: not in the manifest"], []],
                         "a manifest that was read in another order, and files that were found in another order, give the same report")

    def test_load_reads_no_record_until_the_check_finds_nothing(self):
        with self.assertRaises(ValueError) as refused:
            load(MANIFEST, copied(SHARDS))
        with self.assertRaises(ValueError) as one:
            load(MANIFEST, one_change("shard-003", None))
        self.assertEqual([str(refused.exception), str(one.exception), load(MANIFEST, SHARDS) == RECORDS, load({}, {})], ["4 problems with the shards, no record was read", "1 problems with the shards, no record was read", True, []])

    def test_compared_counts_what_is_twice_changed_and_missing(self):
        self.assertEqual([compared(["t01 account", "t01 account", "t02 x"], ["t01 account", "t02 account", "t03 account"]), compared([], RECORDS), compared(RECORDS, RECORDS), compared(RECORDS + RECORDS, RECORDS), compared(["t01 account"], [])],
                         [(1, 1, 1), (0, 0, 12), (0, 0, 0), (12, 0, 0), (0, 0, 0)], "a record is known by its first word: read twice, read with another text, or not read at all")

    def test_inputs_are_not_modified(self):
        records, shards, manifest = list(RECORDS), dict(SHARDS), {name: dict(entry) for name, entry in MANIFEST.items()}
        arrived = copied(SHARDS)
        before = dict(arrived)
        check(MANIFEST, arrived)
        read(arrived)
        compared(read(arrived), RECORDS)
        self.assertEqual([RECORDS, SHARDS, MANIFEST, arrived], [records, shards, manifest, before])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its check replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def check(manifest, arrived, hashed):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 2 hashes were computed while a name or a size was wrong\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        hashed = []
        self.assertEqual([starter.check(MANIFEST, starter.copied(SHARDS), hashed), hashed], [check(MANIFEST, copied(SHARDS)), ["shard-000", "shard-001"]],
                         "as shipped the practice file finds what the worked example finds, and computes the hash of the two shards that have the right size")

    def test_starter_check_catches_a_version_that_stops_at_the_first_name_or_size(self):
        body = self.ANSWER.replace('            problems.append(f"{name}: missing")\n            continue\n', '            problems.append(f"{name}: missing")\n            return problems\n')
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: three names and sizes are wrong that night; 2 were named", "every name and every size is looked at, because they cost nothing")

    def test_starter_check_catches_a_version_that_computes_no_hash_at_all(self):
        body = self.ANSWER.replace("    if problems:\n        return problems\n", "    return problems\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: a changed byte must still be found; got [] after 0 hashes", "when every name and size is right the hashes are what is left to find a changed byte")

    def test_starter_check_catches_a_version_that_stops_at_the_first_hash_that_is_right(self):
        body = self.ANSWER.replace('            problems.append(f"{name}: the right size, and another hash")\n', '            problems.append(f"{name}: the right size, and another hash")\n        else:\n            break\n')
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: a changed byte must still be found; got [] after 1 hashes")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def check(manifest, arrived, hashed):
    cheap, dear = [], []
    for name in sorted(set(manifest) | set(arrived)):
        if name not in manifest:
            dear.append(f"{name}: not in the manifest")
        elif name not in arrived:
            cheap.append(f"{name}: missing")
        elif len(arrived[name]) != manifest[name]["bytes"]:
            cheap.append(f"{name}: {len(arrived[name])} bytes where the manifest has {manifest[name]['bytes']}")
    if cheap or dear:
        return cheap + dear
    wrong = []
    for name in sorted(manifest):
        hashed.append(name)
        digest = hashlib.sha256(arrived[name])
        if digest.hexdigest() != manifest[name]["sha256"]:
            wrong.append(name + ": the right size, and another hash")
    return wrong'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_looks_at_every_name_and_size_first_and_hashes_only_when_all_are_right(self):
        module = practice_answer

        def run(arrived):
            hashed = []
            return module.check(MANIFEST, arrived, hashed), hashed

        every = ["shard-000", "shard-001", "shard-002", "shard-003"]
        changed = one_change("shard-001", SHARDS["shard-001"].replace(b"t05 billing", b"t05 bulling"))
        self.assertEqual([run(module.copied(SHARDS)), run(SHARDS), run(changed), run(one_change("shard-003", None)), run(one_change("shard-000-again", SHARDS["shard-000"])), run(one_change("shard-002", b"")),
                          run(one_change("shard-000", SHARDS["shard-001"])), module.check({}, {}, [])],
                         [(["shard-002: 15 bytes where the manifest has 30", "shard-003: missing", "shard-000-again: not in the manifest"], []), ([], every), (["shard-001: the right size, and another hash"], every), (["shard-003: missing"], []),
                          (["shard-000-again: not in the manifest"], []), (["shard-002: 0 bytes where the manifest has 30"], []), (["shard-000: the right size, and another hash"], every), []],
                         "a missing shard, a wrong size, or a file that the manifest does not have: no hash is computed; with all of those right, every shard is hashed, also after one hash was found wrong")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import hashlib", "# --- answer begins ---"), segment(source, "import hashlib", "def check(manifest, arrived, hashed):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn('            continue\n        hashed.append(name)\n', source, "as shipped the practice file computes a hash as soon as one shard has the right size")
        self.assertEqual([starter.RECORDS, starter.PER_SHARD, starter.write(RECORDS, PER_SHARD), starter.manifest_of(SHARDS), starter.copied(SHARDS)], [RECORDS, PER_SHARD, SHARDS, MANIFEST, copied(SHARDS)],
                         "the practice file has the records, the shards, the manifest, and the copy of the worked example")
        self.assertEqual([practice_answer.RECORDS, practice_answer.write(RECORDS, PER_SHARD), practice_answer.manifest_of(SHARDS), practice_answer.copied(SHARDS)], [RECORDS, SHARDS, MANIFEST, copied(SHARDS)])


class AnimationFixtures(unittest.TestCase):
    def test_shards_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "shards.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"per_shard": PER_SHARD, "records": list(RECORDS)})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["manifest"] == MANIFEST, trace["arrived"], trace["shipped"]["twice"], trace["shipped"]["changed"], trace["shipped"]["missing"], len(trace["shipped"]["records"]), trace["rule"]["problems"], trace["good"],
                          trace["practice"]["shipped"]["night"]["hashed"], trace["practice"]["answer"]["night"], trace["practice"]["answer"]["changed"]["hashed"]],
                         [True, {"shard-000": "t01 account\nt02 account\nt03 account\n", "shard-000-again": "t01 account\nt02 account\nt03 account\n", "shard-001": "t04 billing\nt05 bulling\nt06 billing\n", "shard-002": "t07 login\nt08 l"}, 3, 1, 5, 10,
                          ["shard-001: the right size, and another hash", "shard-002: 15 bytes where the manifest has 30", "shard-003: missing", "shard-000-again: not in the manifest"], {"problems": [], "records": 12}, ["shard-000", "shard-001"],
                          {"problems": ["shard-002: 15 bytes where the manifest has 30", "shard-003: missing", "shard-000-again: not in the manifest"], "hashed": []}, ["shard-000", "shard-001", "shard-002", "shard-003"]])


if __name__ == "__main__":
    unittest.main()
