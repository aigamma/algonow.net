"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's ids with ids made another way and its
verdicts with a search for the text itself (lesson_support.py), on thousands
of seeded texts. The measurement edits 200 seeded documents, names ten gold
chunks in each before the edit, and counts what the gold ids point at after
it, by place and by content, and pins what the lesson page reports."""
import collections
import hashlib
import random
import unittest

from lesson_support import CORPUS, corpus, id_word_by_word, verdict_by_search
from chunk_ids import practice_answer
from chunk_ids.solution import AFTER, BEFORE, DOCUMENT, GOLD, count, id_by_content, id_shipped, index, review

WORDS = ["orders", "ship", "parcel", "refund", "card", "days", "returns", "gift", "support", "page", "3", "pm", "the", "a", "within"]
GAPS = [" ", "  ", "\n", "\t", " \n "]


class Properties(unittest.TestCase):
    def test_the_id_of_a_text_does_not_depend_on_its_spaces_or_its_place(self):
        rng = random.Random(6603)
        made = set()
        for _ in range(5_000):
            words = [rng.choice(WORDS) for _ in range(rng.randint(0, 9))]
            plain = id_by_content("doc", 0, " ".join(words))
            spaced = rng.choice(["", " ", "\n"]) + "".join(word + rng.choice(GAPS) for word in words)
            self.assertEqual(id_by_content("doc", rng.randint(0, 500), spaced), plain, repr(spaced))
            self.assertEqual(plain, id_word_by_word("doc", spaced), repr(spaced))
            made.add((tuple(words), plain))
        self.assertEqual([len(made), len({words for words, plain in made}), len({plain for words, plain in made})], [3_668, 3_668, 3_668], "3,668 different texts, and as many ids")

    def test_ids_with_numbers_are_all_different_and_the_first_of_a_text_is_plain(self):
        rng = random.Random(6604)
        repeats = 0
        for _ in range(2_000):
            chunks = [" ".join(rng.choice(WORDS[:4]) for _ in range(rng.randint(1, 2))) for _ in range(rng.randint(0, 12))]
            made = practice_answer.ids("doc", chunks)
            self.assertEqual(len(set(made)), len(chunks), chunks)
            seen = collections.Counter()
            for chunk_id, text in zip(made, chunks):
                plain = id_by_content("doc", 0, text)
                seen[plain] += 1
                self.assertEqual(chunk_id, plain if seen[plain] == 1 else f"{plain}-{seen[plain]}")
                repeats += seen[plain] > 1
        self.assertEqual(repeats, 2_757, "2,757 chunks of the 2,000 documents repeat an earlier text")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.documents = corpus()
        cls.totals = {"shipped": collections.Counter(), "content": collections.Counter()}
        cls.disagreements = 0
        for name, before, after, gold in cls.documents:
            pairs = [(f"q{place}", place) for place in gold]
            for label, make_id, by_place in (("shipped", id_shipped, True), ("content", id_by_content, False)):
                for (gold_id, status), place in zip(review(name, before, after, pairs, make_id), gold):
                    cls.totals[label][status] += 1
                    cls.disagreements += status != verdict_by_search(place, before, after, by_place)

    def test_the_documents_are_200_of_which_154_were_edited(self):
        self.assertEqual(CORPUS, {"seed": 6601, "documents": 200, "gold_for_each": 10})
        self.assertEqual([len(self.documents), sum(1 for name, before, after, gold in self.documents if before != after)], [200, 154])
        self.assertEqual([sum(len(before) for name, before, after, gold in self.documents), sum(len(after) for name, before, after, gold in self.documents)], [6_062, 6_130])
        self.assertEqual(corpus()[0], self.documents[0], "the same seed gives the same documents")
        self.assertEqual(self.disagreements, 0, "every verdict of the 4,000 is the one that a search for the text gives")

    def test_by_place_724_gold_ids_point_at_another_text(self):
        self.assertEqual(dict(self.totals["shipped"]), {"same text": 1_265, "another text": 724, "gone": 11})

    def test_by_content_no_gold_id_points_at_another_text(self):
        self.assertEqual(dict(self.totals["content"]), {"same text": 1_916, "gone": 84}, "the 1,916 gold chunks that were not touched are found, and the 84 that were changed or removed are named")
        ids = [id_by_content(name, 0, text) for name, before, after, gold in self.documents for text in before]
        self.assertEqual([len(ids), len(set(ids))], [6_062, 6_062], "every chunk has an id of its own")

    def test_a_hash_that_is_cut_too_short_gives_two_texts_one_id(self):
        rng = random.Random(6602)
        digests = [hashlib.sha256(f"text number {number} {rng.random()}".encode("utf-8")).hexdigest() for number in range(200_000)]
        collisions = {}
        for length in (4, 6, 8, 12):
            collisions[length] = len(digests) - len({digest[:length] for digest in digests})
        self.assertEqual(collisions, {4: 137_635, 6: 1_219, 8: 3, 12: 0}, "among 200,000 texts")

    def test_the_five_questions_of_the_lesson_in_numbers(self):
        shipped = review(DOCUMENT, BEFORE, AFTER, GOLD, id_shipped)
        content = review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content)
        self.assertEqual([count(shipped, "same text"), count(shipped, "another text"), count(content, "same text"), count(content, "gone")], [1, 4, 4, 1])
        self.assertEqual(len(set(index(DOCUMENT, BEFORE, id_by_content)) & set(index(DOCUMENT, AFTER, id_by_content))), 5)


if __name__ == "__main__":
    unittest.main()
