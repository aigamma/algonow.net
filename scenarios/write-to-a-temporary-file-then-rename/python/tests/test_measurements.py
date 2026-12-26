"""Seeded property checks, and the measurement of what shipped.

The properties run both ways of writing on hundreds of seeded random files
and failures, and compare the bytes that are left with the bytes that should
be. The measurement cuts a write at every byte, and runs a seeded year of
nightly exports in which the source goes away on one night in twenty, and
pins what the lesson page reports. Forcing bytes to the disk is switched off
in this module: it is slow, and it is not what is measured here."""
import os
import random
import tempfile
import unittest
from unittest import mock

from lesson_support import NIGHTS, as_bytes, failing, nightly_runs, random_records, what_a_cut_leaves
from atomic_write import practice_answer
from atomic_write.solution import FAILS_AFTER, TODAY, YESTERDAY, read, write_shipped, write_then_rename


class OnFiles(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = folder.name
        quiet = mock.patch.object(os, "fsync", lambda descriptor: None)
        quiet.start()
        self.addCleanup(quiet.stop)

    def bytes_of(self, path):
        with open(path, "rb") as file:
            return file.read()


class Properties(OnFiles):
    def test_random_runs_leave_the_old_bytes_or_the_new_and_nothing_between(self):
        rng = random.Random(5802)
        failed = 0
        for number in range(400):
            old, new = random_records(rng), random_records(rng)
            path = os.path.join(self.folder, f"file{number}.jsonl")
            write_then_rename(path, old)
            self.assertEqual(self.bytes_of(path), as_bytes(old))
            after = rng.choice([None, None] + list(range(len(new))))
            if after is None:
                write_then_rename(path, failing(new, None))
                self.assertEqual(self.bytes_of(path), as_bytes(new), (old, new))
                self.assertIs(os.path.exists(path + ".tmp"), False)
            else:
                failed += 1
                with self.assertRaises(ConnectionError):
                    write_then_rename(path, failing(new, after))
                self.assertEqual(self.bytes_of(path), as_bytes(old), (old, new, after))
                self.assertEqual(self.bytes_of(path + ".tmp"), as_bytes(new[:after]))
            self.assertEqual(read(path), old if after is not None else new)
        self.assertEqual(failed, 242)

    def test_random_runs_as_shipped_leave_the_start_of_the_new_file(self):
        rng = random.Random(5803)
        short = 0
        for number in range(400):
            old, new = random_records(rng), random_records(rng)
            path = os.path.join(self.folder, f"file{number}.jsonl")
            write_shipped(path, old)
            after = rng.choice([None, None] + list(range(len(new))))
            if after is None:
                write_shipped(path, failing(new, None))
                self.assertEqual(self.bytes_of(path), as_bytes(new))
            else:
                with self.assertRaises(ConnectionError):
                    write_shipped(path, failing(new, after))
                self.assertEqual(self.bytes_of(path), as_bytes(new[:after]), "the old file is gone, whatever it held")
                self.assertEqual(read(path), new[:after], "and what is left reads cleanly")
                short += 1
        self.assertEqual(short, 243)

    def test_the_practice_answer_refuses_nothing_but_an_export_with_no_records(self):
        rng = random.Random(5804)
        refused = 0
        for number in range(300):
            old, new = random_records(rng), random_records(rng)
            path = os.path.join(self.folder, f"file{number}.jsonl")
            write_then_rename(path, old)
            if new:
                practice_answer.write_then_rename(path, failing(new, None))
                self.assertEqual(self.bytes_of(path), as_bytes(new))
            else:
                refused += 1
                with self.assertRaisesRegex(ValueError, "no records"):
                    practice_answer.write_then_rename(path, failing(new, None))
                self.assertEqual(self.bytes_of(path), as_bytes(old))
            self.assertIs(os.path.exists(path + ".tmp"), False)
        self.assertEqual(refused, 29)


class Measurement(OnFiles):
    def test_a_write_cut_at_any_byte_leaves_a_short_file_as_shipped(self):
        data = as_bytes(TODAY)
        kinds = {"whole": 0, "short and clean": 0, "broken": 0}
        for cut in range(len(data) + 1):
            kind, records = what_a_cut_leaves(data, cut)
            kinds[kind] += 1
            self.assertEqual(records, data[:cut].count(b"\n"))
        self.assertEqual(len(data), 270, "today's file is 270 bytes: 33 or 34 for each of its 8 lines")
        self.assertEqual(kinds, {"whole": 1, "short and clean": 8, "broken": 262})
        self.assertEqual(what_a_cut_leaves(data, 0), ("short and clean", 0), "an empty file reads cleanly too")
        self.assertEqual(what_a_cut_leaves(data, 101), ("short and clean", 3), "the cut of the lesson: after three whole lines")
        self.assertEqual(what_a_cut_leaves(data, 110), ("broken", 3), "nine bytes further on, the fourth line is cut and does not parse")

    def test_with_the_rule_a_cut_at_any_byte_leaves_yesterdays_file(self):
        data = as_bytes(TODAY)
        path = os.path.join(self.folder, "tickets.jsonl")
        write_then_rename(path, YESTERDAY)
        for cut in range(0, len(data) + 1, 7):
            with open(path + ".tmp", "wb") as temporary:
                temporary.write(data[:cut])
            self.assertEqual(read(path), YESTERDAY, "whatever the temporary file holds, the file is yesterday's")
        self.assertEqual(self.bytes_of(path), as_bytes(YESTERDAY))
        os.replace(path + ".tmp", path)
        self.assertEqual(self.bytes_of(path), data[:266], "a rename is all it takes, so the rename must come last")

    def test_the_year_of_nightly_runs_has_18_nights_on_which_the_source_goes_away(self):
        runs = nightly_runs()
        self.assertEqual(NIGHTS, {"seed": 5801, "nights": 365, "first": 40, "more_each_night": 5, "fails_one_in": 20})
        self.assertEqual([len(runs), runs[0][0], runs[-1][0]], [365, 40, 1_860])
        self.assertEqual(sum(1 for records, fails_after in runs if fails_after is not None), 18)
        self.assertEqual(runs, nightly_runs(), "the same seed gives the same year")

    def year(self, write):
        """Run the year with one way of writing. Returns, for every morning, the records in the file and the records that should be there."""
        path = os.path.join(self.folder, write.__name__ + ".jsonl")
        mornings = []
        for night, (records, fails_after) in enumerate(nightly_runs()):
            tickets = [{"id": number} for number in range(records)]
            try:
                write(path, failing(tickets, fails_after))
            except ConnectionError:
                pass
            found = len(read(path)) if os.path.exists(path) else None
            mornings.append((found, records))
        return mornings

    def test_as_shipped_the_trainer_reads_a_short_file_on_18_mornings(self):
        mornings = self.year(write_shipped)
        short = [(found, records) for found, records in mornings if found != records]
        self.assertEqual(len(short), 18)
        shares = [found / records for found, records in short]
        self.assertEqual([round(100 * sum(shares) / len(shares), 1), round(100 * min(shares), 1), round(100 * max(shares), 1)], [57.8, 6.4, 99.5])
        self.assertEqual(sum(1 for found, records in short if found < records / 2), 8, "on eight of them it holds less than half of the records")
        fewer = sum(1 for place in range(1, len(mornings)) if mornings[place][0] < mornings[place - 1][0])
        self.assertEqual(fewer, 17, "on seventeen it holds fewer records than the morning before; once the source went away five records from the end")

    def test_with_the_rule_the_file_is_whole_every_morning_and_at_most_two_nights_old(self):
        mornings = self.year(write_then_rename)
        stale = [(found, records) for found, records in mornings if found != records]
        self.assertEqual(len(stale), 18)
        self.assertEqual(sorted(records - found for found, records in stale), [5] * 17 + [10], "a night old on seventeen mornings, and two nights old on one, after two failures in a row; whole every time")
        self.assertEqual(sum(1 for place in range(1, len(mornings)) if mornings[place][0] < mornings[place - 1][0]), 0, "never fewer records than the morning before")
        self.assertTrue(all(found is not None for found, records in mornings))

    def test_the_tickets_of_the_lesson_in_numbers(self):
        self.assertEqual([len(YESTERDAY), len(TODAY), FAILS_AFTER], [6, 8, 3])
        self.assertEqual([len(as_bytes(YESTERDAY)), len(as_bytes(TODAY)), len(as_bytes(TODAY[:FAILS_AFTER]))], [202, 270, 101])
        path = os.path.join(self.folder, "tickets.jsonl")
        write_then_rename(path, YESTERDAY)
        with self.assertRaises(ConnectionError):
            write_then_rename(path, failing(TODAY, FAILS_AFTER))
        self.assertEqual([len(read(path)), len(read(path + ".tmp"))], [6, 3])
        self.assertEqual(round(100 * FAILS_AFTER / len(TODAY), 1), 37.5, "as shipped the trainer would read three of eight records: 37.5 percent")


if __name__ == "__main__":
    unittest.main()
