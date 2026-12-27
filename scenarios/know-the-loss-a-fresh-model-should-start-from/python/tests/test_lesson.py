"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the batch of the lesson and on small inputs made for one
purpose each. The same functions in the training of a small seeded
classifier are measured in test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from first_loss import practice_answer, starter
from first_loss.solution import BATCH, CLASSES, TOLERANCE, chances, knows_nothing, loss, loss_as_shipped, loss_of, verdict


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_batch_of_six_examples_with_small_scores_for_three_classes(self):
        self.assertEqual([len(BATCH), CLASSES, TOLERANCE, [len(scores) for scores, label in BATCH], sorted(label for scores, label in BATCH), max(abs(score) for scores, label in BATCH for score in scores)], [6, 3, 0.1, [3] * 6, [0, 0, 1, 1, 2, 2], 0.03],
                         "six examples with three scores each, two examples of every class, and no score further than 0.03 from nothing: the fresh model has no opinion yet")

    def test_the_python_constructs_do_what_the_page_says(self):
        total = 0.0
        for number, word in [(1.5, "a"), (2.5, "b")]:
            total += number
        self.assertEqual([round(math.log(3), 4), math.exp(0), round(math.exp(1), 4), round(math.log(math.exp(2.5)), 10), max([0.02, -0.01, 0.0]), sum([0.25, 0.25, 0.5]), abs(-0.3), abs(0.3), total, total / 2, f"{1.0986:.3f}", f"{6.0615:.2f}", -math.log(1) == 0, 0.9 <= 1.0 <= 1.1],
                         [1.0986, 1.0, 2.7183, 2.5, 0.02, 1.0, 0.3, 0.3, 4.0, 2.0, "1.099", "6.06", True, True],
                         "math.log is the natural logarithm and math.exp its reverse; max and sum take a list; abs drops the sign; a total that begins at 0.0 grows in a loop; :.3f writes three places")

    def test_chances_add_up_to_one_and_follow_the_scores(self):
        got = chances([2.0, -1.0, 0.5])
        self.assertEqual([round(sum(got), 12), [round(value, 4) for value in got], chances([0.0, 0.0, 0.0]), [round(value, 6) for value in chances([1000.0, 1000.0])], [round(value, 4) for value in chances([-1000.0, 0.0])], chances([7.0]), got[0] > got[2] > got[1]],
                         [1.0, [0.7856, 0.0391, 0.1753], [1 / 3, 1 / 3, 1 / 3], [0.5, 0.5], [0.0, 1.0], [1.0], True],
                         "the chances add up to 1 and the highest score has the highest chance; equal scores give equal chances; scores of 1,000 do not break it, because the highest score is taken off first")

    def test_loss_is_small_for_sure_and_right_and_large_for_sure_and_wrong(self):
        self.assertEqual([round(loss([0.0, 0.0, 0.0], 0), 6), round(loss([9.0, 0.0, 0.0], 0), 6), round(loss([9.0, 0.0, 0.0], 1), 4), round(loss([0.02, -0.01, 0.0], 1), 4), round(loss([0.0, 0.0], 1), 6), loss([0.0], 0) == 0],
                         [1.098612, 0.000247, 9.0002, 1.112, 0.693147, True],
                         "equal scores for three classes give the logarithm of 3; a model that is sure and right has a loss near 0, and one that is sure and wrong a loss as large as its score")

    def test_the_loss_as_shipped_is_the_sum_and_the_loss_of_a_batch_is_the_mean(self):
        self.assertEqual([round(loss_as_shipped(BATCH), 6), round(loss_of(BATCH), 6), round(loss_as_shipped(BATCH) / loss_of(BATCH), 9), round(loss_as_shipped(BATCH[:1]), 6), round(loss_of(BATCH[:1]), 6), [round(loss(scores, label), 4) for scores, label in BATCH]],
                         [6.65925, 1.109875, 6.0, 1.112024, 1.112024, [1.112, 1.1288, 1.1222, 1.0887, 1.112, 1.0955]],
                         "the sum over the six examples is 6.659 and their mean 1.110: the sum is as many times too high as the batch has examples, and for a batch of one the two are the same")

    def test_knows_nothing_is_the_logarithm_of_the_number_of_classes(self):
        self.assertEqual([round(knows_nothing(3), 6), round(knows_nothing(2), 6), knows_nothing(1), round(knows_nothing(50000), 3), round(loss([0.0] * 10, 4), 9) == round(knows_nothing(10), 9)], [1.098612, 0.693147, 0.0, 10.82, True],
                         "1.099 for three classes, 0.693 for two, nothing for one, and 10.82 for a vocabulary of 50,000 words: the loss of equal scores")

    def test_verdict_is_go_within_a_tenth_and_stop_outside_it_on_either_side(self):
        got = [verdict(first, 3, 0.1) for first in (1.0986, 1.11, 1.2, 1.21, 0.99, 0.98, 6.659, 0.4, 0.0)]
        self.assertEqual([got, verdict(1.3, 3, 0.2), verdict(1.3, 3, 0.1), verdict(2.3, 10, 0.1), verdict(2.3, 3, 0.1), verdict(loss_as_shipped(BATCH), CLASSES, TOLERANCE), verdict(loss_of(BATCH), CLASSES, TOLERANCE)],
                         [["go", "go", "go", "stop", "go", "stop", "stop", "stop", "stop"], "go", "stop", "go", "stop", "stop", "go"],
                         "within a tenth of 1.099 is from 0.989 to 1.208; a first loss far under it is stopped as well; a loss of 2.3 is right for ten classes and wrong for three")

    def test_a_model_that_has_learned_something_would_be_stopped_which_is_why_the_check_comes_before_any_step(self):
        learned = [([2.0, 0.0, 0.0], 0), ([0.0, 2.0, 0.0], 1), ([0.0, 0.0, 2.0], 2)]
        self.assertEqual([round(loss_of(learned), 4), verdict(loss_of(learned), 3, 0.1)], [0.2395, "stop"], "a loss of 0.24 is good news after a hundred steps and a warning before the first one")

    def test_inputs_are_not_modified(self):
        batch = [(list(scores), label) for scores, label in BATCH]
        loss_as_shipped(batch)
        loss_of(batch)
        chances(batch[0][0])
        self.assertEqual(batch, [(list(scores), label) for scores, label in BATCH])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its expected_loss replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def expected_loss(shares):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the fresh model starts at 0.739, and that is right for these shares; 1.099 was expected\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([round(starter.expected_loss(starter.SHARES), 6), round(starter.loss_of(starter.BATCH), 6), starter.verdict(starter.loss_of(starter.BATCH), starter.expected_loss(starter.SHARES), starter.TOLERANCE)], [1.098612, 0.73918, "stop"],
                         "as shipped a fresh model that knows the shares, which starts at 0.739, is compared with one that knows nothing, 1.099, and a start that is right is stopped")

    def test_starter_check_catches_a_version_without_the_minus_sign(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("total -= share * math.log(share)", "total += share * math.log(share)")),
                         "NOT OK: the fresh model starts at 0.739, and that is right for these shares; -0.802 was expected", "the logarithm of a share is under zero, and a loss is not")

    def test_starter_check_catches_a_version_that_leaves_out_the_share(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("total -= share * math.log(share)", "total -= math.log(share)")),
                         "NOT OK: the fresh model starts at 0.739, and that is right for these shares; 4.269 was expected", "each class counts as often as it comes")

    def test_starter_check_catches_a_version_with_the_logarithm_of_two(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("total -= share * math.log(share)", "total -= share * math.log2(share)")),
                         "NOT OK: the fresh model starts at 0.739, and that is right for these shares; 1.157 was expected", "the loss of the worked example is in natural logarithms, and so is what it is compared with")

    def test_starter_check_catches_a_version_that_breaks_on_a_class_that_never_comes(self):
        body = self.ANSWER.replace("        if share > 0:\n            total -= share * math.log(share)", "        total -= share * math.log(share)")
        self.assertEqual(self.first_line_of(body), "NOT OK: a class that never comes has a share of 0, which has no logarithm")

    def test_starter_check_catches_a_version_that_is_right_only_for_these_three_shares(self):
        body = self.ANSWER.replace("    total = 0.0\n    for share in shares:\n        if share > 0:\n            total -= share * math.log(share)\n    return total", "    return 0.8018185525433372")
        self.assertEqual(self.first_line_of(body), "NOT OK: four classes that are equally common give the logarithm of 4, 1.386; this gives 0.802")

    def test_starter_check_catches_a_version_that_counts_a_class_that_never_comes_as_a_hundredth(self):
        body = self.ANSWER.replace("        if share > 0:\n            total -= share * math.log(share)", "        share = max(share, 0.01)\n        total -= share * math.log(share)")
        self.assertEqual(self.first_line_of(body), "NOT OK: a class that never comes adds nothing: 0.693, not 0.739", "a share of nothing is left out, and not made into a small one")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def expected_loss(shares):
    total = 0.0
    for place in range(len(shares)):
        if shares[place] != 0:
            total = total + shares[place] * math.log(1 / shares[place])
    return total'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "the logarithm of one over a share is minus the logarithm of the share")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_loss_of_a_model_that_knows_only_the_shares(self):
        module = practice_answer
        first = module.loss_of(module.BATCH)
        self.assertEqual([round(module.expected_loss([0.7, 0.2, 0.1]), 6), round(first, 6), round(module.expected_loss([1 / 3, 1 / 3, 1 / 3]), 6), round(module.expected_loss([0.5, 0.5]), 6), module.expected_loss([1.0]), module.expected_loss([1.0, 0.0]), module.expected_loss([]),
                          round(module.expected_loss([0.99, 0.01]), 4), module.verdict(first, module.expected_loss(module.SHARES), module.TOLERANCE), module.verdict(first, math.log(3), module.TOLERANCE),
                          sorted(label for scores, label in module.BATCH), [round(value, 6) for value in module.chances(module.SCORES)]],
                         [0.801819, 0.73918, 1.098612, 0.693147, 0.0, 0.0, 0.0, 0.056, "go", "stop", [0] * 15 + [1] * 3 + [2] * 2, [0.7, 0.2, 0.1]],
                         "0.802 for shares of 0.7, 0.2, and 0.1; the batch of twenty tickets has 15, 3, and 2 of the classes and gives 0.739, within a tenth; equal shares give the logarithm of the number of classes; a class that always comes gives nothing; "
                         "with one class in a hundred the loss of a model that knows only that is 0.056")
        shares = list(module.SHARES)
        module.expected_loss(shares)
        self.assertEqual(shares, [0.7, 0.2, 0.1])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def expected_loss(shares):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        for module in (starter, practice_answer):
            self.assertEqual([module.TOLERANCE, module.SHARES, len(module.BATCH), module.chances([2.0, -1.0, 0.5]), module.loss([0.02, -0.01, 0.0], 1), module.verdict(1.11, math.log(3), 0.1), module.verdict(6.659, math.log(3), 0.1)],
                             [TOLERANCE, [0.7, 0.2, 0.1], 20, chances([2.0, -1.0, 0.5]), loss([0.02, -0.01, 0.0], 1), "go", "stop"], "the practice file has the chances and the loss of the worked example")


class AnimationFixtures(unittest.TestCase):
    def test_batch_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "batch.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"classes": CLASSES, "tolerance": TOLERANCE, "batch": [[list(scores), label] for scores, label in BATCH],
                                "practice": {"shares": list(starter.SHARES), "labels": [label for scores, label in starter.BATCH]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["expected"], trace["shipped"], trace["rule"], trace["rows"][0], trace["practice"]],
                         [1.098612, {"first": 6.65925, "times": 6.061511, "verdict": "stop"}, {"first": 1.109875, "times": 1.010252, "verdict": "go"}, {"scores": [0.02, -0.01, 0.0], "label": 1, "chance": 0.328893, "loss": 1.112024},
                          {"shares": [0.7, 0.2, 0.1], "shipped": {"first": 0.73918, "expected": 1.098612, "verdict": "stop"}, "answer": {"first": 0.73918, "expected": 0.801819, "verdict": "go"}}])


if __name__ == "__main__":
    unittest.main()
