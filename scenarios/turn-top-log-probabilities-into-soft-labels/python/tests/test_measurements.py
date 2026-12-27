"""The measurement of the rule, on the answers of a made-up teacher.

A made-up teacher (lesson_support.py): 5,000 answers to tickets. For each
one the teacher has an opinion, a probability for each of three labels, and
that opinion is spread over four forms of each label; in 193 answers the
teacher does not answer with a label at all. An API hands over the most
likely tokens only, so the opinion has to be made again from 5 of the 15.
What shipped, the rule, and the top token alone are compared with the
opinion that the teacher really has. The shares of this teacher are made up,
so the numbers show how the three ways differ here, and not what any real
model does. Every number below was produced by running the lesson's own
functions."""
import unittest

from lesson_support import RUN, answers, distance, soft_another_way, top_tokens
from logprob_labels.solution import LEAST, as_shipped, held, label_of, soft_label, top_label

LABELS = RUN["labels"]
ROWS = answers()
ANSWERED = [row for row in ROWS if row["answered"]]


def measure(count, least=LEAST):
    """What the three ways give for the `count` most likely tokens."""
    out = {"shipped none": 0, "shipped wrong": 0, "shipped certain": 0, "shipped distance": [], "aside": 0, "aside no answer": 0, "aside answered": 0, "kept no answer": 0,
           "rule wrong": 0, "rule certain": 0, "rule distance": [], "token wrong": 0, "token none": 0}
    for row in ROWS:
        top = top_tokens(row, count)
        got = as_shipped(top, LABELS)
        if got is None:
            out["shipped none"] += 1
        else:
            out["shipped certain"] += max(got.values()) > 0.995
            if row["answered"]:
                out["shipped wrong"] += top_label(got) != row["top"]
                out["shipped distance"].append(distance(got, row["opinion"]))
        probs, share = soft_label(top, LABELS, least)
        if probs is None:
            out["aside"] += 1
            out["aside no answer"] += not row["answered"]
            out["aside answered"] += row["answered"]
        else:
            out["kept no answer"] += not row["answered"]
            out["rule certain"] += max(probs.values()) > 0.995
            if row["answered"]:
                out["rule wrong"] += top_label(probs) != row["top"]
                out["rule distance"].append(distance(probs, row["opinion"]))
        if row["answered"]:
            first = label_of(top[0][0], LABELS)
            out["token none"] += first is None
            out["token wrong"] += first is not None and first != row["top"]
    for key in ("shipped distance", "rule distance"):
        out[key] = round(sum(out[key]) / len(out[key]), 3) if out[key] else None
    return out


FIVE = measure(5)


class Measurements(unittest.TestCase):
    def test_the_teacher_is_5000_seeded_answers_of_which_193_are_no_label(self):
        self.assertEqual([RUN["seed"], len(ROWS), len(ANSWERED), len(ROWS) - len(ANSWERED), {len(row["tokens"]) for row in ROWS}, sum(1 for row in ANSWERED if max(row["opinion"]) >= 0.8), sum(1 for row in ANSWERED if max(row["opinion"]) < 0.6)],
                         [11301, 5000, 4807, 193, {15}, 2846, 1098], "4,807 answers with a label and 193 without; 15 tokens for each; the teacher is sure of its first label in 2,846 answers, and gives it under 0.6 in 1,098")
        self.assertTrue(all(abs(sum(row["opinion"]) - 1) < 1e-9 and abs(sum(chance for token, chance in row["tokens"]) - 1) < 1e-9 and row["top"] == LABELS[row["opinion"].index(max(row["opinion"]))] for row in ROWS), "an opinion adds up to one, and so do the tokens")
        self.assertTrue(all(first[1] >= second[1] for row in ROWS for first, second in zip(row["tokens"], row["tokens"][1:])), "the tokens come the most likely first")
        self.assertTrue(answers() == ROWS and answers(seed=11302) != ROWS, "the same seed gives the same answers")

    def test_as_shipped_600_first_labels_are_wrong_and_3649_answers_look_certain(self):
        self.assertEqual([FIVE["shipped none"], FIVE["shipped wrong"], FIVE["shipped certain"], FIVE["shipped distance"]], [392, 600, 3649, 0.429],
                         "with the 5 most likely tokens, what shipped has no label for 392 answers, names the wrong first label for 600, and gives 3,649 answers a probability of one; its labels lie 0.429 from the teacher's opinion in the mean")

    def test_with_the_rule_98_first_labels_are_wrong_and_every_answer_that_is_no_label_is_set_aside(self):
        self.assertEqual([FIVE["aside"], FIVE["aside no answer"], FIVE["aside answered"], FIVE["kept no answer"], FIVE["rule wrong"], FIVE["rule certain"], FIVE["rule distance"]], [194, 193, 1, 0, 98, 618, 0.118],
                         "the rule sets 194 answers aside: all 193 that are no label, and 1 that is; it names the wrong first label for 98 and lies 0.118 from the opinion in the mean")

    def test_the_top_token_alone_names_the_wrong_label_for_230_answers(self):
        close = [row for row in ANSWERED if sorted(row["opinion"])[-1] - sorted(row["opinion"])[-2] < 0.2]
        self.assertEqual([FIVE["token wrong"], FIVE["token none"], len(close), sum(1 for row in close if label_of(top_tokens(row, 5)[0][0], LABELS) != row["top"])], [230, 0, 796, 213],
                         "the most likely token is a form of the wrong label in 230 of 4,807 answers, 213 of them among the 796 whose two best labels are less than 0.2 apart: a label that is spread over more forms loses to one that is not")

    def test_more_tokens_give_a_closer_soft_label(self):
        rows = []
        for count in (3, 5, 10, 20):
            got = measure(count)
            rows.append([count, got["rule wrong"], got["rule distance"], got["aside"], got["shipped none"], got["shipped wrong"]])
        self.assertEqual(rows, [[3, 151, 0.223, 193, 1476, 268], [5, 98, 0.118, 194, 392, 600], [10, 17, 0.023, 193, 8, 737], [20, 0, 0.0, 193, 0, 744]],
                         "with 3, 5, 10, and 20 tokens the rule names the wrong first label for 151, 98, 17, and 0 answers; what shipped does not get better with more tokens: 268, 600, 737, and 744")

    def test_the_least_share_decides_what_is_set_aside(self):
        rows = []
        for least in (0.0, 0.5, 0.8, 0.9, 0.95, 0.99):
            got = measure(5, least)
            rows.append([least, got["aside"], got["aside no answer"], got["aside answered"], got["kept no answer"]])
        self.assertEqual(rows, [[0.0, 0, 0, 0, 193], [0.5, 193, 193, 0, 0], [0.8, 193, 193, 0, 0], [0.9, 194, 193, 1, 0], [0.95, 440, 193, 247, 0], [0.99, 1231, 193, 1038, 0]],
                         "without a least share all 193 answers that are no label are kept; from 0.5 on all of them are set aside; at 0.95 so are 247 answers that are a label, and at 0.99 1,038")
        shares = sorted(soft_label(top_tokens(row, 5), LABELS, 0.0)[1] for row in ANSWERED)
        others = sorted(soft_label(top_tokens(row, 5), LABELS, 0.0)[1] for row in ROWS if not row["answered"])
        self.assertEqual([round(shares[0], 3), round(others[-1], 3)], [0.898, 0.462], "the labels hold 0.898 or more of what is seen in an answer with a label, and 0.462 or less in one without")
        whole = [sum(1 for row in ANSWERED if sum(held(top_tokens(row, count), LABELS)[0].values()) < LEAST) for count in (5, 10, 20)]
        self.assertEqual(whole, [3170, 354, 0], "a least share of the whole probability, and not of what is seen, would set aside 3,170 answers with a label when 5 tokens are seen, and 354 with 10: the tokens that are seen rarely hold everything")

    def test_a_hard_label_lies_further_from_the_opinion_than_the_soft_label(self):
        hard = [distance({label: 1.0 if label == row["top"] else 0.0 for label in LABELS}, row["opinion"]) for row in ANSWERED]
        ten = measure(10)
        self.assertEqual([round(sum(hard) / len(hard), 3), FIVE["rule distance"], ten["rule distance"], sum(1 for row in ANSWERED if max(row["opinion"]) < 0.6)], [0.458, 0.118, 0.023, 1098],
                         "the right label given as certain lies 0.458 from the teacher's opinion in the mean; the soft label of the rule 0.118 with 5 tokens and 0.023 with 10. In 1,098 answers the teacher gives its first label under 0.6")

    def test_on_the_seeded_answers_the_soft_label_is_the_one_made_another_way(self):
        for count in (5, 10):
            for row in ROWS[::5]:
                top = top_tokens(row, count)
                probs, share = soft_label(top, LABELS, LEAST)
                other, other_share = soft_another_way(top, LABELS, LEAST)
                self.assertEqual(probs is None, other is None)
                self.assertAlmostEqual(share, other_share, places=9)
                if probs is not None:
                    self.assertAlmostEqual(sum(probs.values()), 1.0, places=9)
                    for label in LABELS:
                        self.assertAlmostEqual(probs[label], other[label], places=9)


if __name__ == "__main__":
    unittest.main()
