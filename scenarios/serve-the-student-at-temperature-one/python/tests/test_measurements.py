"""The measurement of the rule, on a seeded student.

A seeded world (lesson_support.py): tickets with four features and one of
three labels, a teacher that is right about 81.5 percent of them, and a
student that was trained on 600 tickets to give the shares of the teacher
at a temperature of 4. The student is then served on 2,000 other tickets
with the lesson's own softmax, at a temperature of 4, of 2, and of 1, and
answers alone when it is at least 0.90 sure. The world is made up: its
weights, its tickets, the size of the student. So the numbers below show
how the serving temperatures differ here, and not what any real student
will do. Every number was produced by running the lesson's own functions."""
import statistics
import unittest

from lesson_support import PAGE, RUN, calibration_error, scores_of, world
from serving_temperature.solution import LABELS, LEAST, SCORES, TRAINED_AT, answer, softmax


def served(temperature, seed=RUN["seed"]):
    """The student of a seed on its 2,000 tickets at one temperature: for every ticket the label, how sure the
    student is, and whether the label is right."""
    teacher, student, held = world(seed)
    labels, sures, rights = [], [], []
    for features, gold in held:
        label, sure, alone = answer(softmax(scores_of(student, features), temperature), LEAST)
        labels.append(label)
        sures.append(sure)
        rights.append(1 if LABELS.index(label) == gold else 0)
    return labels, sures, rights


def summary(temperature, seed=RUN["seed"]):
    """Accuracy, mean confidence, calibration error, how many tickets are answered alone, and how many of those
    are right in percent (None when there is none)."""
    labels, sures, rights = served(temperature, seed)
    alone = [right for sure, right in zip(sures, rights) if sure >= LEAST]
    return [round(statistics.mean(rights), 4), round(statistics.mean(sures), 4), round(calibration_error(sures, rights), 4), len(alone), round(100 * statistics.mean(alone), 1) if alone else None]


class Measurements(unittest.TestCase):
    def test_the_world_is_a_seeded_teacher_and_a_student_distilled_at_a_temperature_of_4(self):
        teacher, student, held = world()
        right = statistics.mean(1 if softmax(scores_of(teacher, features)).index(max(softmax(scores_of(teacher, features)))) == gold else 0 for features, gold in held)
        gap = max(max(abs(mine - theirs) for mine, theirs in zip(softmax(scores_of(student, features)), softmax(scores_of(teacher, features)))) for features, gold in held)
        self.assertEqual([RUN["seed"], RUN["train"], len(held), RUN["trained_at"], TRAINED_AT, round(right, 4), gap < 0.00001, [sorted(gold for features, gold in held).count(label) for label in range(3)]],
                         [11901, 600, 2000, 4.0, 4.0, 0.815, True, [696, 706, 598]], "served with a plain softmax the student gives the shares of the teacher, to five decimals, on every ticket")
        self.assertEqual([[round(value, 1) + 0.0 for value in scores_of(student, held[place][0])] for place in PAGE], list(SCORES.values()))

    def test_the_label_and_so_the_accuracy_are_the_same_at_every_temperature(self):
        plain, halfway, trained = served(1.0), served(2.0), served(TRAINED_AT)
        self.assertEqual([plain[0] == trained[0], plain[0] == halfway[0], round(statistics.mean(plain[2]), 4), round(statistics.mean(trained[2]), 4)], [True, True, 0.815, 0.815], "all 2,000 labels are the same, so accuracy cannot show the mistake")

    def test_as_shipped_no_ticket_of_2000_is_answered_alone(self):
        labels, sures, rights = served(TRAINED_AT)
        self.assertEqual([summary(TRAINED_AT), round(max(sures), 4), sum(1 for sure in sures if sure >= LEAST)], [[0.815, 0.5465, 0.2685, 0, None], 0.8628, 0], "the surest of 2,000 tickets is 0.863 sure: under the threshold. The student is right 81.5 percent of the time and says 54.7")

    def test_with_the_rule_930_tickets_are_answered_alone_and_974_in_1000_of_them_are_right(self):
        self.assertEqual(summary(1.0), [0.815, 0.8219, 0.0194, 930, 97.4], "46.5 percent of the tickets are answered alone, and the confidence is 82.2 percent where the accuracy is 81.5")

    def test_a_temperature_of_2_at_serving_is_wrong_by_less(self):
        self.assertEqual(summary(2.0), [0.815, 0.6907, 0.1243, 270, 99.6], "at a temperature of 2, 270 tickets are answered alone, where 930 could be")

    def test_a_threshold_moved_to_the_softened_shares_gets_most_of_the_tickets_back(self):
        plain, trained = served(1.0), served(TRAINED_AT)
        order = sorted(range(len(trained[1])), key=lambda place: -trained[1][place])
        through = order[:930]
        self.assertEqual([round(trained[1][through[-1]], 4), trained[1][through[-1]] > trained[1][order[930]], round(100 * statistics.mean(trained[2][place] for place in through), 1), sum(1 for place in through if plain[1][place] >= LEAST)], [0.5392, True, 96.1, 856],
                         "with the threshold at 0.5392 on the softened shares, 930 tickets are answered alone again: 96.1 percent of them right, where the rule has 97.4, and 856 of them the same tickets")

    def test_the_large_model_is_asked_for_every_ticket_as_shipped_and_for_535_in_1000_with_the_rule(self):
        self.assertEqual([2000 - summary(TRAINED_AT)[3], 2000 - summary(1.0)[3], round(100 * (2000 - summary(1.0)[3]) / 2000, 1)], [2000, 1070, 53.5])

    def test_a_second_seed_shows_the_same(self):
        self.assertEqual([summary(1.0, 11902), summary(TRAINED_AT, 11902), round(max(served(TRAINED_AT, 11902)[1]), 4)], [[0.8145, 0.8329, 0.0213, 983, 95.4], [0.8145, 0.5564, 0.2581, 0, None], 0.8696])


if __name__ == "__main__":
    unittest.main()
