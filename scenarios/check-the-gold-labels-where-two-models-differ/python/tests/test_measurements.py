"""The measurement of the rule, on seeded test sets.

2,000 seeded tickets with a true label, a gold label that the old model
proposed and a person in a hurry kept or changed, and the answers of an
old and a new model (lesson_support.py). All of it is made up. So the
numbers below show what each way of checking labels does with one such
test set, and not how good any real model or annotator is. Every number
was produced by running the lesson's own functions; the other lists of
cases to check are in lesson_support.py."""
import random
import unittest

from lesson_support import LABELS, RUN, independent, off_gold, sometimes_wrong, world
from gold_audit import practice_answer, starter
from gold_audit.solution import checked, differing, score


# Measured, for the practice answer: what a check of its list gives, the cases on which the models agree, the
# sample, the wrong labels that it finds, the cases that nobody looked at, the wrong labels among them, and the estimate.
PRACTICE = [[918, 135, 34, 1696, 1768, 14, 14], 1624, 542, 20, 1082, 34, 40]


def after(gold, cases, person, old, new, truth):
    """What a check of `cases` gives: how many a person looked at, how many labels changed, how many wrong labels are
    left, the two scores, and by how much each is over the true one."""
    fixed, changed = checked(gold, cases, person)
    return [len(cases), len(changed), sum(1 for case in gold if fixed[case] != truth[case]), score(old, fixed), score(new, fixed), score(old, fixed) - score(old, truth), score(new, fixed) - score(new, truth)]


class Measurements(unittest.TestCase):
    def test_the_test_set_is_2000_seeded_cases_with_169_wrong_gold_labels(self):
        truth, gold, old, new = world()
        wrong = [case for case in gold if gold[case] != truth[case]]
        self.assertEqual([RUN, len(gold), next(iter(gold.items())), len(wrong), sum(1 for case in wrong if gold[case] == old[case]), score(old, truth), score(new, truth), sorted(set(gold.values())) == sorted(LABELS)],
                         [{"seed": 13901, "cases": 2000, "old_right": 0.84, "caught": 0.5, "slip": 0.01, "new_right": 0.89, "shared": 0.25}, 2000, ("k0001", "refund"), 169, 155, 1682, 1754, True],
                         "2,000 cases; 169 gold labels are wrong, and 155 of them are the answer of the old model; in truth the old model is right for 1,682 and the new one for 1,754")
        self.assertTrue(world() is world() and world(RUN["seed"] + 1)[1] != gold, "the same seed gives the same test set")

    def test_as_shipped_the_old_model_looks_153_cases_ahead_when_it_is_72_behind(self):
        truth, gold, old, new = world()
        self.assertEqual([score(old, gold), score(new, gold), score(new, gold) - score(old, gold), score(new, truth) - score(old, truth)], [1823, 1670, -153, 72],
                         "on the gold labels as they are the old model has 1,823 and the new one 1,670; in truth the new one is 72 cases ahead")

    def test_with_the_rule_a_person_looks_at_376_cases_and_the_difference_is_the_true_one(self):
        truth, gold, old, new = world()
        got = after(gold, differing(old, new), truth, old, new, truth)
        self.assertEqual([got, got[4] - got[3], starter.to_check(old, new) == differing(old, new)], [[376, 115, 54, 1710, 1782, 28, 28], 72, True],
                         "a person looks at 376 of 2,000 cases and changes 115 labels; then the old model has 1,710 and the new one 1,782: 72 apart, as in truth; 54 wrong labels are left, and each score is 28 too high")

    def test_other_lists_of_cases_to_check(self):
        truth, gold, old, new = world()
        self.assertEqual([after(gold, off_gold(gold, old, new), truth, old, new, truth), after(gold, off_gold(gold, new), truth, old, new, truth), after(gold, off_gold(gold, old), truth, old, new, truth), after(gold, list(gold), truth, old, new, truth)],
                         [[437, 128, 41, 1723, 1795, 41, 41], [330, 128, 41, 1723, 1795, 41, 41], [177, 14, 155, 1837, 1683, 155, -71], [2000, 169, 0, 1682, 1754, 0, 0]],
                         "the cases where either model and the gold label differ: 437 to look at, and each score 41 too high; only where the old model and the gold label differ: 177, and the old model looks even further ahead; every label: 2,000, and the truth")

    def test_in_200_seeded_test_sets_the_rule_always_gives_the_true_difference(self):
        ahead, exact, looked, other = [0, 0, 0], 0, [], 0
        for trial in range(200):
            truth, gold, old, new = world(14000 + trial)
            cases = differing(old, new)
            fixed, changed = checked(gold, cases, truth)
            ahead[0] += 1 if score(new, gold) > score(old, gold) else 0
            ahead[1] += 1 if score(new, fixed) > score(old, fixed) else 0
            ahead[2] += 1 if score(new, truth) > score(old, truth) else 0
            exact += 1 if score(new, fixed) - score(old, fixed) == score(new, truth) - score(old, truth) else 0
            looked.append(len(cases))
            only, moved = checked(gold, off_gold(gold, new), truth)
            other += 1 if score(new, only) - score(old, only) != score(new, truth) - score(old, truth) else 0
        self.assertEqual([ahead, exact, min(looked), max(looked), round(sum(looked) / 200), other], [[0, 200, 200], 200, 315, 401, 358, 49],
                         "in 200 seeded test sets the new model is the better one every time; as shipped it is ahead in none, and with the rule in all 200, with the true difference each time, for 315 to 401 cases to look at. "
                         "A check of only the cases where the new model and the gold label differ gives another difference than the true one in 49")

    def test_a_person_who_is_sometimes_wrong_moves_the_difference_and_not_the_winner(self):
        truth, gold, old, new = world()
        cases = differing(old, new)
        got = []
        for rate in (0.02, 0.05, 0.10):
            off = []
            for trial in range(200):
                fixed, changed = checked(gold, cases, sometimes_wrong(truth, rate, 15000 + trial))
                off.append(score(new, fixed) - score(old, fixed) - 72)
            got.append([min(off), max(off), round(sum(off) / 200, 2), sum(1 for value in off if 72 + value > 0)])
        self.assertEqual(got, [[-11, 9, -1.44, 200], [-19, 10, -4.32, 200], [-27, 13, -8.92, 200]],
                         "with a person who is wrong about 5 cases in 100, the difference is off by 19 at the most where the true one is 72, and the new model stays ahead in 200 of 200 runs")

    def test_gold_labels_made_without_either_model_rank_the_models_right_as_they_are(self):
        right, off = 0, []
        for trial in range(200):
            truth, gold, old, new = independent(16000 + trial)
            right += 1 if (score(new, gold) > score(old, gold)) == (score(new, truth) > score(old, truth)) else 0
            off.append(score(new, gold) - score(old, gold) - (score(new, truth) - score(old, truth)))
        truth, gold, old, new = independent(16000)
        self.assertEqual([sum(1 for case in gold if gold[case] != truth[case]), score(old, gold), score(new, gold), score(old, truth), score(new, truth), right, min(off), max(off)], [152, 1565, 1671, 1684, 1809, 200, -33, 7],
                         "with 152 wrong gold labels that have nothing to do with either model, both scores are too low, 1,565 and 1,671 for 1,684 and 1,809, and the better model is ahead in 200 of 200 test sets")

    def test_the_sample_of_the_practice_variation_estimates_what_is_left(self):
        truth, gold, old, new = world()
        cases, apart = practice_answer.to_check(old, new), set(differing(old, new))
        sampled = [case for case in cases if case not in apart]
        rest = [case for case in gold if case not in set(cases)]
        found = sum(1 for case in sampled if gold[case] != truth[case])
        self.assertEqual([after(gold, cases, truth, old, new, truth), len(gold) - len(apart), len(sampled), found, len(rest), sum(1 for case in rest if gold[case] != truth[case]), round(found * len(rest) / len(sampled))],
                         PRACTICE, "of the 1,624 cases on which the models agree, the sample is 542; it finds 20 wrong labels, which says about 40 among the 1,082 that nobody looked at, where there are 34")

    def test_other_seeded_test_sets_tell_the_same_story(self):
        got = []
        for seed in (13902, 13903):
            truth, gold, old, new = world(seed)
            got.append([score(old, gold), score(new, gold), score(new, truth) - score(old, truth)] + after(gold, differing(old, new), truth, old, new, truth))
        self.assertEqual(got, [[1822, 1694, 124, 360, 130, 56, 1694, 1818, 22, 22], [1808, 1691, 116, 362, 124, 67, 1686, 1802, 35, 35]])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded input."""

    def test_after_a_check_of_the_differing_cases_the_difference_is_always_the_true_one(self):
        rng = random.Random(1391)
        for round_ in range(300):
            size = 1 + int(rng.random() * 40)
            truth, gold, old, new = {}, {}, {}, {}
            for number in range(size):
                case = f"n{number}"
                truth[case], gold[case], old[case], new[case] = (LABELS[int(rng.random() * 3)] for _ in range(4))
            fixed, changed = checked(gold, differing(old, new), truth)
            self.assertEqual(score(new, fixed) - score(old, fixed), score(new, truth) - score(old, truth), f"round {round_}")
            self.assertEqual(score(old, fixed) - score(old, truth), score(new, fixed) - score(new, truth), f"each score is off by the same number, round {round_}")
            self.assertTrue(all(old[case] == new[case] for case in gold if fixed[case] != truth[case]), "a wrong label is left only where the models agree")

    def test_score_differing_and_checked_against_counts_made_with_sets(self):
        rng = random.Random(1392)
        for round_ in range(300):
            size = int(rng.random() * 30)
            names = [f"n{number}" for number in range(size)]
            gold = dict((case, LABELS[int(rng.random() * 3)]) for case in names)
            old = dict((case, LABELS[int(rng.random() * 3)]) for case in names)
            new = dict((case, LABELS[int(rng.random() * 3)]) for case in names)
            person = dict((case, LABELS[int(rng.random() * 3)]) for case in names)
            listed = [case for case in names if rng.random() < 0.5]
            fixed, changed = checked(gold, listed, person)
            self.assertEqual([score(old, gold), differing(old, new), changed, fixed], [len(set(old.items()) & set(gold.items())), [case for case in names if (case, old[case]) not in set(new.items())],
                                                                                    [case for case in listed if person[case] != gold[case]], dict((case, person[case] if case in listed else gold[case]) for case in names)], f"round {round_}")

    def test_the_practice_answer_takes_a_third_of_the_cases_on_which_the_models_agree(self):
        for seed in range(14000, 14060):
            truth, gold, old, new = world(seed)
            cases = practice_answer.to_check(old, new)
            apart = differing(old, new)
            same = [case for case in gold if old[case] == new[case]]
            self.assertEqual([sorted(cases), len(cases), cases == sorted(cases)], [sorted(apart + same[::3]), len(set(cases)), True], f"seed {seed}")


if __name__ == "__main__":
    unittest.main()
