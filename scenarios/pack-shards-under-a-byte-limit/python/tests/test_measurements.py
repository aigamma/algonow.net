"""Seeded property checks, and the measurement of what shipped.

The properties compare the packer with one written another way, which sees
only a list of sizes, on random records whose texts mix characters of one to
four bytes. The measurements use a simulated export of support tickets in
five languages (lesson_support.simulated_records): the numbers on the lesson
page are the ones pinned here."""
import hashlib
import json
import random
import unittest

from lesson_support import EXPORT, ascii_records, by_market, groups_by_size, random_records, simulated_records
from shard_packing import practice_answer
from shard_packing.solution import LIMIT, RECORDS, ids_in, line_of, pack, pack_shipped


def utf8(text):
    return len(text.encode("utf-8"))


def sizes_as_shipped(records, limit):
    """The size in bytes of every shard that the shipped packer makes."""
    return [utf8(text) for text in pack_shipped(records, limit)]


def checked_on_a_sample(records, limit):
    """Run both packers on two hundred records before they are run on twenty
    thousand. A packer that wrote a line more than once would need time and
    memory with the square of its input there, and this stops it first."""
    sample = records[:200]
    lines = "".join(line_of(record) for record in sample)
    assert "".join(pack_shipped(sample, limit // 64)) == lines, "the shipped packer writes every line once, in order"
    shards, too_big = pack(sample, limit // 64)
    assert b"".join(shards) == lines.encode("utf-8") and too_big == [], "the packer writes every line once, in order"


class Properties(unittest.TestCase):
    def test_random_records_are_packed_into_whole_lines_within_the_limit_with_nothing_lost(self):
        rng = random.Random(4611)
        seen_too_big = 0
        for _ in range(1500):
            records, limit = random_records(rng), rng.randint(20, 400)
            shards, too_big = pack(records, limit)
            lines = [line_of(record).encode("utf-8") for record in records]
            self.assertEqual(b"".join(shards), b"".join(line for line in lines if len(line) <= limit))
            self.assertEqual(too_big, [record["id"] for record, line in zip(records, lines) if len(line) > limit])
            for shard in shards:
                self.assertTrue(0 < len(shard) <= limit and shard.endswith(b"\n"))
                self.assertEqual(shard.count(b"\n"), len(shard.splitlines()), "one newline byte for each record, whatever the text holds")
            self.assertEqual([json.loads(line) for shard in shards for line in shard.splitlines()],
                             [record for record, line in zip(records, lines) if len(line) <= limit])
            seen_too_big += 1 if too_big else 0
        self.assertEqual(seen_too_big, 546, "the runs of the 1,500 in which some record was too big for any shard")

    def test_random_records_are_grouped_as_a_packer_that_sees_only_sizes_groups_them(self):
        rng = random.Random(4612)
        most = 0
        for _ in range(1500):
            records, limit = random_records(rng), rng.randint(20, 400)
            shards, too_big = pack(records, limit)
            groups, apart = groups_by_size([utf8(line_of(record)) for record in records], limit)
            self.assertEqual([ids_in(shard) for shard in shards], [[records[index]["id"] for index in group] for group in groups])
            self.assertEqual(too_big, [records[index]["id"] for index in apart])
            most = max(most, len(shards))
        self.assertEqual(most, 25, "the most shards that one run made")

    def test_for_random_plain_text_the_shipped_packer_and_the_new_one_agree(self):
        rng = random.Random(4613)
        compared = 0
        for _ in range(1000):
            records, limit = ascii_records(rng), rng.randint(90, 400)
            self.assertTrue(all(line_of(record).isascii() for record in records))
            self.assertEqual([text.encode("utf-8") for text in pack_shipped(records, limit)], pack(records, limit)[0])
            compared += len(records)
        self.assertEqual(compared, 14955, "records of plain text that were packed both ways")

    def test_what_shipped_is_never_over_the_limit_in_characters_and_may_be_in_bytes(self):
        rng = random.Random(4614)
        over, shards = 0, 0
        for _ in range(1000):
            records, limit = random_records(rng), rng.randint(200, 400)
            for text in pack_shipped(records, limit):
                self.assertTrue(len(text) <= limit or text.count("\n") == 1, "over in characters only for one line that is too long by itself")
                over += utf8(text) > limit
                shards += 1
        self.assertEqual((over, shards), (3729, 4516), "shards over the limit in bytes, of all that the shipped packer made")

    def test_the_manifest_of_random_shards_counts_their_lines_and_checks_their_bytes(self):
        rng = random.Random(4615)
        for _ in range(500):
            records, limit = random_records(rng), rng.randint(60, 400)
            shards, too_big = pack(records, limit)
            entries = practice_answer.manifest(shards)
            self.assertEqual(len(entries), len(shards))
            self.assertEqual(sum(entry["records"] for entry in entries) + len(too_big), len(records))
            for number, (entry, shard) in enumerate(zip(entries, shards)):
                self.assertEqual(entry, {"name": f"shard-{number:03d}.jsonl", "records": len(ids_in(shard)), "bytes": len(shard),
                                         "sha256": hashlib.new("sha256", shard).hexdigest()})


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.limit = EXPORT["limit"]
        cls.records = simulated_records()
        checked_on_a_sample(cls.records, cls.limit)
        cls.lines = [line_of(record) for record in cls.records]
        cls.characters = sum(len(line) for line in cls.lines)
        cls.size = sum(utf8(line) for line in cls.lines)
        cls.shards, cls.too_big = pack(cls.records, cls.limit)

    def test_the_simulated_export_has_20000_tickets_in_five_languages(self):
        self.assertEqual((len(self.records), self.limit), (20000, 65536))
        self.assertEqual((self.characters, self.size), (4103091, 4529484))
        self.assertEqual(f"{self.size / self.characters:.2f}", "1.10", "bytes for a character, over the whole export")
        ratio = {}
        for language in ("en", "fr", "de", "es", "ja"):
            lines = [line for record, line in zip(self.records, self.lines) if record["lang"] == language]
            ratio[language] = (len(lines), f"{sum(utf8(line) for line in lines) / sum(len(line) for line in lines):.2f}")
        self.assertEqual(ratio, {"en": (11088, "1.00"), "fr": (2355, "1.06"), "de": (1997, "1.04"), "es": (2204, "1.04"), "ja": (2356, "2.28")})

    def test_as_shipped_62_of_63_shards_are_over_the_limit(self):
        sizes = sizes_as_shipped(self.records, self.limit)
        self.assertEqual((len(sizes), sum(size > self.limit for size in sizes)), (63, 62))
        self.assertEqual((max(sizes), f"{max(sizes) / self.limit - 1:.1%}"), (74132, "13.1%"))
        self.assertLessEqual(sizes[-1], self.limit, "the one shard within the limit is the last one, which is not full")
        self.assertTrue(all(len(text) <= self.limit for text in pack_shipped(self.records, self.limit)), "in characters every one of them is within the limit")

    def test_measured_in_bytes_70_shards_and_none_over_the_limit(self):
        sizes = [len(shard) for shard in self.shards]
        self.assertEqual((len(sizes), sum(size > self.limit for size in sizes), max(sizes), self.too_big), (70, 0, 65534, []))
        self.assertEqual(b"".join(self.shards), "".join(self.lines).encode("utf-8"))
        self.assertEqual(f"{sum(sizes[:-1]) / (len(sizes) - 1) / self.limit:.1%}", "99.8%", "how full the shards are, the last one apart")
        self.assertEqual(sum(entry["records"] for entry in practice_answer.manifest(self.shards)), 20000)

    def test_market_by_market_the_largest_shard_as_shipped_is_more_than_twice_the_limit(self):
        ordered = by_market(self.records)
        self.assertEqual(sorted(record["id"] for record in ordered), [record["id"] for record in self.records])
        sizes = sizes_as_shipped(ordered, self.limit)
        self.assertEqual((len(sizes), sum(size > self.limit for size in sizes)), (63, 34))
        self.assertEqual((max(sizes), f"{max(sizes) / self.limit - 1:.1%}"), (149195, "127.7%"))
        shards, too_big = pack(ordered, self.limit)
        self.assertEqual((len(shards), max(len(shard) for shard in shards) <= self.limit, too_big), (70, True, []))

    def test_escaping_everything_costs_18_percent_more_bytes_and_84_percent_for_japanese(self):
        escaped = [json.dumps(record, sort_keys=True) + "\n" for record in self.records]
        self.assertTrue(all(line.isascii() for line in escaped))
        total = sum(len(line) for line in escaped)
        self.assertEqual((total, f"{total / self.size - 1:.1%}"), (5337926, "17.8%"))
        japanese = [index for index, record in enumerate(self.records) if record["lang"] == "ja"]
        self.assertEqual(f"{sum(len(escaped[index]) for index in japanese) / sum(utf8(self.lines[index]) for index in japanese) - 1:.1%}", "84.2%")

    def test_counting_characters_against_a_part_of_the_limit_is_safe_only_at_a_third(self):
        ordered = by_market(self.records)
        results = []
        for part in (0.8, 0.5, 1 / 3):
            mixed, market = sizes_as_shipped(self.records, int(self.limit * part)), sizes_as_shipped(ordered, int(self.limit * part))
            results.append((len(mixed), sum(size > self.limit for size in mixed), sum(size > self.limit for size in market)))
        self.assertEqual(results, [(79, 0, 5), (126, 0, 8), (189, 0, 0)], "shards, and how many are over the limit in the mixed order and market by market")

    def test_a_fixed_number_of_records_for_each_shard_is_over_the_limit_or_half_empty(self):
        sizes = [utf8(line) for line in self.lines]
        count = int(self.limit // (self.size / len(self.records)))
        self.assertEqual(count, 289, "what fits on average")
        fixed = [sum(sizes[start:start + count]) for start in range(0, len(sizes), count)]
        self.assertEqual((len(fixed), sum(size > self.limit for size in fixed)), (70, 31))
        safe = self.limit // max(sizes)
        self.assertEqual((max(sizes), safe), (487, 134), "the longest line, and how many of it fit")
        cautious = [sum(sizes[start:start + safe]) for start in range(0, len(sizes), safe)]
        self.assertEqual((len(cautious), sum(size > self.limit for size in cautious), f"{sum(cautious[:-1]) / (len(cautious) - 1) / self.limit:.0%}"), (150, 0, "46%"))

    def test_the_nine_tickets_of_the_lesson_in_numbers(self):
        shipped = sizes_as_shipped(RECORDS, LIMIT)
        shards, too_big = pack(RECORDS, LIMIT)
        self.assertEqual((sum(size > LIMIT for size in shipped), len(shipped), sum(len(shard) > LIMIT for shard in shards), len(shards), too_big), (3, 5, 0, 5, ["t6"]))
        self.assertEqual((len(pack_shipped(RECORDS, LIMIT)[1]), shipped[1]), (114, 152))


if __name__ == "__main__":
    unittest.main()
