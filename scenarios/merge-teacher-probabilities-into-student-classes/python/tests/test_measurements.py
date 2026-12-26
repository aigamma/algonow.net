"""Property checks and measurements behind the lesson page.

Seeded random teacher outputs and random students check what must always
hold: a merged probability is the sum over the intents of its class, the
total stays one, merging is the same in one stage or two, and the practice
answer's logits give exactly the merged probabilities. The last group
measures what shipped: how often taking the largest intent of each class
changes the class the student is taught, and by how much it moves the
probabilities. Everything is seeded, so every expectation here is stable."""
import math
import random
import unittest

from lesson_support import by_class, dirichlet, log_sum_exp, random_mapping, random_outputs, soft
from label_merge import practice_answer
from label_merge.solution import CLASS_OF, TICKETS, merge, merge_by_max, top

LABELS = list(CLASS_OF)
UNEVEN = {"a1": "A", "a2": "A", "a3": "A", "a4": "A", "a5": "A", "b": "B", "c": "C"}


def flips(outputs, class_of):
    return sum(1 for fine in outputs if top(merge(fine, class_of)) != top(merge_by_max(fine, class_of)))


class Properties(unittest.TestCase):
    def test_a_merged_probability_is_the_sum_over_its_class_on_seeded_random_outputs(self):
        rng = random.Random(1613)
        for _ in range(300):
            mapping = random_mapping(rng, LABELS)
            fine = dict(zip(LABELS, dirichlet(rng, rng.choice([0.3, 1.0, 3.0]), 9)))
            merged, summed = merge(fine, mapping), by_class(fine, mapping)
            self.assertEqual(list(merged), list(summed))
            for name in merged:
                self.assertTrue(math.isclose(merged[name], summed[name], rel_tol=1e-12, abs_tol=1e-15))
            self.assertTrue(math.isclose(sum(merged.values()), 1.0))
            self.assertTrue(all(0 <= share <= 1 + 1e-12 for share in merged.values()))

    def test_merging_a_mix_of_two_outputs_is_the_mix_of_the_two_merged(self):
        rng = random.Random(1619)
        for _ in range(300):
            mapping = random_mapping(rng, LABELS)
            first, second = dict(zip(LABELS, dirichlet(rng, 1.0, 9))), dict(zip(LABELS, dirichlet(rng, 1.0, 9)))
            weight = rng.random()
            mixed = merge({label: weight * first[label] + (1 - weight) * second[label] for label in LABELS}, mapping)
            for name, share in mixed.items():
                self.assertTrue(math.isclose(share, weight * merge(first, mapping)[name] + (1 - weight) * merge(second, mapping)[name], rel_tol=1e-9, abs_tol=1e-12))

    def test_merging_in_two_stages_is_merging_once_on_seeded_random_students(self):
        rng = random.Random(1621)
        for _ in range(300):
            middle = random_mapping(rng, LABELS)
            last = {name: rng.choice(["x", "y"]) for name in set(middle.values())}
            fine = dict(zip(LABELS, dirichlet(rng, 1.0, 9)))
            twice, once = merge(merge(fine, middle), last), merge(fine, {label: last[middle[label]] for label in LABELS})
            self.assertEqual(sorted(twice), sorted(once))
            for name in once:
                self.assertTrue(math.isclose(twice[name], once[name], rel_tol=1e-9, abs_tol=1e-12))

    def test_what_shipped_is_right_when_every_class_has_one_intent(self):
        rng = random.Random(1627)
        same = {label: label for label in LABELS}
        for _ in range(100):
            fine = dict(zip(LABELS, dirichlet(rng, 1.0, 9)))
            for label in LABELS:
                self.assertTrue(math.isclose(merge_by_max(fine, same)[label], merge(fine, same)[label], rel_tol=1e-9, abs_tol=1e-12))

    def test_merged_logits_give_the_merged_probabilities_on_seeded_random_logits(self):
        rng = random.Random(1637)
        for _ in range(300):
            mapping = random_mapping(rng, LABELS)
            logits = {label: rng.uniform(-6, 6) for label in LABELS}
            merged = practice_answer.merge_logits(logits, mapping)
            wanted = merge(soft(logits), mapping)
            self.assertEqual(list(merged), list(wanted))
            for name in merged:
                self.assertTrue(math.isclose(practice_answer.softmax(merged)[name], wanted[name], abs_tol=1e-9))
                self.assertTrue(math.isclose(merged[name], log_sum_exp([logit for label, logit in logits.items() if mapping[label] == name]), abs_tol=1e-9))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the largest intent of a class from the sum of its intents, on the lesson's tickets and beyond."""

    def test_two_of_the_four_tickets_are_taught_as_the_wrong_class(self):
        wrong = []
        gap = 0.0
        for ticket, values in TICKETS.items():
            fine = dict(zip(CLASS_OF, values))
            added, shipped = merge(fine, CLASS_OF), merge_by_max(fine, CLASS_OF)
            if top(added) != top(shipped):
                wrong.append((ticket, top(added), top(shipped)))
            gap = max([gap] + [abs(added[name] - shipped[name]) for name in added])
        self.assertEqual(wrong, [("charged twice, and the invoice is wrong", "billing", "access"), ("the app freezes and then loses my draft", "bug", "access")])
        self.assertEqual(round(gap, 4), 0.2071)

    def test_the_right_class_can_still_carry_the_wrong_probability(self):
        fine = dict(zip(CLASS_OF, TICKETS["refund for the outage last week"]))
        added, shipped = merge(fine, CLASS_OF), merge_by_max(fine, CLASS_OF)
        self.assertEqual((top(added), top(shipped)), ("billing", "billing"))
        self.assertEqual((round(added["billing"], 2), round(shipped["billing"], 2), round(added["bug"], 2), round(shipped["bug"], 2)), (0.55, 0.69, 0.41, 0.28))

    def test_on_two_thousand_random_teacher_outputs_the_top_class_changes_for_eighteen_percent(self):
        outputs = random_outputs(LABELS)
        self.assertEqual((len(outputs), flips(outputs, CLASS_OF)), (2000, 360))
        gaps = [max(abs(merge(fine, CLASS_OF)[name] - merge_by_max(fine, CLASS_OF)[name]) for name in ("billing", "access", "bug")) for fine in outputs]
        self.assertEqual(round(sum(gaps) / len(gaps), 4), 0.0685)

    def test_flat_teacher_outputs_are_changed_more_often_than_peaked_ones(self):
        self.assertEqual([flips(random_outputs(LABELS, alpha=alpha), CLASS_OF) for alpha in (0.3, 1.0, 2.0)], [185, 360, 457])

    def test_a_class_with_many_intents_loses_the_most(self):
        outputs = random_outputs(list(UNEVEN), seed=1607)
        self.assertEqual(flips(outputs, UNEVEN), 450)
        bias = sum(merge_by_max(fine, UNEVEN)["A"] - merge(fine, UNEVEN)["A"] for fine in outputs) / len(outputs)
        self.assertEqual(round(bias, 4), -0.1606, "the class with five intents gets 16 points less than the teacher gives it, on average")

    def test_a_label_that_is_left_out_takes_its_weight_with_it(self):
        fine = dict(zip(CLASS_OF, [0.20, 0.18, 0.12, 0.30, 0.02, 0.01, 0.04, 0.02, 0.01]))
        fine["other"] = 0.10
        with self.assertRaises(ValueError):
            merge(fine, CLASS_OF)
        kept = sum(share for label, share in fine.items() if label in CLASS_OF)
        self.assertEqual(round(kept, 2), 0.90, "skipping the label would have left a tenth of the weight out")

    def test_a_very_large_logit_is_more_than_the_exponential_can_hold(self):
        logits = dict(zip(CLASS_OF, [1000.0, 999.0, 998.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0]))
        with self.assertRaises(OverflowError):
            practice_answer.merge_logits(logits, CLASS_OF)
        stable = log_sum_exp([1000.0, 999.0, 998.0])
        self.assertEqual(round(stable, 4), 1000.4076, "taking the largest logit out first gives the answer")

    def test_adding_logits_up_multiplies_the_probabilities(self):
        logits = dict(zip(CLASS_OF, practice_answer.LOGITS))
        right = practice_answer.softmax(practice_answer.merge_logits(logits, CLASS_OF))
        added = practice_answer.softmax(practice_answer.add_up(logits, CLASS_OF))
        self.assertEqual((round(right["billing"], 2), round(added["billing"], 2)), (0.60, 0.99))
        shares = soft(logits)
        product = {name: math.prod(share for label, share in shares.items() if CLASS_OF[label] == name) for name in ("billing", "access", "bug")}
        total = sum(product.values())
        for name in product:
            self.assertTrue(math.isclose(added[name], product[name] / total, abs_tol=1e-9), "the softmax of added logits is the product of the probabilities, scaled")


if __name__ == "__main__":
    unittest.main()
