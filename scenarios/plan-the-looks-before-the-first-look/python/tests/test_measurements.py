"""The measurement of the rule, on two thousand seeded evaluations.

Each evaluation has 500 tickets that both prompts answer, and is looked at
up to twenty times (lesson_support.py). Where the two prompts are equally
good, every difference that is called is a false alarm. All of it is made
up. So the numbers below show what looking again and again does to chance
like this, and not how any real pair of prompts behaves. Every stop is
found with the lesson's own first_beyond and bound_for, and with bounds of
the practice answer."""
import unittest

from lesson_support import RUN, WORLDS, evaluations, tallies
from planned_looks import practice_answer
from planned_looks.solution import ALARM, bound_for, first_beyond

# Measured. Of 2,000 evaluations: those that are stopped, those stopped for prompt B, those stopped for prompt A, and
# the tickets that all 2,000 use.
PINS = {
    # equal prompts, ten looks: the bound for one look at every look (as shipped), a shared bound (the rule), shares
    # that grow with the number of the look (the practice variation), one look at the end, and the bound 2.555
    "equal": {"one": [366, 178, 188, 885400], "shared": [49, 27, 22, 986350], "growing": [41, 21, 20, 991950], "last": [93, 50, 43, 1000000], "constant": [94, 48, 46, 972550]},
    # prompt B better by 5 points, ten looks
    "five": {"one": [1192, 1165, 27, 688050], "shared": [444, 442, 2, 914350], "growing": [525, 525, 0, 921600], "last": [862, 862, 0, 1000000], "constant": [644, 638, 6, 865500]},
    # prompt B better by 10 points, ten looks
    "ten": {"one": [1949, 1946, 3, 357250], "shared": [1706, 1705, 1, 599000], "growing": [1769, 1769, 0, 618800], "last": [1921, 1921, 0, 1000000], "constant": [1809, 1808, 1, 525300]},
    # equal prompts: the evaluations that are stopped with 1, 2, 4, 5, 10, and 20 looks, as shipped and with the rule
    "looks": {"one": [93, 148, 243, 282, 366, 468], "shared": [93, 76, 68, 55, 49, 26]},
    # equal prompts, as shipped: at which of the ten looks the evaluations are stopped
    "when": [92, 64, 52, 38, 26, 31, 14, 25, 14, 10],
    # another seed, ten looks: equal prompts as shipped and with the rule, and prompt B better by 5 points as shipped
    "seeds": [[394, 214, 180, 881550], [47, 24, 23, 986450], [1172, 1152, 20, 689000]],
}


def tally(world, looks, plan, seed=RUN["seed"]):
    """How many evaluations a plan stops, for which prompt, and the tickets that all of them use."""
    stopped = for_b = for_a = used = 0
    for run in evaluations(world, looks, seed):
        if plan == "one":
            found = first_beyond(run, bound_for(1, ALARM))
        elif plan == "shared":
            found = first_beyond(run, bound_for(looks, ALARM))
        elif plan == "growing":
            found = practice_answer.first_beyond(run, practice_answer.bounds(looks, ALARM))
        elif plan == "last":
            found = first_beyond(run[-1:], bound_for(1, ALARM))
        else:
            found = first_beyond(run, 2.555)
        if found is not None:
            stopped += 1
            for_b += 1 if found[2] > 0 else 0
            for_a += 1 if found[2] < 0 else 0
        used += run[-1][0] if found is None or plan == "last" else found[1]
    return [stopped, for_b, for_a, used]


class Measurements(unittest.TestCase):
    def test_the_seeded_evaluations_are_2000_runs_of_500_tickets_with_up_to_twenty_looks(self):
        equal = tallies("equal")
        self.assertEqual([RUN, WORLDS, len(equal), sorted(set(len(tally_) for tally_ in equal)), [look[0] for look in equal[0]][:3], equal[0][-1][0], [len(evaluations("equal", looks)[0]) for looks in (1, 2, 4, 5, 10, 20)],
                          evaluations("equal", 10)[0][-1] == equal[0][-1], evaluations("equal", 1)[0] == [equal[0][-1]], [look[0] for look in evaluations("equal", 10)[0]]],
                         [{"seed": 15101, "runs": 2000, "tickets": 500, "finest": 20}, {"equal": (0.70, 0.70), "five": (0.70, 0.75), "ten": (0.70, 0.80)}, 2000, [20], [25, 50, 75], 500, [1, 2, 4, 5, 10, 20], True, True,
                          [50, 100, 150, 200, 250, 300, 350, 400, 450, 500]])
        self.assertTrue(tallies("equal") is tallies("equal") and tallies("equal", RUN["seed"] + 1) != equal, "the same seed gives the same evaluations")

    def test_stopping_at_the_first_look_beyond_1_96_calls_a_difference_in_366_of_2000_evaluations_of_equal_prompts(self):
        self.assertEqual([tally("equal", 10, "one"), tally("equal", 10, "last")], [PINS["equal"]["one"], PINS["equal"]["last"]],
                         "the two prompts are equally good, and with ten looks 366 of 2,000 evaluations are stopped with a winner: 18.3 percent, where one look at the end calls a difference in 93, 4.65 percent, near the 5 percent "
                         "that the bound 1.96 stands for")

    def test_with_a_shared_bound_49_of_2000_evaluations_of_equal_prompts_are_stopped(self):
        self.assertEqual([tally("equal", 10, "shared"), tally("equal", 10, "constant"), round(bound_for(10, ALARM), 3)], [PINS["equal"]["shared"], PINS["equal"]["constant"], 2.807],
                         "with the bound 2.81 at each of ten looks, 49 of 2,000 evaluations of equal prompts are stopped, 2.45 percent: under the 5 percent that was planned, because the looks are of the same tickets and their "
                         "false alarms overlap. The one bound for all ten looks that gives 94, near 5 percent, is 2.555")

    def test_every_look_more_adds_false_alarms_as_shipped_and_none_with_the_rule(self):
        got = {"one": [], "shared": []}
        for looks in (1, 2, 4, 5, 10, 20):
            for plan in got:
                got[plan].append(tally("equal", looks, plan)[0])
        when = [0] * 10
        for run in evaluations("equal", 10):
            found = first_beyond(run, bound_for(1, ALARM))
            if found is not None:
                when[found[0] - 1] += 1
        self.assertEqual([got, when, sum(when)], [PINS["looks"], PINS["when"], 366],
                         "as shipped 93 evaluations of equal prompts are stopped with one look, 148 with two, 282 with five, 366 with ten, and 468 with twenty; with the rule it is 93, 76, 55, 49, and 26. Of the 366, 92 are stopped "
                         "at the first look, and every later look adds some")

    def test_when_prompt_b_is_better_by_5_points_the_shared_bound_finds_it_half_as_often_as_one_look_at_the_end(self):
        self.assertEqual([tally("five", 10, plan) for plan in ("one", "shared", "last", "constant")], [PINS["five"][plan] for plan in ("one", "shared", "last", "constant")],
                         "prompt B is better by 5 points. One look at the end finds it in 862 of 2,000 evaluations and the shared bound in 444: the price of ten looks. As shipped 1,192 are stopped, 27 of them for prompt A, "
                         "the worse one")

    def test_when_prompt_b_is_better_by_10_points_looking_early_saves_two_fifths_of_the_tickets(self):
        self.assertEqual([tally("ten", 10, plan) for plan in ("shared", "last", "one")], [PINS["ten"][plan] for plan in ("shared", "last", "one")],
                         "prompt B is better by 10 points. With the shared bound 1,706 of 2,000 evaluations are stopped, after 299.5 tickets on average where one look at the end uses 500 and finds it in 1,921")

    def test_shares_that_grow_with_the_number_of_the_look_find_more_than_equal_shares(self):
        self.assertEqual([tally(world, 10, "growing") for world in ("equal", "five", "ten")], [PINS[world]["growing"] for world in ("equal", "five", "ten")],
                         "with shares in proportion to the number of the look, 41 of 2,000 evaluations of equal prompts are stopped, and a difference of 5 points is found in 525 where equal shares find it in 444")

    def test_another_seed_tells_the_same_story(self):
        seed = RUN["seed"] + 1
        self.assertEqual([tally("equal", 10, "one", seed), tally("equal", 10, "shared", seed), tally("five", 10, "one", seed)], PINS["seeds"])


if __name__ == "__main__":
    unittest.main()
