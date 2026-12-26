"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every overlap is compared with
an exact fraction, and every choice with the earliest of the samples whose
agreement is exactly the highest (lesson_support.py). The seeded stand-in for
a teacher and the measurement of what shipped live beside this file in
test_measurements.py."""
import itertools
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, agreement_another_way, best_places, expected, overlap_another_way, run_alone, run_source_alone, words_another_way
from agreed_sample import practice_answer, starter
from agreed_sample.solution import OFF, SAMPLES, agreed, agreement, first, overlap, words

PROMPTS = list(SAMPLES)
REFUND, PLAN, INVOICE, PASSWORD = [SAMPLES[prompt] for prompt in PROMPTS]
KEPT = ["A refund takes 5 business days.", "You can change your plan in the settings.", "Your invoice is under billing in your account.", "Use the reset link on the sign in page."]
WRONG_NUMBER = practice_answer.SAMPLES["How long does a refund take?"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_prompts_with_three_samples_each_and_three_marked_as_off(self):
        every = [sample for samples in SAMPLES.values() for sample in samples]
        self.assertEqual([PROMPTS, [len(samples) for samples in SAMPLES.values()], len(set(every)), len(OFF), OFF <= set(every), [[place for place, sample in enumerate(samples) if sample in OFF] for samples in SAMPLES.values()]],
                         [["How long does a refund take?", "Can I change my plan?", "Where is my invoice?", "How do I reset my password?"], [3, 3, 3, 3], 12, 3, True, [[0], [], [2], [0]]],
                         "a sample that went off comes first for two prompts, last for one, and one prompt has none")
        self.assertTrue(max(len(sample) for sample in every) <= 52 and all(sample.endswith(".") for sample in every), "every sample fits its line in the output")

    def test_sets_share_words_and_floats_that_should_be_equal_can_differ(self):
        one, other = {"a", "refund", "takes"}, {"a", "refund", "usually"}
        self.assertEqual([one & other, one | other, len(one & other) / len(one | other), "Days.".lower().strip(".,?!"), "a  b\tc".split(), set("a b a".split())], [{"a", "refund"}, {"a", "refund", "takes", "usually"}, 0.5, "days", ["a", "b", "c"], {"a", "b"}])
        self.assertEqual([0.1 + 0.2 == 0.3, abs(0.1 + 0.2 - 0.3) < 1e-9, (0.1 + 0.2) + 0.3 == 0.1 + (0.2 + 0.3), 0.3 > 0.1 + 0.2 + 1e-9], [False, True, False, False],
                         "the same sum in another order can differ in its last digit, so a later sample has to be higher by more than that")
        marks = {0: "shipped"}
        marks[2] = "agreed"
        self.assertEqual([[marks.get(place, "") for place in range(3)], list({"x": [1], "y": [2]}.items()), "a" in {"a", "b"}, ["b", "a", "b"].index("b"), "both" if 0 == 0 else "agreed", 1 / 2 if {"a"} else 0.0, 0.0 if set() else 1.0],
                         [["shipped", "", "agreed"], [("x", [1]), ("y", [2])], True, 0, "both", 0.5, 1.0])
        self.assertEqual([f"  {0.428571:.2f}  {'agreed':<9}|", f"  {0.0:.2f}  {'':<9}|", f"{'both':<9}|"], ["  0.43  agreed   |", "  0.00           |", "both     |"])

    def test_words_gives_the_words_of_a_text_in_small_letters_without_the_signs_at_their_ends(self):
        self.assertEqual([words("A refund takes 5 business days."), words("Yes, you CAN. Can you?"), words("It costs 3.5 units at sign-in!"), words(""), words(" . , ?! "), words("then and then and then"), words("...and then?!")],
                         [{"a", "refund", "takes", "5", "business", "days"}, {"yes", "you", "can"}, {"it", "costs", "3.5", "units", "at", "sign-in"}, set(), set(), {"then", "and"}, {"and", "then"}],
                         "a sign inside a word stays, and a word that is said three times is one word")
        for samples in SAMPLES.values():
            for sample in samples + [sample.upper() for sample in samples] + [sample + "  \n" for sample in samples]:
                self.assertEqual(sorted(words(sample)), words_another_way(sample), sample)

    def test_overlap_is_the_share_of_all_words_that_both_texts_have(self):
        self.assertEqual([overlap(REFUND[1], REFUND[2]), overlap(REFUND[0], REFUND[1]), overlap("A b c.", "c B a"), overlap("a b", "c d"), overlap("", ""), overlap("", "a"), overlap("a", "a b"), overlap("a b c", "b c d")],
                         [6 / 7, 0.0, 1.0, 0.0, 0.0, 0.0, 0.5, 0.5], "6 of 7 words for the two refund samples, and two empty texts do not agree")
        every = [sample for samples in SAMPLES.values() for sample in samples]
        for one in every:
            for other in every:
                self.assertAlmostEqual(overlap(one, other), float(overlap_another_way(one, other)), places=12)
                self.assertEqual(overlap(one, other), overlap(other, one), "both ways round")
                self.assertTrue(0.0 <= overlap(one, other) <= 1.0)

    def test_agreement_is_the_mean_overlap_of_a_sample_with_the_other_samples(self):
        self.assertEqual([[round(score, 4) for score in agreement(samples)] for samples in SAMPLES.values()], [[0.0, 0.4286, 0.4286], [0.6944, 0.6752, 0.4808], [0.3571, 0.3571, 0.0], [0.0, 0.4, 0.4]])
        self.assertEqual([agreement([]), agreement(["one"]), agreement(["a b", "a b c d"]), agreement(["a", "a", "a"]), agreement(["a", "b", "c", "d"])], [[], [0.0], [0.5, 0.5], [1.0, 1.0, 1.0], [0.0, 0.0, 0.0, 0.0]], "one sample has nothing to agree with, and two samples have one overlap between them")
        for samples in list(SAMPLES.values()) + [REFUND + PLAN, PLAN[:2], REFUND + REFUND]:
            for got, exact in zip(agreement(samples), agreement_another_way(samples)):
                self.assertAlmostEqual(got, float(exact), places=12)

    def test_what_shipped_keeps_the_first_sample(self):
        self.assertEqual([first(samples) for samples in SAMPLES.values()], [samples[0] for samples in SAMPLES.values()])
        self.assertEqual([first(["only"]), first(REFUND[::-1])], ["only", REFUND[2]])

    def test_agreed_keeps_the_sample_with_the_highest_agreement_and_of_equal_ones_the_earliest(self):
        self.assertEqual([agreed(samples) for samples in SAMPLES.values()], KEPT)
        self.assertEqual([agreed(["one"]), agreed(["a b", "a b"]), agreed(["x", "a b c", "a b c d"]), agreed(["x", "a b c d", "a b c"]), agreed(["a b", "c d", "e f"]), agreed(["a b c", "a b d", "a b c"])], ["one", "a b", "a b c", "a b c d", "a b", "a b c"],
                         "of two that agree with each other equally the earlier one is kept, and where nobody agrees with anybody the first")
        for samples in SAMPLES.values():
            for order in itertools.permutations(samples):
                self.assertEqual(list(order).index(agreed(list(order))), best_places(list(order))[0], "the earliest of the samples whose agreement is exactly the highest")
        five = REFUND + ["A refund takes about 5 business days.", "Refunds take 5 business days."]
        for order in itertools.permutations(five):
            self.assertEqual(list(order).index(agreed(list(order))), best_places(list(order))[0])

    def test_as_shipped_two_of_the_four_kept_samples_were_marked_as_off_and_by_agreement_none(self):
        self.assertEqual([sum(1 for samples in SAMPLES.values() if first(samples) in OFF), sum(1 for samples in SAMPLES.values() if agreed(samples) in OFF), [first(samples) == agreed(samples) for samples in SAMPLES.values()]], [2, 0, [False, True, True, False]])

    def test_small_letters_and_signs_do_not_change_which_sample_is_kept(self):
        for samples in SAMPLES.values():
            shouted = [sample.upper().replace(".", "!") for sample in samples]
            self.assertEqual([shouted.index(agreed(shouted)), [round(score, 9) for score in agreement(shouted)]], [samples.index(agreed(samples)), [round(score, 9) for score in agreement(samples)]])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([agreed(WRONG_NUMBER), [round(score, 3) for score in agreement(WRONG_NUMBER)]], ["A refund takes 30 business days to arrive.", [0.414, 0.378, 0.236]], "a wrong number is one word: the sample with 30 days shares the most words with the other two")
        self.assertEqual([agreed(["Open the billing page.", "Open the billing page now.", "A refund takes 5 business days."]), agreed(["Open the billing page.", "Ask your bank.", "A refund takes 5 business days."])], ["Open the billing page.", "Open the billing page."],
                         "two samples that went off the same way agree with each other, and where all three differ the first one is kept")
        self.assertEqual(overlap("Use the reset link.", "Use the reset link and then and then and then."), 4 / 6, "a sample that repeats itself is not seen: its words are counted once")

    def test_inputs_are_not_modified(self):
        before = [list(samples) for samples in SAMPLES.values()]
        samples = list(REFUND)
        agreement(samples).append(9.0)
        agreed(samples)
        first(samples)
        self.assertEqual([samples, [list(mine) for mine in SAMPLES.values()], len(agreement(samples)), len(OFF)], [REFUND, before, 3, 3])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its overlap replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def overlap(one, other):")
        end = source.index("def agreement(samples):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 5 days and 30 days are two answers, so their overlap is 0.0; got 0.71\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.agreed(samples) in starter.OFF for samples in starter.SAMPLES.values()], [True, False, False, False], "as shipped the sample with the wrong number is kept for the first prompt")
        texts = [sample for samples in starter.SAMPLES.values() for sample in samples] + ["", "No numbers here."]
        for one in texts:
            for other in texts:
                self.assertEqual(starter.overlap(one, other), overlap(one, other), "as shipped the practice file has the overlap of the worked example")

    def test_starter_check_catches_a_version_that_asks_only_whether_both_texts_have_a_number(self):
        body = '''def overlap(one, other):
    if bool(numbers(one)) != bool(numbers(other)):
        return 0.0
    both = words(one) & words(other)
    either = words(one) | words(other)
    return len(both) / len(either) if either else 0.0'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 5 days and 30 days are two answers, so their overlap is 0.0; got 0.71")

    def test_starter_check_catches_a_version_that_asks_for_a_number_in_common(self):
        body = '''def overlap(one, other):
    if not numbers(one) & numbers(other):
        return 0.0
    both = words(one) & words(other)
    either = words(one) | words(other)
    return len(both) / len(either) if either else 0.0'''
        self.assertEqual(self.first_line_of(body), "NOT OK: two texts without numbers share words as before: 0.67; got 0.00")

    def test_starter_check_catches_a_version_for_which_one_number_in_common_is_enough(self):
        body = '''def overlap(one, other):
    if numbers(one) != numbers(other) and not numbers(one) & numbers(other):
        return 0.0
    both = words(one) & words(other)
    either = words(one) | words(other)
    return len(both) / len(either) if either else 0.0'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 5 to 7 days and 5 days are two answers as well: 0.0; got 0.67")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def overlap(one, other):
    both = words(one) & words(other)
    either = words(one) | words(other)
    for word in either - both:
        if word.isdigit():
            return 0.0
    if not either:
        return 0.0
    return len(both) / len(either)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_no_overlap_to_two_texts_with_different_numbers(self):
        share = practice_answer.overlap
        self.assertEqual([share("A refund takes 5 business days.", "A refund takes 30 business days."), share("It takes 5 to 7 days.", "It takes 5 days."), share("It takes 5 days.", "It takes a few days."), round(share("Use the reset link.", "Use the reset link on the page."), 4), share("Open 9 to 17.", "Open 17 to 9."), share("", ""), share("5", "5")],
                         [0.0, 0.0, 0.0, 0.6667, 1.0, 0.0, 1.0], "a number in one text and none in the other is a difference too, and the order of the numbers is not looked at")
        self.assertEqual([practice_answer.numbers("Open from 9 to 17 on weekdays."), practice_answer.numbers("No numbers here."), practice_answer.numbers("It costs 3.5 units, 12 of them, at 5pm.")], [{"9", "17"}, set(), {"12"}], "a number with a point or with letters on it is not seen as a number")
        self.assertEqual([[practice_answer.agreed(samples) in practice_answer.OFF for samples in practice_answer.SAMPLES.values()], [samples.index(practice_answer.agreed(samples)) for samples in practice_answer.SAMPLES.values()], [samples.index(starter.agreed(samples)) for samples in starter.SAMPLES.values()], practice_answer.SAMPLES == starter.SAMPLES, len(practice_answer.OFF)],
                         [[False] * 4, [1, 0, 0, 0], [0, 0, 0, 0], True, 2])
        every = [sample for samples in list(practice_answer.SAMPLES.values()) + list(SAMPLES.values()) for sample in samples]
        for one in every:
            for other in every:
                self.assertAlmostEqual(share(one, other), float(overlap_another_way(one, other, numbers_must_match=True)), places=12)
        for samples in list(practice_answer.SAMPLES.values()) + list(SAMPLES.values()):
            self.assertEqual(samples.index(practice_answer.agreed(samples)), best_places(samples, numbers_must_match=True)[0])
        self.assertEqual(practice_answer.agreed(["Ask your bank.", "A refund takes 5 days.", "A refund takes 30 days."]), "Ask your bank.", "the price: a right sample and one with a wrong number no longer agree, so with one more sample that is off nobody agrees, and the first is kept")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first_line = "import sys"
        self.assertEqual(segment(answer, first_line, "# --- answer begins ---"), segment(source, first_line, "def overlap(one, other):"))
        self.assertEqual(segment(answer, "def agreement(samples):"), segment(source, "def agreement(samples):"))
        self.assertEqual(segment(source, "def words(text):", "def numbers(text):"), segment(text, "def words(text):", "def overlap(one, other):"), "the practice has the words of the worked example")
        self.assertEqual(segment(source, "def agreement(samples):", "def agreed(samples):"), segment(text, "def agreement(samples):", "def first(samples):"), "and its agreement")
        self.assertEqual(segment(source, "def agreed(samples):", 'if __name__ == "__main__":'), segment(text, "def agreed(samples):", 'if __name__ == "__main__":'), "and its choice")
        self.assertIn("    both = words(one) & words(other)\n    either = words(one) | words(other)\n    return len(both) / len(either) if either else 0.0\n", segment(source, "def overlap(one, other):", "def agreement(samples):"))


def derive_trace():
    """Everything the animation shows, from the real functions: for each
    prompt its samples with their agreement and whether a person marked
    them as off, the overlap of each pair with the two counts behind it,
    the sample that each way keeps, and the practice variation."""
    rows = []
    for prompt, samples in SAMPLES.items():
        scores = agreement(samples)
        pairs = []
        for one in range(len(samples)):
            for other in range(one + 1, len(samples)):
                pairs.append({"one": one, "other": other, "both": len(words(samples[one]) & words(samples[other])), "either": len(words(samples[one]) | words(samples[other])), "overlap": round(overlap(samples[one], samples[other]), 6)})
        rows.append({"prompt": prompt, "samples": [{"text": sample, "agreement": round(score, 6), "off": sample in OFF} for sample, score in zip(samples, scores)], "pairs": pairs,
                     "first": samples.index(first(samples)), "agreed": samples.index(agreed(samples))})
    practice = []
    for prompt, samples in practice_answer.SAMPLES.items():
        practice.append({"prompt": prompt, "kept": samples.index(practice_answer.agreed(samples)), "shipped": samples.index(starter.agreed(samples)), "off": [sample in practice_answer.OFF for sample in samples]})
    return {"rows": rows, "prompts": len(SAMPLES), "shipped": sum(1 for samples in SAMPLES.values() if first(samples) in OFF), "ruled": sum(1 for samples in SAMPLES.values() if agreed(samples) in OFF),
            "practice": {"rows": practice, "off": sum(1 for samples in practice_answer.SAMPLES.values() if practice_answer.agreed(samples) in practice_answer.OFF), "shippedOff": sum(1 for samples in starter.SAMPLES.values() if starter.agreed(samples) in starter.OFF)}}


class AnimationFixtures(unittest.TestCase):
    def test_samples_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "samples.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"samples": [[prompt, samples] for prompt, samples in SAMPLES.items()], "off": sorted(OFF), "practice": {"samples": [[prompt, samples] for prompt, samples in practice_answer.SAMPLES.items()], "off": sorted(practice_answer.OFF)}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["first"] for row in trace["rows"]], [row["agreed"] for row in trace["rows"]], [[sample["off"] for sample in row["samples"]] for row in trace["rows"]], trace["rows"][0]["pairs"], trace["prompts"], trace["shipped"], trace["ruled"]],
                         [[0, 0, 0, 0], [1, 0, 0, 1], [[True, False, False], [False, False, False], [False, False, True], [True, False, False]],
                          [{"one": 0, "other": 1, "both": 0, "either": 13, "overlap": 0.0}, {"one": 0, "other": 2, "both": 0, "either": 14, "overlap": 0.0}, {"one": 1, "other": 2, "both": 6, "either": 7, "overlap": 0.857143}], 4, 2, 0])
        self.assertEqual([trace["practice"]["off"], trace["practice"]["shippedOff"], [row["kept"] for row in trace["practice"]["rows"]], [row["shipped"] for row in trace["practice"]["rows"]]], [0, 1, [1, 0, 0, 0], [0, 0, 0, 0]])


if __name__ == "__main__":
    unittest.main()
