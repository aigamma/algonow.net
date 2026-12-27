"""The measurement of the rule, on a seeded collection that is edited for a year.

200 documents of 2 to 7 chunks and 52 weeks; in a week one document in ten
is cut short, made longer, or rewritten, one in a hundred is taken down, and
in a week out of two, by chance, one is added (lesson_support.py). All of
it is made up. So the numbers below show how fast an index that is never cleaned fills
with old text in one small collection, and not how fast any real one does.
Every index is kept with the lesson's own nightly, once a week, and every
search is the lesson's own found."""
import random
import unittest

from lesson_support import RUN, live_keys, questions, year
from chunk_sync import practice_answer, starter
from chunk_sync.solution import document_of, found, nightly

# Measured.
PINS = {
    # the documents and chunks at the start and after the year, the edits of documents in the year with the fewest
    # and the most in a week, the questions, the first of them, and how many of them are different
    "year": [200, 878, 135, 471, 826, 6, 25, 300, "w158 w152 w061 w328", 254],
    # as shipped: the chunks in the index at the end; the chunks of old text at the start and after 13, 26, 39, and
    # 52 weeks; those of them whose document was taken down, and those whose document got shorter; whether every
    # chunk of the documents was in the index in every week; and the weeks in which the chunks of old text got fewer
    "shipped": [1240, [0, 284, 526, 681, 769], 487, 282, True, [33, 44, 47]],
    # with the rule: the chunks at the end, whether the index held just the chunks of the documents in every week,
    # and whether it is the index that a new start gives
    "rule": [471, True, True],
    # the 300 questions as shipped and with the rule: those with a chunk of old text in their top 3, those with
    # one first, the chunks of old text among all that were found, and all that were found
    "search": [[239, 0, 348, 900], [0, 0, 0, 900]],
    # chunks written by a new index every week, chunks of the documents that changed, how many times as many that
    # is, and the names that the rule reads in the year
    "cost": [32948, 4034, 8.2, 5316310],
    # a night with no document listed: chunks removed by the rule, chunks left, and chunks left as shipped
    "outage": [471, 0, 1240],
    # a night in which some documents cannot be read: how many, their chunks, and for the practice file as shipped
    # and for its answer the chunks removed, the documents reported, and the chunks left
    "unread": [11, 34, [[34, 0, 437], [0, 11, 471]]],
    # another seed: the chunks of the documents, the index as shipped and with the rule, and the questions with a
    # chunk of old text in their top 3 for each
    "seeds": [459, 1249, 459, 260, 0],
}


def kept(by_the_rule, seed=RUN["seed"]):
    """The index after every week of the year, kept with nightly: a list of 53 sets of names, and the last index."""
    index, names = {}, []
    for documents in year(seed):
        nightly(index, {name: list(chunks) for name, chunks in documents.items()}, by_the_rule)
        names.append(set(index))
    return names, index


def searched(index, seed=RUN["seed"]):
    """The 300 questions against an index: how many have a chunk in their top 3 that the documents no longer have,
    how many have such a chunk first, and how many chunks of the top 3 are such chunks, of all that were found."""
    live = live_keys(year(seed)[-1])
    stale = first = old = total = 0
    for question in questions(seed):
        got = [key for key, text in found(index, question, RUN["top"])]
        stale += 1 if any(key not in live for key in got) else 0
        first += 1 if got and got[0] not in live else 0
        old += sum(1 for key in got if key not in live)
        total += len(got)
    return [stale, first, old, total]


class Measurements(unittest.TestCase):
    def test_the_collection_is_200_documents_at_the_start_and_fewer_after_a_year_of_edits(self):
        weeks = year()
        changed = [sum(1 for name in weeks[week] if weeks[week - 1].get(name) != weeks[week][name]) for week in range(1, len(weeks))]
        self.assertEqual([RUN, len(weeks), len(weeks[0]), len(live_keys(weeks[0])), len(weeks[-1]), len(live_keys(weeks[-1])), sum(changed), min(changed), max(changed), len(questions()), questions()[0], len(set(questions()))],
                         [{"seed": 14401, "documents": 200, "weeks": 52, "words": 400, "questions": 300, "top": 3}, 53] + PINS["year"])
        self.assertTrue(year() is year() and year(RUN["seed"] + 1)[-1] != weeks[-1], "the same seed gives the same collection")

    def test_as_shipped_769_of_the_1240_chunks_in_the_index_are_from_text_that_is_gone(self):
        names, index = kept(False)
        weeks = year()
        every = [len(names[week] - live_keys(weeks[week])) for week in range(53)]
        old = [every[week] for week in (0, 13, 26, 39, 52)]
        fell = [week for week in range(1, 53) if every[week] < every[week - 1]]
        gone = sum(1 for key in index if document_of(key) not in weeks[-1])
        self.assertEqual([len(index), old, gone, old[-1] - gone, all(live_keys(weeks[week]) <= names[week] for week in range(53)), fell], PINS["shipped"],
                         "after a year the index holds 1,240 chunks and the documents 471: 769 chunks are from text that is gone; 487 belong to documents that were taken down, and 282 to documents that got "
                         "shorter. Their number grew in 49 of the 52 weeks and fell in 3: a document that grows again writes over its old chunks. No chunk of today is missing: nothing is lost, and nothing is ever taken away")

    def test_with_the_rule_the_index_holds_every_week_what_the_documents_hold_and_nothing_else(self):
        names, index = kept(True)
        weeks = year()
        fresh = {}
        nightly(fresh, {name: list(chunks) for name, chunks in weeks[-1].items()}, True)
        self.assertEqual([len(index), all(names[week] == live_keys(weeks[week]) for week in range(53)), index == fresh], PINS["rule"], "471 chunks at the end, the chunks of the documents in every one of the 53 weeks, and the same index as one built from nothing")

    def test_as_shipped_239_of_300_searches_have_a_chunk_of_old_text_in_their_top_three(self):
        shipped, ruled = searched(kept(False)[1]), searched(kept(True)[1])
        self.assertEqual([shipped, ruled], PINS["search"],
                         "as shipped 239 of 300 questions get at least one chunk in their top 3 that the documents no longer have, and 348 of the 900 chunks that are found are such chunks; none of them comes first here, "
                         "because every question was made from a chunk of today. With the rule no question gets one")

    def test_building_the_index_anew_every_week_writes_eight_times_the_chunks(self):
        weeks = year()
        anew = sum(len(live_keys(documents)) for documents in weeks)
        changed = len(live_keys(weeks[0])) + sum(len(weeks[week][name]) for week in range(1, 53) for name in weeks[week] if weeks[week - 1].get(name) != weeks[week][name])
        names = kept(True)[0]
        read = sum(len(weeks[week]) * len(names[week]) for week in range(1, 53))
        self.assertEqual([anew, changed, round(anew / changed, 1), read], PINS["cost"],
                         "a new index every week writes 32,948 chunks in the year, where the documents that changed have 4,034; the rule as the file has it reads every name in the index once for every document, 5.3 million names in the year")

    def test_a_night_in_which_the_source_lists_no_document_removes_every_chunk(self):
        names, index = kept(True)
        copy = dict(index)
        removed = nightly(copy, {}, True)
        untouched = dict(kept(False)[1])
        nightly(untouched, {}, False)
        self.assertEqual([len(removed), len(copy), len(untouched)], PINS["outage"], "the rule takes an empty list of documents at its word: 471 chunks are removed, where what shipped would have kept its 1,240")

    def test_a_night_in_which_eleven_documents_cannot_be_read_costs_their_chunks_as_the_practice_file_ships(self):
        weeks = year()
        final = {name: list(chunks) for name, chunks in weeks[-1].items()}
        unread = sorted(final)[::13]
        tonight = {name: (None if name in unread else chunks) for name, chunks in final.items()}
        got = []
        for module in (starter, practice_answer):
            index = dict(kept(True)[1])
            removed, told = module.nightly(index, tonight)
            got.append([len(removed), len(told), len(index)])
        self.assertEqual([len(unread), sum(len(final[name]) for name in unread), got], PINS["unread"], "eleven documents with 34 chunks cannot be read: as the practice file ships the 34 chunks are removed, and with the answer the index stays whole and the eleven are named")

    def test_another_seeded_collection_tells_the_same_story(self):
        seed = RUN["seed"] + 1
        shipped, ruled = kept(False, seed), kept(True, seed)
        self.assertEqual([len(live_keys(year(seed)[-1])), len(shipped[1]), len(ruled[1]), searched(shipped[1], seed)[0], searched(ruled[1], seed)[0]], PINS["seeds"])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against what must hold for any documents, on seeded input."""

    def test_after_a_night_by_the_rule_the_index_is_the_documents_whatever_it_was_before(self):
        rng = random.Random(1441)
        for round_ in range(300):
            def some():
                return {f"d{int(rng.random() * 8)}": [f"text {int(rng.random() * 50)}" for _ in range(int(rng.random() * 5))] for _ in range(int(rng.random() * 6))}
            before, now = some(), some()
            index = {}
            nightly(index, before, True)
            held = dict(index)
            removed = nightly(index, now, True)
            want = {f"{name}#{place}": text for name, chunks in now.items() for place, text in enumerate(chunks, start=1)}
            self.assertEqual([index, sorted(removed)], [want, sorted(set(held) - set(want))], f"round {round_}")
            shipped = dict(held)
            self.assertEqual(nightly(shipped, now, False), [])
            self.assertTrue(set(want) <= set(shipped) and set(held) <= set(shipped) and all(shipped[key] == want[key] for key in want), f"round {round_}")

    def test_found_gives_no_more_than_was_asked_for_and_the_most_shared_words_first(self):
        rng = random.Random(1442)
        for round_ in range(200):
            index = {f"d{int(rng.random() * 5)}#{place}": " ".join(f"w{int(rng.random() * 12)}" for _ in range(6)) for place in range(1, 1 + int(rng.random() * 12))}
            question, count = " ".join(f"w{int(rng.random() * 12)}" for _ in range(4)), int(rng.random() * 5)
            got = found(index, question, count)
            shared = [len(set(question.split()) & set(text.split())) for key, text in got]
            every = sorted(((-len(set(question.split()) & set(text.split())), key) for key, text in index.items() if set(question.split()) & set(text.split())))
            self.assertEqual([[key for key, text in got], shared == sorted(shared, reverse=True), all(text == index[key] for key, text in got)], [[key for minus, key in every[:count]], True, True], f"round {round_}")


if __name__ == "__main__":
    unittest.main()
