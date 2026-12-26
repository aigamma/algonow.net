"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every merged probability is
compared with an independent sum that goes through the student classes one
at a time (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, RANDOM, by_class, expected, log_sum_exp, random_outputs, run_alone, run_source_alone, soft
from label_merge import practice_answer
from label_merge.solution import CLASS_OF, TICKETS, merge, merge_by_max, show, top

CLASSES = ["billing", "access", "bug"]


def fine_of(values):
    return dict(zip(CLASS_OF, values))


def four(shares):
    return [f"{share:.4f}" for share in shares.values()]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_nine_intents_in_three_classes_and_four_tickets(self):
        self.assertEqual(len(CLASS_OF), 9)
        self.assertEqual([list(CLASS_OF.values()).count(name) for name in CLASSES], [3, 3, 3])
        self.assertEqual(len(TICKETS), 4)
        for ticket, values in TICKETS.items():
            self.assertEqual(len(values), 9, ticket)
            self.assertTrue(math.isclose(sum(values), 1.0), ticket)
            self.assertTrue(all(0 <= value <= 1 for value in values))

    def test_the_merged_probabilities_of_the_four_tickets(self):
        merged = [four(merge(fine_of(values), CLASS_OF)) for values in TICKETS.values()]
        self.assertEqual(merged, [["0.6000", "0.3300", "0.0700"], ["0.0200", "0.9500", "0.0300"], ["0.0400", "0.3200", "0.6400"], ["0.5500", "0.0400", "0.4100"]])
        self.assertEqual([top(merge(fine_of(values), CLASS_OF)) for values in TICKETS.values()], ["billing", "access", "bug", "billing"])

    def test_merge_is_the_sum_over_the_intents_of_each_class(self):
        for values in TICKETS.values():
            fine = fine_of(values)
            merged, summed = merge(fine, CLASS_OF), by_class(fine, CLASS_OF)
            self.assertEqual(list(merged), CLASSES, "the classes come in the order their first intent appears")
            for name in CLASSES:
                self.assertTrue(math.isclose(merged[name], summed[name], rel_tol=1e-12))
            self.assertTrue(math.isclose(sum(merged.values()), 1.0), "adding up keeps the total at one")

    def test_a_class_for_every_intent_changes_nothing_and_one_class_for_all_gets_everything(self):
        fine = fine_of(TICKETS["charged twice, and the invoice is wrong"])
        same = {label: label for label in CLASS_OF}
        self.assertEqual(merge(fine, same), fine)
        everything = merge(fine, {label: "any" for label in CLASS_OF})
        self.assertEqual(list(everything), ["any"])
        self.assertTrue(math.isclose(everything["any"], 1.0))

    def test_merging_in_two_stages_is_merging_once(self):
        middle = {"refund": "money back", "dispute": "money back", "invoice": "papers", "password": "sign in", "sso": "sign in", "locked": "sign in",
                  "crash": "broken", "data loss": "broken", "slow": "speed"}
        last = {"money back": "billing", "papers": "billing", "sign in": "access", "broken": "bug", "speed": "bug"}
        for values in TICKETS.values():
            fine = fine_of(values)
            twice, once = merge(merge(fine, middle), last), merge(fine, CLASS_OF)
            for name in CLASSES:
                self.assertTrue(math.isclose(twice[name], once[name], rel_tol=1e-12))

    def test_a_teacher_label_with_no_student_class_is_refused(self):
        fine = fine_of([0.20, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.01])
        fine["other"] = 0.02
        with self.assertRaises(ValueError) as caught:
            merge(fine, CLASS_OF)
        self.assertEqual(str(caught.exception), "the teacher label other has no student class")

    def test_probabilities_that_do_not_add_up_to_one_are_refused(self):
        top_three = {"refund": 0.22, "invoice": 0.20, "password": 0.30}
        with self.assertRaises(ValueError) as caught:
            merge(top_three, CLASS_OF)
        self.assertEqual(str(caught.exception), "the teacher's probabilities add up to 0.720, not to 1")
        with self.assertRaises(ValueError):
            merge(fine_of([0.22, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.01001]), CLASS_OF)
        nearly = merge(fine_of([0.22, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.0100001]), CLASS_OF)
        self.assertEqual(top(nearly), "billing", "a difference in the seventh decimal is taken for rounding")
        with self.assertRaises(ValueError):
            merge({}, CLASS_OF)

    def test_what_shipped_takes_the_largest_intent_of_each_class(self):
        shipped = [four(merge_by_max(fine_of(values), CLASS_OF)) for values in TICKETS.values()]
        self.assertEqual(shipped, [["0.3929", "0.5357", "0.0714"], ["0.0154", "0.9538", "0.0308"], ["0.0370", "0.5185", "0.4444"], ["0.6944", "0.0278", "0.2778"]])
        first = merge_by_max(fine_of(TICKETS["charged twice, and the invoice is wrong"]), CLASS_OF)
        self.assertTrue(math.isclose(first["access"], 0.30 / (0.22 + 0.30 + 0.04)))
        self.assertTrue(math.isclose(sum(first.values()), 1.0), "it adds up to one as well, which is why nobody noticed")
        self.assertEqual([top(merge_by_max(fine_of(values), CLASS_OF)) for values in TICKETS.values()], ["access", "access", "access", "billing"])

    def test_top_is_the_class_with_the_largest_probability(self):
        self.assertEqual(top({"billing": 0.2, "access": 0.5, "bug": 0.3}), "access")
        self.assertEqual(top({"billing": 0.4, "access": 0.4, "bug": 0.2}), "billing", "the first of two that are equal")
        self.assertEqual(top({"only": 1.0}), "only")

    def test_show_writes_probabilities_with_two_decimals(self):
        self.assertEqual(show({"billing": 0.6, "access": 0.33, "bug": 0.07}), "billing 0.60, access 0.33, bug 0.07")
        self.assertEqual(show({}), "")

    def test_inputs_are_not_modified(self):
        fine = fine_of(TICKETS["charged twice, and the invoice is wrong"])
        before = copy.deepcopy((fine, CLASS_OF, TICKETS))
        merge(fine, CLASS_OF)
        merge_by_max(fine, CLASS_OF)
        top(fine)
        practice_answer.merge_logits(fine, CLASS_OF)
        self.assertEqual((fine, CLASS_OF, TICKETS), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its merge_logits replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def merge_logits(logits, class_of):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def logits(self):
        return dict(zip(CLASS_OF, practice_answer.LOGITS))

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the student's probability for billing should be 0.60; from the merged logits it is 0.99\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_the_largest_logit(self):
        largest = '''def merge_logits(logits, class_of):
    best = {}
    for label, logit in logits.items():
        coarse = class_of[label]
        if coarse not in best or logit > best[coarse]:
            best[coarse] = logit
    return best'''
        self.assertEqual(self.first_line_of(largest), "NOT OK: the student's probability for billing should be 0.60; from the merged logits it is 0.39")

    def test_starter_check_catches_a_version_that_takes_the_logarithm_of_the_mean(self):
        mean = '''def merge_logits(logits, class_of):
    sums = {}
    counts = {}
    for label, logit in logits.items():
        coarse = class_of[label]
        sums[coarse] = sums.get(coarse, 0.0) + math.exp(logit)
        counts[coarse] = counts.get(coarse, 0) + 1
    merged = {}
    for coarse in sums:
        merged[coarse] = math.log(sums[coarse] / counts[coarse])
    return merged'''
        self.assertEqual(self.first_line_of(mean), "NOT OK: with classes of 3 and 6 intents, money should be 0.60; from the merged logits it is 0.75")

    def test_a_version_that_takes_the_largest_logit_out_first_also_prints_the_expected_output(self):
        stable = '''def merge_logits(logits, class_of):
    groups = {}
    for label, logit in logits.items():
        groups.setdefault(class_of[label], []).append(logit)
    merged = {}
    for coarse, values in groups.items():
        largest = max(values)
        total = 0.0
        for value in values:
            total += math.exp(value - largest)
        merged[coarse] = largest + math.log(total)
    return merged'''
        result = run_source_alone(self.edited_starter(stable))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_merges_logits_so_that_the_probabilities_are_the_merged_probabilities(self):
        logits = self.logits()
        merged = practice_answer.merge_logits(logits, CLASS_OF)
        self.assertEqual(four(merged), ["3.1019", "2.4958", "0.9557"])
        self.assertEqual(four(practice_answer.softmax(merged)), ["0.6015", "0.3281", "0.0703"])
        wanted = merge(soft(logits), CLASS_OF)
        for name in CLASSES:
            self.assertTrue(math.isclose(practice_answer.softmax(merged)[name], wanted[name], abs_tol=1e-12))
            self.assertTrue(math.isclose(merged[name], log_sum_exp([logit for label, logit in logits.items() if CLASS_OF[label] == name]), abs_tol=1e-12))
        shifted = practice_answer.merge_logits({label: logit + 5.0 for label, logit in logits.items()}, CLASS_OF)
        for name in CLASSES:
            self.assertTrue(math.isclose(shifted[name], merged[name] + 5.0, abs_tol=1e-12), "a shift of every teacher logit is the same shift of every student logit")
        with self.assertRaises(ValueError) as caught:
            practice_answer.merge_logits({"other": 1.0}, CLASS_OF)
        self.assertEqual(str(caught.exception), "the teacher label other has no student class")

    def test_the_softmax_and_the_first_try_of_the_practice_file(self):
        logits = self.logits()
        shares = practice_answer.softmax(logits)
        self.assertTrue(math.isclose(sum(shares.values()), 1.0))
        for label in logits:
            self.assertTrue(math.isclose(shares[label], soft(logits)[label], abs_tol=1e-12))
        added = practice_answer.add_up(logits, CLASS_OF)
        self.assertTrue(math.isclose(added["billing"], 2.1 + 2.0 + 1.9))
        self.assertEqual(four(practice_answer.softmax(added)), ["0.9916", "0.0074", "0.0010"], "adding logits up multiplies probabilities")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def merge_logits"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def merge(fine, class_of):", "def show("), segment(text, "def merge(fine, class_of):", "def merge_by_max("), "the practice has the merge of the worked example")
        self.assertEqual(segment(starter, "def show(shares):", "def softmax("), segment(text, "def show(shares):", 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# The student class of every teacher intent.", "# The teacher's logits"), segment(text, "# The student class of every teacher intent.", "# The teacher's probabilities"))


def random_flips():
    """How many of the seeded random teacher outputs get another top class from what shipped."""
    return sum(1 for fine in random_outputs(list(CLASS_OF)) if top(merge(fine, CLASS_OF)) != top(merge_by_max(fine, CLASS_OF)))


def derive_trace():
    """Everything the animation needs, from the real functions: the intents
    with their classes, every ticket with the teacher's nine probabilities
    and the three merged ones both ways, how many tickets get the wrong
    class, the largest gap, the count on seeded random teacher outputs, and
    the practice answer. The animation's JavaScript port must reproduce this
    exactly."""
    tickets = []
    wrong = 0
    gap = 0.0
    for text, values in TICKETS.items():
        fine = fine_of(values)
        added, shipped = merge(fine, CLASS_OF), merge_by_max(fine, CLASS_OF)
        wrong += top(added) != top(shipped)
        gap = max([gap] + [abs(shipped[name] - added[name]) for name in added])
        tickets.append({"text": text, "fine": [f"{value:.2f}" for value in values], "added": four(added), "shipped": four(shipped), "topAdded": top(added), "topShipped": top(shipped)})
    logits = dict(zip(CLASS_OF, practice_answer.LOGITS))
    merged = practice_answer.merge_logits(logits, CLASS_OF)
    flips = random_flips()
    return {
        "classes": CLASSES,
        "intents": [{"name": label, "class": coarse} for label, coarse in CLASS_OF.items()],
        "tickets": tickets,
        "wrong": wrong,
        "gap": f"{gap:.4f}",
        "random": {"runs": RANDOM["runs"], "flips": flips, "percent": f"{100 * flips / RANDOM['runs']:.1f}"},
        "practice": {"logits": four(merged), "shares": four(practice_answer.softmax(merged)), "addedUp": four(practice_answer.softmax(practice_answer.add_up(logits, CLASS_OF)))},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input_and_the_seeded_count(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"classOf": CLASS_OF, "tickets": [{"text": text, "probabilities": values} for text, values in TICKETS.items()],
                                   "logits": practice_answer.LOGITS, "random": {**RANDOM, "flips": random_flips()}})
        self.assertEqual(list(fixture["classOf"]), list(CLASS_OF), "the intents keep their order in the file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["tickets"][0], {"text": "charged twice, and the invoice is wrong", "fine": ["0.22", "0.20", "0.18", "0.30", "0.02", "0.01", "0.04", "0.02", "0.01"],
                                               "added": ["0.6000", "0.3300", "0.0700"], "shipped": ["0.3929", "0.5357", "0.0714"], "topAdded": "billing", "topShipped": "access"})
        self.assertEqual((trace["wrong"], trace["gap"]), (2, "0.2071"))
        self.assertEqual(trace["random"], {"runs": 2000, "flips": 360, "percent": "18.0"})
        self.assertEqual(trace["practice"], {"logits": ["3.1019", "2.4958", "0.9557"], "shares": ["0.6015", "0.3281", "0.0703"], "addedUp": ["0.9916", "0.0074", "0.0010"]})


if __name__ == "__main__":
    unittest.main()
