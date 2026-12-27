"""The measurement of the rule, on a seeded teacher that is asked nine times.

6,000 tickets of four labels, and a teacher that is sure of most of them,
torn between two labels for some, and of a wrong habit for others
(lesson_support.py). All of it is made up. So the numbers below show what
two askings can and cannot see of errors like these, and not how any real
model errs. Every count is made with the lesson's own differing, wrong,
and hidden, and with at_least_wrong of the practice answer."""
import random
import unittest

from lesson_support import MINDS, RUN, teacher
from ask_twice import practice_answer
from ask_twice.solution import differing, hidden, right_as_shipped, wavering, wrong, wrong_at_least

# Measured.
PINS = {
    # the tickets with each right label: billing, refund, access, bug
    "tickets": [2444, 904, 1527, 1125],
    # two askings: the tickets that differ, those with the same label twice, and the two pairs with the most tickets
    "two": [498, 5502, [(("billing", "refund"), 225), (("access", "bug"), 144)]],
    # against the right labels: the wrong labels of the first asking, of the second, the tickets with the same wrong
    # label twice, and the wrong labels among those of the tickets that differ
    "truth": [741, 778, 510, 499],
    # a teacher that errs by chance alone, and one that errs by habit alone: the tickets that differ, the wrong labels
    # of both askings, and the tickets with the same wrong label twice
    "chance": [658, 918, 130],
    "habit": [252, 1708, 727],
    # three, five, and nine askings: the labels that are wrong at the least, and those that are wrong
    "more": {3: [738, 2284], 5: [1344, 3801], 9: [2613, 6871]},
    # over every pair of the nine askings of every teacher: the least number of wrong labels beyond the floor
    "slack": 208,
    # 1,000 samples of 200 tickets: the tickets that differ in the 25th, the 500th, and the 975th sample in order
    "samples": [9, 17, 25],
    # another seed: the tickets that differ, the wrong labels of both askings, the tickets with the same wrong label twice
    "seeds": [453, 1576, 561],
}


def counts(world="main", seed=RUN["seed"]):
    """The tickets that differ between the first two askings, the wrong labels of both, and the tickets with the same wrong label twice."""
    true, asked = teacher(world, seed)
    return [differing(asked[0], asked[1]), wrong(asked[0], true) + wrong(asked[1], true), hidden(asked[0], asked[1], true)]


class Measurements(unittest.TestCase):
    def test_the_seeded_teacher_is_asked_nine_times_about_6000_tickets(self):
        true, asked = teacher()
        self.assertEqual([RUN, len(true), len(asked), sorted(set(len(asking) for asking in asked)), [true.count(label) for label in ("billing", "refund", "access", "bug")], sorted(MINDS)],
                         [{"seed": 14901, "tickets": 6000, "askings": 9}, 6000, 9, [6000], PINS["tickets"], ["chance", "habit", "main"]])
        self.assertTrue(teacher() is teacher() and teacher("main", RUN["seed"] + 1) != teacher() and all(abs(sum(shares) - 1) < 1e-9 for shares in MINDS.values()), "the same seed gives the same teacher")

    def test_two_askings_differ_for_498_tickets_and_the_plan_would_call_917_in_1000_labels_right(self):
        true, asked = teacher()
        first, second = asked[0], asked[1]
        self.assertEqual([differing(first, second), len(true) - differing(first, second), wavering(first, second)[:2], round(right_as_shipped(first, second), 4), round(wrong_at_least(first, second), 4)], PINS["two"] + [0.917, 0.0415],
                         "the teacher gives two labels for 498 of 6,000 tickets, most often billing and refund: read as shipped, 91.7 percent of the labels are right; the floor says that at least 4.15 percent are wrong")

    def test_the_floor_is_4_percent_where_12_point_7_percent_of_the_labels_are_wrong(self):
        true, asked = teacher()
        first, second = asked[0], asked[1]
        in_differing = sum((one != right) + (two != right) for one, two, right in zip(first, second, true) if one != two)
        both = wrong(first, true) + wrong(second, true)
        self.assertEqual([wrong(first, true), wrong(second, true), hidden(first, second, true), in_differing, both, round(both / 12000, 4), 2 * hidden(first, second, true) + in_differing, 2 * hidden(first, second, true),
                          round(wrong(first, true) / 6000, 4), 2 * differing(first, second) - in_differing],
                         PINS["truth"] + [1519, 0.1266, 1519, 1020, 0.1235, 497],
                         "1,519 of the 12,000 labels are wrong, 12.66 percent, where the floor says 4.15: 1,020 of them, two in three, are in the 510 tickets that got the same wrong label twice. Of the 996 labels of the tickets that "
                         "differ, 499 are wrong: half of them, and one more")

    def test_read_as_the_share_of_right_labels_agreement_errs_in_both_directions(self):
        self.assertEqual([counts("chance"), counts("habit")], [PINS["chance"], PINS["habit"]])
        said = {world: round(counts(world)[0] / 6000, 4) for world in ("main", "chance", "habit")}
        true_ = {world: round(counts(world)[1] / 12000, 4) for world in ("main", "chance", "habit")}
        floor = {world: round(counts(world)[0] / 12000, 4) for world in ("main", "chance", "habit")}
        self.assertEqual([said, true_, floor], [{"main": 0.083, "chance": 0.1097, "habit": 0.042}, {"main": 0.1266, "chance": 0.0765, "habit": 0.1423}, {"main": 0.0415, "chance": 0.0548, "habit": 0.021}],
                         "as shipped the labels that differ are the wrong ones: 8.3 percent where 12.66 are wrong. For a teacher that errs by chance alone the same reading says 10.97 percent where 7.65 are wrong, and for one that errs "
                         "by habit alone 4.2 percent where 14.23 are wrong. The floor is under the truth every time")

    def test_more_askings_raise_the_floor_a_little_and_never_to_the_truth(self):
        true, asked = teacher()
        got = {}
        for askings in (3, 5, 9):
            got[askings] = [practice_answer.at_least_wrong([list(asking) for asking in asked[:askings]]), sum(wrong(asking, true) for asking in asked[:askings])]
        self.assertEqual([got, practice_answer.at_least_wrong([list(asked[0]), list(asked[1])]), [round(got[askings][0] / (askings * 6000), 4) for askings in (3, 5, 9)], [round(got[askings][1] / (askings * 6000), 4) for askings in (3, 5, 9)]],
                         [PINS["more"], 498, [0.041, 0.0448, 0.0484], [0.1269, 0.1267, 0.1272]],
                         "with three, five, and nine askings the floor is 4.1, 4.48, and 4.84 percent of the labels, where 12.7 percent are wrong: more askings find the tickets about which the teacher is torn, and none of its habits")

    def test_the_floor_holds_for_every_pair_of_askings_of_every_teacher(self):
        least = None
        for world in MINDS:
            true, asked = teacher(world)
            for one in range(len(asked)):
                for two in range(one + 1, len(asked)):
                    slack = wrong(asked[one], true) + wrong(asked[two], true) - differing(asked[one], asked[two])
                    least = slack if least is None else min(least, slack)
        self.assertEqual(least, PINS["slack"], "over 108 pairs of askings no fewer labels are wrong than tickets differ; the closest pair has 208 wrong labels more than its floor")

    def test_on_200_tickets_the_floor_is_between_2_and_6_percent(self):
        true, asked = teacher()
        rng = random.Random(RUN["seed"] + 5)
        found = []
        for _ in range(1000):
            places = []
            while len(places) < 200:
                place = int(rng.random() * len(true))
                if place not in places:
                    places.append(place)
            found.append(differing([asked[0][place] for place in places], [asked[1][place] for place in places]))
        found.sort()
        self.assertEqual([[found[24], found[499], found[974]], found[24] / 400, found[974] / 400], [PINS["samples"], 0.0225, 0.0625],
                         "on 200 tickets drawn from the 6,000, between 9 and 25 tickets differ in 950 of 1,000 draws: a floor between 2.25 and 6.25 percent, where all 6,000 give 4.15")

    def test_another_seed_tells_the_same_story(self):
        other = counts("main", RUN["seed"] + 1)
        self.assertEqual([other, round(other[1] / 12000, 4), other[0] <= other[1], 2 * other[2] > other[1] / 2], [PINS["seeds"], 0.1313, True, True],
                         "with another seed 453 tickets differ, a floor of 453 in 12,000 labels, where 1,576 labels are wrong, and again more than half of the wrong labels are in tickets with the same label twice")


if __name__ == "__main__":
    unittest.main()
