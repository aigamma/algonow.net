"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: counts are exact, and scores
are compared to twelve decimal places with an independent implementation
written from the formula (lesson_support.py). The seeded property checks and
the comparison with what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest

from bm25_scoring import practice_answer
from bm25_scoring.solution import CHUNKS, QUERY, bm25, rank, raw_count, tokenize, word_weights
from lesson_support import (B, FIXTURES, K1, PACKAGE, average_length_of, expected, lesson_scores, oracle_parts,
                            run_alone, run_source_alone)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_words_lengths_and_raw_counts_of_the_lesson_input(self):
        query_words = tokenize(QUERY)
        self.assertEqual(query_words, ["rotate", "api", "key"])
        self.assertEqual(tokenize("Rotate  an API\tkey"), ["rotate", "an", "api", "key"], "lowercase, any whitespace")
        self.assertEqual(tokenize(""), [])
        self.assertEqual([len(tokenize(text)) for text in CHUNKS.values()], [8, 23, 6, 6, 10])
        self.assertEqual(sum(len(tokenize(text)) for text in CHUNKS.values()), 53)
        self.assertEqual(average_length_of(CHUNKS), 10.6)
        self.assertEqual({name: raw_count(text, query_words) for name, text in CHUNKS.items()},
                         {"rotate-key": 3, "key-overview": 8, "webhooks": 1, "api-reference": 1, "invoices": 0})

    def test_word_weights_follow_how_many_chunks_hold_the_word(self):
        weights = word_weights(CHUNKS, tokenize(QUERY))
        self.assertAlmostEqual(weights["rotate"], math.log(3.5 / 2.5 + 1), places=12)     # in 2 of 5 chunks
        self.assertAlmostEqual(weights["key"], math.log(3.5 / 2.5 + 1), places=12)        # in 2 of 5
        self.assertAlmostEqual(weights["api"], math.log(2.5 / 3.5 + 1), places=12)        # in 3 of 5
        self.assertEqual([round(weights[word], 3) for word in ["rotate", "api", "key"]], [0.875, 0.539, 0.875])
        everywhere = word_weights({"a": "x y", "b": "x z", "c": "x"}, ["x", "y", "nowhere"])
        self.assertGreater(everywhere["nowhere"], everywhere["y"])
        self.assertGreater(everywhere["y"], everywhere["x"])
        self.assertGreater(everywhere["x"], 0, "the weight stays positive even for a word in every chunk")
        self.assertEqual(word_weights({"a": "key key key"}, ["key"]), word_weights({"a": "key"}, ["key"]),
                         "a chunk counts once however often it repeats the word")

    def test_scores_of_the_five_chunks(self):
        scores = lesson_scores()
        self.assertEqual({name: round(score, 3) for name, score in scores.items()},
                         {"rotate-key": 2.545, "key-overview": 1.991, "webhooks": 1.064, "api-reference": 0.655, "invoices": 0.0})
        for name in CHUNKS:
            self.assertAlmostEqual(scores[name], sum(oracle_parts(CHUNKS, name, tokenize(QUERY)).values()), places=12, msg=name)
        self.assertEqual(scores["invoices"], 0.0, "a chunk with none of the words scores exactly zero")

    def test_the_trace_the_page_shows_for_the_two_top_chunks(self):
        """The page's trace table: length factor, saturated value, weight, and part."""
        average = average_length_of(CHUNKS)
        factor_short = 1 - B + B * 8 / average
        factor_long = 1 - B + B * 23 / average
        self.assertEqual((round(factor_short, 3), round(factor_long, 3)), (0.816, 1.877))
        saturated_once = 1 * (K1 + 1) / (1 + K1 * factor_short)
        saturated_four = 4 * (K1 + 1) / (4 + K1 * factor_long)
        self.assertEqual((round(saturated_once, 3), round(saturated_four, 3)), (1.112, 1.407))
        weights = word_weights(CHUNKS, tokenize(QUERY))
        self.assertEqual(round(weights["key"] * saturated_once, 3), 0.973)
        self.assertEqual(round(weights["api"] * saturated_once, 3), 0.599)
        self.assertEqual(round(weights["key"] * saturated_four, 3), 1.232)
        self.assertEqual(round(weights["api"] * saturated_four, 3), 0.759)
        self.assertAlmostEqual(bm25("key filler", ["key"], {"key": 1.0}, 2), 1.0, places=12,
                               msg="one mention in a chunk of average length earns exactly the weight")

    def test_rank_orders_names_by_score_and_ties_keep_their_order(self):
        query_words = tokenize(QUERY)
        counts = {name: raw_count(text, query_words) for name, text in CHUNKS.items()}
        self.assertEqual(rank(counts), ["key-overview", "rotate-key", "webhooks", "api-reference", "invoices"])
        self.assertEqual(rank(lesson_scores()), ["rotate-key", "key-overview", "webhooks", "api-reference", "invoices"])
        self.assertEqual(rank({"a": 1, "b": 2, "c": 1, "d": 2}), ["b", "d", "a", "c"], "equal scores stay in the order they were given")
        self.assertEqual(rank({}), [])
        before = dict(counts)
        rank(counts)
        self.assertEqual(list(counts.items()), list(before.items()), "rank returns a new list and leaves the dictionary alone")

    def test_invalid_inputs_are_rejected(self):
        query_words = tokenize(QUERY)
        weights = word_weights(CHUNKS, query_words)
        for average in [0, -3]:
            with self.assertRaises(ValueError) as caught:
                bm25(CHUNKS["rotate-key"], query_words, weights, average)
            self.assertEqual(str(caught.exception), f"average_length must be above 0, got {average}")
        with self.assertRaises(KeyError, msg="weights computed for another query fail loudly instead of scoring a word as zero"):
            bm25(CHUNKS["rotate-key"], ["rotate", "billing"], weights, 10.6)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(CHUNKS)
        query_words = tokenize(QUERY)
        weights = word_weights(CHUNKS, query_words)
        weights_before = dict(weights)
        lesson_scores()
        self.assertEqual((CHUNKS, query_words, weights), (before, ["rotate", "api", "key"], weights_before))


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected bm25 to return (score, parts) with parts a dictionary; got float"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_dictionary_with_the_wrong_parts(self):
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(starter.count("    return score\n"), 1)
        result = run_source_alone(starter.replace("    return score\n", "    return score, {}\n"))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: expected the part of rotate in rotate-key to be 0.973; got None")
        halved = starter.replace("    return score\n", "    return score, {\"rotate\": score / 2, \"api\": 0.0, \"key\": score / 2}\n")
        result = run_source_alone(halved)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected the part of rotate in rotate-key to be 0.973; got 1.27"), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_following_the_hint_in_the_starter_prints_the_expected_output(self):
        """The plainest edit a learner can make from the hint: one new line
        before the loop and the last two lines rewritten. It must reach the
        same output as the answer file."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        edits = [
            ("    score = 0.0\n    for word in query_words:\n", "    score = 0.0\n    parts = {}\n    for word in query_words:\n"),
            ("        score += weights[word] * saturated\n    return score\n",
             "        part = weights[word] * saturated\n        parts[word] = part\n        score += part\n    return score, parts\n"),
        ]
        for old, new in edits:
            self.assertEqual(starter.count(old), 1, old)
            starter = starter.replace(old, new)
        result = run_source_alone(starter)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_returns_the_same_score_and_parts_that_add_up_to_it(self):
        query_words = tokenize(QUERY)
        weights = word_weights(CHUNKS, query_words)
        average = average_length_of(CHUNKS)
        scores = lesson_scores()
        for name, text in CHUNKS.items():
            score, parts = practice_answer.bm25(text, query_words, weights, average)
            self.assertEqual(score, scores[name], "the total is unchanged by the practice")
            self.assertEqual(list(parts), query_words, "one part per query word, in query order")
            self.assertAlmostEqual(sum(parts.values()), score, places=12)
            oracle = oracle_parts(CHUNKS, name, query_words)
            for word in query_words:
                self.assertAlmostEqual(parts[word], oracle[word], places=12)
        _, top = practice_answer.bm25(CHUNKS["rotate-key"], query_words, weights, average)
        _, overview = practice_answer.bm25(CHUNKS["key-overview"], query_words, weights, average)
        self.assertEqual([round(top[word], 3) for word in query_words], [0.973, 0.599, 0.973])
        self.assertEqual([round(overview[word], 3) for word in query_words], [0.0, 0.759, 1.232])

    def test_answer_keeps_the_guard(self):
        with self.assertRaises(ValueError):
            practice_answer.bm25(CHUNKS["rotate-key"], ["rotate"], {"rotate": 1.0}, 0)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "CHUNKS = ", "# --- answer begins ---"), segment(starter, "CHUNKS = ", "def bm25"))
        self.assertEqual(segment(answer, "def raw_count"), segment(starter, "def raw_count"))
        self.assertEqual(segment(starter, "CHUNKS = ", "def bm25"), segment(solution, "CHUNKS = ", "def bm25"),
                         "the practice runs on the same chunks, tokenizer, and word weights")
        self.assertEqual(segment(starter, "def raw_count", "if __name__"), segment(solution, "def raw_count", "if __name__"))
        self.assertEqual(segment(starter, "    if average_length <= 0:", "def raw_count"),
                         segment(solution, "    if average_length <= 0:", "def raw_count"),
                         "the starter's bm25 is the solution's, apart from its docstring")


def six(value):
    return round(float(value), 6)


def derive_trace():
    """Everything the animation needs, from the real functions: the query
    words with how many chunks hold each and its weight, and for every chunk
    its length, its count of each query word, its raw count, its length factor,
    each word's part of its BM25 score, and the total; then the two rankings.
    Floats carry six decimals. The animation's JavaScript port must reproduce
    this exactly."""
    query_words = tokenize(QUERY)
    weights = word_weights(CHUNKS, query_words)
    average = average_length_of(CHUNKS)
    chunks = []
    counts = {}
    scores = {}
    for name, text in CHUNKS.items():
        words = tokenize(text)
        score, parts = practice_answer.bm25(text, query_words, weights, average)
        assert score == bm25(text, query_words, weights, average)
        counts[name] = raw_count(text, query_words)
        scores[name] = score
        chunks.append({
            "name": name,
            "length": len(words),
            "counts": {word: words.count(word) for word in query_words},
            "rawCount": counts[name],
            "lengthFactor": six(1 - B + B * len(words) / average),
            "parts": {word: six(parts[word]) for word in query_words},
            "bm25": six(score),
        })
    return {
        "query": QUERY,
        "queryWords": query_words,
        "n": len(CHUNKS),
        "averageLength": six(average),
        "k1": K1,
        "b": B,
        "weights": {word: {"containing": sum(1 for text in CHUNKS.values() if word in tokenize(text)), "weight": six(weights[word])} for word in query_words},
        "chunks": chunks,
        "rankings": {"rawCount": rank(counts), "bm25": rank(scores)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on chunks.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_chunks_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"query": QUERY, "k1": K1, "b": B, "chunks": CHUNKS})
        self.assertEqual(list(fixture["chunks"]), list(CHUNKS), "the chunks keep their order")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["weights"], {"rotate": {"containing": 2, "weight": 0.875469}, "api": {"containing": 3, "weight": 0.538997},
                                            "key": {"containing": 2, "weight": 0.875469}})
        overview = trace["chunks"][1]
        self.assertEqual((overview["name"], overview["length"], overview["counts"], overview["rawCount"]),
                         ("key-overview", 23, {"rotate": 0, "api": 4, "key": 4}, 8))
        self.assertEqual((overview["parts"], overview["bm25"]), ({"rotate": 0.0, "api": 0.758564, "key": 1.232102}, 1.990666))
        self.assertEqual(trace["chunks"][0]["parts"], {"rotate": 0.973114, "api": 0.599113, "key": 0.973114})
        self.assertEqual(trace["rankings"]["rawCount"][0], "key-overview")
        self.assertEqual(trace["rankings"]["bm25"][0], "rotate-key")


if __name__ == "__main__":
    unittest.main()
