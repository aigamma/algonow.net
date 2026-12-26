"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly, on real files in a temporary
directory: the source is stopped after every possible number of records, and
what a reader then finds is compared with what the bytes of a cut file hold
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import os
import tempfile
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, as_bytes, expected, failing, run_alone, run_source_alone
from atomic_write import practice_answer
from atomic_write.solution import FAILS_AFTER, TODAY, YESTERDAY, export, read, write_shipped, write_then_rename


class InAFolder(unittest.TestCase):
    """Every test gets an empty directory, and a path in it."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = folder.name
        self.path = os.path.join(self.folder, "tickets.jsonl")
        self.temporary = self.path + ".tmp"

    def bytes_of(self, path):
        with open(path, "rb") as file:
            return file.read()

    def fail(self, write, records, after, path=None):
        """Run `write` on a source that goes away after `after` records, and let the error pass."""
        with self.assertRaisesRegex(ConnectionError, "the source went away"):
            write(path or self.path, failing(records, after))


class WorkedExample(InAFolder):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_tickets_and_today_two_more(self):
        self.assertEqual([ticket["id"] for ticket in YESTERDAY], ["t01", "t02", "t03", "t04", "t05", "t06"])
        self.assertEqual([ticket["id"] for ticket in TODAY], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08"])
        self.assertEqual(TODAY[:6], YESTERDAY, "today's export holds yesterday's tickets, and two more")
        self.assertEqual({ticket["label"] for ticket in TODAY}, {"billing", "outage", "account"})
        self.assertTrue(all(sorted(ticket) == ["id", "label"] for ticket in TODAY))
        self.assertEqual(FAILS_AFTER, 3)

    def test_a_generator_hands_out_one_value_at_a_time_and_with_closes_the_file(self):
        source = export(TODAY, 2)
        self.assertEqual(next(source), TODAY[0], "nothing runs until a value is asked for")
        self.assertEqual(next(source), TODAY[1])
        with self.assertRaises(ConnectionError):
            next(source)
        with self.assertRaises(ZeroDivisionError):
            with open(self.path, "w", encoding="utf-8") as out:
                out.write("kept")
                1 / 0
        self.assertTrue(out.closed, "the with block closes the file when an error passes through it")
        self.assertEqual(self.bytes_of(self.path), b"kept", "and what was written before the error is in the file")
        self.assertEqual(json.loads(json.dumps({"id": "t01", "label": "billing"}) + "\n"), {"id": "t01", "label": "billing"})
        self.assertEqual(json.dumps({"id": "t01", "label": "billing"}), '{"id": "t01", "label": "billing"}')
        self.assertEqual(os.path.join("data", "tickets.jsonl").replace(os.sep, "/"), "data/tickets.jsonl")
        self.assertIs(os.path.exists(self.temporary), False)

    def test_export_hands_out_the_tickets_until_the_source_goes_away(self):
        self.assertEqual(list(export(TODAY, None)), TODAY)
        self.assertEqual(list(export(TODAY, 8)), TODAY, "a failure after the last ticket never comes")
        self.assertEqual(list(export([], None)), [])
        for after in range(8):
            seen = []
            with self.assertRaisesRegex(ConnectionError, "the source went away"):
                for ticket in export(TODAY, after):
                    seen.append(ticket)
            self.assertEqual(seen, TODAY[:after], after)
        self.assertIs(next(export(TODAY, None)), TODAY[0], "the tickets themselves are handed out, not copies")

    def test_what_shipped_writes_into_the_file_itself(self):
        write_shipped(self.path, YESTERDAY)
        self.assertEqual(self.bytes_of(self.path), as_bytes(YESTERDAY))
        self.assertEqual(read(self.path), YESTERDAY)
        self.fail(write_shipped, TODAY, 3)
        self.assertEqual(self.bytes_of(self.path), as_bytes(TODAY[:3]), "the first three records of today, and nothing of yesterday")
        self.assertEqual(read(self.path), TODAY[:3], "and the file reads cleanly")
        self.fail(write_shipped, TODAY, 0)
        self.assertEqual(self.bytes_of(self.path), b"", "the file is emptied the moment it is opened")
        self.assertEqual(os.listdir(self.folder), ["tickets.jsonl"], "no other file is made")

    def test_the_rule_leaves_the_file_alone_until_every_record_is_written(self):
        write_then_rename(self.path, YESTERDAY)
        self.assertEqual(self.bytes_of(self.path), as_bytes(YESTERDAY))
        self.assertEqual(os.listdir(self.folder), ["tickets.jsonl"], "after a run that ends, the temporary file is gone")
        self.fail(write_then_rename, TODAY, 3)
        self.assertEqual(self.bytes_of(self.path), as_bytes(YESTERDAY), "byte for byte yesterday's file")
        self.assertEqual(self.bytes_of(self.temporary), as_bytes(TODAY[:3]), "what was written is beside it, under the temporary name")
        self.assertEqual(sorted(os.listdir(self.folder)), ["tickets.jsonl", "tickets.jsonl.tmp"])
        write_then_rename(self.path, TODAY)
        self.assertEqual(self.bytes_of(self.path), as_bytes(TODAY))
        self.assertEqual(os.listdir(self.folder), ["tickets.jsonl"])

    def test_the_bytes_are_forced_to_the_disk_before_the_rename(self):
        calls = []
        real_fsync, real_replace = os.fsync, os.replace

        def fsync(descriptor):
            calls.append(("fsync", self.bytes_of(self.temporary)))
            return real_fsync(descriptor)

        def replace(source, target):
            calls.append(("replace", source, target))
            return real_replace(source, target)

        for write in (write_then_rename, practice_answer.write_then_rename):
            write(self.path, YESTERDAY)
            calls.clear()
            with mock.patch.object(os, "fsync", fsync), mock.patch.object(os, "replace", replace):
                write(self.path, TODAY)
            self.assertEqual([call[0] for call in calls], ["fsync", "replace"], "once each, and in this order")
            self.assertEqual(calls[0][1], as_bytes(TODAY), "at the fsync the buffer had been flushed: every byte was in the temporary file")
            self.assertEqual(calls[1][1:], (self.temporary, self.path), "the temporary file takes the place of the file")
            calls.clear()
            with mock.patch.object(os, "fsync", fsync), mock.patch.object(os, "replace", replace):
                self.fail(write, TODAY, 5)
            self.assertEqual(calls, [], "when the source goes away, nothing is forced and nothing is renamed")

    def test_a_reader_finds_a_whole_file_at_every_moment_with_the_rule(self):
        whole_shipped = whole_rule = 0
        for after in range(len(TODAY) + 1):
            shipped = os.path.join(self.folder, f"shipped-{after}.jsonl")
            rule = os.path.join(self.folder, f"rule-{after}.jsonl")
            write_shipped(shipped, YESTERDAY)
            write_then_rename(rule, YESTERDAY)
            if after < len(TODAY):
                self.fail(write_shipped, TODAY, after, shipped)
                self.fail(write_then_rename, TODAY, after, rule)
            else:
                write_shipped(shipped, failing(TODAY, None))
                write_then_rename(rule, failing(TODAY, None))
            self.assertEqual(read(shipped), TODAY[:after], f"as shipped, the first {after} records of today")
            self.assertEqual(read(rule), YESTERDAY if after < len(TODAY) else TODAY, f"with the rule, yesterday's file until today's is whole ({after})")
            whole_shipped += read(shipped) in (YESTERDAY, TODAY)
            whole_rule += read(rule) in (YESTERDAY, TODAY)
        self.assertEqual([whole_shipped, whole_rule], [2, 9], "as shipped the file is whole at 2 of 9 moments, and one of those is by chance")
        self.assertEqual(TODAY[:6], YESTERDAY, "the chance: today's first six records are yesterday's six")

    def test_on_a_first_run_that_fails_the_rule_leaves_no_file_at_all(self):
        self.fail(write_then_rename, TODAY, 3)
        self.assertIs(os.path.exists(self.path), False, "no file is better than a short one: the reader fails, and says so")
        with self.assertRaises(FileNotFoundError):
            read(self.path)
        self.assertEqual(os.listdir(self.folder), ["tickets.jsonl.tmp"])
        other = os.path.join(self.folder, "shipped.jsonl")
        self.fail(write_shipped, TODAY, 3, other)
        self.assertEqual(read(other), TODAY[:3], "as shipped there is a file, and it is short")

    def test_a_temporary_file_left_by_a_failed_run_is_written_over_by_the_next(self):
        write_then_rename(self.path, YESTERDAY)
        self.fail(write_then_rename, TODAY, 7)
        self.assertEqual(self.bytes_of(self.temporary), as_bytes(TODAY[:7]))
        self.fail(write_then_rename, TODAY, 2)
        self.assertEqual(self.bytes_of(self.temporary), as_bytes(TODAY[:2]), "started again from nothing, not added to")
        write_then_rename(self.path, TODAY[:1])
        self.assertEqual(read(self.path), TODAY[:1])
        self.assertIs(os.path.exists(self.temporary), False)

    def test_each_record_is_one_line_of_json_whatever_its_text(self):
        records = [{"id": "x1", "text": "two\nlines"}, {"id": "x2", "text": 'she said "no"'}, {"id": "x3", "text": "caf\u00e9 \u65e5\u672c"}]
        for write in (write_shipped, write_then_rename):
            write(self.path, records)
            data = self.bytes_of(self.path)
            self.assertEqual(data.count(b"\n"), 3, "a line break inside a value does not break the line")
            self.assertNotIn(b"\r", data, "the same bytes on every system")
            self.assertEqual(data, as_bytes(records))
            self.assertEqual(read(self.path), records)
        write_then_rename(self.path, [])
        self.assertEqual(self.bytes_of(self.path), b"", "no records: an empty file takes the place of the old one, which is the practice variation")

    def test_read_gives_the_records_and_fails_on_a_line_that_is_cut(self):
        with open(self.path, "wb") as file:
            file.write(as_bytes(TODAY))
        self.assertEqual(read(self.path), TODAY)
        with open(self.path, "wb") as file:
            file.write(as_bytes(TODAY)[:-12])
        with self.assertRaises(ValueError):
            read(self.path)
        with open(self.path, "wb") as file:
            file.write(b"")
        self.assertEqual(read(self.path), [])

    def test_inputs_are_not_modified_and_any_source_of_records_will_do(self):
        before = copy.deepcopy(TODAY)
        for write in (write_shipped, write_then_rename):
            for records in (TODAY, tuple(TODAY), iter(TODAY), export(TODAY, None)):
                write(self.path, records)
                self.assertEqual(read(self.path), TODAY)
        self.assertEqual(TODAY, before)
        self.assertEqual(YESTERDAY, before[:6])


class PracticeVariation(InAFolder):
    def edited_starter(self, body):
        """The starter with its write_then_rename replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def write_then_rename(path, records):")
        end = starter.index("def read(path):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, before="", after_block='    if written == 0:\n        os.remove(temporary)\n        raise ValueError("no records: the file is left as it was")\n    os.replace(temporary, path)'):
        return ('def write_then_rename(path, records):\n' + before + '    temporary = path + ".tmp"\n    written = 0\n'
                '    with open(temporary, "w", encoding="utf-8", newline="\\n") as out:\n        for record in records:\n'
                '            out.write(json.dumps(record) + "\\n")\n            written += 1\n        out.flush()\n        os.fsync(out.fileno())\n' + after_block)

    NO_ERROR = "NOT OK: an export with no records must be refused with ValueError; no error was raised, and the file now holds "
    TOO_LATE = "NOT OK: the refusal came too late: the file must still hold yesterday's 6 records, and it holds 0"
    LITTER = "NOT OK: the empty temporary file is still there: remove it before the error is raised"
    NO_LENGTH = "NOT OK: the records can come one at a time from a source that has no length: count them as they are written"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.NO_ERROR + "0 records\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_the_answer_as_built_here_passes_the_checks(self):
        result = run_source_alone(self.edited_starter(self.version()))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_starter_check_catches_a_version_that_leaves_quietly(self):
        quiet = self.version(after_block='    if written == 0:\n        os.remove(temporary)\n        return\n    os.replace(temporary, path)')
        self.assertEqual(self.first_line_of(quiet), self.NO_ERROR + "6 records", "the file is safe, and nobody is told that the export was empty")

    def test_starter_check_catches_a_version_that_refuses_after_the_rename(self):
        late = self.version(after_block='    os.replace(temporary, path)\n    if written == 0:\n        raise ValueError("no records")')
        self.assertEqual(self.first_line_of(late), self.TOO_LATE)

    def test_starter_check_catches_a_version_that_leaves_the_temporary_file(self):
        litter = self.version(after_block='    if written == 0:\n        raise ValueError("no records: the file is left as it was")\n    os.replace(temporary, path)')
        self.assertEqual(self.first_line_of(litter), self.LITTER)

    def test_starter_check_catches_a_version_that_asks_for_the_length_of_the_source(self):
        length = self.version(before='    if len(records) == 0:\n        raise ValueError("no records: the file is left as it was")\n')
        self.assertEqual(self.first_line_of(length), self.NO_LENGTH)

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def write_then_rename(path, records):
    source = iter(records)
    try:
        first = next(source)
    except StopIteration:
        raise ValueError("no records: the file is left as it was")
    temporary = path + ".tmp"
    with open(temporary, "w", encoding="utf-8", newline="\\n") as out:
        out.write(json.dumps(first) + "\\n")
        for record in source:
            out.write(json.dumps(record) + "\\n")
        out.flush()
        os.fsync(out.fileno())
    os.replace(temporary, path)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_refuses_an_export_with_no_records_and_leaves_the_file_as_it_was(self):
        write = practice_answer.write_then_rename
        self.assertEqual([practice_answer.YESTERDAY, practice_answer.TODAY], [YESTERDAY, TODAY], "the practice has the tickets of the worked example")
        write(self.path, YESTERDAY)
        for nothing in ([], (), iter([]), failing([], None)):
            with self.assertRaisesRegex(ValueError, "no records: the file is left as it was"):
                write(self.path, nothing)
            self.assertEqual(self.bytes_of(self.path), as_bytes(YESTERDAY))
            self.assertEqual(os.listdir(self.folder), ["tickets.jsonl"], "and no temporary file is left")
        write(self.path, TODAY[:1])
        self.assertEqual(practice_answer.read(self.path), TODAY[:1], "one record is enough")
        write(self.path, export(TODAY, None))
        self.assertEqual(self.bytes_of(self.path), as_bytes(TODAY))
        self.fail(write, YESTERDAY, 2)
        self.assertEqual(self.bytes_of(self.path), as_bytes(TODAY), "a source that goes away still leaves the file alone")
        self.assertEqual(self.bytes_of(self.temporary), as_bytes(YESTERDAY[:2]))
        self.fail(write, YESTERDAY, 0)
        self.assertEqual(self.bytes_of(self.path), as_bytes(TODAY), "also when it goes away before the first record: that is a failure, not an empty export")
        first = os.path.join(self.folder, "first.jsonl")
        with self.assertRaises(ValueError):
            write(first, [])
        self.assertEqual(sorted(os.listdir(self.folder)), ["tickets.jsonl", "tickets.jsonl.tmp"], "on a first run with no records, no file is made")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import json"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def write_then_rename(path, records):"))
        self.assertEqual(segment(answer, "def read(path):"), segment(starter, "def read(path):"))
        self.assertEqual(segment(starter, "YESTERDAY = [", "def write_then_rename("), segment(text, "YESTERDAY = [", "FAILS_AFTER = 3") + "\n\n", "the practice has the tickets of the worked example")
        self.assertEqual(segment(starter, '    temporary = path + ".tmp"', "def read(path):"), segment(text, '    temporary = path + ".tmp"', "def read(path):"), "its write_then_rename is the worked one")
        self.assertEqual(segment(starter, "def read(path):", 'if __name__ == "__main__":'), segment(text, "def read(path):", 'if __name__ == "__main__":'), "and so is its read")


def derive_trace():
    """Everything the animation shows, from the real functions on real
    files: what the file and the temporary file hold after a run that
    failed, both ways, after the run again, at every moment of a write, and
    in the practice variation."""
    ids = lambda records: [record["id"] for record in records]
    with tempfile.TemporaryDirectory() as folder:
        shipped, rule = os.path.join(folder, "shipped.jsonl"), os.path.join(folder, "tickets.jsonl")
        write_shipped(shipped, YESTERDAY)
        write_then_rename(rule, YESTERDAY)
        for write, path in ((write_shipped, shipped), (write_then_rename, rule)):
            try:
                write(path, export(TODAY, FAILS_AFTER))
            except ConnectionError:
                pass
        failed = {"shipped": {"file": ids(read(shipped))}, "rule": {"file": ids(read(rule)), "temporary": ids(read(rule + ".tmp"))}}
        write_then_rename(rule, TODAY)
        again = {"file": ids(read(rule)), "temporary": os.path.exists(rule + ".tmp")}
        moments = []
        for after in range(len(TODAY) + 1):
            one, other = os.path.join(folder, f"s{after}.jsonl"), os.path.join(folder, f"r{after}.jsonl")
            write_shipped(one, YESTERDAY)
            write_then_rename(other, YESTERDAY)
            for write, path in ((write_shipped, one), (write_then_rename, other)):
                try:
                    write(path, export(TODAY, after))
                except ConnectionError:
                    pass
            moments.append({"written": after, "shipped": len(read(one)), "rule": len(read(other))})
        practice = os.path.join(folder, "practice.jsonl")
        practice_answer.write_then_rename(practice, YESTERDAY)
        try:
            practice_answer.write_then_rename(practice, iter([]))
            refused = None
        except ValueError as error:
            refused = str(error)
        after_refusal = {"refused": refused, "file": len(read(practice)), "temporary": os.path.exists(practice + ".tmp")}
    return {
        "yesterday": ids(YESTERDAY),
        "today": ids(TODAY),
        "failsAfter": FAILS_AFTER,
        "shipped": failed["shipped"],
        "rule": failed["rule"],
        "again": again,
        "moments": moments,
        "practice": after_refusal,
    }


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"failsAfter": FAILS_AFTER, "yesterday": YESTERDAY, "today": TODAY})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
