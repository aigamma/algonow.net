"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every mean is compared with
one found another way, from the examples themselves, token by token
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, mean_of_examples, run_alone, run_source_alone, token_by_token
from token_mean_loss import practice_answer
from token_mean_loss.solution import EXAMPLES, SIZES, batched, loss_by_tokens, loss_shipped

TRUE = 1321.7 / 650


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_examples_shortest_first(self):
        tokens = [count for count, loss in EXAMPLES]
        losses = [loss for count, loss in EXAMPLES]
        self.assertEqual(tokens, [8, 10, 12, 16, 24, 40, 64, 96, 160, 220])
        self.assertEqual(losses, [3.10, 2.95, 2.90, 2.70, 2.50, 2.30, 2.10, 2.00, 1.90, 1.85])
        self.assertEqual(sum(tokens), 650)
        self.assertEqual(losses, sorted(losses, reverse=True), "the shorter the example, the higher its loss")
        self.assertEqual(SIZES, [1, 4, 10])
        self.assertTrue(all(isinstance(example, tuple) and isinstance(example[0], int) for example in EXAMPLES))

    def test_range_steps_by_the_size_and_a_slice_past_the_end_is_just_shorter(self):
        self.assertEqual(list(range(0, 10, 4)), [0, 4, 8])
        self.assertEqual(list(range(0, 10, 10)), [0])
        self.assertEqual(EXAMPLES[8:12], [(160, 1.90), (220, 1.85)], "a slice that reaches past the end stops at the end")
        count, loss = EXAMPLES[0]
        self.assertEqual([count, loss], [8, 3.10], "a pair is taken apart into two names")
        total = 0.0
        total += 8 * 3.10
        self.assertAlmostEqual(total, 24.8)
        self.assertEqual([2.43, 2.29, 2.03][-1], 2.03, "minus one is the last place of a list")
        self.assertEqual(f"{4:>10}|{2.29428:>13.4f}|", "         4|       2.2943|")

    def test_batched_reports_the_tokens_and_the_mean_loss_of_every_batch(self):
        four = batched(EXAMPLES, 4)
        self.assertEqual([tokens for tokens, loss in four], [46, 224, 380])
        self.assertEqual([round(loss, 4) for tokens, loss in four], [2.8761, 2.1357, 1.8711])
        self.assertAlmostEqual(four[0][1], (8 * 3.10 + 10 * 2.95 + 12 * 2.90 + 16 * 2.70) / 46)
        self.assertEqual([tokens for tokens, loss in batched(EXAMPLES, 3)], [30, 80, 320, 220], "the last batch holds what is left")
        self.assertEqual(len(batched(EXAMPLES, 1)), 10)
        for (tokens, loss), example in zip(batched(EXAMPLES, 1), EXAMPLES):
            self.assertEqual(tokens, example[0])
            self.assertAlmostEqual(loss, example[1])
        for size in (10, 11, 500):
            self.assertEqual(len(batched(EXAMPLES, size)), 1)
            self.assertEqual(batched(EXAMPLES, size)[0][0], 650)
            self.assertAlmostEqual(batched(EXAMPLES, size)[0][1], TRUE)
        self.assertEqual(batched([], 4), [])
        self.assertEqual(batched([(5, 2.0), (15, 4.0)], 2), [(20, 3.5)], "15 tokens at 4.0 and 5 at 2.0: 70 over 20")

    def test_what_shipped_counts_every_batch_once(self):
        self.assertEqual([round(loss_shipped(batched(EXAMPLES, size)), 4) for size in SIZES], [2.43, 2.2943, 2.0334])
        self.assertEqual(loss_shipped([(1, 4.0), (999, 1.0)]), 2.5, "one token weighs as much as 999")
        self.assertEqual(loss_shipped([(10, 1.0), (10, 3.0)]), 2.0)
        self.assertEqual(loss_shipped([(7, 1.25)]), 1.25)
        self.assertAlmostEqual(loss_shipped(batched(EXAMPLES, 1)), mean_of_examples(EXAMPLES), msg="with batches of one it is the mean of the examples")

    def test_the_rule_counts_every_batch_by_its_tokens(self):
        self.assertAlmostEqual(loss_by_tokens(EXAMPLES), TRUE)
        self.assertAlmostEqual(loss_by_tokens(EXAMPLES), token_by_token(EXAMPLES))
        self.assertEqual(round(loss_by_tokens(EXAMPLES), 4), 2.0334)
        self.assertAlmostEqual(loss_by_tokens([(1, 4.0), (999, 1.0)]), 1.003)
        self.assertEqual(loss_by_tokens([(10, 1.0), (10, 3.0)]), 2.0, "equal batches: the same as what shipped")
        self.assertEqual(loss_by_tokens([(30, 1.0), (10, 3.0)]), 1.5)
        self.assertEqual(loss_by_tokens([(7, 1.25)]), 1.25)

    def test_the_rule_does_not_depend_on_the_batch_size_or_the_order(self):
        for size in range(1, 13):
            self.assertAlmostEqual(loss_by_tokens(batched(EXAMPLES, size)), TRUE, places=12, msg=size)
        mixed = list(EXAMPLES)
        random.Random(57).shuffle(mixed)
        for order in (mixed, list(reversed(EXAMPLES))):
            for size in (1, 3, 4, 10):
                self.assertAlmostEqual(loss_by_tokens(batched(order, size)), TRUE, places=12)
        self.assertNotAlmostEqual(loss_shipped(batched(mixed, 4)), loss_shipped(batched(EXAMPLES, 4)), places=2, msg="what shipped moves with the order as well")

    def test_no_tokens_at_all_is_an_error_and_an_empty_batch_adds_nothing(self):
        with self.assertRaisesRegex(ValueError, "no tokens to average over"):
            loss_by_tokens([])
        with self.assertRaisesRegex(ValueError, "no tokens to average over"):
            loss_by_tokens([(0, 1.0), (0, 2.0)])
        self.assertEqual(loss_by_tokens([(0, 9.9), (10, 2.0)]), 2.0, "a batch without tokens does not move the mean")
        self.assertEqual(loss_by_tokens([(10, 0.0), (30, 0.0)]), 0.0, "a loss of zero is a loss, and not the lack of tokens")
        self.assertEqual(loss_shipped([(0, 9.9), (10, 2.0)]), 5.95, "as shipped it counts as much as any other")

    def test_the_two_ways_on_the_ten_examples(self):
        old = [loss_shipped(batched(EXAMPLES, size)) for size in SIZES]
        new = [loss_by_tokens(batched(EXAMPLES, size)) for size in SIZES]
        self.assertEqual([round(loss, 4) for loss in old], [2.43, 2.2943, 2.0334])
        self.assertEqual([round(loss, 4) for loss in new], [2.0334, 2.0334, 2.0334])
        self.assertEqual(round(max(old) - min(old), 4), 0.3966)
        self.assertLess(max(new) - min(new), 1e-12)
        self.assertAlmostEqual(old[-1], new[-1], places=12, msg="one batch that holds everything: both ways agree")
        self.assertEqual(round(100 * (old[1] - new[1]) / new[1], 1), 12.8, "with batches of four the loss is reported 12.8 percent too high")

    def test_what_shipped_is_too_high_for_most_batch_sizes_and_too_low_for_one(self):
        for size in range(1, 9):
            self.assertGreater(loss_shipped(batched(EXAMPLES, size)), TRUE, size)
        nine = batched(EXAMPLES, 9)
        self.assertEqual([tokens for tokens, loss in nine], [430, 220], "with batches of nine, the last batch is the one longest example")
        self.assertEqual(round(loss_shipped(nine), 4), 1.9886, "and it counts for half: now the loss is reported too low")
        self.assertLess(loss_shipped(nine), TRUE)
        rising = [(count, 5.0 - loss) for count, loss in EXAMPLES]
        for size in range(1, 9):
            self.assertLess(loss_shipped(batched(rising, size)), loss_by_tokens(rising), "the other way round when the long examples have the higher loss")
        flat = [(count, 2.0) for count, loss in EXAMPLES]
        self.assertAlmostEqual(loss_shipped(batched(flat, 4)), 2.0, msg="when every example has the same loss, both ways agree")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        before = copy.deepcopy(EXAMPLES)
        one, two = batched(EXAMPLES, 4), batched(EXAMPLES, 4)
        loss_shipped(one)
        loss_by_tokens(one)
        self.assertEqual(EXAMPLES, before)
        self.assertEqual(one, two)
        self.assertIsNot(one, two)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its perplexity replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def perplexity(batches):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, in_loop, last_line):
        return f"def perplexity(batches):\n    total = 0.0\n    tokens = 0\n    for count, loss in batches:\n        total += {in_loop}\n        tokens += count\n    return {last_line}"

    FIRST = "NOT OK: one batch of 2 tokens with a mean loss of 1.0 has a perplexity of e, 2.72: divide the summed loss by the tokens before the exponential; got "
    SECOND = "NOT OK: two batches of 10 tokens with mean losses of 1.0 and 3.0 have a mean loss of 2.0, and a perplexity of 7.39; the mean of their two perplexities is 11.40; got "
    THIRD = "NOT OK: 30 tokens at 1.0 and 10 tokens at 3.0 have a mean loss of 1.5, and a perplexity of 4.48: every batch counts by its tokens; got "

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.SECOND + "11.40\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_the_exponential_of_the_summed_loss(self):
        self.assertEqual(self.first_line_of(self.version("count * loss", "math.exp(total)")), self.FIRST + "7.39")

    def test_starter_check_catches_a_version_that_does_not_weight_the_losses(self):
        self.assertEqual(self.first_line_of(self.version("loss", "math.exp(total / tokens)")), self.FIRST + "1.65")

    def test_starter_check_catches_a_version_that_weights_the_perplexities_of_the_batches(self):
        self.assertEqual(self.first_line_of(self.version("count * math.exp(loss)", "total / tokens")), self.SECOND + "11.40", "by tokens, and still a mean of exponentials")

    def test_starter_check_catches_a_version_that_takes_the_exponential_of_the_mean_of_the_batch_means(self):
        self.assertEqual(self.first_line_of(self.version("loss", "math.exp(total / len(batches))")), self.THIRD + "7.39", "the two batches of equal size came out right")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def perplexity(batches):
    tokens = sum(count for count, loss in batches)
    product = 1.0
    for count, loss in batches:
        product *= math.exp(loss * count / tokens)
    return product'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_is_the_exponential_of_the_mean_loss_over_tokens(self):
        perplexity, shipped = practice_answer.perplexity, practice_answer.perplexity_shipped
        self.assertEqual([practice_answer.EXAMPLES, practice_answer.SIZES], [EXAMPLES, SIZES], "the practice has the ten examples of the worked example, and its batch sizes")
        self.assertAlmostEqual(perplexity(EXAMPLES), math.exp(TRUE))
        self.assertEqual(round(perplexity(EXAMPLES), 2), 7.64)
        for size in range(1, 13):
            self.assertAlmostEqual(perplexity(practice_answer.batched(EXAMPLES, size)), math.exp(TRUE), places=10, msg=size)
        self.assertEqual([round(shipped(practice_answer.batched(EXAMPLES, size)), 2) for size in SIZES], [12.51, 10.90, 7.64])
        self.assertAlmostEqual(perplexity([(2, 1.0)]), math.e)
        self.assertAlmostEqual(perplexity([(10, 1.0), (10, 3.0)]), math.e ** 2)
        self.assertAlmostEqual(perplexity([(30, 1.0), (10, 3.0)]), math.e ** 1.5)
        self.assertAlmostEqual(shipped([(10, 1.0), (10, 3.0)]), (math.e + math.e ** 3) / 2)
        self.assertEqual(practice_answer.batched(EXAMPLES, 4), batched(EXAMPLES, 4))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def perplexity(batches):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "EXAMPLES = [", "def perplexity_shipped("), segment(text, "EXAMPLES = [", "def loss_shipped("), "the practice has the examples, the sizes, and batched of the worked example")
        shipped_body = segment(starter, "    total = 0.0\n    for tokens, loss in batches:\n        total += math.exp(loss)", "def perplexity(batches):").rstrip("\n")
        self.assertTrue(segment(starter, "def perplexity(batches):", 'if __name__ == "__main__":').rstrip("\n").endswith(shipped_body), "as shipped, perplexity is perplexity_shipped")


def derive_trace():
    """Everything the animation shows, from the real functions: the ten
    examples, and for every batch size the batches with their tokens and
    their mean loss, the loss both ways, and the perplexity both ways."""
    rows = []
    old = []
    new = []
    for size in SIZES:
        batches = batched(EXAMPLES, size)
        old.append(loss_shipped(batches))
        new.append(loss_by_tokens(batches))
        rows.append({"size": size, "batches": [{"tokens": tokens, "loss": round(loss, 4)} for tokens, loss in batches],
                     "shipped": round(old[-1], 4), "byTokens": round(new[-1], 4),
                     "perplexityShipped": round(practice_answer.perplexity_shipped(batches), 2), "perplexity": round(practice_answer.perplexity(batches), 2)})
    return {
        "examples": [{"tokens": tokens, "loss": loss} for tokens, loss in EXAMPLES],
        "tokens": sum(tokens for tokens, loss in EXAMPLES),
        "byTokens": round(loss_by_tokens(EXAMPLES), 4),
        "sizes": rows,
        "spread": {"shipped": round(max(old) - min(old), 4), "byTokens": round(max(new) - min(new), 4)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_examples_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"sizes": SIZES, "examples": [list(example) for example in EXAMPLES]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
