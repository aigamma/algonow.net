"""Property checks and measurements behind the lesson page.

Seeded random corpora compare every score with an independent implementation
written from the formula; the saturation and length-discount properties are
checked directly; and the last group measures what shipped against BM25 on the
lesson's own chunks, switching each correction off in turn. The corpora are
reproducible, so every expectation here is stable."""
import random
import unittest

from bm25_scoring import practice_answer
from bm25_scoring.solution import CHUNKS, QUERY, bm25, rank, raw_count, tokenize, word_weights
from lesson_support import K1, average_length_of, lesson_scores, oracle_parts, random_corpus


class Properties(unittest.TestCase):
    def test_scores_match_the_formula_on_seeded_random_corpora(self):
        rng = random.Random(21)
        for _ in range(200):
            chunks, query_words = random_corpus(rng)
            weights = word_weights(chunks, query_words)
            average = average_length_of(chunks)
            k1 = rng.choice([0.5, 1.2, 2.0])
            b = rng.choice([0.0, 0.5, 0.75, 1.0])
            scores = {}
            for name, text in chunks.items():
                scores[name] = bm25(text, query_words, weights, average, k1=k1, b=b)
                self.assertAlmostEqual(scores[name], sum(oracle_parts(chunks, name, query_words, k1, b).values()), places=12)
                self.assertEqual(raw_count(text, query_words), sum(text.split().count(word) for word in query_words))
            order = rank(scores)
            self.assertEqual(sorted(order), sorted(chunks))
            for first, second in zip(order, order[1:]):
                self.assertGreaterEqual(scores[first], scores[second])

    def test_repeating_a_word_helps_less_and_less_and_never_past_a_ceiling(self):
        weights = {"key": 1.0}
        previous = 0.0
        gains = []
        for repeats in range(1, 40):
            text = " ".join(["key"] * repeats + ["filler"] * (40 - repeats))      # the length stays 40
            score = bm25(text, ["key"], weights, 40)
            self.assertGreater(score, previous)
            self.assertLess(score, K1 + 1, "the ceiling is the weight times k1 + 1")
            gains.append(score - previous)
            previous = score
        self.assertEqual(gains, sorted(gains, reverse=True), "each extra repetition adds less than the one before")
        at_average = [round(bm25(" ".join(["key"] * n + ["filler"] * (100 - n)), ["key"], weights, 100), 4) for n in (1, 2, 4, 8)]
        self.assertEqual(at_average, [1.0, 1.375, 1.6923, 1.913])

    def test_a_longer_chunk_scores_lower_for_the_same_matches(self):
        weights = {"key": 1.0}
        short = bm25("key " + "filler " * 5, ["key"], weights, 10)
        long = bm25("key " + "filler " * 30, ["key"], weights, 10)
        self.assertGreater(short, long)
        self.assertEqual(bm25("key " + "filler " * 5, ["key"], weights, 10, b=0), bm25("key " + "filler " * 30, ["key"], weights, 10, b=0),
                         "with b = 0 the length is ignored")

    def test_default_arguments_and_keywords(self):
        query_words = tokenize(QUERY)
        weights = word_weights(CHUNKS, query_words)
        average = average_length_of(CHUNKS)
        text = CHUNKS["key-overview"]
        self.assertEqual(bm25(text, query_words, weights, average), bm25(text, query_words, weights, average, k1=1.2, b=0.75))
        self.assertEqual(bm25(text, query_words, weights, average, b=0.75, k1=1.2), bm25(text, query_words, weights, average, 1.2, 0.75),
                         "keyword arguments may come in any order, and positional ones work too")
        self.assertNotEqual(bm25(text, query_words, weights, average), bm25(text, query_words, weights, average, b=0))

    def test_answer_parts_add_up_even_when_the_query_repeats_a_word(self):
        rng = random.Random(8)
        repeated = 0
        for _ in range(200):
            chunks, query_words = random_corpus(rng)
            if len(set(query_words)) < len(query_words):
                repeated += 1
            weights = word_weights(chunks, query_words)
            average = average_length_of(chunks)
            for name, text in chunks.items():
                score, parts = practice_answer.bm25(text, query_words, weights, average)
                self.assertEqual(score, bm25(text, query_words, weights, average))
                self.assertAlmostEqual(sum(parts.values()), score, places=12)
                oracle = oracle_parts(chunks, name, query_words)
                self.assertEqual(set(parts), set(oracle))
                for word in oracle:
                    self.assertAlmostEqual(parts[word], oracle[word], places=12)
        self.assertGreater(repeated, 20, "the seeded queries do include repeated words")


class CountsVersusBm25(unittest.TestCase):
    """The evaluation that separates the two rankings: on the same chunks, what
    counting words rewards and which of BM25's corrections change the order."""

    def test_counting_ranks_the_long_overview_first_and_bm25_the_answer(self):
        query_words = tokenize(QUERY)
        counts = {name: raw_count(text, query_words) for name, text in CHUNKS.items()}
        self.assertEqual((counts["key-overview"], counts["rotate-key"]), (8, 3))
        self.assertNotIn("rotate", tokenize(CHUNKS["key-overview"]), "the chunk that wins on counts never mentions rotating")
        self.assertEqual(rank(counts)[0], "key-overview")
        scores = lesson_scores()
        self.assertEqual(rank(scores)[0], "rotate-key")
        self.assertAlmostEqual(scores["rotate-key"] - scores["key-overview"], 0.554676, places=6)

    def test_four_mentions_in_a_long_chunk_earn_about_a_quarter_more_than_one_in_a_short_chunk(self):
        query_words = tokenize(QUERY)
        weights = word_weights(CHUNKS, query_words)
        average = average_length_of(CHUNKS)
        _, top = practice_answer.bm25(CHUNKS["rotate-key"], query_words, weights, average)
        _, overview = practice_answer.bm25(CHUNKS["key-overview"], query_words, weights, average)
        self.assertAlmostEqual(overview["key"] / top["key"], 1.266144, places=6)
        self.assertAlmostEqual(overview["api"] + overview["key"], 1.990666, places=6)
        self.assertAlmostEqual(top["api"] + top["key"], 1.572227, places=6)

    def test_which_corrections_decide_this_example(self):
        without_length = lesson_scores(b=0)
        self.assertEqual(rank(without_length)[0], "key-overview", "without length normalization the overview is back on top")
        self.assertEqual((round(without_length["rotate-key"], 3), round(without_length["key-overview"], 3)), (2.29, 2.394))
        without_saturation = lesson_scores(k1=1000)
        self.assertEqual(rank(without_saturation)[0], "key-overview", "without saturation the overview is back on top")
        self.assertEqual((round(without_saturation["rotate-key"], 3), round(without_saturation["key-overview"], 3)), (2.806, 3.01))
        flat = {word: 1.0 for word in tokenize(QUERY)}
        unweighted = lesson_scores(weights=flat)
        self.assertEqual(rank(unweighted)[0], "rotate-key", "the word weights do not decide first place here")
        self.assertAlmostEqual(unweighted["webhooks"], unweighted["api-reference"], places=12)
        weighted = lesson_scores()
        self.assertGreater(weighted["webhooks"], weighted["api-reference"], "they decide third place: rotate is rarer than api")
        self.assertEqual((round(weighted["webhooks"], 3), round(weighted["api-reference"], 3)), (1.064, 0.655))


if __name__ == "__main__":
    unittest.main()
