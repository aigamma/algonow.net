"""The measurement of the rule, on seeded chunks.

240 seeded chunks of made-up words and 120 questions (lesson_support.py).
44 of the chunks were edited after the move to the new model and have a
vector of the new model; the others still have their old one. The models
are the stand-ins of the lesson: the same words, given different places.
All of it is made up. So the numbers below show what happens when vectors
of two models stand in one index, and not how well a real embedding model
searches. Every number was produced by running the lesson's own
functions."""
import random
import unittest

from lesson_support import RUN, corpus, cosine_another_way, embed_another_way, measure, part_way, ranked_another_way
from one_model import practice_answer, solution, starter
from one_model.solution import NOW, as_built, as_shipped, by_the_rule, cosine, embed, embedded_again, ranked


def both(counts):
    """Questions that find their chunk first: all of them, those whose chunk has an old vector, and those whose
    chunk was edited."""
    return [counts["old"][0] + counts["new"][0], counts["old"], counts["new"]]


class Measurements(unittest.TestCase):
    def test_the_run_is_240_seeded_chunks_and_44_were_edited_after_the_move(self):
        pages, edited, asked = corpus()
        self.assertEqual([RUN["seed"], len(pages), len(edited), len(asked), sum(1 for question, name in asked if name in edited), pages[0][0], pages[0][1].split()[:3], asked[0], len(pages[0][1].split())],
                         [13201, 240, 44, 120, 17, "c001", ["kazef", "birveldor", "sundor"], ("tamsun yotvelnok ganvel tamsun dorlodor tamvel retdorpri", "c235"), 14])
        self.assertTrue(corpus() is corpus() and corpus(RUN["seed"] + 1)[0][0] != pages[0], "the same seed gives the same chunks")

    def test_before_the_move_114_of_120_questions_find_their_chunk(self):
        self.assertEqual(both(measure(solution, "before")), [114, [98, 103], [16, 17]], "every chunk and every question under the old model: 114 of 120 questions find their chunk first")

    def test_as_shipped_no_question_finds_a_chunk_that_has_an_old_vector(self):
        self.assertEqual(both(measure(solution, "shipped")), [16, [0, 103], [16, 17]],
                         "questions under the new model against the index as the job left it: 16 of 120 find their chunk, and of the 103 whose chunk still has an old vector not one")

    def test_after_196_chunks_are_embedded_again_113_questions_find_their_chunk(self):
        counts, again = measure(solution, "after")
        self.assertEqual([both(counts), again], [[113, [97, 103], [16, 17]], 196], "with every chunk under the new model the search is as good as it was before the move: 113 of 120")

    def test_the_rule_refuses_the_seeded_index_and_a_search_of_the_new_vectors_alone_finds_no_more(self):
        pages, edited, asked = corpus()
        index = as_built(list(pages), list(edited))
        with self.assertRaises(ValueError) as refused:
            by_the_rule(index, asked[0][0], NOW)
        counts, unseen = measure(solution, "own")
        self.assertEqual([str(refused.exception), both(counts), unseen], ["196 of 240 chunks have no vector of the model new", [16, [0, 103], [16, 17]], 196],
                         "a search that compares only the vectors of the question's own model finds the same 16, and cannot see 196 chunks: it is honest about the index, and no more useful")

    def test_one_text_under_two_models_has_almost_nothing_in_common(self):
        pages, edited, asked = corpus()
        same = [cosine(embed(text, "old"), embed(text, "new")) for name, text in pages]
        self.assertEqual([round(sum(same) / len(same), 3), round(max(same), 3), round(min(same), 3), all(len(embed(text, "old")) == len(embed(text, "new")) for name, text in pages[:20])], [0.058, 0.375, 0.0, True],
                         "the vectors of one chunk under the two models: a cosine of 0.06 in the mean, where it is 1 under one model; and both have 256 places, so that nothing fails")

    def test_part_of_the_way_the_practice_answer_stays_with_the_old_model(self):
        self.assertEqual([[part_way(module, share) for share in (0.1, 0.5, 0.9, 1.0)] for module in (starter, practice_answer)],
                         [[("new", 10, 24), ("new", 47, 120), ("new", 99, 216), ("new", 113, 240)], [("old", 114, 24), ("old", 114, 120), ("old", 114, 216), ("new", 113, 240)]],
                         "as shipped the search moves to the new model with the first chunk and finds 10, 47, and 99 of 120 on the way; the answer stays with the old model and finds 114 until every chunk has its new vector")

    def test_other_seeded_runs_tell_the_same_story(self):
        self.assertEqual([[both(measure(solution, "before", seed))[0], both(measure(solution, "shipped", seed)), both(measure(solution, "after", seed)[0])[0], measure(solution, "after", seed)[1]] for seed in (13202, 13203)],
                         [[115, [17, [0, 102], [17, 18]], 114, 196], [115, [25, [0, 94], [25, 26]], 113, 192]])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way (lesson_support.py), on seeded texts."""

    def test_embed_and_cosine_are_those_made_another_way(self):
        pages, edited, asked = corpus()
        rng = random.Random(1321)
        for round_ in range(300):
            first, second = pages[int(rng.random() * len(pages))][1], asked[int(rng.random() * len(asked))][0]
            for model in ("old", "new"):
                self.assertEqual(embed(first, model), embed_another_way(first, model), f"round {round_}")
                self.assertAlmostEqual(cosine(embed(first, model), embed(second, model)), cosine_another_way(embed(first, model), embed(second, model)), places=12)
            self.assertAlmostEqual(cosine(embed(first, "old"), embed(second, "new")), cosine_another_way(embed(first, "old"), embed(second, "new")), places=12)

    def test_ranked_is_the_ranking_made_another_way(self):
        pages, edited, asked = corpus()
        rng = random.Random(1322)
        for round_ in range(60):
            start = int(rng.random() * 200)
            index = as_built(list(pages[start:start + 1 + int(rng.random() * 30)]), list(edited))
            question = asked[int(rng.random() * len(asked))][0]
            for model in ("old", "new"):
                got, other = ranked(index, question, model), ranked_another_way(index, question, model, embed)
                self.assertEqual([name for score, name in got], [name for score, name in other], f"round {round_}")
                for (score, name), (wanted, same) in zip(got, other, strict=True):
                    self.assertAlmostEqual(score, wanted, places=12)

    def test_what_shipped_is_right_on_an_index_of_one_model(self):
        pages, edited, asked = corpus()
        whole, count = embedded_again(as_built(list(pages[:60]), list(edited)), NOW)
        for question, name in asked[:40]:
            self.assertTrue(as_shipped(whole, question) == by_the_rule(whole, question, NOW), "with one model in the index the two ways give the same ranking")
        self.assertEqual([sorted({record["model"] for record in whole}), len(whole)], [["new"], 60])


if __name__ == "__main__":
    unittest.main()
