"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's key with a longer recipe that works on
texts taken apart into their pieces (lesson_support.py), on thousands of
seeded names typed in other ways. The measurement gives 300 seeded customers
one to eight conversations each, with the name typed another way in three of
ten, groups them by the key that shipped and by the key of the lesson, and
splits the groups in two, and pins what the lesson page reports."""
import collections
import random
import unittest

from lesson_support import FIRST, LAST, POPULATION, WAYS, caseless, customers, respell, side
from text_keys import practice_answer
from text_keys.solution import RECORDS, group, key, key_shipped

NAMES = [f"{first} {last}" for first in FIRST for last in LAST]
HARD = ["\u01f0\u0323", "J\u0323\u030c", "\u0130", "i\u0307", "I", "\u1e9e", "\u00df", "ss", "\u03c2", "\u03c3", "\u03a3", "\ufb01", "fi", "\u2460", "1",
        "\u00b5", "\u03bc", "\u212b", "\u00c5", "A\u030a", "\u1fb3", "\u03b1\u03b9", "\u0345", "\u03b9", "K", "\u212a", "\u017f", "s"]


class Properties(unittest.TestCase):
    def test_the_320_names_have_320_keys(self):
        self.assertEqual([len(NAMES), len({key(name) for name in NAMES}), len({caseless(name) for name in NAMES})], [320, 320, 320], "no two of the names are taken for one")

    def test_every_other_spelling_of_a_name_has_the_key_of_the_name(self):
        rng = random.Random(6402)
        ways = collections.Counter()
        survives = collections.Counter()
        for _ in range(20_000):
            name = rng.choice(NAMES)
            spelled, used = respell(name, rng)
            self.assertEqual(key(spelled), key(name), (ascii(name), used))
            if len(used) == 1:
                ways[used[0]] += 1
                survives[used[0]] += key_shipped(spelled) == key_shipped(name)
        self.assertEqual(dict(ways), {"full width": 1932, "decomposed": 1924, "ligature": 1966, "capitals": 1840, "small": 1856, "spaces": 1889, "no-break space": 1972})
        self.assertEqual({way: survives[way] for way in sorted(WAYS)}, {"capitals": 1561, "decomposed": 556, "full width": 0, "ligature": 1559, "no-break space": 0, "small": 1856, "spaces": 0},
                         "the key that shipped survives small letters, capitals without a sharp s, and the names that the other ways leave unchanged")

    def test_two_texts_have_one_key_exactly_when_the_longer_recipe_matches_them(self):
        rng = random.Random(6403)
        pool = NAMES + HARD
        equal = 0
        for _ in range(40_000):
            one = rng.choice(pool)
            other = rng.choice(pool) if rng.random() < 0.5 else one
            if rng.random() < 0.7:
                one = respell(one, rng)[0]
            if rng.random() < 0.7:
                other = respell(other, rng)[0]
            self.assertEqual(key(one) == key(other), caseless(one) == caseless(other), (ascii(one), ascii(other)))
            equal += key(one) == key(other)
        self.assertEqual(equal, 19_929, "about half of the 40,000 pairs are one text typed two ways")

    def test_a_key_is_its_own_key(self):
        rng = random.Random(6404)
        pool = NAMES + HARD
        for _ in range(20_000):
            text = respell(rng.choice(pool), rng)[0]
            self.assertEqual(key(key(text)), key(text), ascii(text))

    def test_the_practice_answer_gives_a_name_with_marks_the_key_of_the_name(self):
        rng = random.Random(6405)
        kept = 0
        for _ in range(5_000):
            name = rng.choice(NAMES)
            chars = list(respell(name, rng)[0])
            for _ in range(rng.randint(1, 3)):
                chars.insert(rng.randint(0, len(chars)), rng.choice(practice_answer.INVISIBLE))
            marked = "".join(chars)
            self.assertEqual(practice_answer.key(marked), key(name), ascii(marked))
            kept += practice_answer.worked_key(marked) == key(name)
        self.assertEqual(kept, 0, "without the change, not one of the 5,000 has the key of its name")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.population = customers()

    def test_the_customers_are_300_with_1337_conversations(self):
        self.assertEqual(POPULATION, {"seed": 6401, "customers": 300, "clean": 0.7, "test_percent": 20})
        self.assertEqual([len(self.population), len({name for name, spellings in self.population})], [300, 300])
        self.assertEqual(sum(len(spellings) for name, spellings in self.population), 1_337)
        self.assertEqual(sum(1 for name, spellings in self.population for spelling in spellings if spelling == name), 971, "typed as it should be in 971, and another way in 366")
        self.assertEqual(customers()[0], customers()[0], "the same seed gives the same customers")

    def test_what_shipped_counts_541_customers_where_there_are_300(self):
        shipped = {key_shipped(spelling) for name, spellings in self.population for spelling in spellings}
        rule = {key(spelling) for name, spellings in self.population for spelling in spellings}
        self.assertEqual([len(shipped), len(rule)], [541, 300])
        self.assertEqual(rule, {key(name) for name, spellings in self.population}, "with the rule, every customer is one key: that of the name")
        counted = collections.Counter(len({key_shipped(spelling) for spelling in spellings}) for name, spellings in self.population)
        self.assertEqual(sorted(counted.items()), [(1, 131), (2, 112), (3, 43), (4, 13), (5, 1)], "as shipped, 169 customers are counted more than once")

    def test_a_customer_counted_twice_can_be_on_both_sides_of_a_split(self):
        both_shipped = sum(1 for name, spellings in self.population if len({side(key_shipped(spelling)) for spelling in spellings}) > 1)
        both_rule = sum(1 for name, spellings in self.population if len({side(key(spelling)) for spelling in spellings}) > 1)
        self.assertEqual([both_shipped, both_rule], [71, 0], "as shipped, 71 customers have conversations for training and for testing")
        self.assertEqual(sum(1 for name, spellings in self.population if side(key(name)) == "test"), 56, "with the rule, 56 of the 300 customers are for testing, and all of their conversations with them")
        moved = sum(1 for name, spellings in self.population for spelling in spellings if side(key_shipped(spelling)) != side(key_shipped(name)))
        self.assertEqual(moved, 105, "105 conversations are on another side than the name as it should be")

    def test_the_twelve_names_of_the_lesson_in_numbers(self):
        names = [name for record_id, name in RECORDS]
        self.assertEqual([len(set(names)), len(group(RECORDS, key_shipped)), len(group(RECORDS, key))], [12, 10, 5])
        self.assertEqual(len({side(key_shipped(name)) for name in names[5:8]}), 2, "as shipped, the three spellings of one customer are on both sides of this split")
        self.assertEqual(len({side(key(name)) for name in names[5:8]}), 1)


if __name__ == "__main__":
    unittest.main()
