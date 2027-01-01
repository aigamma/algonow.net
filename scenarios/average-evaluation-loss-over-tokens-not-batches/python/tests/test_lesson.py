"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every mean is compared with
one found another way, from the examples themselves, token by token
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import decimal
import fractions
import json
import math
import random
import re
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


def rounded(value, places):
    """A value rounded as the figure rounds it, Math.round(value * 10 ** places) / 10 ** places: the double the
    multiplication gives, to its nearest whole number, a half upward, and back."""
    scaled = value * 10 ** places
    whole = math.floor(scaled)
    return (whole + 1 if scaled - whole >= 0.5 else whole) / 10 ** places


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the ten
    examples, and for every batch size the batches with their tokens and
    their mean loss, the loss both ways, and the perplexity both ways. Of
    the lesson's own examples, or of any input of the same fields, whose
    batch sizes and examples the real functions are given in place of the
    lesson's. Every value is rounded as the figure rounds it."""
    if data is None:
        sizes, examples = SIZES, EXAMPLES
    else:
        # A batch size written with a decimal, as JSON may write 4.0, is the whole number JavaScript reads.
        sizes = [int(size) if isinstance(size, float) and size.is_integer() else size for size in data["sizes"]]
        examples = [tuple(example) for example in data["examples"]]
    rows = []
    old = []
    new = []
    for size in sizes:
        batches = batched(examples, size)
        old.append(loss_shipped(batches))
        new.append(loss_by_tokens(batches))
        rows.append({"size": size, "batches": [{"tokens": tokens, "loss": rounded(loss, 4)} for tokens, loss in batches],
                     "shipped": rounded(old[-1], 4), "byTokens": rounded(new[-1], 4),
                     "perplexityShipped": rounded(practice_answer.perplexity_shipped(batches), 2), "perplexity": rounded(practice_answer.perplexity(batches), 2)})
    return {
        "examples": [{"tokens": tokens, "loss": loss} for tokens, loss in examples],
        "tokens": sum(tokens for tokens, loss in examples),
        "byTokens": rounded(loss_by_tokens(examples), 4),
        "sizes": rows,
        "spread": {"shipped": rounded(max(old) - min(old), 4), "byTokens": rounded(max(new) - min(new), 4)},
    }


# The limits of the figure (tokenMeanLossModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any examples whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these examples cannot be drawn truthfully: "
FIELDS = ["sizes", "examples"]
BATCH_SIZES = [1, 4, 10]  # the steps show batches of 4, of 1 and one batch of 10, and the table a row for each
COUNT = 10                # the title counts ten examples
HIGHEST = 3.3             # the edges between batches are drawn from 3.30 down to the axis
CHAR, ASCENT, DESCENT = 6.3, 8.19, 2.31       # a character of the 10.5 px text, and how far it reaches above and below its baseline
GAP, RIGHT = 1, 872
PLOT_X, PER_TOKEN, PLOT_BOTTOM, PER_LOSS, LEFT = 76, 1, 296, 70, 28
DURATION = {"intro": 4.4, "batches": 4.4, "shipped": 4.4, "rule": 4.6, "ones": 4.4, "whole": 4.2, "practice": 4.4}
LIMITS = ["fields", "sizes", "examples", "example", "order", "width", "halfway", "shipped", "written", "inside", "tokens", "lines"]
FURTHER_CAPTIONS = [
    [
        "10 examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
        "In batches of 4 the model reports one mean loss for a batch: 2.71 for 70 tokens, 2.07 for 216 tokens, and 1.65 for 370 tokens.",
        "As shipped, the 3 means are averaged and each counts once: 2.1453. The narrow batch weighs as much as the wide one.",
        "By tokens, each batch counts by its width: the summed loss over the 656 tokens is 1.9034, the mean loss of a token.",
        "With batches of 1, what shipped is the mean of the examples: 2.2900. By tokens it is still 1.9034.",
        "With one batch of 10 the two agree: 1.9034. As shipped, the loss moved by 0.3866 with the batch size.",
        "Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is 9.41; from the mean loss of a token it is 6.71, for every batch size.",
    ],
    [
        "10 examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
        "In batches of 4 the model reports one mean loss for a batch: 2.90 for 119 tokens, 2.27 for 263 tokens, and 1.94 for 260 tokens.",
        "As shipped, the 3 means are averaged and each counts once: 2.3705. The narrow batch weighs as much as the wide one.",
        "By tokens, each batch counts by its width: the summed loss over the 642 tokens is 2.2533, the mean loss of a token.",
        "With batches of 1, what shipped is the mean of the examples: 2.4900. By tokens it is still 2.2533.",
        "With one batch of 10 the two agree: 2.2533. As shipped, the loss moved by 0.2367 with the batch size.",
        "Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is 11.61; from the mean loss of a token it is 9.52, for every batch size.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A finite number, as JavaScript reads it from JSON: a bool is no number, and a whole number too large for a double
    is Infinity, which is not finite."""
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        return math.isfinite(float(value))
    except OverflowError:
        return False


def js_string(value):
    """A number as JavaScript's String writes the numbers the figure writes: a whole number with no decimal point."""
    return str(int(value)) if float(value).is_integer() and abs(value) < 1e21 else repr(float(value))


def js_fixed(value, digits):
    """A number as JavaScript's toFixed writes it: from 1e21 up as String writes it, and below that rounded half away
    from zero on its exact value, with minus zero written with no sign."""
    if abs(value) >= 1e21:
        return repr(float(value))
    with decimal.localcontext() as context:
        context.prec = 60
        text = f"{decimal.Decimal(value).quantize(decimal.Decimal(1).scaleb(-digits), rounding=decimal.ROUND_HALF_UP):f}"
    return text[1:] if text.startswith("-") and decimal.Decimal(text) == 0 else text


def writes(value, places):
    """The number is exactly what its text with so many decimals says, as Number(value.toFixed(places)) === value: from
    1e21 up that text is the number's own."""
    return abs(value) >= 1e21 or float(js_fixed(value, places)) == value


def two(value):
    """A loss or a perplexity as the figure writes it, with two decimals."""
    return js_fixed(value, 2)


def four(value):
    """A loss as the figure writes it, with four decimals."""
    return js_fixed(value, 4)


def is_example(example):
    """Its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two
    decimals."""
    return (isinstance(example, list) and len(example) == 2 and is_number(example[0]) and float(example[0]).is_integer() and example[0] >= 1
            and is_number(example[1]) and writes(example[1], 2) and example[1] > 0 and example[1] <= HIGHEST)


def x_of(tokens):
    return PLOT_X + tokens * PER_TOKEN


def y_of(loss):
    return PLOT_BOTTOM - loss * PER_LOSS


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    row = {each["size"]: each for each in trace["sizes"]}
    main, ones, whole = row[4], row[1], row[10]
    listed = [f"{two(batch['loss'])} for {js_string(batch['tokens'])} tokens" for batch in main["batches"]]
    texts = [
        ("intro", f"{len(trace['examples'])} examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones."),
        ("batches", f"In batches of {js_string(main['size'])} the model reports one mean loss for a batch: {', '.join(listed[:-1])}, and {listed[-1]}."),
        ("shipped", f"As shipped, the {len(main['batches'])} means are averaged and each counts once: {four(main['shipped'])}. The narrow batch weighs as much as the wide one."),
        ("rule", f"By tokens, each batch counts by its width: the summed loss over the {js_string(trace['tokens'])} tokens is {four(main['byTokens'])}, the mean loss of a token."),
        ("ones", f"With batches of {js_string(ones['size'])}, what shipped is the mean of the examples: {four(ones['shipped'])}. By tokens it is still {four(ones['byTokens'])}."),
        ("whole", f"With one batch of {js_string(whole['size'])} the two agree: {four(whole['shipped'])}. As shipped, the loss moved by {four(trace['spread']['shipped'])} with the batch size."),
        ("practice", f"Practice variation: perplexity. As a mean of the perplexities of the batches of {js_string(main['size'])} it is {two(main['perplexityShipped'])}; "
                     f"from the mean loss of a token it is {two(main['perplexity'])}, for every batch size."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def table_of(trace):
    """The table and the two lines under it in the finished picture, as drawScene writes them: each row's batch size,
    what shipped and the loss by tokens, then the line of the spread and the practice line."""
    main = next(each for each in trace["sizes"] if each["size"] == 4)
    rows = [[js_string(each["size"]), four(each["shipped"]), four(each["byTokens"])] for each in trace["sizes"]]
    return rows, [f"as shipped the loss moves by {four(trace['spread']['shipped'])} with the batch size; by tokens it moves by {four(trace['spread']['byTokens'])}",
                  f"practice: perplexity {two(main['perplexityShipped'])} as a mean over the batches of {js_string(main['size'])}, {two(main['perplexity'])} from the mean loss of a token"]


def text_box(text, x, y, align="left"):
    """The box of a text of 10.5 px, measured as the audits measure text."""
    width = len(text) * CHAR
    left = x - width / 2 if align == "center" else (x - width if align == "right" else x)
    return {"left": left, "right": left + width, "top": y - ASCENT, "bottom": y + DESCENT}


def apart(one, other):
    """How far apart two boxes stand: less than 0 when they overlap."""
    return max(other["left"] - one["right"], one["left"] - other["right"], other["top"] - one["bottom"], one["top"] - other["bottom"])


def picture_of(trace):
    """The columns of the batches of 4 and of the one batch of 10, where the drawing puts them, each with the room inside
    it, its loss written 30 px below its top and its tokens under the axis; and the lines of what shipped and of the rule
    across the batches of 4."""
    row = {each["size"]: each for each in trace["sizes"]}
    columns = []
    for size in (4, 10):
        batches = row[size]["batches"]
        start = 0
        for place, batch in enumerate(batches):
            left, right, middle = x_of(start), x_of(start + batch["tokens"]), x_of(start + batch["tokens"] / 2)
            start += batch["tokens"]
            columns.append({"size": size,
                            "inside": {"left": left if place == 0 else left + 1, "right": right if place == len(batches) - 1 else right - 1,
                                       "top": y_of(batch["loss"]) + 2, "bottom": PLOT_BOTTOM},
                            "loss": text_box(two(batch["loss"]), middle, y_of(batch["loss"]) + 30, "center"),
                            "tokens": text_box(f"{js_string(batch['tokens'])} tokens", middle, PLOT_BOTTOM + 16, "center")})
    shipped = row[4]["shipped"]
    lines = [{"left": PLOT_X, "right": x_of(trace["tokens"]), "top": y_of(shipped) - 1, "bottom": y_of(shipped) + 1},
             {"left": PLOT_X, "right": x_of(trace["tokens"]), "top": y_of(trace["byTokens"]), "bottom": y_of(trace["byTokens"]) + 2}]
    return columns, lines


def clash_of(trace):
    """The key of the first clash of the picture, in the model's order, or None."""
    columns, lines = picture_of(trace)
    for column in columns:
        loss, inside = column["loss"], column["inside"]
        if min(loss["left"] - inside["left"], inside["right"] - loss["right"], inside["bottom"] - loss["bottom"]) < GAP:
            return "inside"
    fours = [column for column in columns if column["size"] == 4]
    if any(apart(one["tokens"], other["tokens"]) < GAP for place, one in enumerate(fours) for other in fours[place + 1:]):
        return "tokens"
    if any(apart(line, column["loss"]) < GAP for line in lines for column in fours):
        return "lines"
    return None


def halfway_of(examples):
    """Whether a mean the figure writes falls exactly halfway between the two numbers it could be written as: the loss of
    a batch of 4 or of the one batch of 10 at two decimals or at four, or what shipped in batches of 4 at four. Worked
    out in whole numbers, as the model works it out: a mean of over / under hundredths is halfway at p decimals when
    2 x 10^(p - 2) x over / under is an odd whole number."""
    def exact(size):
        batches = []
        for start in range(0, len(examples), size):
            part = examples[start:start + size]
            batches.append((sum(int(tokens) * js_round(loss * 100) for tokens, loss in part), sum(int(tokens) for tokens, loss in part)))
        return batches

    def halfway(over, under, places):
        twice = 2 * over * 10 ** (places - 2)
        return twice % under == 0 and (twice // under) % 2 == 1

    for size in (4, 10):
        for summed, tokens in exact(size):
            if halfway(summed, tokens, 2) or halfway(summed, tokens, 4):
                return True
    (s1, t1), (s2, t2), (s3, t3) = exact(4)
    return halfway(s1 * t2 * t3 + s2 * t1 * t3 + s3 * t1 * t2, 3 * t1 * t2 * t3, 4)


def js_round(value):
    """A number to its nearest whole number, a half upward, as JavaScript's Math.round."""
    whole = math.floor(value)
    return whole + 1 if value - whole >= 0.5 else whole


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    sizes, examples = data["sizes"], data["examples"]
    if not (isinstance(sizes, list) and len(sizes) == len(BATCH_SIZES) and all(is_number(size) and size == want for size, want in zip(sizes, BATCH_SIZES))):
        return "sizes"
    if not (isinstance(examples, list) and len(examples) == COUNT):
        return "examples"
    if not all(is_example(example) for example in examples):
        return "example"
    examples = [[float(tokens), float(loss)] for tokens, loss in examples]   # as JavaScript reads them, every number a double
    if not all(examples[place][0] > examples[place - 1][0] and examples[place][1] < examples[place - 1][1] for place in range(1, COUNT)):
        return "order"
    trace = derive_trace({"sizes": list(BATCH_SIZES), "examples": examples})
    row = {each["size"]: each for each in trace["sizes"]}
    if not text_box(f"as shipped {four(row[1]['shipped'])}", x_of(trace["tokens"]) + 8, 0)["right"] <= RIGHT:
        return "width"
    if halfway_of(examples):
        return "halfway"
    if not row[4]["shipped"] > trace["byTokens"]:
        return "shipped"
    for size in (4, 10):
        for place, (tokens, loss) in enumerate(batched(examples, size)):
            if two(row[size]["batches"][place]["loss"]) != two(loss):
                return "written"
    return clash_of(trace)


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# examples, the code assistant's functions or the support assistant's tickets with changes, a path and a value each
# (GONE takes the name away), or a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its sizes", "base": "lesson", "changes": [[["sizes"], "@gone@"]], "key": "fields"},
  {"name": "an input without its examples", "base": "lesson", "changes": [[["examples"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input with batches in place of its sizes", "base": "lesson", "changes": [[["sizes"], "@gone@"], [["batches"], [1, 4, 10]]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3.0, "key": "fields"},
  {"name": "an input that is text", "base": null, "input": "examples", "key": "fields"},
  {"name": "an input without its sizes and with examples of text, refused at the fields first", "base": "lesson", "changes": [[["sizes"], "@gone@"], [["examples"], "8 3.10"]], "key": "fields"},
  {"name": "batch sizes of 1 and 4", "base": "lesson", "changes": [[["sizes"], [1, 4]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4, 10 and 20", "base": "lesson", "changes": [[["sizes"], [1, 4, 10, 20]]], "key": "sizes"},
  {"name": "batch sizes of 4, 1 and 10", "base": "lesson", "changes": [[["sizes"], [4, 1, 10]]], "key": "sizes"},
  {"name": "batch sizes of 1, 2 and 10", "base": "lesson", "changes": [[["sizes"], [1, 2, 10]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4 and the text 10", "base": "lesson", "changes": [[["sizes"], [1, 4, "10"]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4 and 10.5", "base": "lesson", "changes": [[["sizes"], [1, 4, 10.5]]], "key": "sizes"},
  {"name": "batch sizes of true, 4 and 10", "base": "lesson", "changes": [[["sizes"], [true, 4, 10]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4 and a number too large for a double", "base": "lesson", "changes": [[["sizes"], [1, 4, 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]]], "key": "sizes"},
  {"name": "batch sizes that are null", "base": "lesson", "changes": [[["sizes"], null]], "key": "sizes"},
  {"name": "batch sizes that are text", "base": "lesson", "changes": [[["sizes"], "1 4 10"]], "key": "sizes"},
  {"name": "batch sizes that are a record", "base": "lesson", "changes": [[["sizes"], {"1": 1, "4": 4, "10": 10}]], "key": "sizes"},
  {"name": "no batch sizes", "base": "lesson", "changes": [[["sizes"], []]], "key": "sizes"},
  {"name": "batch sizes of 1.0, 4.0 and 10.0, written with decimals", "base": "lesson", "changes": [[["sizes"], [1.0, 4.0, 10.0]]], "key": null},
  {"name": "batch sizes of 1 and 4 and nine examples, refused at the sizes first", "base": "lesson", "changes": [[["sizes"], [1, 4]], [["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9]]]], "key": "sizes"},
  {"name": "examples that are null", "base": "lesson", "changes": [[["examples"], null]], "key": "examples"},
  {"name": "examples that are text", "base": "lesson", "changes": [[["examples"], "8 3.10"]], "key": "examples"},
  {"name": "examples that are a record", "base": "lesson", "changes": [[["examples"], {"1": [8, 3.1]}]], "key": "examples"},
  {"name": "nine examples", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9]]]], "key": "examples"},
  {"name": "eleven examples", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9], [220, 1.85], [300, 1.8]]]], "key": "examples"},
  {"name": "no examples", "base": "lesson", "changes": [[["examples"], []]], "key": "examples"},
  {"name": "one example", "base": "lesson", "changes": [[["examples"], [[8, 3.1]]]], "key": "examples"},
  {"name": "nine examples, one of them null, refused at the count first", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], null]]], "key": "examples"},
  {"name": "an example of one number", "base": "lesson", "changes": [[["examples", 2], [12]]], "key": "example"},
  {"name": "an example of three numbers", "base": "lesson", "changes": [[["examples", 2], [12, 2.9, 1]]], "key": "example"},
  {"name": "an example that is a number", "base": "lesson", "changes": [[["examples", 2], 12]], "key": "example"},
  {"name": "an example that is null", "base": "lesson", "changes": [[["examples", 2], null]], "key": "example"},
  {"name": "an example that is a record", "base": "lesson", "changes": [[["examples", 2], {"tokens": 12, "loss": 2.9}]], "key": "example"},
  {"name": "an example of 0 tokens", "base": "lesson", "changes": [[["examples", 0, 0], 0]], "key": "example"},
  {"name": "an example of -8 tokens", "base": "lesson", "changes": [[["examples", 0, 0], -8]], "key": "example"},
  {"name": "an example of 8.5 tokens", "base": "lesson", "changes": [[["examples", 0, 0], 8.5]], "key": "example"},
  {"name": "an example of text for its tokens", "base": "lesson", "changes": [[["examples", 0, 0], "8"]], "key": "example"},
  {"name": "an example of true for its tokens", "base": "lesson", "changes": [[["examples", 0, 0], true]], "key": "example"},
  {"name": "an example of more tokens than a double holds", "base": "lesson", "changes": [[["examples", 9, 0], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "example"},
  {"name": "an example of 8.0 tokens, a whole number written with a decimal", "base": "lesson", "changes": [[["examples", 0, 0], 8.0]], "key": null},
  {"name": "an example of 1 token", "base": "lesson", "changes": [[["examples", 0, 0], 1]], "key": null},
  {"name": "a loss of 0", "base": "lesson", "changes": [[["examples", 9, 1], 0]], "key": "example"},
  {"name": "a loss of minus zero", "base": "lesson", "changes": [[["examples", 9, 1], -0.0]], "key": "example"},
  {"name": "a loss of -1.85", "base": "lesson", "changes": [[["examples", 9, 1], -1.85]], "key": "example"},
  {"name": "a loss of 2.905, with three decimals", "base": "lesson", "changes": [[["examples", 2, 1], 2.905]], "key": "example"},
  {"name": "a loss of the double after 2.9", "base": "lesson", "changes": [[["examples", 2, 1], 2.9000000000000004]], "key": "example"},
  {"name": "a loss of 3.31, above the top of the edges", "base": "lesson", "changes": [[["examples", 0, 1], 3.31]], "key": "example"},
  {"name": "a loss of 3.30, where the edges between batches reach", "base": "lesson", "changes": [[["examples", 0, 1], 3.3]], "key": null},
  {"name": "a loss of text", "base": "lesson", "changes": [[["examples", 2, 1], "2.90"]], "key": "example"},
  {"name": "a loss of true", "base": "lesson", "changes": [[["examples", 2, 1], true]], "key": "example"},
  {"name": "a loss of null", "base": "lesson", "changes": [[["examples", 2, 1], null]], "key": "example"},
  {"name": "a loss too large for a double", "base": "lesson", "changes": [[["examples", 2, 1], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "example"},
  {"name": "an example of one number and another of text, refused at the earlier", "base": "lesson", "changes": [[["examples", 2], [12]], [["examples", 6, 1], "2.10"]], "key": "example"},
  {"name": "an example of one number among eleven, refused at the count first", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9], [220, 1.85], [300, 1.8]]]], "key": "examples"},
  {"name": "example 2 of 8 tokens, as many as example 1", "base": "lesson", "changes": [[["examples", 1, 0], 8]], "key": "order"},
  {"name": "example 2 of 7 tokens, fewer than example 1", "base": "lesson", "changes": [[["examples", 1, 0], 7]], "key": "order"},
  {"name": "example 2 at 3.10, as high as example 1", "base": "lesson", "changes": [[["examples", 1, 1], 3.1]], "key": "order"},
  {"name": "example 2 at 3.20, higher than example 1", "base": "lesson", "changes": [[["examples", 1, 1], 3.2]], "key": "order"},
  {"name": "example 10 of 150 tokens, fewer than example 9", "base": "lesson", "changes": [[["examples", 9, 0], 150]], "key": "order"},
  {"name": "examples 5 and 6 swapped", "base": "lesson", "changes": [[["examples", 4], [40, 2.3]], [["examples", 5], [24, 2.5]]], "key": "order"},
  {"name": "the examples in the reverse order, longest first", "base": "lesson", "changes": [[["examples"], [[220, 1.85], [160, 1.9], [96, 2.0], [64, 2.1], [40, 2.3], [24, 2.5], [16, 2.7], [12, 2.9], [10, 2.95], [8, 3.1]]]], "key": "order"},
  {"name": "the short examples at the low losses", "base": "lesson", "changes": [[["examples"], [[8, 1.85], [10, 1.9], [12, 2.0], [16, 2.1], [24, 2.3], [40, 2.5], [64, 2.7], [96, 2.9], [160, 2.95], [220, 3.1]]]], "key": "order"},
  {"name": "example 3 of fewer tokens than example 2 and example 7 of text, refused at the odd example first", "base": "lesson", "changes": [[["examples", 2, 0], 9], [["examples", 6], "64 2.10"]], "key": "example"},
  {"name": "a last example of 250 tokens, 680 in all, the name of what shipped ending at 871.1 px", "base": "lesson", "changes": [[["examples", 9, 0], 250]], "key": null},
  {"name": "a last example of 251 tokens, 681 in all, the name ending at 872.1 px", "base": "lesson", "changes": [[["examples", 9, 0], 251]], "key": "width"},
  {"name": "a last example of 400 tokens", "base": "lesson", "changes": [[["examples", 9, 0], 400]], "key": "width"},
  {"name": "a last example of 700 tokens after nine short ones, refused at the width before what shipped", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[10, 3.0], [11, 2.99], [12, 2.98], [13, 2.97], [14, 2.96], [15, 2.95], [16, 2.94], [17, 2.93], [18, 1.0], [700, 0.99]]}, "key": "width"},
  {"name": "a narrow last batch at a low loss, what shipped 2.3077 under the mean loss of a token, 2.4594", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[10, 3.0], [11, 2.99], [12, 2.98], [13, 2.97], [14, 2.96], [15, 2.95], [16, 2.94], [17, 2.93], [18, 1.0], [19, 0.99]]}, "key": "shipped"},
  {"name": "a last batch of 133 tokens at 2.44 and 2.43, what shipped 2.7881 under the mean loss of a token, 2.7882", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.44], [67, 2.43]]}, "key": "shipped"},
  {"name": "a last batch of 133 tokens at 2.52 and 2.51, what shipped as high as the mean loss of a token, 2.8147", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.52], [67, 2.51]]}, "key": "shipped"},
  {"name": "a last batch of 133 tokens at 2.53 and 2.52, what shipped 2.8181 above the mean loss of a token, 2.8180", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.53], [67, 2.52]]}, "key": null},
  {"name": "the tickets with a last loss of 1.95: the one batch of 10 at 2.26495, kept as 2.2650, which reads 2.27", "base": "tickets", "changes": [[["examples", 9, 1], 1.95]], "key": "written"},
  {"name": "the tickets with a last loss of 1.90, as shipped", "base": "tickets", "changes": [], "key": null},
  {"name": "a last batch of 133 tokens at 2.54 and 2.53, a mean loss of 2.53496, kept as 2.5350", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.54], [67, 2.53]]}, "key": "written"},
  {"name": "a last batch of 133 tokens at 2.56 and 2.55, a mean loss of 2.55496, kept as 2.5550", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.56], [67, 2.55]]}, "key": "written"},
  {"name": "a last batch of 133 tokens at 2.55 and 2.54, a mean loss of 2.545, kept as 2.5450", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.55], [67, 2.54]]}, "key": null},
  {"name": "the functions with a second loss of 2.81, batch 1 of 4 at 2.765 exactly, halfway between two hundredths", "base": "functions", "changes": [[["examples", 1, 1], 2.81]], "key": "halfway"},
  {"name": "a fourth example of 18 tokens, batch 1 of 4 at 2.81125 exactly, halfway between two ten-thousandths", "base": "lesson", "changes": [[["examples", 3, 0], 18]], "key": "halfway"},
  {"name": "a fifth loss of 2.40, batch 2 of 4 halfway between two hundredths", "base": "lesson", "changes": [[["examples", 4, 1], 2.4]], "key": "halfway"},
  {"name": "a fifth loss of 2.68, batch 2 of 4 halfway between two hundredths", "base": "lesson", "changes": [[["examples", 4, 1], 2.68]], "key": "halfway"},
  {"name": "the tickets with a last loss of 1.61, batch 3 of 4 halfway between two hundredths", "base": "tickets", "changes": [[["examples", 9, 1], 1.61]], "key": "halfway"},
  {"name": "a ninth example of 132 tokens, batch 3 of 4 halfway between two ten-thousandths", "base": "lesson", "changes": [[["examples", 8, 0], 132]], "key": "halfway"},
  {"name": "an eighth example of 66 tokens, the one batch of 10 halfway between two hundredths", "base": "lesson", "changes": [[["examples", 7, 0], 66]], "key": "halfway"},
  {"name": "a first loss of 3.23, the one batch of 10 at 2.03498, kept as 2.0350", "base": "lesson", "changes": [[["examples", 0, 1], 3.23]], "key": "written"},
  {"name": "a last example of 210 tokens, the mean loss of a token halfway between two ten-thousandths", "base": "lesson", "changes": [[["examples", 9, 0], 210]], "key": "halfway"},
  {"name": "a last example of 209 tokens", "base": "lesson", "changes": [[["examples", 9, 0], 209]], "key": null},
  {"name": "a last example of 211 tokens", "base": "lesson", "changes": [[["examples", 9, 0], 211]], "key": null},
  {"name": "the tickets with ticket 8 of 86 tokens, the mean loss of a token at 2.25375 exactly", "base": "tickets", "changes": [[["examples", 7, 0], 86]], "key": "halfway"},
  {"name": "the tickets with ticket 6 of 55 tokens and ticket 9 at 1.99, the mean loss of a token at 2.25125 exactly", "base": "tickets", "changes": [[["examples", 5, 0], 55], [["examples", 8, 1], 1.99]], "key": "halfway"},
  {"name": "the functions with function 6 at 2.17 and function 8 at 1.86, the mean loss of a token halfway", "base": "functions", "changes": [[["examples", 5, 1], 2.17], [["examples", 7, 1], 1.86]], "key": "halfway"},
  {"name": "the tickets with ticket 1 of 5 tokens and ticket 7 of 67, what shipped in batches of 4 halfway between two ten-thousandths", "base": "tickets", "changes": [[["examples", 0, 0], 5], [["examples", 6, 0], 67]], "key": "halfway"},
  {"name": "the functions with function 8 at 1.91 and function 10 of 248 tokens, what shipped in batches of 4 halfway, its batches of 70, 216 and 378 tokens", "base": "functions", "changes": [[["examples", 7, 1], 1.91], [["examples", 9, 0], 248]], "key": "halfway"},
  {"name": "a fifth example of 22 tokens at 2.55 and a seventh of 58 tokens at 2.05, batch 2 of 4 halfway between two hundredths, from losses that are no whole hundredths as doubles", "base": "lesson", "changes": [[["examples", 4, 0], 22], [["examples", 4, 1], 2.55], [["examples", 6, 0], 58], [["examples", 6, 1], 2.05]], "key": "halfway"},
  {"name": "examples of 8 to 146 tokens whose mean loss of a token is halfway, which in batches of 4 rounds the other way", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[8, 3.08], [11, 3.02], [16, 2.69], [34, 2.53], [42, 2.51], [72, 2.01], [94, 1.68], [102, 1.11], [107, 0.83], [146, 0.65]]}, "key": "halfway"},
  {"name": "a last example of 210 tokens and a first of 0, refused at the odd example first", "base": "lesson", "changes": [[["examples", 9, 0], 210], [["examples", 0, 0], 0]], "key": "example"},
  {"name": "a narrow last batch at a low loss whose mean is also halfway, refused at the halfway mean before what shipped", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[10, 3.0], [11, 2.99], [12, 2.98], [13, 2.97], [14, 2.96], [15, 2.95], [16, 2.94], [17, 2.93], [19, 1.0], [21, 0.99]]}, "key": "halfway"},
  {"name": "every loss 1.39 lower, the last batch's loss 1.4 px above the axis", "base": "lesson", "changes": [[["examples", 0], [8, 1.71]], [["examples", 1], [10, 1.56]], [["examples", 2], [12, 1.51]], [["examples", 3], [16, 1.31]], [["examples", 4], [24, 1.11]], [["examples", 5], [40, 0.91]], [["examples", 6], [64, 0.71]], [["examples", 7], [96, 0.61]], [["examples", 8], [160, 0.51]], [["examples", 9], [220, 0.46]]], "key": null},
  {"name": "every loss 1.40 lower, the last batch's loss 0.7 px above the axis", "base": "lesson", "changes": [[["examples", 0], [8, 1.7]], [["examples", 1], [10, 1.55]], [["examples", 2], [12, 1.5]], [["examples", 3], [16, 1.3]], [["examples", 4], [24, 1.1]], [["examples", 5], [40, 0.9]], [["examples", 6], [64, 0.7]], [["examples", 7], [96, 0.6]], [["examples", 8], [160, 0.5]], [["examples", 9], [220, 0.45]]], "key": "inside"},
  {"name": "a last loss of 0.01, the lowest two decimals write", "base": "lesson", "changes": [[["examples", 9, 1], 0.01]], "key": null},
  {"name": "a first batch of 29 tokens, its loss 0.9 px from its right side", "base": "lesson", "changes": [[["examples", 0, 0], 5], [["examples", 1, 0], 6], [["examples", 2, 0], 8], [["examples", 3, 0], 10]], "key": "inside"},
  {"name": "a first batch of 30 tokens, its loss 1.4 px from its right side", "base": "lesson", "changes": [[["examples", 0, 0], 5], [["examples", 1, 0], 6], [["examples", 2, 0], 8], [["examples", 3, 0], 11]], "key": null},
  {"name": "a last batch of 29 tokens, its loss 0.9 px from its left side", "base": "lesson", "changes": [[["examples", 0], [6, 3.1]], [["examples", 1], [7, 2.95]], [["examples", 2], [8, 2.9]], [["examples", 3], [9, 2.7]], [["examples", 4], [10, 2.5]], [["examples", 5], [11, 2.3]], [["examples", 6], [12, 2.1]], [["examples", 7], [13, 2.0]], [["examples", 8], [14, 1.9]], [["examples", 9], [15, 1.85]]], "key": "inside"},
  {"name": "a last batch of 30 tokens, standing inside its column, whose first two batches' tokens meet", "base": "lesson", "changes": [[["examples", 0], [6, 3.1]], [["examples", 1], [7, 2.95]], [["examples", 2], [8, 2.9]], [["examples", 3], [9, 2.7]], [["examples", 4], [10, 2.5]], [["examples", 5], [11, 2.3]], [["examples", 6], [12, 2.1]], [["examples", 7], [13, 2.0]], [["examples", 8], [14, 1.9]], [["examples", 9], [16, 1.85]]], "key": "tokens"},
  {"name": "ten examples of 1 to 10 tokens", "base": "lesson", "changes": [[["examples", 0], [1, 3.1]], [["examples", 1], [2, 2.95]], [["examples", 2], [3, 2.9]], [["examples", 3], [4, 2.7]], [["examples", 4], [5, 2.5]], [["examples", 5], [6, 2.3]], [["examples", 6], [7, 2.1]], [["examples", 7], [8, 2.0]], [["examples", 8], [9, 1.9]], [["examples", 9], [10, 1.85]]], "key": "inside"},
  {"name": "batches of 30 and 85 tokens, their tokens written 0.8 px apart", "base": "lesson", "changes": [[["examples", 0, 0], 6], [["examples", 1, 0], 7], [["examples", 2, 0], 8], [["examples", 3, 0], 9], [["examples", 4, 0], 10], [["examples", 5, 0], 11], [["examples", 6, 0], 12], [["examples", 7, 0], 52]], "key": "tokens"},
  {"name": "batches of 30 and 86 tokens, their tokens written 1.3 px apart", "base": "lesson", "changes": [[["examples", 0, 0], 6], [["examples", 1, 0], 7], [["examples", 2, 0], 8], [["examples", 3, 0], 9], [["examples", 4, 0], 10], [["examples", 5, 0], 11], [["examples", 6, 0], 12], [["examples", 7, 0], 53]], "key": null},
  {"name": "batches of 30 and 77 tokens, their tokens written over each other", "base": "lesson", "changes": [[["examples", 0, 0], 6], [["examples", 1, 0], 7], [["examples", 2, 0], 8], [["examples", 3, 0], 9], [["examples", 4, 0], 10], [["examples", 5, 0], 11], [["examples", 6, 0], 12], [["examples", 7, 0], 44]], "key": "tokens"},
  {"name": "batches of 70 and 45 tokens, the second and third, their tokens written 0.8 px apart", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[12, 3.3], [13, 3.25], [14, 3.2], [15, 3.15], [16, 2.05], [17, 2.04], [18, 2.03], [19, 2.02], [20, 2.01], [25, 2.0]]}, "key": "tokens"},
  {"name": "batches of 70 and 46 tokens, the second and third, their tokens written 1.3 px apart", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[12, 3.3], [13, 3.25], [14, 3.2], [15, 3.15], [16, 2.05], [17, 2.04], [18, 2.03], [19, 2.02], [20, 2.01], [26, 2.0]]}, "key": null},
  {"name": "batches of 70 and 45 tokens, the second and third, at the lesson's losses, refused at what shipped first", "base": "lesson", "changes": [[["examples", 0], [12, 3.1]], [["examples", 1], [13, 2.95]], [["examples", 2], [14, 2.9]], [["examples", 3], [15, 2.7]], [["examples", 4], [16, 2.5]], [["examples", 5], [17, 2.3]], [["examples", 6], [18, 2.1]], [["examples", 7], [19, 2.0]], [["examples", 8], [20, 1.9]], [["examples", 9], [25, 1.85]]], "key": "shipped"},
  {"name": "the first four losses at 2.90, 2.80, 2.70 and 2.60, the line of what shipped 0.2 px from a loss", "base": "lesson", "changes": [[["examples", 0, 1], 2.9], [["examples", 1, 1], 2.8], [["examples", 2, 1], 2.7], [["examples", 3, 1], 2.6]], "key": "lines"},
  {"name": "the first four losses at 2.94, 2.83, 2.72 and 2.61, the line of what shipped 1.2 px from a loss", "base": "lesson", "changes": [[["examples", 0, 1], 2.94], [["examples", 1, 1], 2.83], [["examples", 2, 1], 2.72], [["examples", 3, 1], 2.61]], "key": null},
  {"name": "a last loss of 1.35, the line of the rule 0.8 px from the loss of batch 2", "base": "lesson", "changes": [[["examples", 9, 1], 1.35]], "key": "lines"},
  {"name": "a last loss of 1.36, the line of the rule 1.0 px from the loss of batch 2", "base": "lesson", "changes": [[["examples", 9, 1], 1.36]], "key": null},
  {"name": "the functions with a last loss of 1.32, the line of the rule 0.9 px from a loss", "base": "functions", "changes": [[["examples", 9, 1], 1.32]], "key": "lines"},
  {"name": "the functions with a last loss of 1.33, the line of the rule 1.2 px from a loss", "base": "functions", "changes": [[["examples", 9, 1], 1.33]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
    functions, tickets = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "functions": functions, "tickets": tickets}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_examples_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"sizes": SIZES, "examples": [list(example) for example in EXAMPLES]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "10 examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
    "In batches of 4 the model reports one mean loss for a batch: 2.88 for 46 tokens, 2.14 for 224 tokens, and 1.87 for 380 tokens.",
    "As shipped, the 3 means are averaged and each counts once: 2.2943. The narrow batch weighs as much as the wide one.",
    "By tokens, each batch counts by its width: the summed loss over the 650 tokens is 2.0334, the mean loss of a token.",
    "With batches of 1, what shipped is the mean of the examples: 2.4300. By tokens it is still 2.0334.",
    "With one batch of 10 the two agree: 2.0334. As shipped, the loss moved by 0.3966 with the batch size.",
    "Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is 10.90; from the mean loss of a token it is 7.64, for every batch size.",
]

# The sweep of the count tests, the same in both suites: the lesson's ten examples with the tokens of the last from 161
# to 300; with its loss from 0.01 to 1.89 in hundredths; with the first four losses stepping down to 2.50 by every
# hundredth from 0.01 to 0.25; with the tokens of examples 1 to 7 at 6 to 12 and of example 8 from 13 to 159; with the
# tokens of examples 1 to 3 at 5, 6 and 8 and of example 4 from 9 to 23; with every loss lowered by each hundredth from
# 0.00 to 1.85; eight examples of 30 to 37 tokens at 3.00 down to 2.93 and two of 66 and 67 tokens at a loss from 1.00 to
# 2.92 and a hundredth under it; and the support assistant's tickets with the tokens of ticket 8 from 71 to 109.
SWEEP_EXAMPLES = [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9], [220, 1.85]]
SWEEP_TICKETS = [[20, 3.2], [26, 3.05], [33, 2.85], [40, 2.7], [48, 2.5], [57, 2.35], [70, 2.25], [88, 2.1], [110, 2.0], [150, 1.9]]


def sweep_input(examples):
    """A set of examples of the sweep, with the lesson's batch sizes."""
    return {"sizes": [1, 4, 10], "examples": [list(example) for example in examples]}


def sweep_hundredths(value):
    """A number to two decimals as the sweep rounds it, a half upward: as JavaScript's Math.round(value * 100) / 100."""
    return js_round(value * 100) / 100


def sweep_inputs():
    """Every set of examples of the sweep, with its kind and what it is."""
    for tokens in range(161, 301):
        yield "lasts", f"a last example of {tokens} tokens", sweep_input([[tokens if place == 9 else count, loss] for place, (count, loss) in enumerate(SWEEP_EXAMPLES)])
    for loss in range(1, 190):
        yield "losses", f"a last loss of {loss / 100:.2f}", sweep_input([[count, loss / 100 if place == 9 else was] for place, (count, was) in enumerate(SWEEP_EXAMPLES)])
    for step in range(1, 26):
        yield "steps", f"the first four losses {step / 100} apart, down to 2.50", sweep_input(
            [[count, sweep_hundredths(2.5 + (4 - place) * step / 100) if place < 4 else loss] for place, (count, loss) in enumerate(SWEEP_EXAMPLES)])
    for tokens in range(13, 160):
        yield "eighths", f"examples of 6 to 12 tokens and an eighth of {tokens}", sweep_input(
            [[6 + place if place < 7 else (tokens if place == 7 else count), loss] for place, (count, loss) in enumerate(SWEEP_EXAMPLES)])
    for tokens in range(9, 24):
        yield "fourths", f"examples of 5, 6 and 8 tokens and a fourth of {tokens}", sweep_input(
            [[[5, 6, 8][place] if place < 3 else (tokens if place == 3 else count), loss] for place, (count, loss) in enumerate(SWEEP_EXAMPLES)])
    for lower in range(0, 186):
        yield "levels", f"every loss {lower / 100:.2f} lower", sweep_input([[count, sweep_hundredths(loss - lower / 100)] for count, loss in SWEEP_EXAMPLES])
    for loss in range(100, 293):
        examples = [[30 + place, sweep_hundredths(3 - place / 100)] for place in range(8)] + [[66, loss / 100], [67, sweep_hundredths(loss / 100 - 0.01)]]
        yield "narrows", f"a last batch of 66 and 67 tokens at {loss / 100:.2f}", sweep_input(examples)
    for tokens in range(71, 110):
        yield "tickets", f"the tickets with ticket 8 of {tokens} tokens", sweep_input([[tokens if place == 7 else count, loss] for place, (count, loss) in enumerate(SWEEP_TICKETS)])


def hundredths_of(value):
    """A loss as the whole number of hundredths its writing names: 2.9 is 290, and 0.05 is 5. The limits hold each to two
    decimals, so its shortest writing has no more."""
    whole, _, part = repr(float(value)).partition(".")
    return int(whole) * 100 + int(part.ljust(2, "0"))


def exp_of(value):
    """The exponential of an exact fraction, to fifty significant digits."""
    with decimal.localcontext() as context:
        context.prec = 50
        return (decimal.Decimal(value.numerator) / decimal.Decimal(value.denominator)).exp()


def units_at(value, places):
    """An exact number at `places` decimals: the whole number of units of 10^-places it rounds to, a half upward (the
    limits keep every mean the figure writes away from halfway)."""
    scaled = fractions.Fraction(value) * 10 ** places
    return math.floor(scaled + fractions.Fraction(1, 2))


def halfway_at(value, places):
    """Whether an exact fraction falls exactly halfway between two numbers of `places` decimals."""
    twice = fractions.Fraction(value) * 2 * 10 ** places
    return twice.denominator == 1 and twice.numerator % 2 == 1


def written_at(units, places):
    """A whole number of units of 10^-places, written with its decimals and no rounding at all."""
    text = str(units).rjust(places + 1, "0")
    return f"{text[:-places]}.{text[-places:]}"


def rounded_at(value, places):
    return written_at(units_at(value, places), places)


def as_number(value, places):
    """The number the figure keeps for an exact mean: its writing at `places` decimals, read back as a double."""
    return float(rounded_at(value, places))


def worked_out(data):
    """Everything the figure shows of a set of examples, worked out another way: every loss in whole hundredths and every
    mean as an exact fraction of whole numbers: for every batch size, the batches with their tokens and the summed loss
    over them, the mean loss of each, what shipped (the mean of the batch means), the rule (the summed loss over the
    tokens), and the perplexities of the practice; and the spread of what shipped with the batch size."""
    examples = [{"tokens": int(tokens), "hundredths": hundredths_of(loss)} for tokens, loss in data["examples"]]
    tokens = sum(each["tokens"] for each in examples)
    summed = sum(each["tokens"] * each["hundredths"] for each in examples)
    rule = fractions.Fraction(summed, 100 * tokens)
    rows = []
    for size in (1, 4, 10):
        batches = []
        for start in range(0, len(examples), size):
            part = examples[start:start + size]
            width = sum(each["tokens"] for each in part)
            over = sum(each["tokens"] * each["hundredths"] for each in part)
            batches.append({"tokens": width, "summed": over, "loss": fractions.Fraction(over, 100 * width)})
        rows.append({"size": size, "batches": batches, "shipped": sum(batch["loss"] for batch in batches) / len(batches),
                     "perplexity_shipped": sum(exp_of(batch["loss"]) for batch in batches) / len(batches), "perplexity": exp_of(rule)})
    shipped = [row["shipped"] for row in rows]
    return {"examples": examples, "tokens": tokens, "summed": summed, "rule": rule, "rows": rows, "spread": max(shipped) - min(shipped),
            "row": {row["size"]: row for row in rows}}


def trace_worked_out(worked, data):
    """The trace the figure keeps, written from what worked_out finds: every mean at four decimals, and the perplexities
    at two, each as the exact number rounds."""
    rule = as_number(worked["rule"], 4)
    return {"examples": [{"tokens": tokens, "loss": loss} for tokens, loss in data["examples"]], "tokens": worked["tokens"], "byTokens": rule,
            "sizes": [{"size": row["size"], "batches": [{"tokens": batch["tokens"], "loss": as_number(batch["loss"], 4)} for batch in row["batches"]],
                       "shipped": as_number(row["shipped"], 4), "byTokens": rule, "perplexityShipped": as_number(row["perplexity_shipped"], 2),
                       "perplexity": as_number(row["perplexity"], 2)} for row in worked["rows"]],
            "spread": {"shipped": as_number(worked["spread"], 4), "byTokens": 0}}


def two_of(kept):
    """The loss of a batch as its column and the caption write it: the four decimals the trace keeps, written with two."""
    return js_fixed(kept, 2)


def box_at(text, x, y, align="left"):
    """A text of 10.5 px, as the audits measure it: 6.3 px a character, from 8.19 px above its baseline to 2.31 below."""
    across = len(text) * 6.3
    left = x - across / 2 if align == "center" else (x - across if align == "right" else x)
    return {"left": left, "right": left + across, "top": y - 8.19, "bottom": y + 2.31}


def gap_of(one, other):
    """How far apart two boxes stand, across or up and down, whichever is more: below 0 when they overlap."""
    return max(other["left"] - one["right"], one["left"] - other["right"], other["top"] - one["bottom"], one["top"] - other["bottom"])


# The plot, written here again: a token is 1 px wide from 76 px, and a loss of 1 stands 70 px above the axis at 296.
def x_at(tokens):
    return 76 + tokens


def y_at(loss):
    return 296 - loss * 70


def picture_for(worked):
    """The room of each column, its loss and its tokens, and the two lines, worked out here from the exact means: a column
    from its first token to its last, 1 px in from a seam of 2 px between two batches, down to the axis; its loss 30 px
    under its top, its tokens 16 px under the axis; and the two lines across the plot, what shipped 2 px high about its
    value and the rule 2 px high under its own."""
    def columns_of(size):
        batches = worked["row"][size]["batches"]
        columns = []
        start = 0
        for place, batch in enumerate(batches):
            kept = as_number(batch["loss"], 4)
            middle = x_at(start + batch["tokens"] / 2)
            columns.append({"left": x_at(start) if place == 0 else x_at(start) + 1,
                            "right": x_at(start + batch["tokens"]) if place == len(batches) - 1 else x_at(start + batch["tokens"]) - 1,
                            "loss": box_at(two_of(kept), middle, y_at(kept) + 30, "center"), "tokens": box_at(f"{batch['tokens']} tokens", middle, 296 + 16, "center")})
            start += batch["tokens"]
        return columns

    shipped, rule = as_number(worked["row"][4]["shipped"], 4), as_number(worked["rule"], 4)
    return {"fours": columns_of(4), "whole": columns_of(10),
            "lines": [{"left": 76, "right": x_at(worked["tokens"]), "top": y_at(shipped) - 1, "bottom": y_at(shipped) + 1},
                      {"left": 76, "right": x_at(worked["tokens"]), "top": y_at(rule), "bottom": y_at(rule) + 2}]}


def conditions(data):
    """What must hold for the figure to draw a set of examples, each with what depends on it, worked out another way: from
    what worked_out finds, and from the picture that gives. Each is asked only once those before it hold."""
    found = {}

    def w():
        if "worked" not in found:
            found["worked"] = worked_out(data)
        return found["worked"]

    def picture():
        if "picture" not in found:
            found["picture"] = picture_for(w())
        return found["picture"]

    def whole(value):
        return is_number(value) and float(value).is_integer()

    def written(value):
        return is_number(value) and re.fullmatch(r"\d+(\.\d{1,2})?", repr(float(value))) is not None

    def record(value):
        return isinstance(value, dict) and len(value) == 2 and all(name in value for name in ("sizes", "examples"))

    return [
        ("exactly the batch sizes and the examples", lambda: record(data)),
        ("batch sizes of 1, 4 and 10, in that order, as the steps show them",
         lambda: isinstance(data["sizes"], list) and len(data["sizes"]) == 3 and all(is_number(size) and size == want for size, want in zip(data["sizes"], (1, 4, 10)))),
        ("ten examples, as the title counts them", lambda: isinstance(data["examples"], list) and len(data["examples"]) == 10),
        ("each a pair of its tokens, a whole number from 1, and its loss, above 0 and at most 3.30 written with two decimals",
         lambda: all(isinstance(each, list) and len(each) == 2 and whole(each[0]) and each[0] >= 1 and written(each[1]) and each[1] > 0 and hundredths_of(each[1]) <= 330
                     for each in data["examples"])),
        ("shortest first, each with more tokens and a lower loss than the one before, as the caption says",
         lambda: all(each["tokens"] > before["tokens"] and each["hundredths"] < before["hundredths"] for before, each in zip(w()["examples"], w()["examples"][1:]))),
        ("the name of what shipped with batches of 1, the longest in the margin, ending within 872 px",
         lambda: box_at(f"as shipped {rounded_at(w()['row'][1]['shipped'], 4)}", x_at(w()["tokens"]) + 8, 0)["right"] <= 872),
        ("no mean the figure writes exactly halfway: the loss of each batch of 4 and of the one batch of 10 at two decimals and at four, and what shipped in batches of 4 at four",
         lambda: all(not halfway_at(batch["loss"], 2) and not halfway_at(batch["loss"], 4) for size in (4, 10) for batch in w()["row"][size]["batches"])
         and not halfway_at(w()["row"][4]["shipped"], 4)),
        ("in batches of 4 what shipped above the mean loss of a token, each written with four decimals", lambda: units_at(w()["row"][4]["shipped"], 4) > units_at(w()["rule"], 4)),
        ("the loss of each batch of 4 and of the one batch of 10 written with two decimals from the four the trace keeps as its exact mean is written with two",
         lambda: all(two_of(as_number(batch["loss"], 4)) == rounded_at(batch["loss"], 2) for size in (4, 10) for batch in w()["row"][size]["batches"])),
        ("each loss at least 1 px inside its column, from both sides and the axis",
         lambda: all(min(column["loss"]["left"] - column["left"], column["right"] - column["loss"]["right"], 296 - column["loss"]["bottom"]) >= 1
                     for column in picture()["fours"] + picture()["whole"])),
        ("the tokens of the batches of 4 at least 1 px apart under the axis",
         lambda: all(gap_of(one["tokens"], other["tokens"]) >= 1 for place, one in enumerate(picture()["fours"]) for other in picture()["fours"][place + 1:])),
        ("both lines at least 1 px clear of each loss of the batches of 4", lambda: all(gap_of(line, column["loss"]) >= 1 for line in picture()["lines"] for column in picture()["fours"])),
    ]


def drawable(data):
    """Whether every condition holds of a set of examples, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def captions_worked_out(worked):
    """The seven captions, written from what worked_out finds."""
    ones, fours, whole = (worked["row"][size] for size in (1, 4, 10))
    listed = [f"{two_of(as_number(batch['loss'], 4))} for {batch['tokens']} tokens" for batch in fours["batches"]]
    return [
        f"{len(worked['examples'])} examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
        f"In batches of 4 the model reports one mean loss for a batch: {', '.join(listed[:-1])}, and {listed[-1]}.",
        f"As shipped, the {len(fours['batches'])} means are averaged and each counts once: {rounded_at(fours['shipped'], 4)}. The narrow batch weighs as much as the wide one.",
        f"By tokens, each batch counts by its width: the summed loss over the {worked['tokens']} tokens is {rounded_at(worked['rule'], 4)}, the mean loss of a token.",
        f"With batches of 1, what shipped is the mean of the examples: {rounded_at(ones['shipped'], 4)}. By tokens it is still {rounded_at(worked['rule'], 4)}.",
        f"With one batch of 10 the two agree: {rounded_at(whole['shipped'], 4)}. As shipped, the loss moved by {rounded_at(worked['spread'], 4)} with the batch size.",
        f"Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is {rounded_at(fours['perplexity_shipped'], 2)}; "
        f"from the mean loss of a token it is {rounded_at(fours['perplexity'], 2)}, for every batch size.",
    ]


def table_worked_out(worked):
    """The table and the two lines under it, written from what worked_out finds."""
    rows = [[str(row["size"]), rounded_at(row["shipped"], 4), rounded_at(worked["rule"], 4)] for row in worked["rows"]]
    fours = worked["row"][4]
    return rows, [f"as shipped the loss moves by {rounded_at(worked['spread'], 4)} with the batch size; by tokens it moves by 0.0000",
                  f"practice: perplexity {rounded_at(fours['perplexity_shipped'], 2)} as a mean over the batches of 4, {rounded_at(fours['perplexity'], 2)} from the mean loss of a token"]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of ten examples, and turns away any examples it could not draw
    truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of a set of examples, checked another way: the trace is what worked_out finds, every
        condition holds of it, and what the captions go on to say follows from the exact means: the narrow batch is
        narrower than the wide one; by tokens each batch counts by its width, and that is the rule for every batch size,
        and what shipped with one batch of 10; with batches of 1 what shipped is the mean of the examples, and it falls
        from there to batches of 4 and to one batch of 10; the spread is what the table's rows give as written; and the
        perplexity from the mean loss of a token is the same for every batch size, under the mean of the perplexities."""
        worked = worked_out(data)
        self.assertEqual(trace, trace_worked_out(worked, data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        ones, fours, whole = (worked["row"][size] for size in (1, 4, 10))
        widths = [batch["tokens"] for batch in fours["batches"]]
        self.assertLess(min(widths), max(widths), f"{what}: a narrow batch and a wide one")
        for row in worked["rows"]:
            self.assertEqual(sum(batch["loss"] * batch["tokens"] for batch in row["batches"]) / worked["tokens"], worked["rule"], f"{what}: by tokens, batches of {row['size']}")
        self.assertEqual((whole["shipped"], whole["batches"][0]["loss"]), (worked["rule"], worked["rule"]), f"{what}: with one batch of 10 the two agree")
        self.assertEqual(ones["shipped"], fractions.Fraction(sum(each["hundredths"] for each in worked["examples"]), 100 * len(worked["examples"])), f"{what}: the mean of the examples")
        self.assertTrue(ones["shipped"] > fours["shipped"] > whole["shipped"], f"{what}: as shipped the loss falls with the batch size")
        self.assertEqual(units_at(ones["shipped"], 4) - units_at(whole["shipped"], 4), units_at(worked["spread"], 4), f"{what}: the loss moved by what the rows write")
        self.assertEqual({rounded_at(row["perplexity"], 2) for row in worked["rows"]}, {rounded_at(exp_of(worked["rule"]), 2)}, f"{what}: the same perplexity for every batch size")
        self.assertGreater(fours["perplexity_shipped"], fours["perplexity"], f"{what}: the mean of the perplexities is above the perplexity of the mean")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(worked), what)
        self.assertEqual(table_of(trace), table_worked_out(worked), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of ten examples (alternate-inputs.json): a code assistant
        evaluated on ten held-out functions, from a one-line helper of 12 tokens to a parser of 240; then a support
        assistant evaluated on ten held-out tickets, from 20 tokens to 150, whose last batch of 4 holds a few tokens fewer
        than the one before it. Each trace (alternate-traces.json) is what the real functions give on the examples, and the
        captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_examples()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own examples are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the functions", "the tickets"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            # The real functions, called as the lesson calls them: the mean loss of a token is the same for every batch
            # size, to the last bits of a double, and is the mean of a list with the loss of every single token; with one
            # batch of 10 the two agree; and what the solution asserts of its own examples holds of these.
            examples = [tuple(example) for example in data["examples"]]
            rule = float(worked_out(data)["rule"])
            for size in range(1, 13):
                self.assertAlmostEqual(loss_by_tokens(batched(examples, size)), rule, places=12, msg=(what, size))
            self.assertAlmostEqual(loss_by_tokens(examples), token_by_token(examples), places=12, msg=what)
            old = [loss_shipped(batched(examples, size)) for size in SIZES]
            new = [loss_by_tokens(batched(examples, size)) for size in SIZES]
            self.assertLess(max(new) - min(new), 1e-12, what)
            self.assertLess(abs(old[-1] - new[-1]), 1e-12, what)
            self.assertAlmostEqual(practice_answer.perplexity(batched(examples, 4)), math.exp(rule), places=9, msg=what)
        every = [derive_trace(), *traces]
        features = [(trace["tokens"], trace["byTokens"], trace["spread"]["shipped"], *[row["shipped"] for row in trace["sizes"]],
                     *[value for batch in trace["sizes"][1]["batches"] for value in (batch["tokens"], batch["loss"])],
                     trace["sizes"][1]["perplexityShipped"], trace["sizes"][1]["perplexity"], trace["examples"][0]["tokens"], trace["examples"][9]["tokens"]) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another set of examples than the lesson's: {one}, {other}, {which}")
        # The lesson's narrow batch of 46 tokens at 2.88; the functions' of 70 at 2.71; and the tickets' last batch of 260,
        # a few tokens fewer than the 263 of the one before it.
        self.assertEqual([(trace["tokens"], trace["byTokens"], [row["shipped"] for row in trace["sizes"]], [(batch["tokens"], batch["loss"]) for batch in trace["sizes"][1]["batches"]],
                           trace["spread"]["shipped"], trace["sizes"][1]["perplexityShipped"], trace["sizes"][1]["perplexity"]) for trace in every], [
            (650, 2.0334, [2.43, 2.2943, 2.0334], [(46, 2.8761), (224, 2.1357), (380, 1.8711)], 0.3966, 10.9, 7.64),
            (656, 1.9034, [2.29, 2.1453, 1.9034], [(70, 2.7129), (216, 2.0704), (370, 1.6527)], 0.3866, 9.41, 6.71),
            (642, 2.2533, [2.49, 2.3705, 2.2533], [(119, 2.9021), (263, 2.2671), (260, 1.9423)], 0.2367, 11.61, 9.52)])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (119, 119))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 18)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. JSON's 8.0 and 4.0 are
        # whole numbers in JavaScript, the same numbers as 8 and 4; True is the number 1 in Python and no number in
        # JavaScript; a whole number too large for a double is Infinity in JavaScript; and minus zero is no loss above 0.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 8.0 == 8, 4.0 == 4), (True, True, True))
        for name, key in (("batch sizes of 1.0, 4.0 and 10.0, written with decimals", None), ("batch sizes of true, 4 and 10", "sizes"),
                          ("batch sizes of 1, 4 and a number too large for a double", "sizes"), ("an example of 8.0 tokens, a whole number written with a decimal", None),
                          ("an example of true for its tokens", "example"), ("an example of more tokens than a double holds", "example"), ("a loss of true", "example"),
                          ("a loss too large for a double", "example"), ("a loss of minus zero", "example")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["batch sizes of 1.0, 4.0 and 10.0, written with decimals"]), derive_trace(), "batch sizes written with decimals are the lesson's own")
        self.assertEqual(derive_trace(by_name["an example of 8.0 tokens, a whole number written with a decimal"]), derive_trace(), "and so is an example of 8.0 tokens")
        # The plot is 1 px a token from 76 px, and the name of what shipped, 17 characters, 107.1 px, starts 8 px right of
        # it: it ends at 871.1 for 680 tokens and at 872.1 for 681. A loss, 4 characters, is 25.2 px wide, centered in its
        # column: a first column of 30 tokens, 1 px inside the seam on its right, leaves it 1.4 px on that side, and one of
        # 29, 0.9. It stands 30 px under the top of its column and reaches 2.31 px under its baseline, so a loss of L
        # stands 70 L - 32.31 px above the axis: 1.29 px for 0.48, and 0.59 px for 0.47. The tokens of two batches of 30
        # and 86, 9 characters each, stand 1.3 px apart, and of 30 and 85, 0.8.
        self.assertEqual((COUNT, HIGHEST, CHAR, ASCENT, DESCENT, GAP, RIGHT, PLOT_X, PLOT_BOTTOM, PER_LOSS), (10, 3.3, 6.3, 8.19, 2.31, 1, 872, 76, 296, 70))
        self.assertEqual([round(x_of(680) + 8 + 17 * CHAR, 6), round(x_of(681) + 8 + 17 * CHAR, 6)], [871.1, 872.1])
        self.assertEqual([round(x_of(30) - 1 - (x_of(15) + 2 * CHAR), 6), round(x_of(29) - 1 - (x_of(14.5) + 2 * CHAR), 6)], [1.4, 0.9])
        self.assertEqual([round(PLOT_BOTTOM - (y_of(0.48) + 30 + DESCENT), 6), round(PLOT_BOTTOM - (y_of(0.47) + 30 + DESCENT), 6)], [1.29, 0.59])
        self.assertEqual([round((x_of(73) - 4.5 * CHAR) - (x_of(15) + 4.5 * CHAR), 6), round((x_of(72.5) - 4.5 * CHAR) - (x_of(15) + 4.5 * CHAR), 6)], [1.3, 0.8])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's examples with the tokens of the last from 161 to 300, and its loss from 0.01 to 1.89; the first
        four losses stepping down to 2.50 by 0.01 to 0.25; the tokens of example 8 from 13 to 159 after examples of 6 to
        12; the tokens of example 4 from 9 to 23 after examples of 5, 6 and 8; every loss lowered by 0.00 to 1.85; a last
        batch of 66 and 67 tokens at 1.00 to 2.92; and the tickets with the tokens of ticket 8 from 71 to 109: the limits
        draw exactly those every condition holds of, worked out here, 89, 128, 10, 104,
        13, 140, 19 and 38 of each, and refuse every other. The captions of each are read
        at 60 characters a second at most. The node suite holds the model to the same counts."""
        kinds = ("lasts", "losses", "steps", "eighths", "fourths", "levels", "narrows", "tickets")
        allowed = dict.fromkeys(kinds, 0)
        swept = dict.fromkeys(kinds, 0)
        fastest = 0
        longest = dict.fromkeys(("spread", "practice"), 0)
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                for kind_of_line, line in zip(longest, table_worked_out(worked_out(data))[1]):
                    longest[kind_of_line] = max(longest[kind_of_line], len(line))
        self.assertEqual(swept, {"lasts": 140, "losses": 189, "steps": 25, "eighths": 147, "fourths": 15,
                                 "levels": 186, "narrows": 193, "tickets": 39})
        self.assertEqual((allowed, longest), ({"lasts": 89, "losses": 128, "steps": 10, "eighths": 104, "fourths": 13, "levels": 140,
                                               "narrows": 19, "tickets": 38}, {"spread": 85, "practice": 95}),
                         "the counts allowed, and the longest lines under the table in the sweep")
        self.assertLessEqual(fastest, 60)


def own_examples():
    """The lesson's own examples, as the fixture holds them."""
    return json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
