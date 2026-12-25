"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly. Word counts and document
frequencies are exact. Scores are floating-point sums, so they are compared to
twelve decimal places with an independent implementation written from the
formula: it finds document frequencies with sets, counts occurrences with
list.count, and never uses a Counter. The seeded random corpora are
reproducible, so their expectations are stable too."""
import copy
import json
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from bm25_scoring import practice_answer
from bm25_scoring.solution import CHUNKS, QUERY, bm25, rank, raw_count, tokenize, word_weights

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "bm25_scoring"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
K1 = 1.2
B = 0.75
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def average_length_of(chunks):
    return sum(len(text.lower().split()) for text in chunks.values()) / len(chunks)


def oracle_parts(chunks, name, query_words, k1=K1, b=B):
    """Each query word's BM25 part for one chunk, straight from the formula:
    idf(word) * tf * (k1 + 1) / (tf + k1 * (1 - b + b * length / average)).
    A word the query repeats counts once per occurrence, into the same entry."""
    documents = {key: text.lower().split() for key, text in chunks.items()}
    average = sum(len(words) for words in documents.values()) / len(documents)
    words = documents[name]
    parts = {}
    for word in query_words:
        containing = len([key for key, tokens in documents.items() if word in set(tokens)])
        idf = math.log((len(documents) - containing + 0.5) / (containing + 0.5) + 1)
        tf = words.count(word)
        parts[word] = parts.get(word, 0.0) + idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(words) / average))
    return parts


def lesson_scores(k1=K1, b=B, weights=None):
    query_words = tokenize(QUERY)
    weights = weights or word_weights(CHUNKS, query_words)
    average = average_length_of(CHUNKS)
    return {name: bm25(text, query_words, weights, average, k1=k1, b=b) for name, text in CHUNKS.items()}


def random_corpus(rng):
    vocabulary = ["rotate", "api", "key", "billing", "webhook", "secret", "page", "the", "every", "limits", "owner", "invoice"]
    chunks = {}
    for index in range(rng.randint(1, 8)):
        chunks[f"chunk-{index}"] = " ".join(rng.choice(vocabulary) for _ in range(rng.randint(1, 30)))
    query_words = [rng.choice(vocabulary + ["absent"]) for _ in range(rng.randint(1, 4))]
    return chunks, query_words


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
