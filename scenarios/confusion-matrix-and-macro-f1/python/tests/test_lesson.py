"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly. Counts are exact. Scores are
ratios of small whole numbers, so they are compared with fractions computed by
an independent oracle that never builds a matrix: it counts true positives,
false positives, and false negatives straight from the label pairs. Agreement
is required to twelve decimal places. The seeded random label lists are
reproducible, so their expectations are exact too."""
import copy
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import unittest
from fractions import Fraction
from pathlib import Path

from confusion_report import practice_answer
from confusion_report.solution import GOLD, LABELS, ROUTER, confusion_matrix, per_class, ratio, summarize

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "confusion_report"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
ALWAYS_BILLING = ["billing"] * len(GOLD)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it with
    python -I -S and a minimal environment: no package, no import path, no siblings."""
    keep = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
    env = {key: value for key, value in os.environ.items() if key.upper() in keep}
    with tempfile.TemporaryDirectory() as empty:
        shutil.copyfile(PACKAGE / name, Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def share(numerator, denominator):
    return Fraction(numerator, denominator) if denominator else Fraction(0)


def counted_scores(gold, predicted, labels):
    """The definitions, straight from the pairs and with exact fractions: for
    each label, true positives, false positives, and false negatives."""
    scores = {}
    for label in labels:
        tp = sum(1 for g, p in zip(gold, predicted) if g == label and p == label)
        fp = sum(1 for g, p in zip(gold, predicted) if g != label and p == label)
        fn = sum(1 for g, p in zip(gold, predicted) if g == label and p != label)
        precision = share(tp, tp + fp)
        recall = share(tp, tp + fn)
        f1 = share(2 * tp, 2 * tp + fp + fn)
        scores[label] = {"precision": precision, "recall": recall, "f1": f1, "support": tp + fn}
    return scores


def counted_summary(gold, predicted, labels):
    scores = counted_scores(gold, predicted, labels)
    right = sum(1 for g, p in zip(gold, predicted) if g == p)
    macro = sum(scores[label]["f1"] for label in labels) / len(labels)
    weighted = share(sum(scores[label]["f1"] * scores[label]["support"] for label in labels), len(gold))
    return share(right, len(gold)), macro, weighted


def random_labels(rng):
    labels = ["billing", "outage", "account", "refund", "abuse"][:rng.randint(2, 5)]
    used = labels[:rng.randint(1, len(labels))]          # some labels may never be predicted
    count = rng.randint(1, 40)
    gold = [rng.choice(labels) for _ in range(count)]
    predicted = [rng.choice(used) for _ in range(count)]
    return labels, gold, predicted


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_matrix_counts_every_pair_once(self):
        matrix = confusion_matrix(GOLD, ROUTER, LABELS)
        self.assertEqual(matrix, {
            "billing": {"billing": 14, "outage": 0, "account": 0},
            "outage": {"billing": 3, "outage": 1, "account": 0},
            "account": {"billing": 0, "outage": 0, "account": 2},
        })
        self.assertEqual(sum(sum(row.values()) for row in matrix.values()), len(GOLD))
        for label in LABELS:
            self.assertEqual(sum(matrix[label].values()), GOLD.count(label), "a row sums to the gold count")
            self.assertEqual(sum(matrix[row][label] for row in LABELS), ROUTER.count(label), "a column sums to the predicted count")
        self.assertEqual((len(GOLD), GOLD.count("billing"), GOLD.count("outage"), GOLD.count("account")), (20, 14, 4, 2))

    def test_per_class_scores_of_the_router(self):
        scores = per_class(confusion_matrix(GOLD, ROUTER, LABELS), LABELS)
        self.assertEqual(scores["outage"], {"precision": 1.0, "recall": 0.25, "f1": 0.4, "support": 4})
        self.assertEqual(scores["account"], {"precision": 1.0, "recall": 1.0, "f1": 1.0, "support": 2})
        self.assertAlmostEqual(scores["billing"]["precision"], 14 / 17, places=12)
        self.assertEqual(scores["billing"]["recall"], 1.0)
        self.assertAlmostEqual(scores["billing"]["f1"], 28 / 31, places=12)
        self.assertEqual(scores["billing"]["support"], 14)

    def test_summary_of_the_router_and_of_always_billing(self):
        accuracy, macro_f1 = summarize(confusion_matrix(GOLD, ROUTER, LABELS), LABELS)
        self.assertEqual(accuracy, 0.85)
        self.assertAlmostEqual(macro_f1, (28 / 31 + 0.4 + 1.0) / 3, places=12)
        self.assertEqual(round(macro_f1, 2), 0.77)
        base_accuracy, base_macro_f1 = summarize(confusion_matrix(GOLD, ALWAYS_BILLING, LABELS), LABELS)
        self.assertEqual(base_accuracy, 0.70)
        self.assertAlmostEqual(base_macro_f1, (28 / 34) / 3, places=12)
        self.assertEqual(round(base_macro_f1, 2), 0.27)

    def test_scores_match_counting_straight_from_the_pairs(self):
        cases = [(LABELS, GOLD, ROUTER), (LABELS, GOLD, ALWAYS_BILLING)]
        rng = random.Random(3)
        for _ in range(300):
            cases.append(random_labels(rng))
        for labels, gold, predicted in cases:
            matrix = confusion_matrix(gold, predicted, labels)
            scores = per_class(matrix, labels)
            oracle = counted_scores(gold, predicted, labels)
            for label in labels:
                for key in ["precision", "recall", "f1"]:
                    self.assertAlmostEqual(scores[label][key], float(oracle[label][key]), places=12, msg=(label, key))
                self.assertEqual(scores[label]["support"], oracle[label]["support"])
            accuracy, macro_f1 = summarize(matrix, labels)
            oracle_accuracy, oracle_macro, _ = counted_summary(gold, predicted, labels)
            self.assertAlmostEqual(accuracy, float(oracle_accuracy), places=12)
            self.assertAlmostEqual(macro_f1, float(oracle_macro), places=12)

    def test_a_share_of_nothing_is_zero(self):
        self.assertEqual(ratio(0, 0), 0.0)
        self.assertEqual(ratio(3, 0), 0.0)
        self.assertEqual(ratio(1, 4), 0.25)
        scores = per_class(confusion_matrix(GOLD, ALWAYS_BILLING, LABELS), LABELS)
        self.assertEqual(scores["outage"], {"precision": 0.0, "recall": 0.0, "f1": 0.0, "support": 4}, "never predicted: precision is zero over zero")
        labels = LABELS + ["refund"]
        scores = per_class(confusion_matrix(GOLD, ROUTER, labels), labels)
        self.assertEqual(scores["refund"], {"precision": 0.0, "recall": 0.0, "f1": 0.0, "support": 0}, "a label with no tickets at all")

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError) as caught:
            confusion_matrix(GOLD, ROUTER[:19], LABELS)
        self.assertIn("shorter", str(caught.exception))
        with self.assertRaises(ValueError) as caught:
            confusion_matrix(["outage"], ["outtage"], LABELS)
        self.assertIn("unknown label in pair ('outage', 'outtage')", str(caught.exception))
        with self.assertRaises(ValueError) as caught:
            confusion_matrix(["refund"], ["billing"], LABELS)
        self.assertIn("refund", str(caught.exception), "an unknown gold label is rejected too")

    def test_inputs_are_not_modified_and_ticket_order_does_not_matter(self):
        gold, router, labels = list(GOLD), list(ROUTER), list(LABELS)
        matrix = confusion_matrix(GOLD, ROUTER, LABELS)
        before = copy.deepcopy(matrix)
        per_class(matrix, LABELS)
        summarize(matrix, LABELS)
        self.assertEqual((GOLD, ROUTER, LABELS, matrix), (gold, router, labels, before))
        order = list(range(len(GOLD)))
        random.Random(9).shuffle(order)
        shuffled = confusion_matrix([GOLD[i] for i in order], [ROUTER[i] for i in order], LABELS)
        self.assertEqual(shuffled, matrix, "the matrix is a count: the order of the tickets is gone")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected a weighted F1 of 0.8123 for the router; got 0.7677"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_weights_each_class_by_its_support(self):
        accuracy, weighted = practice_answer.summarize(confusion_matrix(GOLD, ROUTER, LABELS), LABELS)
        self.assertEqual(accuracy, 0.85, "accuracy is untouched by the change")
        self.assertAlmostEqual(weighted, (14 * 28 / 31 + 4 * 0.4 + 2 * 1.0) / 20, places=12)
        self.assertEqual(round(weighted, 4), 0.8123)
        base_accuracy, base_weighted = practice_answer.summarize(confusion_matrix(GOLD, ALWAYS_BILLING, LABELS), LABELS)
        self.assertEqual(base_accuracy, 0.70)
        self.assertAlmostEqual(base_weighted, 14 * (28 / 34) / 20, places=12)
        self.assertEqual(round(base_weighted, 2), 0.58)

    def test_answer_matches_the_weighted_definition_on_seeded_random_lists(self):
        rng = random.Random(4)
        for _ in range(300):
            labels, gold, predicted = random_labels(rng)
            accuracy, weighted = practice_answer.summarize(confusion_matrix(gold, predicted, labels), labels)
            oracle_accuracy, _, oracle_weighted = counted_summary(gold, predicted, labels)
            self.assertAlmostEqual(accuracy, float(oracle_accuracy), places=12)
            self.assertAlmostEqual(weighted, float(oracle_weighted), places=12)

    def test_weighted_and_macro_agree_when_every_class_has_the_same_support(self):
        gold = ["billing", "outage", "account"] * 4
        predicted = ["billing", "billing", "account", "outage", "outage", "account", "billing", "outage", "billing", "billing", "outage", "account"]
        matrix = confusion_matrix(gold, predicted, LABELS)
        self.assertAlmostEqual(practice_answer.summarize(matrix, LABELS)[1], summarize(matrix, LABELS)[1], places=12)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "LABELS = ", "# --- answer begins ---"), segment(starter, "LABELS = ", "def summarize"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(segment(starter, "LABELS = ", "def summarize"), segment(solution, "LABELS = ", "def summarize"),
                         "the practice runs on the same tickets and the same counting functions")


def six(value):
    return round(float(value), 6)


def derive_trace(labels=LABELS, gold=GOLD, router=ROUTER):
    """Everything the animation needs, from the real functions: the pairs in
    ticket order, the matrix, each class's correct, claimed, and support counts
    with its precision, recall, and F1, the accuracy and macro F1 of the router
    and of the always-billing baseline, and the practice variation's weighted
    average with its terms. Floats carry six decimals. The animation's
    JavaScript port must reproduce this exactly. The defaults are the lesson's
    own tickets; the baseline always answers the first label."""
    def report(predicted):
        matrix = confusion_matrix(gold, predicted, labels)
        scores = per_class(matrix, labels)
        accuracy, macro_f1 = summarize(matrix, labels)
        _, weighted_f1 = practice_answer.summarize(matrix, labels)
        classes = {}
        for label in labels:
            classes[label] = {
                "correct": matrix[label][label],
                "claimed": sum(matrix[row][label] for row in labels),
                "support": scores[label]["support"],
                "precision": six(scores[label]["precision"]),
                "recall": six(scores[label]["recall"]),
                "f1": six(scores[label]["f1"]),
                "weightedTerm": six(scores[label]["f1"] * scores[label]["support"]),
            }
        return {"matrix": matrix, "classes": classes, "correct": sum(matrix[label][label] for label in labels),
                "accuracy": six(accuracy), "macroF1": six(macro_f1), "weightedF1": six(weighted_f1)}

    return {
        "labels": labels,
        "n": len(gold),
        "pairs": [[truth, predicted] for truth, predicted in zip(gold, router)],
        "router": report(router),
        "baseline": report([labels[0]] * len(gold)),
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays expected-trace.json;
    after each rest it replays the further tickets in alternate-inputs.json,
    whose traces are alternate-traces.json. All are pinned to the lesson files
    here, so the picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"labels": LABELS, "gold": GOLD, "router": ROUTER})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["router"]["classes"]["outage"],
                         {"correct": 1, "claimed": 1, "support": 4, "precision": 1.0, "recall": 0.25, "f1": 0.4, "weightedTerm": 1.6})
        self.assertEqual(trace["router"]["classes"]["billing"]["claimed"], 17)
        self.assertEqual((trace["router"]["correct"], trace["router"]["accuracy"], trace["router"]["macroF1"], trace["router"]["weightedF1"]),
                         (17, 0.85, 0.767742, 0.812258))
        self.assertEqual((trace["baseline"]["accuracy"], trace["baseline"]["macroF1"], trace["baseline"]["weightedF1"]), (0.7, 0.27451, 0.576471))
        self.assertEqual(trace["pairs"].count(["outage", "billing"]), 3)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """Each further set of tickets is traced by the real functions and stays
        inside what the captions and the canvas state: three classes of at most 13
        characters, at most 20 tickets, every class with two or more gold tickets
        and called at least once, the first class strictly the largest, the
        router's accuracy above the baseline's by at most 0.20, two to six tickets
        in the wrong queue, one weakest class with fewer tickets than the largest,
        macro F1 at least 0.05 under accuracy and weighted F1 within 0.05 of it,
        and no printed value on a two-decimal rounding tie, all from exact
        fractions."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual(stored, [derive_trace(data["labels"], data["gold"], data["router"]) for data in inputs])
        for data, trace in zip(inputs, stored):
            labels, gold, router = data["labels"], data["gold"], data["router"]
            n = len(gold)
            self.assertEqual((len(labels), len(router)), (3, n))
            self.assertTrue(all(len(label) <= 13 for label in labels))
            self.assertLessEqual(n, 20, "the strip ends before the key")
            support = {label: gold.count(label) for label in labels}
            claimed = {label: router.count(label) for label in labels}
            correct = {label: sum(1 for g, r in zip(gold, router) if g == r == label) for label in labels}
            self.assertTrue(all(support[label] >= 2 and claimed[label] >= 1 for label in labels), (support, claimed))
            self.assertGreater(support[labels[0]], max(support[label] for label in labels[1:]), "the baseline answers the largest class")
            self.assertTrue(2 <= n - sum(correct.values()) <= 6, "the intro outlines two to six")
            f1 = {label: Fraction(2 * correct[label], claimed[label] + support[label]) for label in labels}
            weakest = [label for label in labels if f1[label] == min(f1.values())]
            self.assertEqual(len(weakest), 1)
            self.assertLess(support[weakest[0]], support[labels[0]])
            accuracy = Fraction(sum(correct.values()), n)
            macro = sum(f1.values()) / 3
            weighted = sum(f1[label] * support[label] for label in labels) / n
            base = Fraction(support[labels[0]], n)
            self.assertTrue(0 < accuracy - base <= Fraction(1, 5), "only a little above the baseline")
            self.assertGreaterEqual(accuracy - macro, Fraction(1, 20), "macro F1 shows the weak class")
            self.assertLessEqual(abs(weighted - accuracy), Fraction(1, 20), "weighted F1 is close to accuracy again")
            printed = [accuracy, macro, weighted, base, Fraction(2 * support[labels[0]], n + support[labels[0]]) / 3, accuracy - base]
            for label in labels:
                printed += [Fraction(correct[label], claimed[label]), Fraction(correct[label], support[label]), f1[label]]
            for value in printed:
                self.assertFalse((value * 200).denominator == 1 and (value * 200).numerator % 2 == 1, f"{value} sits on a rounding tie")
            self.assertAlmostEqual(trace["router"]["macroF1"], float(macro), places=6)
            self.assertAlmostEqual(trace["router"]["weightedF1"], float(weighted), places=6)
        # What the further inputs show that the lesson's own cannot. In the lesson every wrong answer is the first class
        # (billing: recall 1.00, precision under 1) and its weakest class fails on recall. In the first further input the
        # weakest class fails on its precision; in the second the largest class loses recall and keeps a precision of
        # 1.00, while the two small classes are confused both ways. Both send tickets to the wrong queue outside the
        # first class's column.
        own = derive_trace()["router"]
        off_first = lambda trace: sum(trace["matrix"][row][column] for row in trace["classes"] for column in list(trace["classes"])[1:] if row != column)
        self.assertEqual((own["classes"]["billing"]["recall"], own["classes"]["outage"]["precision"] > own["classes"]["outage"]["recall"], off_first(own)), (1.0, True, 0))
        account = stored[0]["router"]["classes"]["account"]
        self.assertEqual((account["correct"], account["claimed"], account["support"]), (2, 5, 3))
        self.assertLess(account["precision"], account["recall"])
        second = stored[1]["router"]
        self.assertEqual(second["classes"]["delivery"]["precision"], 1.0)
        self.assertLess(second["classes"]["delivery"]["recall"], 1.0)
        self.assertTrue(second["matrix"]["refund"]["damaged"] > 0 and second["matrix"]["damaged"]["refund"] > 0, "confused both ways")
        self.assertEqual([off_first(trace["router"]) for trace in stored], [3, 4])
        self.assertEqual([(trace["router"]["correct"], trace["n"]) for trace in stored], [(16, 20), (14, 18)])


class AccuracyVersusMacroF1(unittest.TestCase):
    """The evaluation that separates the two reports: on the same tickets, what
    accuracy says and what the per-class view says."""

    def test_accuracy_hides_the_rare_class(self):
        matrix = confusion_matrix(GOLD, ROUTER, LABELS)
        accuracy, _ = summarize(matrix, LABELS)
        scores = per_class(matrix, LABELS)
        self.assertEqual(accuracy, 0.85)
        self.assertEqual(scores["outage"]["recall"], 0.25, "one outage ticket in four reached the outage queue")
        self.assertEqual(matrix["outage"]["billing"], 3, "the other three went to billing")
        self.assertEqual(scores["billing"]["recall"], 1.0, "the common class is never missed, which is what accuracy rewards")
        self.assertEqual(GOLD.count("billing") / len(GOLD), 0.7, "seven tickets in ten are billing")

    def test_macro_f1_separates_the_router_from_a_router_that_never_thinks(self):
        router_accuracy, router_macro = summarize(confusion_matrix(GOLD, ROUTER, LABELS), LABELS)
        base_accuracy, base_macro = summarize(confusion_matrix(GOLD, ALWAYS_BILLING, LABELS), LABELS)
        self.assertAlmostEqual(router_accuracy - base_accuracy, 0.15, places=12)
        self.assertAlmostEqual(router_macro - base_macro, 0.493232, places=6)
        self.assertGreater(router_macro - base_macro, 3 * (router_accuracy - base_accuracy), "three times the gap accuracy shows")

    def test_weighted_f1_follows_accuracy_and_hides_the_class_again(self):
        matrix = confusion_matrix(GOLD, ROUTER, LABELS)
        accuracy, macro = summarize(matrix, LABELS)
        _, weighted = practice_answer.summarize(matrix, LABELS)
        self.assertLess(abs(weighted - accuracy), 0.04)
        self.assertGreater(abs(macro - accuracy), 0.08)
        self.assertGreater(weighted, macro, "weighting by support lets the common class dominate")

    def test_fixing_the_outage_class_moves_macro_f1_more_than_accuracy(self):
        repaired = [gold if gold == "outage" else guess for gold, guess in zip(GOLD, ROUTER)]
        accuracy, macro = summarize(confusion_matrix(GOLD, repaired, LABELS), LABELS)
        before_accuracy, before_macro = summarize(confusion_matrix(GOLD, ROUTER, LABELS), LABELS)
        self.assertEqual((accuracy, macro), (1.0, 1.0))
        self.assertAlmostEqual(accuracy - before_accuracy, 0.15, places=12)
        self.assertAlmostEqual(macro - before_macro, 0.232258, places=6)


if __name__ == "__main__":
    unittest.main()
