"""Seeded checks and the measurement of what shipped.

5,000 seeded pairs of a prompt and a teacher output whose kind is known
(lesson_support.py): answers, answers that begin almost like a refusal,
answers that begin with a refusal phrase or mention one, refusals at the
start, refusals in other words, and refusals after a polite first sentence.
Every number below was produced by running the lesson's own functions on
those pairs. A small student that is fit to the targets and sampled shows
what a model learns from each version of the set."""
import random
import unittest

from lesson_support import IS_REFUSAL, RUN, begins_another_way, fit, pairs, sample
from refusal_filter import practice_answer
from refusal_filter.solution import PAIRS, REFUSALS, by_phrase, is_refusal, reason, split

KINDS = ["answer", "near", "self", "mention", "refusal", "other", "late"]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pairs, cls.kinds = pairs()
        cls.truth = [kind in IS_REFUSAL for kind in cls.kinds]

    def dropped_by(self, flag):
        """What a rule drops: the count, the refusals and the answers among
        them, the refusals that are left in the set, and the kinds."""
        dropped = [index for index, (prompt, target) in enumerate(self.pairs) if flag(target)]
        refusals = sum(1 for index in dropped if self.truth[index])
        kinds = {}
        for index in dropped:
            kinds[self.kinds[index]] = kinds.get(self.kinds[index], 0) + 1
        return [len(dropped), refusals, len(dropped) - refusals, sum(self.truth) - refusals, kinds]

    def test_the_set_is_5000_pairs_with_564_refusals(self):
        self.assertEqual([RUN, len(self.pairs), [self.kinds.count(kind) for kind in KINDS], sum(self.truth)], [{"seed": 8901, "pairs": 5000, "replies": 2000}, 5000, [4122, 216, 48, 50, 334, 68, 162], 564])
        self.assertTrue(pairs() == (self.pairs, self.kinds), "the same seed gives the same pairs")

    def test_the_decisions_are_the_ones_made_another_way(self):
        for prompt, target in self.pairs:
            found = reason(target)
            self.assertEqual(found, begins_another_way(target, REFUSALS), target)
            self.assertEqual(is_refusal(target), found is not None)
        kept, dropped = split(self.pairs)
        self.assertEqual([len(kept) + len(dropped), kept + dropped == [pair for pair in self.pairs if not is_refusal(pair[1])] + [pair for pair in self.pairs if is_refusal(pair[1])]], [5000, True])

    def test_as_shipped_one_target_in_nine_is_a_refusal(self):
        self.assertEqual([len(self.pairs), sum(self.truth), round(sum(self.truth) / len(self.pairs), 3)], [5000, 564, 0.113], "what shipped trains on all 5,000 targets, 564 of them refusals")

    def test_the_rule_drops_334_refusals_and_48_answers_and_leaves_230_refusals(self):
        self.assertEqual(self.dropped_by(is_refusal), [382, 334, 48, 230, {"refusal": 334, "self": 48}], "the 48 answers begin with a phrase; the 230 refusals that are left are in other words or come after a polite sentence")
        kept, dropped = split(self.pairs)
        self.assertEqual([len(kept), len(dropped), by_phrase(dropped) == by_phrase(self.pairs), sorted(by_phrase(dropped).items())], [4618, 382, True, [("as an ai", 181), ("i can't help with", 66), ("i cannot help with", 59), ("i'm sorry, but i can't", 76)]])

    def test_the_start_of_any_sentence_finds_the_162_late_refusals(self):
        self.assertEqual(self.dropped_by(lambda target: practice_answer.reason(target) is not None), [544, 496, 48, 68, {"refusal": 334, "self": 48, "late": 162}], "the practice variation leaves 68 refusals, the ones in other words")

    def test_a_phrase_anywhere_drops_98_answers_and_two_whole_sentences_miss_463_refusals(self):
        anywhere = self.dropped_by(lambda target: any(phrase in target.lower() for phrase in REFUSALS))
        whole = {"I'm sorry, but I can't help with that request.", "I can't help with that."}
        self.assertEqual([anywhere[:4], anywhere[4]["mention"], self.dropped_by(lambda target: target in whole)], [[594, 496, 98, 68], 50, [101, 101, 0, 463, {"refusal": 101}]],
                         "a phrase anywhere also drops the 50 answers that mention one; a list of two whole sentences drops no answer and finds 101 of 564 refusals")

    def test_a_student_fit_to_the_targets_repeats_their_refusals(self):
        results = []
        for keep in (lambda target: True, lambda target: not is_refusal(target), lambda target: practice_answer.reason(target) is None):
            targets = [target for prompt, target in self.pairs if keep(target)]
            follows = fit(targets)
            rng = random.Random(8902)
            replies = [sample(follows, rng) for _ in range(RUN["replies"])]
            results.append([len(targets), sum(1 for reply in replies if is_refusal(reply)), sum(1 for reply in replies if practice_answer.reason(reply) is not None)])
        self.assertEqual(results, [[5000, 109, 141], [4618, 18, 45], [4456, 4, 4]], "of 2,000 replies, 141 hold a refusal phrase at the start of a sentence as shipped, 45 after the rule, and 4 after the practice variation")

    def test_the_ten_pairs_of_the_lesson_in_numbers(self):
        kept, dropped = split(PAIRS)
        again, gone = practice_answer.split(practice_answer.PAIRS)
        self.assertEqual([len(PAIRS), len(kept), len(dropped), len(practice_answer.PAIRS), len(again), len(gone)], [10, 7, 3, 12, 8, 4])


if __name__ == "__main__":
    unittest.main()
