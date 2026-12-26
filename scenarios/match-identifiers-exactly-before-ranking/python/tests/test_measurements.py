"""Seeded checks and the measurement of what shipped.

390 seeded help pages (lesson_support.py): one for each of 300 error codes,
30 overviews that name three codes each, and 60 guides without a code; and
310 queries: 200 about a code that has a page, 50 about a code that has none,
and 60 without any code. The similarity is the cosine over letter triples.
It stands in for an embedding: like one, it sees that two codes look alike.
Every number below was produced by running the lesson's own functions with
that similarity. A ranking by shared words and the fusion of the two rankings
are measured on the same queries."""
import unittest

from lesson_support import RUN, by_identifier_another_way, cosine, fused, identifiers_another_way, pages, queries, triples, words
from exact_ids.solution import CHUNKS, K, QUERIES, by_identifier, by_similarity, identifiers


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages, cls.codes = pages()
        cls.queries = queries(cls.codes)
        cls.ids = [identifiers(page) for page in cls.pages]
        vectors = [triples(page) for page in cls.pages]
        bags = [words(page) for page in cls.pages]
        cls.rows = []
        for kind, code, text in cls.queries:
            asked = triples(text)
            scores = [cosine(asked, vector) for vector in vectors]
            shared = words(text)
            by_words = sorted(range(1, len(cls.pages) + 1), key=lambda number: (-len(shared & bags[number - 1]), number))
            cls.rows.append({"kind": kind, "code": code, "text": text, "scores": scores, "similar": by_similarity(scores, len(scores)), "rule": by_identifier(text, cls.pages, scores, len(scores)), "words": by_words})

    def of(self, kind):
        return [row for row in self.rows if row["kind"] == kind]

    def holds(self, number, code):
        return code in self.ids[number - 1]

    def test_the_set_is_390_pages_and_310_queries(self):
        self.assertEqual([RUN, len(self.pages), len(self.codes), len(set(self.codes)), [len(self.of(kind)) for kind in ("known", "unknown", "plain")], sum(1 for some in self.ids if some)],
                         [{"seed": 9001, "codes": 300, "overviews": 30, "guides": 60, "known": 200, "unknown": 50, "plain": 60}, 390, 300, 300, [200, 50, 60], 330])
        self.assertTrue(pages() == (self.pages, self.codes) and queries(self.codes) == self.queries, "the same seed gives the same pages and queries")
        self.assertTrue(all(not any(row["code"] in some for some in self.ids) for row in self.of("unknown")), "no page holds a code of the second kind")

    def test_the_identifiers_and_the_rankings_are_the_ones_made_another_way(self):
        for page in self.pages:
            self.assertEqual(identifiers(page), identifiers_another_way(page))
        for row in self.rows[::7]:
            self.assertEqual(identifiers(row["text"]), identifiers_another_way(row["text"]))
            for k in (1, 3, len(self.pages)):
                self.assertEqual(by_identifier(row["text"], self.pages, row["scores"], k), by_identifier_another_way(row["text"], self.pages, row["scores"], k))

    def test_by_similarity_the_first_chunk_holds_the_code_for_52_of_200_queries(self):
        known = self.of("known")
        self.assertEqual([sum(1 for row in known if self.holds(row["similar"][0], row["code"])), sum(1 for row in known if any(self.holds(number, row["code"]) for number in row["similar"][:2])),
                          sum(1 for row in known if self.pages[row["similar"][0] - 1].startswith(f"Error {row['code']} "))], [52, 63, 35],
                         "what shipped: the most similar page is about the code that was asked for 52 of 200 queries, and one of the first two for 63")

    def test_by_the_rule_the_first_chunk_holds_the_code_for_all_200(self):
        known = self.of("known")
        self.assertEqual([sum(1 for row in known if row["rule"] and self.holds(row["rule"][0], row["code"])), sum(1 for row in known if self.pages[row["rule"][0] - 1].startswith(f"Error {row['code']} ")), sum(len(row["rule"]) for row in known),
                          all(all(self.holds(number, row["code"]) for number in row["rule"]) for row in known)], [200, 159, 262, True],
                         "every chunk that is handed over holds the code; for 159 queries the first is the page of the code itself, and for the others an overview that names it")

    def test_for_a_code_without_a_page_what_shipped_answers_with_another_code_50_times_of_50(self):
        unknown = self.of("unknown")
        self.assertEqual([sum(1 for row in unknown if self.ids[row["similar"][0] - 1]), sum(1 for row in unknown if row["rule"] == []), sum(1 for row in unknown if self.ids[row["words"][0] - 1]), sum(1 for row in unknown if self.ids[fused(row["similar"], row["words"])[0] - 1])],
                         [50, 50, 50, 50], "the most similar page, the page with the most shared words, and the first page of their fusion are each about another code every time; the rule hands over nothing every time")

    def test_a_query_without_a_code_gets_the_same_chunks_both_ways(self):
        plain = self.of("plain")
        self.assertEqual([sum(1 for row in plain if row["rule"] == row["similar"]), sum(1 for row in plain if identifiers(row["text"]) == set())], [60, 60])

    def test_shared_words_put_the_code_first_for_162_queries_and_fusion_for_158(self):
        known = self.of("known")
        self.assertEqual([sum(1 for row in known if self.holds(row["words"][0], row["code"])), sum(1 for row in known if self.holds(fused(row["similar"], row["words"])[0], row["code"]))], [162, 158],
                         "a ranking by shared words, and its fusion with the similarity, are better than the similarity alone, and neither is sure of the code")

    def test_the_two_queries_of_the_lesson_in_numbers(self):
        self.assertEqual([[by_similarity(scores, K), by_identifier(query, CHUNKS, scores, K)] for query, scores in QUERIES.items()], [[[1, 2], [2, 6]], [[1, 2], []]])


if __name__ == "__main__":
    unittest.main()
