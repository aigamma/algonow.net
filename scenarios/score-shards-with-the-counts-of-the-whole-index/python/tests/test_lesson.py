"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten documents of the lesson and on small inputs made for
one purpose each. The same functions on a seeded index of 1,200 documents
in four shards are measured in test_measurements.py."""
import heapq
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from whole_counts import practice_answer, starter
from whole_counts.solution import QUERY, SHARDS, best, complete, counted, counts, matched, score, search, search_as_shipped, told, whole

INDEX = {name: words for documents in SHARDS.values() for name, words in documents.items()}


def names(results):
    return [name for name, points in results]


def rounded(results):
    return [(name, round(points, 3)) for name, points in results]


def added(words, query, total, found):
    """The weights of a document added one after another in the order of the query. sum() adds floats more exactly
    since Python 3.12, so its result can differ in the last place, and with it the order of two scores that are
    equal on paper."""
    points = 0.0
    for word in query:
        if word in words:
            points += math.log(1 + total / found[word])
    return points


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_documents_in_two_shards(self):
        both = sorted(name for name, words in INDEX.items() if "download" in words and "invoice" in words)
        self.assertEqual([list(SHARDS), [sorted(documents) for documents in SHARDS.values()], sorted(set(len(words) for words in INDEX.values())), QUERY, both, sorted(name for name, words in INDEX.items() if "invoice" in words),
                          sorted(name for name, words in INDEX.items() if "download" in words), all(isinstance(words, set) for words in INDEX.values())],
                         [["billing", "api"], [["b1", "b2", "b3", "b4", "b5"], ["a1", "a2", "a3", "a4", "a5"]], [3], ["download", "invoice"], ["b1", "b2", "b3", "b5"], ["a2", "b1", "b2", "b3", "b4", "b5"], ["a1", "b1", "b2", "b3", "b5"], True],
                         "five documents of three words in each shard; every billing page says invoice and four say download, where one API page has each word; four billing pages have both words of the query")

    def test_the_python_constructs_do_what_the_page_says(self):
        words = {"invoice", "tax", "invoice"}
        nested = {"x": {"d1": {"a"}}, "y": {"d2": {"b"}}}
        flat = {}
        for documents in nested.values():
            flat.update(documents)
        seen = []
        for shard, documents in nested.items():
            for name, bag in documents.items():
                seen.append((shard, name, sorted(bag)))
        pairs = [(-1.5, "b"), (-2.0, "c"), (-1.5, "a")]
        pairs.sort()
        size, found = counts({"d": {"a"}}, ["a"])
        counted_ = {}
        counted_["a"] = counted_.get("a", 0) + 2
        counted_["a"] = counted_.get("a", 0) + 3
        self.assertEqual([len(words), "invoice" in words, "pdf" not in words, type({}).__name__, type({"a"}).__name__, type(set()).__name__, flat, seen, pairs, pairs[:2], (size, found), counted_, round(math.log(1 + 5 / 5), 3),
                          round(math.log(1 + 5 / 1), 3), f"{1.7917:.2f}", f"{2.0:.2f}", ", ".join([]), " ".join(["download", "invoice"])],
                         [2, True, True, "dict", "set", "set", {"d1": {"a"}, "d2": {"b"}}, [("x", "d1", ["a"]), ("y", "d2", ["b"])], [(-2.0, "c"), (-1.5, "a"), (-1.5, "b")], [(-2.0, "c"), (-1.5, "a")], (1, {"a": 1}), {"a": 5}, 0.693, 1.792,
                          "1.79", "2.00", "", "download invoice"],
                         "a set holds a word once and answers in; empty braces are a dictionary and not a set; update puts the documents of every shard into one dictionary; pairs sort by their first part and then by their second, "
                         "so a minus sign puts the highest score first; a function hands back two values at once; a word in every document weighs log 2, and a word in one of five weighs log 6")

    def test_as_shipped_every_shard_scores_with_its_own_counts_and_two_pages_with_one_word_come_first(self):
        shipped = search_as_shipped(SHARDS, QUERY, 3)
        everything = search_as_shipped(SHARDS, QUERY, 10)
        self.assertEqual([rounded(shipped), complete(shipped, INDEX, QUERY), rounded(everything)[3:], names(everything)[:2], [sorted(matched(INDEX[name], QUERY)) for name in names(everything)[:2]], complete(everything[:6], INDEX, QUERY),
                          round(math.log(6), 3), round(math.log(2) + math.log(2.25), 3)],
                         [[("a1", 1.792), ("a2", 1.792), ("b1", 1.504)], 1, [("b2", 1.504), ("b3", 1.504), ("b5", 1.504), ("b4", 0.693), ("a3", 0.0), ("a4", 0.0), ("a5", 0.0)], ["a1", "a2"], [["download"], ["invoice"]], 4, 1.792, 1.504],
                         "in the API shard each word of the query is in one document of five and weighs log 6; in the billing shard both are nearly everywhere and weigh log 2 and log 2.25 together. So two API pages with one word each come "
                         "before the four billing pages with both")

    def test_counts_tells_the_documents_of_a_shard_and_those_that_have_each_word(self):
        self.assertEqual([counts(SHARDS["billing"], QUERY), counts(SHARDS["api"], QUERY), counts({}, QUERY), counts(SHARDS["api"], []), counts(SHARDS["api"], ["nothing"]), counts({"d": {"a", "b"}, "e": {"a"}}, ["a", "b", "c"]),
                          counts(SHARDS["billing"], ["invoice", "invoice"]), list(counts(SHARDS["billing"], ["invoice", "download"])[1])],
                         [(5, {"download": 4, "invoice": 5}), (5, {"download": 1, "invoice": 1}), (0, {"download": 0, "invoice": 0}), (5, {}), (5, {"nothing": 0}), (2, {"a": 2, "b": 1, "c": 0}), (5, {"invoice": 10}),
                          ["invoice", "download"]],
                         "a word that no document has counts nothing, and the words come in the order of the query; a word that the query says twice is counted twice, so a query says each word once")

    def test_score_adds_a_weight_for_every_word_of_the_query_that_a_document_has(self):
        self.assertEqual([round(score({"download", "invoice"}, QUERY, 5, {"download": 4, "invoice": 5}), 3), round(score({"invoice"}, QUERY, 5, {"download": 4, "invoice": 5}), 3), score({"tax"}, QUERY, 5, {"download": 4, "invoice": 5}),
                          round(score({"invoice"}, QUERY, 10, {"download": 5, "invoice": 6}), 3), round(score({"download"}, QUERY, 10, {"download": 5, "invoice": 6}), 3), score(set(), QUERY, 10, {"download": 5, "invoice": 6}),
                          score({"download"}, [], 10, {}), score({"x"}, ["x"], 4, {"x": 4}) == math.log(2), score({"x"}, ["x"], 4, {"x": 1}) == math.log(5), score({"tax"}, QUERY, 5, {"download": 0, "invoice": 0})],
                         [1.504, 0.693, 0.0, 0.981, 1.099, 0.0, 0.0, True, True, 0.0],
                         "the fewer documents have a word, the more it weighs; a document with no word of the query scores nothing, also where no document has the word, so nothing is divided by a count of nothing")

    def test_best_puts_the_highest_score_first_and_equal_scores_by_name(self):
        scored = [(1.0, "b"), (2.0, "c"), (1.0, "a"), (0.5, "d")]
        kept = list(scored)
        self.assertEqual([best(scored, 2), best(scored, 4), best(scored, 9), best(scored, 0), best([], 3), best([(1.0, "b10"), (1.0, "b9")], 2), scored],
                         [[("c", 2.0), ("a", 1.0)], [("c", 2.0), ("a", 1.0), ("b", 1.0), ("d", 0.5)], [("c", 2.0), ("a", 1.0), ("b", 1.0), ("d", 0.5)], [], [], [("b10", 1.0), ("b9", 1.0)], kept],
                         "the pairs come back as a name and a score; a k beyond the list gives the whole list; names are compared as text; the list that was given is as it was")

    def test_with_the_counts_of_the_whole_index_the_shards_do_not_matter(self):
        ruled = search(SHARDS, QUERY, 3)
        self.assertEqual([rounded(ruled), complete(ruled, INDEX, QUERY), rounded(search(SHARDS, QUERY, 10))[3:], search(SHARDS, QUERY, 10) == search({"all": INDEX}, QUERY, 10),
                          search(SHARDS, QUERY, 10) == search_as_shipped({"all": INDEX}, QUERY, 10), search({}, QUERY, 3), search(SHARDS, [], 2), names(search(SHARDS, ["token"], 3)), round(math.log(3) + math.log(1 + 10 / 6), 3)],
                         [[("b1", 2.079), ("b2", 2.079), ("b3", 2.079)], 3, [("b5", 2.079), ("a1", 1.099), ("a2", 0.981), ("b4", 0.981), ("a3", 0.0), ("a4", 0.0), ("a5", 0.0)], True, True, [], [("a1", 0.0), ("a2", 0.0)], ["a3", "a4", "a1"], 2.079],
                         "with one set of counts the four billing pages with both words come first, and a page with one word gets the same score in either shard. The search gives what one shard with every document would give")
        # On seeded indexes, however the documents are put into shards, the search gives the best of one shard with all of them.
        rng = random.Random(1501)
        vocabulary = ["a", "b", "c", "d", "e", "f"]
        for round_ in range(300):
            everything = {}
            for number in range(1 + int(rng.random() * 14)):
                everything[f"d{number:02d}"] = set(word for word in vocabulary if rng.random() < 0.4)
            pieces = 1 + int(rng.random() * 4)
            shards = {f"s{piece}": {} for piece in range(pieces)}
            for name, words in everything.items():
                shards[f"s{int(rng.random() * pieces)}"][name] = words
            query = [word for word in vocabulary if rng.random() < 0.4]
            k = 1 + int(rng.random() * 6)
            total = len(everything)
            found = {word: sum(1 for words in everything.values() if word in words) for word in query}
            want = sorted(((-added(words, query, total, found), name) for name, words in everything.items()))[:k]
            exact = {name: math.fsum(math.log(1 + total / found[word]) for word in query if word in words) for name, words in everything.items()}
            got = search(shards, query, k)
            self.assertEqual([names(got), [round(points, 9) for name, points in got], whole(shards, query)], [[name for minus, name in want], [round(exact[name], 9) for minus, name in want], (total, found)], f"round {round_}")

    def test_whole_adds_up_the_counts_of_the_shards(self):
        self.assertEqual([whole(SHARDS, QUERY), whole({}, QUERY), whole({"one": SHARDS["api"]}, QUERY), whole(SHARDS, ["token", "pdf", "nothing"]), whole({"a": {}, "b": {"d": {"x"}}}, ["x"]), list(whole(SHARDS, ["invoice", "download"])[1])],
                         [(10, {"download": 5, "invoice": 6}), (0, {}), (5, {"download": 1, "invoice": 1}), (10, {"token": 2, "pdf": 1, "nothing": 0}), (1, {"x": 1}), ["invoice", "download"]],
                         "the documents and the counts of every word are added up over the shards; a shard with no document adds nothing")

    def test_matched_told_complete_and_counted_say_what_the_lines_of_the_output_say(self):
        shipped, ruled = search_as_shipped(SHARDS, QUERY, 3), search(SHARDS, QUERY, 3)
        self.assertEqual([matched({"invoice", "download"}, QUERY), matched({"invoice"}, QUERY), matched({"tax"}, QUERY), matched({"invoice", "download"}, ["invoice", "download"]), told(shipped, INDEX, QUERY), told(ruled, INDEX, QUERY),
                          told([], INDEX, QUERY), complete(shipped, INDEX, QUERY), complete(ruled, INDEX, QUERY), complete([], INDEX, QUERY), complete(shipped, INDEX, ["download"]), counted(5, {"download": 4, "invoice": 5}),
                          counted(0, {}), counted(10, {"invoice": 6})],
                         [["download", "invoice"], ["invoice"], [], ["invoice", "download"], "a1 1.79 (download), a2 1.79 (invoice), b1 1.50 (download, invoice)",
                          "b1 2.08 (download, invoice), b2 2.08 (download, invoice), b3 2.08 (download, invoice)", "", 1, 3, 0, 2, "5 documents: download in 4, invoice in 5", "0 documents: ", "10 documents: invoice in 6"])

    def test_inputs_are_not_modified(self):
        shards = {shard: {name: set(words) for name, words in documents.items()} for shard, documents in SHARDS.items()}
        query = list(QUERY)
        search_as_shipped(SHARDS, QUERY, 3)
        search(SHARDS, QUERY, 3)
        whole(SHARDS, QUERY)
        counts(SHARDS["api"], QUERY)
        self.assertEqual([SHARDS, QUERY], [shards, query])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    LINE = "        for name, points in from_shard(documents, query, total, found, k):"

    def edited_starter(self, body):
        """The starter with its search replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def search(shards, query, k):")
        end = source.index("def names(results):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the best 4 are b1, b2, a1, a2; four billing pages have both words, and they are b1, b2, b3, b5\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        starter.SENT.clear()
        self.assertEqual([names(starter.search(starter.SHARDS, starter.QUERY, 4)), list(starter.SENT), names(starter.search(starter.SHARDS, starter.QUERY, 1)), names(starter.search(starter.SHARDS, starter.QUERY, 10))],
                         [["b1", "b2", "a1", "a2"], [2, 2], [], ["b1", "b2", "b3", "b5", "a1", "a2", "b4"]], "as shipped every shard sends half of what is asked for, and for the best 1 it sends nothing at all")

    def test_starter_check_catches_a_version_that_rounds_the_share_up(self):
        body = self.ANSWER.replace(self.LINE, "        for name, points in from_shard(documents, query, total, found, k // len(shards) + 1):")
        self.assertEqual(self.first_line_of(body), "NOT OK: the best 4 are b1, b2, b3, a1; four billing pages have both words, and they are b1, b2, b3, b5")

    def test_starter_check_catches_a_version_in_which_a_shard_sends_every_document(self):
        body = self.ANSWER.replace(self.LINE, "        for name, points in from_shard(documents, query, total, found, len(documents)):")
        self.assertEqual(self.first_line_of(body), "NOT OK: the shards sent [5, 2] results for the best 4; every shard sends its own best through from_shard, and no more than 4")
        central = '''def search(shards, query, k):
    total, found = whole(shards, query)
    scored = []
    for documents in shards.values():
        for name, words in documents.items():
            scored.append((score(words, query, total, found), name))
    return best(scored, k)'''
        self.assertEqual(self.first_line_of(central), "NOT OK: the shards sent [] results for the best 4; every shard sends its own best through from_shard, and no more than 4")

    def test_starter_check_catches_a_version_that_does_not_put_in_order_what_the_shards_send(self):
        body = self.ANSWER.replace("            merged.append((points, name))\n    return best(merged, k)", "            merged.append((name, points))\n    return merged[:k]")
        self.assertEqual(self.first_line_of(body), "NOT OK: for download sdk the best 2 are b1, b2; what the shards send is put in order again, and a1 has both words")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def search(shards, query, k):
    total, found = whole(shards, query)
    merged = []
    for shard in shards:
        sent = from_shard(shards[shard], query, total, found, k)
        merged = merged + sent
    merged.sort(key=by_score)
    return merged[:k]


def by_score(result):
    name, points = result
    return (-points, name)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "the lists of the shards added together and sorted with a key")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_best_k_of_the_whole_index_and_no_shard_sends_more_than_k(self):
        module = practice_answer
        module.SENT.clear()
        four = module.search(module.SHARDS, module.QUERY, 4)
        sent_four = list(module.SENT)
        module.SENT.clear()
        ten = module.search(module.SHARDS, module.QUERY, 10)
        sent_ten = list(module.SENT)
        module.SENT.clear()
        self.assertEqual([rounded(four), sent_four, names(ten), sent_ten, names(module.search(module.SHARDS, ["download", "sdk"], 2)), module.search(module.SHARDS, module.QUERY, 0), module.search({}, module.QUERY, 3),
                          names(module.search(module.SHARDS, ["token"], 5)), rounded(module.from_shard(module.SHARDS["api"], module.QUERY, 10, {"download": 5, "invoice": 6}, 1)), module.names(four)],
                         [[("b1", 2.079), ("b2", 2.079), ("b3", 2.079), ("b5", 2.079)], [4, 2], ["b1", "b2", "b3", "b5", "a1", "a2", "b4"], [5, 2], ["a1", "b1"], [], [], ["a3", "a4"], [("a1", 1.099)], ["b1", "b2", "b3", "b5"]],
                         "a shard sends its best k that have a word of the query, or all that it has; a document with no word of the query is not sent")
        # On seeded indexes the answer gives the best k of one shard with every document, of those that have a word of the query, and no shard sends more than k.
        rng = random.Random(1502)
        vocabulary = ["a", "b", "c", "d", "e", "f"]
        for round_ in range(300):
            pieces = 1 + int(rng.random() * 4)
            shards = {f"s{piece}": {} for piece in range(pieces)}
            everything = {}
            for number in range(1 + int(rng.random() * 14)):
                everything[f"d{number:02d}"] = set(word for word in vocabulary if rng.random() < 0.4)
                shards[f"s{int(rng.random() * pieces)}"][f"d{number:02d}"] = everything[f"d{number:02d}"]
            query = [word for word in vocabulary if rng.random() < 0.4]
            k = int(rng.random() * 7)
            total = len(everything)
            found = {word: sum(1 for words in everything.values() if word in words) for word in query}
            scores = {name: added(words, query, total, found) for name, words in everything.items()}
            exact = {name: math.fsum(math.log(1 + total / found[word]) for word in query if word in words) for name, words in everything.items()}
            want = heapq.nsmallest(k, ((-points, name) for name, points in scores.items() if points > 0))
            module.SENT.clear()
            got = module.search(shards, query, k)
            self.assertEqual([names(got), [round(points, 9) for name, points in got], len(module.SENT), all(sent <= k for sent in module.SENT)], [[name for minus, name in want], [round(exact[name], 9) for minus, name in want], pieces, True], f"round {round_}")
        module.SENT.clear()

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def search(shards, query, k):", "    return best(merged, k)\n")
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("counts", "score", "best", "whole"):
            body = worked[worked.index(f"def {name}("):]
            self.assertIn(body[:body.index("\n\n\n")], before_starter, f"{name} of the practice file is {name} of the worked example")
        self.assertEqual([starter.SHARDS, starter.QUERY, practice_answer.SHARDS], [SHARDS, QUERY, SHARDS], "the practice file has the index and the query of the worked example")


class Fixtures(unittest.TestCase):
    def test_index_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "index.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"query": QUERY, "shards": [{"name": shard, "documents": [{"name": name, "words": sorted(words)} for name, words in documents.items()]} for shard, documents in SHARDS.items()]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["total"], trace["found"], [(shard["name"], shard["total"], shard["found"]) for shard in trace["shards"]], trace["shards"][1]["documents"][1], trace["shipped"], trace["rule"], trace["practice"]],
                         [10, {"download": 5, "invoice": 6}, [("billing", 5, {"download": 4, "invoice": 5}), ("api", 5, {"download": 1, "invoice": 1})], {"name": "a2", "words": ["invoice"], "own": 1.791759, "whole": 0.980829},
                          {"names": ["a1", "a2", "b1"], "complete": 1}, {"names": ["b1", "b2", "b3"], "complete": 3}, {"shipped": {"names": ["b1", "b2", "a1", "a2"], "sent": [2, 2]}, "answer": {"names": ["b1", "b2", "b3", "b5"], "sent": [4, 2]}}])


if __name__ == "__main__":
    unittest.main()
