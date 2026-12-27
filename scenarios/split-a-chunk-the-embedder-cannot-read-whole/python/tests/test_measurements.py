"""The measurement of the rule, on seeded chunks.

300 seeded chunks and 1,500 seeded questions (lesson_support.py). A chunk
has 1 to 6 sentences of 8 to 14 words, so that 219 of the 300 are longer
than the 20 words that the stand-in embedder of the lesson reads. A
question asks about one sentence of one chunk. The chunks, the questions,
and the embedder are made up: the embedder knows words and no meanings,
and its match divides by the size of a vector, which favors short pieces
more than a real model may. So the numbers below show what the limit does
to an index of this kind, and not how much any real embedder loses. Every
number was produced by running the lesson's own functions."""
import functools
import math
import random
import unittest
from unittest import mock

from lesson_support import RUN, cut_every, match_another_way, pieces_another_way, plain, questions, search_another_way, vector_another_way, world
from embed_limit import practice_answer, solution
from embed_limit.solution import LIMIT, STOP, as_shipped, by_the_rule, embed, match, never_read, pieces, search, words_of


def pairs(long_share=0.0, seed=RUN["seed"]):
    return [(name, text) for name, text, lengths, topic in world(seed, long_share=long_share)]


def index_of(chunks, cut):
    """An index with one vector for every piece that `cut` makes of a text."""
    return [(name, embed(piece)) for name, text in chunks for piece in cut(text)]


def right(index, asked, limit=LIMIT):
    """How many questions find their chunk: in all, and for the questions whose sentence the embedder reads
    whole, in part, and not at all when the chunk gets one vector."""
    counts = {"read": [0, 0], "part": [0, 0], "unread": [0, 0]}
    for question, gold, start, end in asked:
        kind = "read" if end <= limit else ("part" if start < limit else "unread")
        counts[kind][1] += 1
        counts[kind][0] += search(question, index) == gold
    return sum(found for found, of in counts.values()), {kind: tuple(pair) for kind, pair in counts.items()}


@functools.lru_cache(maxsize=None)
def measured(way):
    chunks = pairs()
    cuts = {"every": lambda text: cut_every(words_of(text), LIMIT), "sentence": lambda text: [words_of(sentence) for sentence in text.split(". ")]}
    index = as_shipped(chunks) if way == "shipped" else (by_the_rule(chunks) if way == "ruled" else index_of(chunks, cuts[way]))
    return (len(index),) + right(index, questions())


def with_long_sentences(share):
    """Seeded chunks in which a share of the sentences is longer than the embedder reads: the chunks that the
    worked example refuses, and what an index finds with the pieces of the practice answer and with a cut of
    every long sentence every 20 words."""
    chunks, asked = pairs(share), questions(long_share=share)
    refused = 0
    for name, text in chunks:
        try:
            pieces(text, LIMIT)
        except ValueError:
            refused += 1

    def packed(text):
        """Whole sentences packed as in the lesson, and a long sentence cut every 20 words."""
        parts, piece = [], []
        for sentence in text.split(". "):
            words = words_of(sentence)
            if len(words) > LIMIT:
                parts += ([piece] if piece else []) + cut_every(words, LIMIT)
                piece = []
                continue
            if len(piece) + len(words) > LIMIT:
                parts.append(piece)
                piece = []
            piece = piece + words
        return parts + ([piece] if piece else [])

    answer, naive = index_of(chunks, lambda text: practice_answer.pieces(text, LIMIT)), index_of(chunks, packed)
    small = sum(1 for name, text in chunks for piece in packed(text) if len(piece) < 5)
    shortest = min(len(piece) for name, text in chunks for piece in practice_answer.pieces(text, LIMIT))
    return [sum(1 for name, text, lengths, topic in world(long_share=share) for length in lengths if length > LIMIT), refused, right(as_shipped(chunks), asked)[0], len(answer), right(answer, asked)[0], shortest, right(naive, asked)[0], small]


class Measurements(unittest.TestCase):
    def test_the_chunks_are_300_seeded_ones_and_219_are_longer_than_the_embedder_reads(self):
        chunks = world()
        lengths = [sum(sentences) for name, text, sentences, topic in chunks]
        self.assertEqual([RUN, len(chunks), sum(lengths), sum(1 for length in lengths if length > LIMIT), max(lengths), never_read(pairs()), round(never_read(pairs()) / sum(lengths), 4), chunks[0][0], chunks[0][2], questions()[0], len(questions())],
                         [{"seed": 12601, "chunks": 300, "topics": 40, "questions": 1500, "subject": 0.5}, 300, 10781, 219, 73, 5339, 0.4952, "p0", (13, 10, 8), ("f185x1a f185x1b t32w1 c30 s185", "p185", 9, 17), 1500],
                         "5,339 of 10,781 words, half of them, are past the 20 words that the embedder reads")
        self.assertTrue(world() is chunks and world(RUN["seed"] + 1)[0][1] != chunks[0][1] and all(len(words_of(text)) == sum(sentences) for name, text, sentences, topic in chunks), "the same seed gives the same chunks")

    def test_as_shipped_three_of_four_questions_about_an_unread_sentence_find_another_chunk(self):
        vectors, found, kinds = measured("shipped")
        self.assertEqual([vectors, found, kinds, 410 - 113], [300, 936, {"read": (649, 807), "part": (174, 283), "unread": (113, 410)}, 297],
                         "one vector for each chunk: 936 of 1,500 questions find their chunk; of the 410 that ask about a sentence the embedder never read, 113 do, by the subject and the topic alone")

    def test_with_the_rule_261_questions_gain_their_chunk_and_121_lose_it(self):
        vectors, found, kinds = measured("ruled")
        self.assertEqual([vectors, found, kinds, found - measured("shipped")[1], min(len(piece) for name, text in pairs() for piece in pieces(text, LIMIT))], [820, 1076, {"read": (603, 807), "part": (186, 283), "unread": (287, 410)}, 140, 8],
                         "820 vectors for 300 chunks: 1,076 questions find their chunk, 140 more than as shipped, and 287 of the 410 about a sentence that was never read")
        shipped, ruled = as_shipped(pairs()), by_the_rule(pairs())
        moved = {"read": [0, 0], "part": [0, 0], "unread": [0, 0]}
        for question, gold, start, end in questions():
            before, after = search(question, shipped) == gold, search(question, ruled) == gold
            kind = "read" if end <= LIMIT else ("part" if start < LIMIT else "unread")
            moved[kind][0] += before and not after
            moved[kind][1] += after and not before
        self.assertEqual([moved, sum(lost for lost, gained in moved.values()), sum(gained for lost, gained in moved.values())], [{"read": [71, 25], "part": [33, 45], "unread": [17, 191]}, 121, 261],
                         "the rule is not only a gain: 261 questions gain their chunk and 121 lose it to a piece of another one; of the 807 about a sentence that was read, 71 lose it and 25 gain it")

    def test_a_cut_every_twenty_words_is_worse_than_no_cut_at_all(self):
        vectors, found, kinds = measured("every")
        small = sum(1 for name, text in pairs() for piece in cut_every(words_of(text), LIMIT) if len(piece) < 5)
        self.assertEqual([vectors, found, kinds, small, measured("sentence")[:2]], [687, 623, {"read": (372, 807), "part": (105, 283), "unread": (146, 410)}, 69, (992, 1052)],
                         "a new piece every 20 words leaves 69 last pieces of fewer than 5 words, and such a piece matches almost any question here: 623 found, where no cut at all finds 936; one sentence a piece finds 1,052 with 992 vectors")

    def test_an_embedder_that_reads_the_whole_chunk_finds_more_than_the_pieces_do(self):
        found = []
        for window in (40, 10 ** 9):
            with mock.patch.object(solution, "LIMIT", window):
                found.append((right(solution.as_shipped(pairs()), questions(), window)[0], solution.never_read(pairs())))
        self.assertEqual(found, [(1147, 1922), (1231, 0)], "one vector for each chunk from an embedder that reads 40 words finds 1,147, and from one that reads everything 1,231, where the pieces of the rule find 1,076")

    def test_the_gain_depends_on_how_often_a_question_names_the_subject_of_its_chunk(self):
        chunks = pairs()
        shipped, ruled = as_shipped(chunks), by_the_rule(chunks)
        self.assertEqual([[right(index, questions(subject=share))[0] for index in (shipped, ruled)] for share in (0.0, 1.0)], [[703, 886], [1182, 1277]],
                         "when no question names the subject the rule finds 886 where what shipped finds 703; when every question names it, 1,277 and 1,182, since the subject stands in the first sentence, which is read")

    def test_other_seeds_give_the_same_picture(self):
        got = []
        for seed in (12611, 12621):
            chunks = pairs(seed=seed)
            asked = questions(seed + 1, world_seed=seed)
            got.append([right(as_shipped(chunks), asked)[0], right(by_the_rule(chunks), asked)[0], len(by_the_rule(chunks))])
        self.assertEqual(got, [[950, 1088, 852], [907, 1084, 846]], "two other sets of chunks and questions: 950 and 907 found as shipped, 1,088 and 1,084 with the rule")

    def test_long_sentences_are_refused_by_the_worked_example_and_cut_by_the_practice_answer(self):
        self.assertEqual([with_long_sentences(0.05), with_long_sentences(0.2)], [[53, 48, 900, 946, 1070, 8, 923, 15], [182, 132, 842, 1068, 1021, 8, 732, 50]],
                         "when 53 sentences are longer than the limit, the worked example refuses 48 of 300 chunks; the practice answer cuts them into nearly equal parts and finds 1,070, and a cut every 20 words, with 15 pieces of fewer than 5 words, finds 923")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way (lesson_support.py), on seeded input."""

    def test_the_embedder_holds_what_one_made_another_way_holds(self):
        rng = random.Random(1261)
        vocabulary = sorted(STOP)[:6] + [f"w{number}" for number in range(30)]
        for case in range(200):
            some = [vocabulary[int(rng.random() * len(vocabulary))] for _ in range(int(rng.random() * 45))]
            self.assertEqual(embed(some), vector_another_way(some, LIMIT, STOP), f"case {case}")

    def test_the_match_is_the_cosine_made_another_way(self):
        rng = random.Random(1262)
        for case in range(300):
            one = {f"w{int(rng.random() * 12)}" for _ in range(int(rng.random() * 8))}
            other = {f"w{int(rng.random() * 12)}" for _ in range(int(rng.random() * 8))}
            self.assertAlmostEqual(match(one, other), match_another_way(one, other), places=12, msg=f"case {case}")
            self.assertEqual(match(one, other), match(other, one), f"case {case}: the match does not depend on which vector is named first")

    def test_the_pieces_are_those_of_a_version_made_another_way(self):
        rng = random.Random(1263)
        for case in range(150):
            name, text, lengths, topic = world()[int(rng.random() * 300)]
            limit = 14 + int(rng.random() * 30)
            mine = pieces(text, limit)
            self.assertEqual(mine, pieces_another_way(text, limit), f"case {case}")
            self.assertEqual([[word for piece in mine for word in piece], max(len(piece) for piece in mine) <= limit], [words_of(text), True], f"case {case}: every word once and in order, and no piece over the limit")

    def test_the_search_names_the_chunk_that_a_search_made_another_way_names(self):
        for index in (as_shipped(pairs()), by_the_rule(pairs())):
            compared = 0
            for question, gold, start, end in questions()[:200]:
                asked = vector_another_way(plain(question), LIMIT, STOP)
                scores = sorted({round(match_another_way(asked, vector), 9) for name, vector in index}, reverse=True)
                if len(scores) > 1 and scores[0] - scores[1] < 1e-6:
                    continue        # two scores that are equal but for the last digit: which comes first is not a thing to pin
                compared += 1
                self.assertEqual(search(question, index), search_another_way(question, index, LIMIT, STOP), question)
            self.assertGreater(compared, 190, "nearly every question has one best score")

    def test_the_practice_answer_keeps_every_word_and_cuts_into_nearly_equal_parts(self):
        cut = practice_answer.pieces
        rng = random.Random(1264)
        for case in range(200):
            name, text, lengths, topic = world(long_share=0.2)[int(rng.random() * 300)]
            limit = 9 + int(rng.random() * 20)
            mine = cut(text, limit)
            self.assertEqual([[word for piece in mine for word in piece], max(len(piece) for piece in mine) <= limit], [plain(text), True], f"case {case}: every word once and in order, and no piece over the limit")
            length = 1 + int(rng.random() * 200)
            parts = [len(piece) for piece in cut(" ".join(["w"] * length), limit)]
            self.assertEqual([len(parts), max(parts) - min(parts) <= 1, sum(parts)], [math.ceil(length / limit), True, length], f"case {case}: as few parts as fit, of nearly equal length")


if __name__ == "__main__":
    unittest.main()
