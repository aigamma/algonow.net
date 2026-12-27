"""The measurement of what shipped, on seeded examples.

A seeded world (lesson_support.py): 5,000 examples with the lengths of support
conversations, a prompt of a few hundred tokens and sometimes of thousands,
and an answer of mostly under a hundred. The model takes 512 tokens. The
lengths are made up, so the numbers show how many answers a cut from the
right loses in this world; a real set has to be counted. What a model learns
from a cut answer is not measured here: no model is trained. Every number
below was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, examples, fit_another_way
from cut_prompt import practice_answer, starter
from cut_prompt.solution import cut_right, fit

EXAMPLES = examples()
LIMIT = RUN["limit"]


def shipped_counts(limit):
    """[answers kept whole, answers cut in the middle, answers gone, answer tokens kept] as shipped."""
    whole = cut = gone = tokens = 0
    for prompt, answer in EXAMPLES:
        kept = sum(1 for side, place in cut_right(prompt, answer, limit) if side == "a")
        tokens += kept
        whole += kept == len(answer)
        gone += kept == 0
        cut += 0 < kept < len(answer)
    return [whole, cut, gone, tokens]


class Measurements(unittest.TestCase):
    def test_the_world_is_5000_seeded_examples_of_which_1366_are_too_long(self):
        prompts = sorted(len(prompt) for prompt, answer in EXAMPLES)
        answers = sorted(len(answer) for prompt, answer in EXAMPLES)
        self.assertEqual([RUN, len(EXAMPLES), prompts[2500], prompts[-1], answers[2500], answers[-1], sum(answers), sum(1 for prompt, answer in EXAMPLES if len(prompt) + len(answer) > LIMIT)],
                         [{"seed": 10501, "examples": 5000, "limit": 512}, 5000, 241, 4399, 74, 663, 443847, 1366], "half of the prompts have 241 tokens or fewer and the longest has 4,399; 1,366 of 5,000 examples are longer than 512 tokens")
        self.assertTrue(examples() == EXAMPLES and examples(seed=10502) != EXAMPLES, "the same seed gives the same examples")

    def test_on_the_seeded_examples_every_fitted_example_is_the_one_built_another_way(self):
        for limit in (256, 512):
            for prompt, answer in EXAMPLES:
                self.assertEqual(fit(prompt, answer, limit), fit_another_way(prompt, answer, limit))
        for prompt, answer in EXAMPLES:
            self.assertEqual(practice_answer.fit(prompt, answer, LIMIT, 64), fit_another_way(prompt, answer, LIMIT, 64))

    def test_as_shipped_a_fifth_of_the_examples_have_no_token_of_their_answer(self):
        self.assertEqual(shipped_counts(LIMIT), [3634, 336, 1030, 330946], "3,634 answers are whole, 336 stop in the middle, and 1,030 are gone; 330,946 of 443,847 answer tokens are left to learn from")

    def test_by_the_rule_every_example_that_is_kept_has_its_whole_answer(self):
        fitted = [fit(prompt, answer, LIMIT) for prompt, answer in EXAMPLES]
        kept = [(prompt, answer, tokens) for (prompt, answer), tokens in zip(EXAMPLES, fitted) if tokens is not None]
        self.assertEqual([len(kept), len(EXAMPLES) - len(kept), sum(1 for prompt, answer, tokens in kept if len(tokens) - len(answer) < len(prompt)), sum(len(answer) for prompt, answer, tokens in kept)], [4995, 5, 1361, 440956],
                         "4,995 examples are kept, all with their whole answer; 5 are dropped; 1,361 prompts are cut")
        for prompt, answer, tokens in kept:
            self.assertTrue(len(tokens) <= LIMIT and tokens[-len(answer):] == answer and tokens[:-len(answer)] == prompt[len(prompt) - (len(tokens) - len(answer)):])

    def test_a_longer_limit_makes_the_loss_smaller_and_does_not_end_it(self):
        table = [shipped_counts(limit)[:3] + [sum(1 for prompt, answer in EXAMPLES if fit(prompt, answer, limit) is None)] for limit in (256, 512, 1024, 2048)]
        self.assertEqual(table, [[1687, 951, 2362, 96], [3634, 336, 1030, 5], [4646, 74, 280, 0], [4942, 10, 48, 0]],
                         "answers whole, cut, and gone as shipped, and examples dropped by the rule, for limits of 256, 512, 1,024, and 2,048 tokens: with four times the room, 58 answers are still cut or gone")

    def test_the_rule_pays_for_the_answers_with_tokens_of_the_prompts(self):
        shipped_prompt = sum(max(0, len(prompt) - LIMIT) for prompt, answer in EXAMPLES)
        ruled_prompt = sum(len(prompt) - (len(tokens) - len(answer)) for prompt, answer in EXAMPLES for tokens in [fit(prompt, answer, LIMIT)] if tokens is not None)
        shares = [(len(tokens) - len(answer)) / len(prompt) for prompt, answer in EXAMPLES for tokens in [fit(prompt, answer, LIMIT)] if tokens is not None and len(tokens) - len(answer) < len(prompt)]
        self.assertEqual([shipped_prompt, 443847 - shipped_counts(LIMIT)[3], ruled_prompt, round(sum(shares) / len(shares), 3)], [443013, 112901, 553104, 0.616],
                         "what shipped cut 443,013 tokens of prompts and 112,901 of answers; the rule cuts 553,104 tokens of prompts and none of an answer that it keeps; a prompt that is cut keeps 62 in 100 of its tokens on average")

    def test_dropping_every_example_that_is_too_long_leaves_the_short_conversations(self):
        short = [(prompt, answer) for prompt, answer in EXAMPLES if len(prompt) + len(answer) <= LIMIT]
        self.assertEqual([len(short), round(sum(len(prompt) for prompt, answer in short) / len(short)), round(sum(len(prompt) for prompt, answer in EXAMPLES) / len(EXAMPLES)), max(len(prompt) for prompt, answer in short)], [3634, 195, 365, 492],
                         "3,634 examples are left, with prompts of 195 tokens on average where the whole set has 365: the model never sees a long conversation")

    def test_a_least_number_of_prompt_tokens_drops_a_few_examples_more(self):
        self.assertEqual([[sum(1 for prompt, answer in EXAMPLES if practice_answer.fit(prompt, answer, LIMIT, least) is None) for least in (32, 64, 128)], sum(1 for prompt, answer in EXAMPLES if starter.fit(prompt, answer, LIMIT, 64) is None)], [[6, 7, 17], 5],
                         "with at least 32, 64, and 128 tokens of a prompt that is cut, 6, 7, and 17 examples are dropped, where the practice file as shipped drops 5")


if __name__ == "__main__":
    unittest.main()
