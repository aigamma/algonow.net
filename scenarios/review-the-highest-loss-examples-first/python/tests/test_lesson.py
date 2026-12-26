"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every loss and every ranking
is compared with one made another way, with a logarithm in base two and two
stable sorts (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, loss_another_way, ranked_another_way, run_alone, run_source_alone
from loss_review import practice_answer, starter
from loss_review.solution import BUDGET, EXAMPLES, FLOOR, WRONG, first_in_file, found, highest_loss, loss, ranked, told

LOSSES = [0.150823, 2.995732, 0.248461, 0.072571, 1.203973, 0.328504, 3.506558, 0.210721, 0.116534, 2.525729, 0.446287, 0.544727]
ORDER = [7, 2, 10, 5, 12, 11, 6, 3, 8, 1, 9, 4]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_examples_of_three_classes_with_three_wrong_labels(self):
        labels = [label for label, probabilities in EXAMPLES]
        self.assertEqual([len(EXAMPLES), labels.count("bug"), labels.count("billing"), labels.count("account"), WRONG, BUDGET, FLOOR], [12, 4, 4, 4, {2, 7, 10}, 4, 1e-9])
        for label, probabilities in EXAMPLES:
            self.assertEqual(list(probabilities), ["bug", "billing", "account"], "every example has the three classes, in one order")
            self.assertAlmostEqual(sum(probabilities.values()), 1.0, places=9, msg="the probabilities of one example add up to one")

    def test_the_logarithm_of_zero_is_an_error_and_a_sort_key_can_have_two_parts(self):
        with self.assertRaises(ValueError):
            math.log(0.0)
        pairs = [(0.5, 3), (2.0, 1), (0.5, 2)]
        pairs.sort(key=lambda pair: (-pair[0], pair[1]))
        numbered = []
        for number, letter in enumerate("ab", start=1):
            numbered.append((number, letter))
        self.assertEqual([math.log(1.0), round(-math.log(0.5), 6), max(0.0, 1e-9), pairs, numbered, [1, 2][:5], 2 in {2, 7, 10}, 5 in {2, 7, 10}, " ".join(["7", "2"]), list(range(1, 4 + 1)), min(4, 3)],
                         [0.0, 0.693147, 1e-9, [(2.0, 1), (0.5, 2), (0.5, 3)], [(1, "a"), (2, "b")], [1, 2], True, False, "7 2", [1, 2, 3, 4], 3],
                         "a key of two parts sorts by the first and then by the second, and a minus sign turns the first around")
        self.assertEqual([f"{0.05:<6.2f}|", f"{2.995732:.3f}", f"{7:<4}|", "x" if 2 in WRONG else "", "x" if 3 in WRONG else ""], ["0.05  |", "2.996", "7   |", "x", ""])

    def test_loss_is_zero_for_a_sure_label_and_large_for_a_label_the_model_rules_out(self):
        self.assertEqual([round(loss(label, probabilities), 6) for label, probabilities in EXAMPLES], LOSSES)
        for label, probabilities in EXAMPLES:
            self.assertAlmostEqual(loss(label, probabilities), loss_another_way(label, probabilities), places=12)
        self.assertEqual([loss("bug", {"bug": 1.0}) == 0, round(loss("bug", {"bug": 0.0}), 6), round(loss("bug", {"bug": 1e-12}), 6), round(loss("x", {"x": 0.25}) - loss("x", {"x": 0.5}), 6)], [True, 20.723266, 20.723266, 0.693147],
                         "a probability of 0 counts as the floor, and half the probability adds the logarithm of two")
        self.assertTrue(loss("bug", {"bug": 0.9, "billing": 0.1}) < loss("bug", {"bug": 0.5, "billing": 0.5}) < loss("bug", {"bug": 0.1, "billing": 0.9}), "the less probable the label, the higher the loss")
        self.assertEqual(loss("bug", {"bug": 0.5, "billing": 0.5}), loss("bug", {"bug": 0.5, "billing": 0.2, "account": 0.3}), "only the probability of the label counts")
        with self.assertRaises(KeyError, msg="a label that is not a class is an error of another kind, and is not ranked"):
            loss("biling", {"bug": 0.5, "billing": 0.5})

    def test_ranked_puts_the_highest_loss_first_and_of_equals_the_earlier_example(self):
        scored = ranked(EXAMPLES)
        self.assertEqual([[number for score, number in scored], [round(score, 6) for score, number in scored]], [ORDER, sorted(LOSSES, reverse=True)])
        self.assertEqual([number for score, number in scored], ranked_another_way(EXAMPLES))
        even = [("a", {"a": 0.5, "b": 0.5}), ("b", {"a": 0.5, "b": 0.5}), ("a", {"a": 0.9, "b": 0.1}), ("b", {"a": 0.5, "b": 0.5})]
        self.assertEqual([[number for score, number in ranked(even)], ranked_another_way(even), ranked([]), [number for score, number in ranked(EXAMPLES[:1])]], [[1, 2, 4, 3], [1, 2, 4, 3], [], [1]], "of equal losses the earlier example comes first")
        self.assertEqual([number for score, number in ranked(list(reversed(EXAMPLES)))], [13 - number for number in ORDER], "the numbers are places in the list that is handed in")

    def test_what_shipped_reviews_the_first_rows_and_finds_one_wrong_label(self):
        self.assertEqual([first_in_file(EXAMPLES, 4), found(first_in_file(EXAMPLES, 4), WRONG), first_in_file(EXAMPLES, 0), first_in_file(EXAMPLES, 99), first_in_file([], 4)], [[1, 2, 3, 4], 1, [], list(range(1, 13)), []])
        self.assertEqual([found(first_in_file(EXAMPLES, budget), WRONG) for budget in range(13)], [0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3], "in the order of the file, the last wrong label is found with the tenth review")

    def test_by_loss_the_same_time_finds_all_three_wrong_labels(self):
        self.assertEqual([highest_loss(EXAMPLES, 4), found(highest_loss(EXAMPLES, 4), WRONG), highest_loss(EXAMPLES, 0), highest_loss(EXAMPLES, 99), highest_loss([], 4)], [[7, 2, 10, 5], 3, [], ORDER, []])
        self.assertEqual([found(highest_loss(EXAMPLES, budget), WRONG) for budget in range(13)], [0, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], "by loss, three reviews find all three")
        self.assertEqual(set(highest_loss(EXAMPLES, 3)), WRONG)

    def test_a_high_loss_is_a_place_to_look_and_not_a_verdict(self):
        label, probabilities = EXAMPLES[4]
        self.assertEqual([highest_loss(EXAMPLES, 4)[3], 5 in WRONG, label, probabilities[label], probabilities["bug"]], [5, False, "account", 0.30, 0.55], "the fourth review goes to a right label: the model is unsure there")
        wrong = sorted(loss(*EXAMPLES[number - 1]) for number in WRONG)
        others = sorted(loss(*EXAMPLES[number - 1]) for number in range(1, 13) if number not in WRONG)
        self.assertEqual([round(sum(wrong) / 3, 3), round(sum(others) / 9, 3), round(others[-1], 3), wrong[0] > others[-1]], [3.009, 0.369, 1.204, True])
        agreed = EXAMPLES + [("billing", {"bug": 0.04, "billing": 0.93, "account": 0.03})]
        self.assertEqual([highest_loss(agreed, 13)[-2:], found(highest_loss(agreed, 12), WRONG | {13})], [[4, 13], 3], "a wrong label that the model agrees with is at the end of the list: no loss will find it")

    def test_the_order_of_the_file_decides_what_shipped_finds_and_not_what_the_loss_finds(self):
        turned = list(reversed(EXAMPLES))
        wrong = {13 - number for number in WRONG}
        self.assertEqual([[13 - number for number in highest_loss(turned, 4)], found(highest_loss(turned, 4), wrong), first_in_file(turned, 4), found(first_in_file(turned, 4), wrong)], [[7, 2, 10, 5], 3, [1, 2, 3, 4], 1])
        late = [EXAMPLES[number - 1] for number in (1, 3, 4, 5, 6, 8, 9, 11, 12, 2, 7, 10)]
        self.assertEqual([found(first_in_file(late, 4), {10, 11, 12}), found(highest_loss(late, 4), {10, 11, 12}), highest_loss(late, 4)], [0, 3, [11, 10, 12, 4]], "with the wrong labels at the end of the file, the first rows hold none")

    def test_found_counts_the_wrong_labels_among_some_examples_and_told_puts_numbers_into_words(self):
        self.assertEqual([found([], WRONG), found([2, 7, 10, 5], WRONG), found([1, 3], WRONG), found([2], set()), told([7, 2, 10, 5]), told([]), told([12])], [0, 3, 0, 0, "7 2 10 5", "", "12"])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(EXAMPLES)
        examples = copy.deepcopy(EXAMPLES)
        wrong = set(WRONG)
        scored = ranked(examples)
        scored.append("changed")
        numbers = highest_loss(examples, 4)
        numbers.append(99)
        first_in_file(examples, 4).append(99)
        found(numbers, wrong)
        loss(*examples[0])
        self.assertEqual([examples, EXAMPLES, wrong, WRONG, highest_loss(examples, 4), len(ranked(examples))], [before, before, {2, 7, 10}, {2, 7, 10}, [7, 2, 10, 5], 12], "the functions build new lists and change neither the examples nor the set")

    def test_the_twelve_examples_in_numbers(self):
        self.assertEqual([found(first_in_file(EXAMPLES, BUDGET), WRONG), found(highest_loss(EXAMPLES, BUDGET), WRONG), len(WRONG), told(first_in_file(EXAMPLES, BUDGET)), told(highest_loss(EXAMPLES, BUDGET))], [1, 3, 3, "1 2 3 4", "7 2 10 5"])
        disagree = [number for number, (label, probabilities) in enumerate(EXAMPLES, start=1) if max(probabilities, key=probabilities.get) != label]
        self.assertEqual(disagree, [2, 5, 7, 10], "the model prefers another class for four examples, and three of those labels are wrong")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its suggested replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def suggested(probabilities):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: of bug at 0.7, billing at 0.1, and account at 0.2 the model says bug, at 0.7; got ('?', 0.0)\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.suggested(EXAMPLES[6][1]), ("?", 0.0), "as shipped the list shows a question mark")

    def test_starter_check_catches_a_version_that_takes_the_lowest_probability(self):
        body = '''def suggested(probabilities):
    best = min(probabilities, key=lambda name: probabilities[name])
    return best, probabilities[best]'''
        self.assertEqual(self.first_line_of(body), "NOT OK: of bug at 0.7, billing at 0.1, and account at 0.2 the model says bug, at 0.7; got ('billing', 0.1)")

    def test_starter_check_catches_a_version_that_takes_the_last_name_in_the_alphabet(self):
        body = '''def suggested(probabilities):
    best = max(probabilities)
    return best, probabilities[best]'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the highest probability decides, and not the name: billing, at 0.7; got ('bug', 0.1)")

    def test_starter_check_catches_a_version_that_takes_the_last_of_equals(self):
        body = '''def suggested(probabilities):
    best = None
    for name in probabilities:
        if best is None or probabilities[name] >= probabilities[best]:
            best = name
    return best, probabilities[best]'''
        self.assertEqual(self.first_line_of(body), "NOT OK: of two classes at 0.4 the first one is taken, bug; got ('billing', 0.4)")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def suggested(probabilities):
    best = None
    for name, probability in probabilities.items():
        if best is None or probability > probabilities[best]:
            best = name
    return best, probabilities[best]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_names_the_class_with_the_highest_probability_and_gives_that_probability(self):
        suggested = practice_answer.suggested
        self.assertEqual([practice_answer.EXAMPLES, practice_answer.BUDGET, practice_answer.FLOOR], [EXAMPLES, BUDGET, FLOOR], "the practice has the examples of the worked example")
        self.assertEqual([suggested(probabilities) for label, probabilities in EXAMPLES],
                         [("bug", 0.86), ("bug", 0.91), ("account", 0.78), ("billing", 0.93), ("bug", 0.55), ("bug", 0.72), ("account", 0.88), ("billing", 0.81), ("account", 0.89), ("billing", 0.8), ("bug", 0.64), ("billing", 0.58)])
        for label, probabilities in EXAMPLES:
            name, probability = suggested(probabilities)
            self.assertEqual([probability, name], [sorted(probabilities.values())[-1], [one for one in probabilities if probabilities[one] == probability][0]])
        self.assertEqual([suggested({"bug": 0.4, "billing": 0.4, "account": 0.2}), suggested({"account": 0.2, "billing": 0.4, "bug": 0.4}), suggested({"bug": 1.0}), suggested({"a": 0.5, "b": 0.5})], [("bug", 0.4), ("billing", 0.4), ("bug", 1.0), ("a", 0.5)],
                         "of several classes with the highest probability, the first in the dictionary")
        top = [(number, suggested(EXAMPLES[number - 1][1])) for number in highest_loss(EXAMPLES, BUDGET)]
        self.assertEqual(top, [(7, ("account", 0.88)), (2, ("bug", 0.91)), (10, ("billing", 0.8)), (5, ("bug", 0.55))], "for the three wrong labels the model is sure of another class, and for example 5 it says bug at only 0.55")
        self.assertEqual([practice_answer.ranked(EXAMPLES) == ranked(EXAMPLES), practice_answer.loss(*EXAMPLES[1]) == loss(*EXAMPLES[1])], [True, True], "the practice has the loss and the ranking of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def suggested(probabilities):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "# (the label in the file", "BUDGET = 4"), segment(text, "# (the label in the file", "WRONG = {2, 7, 10}"), "the practice has the examples of the worked example")
        self.assertEqual(segment(source, "def loss(", "def suggested("), segment(text, "def loss(", "def first_in_file("), "and its loss and its ranking")
        self.assertIn('    """Your change goes here. As shipped the list shows a question mark."""\n    return "?", 0.0\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: each
    example with its label, the probability that the model gives the
    label, its loss, and whether the label is wrong; the order by loss;
    what each way reviews and finds; and the practice variation."""
    examples = []
    for number, (label, probabilities) in enumerate(EXAMPLES, start=1):
        examples.append({"label": label, "given": probabilities[label], "loss": round(loss(label, probabilities), 6), "wrong": number in WRONG})
    shipped = first_in_file(EXAMPLES, BUDGET)
    by_loss = highest_loss(EXAMPLES, BUDGET)
    practice = []
    for number in by_loss:
        name, probability = practice_answer.suggested(EXAMPLES[number - 1][1])
        practice.append({"number": number, "says": name, "at": probability})
    return {"budget": BUDGET, "classes": list(EXAMPLES[0][1]), "examples": examples, "order": [number for score, number in ranked(EXAMPLES)], "wrong": sorted(WRONG),
            "shipped": {"numbers": shipped, "found": found(shipped, WRONG)}, "byLoss": {"numbers": by_loss, "found": found(by_loss, WRONG)}, "practice": practice}


class AnimationFixtures(unittest.TestCase):
    def test_examples_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"examples": [[label, probabilities] for label, probabilities in EXAMPLES], "wrong": sorted(WRONG), "budget": BUDGET})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["loss"] for row in trace["examples"]], trace["order"], trace["shipped"], trace["byLoss"], [row["says"] for row in trace["practice"]]],
                         [LOSSES, ORDER, {"numbers": [1, 2, 3, 4], "found": 1}, {"numbers": [7, 2, 10, 5], "found": 3}, ["account", "bug", "billing", "bug"]])


if __name__ == "__main__":
    unittest.main()
