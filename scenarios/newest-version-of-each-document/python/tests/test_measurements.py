"""Seeded property checks of the worked example, and the measurement of what
shipped: a simulated store of a thousand documents whose version histories
grow the way real ones do. Every number the lesson page quotes about the store
is pinned here."""
import datetime
import functools
import random
import unittest

from lesson_support import STORE, history, newest_another_way, padded, simulated_store
from newest_version import practice_answer
from newest_version.solution import DOCS, newest, newest_as_text, parts


def by_hand(first, second):
    """-1, 0, or 1 as the first version is earlier than, the same as, or
    later than the second, found part by part with a loop."""
    left, right = first.split("."), second.split(".")
    for index in range(max(len(left), len(right))):
        if index >= len(left):
            return -1
        if index >= len(right):
            return 1
        if int(left[index]) != int(right[index]):
            return -1 if int(left[index]) < int(right[index]) else 1
    return 0


class Properties(unittest.TestCase):
    def test_the_order_of_the_tuples_is_the_order_found_by_hand_and_by_padding(self):
        rng = random.Random(4202)
        for _ in range(3000):
            first = ".".join(str(rng.choice([0, 1, 2, 9, 10, 11, 99, 100])) for _ in range(rng.randint(1, 4)))
            second = ".".join(str(rng.choice([0, 1, 2, 9, 10, 11, 99, 100])) for _ in range(rng.randint(1, 4)))
            order = (parts(first) > parts(second)) - (parts(first) < parts(second))
            self.assertEqual(order, by_hand(first, second), (first, second))
            self.assertEqual(order, (padded(first) > padded(second)) - (padded(first) < padded(second)), (first, second))

    def test_the_newest_of_a_history_is_its_last_version_in_whatever_order_it_is_stored(self):
        rng = random.Random(4203)
        for _ in range(500):
            versions = history(rng)
            entries = [{"doc": "d", "version": version, "text": version} for version in versions]
            for _ in range(3):
                rng.shuffle(entries)
                self.assertEqual(newest(entries)["d"]["version"], versions[-1], versions)
                self.assertEqual(newest(entries), newest_another_way(entries))
                self.assertEqual(sorted(versions, key=parts), versions, "a history is in the order of its tuples")
                self.assertEqual(sorted(versions, key=functools.cmp_to_key(by_hand)), versions)

    def test_many_documents_in_one_store_are_kept_apart(self):
        rng = random.Random(4204)
        for _ in range(100):
            histories = {f"d{number}": history(rng) for number in range(rng.randint(1, 12))}
            entries = [{"doc": name, "version": version, "text": ""} for name, versions in histories.items() for version in versions]
            rng.shuffle(entries)
            best = newest(entries)
            self.assertEqual({name: entry["version"] for name, entry in best.items()}, {name: versions[-1] for name, versions in histories.items()})
            self.assertEqual(best, newest_another_way(entries))
            self.assertEqual(list(best), list(dict.fromkeys(entry["doc"] for entry in entries)), "in the order in which the documents first appear")

    def test_the_practice_answer_is_the_newest_of_what_is_in_force_by_the_calendar(self):
        rng = random.Random(4205)
        left_out = 0
        for _ in range(300):
            versions = history(rng)
            start = datetime.date(2026, 1, 1) + datetime.timedelta(days=rng.randint(0, 200))
            dates = {}
            for version in versions:
                dates[("d", version)] = start.isoformat()
                start += datetime.timedelta(days=rng.randint(1, 90))
            entries = [{"doc": "d", "version": version, "text": ""} for version in versions]
            rng.shuffle(entries)
            today = (datetime.date(2026, 1, 1) + datetime.timedelta(days=rng.randint(0, 500))).isoformat()
            current = [version for version in versions if datetime.date.fromisoformat(dates[("d", version)]) <= datetime.date.fromisoformat(today)]
            got = practice_answer.newest_in_force(entries, dates, today)
            if current:
                self.assertEqual(got["d"]["version"], current[-1], (versions, dates, today))
            else:
                self.assertEqual(got, {})
                left_out += 1
        self.assertGreater(left_out, 20)


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = simulated_store()

    def test_as_shipped_two_of_the_five_documents_are_in_the_index_with_an_old_version(self):
        shipped, best = newest_as_text(DOCS), newest(DOCS)
        old = [name for name in best if shipped[name]["version"] != best[name]["version"]]
        self.assertEqual((old, len(best)), (["refunds", "privacy"], 5))
        self.assertEqual((shipped["refunds"]["text"], best["refunds"]["text"]), ("Refunds within 30 days.", "Refunds within 14 days."))
        self.assertEqual((shipped["privacy"]["text"], best["privacy"]["text"]), ("Data is kept for 12 months.", "Data is kept for 6 months."))

    def test_the_simulated_store_has_a_thousand_documents_and_6924_versions(self):
        self.assertEqual((STORE, len(self.store)), ({"seed": 4201, "documents": 1000}, 1000))
        counts = [len(versions) for _, versions, _ in self.store]
        self.assertEqual((sum(counts), min(counts), max(counts)), (6924, 2, 12))
        for name, versions, entries in self.store:
            self.assertEqual(newest(entries)[name]["version"], versions[-1])
            self.assertEqual(sorted(entry["version"] for entry in entries), sorted(versions))

    def test_text_comparison_keeps_an_old_version_of_167_documents(self):
        wrong = [name for name, versions, entries in self.store if newest_as_text(entries)[name]["version"] != versions[-1]]
        self.assertEqual(len(wrong), 167)

    def test_text_comparison_is_right_as_long_as_no_part_gains_a_digit(self):
        steady = wrong = 0
        for name, versions, entries in self.store:
            widths = {tuple(len(piece) for piece in version.split(".")) for version in versions}
            if len(widths) == 1:
                steady += 1
                wrong += newest_as_text(entries)[name]["version"] != versions[-1]
        self.assertEqual((steady, wrong), (775, 0))

    def test_versions_written_with_two_digits_would_have_compared_rightly_as_text(self):
        wrong = 0
        for name, versions, entries in self.store:
            written = [{"doc": name, "version": ".".join(piece.zfill(2) for piece in entry["version"].split(".")), "text": ""} for entry in entries]
            last = ".".join(piece.zfill(2) for piece in versions[-1].split("."))
            wrong += newest_as_text(written)[name]["version"] != last
            self.assertEqual(newest(written)[name]["version"], last, "and the tuples do not mind the zeros")
        self.assertEqual(wrong, 0)
        self.assertTrue("1.09" < "1.10" and "1.99" > "1.100", "until a part needs a third digit")

    def test_sorting_the_whole_store_gives_the_same_newest_versions_as_one_pass(self):
        for name, versions, entries in self.store[:200]:
            self.assertEqual(sorted(entries, key=lambda entry: parts(entry["version"]))[-1]["version"], newest(entries)[name]["version"])


if __name__ == "__main__":
    unittest.main()
