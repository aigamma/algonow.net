"""Seeded checks and the measurement of what shipped.

A seeded stand-in for a teacher (lesson_support.py): 5,000 prompts with five
samples each. A right sample states the seven words and the number of its
prompt in its own wording; with a chance of 10 in 100 a sample is off, a
right sample for another prompt, and with a chance of 10 in 100 it is a slip,
the right words with a wrong number. Those chances are made up, and a bag of
made-up words is not a teacher: what carries over is the arithmetic of
agreement, which kinds of samples it removes and which it cannot see. Every
number below was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, best_places, kinds_kept, most_common, overlap_another_way, same_mistake, world
from agreed_sample import practice_answer
from agreed_sample.solution import OFF, SAMPLES, agreed, first, overlap


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prompts = world()

    def test_the_stand_in_teacher_gives_25000_samples_for_5000_prompts(self):
        kinds = {}
        for samples in self.prompts:
            for text, kind in samples:
                kinds[kind] = kinds.get(kind, 0) + 1
        self.assertEqual([RUN, len(self.prompts), {len(samples) for samples in self.prompts}, kinds],
                         [{"seed": 9501, "prompts": 5000, "samples": 5, "off": 0.10, "slip": 0.10, "keep": 0.85, "content": 7, "vocabulary": 400, "filler": 40}, 5000, {5}, {"right": 20045, "off": 2511, "slip": 2444}])
        self.assertTrue(world() == self.prompts and world(seed=9502) != self.prompts, "the same seed gives the same samples")

    def test_the_overlap_and_the_choice_are_the_ones_made_another_way(self):
        for samples in self.prompts[::10]:
            texts = [text for text, kind in samples]
            self.assertAlmostEqual(overlap(texts[0], texts[1]), float(overlap_another_way(texts[0], texts[1])), places=12)
        for samples in self.prompts:
            for count in (3, 5):
                texts = [text for text, kind in samples[:count]]
                self.assertEqual(texts.index(agreed(texts)), best_places(texts)[0], "the earliest of the samples whose agreement is exactly the highest")

    def test_as_shipped_one_kept_sample_in_five_is_not_a_right_one(self):
        self.assertEqual(kinds_kept(self.prompts, first, 3), {"right": 3990, "off": 526, "slip": 484}, "of 5,000 first samples 526 are off and 484 state a wrong number: 1,010 that are not right")

    def test_by_agreement_of_three_samples_one_in_fourteen_is_not_a_right_one(self):
        self.assertEqual(kinds_kept(self.prompts, agreed, 3), {"right": 4634, "off": 101, "slip": 265}, "101 off and 265 with a wrong number: 366 that are not right, where the first sample gives 1,010")
        by = {}
        for samples in self.prompts:
            texts = [text for text, kind in samples[:3]]
            right = sum(1 for text, kind in samples[:3] if kind == "right")
            row = by.setdefault(right, [0, 0])
            row[0] += 1
            row[1] += samples[texts.index(agreed(texts))][1] == "right"
        self.assertEqual(sorted(by.items()), [(0, [49, 0]), (1, [440, 170]), (2, [1964, 1917]), (3, [2547, 2547])],
                         "with two right samples of three the kept one is right in 1,917 of 1,964 prompts, and with one right sample in 170 of 440")

    def test_by_agreement_of_five_samples_one_in_sixty_is_not_a_right_one(self):
        self.assertEqual(kinds_kept(self.prompts, agreed, 5), {"right": 4917, "off": 3, "slip": 80}, "3 off and 80 with a wrong number: 83 that are not right, for five calls of the teacher where three samples cost three")

    def test_the_text_that_most_samples_have_word_for_word_is_the_first_sample(self):
        self.assertEqual([sum(1 for samples in self.prompts if len({text for text, kind in samples}) < 5), kinds_kept(self.prompts, most_common, 3), kinds_kept(self.prompts, most_common, 5)], [0, {"right": 3990, "off": 526, "slip": 484}, {"right": 3990, "off": 526, "slip": 484}],
                         "no two of the five samples of a prompt are the same text, so a vote on whole texts keeps the first one")

    def test_a_mistake_that_most_samples_share_is_kept_more_often_than_before(self):
        same = same_mistake(9502)
        kinds = sum(1 for samples in same for text, kind in samples if kind == "slip")
        self.assertEqual([len(same), kinds, kinds_kept(same, first, 3), kinds_kept(same, agreed, 3), kinds_kept(same, practice_answer.agreed, 3)], [500, 1061, {"right": 136, "off": 0, "slip": 364}, {"right": 110, "off": 0, "slip": 390}, {"right": 101, "off": 0, "slip": 399}],
                         "where 1,061 of 1,500 samples state the same wrong number, the first sample is wrong for 364 of 500 prompts, and the agreed one for 390")

    def test_numbers_that_must_match_trade_wrong_numbers_for_samples_that_are_off(self):
        self.assertEqual([kinds_kept(self.prompts, practice_answer.agreed, 3), kinds_kept(self.prompts, practice_answer.agreed, 5)], [{"right": 4639, "off": 180, "slip": 181}, {"right": 4973, "off": 11, "slip": 16}],
                         "with three samples 181 wrong numbers are kept where it was 265, and 180 samples that are off where it was 101: 361 in all, against 366; with five samples it is 27 against 83")
        self.assertEqual([sum(1 for samples in SAMPLES.values() if first(samples) in OFF), sum(1 for samples in SAMPLES.values() if agreed(samples) in OFF)], [2, 0], "and the four prompts of the lesson: 2 and 0")


if __name__ == "__main__":
    unittest.main()
