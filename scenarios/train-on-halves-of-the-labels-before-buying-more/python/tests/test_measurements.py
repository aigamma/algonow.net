"""The measurement behind the lesson, with a student that is really trained.

A seeded world (lesson_support.py): tickets are lists of words, each of four
queues has words of its own, a teacher labels the tickets and is right nine
times in ten, and a small student (a word counter) is trained on those labels
and scored on gold tickets with the true queue. The runs of the lesson are the
runs of one such world. The measurement is 60 more worlds that differ in how
hard the task is. In each, 3,200 labels are bought, the team has 1,000 gold
tickets, and 5,000 other gold tickets stand for the truth that the team cannot
see. The worlds are made up, so the numbers show how the two ways of reading a
curve behave here; they are no promise for another student or another task.
Every number below was produced by running the lesson's own functions."""
import unittest
from collections import Counter

from label_curve import practice_answer
from label_curve.solution import GOLD, LEAST, RUNS, gained_once, gains, percent
from lesson_support import LESSON, experiment, right, train, world, worlds

WORLDS = worlds()
ONCE = [gained_once(one["runs"]) for one in WORLDS]              # what shipped: one run of each
BOTH = [gains(one["runs"])[-1][2] for one in WORLDS]              # the rule: the mean of both halves
LAST = [one["last"] for one in WORLDS]                            # the truth of the last doubling
NEXT = [one["next"] for one in WORLDS]                            # the truth of the next one


def mean(values):
    return sum(values) / len(values)


def off(readings, truth):
    """How far the readings lie from the truth on average, in points; and in
    how many worlds by a point or more."""
    errors = [abs(reading - true) for reading, true in zip(readings, truth)]
    return [round(mean(errors), 3), sum(1 for error in errors if error >= 1)]


class Measurements(unittest.TestCase):
    def test_the_runs_of_the_lesson_are_real_runs_of_a_small_student_in_a_seeded_world(self):
        lesson = experiment(**LESSON)
        self.assertEqual(lesson["runs"], RUNS, "the fifteen runs of the lesson, trained again")
        self.assertEqual([LESSON["seed"], LESSON["bought"], LESSON["gold"], LESSON["truth"], round(lesson["last"], 9), round(lesson["next"], 9)], [10800, 3200, 1000, 5000, 1.44, 1.3],
                         "on 5,000 other gold tickets the last doubling gained 1.44 points and the next one gains 1.3: buying was right")

    def test_the_world_is_seeded_and_the_student_learns_from_a_teacher_that_is_right_nine_times_in_ten(self):
        labeled, tickets, wrong = world(LESSON["seed"], 6400, 6000, LESSON["signal"], LESSON["vocabulary"], LESSON["length"])
        team = tickets[:LESSON["gold"]]
        self.assertEqual([len(labeled), len(tickets), wrong, [right(train(labeled[:count], LESSON["vocabulary"]), team) for count in (8, 40, 400, 3200)]], [6400, 6000, 611, [308, 502, 788, 835]],
                         "611 of the teacher's 6,400 labels are wrong; a student with 8 labels is near chance, and one with 3,200 gets 835 of 1,000 right")
        again = world(LESSON["seed"], 100, 50, LESSON["signal"], LESSON["vocabulary"], LESSON["length"])
        other = world(LESSON["seed"] + 1, 100, 50, LESSON["signal"], LESSON["vocabulary"], LESSON["length"])
        self.assertTrue(again == world(LESSON["seed"], 100, 50, LESSON["signal"], LESSON["vocabulary"], LESSON["length"]) and again != other, "the same seed gives the same world")
        self.assertEqual([len(WORLDS), min(one["runs"][3200][0] for one in WORLDS), max(one["runs"][3200][0] for one in WORLDS), sum(1 for true in LAST if true <= 0), sum(1 for true in NEXT if true <= 0)], [60, 508, 970, 0, 0],
                         "60 worlds, from a student that gets 50.8% right with all labels to one that gets 97.0%; in every one the last doubling and the next truly gain something")

    def test_the_mean_of_both_halves_lies_closer_to_the_truth_than_one_half(self):
        self.assertEqual([off(ONCE, LAST), off(BOTH, LAST)], [[0.835, 18], [0.542, 8]], "one run of each is off by 0.84 points on average and by a point or more in 18 worlds; the mean of both halves by 0.54, and in 8")
        closer = Counter("both" if abs(both - true) < abs(once - true) else "once" if abs(once - true) < abs(both - true) else "same" for once, both, true in zip(ONCE, BOTH, LAST))
        self.assertEqual([closer["both"], closer["once"], closer["same"]], [42, 17, 1], "it is no promise for one world: in 17 of 60 the single run happened to lie closer")
        self.assertEqual([sum(1 for once in ONCE if once <= 0), sum(1 for both in BOTH if both <= 0), round(min(LAST), 2)], [5, 3, 0.37], "one run says no gain at all in 5 worlds and the mean of both halves in 3, where the smallest true gain is 0.37 points")

    def test_at_the_bar_the_two_ways_decide_differently_in_eleven_worlds(self):
        self.assertEqual(sum(1 for once, both in zip(ONCE, BOTH) if (once >= LEAST) != (both >= LEAST)), 11)
        groups = []
        for readings in (ONCE, BOTH):
            buy = [true for reading, true in zip(readings, NEXT) if reading >= LEAST]
            stop = [true for reading, true in zip(readings, NEXT) if reading < LEAST]
            groups.append([len(buy), round(mean(buy), 2), len(stop), round(mean(stop), 2)])
        self.assertEqual(groups, [[41, 1.82, 19, 0.9], [46, 1.8, 14, 0.63]], "where the rule says stop, the next doubling truly gains 0.63 points on average; where what shipped says stop, 0.9")
        worth = [place for place, true in enumerate(NEXT) if true >= 1.0]
        flat = [place for place, true in enumerate(NEXT) if true < 0.5]
        self.assertEqual([len(worth), sum(1 for place in worth if BOTH[place] >= LEAST), sum(1 for place in worth if ONCE[place] >= LEAST), len(flat), sum(1 for place in flat if BOTH[place] >= LEAST), sum(1 for place in flat if ONCE[place] >= LEAST)],
                         [39, 36, 34, 11, 4, 3], "of 39 worlds in which the next doubling truly gains a point, the rule buys in 36 and what shipped in 34; of 11 in which it gains under half a point, the rule still buys in 4")

    def test_the_spread_of_two_halves_is_no_measure_of_the_noise(self):
        spread = [percent(max(one["runs"][1600]) - min(one["runs"][1600])) for one in WORLDS]
        buy = [true for both, apart, true in zip(BOTH, spread, NEXT) if both > apart]
        stop = [true for both, apart, true in zip(BOTH, spread, NEXT) if both <= apart]
        self.assertEqual([len(buy), round(mean(buy), 2), len(stop), round(mean(stop), 2), sum(1 for apart in spread if apart < 0.3), sum(1 for apart in spread if apart > 2)], [41, 1.7, 19, 1.15, 6, 9],
                         "buying only when the gain is more than the two halves lie apart stops 19 purchases whose next doubling truly gains 1.15 points on average: two runs lie 0.3 points apart in one world and over 2 in another, by luck")

    def test_the_last_gain_forecasts_the_next_better_than_a_line_or_a_carried_bend(self):
        steps = [[gain for small, large, gain in gains(one["runs"])] for one in WORLDS]
        line = [mean(gained) for gained in steps]
        bend = [gained[2] * gained[2] / gained[1] for gained in steps]
        self.assertTrue(all(gained[1] > 0 for gained in steps))
        self.assertEqual([off(BOTH, NEXT), off(line, NEXT), off(bend, NEXT), off(ONCE, NEXT)], [[0.662, 13], [0.985, 19], [0.972, 22], [0.909, 20]],
                         "as a forecast of the next doubling, the last gain is off by 0.66 points on average; a straight line over the three doublings by 0.99, and the bend of the curve carried on by 0.97")
        self.assertEqual([round(mean(LAST), 3), round(mean(NEXT), 3), round(sum(NEXT) / sum(LAST), 2), sum(1 for true, later in zip(LAST, NEXT) if later < true), round(mean(BOTH), 2)], [1.834, 1.527, 0.83, 40, 1.95],
                         "the next doubling truly gains 0.83 of the last on average, and less than the last in 40 of 60 worlds, so the last gain is a forecast that leans high")

    def test_a_gold_set_of_1000_tickets_is_a_coarse_ruler(self):
        self.assertEqual([off([one["wide"] for one in WORLDS], LAST), off(BOTH, LAST)], [[0.29, 0], [0.542, 8]], "read on 4,000 gold tickets in place of 1,000, the same doubling is off by 0.29 points on average and never by a point")
        seen = [percent(one["after"] - one["runs"][3200][0]) for one in WORLDS]
        self.assertEqual([sum(1 for gain in seen if gain <= 0), off(seen, NEXT)], [11, [0.875, 22]], "after buying, one run on the team's own 1,000 gold tickets shows no gain or a loss in 11 of 60 worlds, where every one of them truly gained")
        lesson = experiment(**LESSON)
        self.assertEqual([lesson["after"], RUNS[3200][0], round(lesson["next"], 9)], [835, 835, 1.3], "in the world of the lesson the team would see 83.5% again after buying, where the gain on 5,000 other tickets is 1.3 points")

    def test_looking_back_how_many_labels_were_enough_depends_on_the_bar(self):
        counts = []
        for least in (2.0, 1.0):
            found = Counter(practice_answer.enough(one["runs"], least) for one in WORLDS)
            counts.append([found[None], found[400], found[800], found[1600]])
        self.assertEqual(counts, [[26, 18, 8, 8], [41, 5, 8, 6]], "with a bar of 2 points every doubling was worth its price in 26 of 60 worlds, and with a bar of 1 point in 41")
        shrinking = sum(1 for one in WORLDS if [gain for small, large, gain in gains(one["runs"])] == sorted([gain for small, large, gain in gains(one["runs"])], reverse=True))
        self.assertEqual([shrinking, practice_answer.enough(RUNS, 2.0), practice_answer.enough(RUNS, LEAST), GOLD], [30, 1600, None, 1000], "in 30 of 60 worlds each doubling gained less than the one before, as in the lesson; in the others the curve wobbles")


if __name__ == "__main__":
    unittest.main()
