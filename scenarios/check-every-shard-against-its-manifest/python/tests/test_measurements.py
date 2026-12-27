"""The measurement of the rule, on seeded shards and damaged copies of them.

6,000 seeded records, sorted by one of six labels, written as 30 shards of
200 records, and 800 copies: 100 for each of eight kinds of damage, each
copy with one shard damaged at a seeded place (lesson_support.py). All of it
is made up. So the numbers below show which check notices which kind of
damage, and not how often a real copy goes wrong. Every number was produced
by running the lesson's own functions; the three checks that the rule is
compared with are in lesson_support.py."""
import functools
import random
import unittest

from lesson_support import KINDS, LABELS, RUN, bad_sums, copies, names_and_sizes, names_only, records, with_sums
from shard_manifest import practice_answer, starter
from shard_manifest.solution import check, compared, load, manifest_of, read, write


@functools.lru_cache(maxsize=None)
def source(seed=RUN["seed"], wide=None):
    """The shards of the seeded run, their manifest, and their records."""
    recs = records(seed, RUN["records"], wide)
    shards = write(list(recs), RUN["per_shard"])
    return shards, manifest_of(shards), recs


@functools.lru_cache(maxsize=None)
def noticed(by, seed=RUN["seed"], wide=None):
    """Of the 100 copies of each kind of damage, how many one check refuses: the names, the names and sizes, the
    rule of the lesson, or a check sum in every record."""
    shards, manifest, recs = source(seed, wide)
    out = []
    for kind in KINDS:
        if by == "sums":
            out.append(sum(1 for arrived in copies(with_sums(shards), kind) if bad_sums(arrived) > 0))
        else:
            look = {"names": names_only, "sizes": names_and_sizes, "rule": check}[by]
            out.append(sum(1 for arrived in copies(shards, kind) if look(manifest, arrived)))
    return out


class Measurements(unittest.TestCase):
    def test_the_run_is_30_seeded_shards_and_800_damaged_copies(self):
        shards, manifest, recs = source()
        sizes = [len(data) for data in shards.values()]
        self.assertEqual([RUN, len(shards), len(recs), sum(sizes), len(set(sizes)), min(sizes), max(sizes), recs[0], [sum(1 for record in recs if record.split()[1] == label) for label in LABELS], len(KINDS),
                          sum(len(copies(shards, kind)) for kind in KINDS)],
                         [{"seed": 13601, "records": 6000, "per_shard": 200, "copies": 100}, 30, 6000, 303315, 30, 9512, 10632, "k00000 account missing again help where plan plan password", [1000] * 6, 8, 800],
                         "30 shards of 9,512 to 10,632 bytes, no two of one size, 303,315 bytes in all; 1,000 records for each of six labels; 100 copies for each of eight kinds of damage")
        self.assertTrue(records() is records() and records(RUN["seed"] + 1)[0] != recs[0] and copies(shards, KINDS[2]) == copies(shards, KINDS[2]), "the same seed gives the same records and the same damage")

    def test_a_good_copy_passes_every_check(self):
        shards, manifest, recs = source()
        self.assertEqual([check(manifest, shards), names_only(manifest, shards), names_and_sizes(manifest, shards), bad_sums(with_sums(shards)), load(manifest, shards) == list(recs)], [[], [], [], 0, True], "no check refuses a copy that is as the source wrote it")

    def test_what_shipped_reads_what_is_there_and_notices_nothing(self):
        shards, manifest, recs = source()
        got, differ = [], 0
        for kind in KINDS:
            total = 0
            for arrived in copies(shards, kind):
                records_read = read(arrived)
                total += len(records_read)
                differ += sorted(records_read) != sorted(recs)
            got.append(total / 100)
        self.assertEqual([got, differ], [[5800.0, 6200.0, 5899.7, 5910.2, 6000.0, 6000.0, 6001.0, 5800.0], 700],
                         "the loader that shipped reads every copy without a word: 5,800 records where a shard is missing, 6,200 where one arrives twice, 5,900 on average where one is cut in a record; in 700 of the 800 copies the records are not those of the source")

    def test_the_names_alone_notice_two_kinds_of_damage(self):
        self.assertEqual([noticed("names"), sum(noticed("names"))], [[100, 100, 0, 0, 0, 0, 0, 0], 200], "a list of the names notices a shard that is missing and one that arrives twice, and nothing that happens inside a shard")

    def test_names_and_sizes_notice_all_but_a_changed_byte_and_read_no_byte(self):
        self.assertEqual([noticed("sizes"), sum(noticed("sizes")), KINDS[4]], [[100, 100, 100, 100, 0, 100, 100, 100], 700, "one byte changed"],
                         "names and sizes notice 700 of the 800 copies without reading a byte of a shard; the 100 that they pass are those with one changed byte")

    def test_the_rule_notices_every_damaged_copy(self):
        shards, manifest, recs = source()
        self.assertEqual([noticed("rule"), sum(noticed("rule")), all(bool(check(manifest, arrived)) == (arrived != shards) for kind in KINDS for arrived in copies(shards, kind))], [[100] * 8, 800, True],
                         "names, sizes, and hashes refuse all 800 copies: every copy that is not the source byte for byte")

    def test_with_shards_of_one_size_only_the_hash_notices_two_shards_under_each_others_names(self):
        shards, manifest, recs = source(RUN["seed"], 40)
        self.assertEqual([{len(data) for data in shards.values()}, noticed("sizes", RUN["seed"], 40), noticed("rule", RUN["seed"], 40), KINDS[5]], [{8200}, [100, 100, 100, 100, 0, 0, 100, 100], [100] * 8, "two shards under each other's names"],
                         "when every record has one length, every shard has 8,200 bytes, and two shards that changed places have the right sizes: the sizes pass all 100 such copies, and the hashes none")

    def test_the_rule_also_refuses_a_copy_in_which_no_record_is_lost(self):
        shards, manifest, recs = source()
        swapped = copies(shards, KINDS[5])
        self.assertEqual([sum(1 for arrived in swapped if sorted(read(arrived)) == sorted(recs)), sum(1 for arrived in swapped if check(manifest, arrived)), len(check(manifest, swapped[0]))], [100, 100, 2],
                         "two shards under each other's names hold every record of the source once, and the rule refuses all 100 such copies: it is strict, and cannot tell harm from none")

    def test_a_check_sum_in_every_record_misses_what_is_not_inside_a_record(self):
        self.assertEqual([noticed("sums"), sum(noticed("sums"))], [[0, 0, 100, 0, 100, 0, 0, 0], 200],
                         "a check sum at the end of every record notices a changed byte and a record that is cut, 200 of 800 copies; a shard that is missing, arrives twice, or ends after a whole record has only records that are right")

    def test_a_missing_shard_takes_a_fifth_of_one_label(self):
        shards, manifest, recs = source()
        arrived = copies(shards, KINDS[0])[0]
        labels = {}
        for record in read(arrived):
            labels[record.split()[1]] = labels.get(record.split()[1], 0) + 1
        cut = [len(recs) - len(read(one)) for one in copies(shards, KINDS[2])]
        self.assertEqual([[name for name in shards if name not in arrived], labels, compared(read(arrived), list(recs)), min(cut), max(cut)], [["shard-013"], {"account": 1000, "billing": 1000, "export": 800, "login": 1000, "refund": 1000, "shipping": 1000}, (0, 0, 200), 3, 197],
                         "the records are sorted by label, so a missing shard is 200 records of one label: here 800 of 1,000 export records are left; a shard cut in a record loses 3 to 197 records")

    def test_the_practice_answer_hashes_an_eighth_of_the_bytes(self):
        shards, manifest, recs = source()
        total = {"starter": 0, "answer": 0}
        same = True
        for kind in KINDS:
            for arrived in copies(shards, kind):
                for name, module in (("starter", starter), ("answer", practice_answer)):
                    hashed = []
                    problems = module.check(manifest, arrived, hashed)
                    total[name] += sum(len(arrived[shard]) for shard in hashed)
                    same = same and bool(problems) == bool(check(manifest, arrived))
        self.assertEqual([total, 800 * 303315, same], [{"starter": 235570157, "answer": 30331500}, 242652000, True],
                         "over the 800 copies the practice file as shipped hashes 236 of 243 million bytes, and the answer 30 million: only the 100 copies with a changed byte, whose names and sizes are right; both refuse every copy")

    def test_other_seeded_runs_tell_the_same_story(self):
        self.assertEqual([[sum(len(data) for data in source(seed)[0].values()), noticed("sizes", seed), noticed("rule", seed)] for seed in (13602, 13603)],
                         [[303005, [100, 100, 100, 100, 0, 100, 100, 100], [100] * 8], [304816, [100, 100, 100, 100, 0, 100, 100, 100], [100] * 8]])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against themselves and against a plain comparison of bytes, on seeded input."""

    def test_read_gives_back_what_write_wrote(self):
        rng = random.Random(1361)
        recs = list(records())
        for round_ in range(60):
            some = recs[:int(rng.random() * 300)]
            per_shard = 1 + int(rng.random() * 40)
            shards = write(some, per_shard)
            manifest = manifest_of(shards)
            self.assertEqual([read(shards), sum(entry["records"] for entry in manifest.values()), sum(entry["bytes"] for entry in manifest.values()), len(shards), check(manifest, shards)],
                             [some, len(some), sum(len(record) + 1 for record in some), -(-len(some) // per_shard), []], f"round {round_}")

    def test_the_check_refuses_exactly_the_copies_that_are_not_the_source_byte_for_byte(self):
        shards, manifest, recs = source()
        rng = random.Random(1362)
        for round_ in range(200):
            arrived = dict(shards)
            for _ in range(int(rng.random() * 3)):
                kind = KINDS[int(rng.random() * len(KINDS))]
                arrived = copies(arrived, kind, 1)[0] if set(arrived) == set(shards) else arrived
            self.assertEqual(bool(check(manifest, arrived)), arrived != shards, f"round {round_}")

    def test_the_practice_answer_names_what_the_rule_names_or_the_names_and_sizes_of_it(self):
        shards, manifest, recs = source()
        for kind in KINDS:
            for arrived in copies(shards, kind)[:25]:
                rule, hashed = check(manifest, arrived), []
                answer = practice_answer.check(manifest, arrived, hashed)
                cheap = [problem for problem in rule if "another hash" not in problem]
                self.assertEqual([answer, hashed], [cheap, []] if cheap else [rule, sorted(manifest)], kind)


if __name__ == "__main__":
    unittest.main()
