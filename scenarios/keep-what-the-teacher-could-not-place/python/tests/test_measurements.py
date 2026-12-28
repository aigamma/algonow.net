"""The same functions on seeded tickets with the answers of a stand-in teacher.

The tickets, the teacher and the shares are made up (see lesson_support.py).
The counts show what a student does that was never shown tickets of no
queue, what a label of their own gives, and what two other ways give; they do
not say how many such tickets real mail has."""
import collections
import math
import unittest

from lesson_support import NEW, NONE, QUEUES, RUN, best_a_word, measured, tally, world
from other_class import practice_answer, solution, starter


def a_name_inside(answer, queues):
    """A wrong version of the practice variation: the first queue whose name stands somewhere in the answer."""
    for name in queues:
        if name in answer.lower():
            return name
    return solution.OTHER


def by_counter(rows, text):
    """The scores of a student, calculated apart from the lesson files: with a Counter for each label, and the
    share of a word written out."""
    labels = collections.Counter(label for ticket, label in rows)
    words = {label: collections.Counter() for label in labels}
    for ticket, label in rows:
        words[label].update(ticket.split())
    known = len(set().union(*words.values()))
    return {label: math.log(labels[label] / len(rows)) + sum(math.log((words[label][word] + 1) / (sum(words[label].values()) + known)) for word in text.split()) for label in labels}


class SeededWorld(unittest.TestCase):
    def test_the_seeded_teacher_cannot_place_one_ticket_in_seven(self):
        train, serve, new = world()
        got = measured()
        self.assertEqual([len(train), len(serve), len(new), RUN, got["train"], got["no queue"], got["unplaced"], got["unplaced of a queue"], got["queue for no queue"], got["wrong queue"], got["inside"], got["outside"], got["new"], got["most"],
                          sorted({answer for text, kind, answer, untidy in train if answer not in QUEUES}), sorted(QUEUES), sorted(NONE), world() is world()],
                         [3000, 6000, 600, {"seed": 16101, "train": 3000, "serve": 6000, "new": 600, "share": 0.18}, 3000, 538, 458, 0, 80, 98, 4923, 1077, 600, "account", ["N/A", "none", "none of these", "not sure", "other", "unknown"],
                          ["account", "billing", "returns", "shipping"], ["job", "press", "sales", "thanks"], True],
                         "of 3,000 tickets 538 belong to no queue; the teacher says so for 458 of them, in six ways, and names a queue for the 80 others; for 98 tickets of a queue it names another queue; 6,000 tickets are served, 1,077 of no queue")
        self.assertTrue(all(not set(text.split()) & set(NEW) for text, kind, answer, untidy in train) and all(set(text.split()) & set(NEW) for text in new), "the new kind is never among the tickets that the student learns from")

    def test_as_shipped_every_ticket_of_no_queue_goes_to_a_queue(self):
        got = measured()["shipped"]
        self.assertEqual(got, {"inside right": 4847, "inside to other": 0, "outside to other": 0, "outside goes to": {"account": 358, "billing": 216, "returns": 235, "shipping": 268}, "new to other": 0},
                         "the student that was trained without the 458 rows sends all 1,077 tickets of no queue to a queue, and all 600 of the new kind; of the 4,923 tickets of a queue it sends 4,847 to the right one")
        self.assertEqual(sum(got["outside goes to"].values()), 1077)

    def test_with_the_rule_the_student_sends_what_the_teacher_could_not_place_to_a_person(self):
        got = measured()["rule"]
        self.assertEqual(got, {"inside right": 4847, "inside to other": 0, "outside to other": 1041, "outside goes to": {"account": 11, "billing": 8, "other": 1041, "returns": 11, "shipping": 6}, "new to other": 334},
                         "with the 458 rows under a label of their own the student puts 1,041 of the 1,077 tickets of no queue under that label, sends no ticket of a queue there, and is right for the same 4,847; of a kind that it never saw it catches 334 of 600")

    def test_forced_into_the_largest_queue_the_tickets_of_no_queue_all_land_there(self):
        self.assertEqual([measured()["most"], measured()["forced"]], ["account", {"inside right": 4847, "inside to other": 0, "outside to other": 0, "outside goes to": {"account": 1054, "billing": 7, "returns": 10, "shipping": 6}, "new to other": 0}],
                         "a row that the teacher could not place, put into the largest queue, teaches the student to send such tickets there: 1,054 of 1,077")

    def test_a_floor_on_the_best_score_catches_a_new_kind_and_costs_tickets_of_a_queue(self):
        got = measured()["floor"]
        self.assertEqual(got, {0.01: {"inside sent": 49, "outside caught": 1023, "new caught": 597, "inside right of the rest": 4816}, 0.02: {"inside sent": 98, "outside caught": 1072, "new caught": 600, "inside right of the rest": 4783}},
                         "a floor on how well the best label explains a ticket, set so that 49 tickets of a queue in 4,923 fall under it, catches 1,023 of the 1,077 tickets of no queue and 597 of the 600 of a new kind; 31 of the 49 were tickets that the student had right")
        self.assertEqual(4847 - 4816, 31)
        model = solution.trained([("a b", "x"), ("a", "y"), ("b b b", "x")])
        self.assertAlmostEqual(best_a_word(solution, model, "b b"), math.log(50 / 147) / 2, places=12)
        self.assertEqual(tally(solution, model, [("b", "x"), ("a", "x")], ["c", "b"], ["c"]), {"inside right": 1, "inside to other": 0, "outside to other": 0, "outside goes to": {"x": 1, "y": 1}, "new to other": 0})

    def test_the_scores_are_those_of_a_separate_calculation(self):
        train, serve, new = world()
        rows = [(text, solution.placed(answer, list(QUEUES))) for text, kind, answer, untidy in train]
        model = solution.trained(rows)
        checked = 0
        for text in [ticket for ticket, kind in serve[:150]] + list(new[:50]):
            ours, theirs = solution.scores(model, text), by_counter(rows, text)
            self.assertEqual(sorted(ours), sorted(theirs))
            for label in ours:
                self.assertAlmostEqual(ours[label], theirs[label], places=9)
            self.assertEqual(solution.label_of(model, text), max(theirs, key=theirs.get))
            checked += 1
        self.assertEqual(checked, 200)
        seen, counts = model
        known = set()
        for words in counts.values():
            known.update(words)
        for label, words in counts.items():
            self.assertAlmostEqual(sum((words.get(word, 0) + 1) / (sum(words.values()) + len(known)) for word in known), 1.0, places=12, msg="under each label the shares of all known words are 1 together")

    def test_the_practice_variation_on_answers_that_do_not_keep_to_the_form(self):
        got = measured()
        self.assertEqual([got["untidy"], got["practice shipped"], got["practice answer"]],
                         [599, {"queue rows under other": 599, "inside right": 4785, "inside to other": 111, "outside to other": 1077, "outside goes to": {"other": 1077}, "new to other": 33},
                          {"queue rows under other": 76, "inside right": 4846, "inside to other": 0, "outside to other": 1052, "outside goes to": {"account": 9, "billing": 6, "other": 1052, "returns": 7, "shipping": 3}, "new to other": 248}],
                         "599 of 3,000 answers name a queue untidily; as shipped each of these rows lands under the label for what could not be placed, and the student sends 111 tickets of a queue to a person and is right for 62 fewer; with the answer 76 rows "
                         "are left there, those that name two queues, and no ticket of a queue goes to a person")
        self.assertEqual(4847 - 4785, 62)
        train, serve, new = world()
        names = list(QUEUES)
        two = [(kind, untidy) for text, kind, answer, untidy in train if practice_answer.placed(untidy, names) == practice_answer.OTHER and answer in QUEUES]
        self.assertEqual([len(two), sum(1 for kind, untidy in two if a_name_inside(untidy, names) != kind), sorted({untidy.replace(kind, "").split()[0] for kind, untidy in two if not untidy.startswith(kind)})[:2],
                          sum(1 for text, kind, answer, untidy in train if starter.placed(untidy, names) != starter.placed(answer, names)),
                          sum(1 for text, kind, answer, untidy in train if untidy != answer and practice_answer.placed(untidy, names) == answer)], [76, 34, ["account", "billing"], 599, 523],
                         "76 answers name two queues; a version that takes the first name that it finds inside an answer puts 34 of them into the wrong queue; of the 599 untidy answers the answer of the practice variation reads 523 as their queue")

    def test_another_seed_tells_the_same_story(self):
        got = measured(RUN["seed"] + 1)
        self.assertEqual([got["unplaced"], got["outside"], got["shipped"]["outside to other"], sum(got["shipped"]["outside goes to"].values()), got["rule"]["outside to other"], got["rule"]["inside to other"], got["rule"]["inside right"] - got["shipped"]["inside right"],
                          got["rule"]["new to other"], got["floor"][0.01]["new caught"], got["practice shipped"]["inside to other"], got["practice answer"]["inside to other"]], [454, 1100, 0, 1100, 1068, 0, 0, 328, 599, 106, 0])


if __name__ == "__main__":
    unittest.main()
