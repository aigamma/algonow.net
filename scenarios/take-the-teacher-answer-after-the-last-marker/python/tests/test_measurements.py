"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's read with the same label found another
way (lesson_support.py) on thousands of seeded outputs and on texts put
together at random from pieces. The measurement reads 5,000 seeded teacher
outputs of eight kinds with the parser that shipped, with the rule, and with
the practice answer, and pins what the lesson page reports."""
import collections
import random
import unittest

from lesson_support import KINDS, RUN, read_from_the_end, teacher_outputs
from answer_marker import practice_answer
from answer_marker.solution import LABELS, MARKER, OUTPUTS, collect, label_shipped, read

PIECES = ["Answer:", "Answer: ", "answer:", "refund", "Refund.", "exchange", "shipping", "ACCOUNT", "billing", " ", "\n", ".", " or ", "The parcel is late.", "?", "An"]


class Properties(unittest.TestCase):
    def test_texts_put_together_at_random_are_read_as_by_walking_back_from_the_end(self):
        rng = random.Random(6502)
        labels = with_marker = 0
        for _ in range(20_000):
            text = "".join(rng.choice(PIECES) for _ in range(rng.randint(0, 8)))
            got = read(text, LABELS)
            self.assertEqual(got, read_from_the_end(text, LABELS), repr(text))
            self.assertTrue((got[0] is None) != (got[1] is None), "a label or a reason, and never both")
            if got[0] is not None:
                self.assertIn(got[0], LABELS)
                labels += 1
            with_marker += MARKER in text
        self.assertEqual([labels, with_marker], [850, 7_534], "of 20,000 texts, 7,534 hold the marker, and 850 are read as a label")

    def test_whatever_is_kept_is_one_of_the_labels_handed_in(self):
        rng = random.Random(6503)
        for _ in range(2_000):
            some = set(rng.sample(sorted(LABELS) + ["billing", "other"], rng.randint(0, 4)))
            outputs = [(f"x{number}", "".join(rng.choice(PIECES) for _ in range(rng.randint(0, 6)))) for number in range(rng.randint(0, 6))]
            kept, rejected = collect(outputs, some)
            self.assertEqual(len(kept) + len(rejected), len(outputs))
            self.assertTrue(all(label in some for ticket, label in kept))
            self.assertTrue(all(reason in ("no marker", "not a label") for ticket, reason in rejected))
            self.assertEqual([ticket for ticket, label in kept], [ticket for ticket, output in outputs if read(output, some)[0] is not None], "in the order of the outputs")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.outputs = teacher_outputs(LABELS)

    def test_the_outputs_are_5000_of_eight_kinds(self):
        self.assertEqual(RUN, {"seed": 6501, "outputs": 5000})
        self.assertEqual(sum(share for kind, share in KINDS), 100)
        kinds = collections.Counter(kind for ticket, output, kind, meant in self.outputs)
        self.assertEqual(dict(kinds), {"plain": 3434, "capitals or a full stop": 366, "marker in the reasoning": 405, "no marker": 191, "another word": 148,
                                       "two labels": 139, "nothing after the marker": 110, "a note below": 207})
        self.assertEqual(sum(1 for ticket, output, kind, meant in self.outputs if meant is not None), 4_412, "4,412 outputs hold a decision of the teacher, and 588 do not")
        self.assertEqual(teacher_outputs(LABELS)[:3], self.outputs[:3], "the same seed gives the same outputs")

    def test_what_shipped_writes_464_different_labels_into_the_training_file(self):
        shipped = [label_shipped(output) for ticket, output, kind, meant in self.outputs]
        self.assertEqual([len(set(shipped)), sum(1 for label in shipped if label in LABELS)], [464, 3_434])
        right = collections.Counter(kind for label, (ticket, output, kind, meant) in zip(shipped, self.outputs) if label == meant)
        self.assertEqual(dict(right), {"plain": 3434}, "only the plain outputs get the label that the teacher meant")
        self.assertEqual(sum(1 for label, (ticket, output, kind, meant) in zip(shipped, self.outputs) if label in LABELS and label != meant), 0, "a wrong label that is one of the four does not occur")
        self.assertEqual(sum(1 for label, (ticket, output, kind, meant) in zip(shipped, self.outputs) if meant is None), 588, "and the 588 outputs without a decision are examples too")

    def test_the_rule_keeps_4205_examples_and_every_one_has_the_label_that_was_meant(self):
        kept = wrong = 0
        reasons = collections.Counter()
        lost = collections.Counter()
        for ticket, output, kind, meant in self.outputs:
            label, reason = read(output, LABELS)
            self.assertEqual((label, reason), read_from_the_end(output, LABELS), ticket)
            if label is None:
                reasons[reason] += 1
                if meant is not None:
                    lost[kind] += 1
            else:
                kept += 1
                wrong += label != meant
        self.assertEqual([kept, wrong, dict(reasons)], [4_205, 0, {"not a label": 604, "no marker": 191}])
        self.assertEqual(dict(lost), {"a note below": 207}, "the outputs with a note under the answer hold a decision and are set aside")

    def test_the_practice_answer_keeps_the_207_outputs_with_a_note_below(self):
        kept = wrong = 0
        reasons = collections.Counter()
        for ticket, output, kind, meant in self.outputs:
            label, reason = practice_answer.read(output, LABELS)
            if label is None:
                reasons[reason] += 1
                self.assertIsNone(meant, ticket)
            else:
                kept += 1
                wrong += label != meant
        self.assertEqual([kept, wrong, dict(reasons)], [4_412, 0, {"not a label": 397, "no marker": 191}], "every output with a decision is kept, and no other")

    def test_the_twelve_outputs_of_the_lesson_in_numbers(self):
        shipped = [label_shipped(output) for ticket, output in OUTPUTS]
        kept, rejected = collect(OUTPUTS, LABELS)
        self.assertEqual([len(set(shipped)), sum(1 for label in shipped if label in LABELS), len(kept), len(rejected)], [11, 5, 9, 3])
        self.assertEqual(sum(1 for (ticket, label), old in zip(kept, [shipped[place] for place in (0, 1, 2, 3, 4, 5, 7, 10, 11)]) if label != old), 4, "four of the nine kept examples had another label as shipped")


if __name__ == "__main__":
    unittest.main()
