"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly, on real files in a temporary
directory: the source is stopped after every possible number of records, and
what a reader then finds is compared with what the bytes of a cut file hold
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import os
import re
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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions on real
    files: what the file and the temporary file hold after a run that
    failed, both ways, after the run again, at every moment of a write, and
    in the practice variation. Of the lesson's own night, or of any input of
    the same fields, whose records and failure the real functions are given
    in place of the lesson's."""
    if data is None:
        yesterday, today, fails_after = YESTERDAY, TODAY, FAILS_AFTER
    else:
        yesterday, today, fails_after = data["yesterday"], data["today"], data["failsAfter"]
        # A whole number written with a decimal, as JSON may write 3.0, is the whole number JavaScript reads.
        if isinstance(fails_after, float) and fails_after.is_integer():
            fails_after = int(fails_after)
    ids = lambda records: [record["id"] for record in records]
    with tempfile.TemporaryDirectory() as folder:
        shipped, rule = os.path.join(folder, "shipped.jsonl"), os.path.join(folder, "tickets.jsonl")
        write_shipped(shipped, yesterday)
        write_then_rename(rule, yesterday)
        for write, path in ((write_shipped, shipped), (write_then_rename, rule)):
            try:
                write(path, export(today, fails_after))
            except ConnectionError:
                pass
        failed = {"shipped": {"file": ids(read(shipped))}, "rule": {"file": ids(read(rule)), "temporary": ids(read(rule + ".tmp"))}}
        write_then_rename(rule, today)
        again = {"file": ids(read(rule)), "temporary": os.path.exists(rule + ".tmp")}
        moments = []
        for after in range(len(today) + 1):
            one, other = os.path.join(folder, f"s{after}.jsonl"), os.path.join(folder, f"r{after}.jsonl")
            write_shipped(one, yesterday)
            write_then_rename(other, yesterday)
            for write, path in ((write_shipped, one), (write_then_rename, other)):
                try:
                    write(path, export(today, after))
                except ConnectionError:
                    pass
            moments.append({"written": after, "shipped": len(read(one)), "rule": len(read(other))})
        practice = os.path.join(folder, "practice.jsonl")
        practice_answer.write_then_rename(practice, yesterday)
        try:
            practice_answer.write_then_rename(practice, iter([]))
            refused = None
        except ValueError as error:
            refused = str(error)
        after_refusal = {"refused": refused, "file": len(read(practice)), "temporary": os.path.exists(practice + ".tmp")}
    return {
        "yesterday": ids(yesterday),
        "today": ids(today),
        "failsAfter": fails_after,
        "shipped": failed["shipped"],
        "rule": failed["rule"],
        "again": again,
        "moments": moments,
        "practice": after_refusal,
    }


# The limits of the figure (atomicWriteModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any nightly write whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "this nightly write cannot be drawn truthfully: "
FIELDS = ["failsAfter", "yesterday", "today"]
SEVERAL = 2     # the captions count yesterday's records, those written before the failure and those missing after it as several
ROWS = 8        # a box is as high as tonight's records, and with 9 the count under it would reach the first line under the boxes
LONGEST = 25    # a record's id and label, two spaces apart, fit its bar in 25 characters
CHAR = 6.3      # a character of the 10.5 px text, 0.6 em, as the audits measure it
LIMITS = ["fields", "yesterday", "today", "record", "fails"]
DURATION = {"intro": 4.2, "opened": 4.2, "failed": 4.6, "temporary": 4.6, "again": 4.2, "rename": 4.6, "practice": 4.4}
FURTHER_CAPTIONS = [
    [
        "Yesterday's file holds 5 records. Tonight's run will write 8, and the trainer reads the file in the morning.",
        "As shipped, the job opens the file itself for writing. That empties it at once: yesterday's 5 records are gone before one new record is written.",
        "The source goes away after 6 records. The file holds 6 records and reads cleanly, and nothing says that 2 are missing.",
        "With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's 5 records.",
        "The run again starts the temporary file from nothing, and this time it writes all 8 records.",
        "One rename puts the new file in place of the old one. A reader finds 5 records before it and 8 after it, and never anything between.",
        "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
    ],
    [
        "Yesterday's file holds 4 records. Tonight's run will write 7, and the trainer reads the file in the morning.",
        "As shipped, the job opens the file itself for writing. That empties it at once: yesterday's 4 records are gone before one new record is written.",
        "The source goes away after 4 records. The file holds 4 records and reads cleanly, and nothing says that 3 are missing.",
        "With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's 4 records.",
        "The run again starts the temporary file from nothing, and this time it writes all 7 records.",
        "One rename puts the new file in place of the old one. A reader finds 4 records before it and 7 after it, and never anything between.",
        "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_whole(value):
    """A whole number as JavaScript's Number.isInteger reads it from JSON: a bool is no number, 3.0 is the whole number
    3, and a whole number too large for a double is Infinity, which is not whole."""
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        number = float(value)
    except OverflowError:
        return False
    return math.isfinite(number) and number.is_integer()


def is_text(value):
    """One or more characters from the space to the tilde, each 0.6 em wide, which json.dumps writes as they are."""
    return isinstance(value, str) and re.fullmatch(r"[\x20-\x7e]+", value) is not None


def row_of(ticket):
    """A record as its bar writes it: its id and its label, two spaces apart."""
    return f"{ticket['id']}  {ticket['label']}"


def is_ticket(ticket):
    """Exactly an id and a label, each a text the figure can write, the two together in at most 25 characters."""
    return keyed(ticket, ["id", "label"]) and is_text(ticket["id"]) and is_text(ticket["label"]) and len(row_of(ticket)) <= LONGEST


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    fails_after, yesterday, today = data["failsAfter"], data["yesterday"], data["today"]
    if not (isinstance(yesterday, list) and SEVERAL <= len(yesterday) < ROWS):
        return "yesterday"
    if not (isinstance(today, list) and len(yesterday) < len(today) <= ROWS):
        return "today"
    if not all(is_ticket(ticket) for ticket in yesterday + today):
        return "record"
    if not (is_whole(fails_after) and SEVERAL <= float(fails_after) <= len(today) - SEVERAL):
        return "fails"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    old, all_, some = len(trace["yesterday"]), len(trace["today"]), len(trace["shipped"]["file"])
    return [
        ("intro", DURATION["intro"], f"Yesterday's file holds {old} records. Tonight's run will write {all_}, and the trainer reads the file in the morning."),
        ("opened", DURATION["opened"], f"As shipped, the job opens the file itself for writing. That empties it at once: yesterday's {old} records are gone before one new record is written."),
        ("failed", DURATION["failed"], f"The source goes away after {some} records. The file holds {some} records and reads cleanly, and nothing says that {all_ - some} are missing."),
        ("temporary", DURATION["temporary"], f"With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's {len(trace['rule']['file'])} records."),
        ("again", DURATION["again"], f"The run again starts the temporary file from nothing, and this time it writes all {len(trace['again']['file'])} records."),
        ("rename", DURATION["rename"], f"One rename puts the new file in place of the old one. A reader finds {old} records before it and {all_} after it, and never anything between."),
        ("practice", DURATION["practice"], "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file."),
    ]


def lines_of(trace):
    """The five lines under the boxes of the finished picture, as drawScene writes them."""
    some, old, all_ = len(trace["rule"]["temporary"]), len(trace["yesterday"]), len(trace["today"])
    seen = [moment["shipped"] for moment in trace["moments"]]
    return [
        f"as shipped: the file holds {some} records and reads cleanly; yesterday it held {old}",
        f"with the rule: the file still holds yesterday's {len(trace['rule']['file'])} records; the {some} new ones are in the temporary file",
        f"the run again, to its end: {len(trace['again']['file'])} records in the file, and no temporary file",
        f"at any moment of the write a reader finds {old} records or {all_} with the rule; as shipped, any number from {min(seen)} to {max(seen)}",
        "practice: an export with no records is refused, and the file is left as it was",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# night, the returns queue or the sign-in queue with changes, a path and a value each (GONE takes the name away), or
# a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without failsAfter", "base": "lesson", "changes": [[["failsAfter"], "@gone@"]], "key": "fields"},
  {"name": "an input without yesterday's records", "base": "lesson", "changes": [[["yesterday"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fourth field, the name of the file", "base": "lesson", "changes": [[["file"], "tickets.jsonl"]], "key": "fields"},
  {"name": "an input with fails_after for failsAfter", "base": "lesson", "changes": [[["failsAfter"], "@gone@"], [["fails_after"], 3]], "key": "fields"},
  {"name": "an input that is a list of the three values", "base": null, "input": [3, [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3, "key": "fields"},
  {"name": "an input with a fourth field named __proto__", "base": null, "input": {"failsAfter": 3, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}], "__proto__": {"failsAfter": 4}}, "key": "fields"},
  {"name": "yesterday's file of 1 record", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}]]], "key": "yesterday"},
  {"name": "yesterday's file of 2 records, the fewest", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}]]], "key": null},
  {"name": "yesterday's file of no records", "base": "lesson", "changes": [[["yesterday"], []]], "key": "yesterday"},
  {"name": "yesterday's file of 7 records, the most", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}]]], "key": null},
  {"name": "yesterday's file of 8 records, as many as tonight's", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]]], "key": "yesterday"},
  {"name": "yesterday's records that are an object", "base": "lesson", "changes": [[["yesterday"], {"t01": "billing"}]], "key": "yesterday"},
  {"name": "yesterday's records that are a text", "base": "lesson", "changes": [[["yesterday"], "t01 t02 t03"]], "key": "yesterday"},
  {"name": "yesterday's records that are a text of 7 characters, as long as a list the limits allow", "base": "lesson", "changes": [[["yesterday"], "tickets"]], "key": "yesterday"},
  {"name": "yesterday's records that are null", "base": "lesson", "changes": [[["yesterday"], null]], "key": "yesterday"},
  {"name": "yesterday's records that are a count, 6", "base": "lesson", "changes": [[["yesterday"], 6]], "key": "yesterday"},
  {"name": "tonight's export of 6 records, as many as yesterday's", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}]]], "key": "today"},
  {"name": "tonight's export of 7 records, one more than yesterday's", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}]]], "key": null},
  {"name": "tonight's export of 5 records, fewer than yesterday's", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}]]], "key": "today"},
  {"name": "tonight's export of 9 records, a box 9 rows high", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}, {"id": "t09", "label": "outage"}]]], "key": "today"},
  {"name": "the sign-in queue with tonight's export of 8 records, the most", "base": "signin", "changes": [[["today"], [{"id": "s01", "label": "password"}, {"id": "s02", "label": "two-factor"}, {"id": "s03", "label": "locked out"}, {"id": "s04", "label": "new device"}, {"id": "s05", "label": "password"}, {"id": "s06", "label": "locked out"}, {"id": "s07", "label": "two-factor"}, {"id": "s08", "label": "password"}]]], "key": null},
  {"name": "the sign-in queue with tonight's export of 5 records, one more than yesterday's", "base": "signin", "changes": [[["today"], [{"id": "s01", "label": "password"}, {"id": "s02", "label": "two-factor"}, {"id": "s03", "label": "locked out"}, {"id": "s04", "label": "new device"}, {"id": "s05", "label": "password"}]], [["failsAfter"], 3]], "key": null},
  {"name": "tonight's records that are an object", "base": "lesson", "changes": [[["today"], {"t01": "billing"}]], "key": "today"},
  {"name": "tonight's records that are a text of 7 characters, as long as a list the limits allow", "base": "lesson", "changes": [[["today"], "tonight"]], "key": "today"},
  {"name": "tonight's records that are null", "base": "lesson", "changes": [[["today"], null]], "key": "today"},
  {"name": "tonight's records that are a count, 8", "base": "lesson", "changes": [[["today"], 8]], "key": "today"},
  {"name": "a label of 20 characters, its record 25 with its id", "base": "lesson", "changes": [[["today", 7, "label"], "xxxxxxxxxxxxxxxxxxxx"]], "key": null},
  {"name": "a label of 21 characters, its record 26 with its id", "base": "lesson", "changes": [[["today", 7, "label"], "xxxxxxxxxxxxxxxxxxxxx"]], "key": "record"},
  {"name": "an id of 16 characters before billing, its record 25", "base": "lesson", "changes": [[["yesterday", 0, "id"], "xxxxxxxxxxxxxxxx"], [["today", 0, "id"], "xxxxxxxxxxxxxxxx"]], "key": null},
  {"name": "an id of 17 characters before billing, its record 26", "base": "lesson", "changes": [[["yesterday", 0, "id"], "xxxxxxxxxxxxxxxxx"], [["today", 0, "id"], "xxxxxxxxxxxxxxxxx"]], "key": "record"},
  {"name": "a label and an id of one character each", "base": "lesson", "changes": [[["today", 3, "label"], "a"], [["today", 3, "id"], "b"]], "key": null},
  {"name": "a label of the space and the tilde, the ends of printable ASCII", "base": "lesson", "changes": [[["today", 1, "label"], " ~"]], "key": null},
  {"name": "a label with a character under the space, 31", "base": "lesson", "changes": [[["today", 1, "label"], "out\u001fage"]], "key": "record"},
  {"name": "a label with the character after the tilde, 127", "base": "lesson", "changes": [[["today", 1, "label"], "outage"]], "key": "record"},
  {"name": "a label with a tab", "base": "lesson", "changes": [[["today", 1, "label"], "out\tage"]], "key": "record"},
  {"name": "a label with a line break", "base": "lesson", "changes": [[["today", 1, "label"], "out\nage"]], "key": "record"},
  {"name": "a label with a letter outside ASCII, e with an accent", "base": "lesson", "changes": [[["today", 1, "label"], "café"]], "key": "record"},
  {"name": "a label with a character beyond the basic plane, a face", "base": "lesson", "changes": [[["today", 1, "label"], "ok😀"]], "key": "record"},
  {"name": "a label that is a lone surrogate", "base": "lesson", "changes": [[["today", 1, "label"], "\ud800"]], "key": "record"},
  {"name": "an empty label", "base": "lesson", "changes": [[["today", 2, "label"], ""]], "key": "record"},
  {"name": "an empty id", "base": "lesson", "changes": [[["today", 2, "id"], ""]], "key": "record"},
  {"name": "an id that is a number, 3", "base": "lesson", "changes": [[["today", 2, "id"], 3]], "key": "record"},
  {"name": "an id that is true", "base": "lesson", "changes": [[["today", 2, "id"], true]], "key": "record"},
  {"name": "a label that is null", "base": "lesson", "changes": [[["today", 2, "label"], null]], "key": "record"},
  {"name": "a record with a third field, its queue", "base": "lesson", "changes": [[["today", 4], {"id": "t05", "label": "outage", "queue": "support"}]], "key": "record"},
  {"name": "a record without its label", "base": "lesson", "changes": [[["today", 4], {"id": "t05"}]], "key": "record"},
  {"name": "a record that is a list of its id and label", "base": "lesson", "changes": [[["today", 4], ["t05", "outage"]]], "key": "record"},
  {"name": "a record that is null", "base": "lesson", "changes": [[["today", 4], null]], "key": "record"},
  {"name": "a record that is its id alone, a text", "base": "lesson", "changes": [[["today", 4], "t05"]], "key": "record"},
  {"name": "yesterday's first record with a label of 21 characters", "base": "lesson", "changes": [[["yesterday", 0, "label"], "xxxxxxxxxxxxxxxxxxxxx"]], "key": "record"},
  {"name": "an odd record in each list, refused at yesterday's first", "base": "lesson", "changes": [[["yesterday", 5, "label"], ""], [["today", 0, "label"], ""]], "key": "record"},
  {"name": "the returns queue with a label of 20 characters on its last record", "base": "returns", "changes": [[["today", 7, "label"], "damaged, then resent"]], "key": null},
  {"name": "a label with a double quote and a backslash, which json.dumps escapes in the file", "base": "lesson", "changes": [[["today", 6, "label"], "a \"b\" \\c"]], "key": null},
  {"name": "records with the label before the id, which json.dumps writes in that order", "base": "lesson", "changes": [[["yesterday", 4], {"label": "outage", "id": "t05"}], [["today", 4], {"label": "outage", "id": "t05"}]], "key": null},
  {"name": "a record with a third field named __proto__", "base": "lesson", "changes": [[["today", 4], {"id": "t05", "label": "outage", "__proto__": "x"}]], "key": "record"},
  {"name": "a record of yesterday's different from tonight's, with the same id", "base": "lesson", "changes": [[["yesterday", 1, "label"], "outage, fixed"]], "key": null},
  {"name": "two records of tonight's with the same id", "base": "lesson", "changes": [[["today", 7, "id"], "t07"]], "key": null},
  {"name": "a source that goes away after 1 record", "base": "lesson", "changes": [[["failsAfter"], 1]], "key": "fails"},
  {"name": "a source that goes away after 2 records, the fewest", "base": "lesson", "changes": [[["failsAfter"], 2]], "key": null},
  {"name": "a source that goes away after 6 of 8 records, the most", "base": "lesson", "changes": [[["failsAfter"], 6]], "key": null},
  {"name": "a source that goes away after 7 of 8 records", "base": "lesson", "changes": [[["failsAfter"], 7]], "key": "fails"},
  {"name": "a source that goes away after all 8 records, a night that goes well", "base": "lesson", "changes": [[["failsAfter"], 8]], "key": "fails"},
  {"name": "a source that goes away at once, after 0", "base": "lesson", "changes": [[["failsAfter"], 0]], "key": "fails"},
  {"name": "a source that goes away after -1", "base": "lesson", "changes": [[["failsAfter"], -1]], "key": "fails"},
  {"name": "a source that goes away after 3.5", "base": "lesson", "changes": [[["failsAfter"], 3.5]], "key": "fails"},
  {"name": "a source that goes away after 3.0, a whole number written with a decimal", "base": "lesson", "changes": [[["failsAfter"], 3.0]], "key": null},
  {"name": "a source that goes away after the text 3", "base": "lesson", "changes": [[["failsAfter"], "3"]], "key": "fails"},
  {"name": "a source that goes away after true", "base": "lesson", "changes": [[["failsAfter"], true]], "key": "fails"},
  {"name": "a source that goes away after null", "base": "lesson", "changes": [[["failsAfter"], null]], "key": "fails"},
  {"name": "a source that goes away after a whole number too large for a double", "base": "lesson", "changes": [[["failsAfter"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "fails"},
  {"name": "a source that goes away after 1e300", "base": "lesson", "changes": [[["failsAfter"], 1e+300]], "key": "fails"},
  {"name": "the returns queue with the source gone after 7 of 8", "base": "returns", "changes": [[["failsAfter"], 7]], "key": "fails"},
  {"name": "the returns queue with the source gone after 2", "base": "returns", "changes": [[["failsAfter"], 2]], "key": null},
  {"name": "the sign-in queue with the source gone after 5 of 7, the most", "base": "signin", "changes": [[["failsAfter"], 5]], "key": null},
  {"name": "the sign-in queue with the source gone after 6 of 7", "base": "signin", "changes": [[["failsAfter"], 6]], "key": "fails"},
  {"name": "the sign-in queue with 5 tonight and the source gone after 4 of 5", "base": "signin", "changes": [[["today"], [{"id": "s01", "label": "password"}, {"id": "s02", "label": "two-factor"}, {"id": "s03", "label": "locked out"}, {"id": "s04", "label": "new device"}, {"id": "s05", "label": "password"}]]], "key": "fails"},
  {"name": "yesterday's file of 8 records and a source gone after 1, refused at yesterday's first", "base": "lesson", "changes": [[["yesterday"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]], [["failsAfter"], 1]], "key": "yesterday"},
  {"name": "tonight's export of 9 and an empty label, refused at tonight's first", "base": "lesson", "changes": [[["today"], [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"}, {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"}, {"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}, {"id": "t09", "label": ""}]]], "key": "today"},
  {"name": "an empty label and a source gone after 0, refused at the record first", "base": "lesson", "changes": [[["today", 1, "label"], ""], [["failsAfter"], 0]], "key": "record"},
  {"name": "a fourth field and yesterday's of 1, refused at the fields first", "base": "lesson", "changes": [[["file"], "x"], [["yesterday"], [{"id": "t01", "label": "billing"}]]], "key": "fields"},
  {"name": "a night of 2 records yesterday, 4 tonight, and the source gone after 2, the smallest drawn", "base": null, "input": {"failsAfter": 2, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}, {"id": "t04", "label": "billing"}]}, "key": null},
  {"name": "a night of 7 records yesterday, 8 tonight, and the source gone after 6, the largest drawn", "base": null, "input": {"failsAfter": 6, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}, {"id": "t04", "label": "billing"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "account"}, {"id": "t07", "label": "billing"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}, {"id": "t04", "label": "billing"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "account"}, {"id": "t07", "label": "billing"}, {"id": "t08", "label": "outage"}]}, "key": null},
  {"name": "a night of 2 records yesterday, 3 tonight, and the source gone after 2", "base": null, "input": {"failsAfter": 2, "yesterday": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}], "today": [{"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "account"}]}, "key": "fails"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
    returns, signin = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "returns": returns, "signin": signin}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"failsAfter": FAILS_AFTER, "yesterday": YESTERDAY, "today": TODAY})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "Yesterday's file holds 6 records. Tonight's run will write 8, and the trainer reads the file in the morning.",
    "As shipped, the job opens the file itself for writing. That empties it at once: yesterday's 6 records are gone before one new record is written.",
    "The source goes away after 3 records. The file holds 3 records and reads cleanly, and nothing says that 5 are missing.",
    "With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's 6 records.",
    "The run again starts the temporary file from nothing, and this time it writes all 8 records.",
    "One rename puts the new file in place of the old one. A reader finds 6 records before it and 8 after it, and never anything between.",
    "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
]

# The sweep of the count tests, the same in both suites: the lesson's night with the source going away after -1 to 9
# records; nights of 0 to 8 records yesterday and 0 to 9 tonight, the source going away after 2; the lesson's night with
# the label of tonight's last record of 1 to 24 characters, and with the id of yesterday's first of 1 to 24; with the
# label of tonight's second record an a and then each character from 30 to 128; the returns queue with the source going
# away after 0 to 8 records; and the sign-in queue with yesterday's file holding the first 0 to 7 of tonight's records.
SWEEP_LABELS = ["billing", "outage", "account", "refund", "lost parcel", "password", "two-factor", "new device", "exchange"]


def sweep_tickets(count):
    """`count` records of the sweep, n01 onward, their labels in turn."""
    return [{"id": f"n{place + 1:02d}", "label": SWEEP_LABELS[place % len(SWEEP_LABELS)]} for place in range(count)]


def sweep_letters(count, first):
    """`count` letters from `first` onward, starting again after 26."""
    return "".join(chr(first + place % 26) for place in range(count))


def sweep_night(base, change):
    """A copy of a night with one change made."""
    night = copy.deepcopy(base)
    change(night)
    return night


def sweep_inputs():
    """Every night of the sweep, with its kind and what it is."""
    lesson = own_night()
    returns, signin = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    for after in range(-1, 10):
        yield "fails", f"the lesson's night, the source gone after {after}", sweep_night(lesson, lambda night: night.update(failsAfter=after))
    for old in range(0, 9):
        for all_ in range(0, 10):
            yield "nights", f"{old} records yesterday and {all_} tonight, the source gone after 2", {"failsAfter": 2, "yesterday": sweep_tickets(old), "today": sweep_tickets(all_)}
    for length in range(1, 25):
        yield "labels", f"tonight's last label of {length} characters", sweep_night(lesson, lambda night: night["today"][7].update(label=sweep_letters(length, 97)))
    for length in range(1, 25):
        yield "ids", f"yesterday's first id of {length} characters", sweep_night(lesson, lambda night: night["yesterday"][0].update(id=sweep_letters(length, 65)))
    for code in range(30, 129):
        yield "characters", f"tonight's second label an a and the character {code}", sweep_night(lesson, lambda night: night["today"][1].update(label="a" + chr(code)))
    for after in range(0, 9):
        yield "returns", f"the returns queue, the source gone after {after}", sweep_night(returns, lambda night: night.update(failsAfter=after))
    for old in range(0, 8):
        yield "signins", f"the sign-in queue with yesterday's file the first {old} of tonight's records", sweep_night(
            signin, lambda night: night.update(yesterday=[dict(ticket) for ticket in night["today"][:old]]))


def as_javascript_whole(value):
    """A number as JSON hands it to JavaScript, when that is a whole number: True is no number there, 3.0 is the whole
    number 3, and any whole number this large is out of every limit, whether JavaScript reads it as a double or as
    Infinity. None otherwise."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if isinstance(value, float):
        return int(value) if math.isfinite(value) and value == int(value) else None
    return value if abs(value) < 2 ** 53 else None


def printable(value):
    """A text the figure can write: one character or more, each from the space to the tilde."""
    return isinstance(value, str) and len(value) > 0 and all(" " <= character <= "~" for character in value)


# The geometry that sets the limits, written here again: a box is 22 px a row of tonight's records and 8 px more from
# 96 px, the count of its records stands 18 px under it and reaches 2.31 px under its baseline, and the first line under
# the boxes reaches 8.19 px above its own, at 330; a record's id and label start 14 px into its box, 6.3 px a character,
# and its bar ends 174 px in. Each keeps at least 1 px from the other.
def count_clear(rows):
    return 96 + 22 * rows + 8 + 18 + 2.31 + 1 <= 330 - 8.19


def row_fits(record):
    return 14 + len(f"{record['id']}  {record['label']}") * 6.3 + 1 <= 174


def conditions(data):
    """What must hold for the figure to draw a night, worked out another way. Each is asked only once those before it
    hold."""
    def records():
        return data["yesterday"] + data["today"]

    def night():
        return isinstance(data, dict) and sorted(data) == sorted(FIELDS)

    def is_record(value):
        return isinstance(value, dict) and sorted(value) == ["id", "label"]

    def fails():
        whole = as_javascript_whole(data["failsAfter"])
        return whole is not None and whole >= 2 and len(data["today"]) - whole >= 2

    return [
        ("the input is a night: the record the source goes away after, yesterday's records and tonight's", night),
        ("yesterday's file holds several records, fewer than a box of the most rows", lambda: isinstance(data["yesterday"], list) and 2 <= len(data["yesterday"]) <= 7),
        ("tonight's export holds more records than yesterday's file, and the count under its box keeps clear of the lines",
         lambda: isinstance(data["today"], list) and len(data["today"]) > len(data["yesterday"]) and count_clear(len(data["today"]))),
        ("every record is an id and a label, printable, written inside its bar",
         lambda: all(is_record(record) and printable(record["id"]) and printable(record["label"]) and row_fits(record) for record in records())),
        ("the source goes away after several records, and several are missing after it", fails),
    ]


def drawable(data):
    """Whether every condition holds of a night, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def worked_out(data):
    """What each write leaves, from what the functions promise rather than run: a run whose source goes away after F
    records leaves the file as shipped with the first F of tonight's records, and with the rule leaves yesterday's file
    and the first F in the temporary file; the run again leaves all of tonight's records and no temporary file; at any
    moment of a write a reader finds, as shipped, the records written so far, and with the rule yesterday's file until
    the last record is written; the practice refuses an empty export and leaves yesterday's file."""
    some = as_javascript_whole(data["failsAfter"])
    return {"old": len(data["yesterday"]), "all": len(data["today"]), "some": some, "yesterday": data["yesterday"], "today": data["today"],
            "written": data["today"][:some]}


def trace_worked_out(worked):
    ids = lambda records: [record["id"] for record in records]
    return {
        "yesterday": ids(worked["yesterday"]),
        "today": ids(worked["today"]),
        "failsAfter": worked["some"],
        "shipped": {"file": ids(worked["written"])},
        "rule": {"file": ids(worked["yesterday"]), "temporary": ids(worked["written"])},
        "again": {"file": ids(worked["today"]), "temporary": False},
        "moments": [{"written": after, "shipped": after, "rule": worked["old"] if after < worked["all"] else worked["all"]} for after in range(worked["all"] + 1)],
        "practice": {"refused": "no records: the file is left as it was", "file": worked["old"], "temporary": False},
    }


def captions_worked_out(worked):
    """The seven captions, written from what the writes leave."""
    old, all_, some = worked["old"], worked["all"], worked["some"]
    return [
        f"Yesterday's file holds {old} records. Tonight's run will write {all_}, and the trainer reads the file in the morning.",
        f"As shipped, the job opens the file itself for writing. That empties it at once: yesterday's {old} records are gone before one new record is written.",
        f"The source goes away after {some} records. The file holds {some} records and reads cleanly, and nothing says that {all_ - some} are missing.",
        f"With the rule, the same run writes under a temporary name beside the file. After the failure the file still holds yesterday's {old} records.",
        f"The run again starts the temporary file from nothing, and this time it writes all {all_} records.",
        f"One rename puts the new file in place of the old one. A reader finds {old} records before it and {all_} after it, and never anything between.",
        "Practice variation: an export with no records at all. The change refuses it with an error, leaves the file as it was, and leaves no temporary file.",
    ]


def lines_worked_out(worked):
    """The five lines under the boxes of the finished picture, written from what the writes leave."""
    old, all_, some = worked["old"], worked["all"], worked["some"]
    return [
        f"as shipped: the file holds {some} records and reads cleanly; yesterday it held {old}",
        f"with the rule: the file still holds yesterday's {old} records; the {some} new ones are in the temporary file",
        f"the run again, to its end: {all_} records in the file, and no temporary file",
        f"at any moment of the write a reader finds {old} records or {all_} with the rule; as shipped, any number from 0 to {all_}",
        "practice: an export with no records is refused, and the file is left as it was",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further nights of the same export, and turns away any night it could not
    draw truthfully. These pin both further nights to the lesson's functions, and the limits to their edges."""

    def bytes_of(self, path):
        with open(path, "rb") as file:
            return file.read()

    def claims_hold(self, data, trace, what):
        """What the captions say of a night, checked another way: the trace is what worked_out finds, every condition
        holds of it, and the real functions, called as the lesson calls them on real files, leave the bytes the captions
        describe: opening the file as shipped empties it before a record is written; after the failure the file as shipped
        holds the first records, whole, and with the rule the file is yesterday's and the temporary file holds the first
        records; the run again puts every record in the file and leaves no temporary file; at every moment a reader finds
        the records so far as shipped, and yesterday's file or tonight's with the rule; and the practice answer refuses an
        empty export and leaves the file as it was."""
        worked = worked_out(data)
        self.assertEqual(trace, trace_worked_out(worked), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        old, all_, some = worked["old"], worked["all"], worked["some"]
        yesterday, today = data["yesterday"], data["today"]
        self.assertGreaterEqual(min(old, some, all_ - some), 2, f"{what}: several, as the captions count them")
        with tempfile.TemporaryDirectory() as folder:
            opened, shipped, rule = (os.path.join(folder, name) for name in ("opened.jsonl", "shipped.jsonl", "tickets.jsonl"))
            for path in (opened, shipped):
                write_shipped(path, yesterday)
            write_then_rename(rule, yesterday)
            self.assertEqual([self.bytes_of(path) for path in (opened, shipped, rule)], [as_bytes(yesterday)] * 3, f"{what}: yesterday's file holds {old} records")
            with self.assertRaises(ConnectionError):
                write_shipped(opened, failing(today, 0))
            self.assertEqual(self.bytes_of(opened), b"", f"{what}: yesterday's {old} records are gone before one new record is written")
            for write, path in ((write_shipped, shipped), (write_then_rename, rule)):
                with self.assertRaises(ConnectionError):
                    write(path, failing(today, some))
            self.assertEqual(self.bytes_of(shipped), as_bytes(today[:some]), f"{what}: as shipped the file holds {some} records")
            self.assertEqual(read(shipped), today[:some], f"{what}: and reads cleanly")
            self.assertEqual([self.bytes_of(rule), self.bytes_of(rule + ".tmp")], [as_bytes(yesterday), as_bytes(today[:some])], f"{what}: with the rule the file still holds yesterday's {old}")
            write_then_rename(rule, today)
            self.assertEqual([self.bytes_of(rule), os.path.exists(rule + ".tmp")], [as_bytes(today), False], f"{what}: the run again writes all {all_} records")
            for after in range(all_ + 1):
                one, other = os.path.join(folder, f"s{after}.jsonl"), os.path.join(folder, f"r{after}.jsonl")
                write_shipped(one, yesterday)
                write_then_rename(other, yesterday)
                for write, path in ((write_shipped, one), (write_then_rename, other)):
                    try:
                        write(path, failing(today, after))
                    except ConnectionError:
                        self.assertLess(after, all_)
                self.assertEqual(self.bytes_of(one), as_bytes(today[:after]), f"{what}: as shipped, after {after}")
                self.assertEqual(self.bytes_of(other), as_bytes(yesterday if after < all_ else today), f"{what}: with the rule, after {after}")
            practice = os.path.join(folder, "practice.jsonl")
            practice_answer.write_then_rename(practice, yesterday)
            with self.assertRaisesRegex(ValueError, r"^no records: the file is left as it was$"):
                practice_answer.write_then_rename(practice, iter([]))
            self.assertEqual([self.bytes_of(practice), os.path.exists(practice + ".tmp")], [as_bytes(yesterday), False], f"{what}: the practice leaves the file as it was")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(worked), what)
        self.assertEqual(lines_of(trace), lines_worked_out(worked), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further nights of the same export (alternate-inputs.json): the returns
        queue, where yesterday's file holds five tickets, tonight's export eight, and the source goes away after six, so
        that as shipped the file holds one record more than yesterday's and nothing says that two are missing; then the
        sign-in queue, where yesterday's file holds four, tonight's export seven, and the source goes away after four, so
        that as shipped the file holds the same four records that yesterday's did. Each trace (alternate-traces.json) is
        what the real functions give on real files, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_night()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own night is traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the returns queue", "the sign-in queue"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
        every = [derive_trace(), *traces]
        features = [(len(trace["yesterday"]), trace["failsAfter"], trace["yesterday"][0], trace["today"][-1], data["today"][0]["label"], len(trace["today"]) - trace["failsAfter"])
                    for data, trace in zip([own, *inputs], every)]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another night than the lesson's: {one}, {other}, {which}")
        self.assertEqual([(len(trace["yesterday"]), len(trace["today"]), trace["failsAfter"], trace["shipped"]["file"], len(trace["rule"]["file"]), len(trace["rule"]["temporary"]),
                           len(trace["again"]["file"]), [moment["rule"] for moment in trace["moments"]], trace["practice"]["file"]) for trace in every], [
            (6, 8, 3, ["t01", "t02", "t03"], 6, 3, 8, [6, 6, 6, 6, 6, 6, 6, 6, 8], 6),
            (5, 8, 6, ["r01", "r02", "r03", "r04", "r05", "r06"], 5, 6, 8, [5, 5, 5, 5, 5, 5, 5, 5, 8], 5),
            (4, 7, 4, ["s01", "s02", "s03", "s04"], 4, 4, 7, [4, 4, 4, 4, 4, 4, 4, 7], 4)])
        # The records of each further night as their bars write them: yesterday's file holds the first of tonight's.
        self.assertEqual([([row_of(ticket) for ticket in data["today"]], len(data["yesterday"]), data["failsAfter"]) for data in inputs], [
            (["r01  refund", "r02  exchange", "r03  damaged", "r04  refund", "r05  lost parcel", "r06  exchange", "r07  refund", "r08  damaged"], 5, 6),
            (["s01  password", "s02  two-factor", "s03  locked out", "s04  new device", "s05  password", "s06  locked out", "s07  two-factor"], 4, 4)])
        for data in inputs:
            self.assertEqual(data["yesterday"], data["today"][:len(data["yesterday"])])
        # As shipped, the returns queue's file is longer than yesterday's, and the sign-in queue's is yesterday's, byte for byte.
        returns, signin = inputs
        self.assertGreater(len(as_bytes(returns["today"][:6])), len(as_bytes(returns["yesterday"])))
        self.assertEqual(as_bytes(signin["today"][:4]), as_bytes(signin["yesterday"]))
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (85, 85))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 21)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. JSON's 3.0 is the whole
        # number 3 in JavaScript; True is the number 1 in Python and no number in JavaScript; a whole number too large for a
        # double is Infinity in JavaScript; and a character beyond the basic plane is two in JavaScript, one in Python.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 3.0 == 3, len("\U0001f600")), (True, True, 1))
        for name, key in (("a source that goes away after 3.0, a whole number written with a decimal", None), ("a source that goes away after true", "fails"),
                          ("a source that goes away after a whole number too large for a double", "fails"), ("a source that goes away after 1e300", "fails"),
                          ("a label with a character beyond the basic plane, a face", "record"), ("a label that is a lone surrogate", "record"),
                          ("an id that is true", "record"), ("an input with a fourth field named __proto__", "fields"), ("a record with a third field named __proto__", "record")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["a source that goes away after 3.0, a whole number written with a decimal"]), derive_trace(), "a failure after 3.0 records is the lesson's own")
        # A box is as high as tonight's records, 22 px a row and 8 more, from 96 px; the count of its records stands 18 px
        # under it and reaches 2.31 px lower: with 8 rows to 300.31 px, and with 9 to 322.31, into the first line under
        # the boxes, which reaches 8.19 px above its baseline at 330, to 321.81. A record's id and label start 14 px into
        # its box, 6.3 px a character: 25 end at 171.5, 2.5 px short of the end of its bar at 174, and 26 at 177.8.
        self.assertEqual((SEVERAL, ROWS, LONGEST, CHAR), (2, 8, 25, 6.3))
        self.assertEqual([round(96 + 22 * rows + 8 + 18 + 2.31, 6) for rows in (8, 9)] + [round(330 - 8.19, 6)], [300.31, 322.31, 321.81])
        self.assertEqual([round(14 + 25 * CHAR, 6), round(14 + 26 * CHAR, 6)], [171.5, 177.8])
        self.assertEqual([count_clear(8), count_clear(9), row_fits({"id": "x" * 5, "label": "y" * 18}), row_fits({"id": "x" * 5, "label": "y" * 19})], [True, False, True, False])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_night_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's night with the source going away after -1 to 9 records; nights of 0 to 8 records yesterday and 0
        to 9 tonight; the label of tonight's last record of 1 to 24 characters, and the id of yesterday's first of 1 to 24;
        the label of tonight's second record an a and then each character from 30 to 128; the returns queue with the
        source going away after 0 to 8 records; and the sign-in queue with yesterday's file the first 0 to 7 of tonight's
        records: the limits draw exactly those every condition holds of, worked out here, 5, 20, 20,
        16, 95, 5 and 5 of each, and refuse every other. The captions of each are read
        at 60 characters a second at most. The node suite holds the model to the same counts."""
        kinds = ("fails", "nights", "labels", "ids", "characters", "returns", "signins")
        allowed = dict.fromkeys(kinds, 0)
        swept = dict.fromkeys(kinds, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(worked_out(data))])
        self.assertEqual(swept, {"fails": 11, "nights": 90, "labels": 24, "ids": 24, "characters": 99,
                                 "returns": 9, "signins": 8})
        self.assertEqual((allowed, longest), ({"fails": 5, "nights": 20, "labels": 20, "ids": 16, "characters": 95, "returns": 5,
                                               "signins": 5}, 106), "the counts allowed, and the longest line under the boxes in the sweep")
        self.assertLessEqual(fastest, 60)


def own_night():
    """The lesson's own night, as the fixture holds it."""
    return json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
