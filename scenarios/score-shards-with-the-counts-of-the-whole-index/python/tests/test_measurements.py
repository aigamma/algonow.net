"""The measurement of the rule, on a seeded index of 1,200 documents.

Four products with 300 documents each, in four shards, and 400 queries of
two words: a word of a product and a general word of one document
(lesson_support.py). All of it is made up. So the numbers below show what
the counts of one shard do to an index that is split by product, and not
how any real index behaves. Every search is made with the lesson's own
search_as_shipped and search, and with the search of the practice files."""
import unittest

from lesson_support import PRODUCTS, RUN, SIZES, documents, queries, shards
from whole_counts import practice_answer, starter
from whole_counts.solution import complete, counts, search, search_as_shipped, whole

# Measured.
PINS = {
    # the documents, the words of all of them, and the queries
    "index": [1200, 14184, 400],
    # shards by product: the queries whose first result has every word, as shipped and with the rule; the results
    # with every word among the best three of all queries, as shipped and with the rule; and how many there could be
    "product": [259, 400, 614, 1171, 1171],
    # the same documents spread at random into four shards
    "random": [400, 400, 1171, 1171, 1171],
    # shards of 600, 300, 200, and 100 documents: by product, and at random
    "unequal": [[273, 400, 658, 1159, 1159], [400, 400, 1159, 1159, 1159]],
    # the documents that have the word of a product, added up over the 400 queries: in the shard of the product, and
    # in the three other shards together
    "word": [32254, 4255],
    # the first query: its words, their counts in each shard and in the whole index, and the first results both ways
    "query": [["mobile6", "g50"], [(300, {"mobile6": 7, "g50": 6}), (300, {"mobile6": 4, "g50": 10}), (300, {"mobile6": 84, "g50": 18}), (300, {"mobile6": 3, "g50": 11})], (1200, {"mobile6": 98, "g50": 45}),
              ["admin-15", "admin-196", "admin-3"], ["mobile-106", "mobile-137", "mobile-193"]],
    # the best 8 when every shard sends 2: the queries with the same list as the whole index gives, the results of
    # the best 8 that are kept, of how many, and the results that the shards send with shares and with 8 from each
    "practice": [0, 1328, 3200, 3200, 12781],
    # another seed, by product: as "product"
    "seeds": [269, 400, 633, 1180, 1180],
}


def tally(sizes="equal", by="product", seed=RUN["seed"]):
    """Over all queries: the first results with every word as shipped and with the rule, the results with every word among the best three both ways, and how many of them there could be."""
    flat = {name: words for name, product, words in documents(sizes, seed)}
    index = shards(sizes, by, seed)
    out = [0, 0, 0, 0, 0]
    for query in queries(sizes, seed):
        query = list(query)
        shipped, ruled = search_as_shipped(index, query, 3), search(index, query, 3)
        out[0] += complete(shipped[:1], flat, query)
        out[1] += complete(ruled[:1], flat, query)
        out[2] += complete(shipped, flat, query)
        out[3] += complete(ruled, flat, query)
        out[4] += min(3, sum(1 for words in flat.values() if query[0] in words and query[1] in words))
    return out


class Measurements(unittest.TestCase):
    def test_the_seeded_index_is_1200_documents_of_four_products_and_400_queries(self):
        every = documents()
        index = shards()
        self.assertEqual([RUN, len(every), sum(len(words) for name, product, words in every), len(queries()), list(index), [len(docs) for docs in index.values()], [len(docs) for docs in shards("equal", "random").values()],
                          [len(docs) for docs in shards("unequal").values()], sorted(name for docs in shards("equal", "random").values() for name in docs) == sorted(name for name, product, words in every)],
                         [{"seed": 15001, "queries": 400}] + PINS["index"] + [PRODUCTS, [300, 300, 300, 300], [300, 300, 300, 300], SIZES["unequal"], True])
        self.assertTrue(documents() is documents() and documents("equal", RUN["seed"] + 1) != documents() and all(name.startswith(shard) for shard, docs in index.items() for name in docs), "the same seed gives the same index")

    def test_by_product_the_counts_of_a_shard_put_a_page_with_every_word_first_for_259_of_400_queries(self):
        self.assertEqual(tally(), PINS["product"],
                         "with shards by product, the first result has both words of the query for 259 of 400 queries as shipped, and among the best three 614 results have both where 1,171 could. With the counts of the whole index "
                         "it is all 400 and all 1,171: with one set of weights a document with every word cannot be beaten, so that side is right by construction")

    def test_a_word_of_a_product_is_everywhere_in_its_own_shard_and_rare_in_the_others(self):
        index = shards()
        own = other = 0
        for query in queries():
            for shard, docs in index.items():
                size, found = counts(docs, [query[0]])
                if query[0].startswith(shard):
                    own += found[query[0]]
                else:
                    other += found[query[0]]
        self.assertEqual([own, other, round(own / 400, 1), round(other / 1200, 1)], PINS["word"] + [80.6, 3.5],
                         "the word of a product that a query has is in 80.6 documents of the shard of its product and in 3.5 of each other shard, on average: its own shard gives it a small weight and every other shard a large one")

    def test_the_first_query_gets_three_pages_with_one_word_as_shipped(self):
        index = shards()
        query = list(queries()[0])
        flat = {name: words for name, product, words in documents()}
        shipped, ruled = search_as_shipped(index, query, 3), search(index, query, 3)
        self.assertEqual([query, [counts(docs, query) for docs in index.values()], whole(index, query), [name for name, points in shipped], [name for name, points in ruled]], PINS["query"])
        self.assertEqual([complete(shipped, flat, query), complete(ruled, flat, query), round(shipped[0][1], 3), round(ruled[0][1], 3), [sorted(word for word in query if word in flat[name]) for name, points in shipped]],
                         [0, 3, 4.615, 5.904, [["mobile6"], ["mobile6"], ["mobile6"]]],
                         "the word mobile6 is in 84 documents of the mobile shard and in 3 of the admin shard. As shipped the best three are admin pages that have that one word; with the rule they are mobile pages with both words")

    def test_with_the_documents_spread_at_random_both_ways_find_the_same(self):
        self.assertEqual(tally("equal", "random"), PINS["random"],
                         "the same 1,200 documents spread at random into four shards: every shard then counts nearly what the whole index counts, and the counts of a shard put a page with every word first for all 400 queries")

    def test_shards_of_different_sizes_tell_the_same_story(self):
        self.assertEqual([tally("unequal"), tally("unequal", "random")], PINS["unequal"])

    def test_a_share_of_the_best_eight_from_every_shard_keeps_1328_of_3200(self):
        index = shards()
        same = kept = shared = whole_ = 0
        for query in queries():
            query = list(query)
            starter.SENT.clear()
            practice_answer.SENT.clear()
            shares = [name for name, points in starter.search(index, query, 8)]
            answer = [name for name, points in practice_answer.search(index, query, 8)]
            self.assertEqual(answer, [name for name, points in search(index, query, 8)], "every shard sends its best 8, and the best 8 of the index come out")
            same += 1 if shares == answer else 0
            kept += len(set(shares) & set(answer))
            shared += sum(starter.SENT)
            whole_ += sum(practice_answer.SENT)
        starter.SENT.clear()
        practice_answer.SENT.clear()
        self.assertEqual([same, kept, 8 * 400, shared, whole_], PINS["practice"],
                         "with a share of 2 from each of the four shards no query gets the best 8 of the index, and 1,328 of the 3,200 results that belong there are kept: the best 8 are mostly in one shard. Sending 8 from each "
                         "shard costs 12,781 results where the shares cost 3,200")

    def test_another_seed_tells_the_same_story(self):
        self.assertEqual([tally("equal", "product", RUN["seed"] + 1), tally("equal", "random", RUN["seed"] + 1)[:2]], [PINS["seeds"], [400, 400]])


if __name__ == "__main__":
    unittest.main()
