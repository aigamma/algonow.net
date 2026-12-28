"""The functions of the worked example on seeded traffic, and the files that
the lesson page and its animation read.

lesson_support.py says how the traffic is made: 20,000 prompts, each with a
margin of the student, on which the student agrees with the teacher more
often when its margin is large. The labels are bought 400 times with the
chances of the lesson, each time with other draws. A way of counting is
measured by the mean of its share over the draws, by the spread of the share
(its standard deviation), and by how far the worst draw lies from the share
of all the traffic. Each measured number is held against a second way to it:
a sum over the three chances, or the formula for the spread."""
import collections
import json
import math
import random
import unittest

import trace_support
from lesson_support import FIXTURES, RUN, as_tight_as, even_spread, labels, measured, seeds, steep, traffic
from pick_weights import practice_answer, starter
from pick_weights.solution import PROMPTS, SEED, chance_of, picked, plain, share, weighted


def by_chance(prompts):
    """For each chance, largest first: how many prompts have it, and on how many of them the student agrees."""
    found = collections.defaultdict(lambda: [0, 0])
    for prompt in prompts:
        found[chance_of(prompt[1])][0] += 1
        found[chance_of(prompt[1])][1] += prompt[-1]
    return [[chance, *found[chance]] for chance in sorted(found, reverse=True)]


class TheTraffic(unittest.TestCase):
    def test_the_traffic_has_20000_prompts_and_the_student_agrees_more_often_when_its_margin_is_large(self):
        prompts = traffic()
        self.assertEqual([len(prompts), plain(prompts), by_chance(prompts), [round(agreed / size, 4) for chance, size, agreed in by_chance(prompts)], all(0 < margin < 1 for number, margin, agrees in prompts), [number for number, margin, agrees in prompts[:3]]],
                         [20000, (14315, 20000), [[1.0, 2109, 861], [0.5, 5262, 3051], [0.25, 12629, 10403]], [0.4083, 0.5798, 0.8237], True, [0, 1, 2]],
                         "the student agrees with the teacher on 14,315 of 20,000 prompts, 71.6%: on 40.8% of the 2,109 prompts with a chance of 1, on 58.0% of the 5,262 with a chance of one half, and on 82.4% of the 12,629 with a chance of one in four")

    def test_the_traffic_is_the_same_every_time_and_another_seed_gives_another(self):
        traffic.cache_clear()
        first = traffic()
        traffic.cache_clear()
        self.assertEqual(first, traffic())
        self.assertNotEqual(first[:20], traffic(17302)[:20])
        self.assertEqual([len(set(seeds(RUN["seed"], "labels"))), len(set(seeds(RUN["seed"], "labels")) & set(seeds(RUN["seed"], "even"))), seeds(RUN["seed"], "labels") == seeds(RUN["seed"], "labels"), labels(0) == labels(0), labels(0) == labels(1)],
                         [400, 0, True, True, False], "400 draws, each with a seed of its own, and the labels of a draw are the same every time")

    def test_the_labels_of_a_draw_are_every_unsure_prompt_and_a_part_of_the_others(self):
        one = labels(0)
        self.assertEqual([len(one), by_chance(one), plain(one), weighted(one), all(row[2] == chance_of(row[1]) for row in one), [row[0] for row in one] == sorted(row[0] for row in one), len(labels(1))],
                         [7896, [[1.0, 2109, 861], [0.5, 2622, 1491], [0.25, 3165, 2622]], (4974, 7896), (14331.0, 20013.0), True, True, 7841],
                         "the first draw sends 7,896 prompts to the teacher: all 2,109 with a chance of 1, 2,622 of the 5,262 with a chance of one half, and 3,165 of the 12,629 with a chance of one in four; their weights add up to 20,013, for the 20,000 prompts")
        self.assertEqual([2109 + 0.5 * 5262 + 0.25 * 12629, measured()["labels"], measured(17302)["labels"]], [7897.25, 7897, 7918], "one, one half and one in four of the three kinds make 7,897 labels on average")


class Measured(unittest.TestCase):
    def test_as_shipped_the_share_of_the_labels_is_8_points_low_in_every_draw(self):
        found, other = measured(), measured(17302)
        mean, spread, worst = found["shares"]["plain"]
        self.assertEqual([found["truth"], found["shares"]["plain"], round((861 + 0.5 * 3051 + 0.25 * 10403) / 7897.25, 4), round(found["truth"] - mean, 4), found["low"], found["percent"]["plain"], found["percent"]["truth"], other["truth"], other["shares"]["plain"], other["low"],
                          [other["percent"]["plain"], other["percent"]["truth"]]],
                         [0.7157, [0.6315, 0.0036, 0.0921], 0.6315, 0.0842, 400, "63.1", "71.6", 0.7166, [0.633, 0.0036, 0.0943], 400, ["63.3", "71.7"]],
                         "counted plain, the labels say 63.1% where the traffic has 71.6%: 8.4 points less on average, the worst draw 9.2 points less, and less in every one of the 400 draws; one, one half and one in four of the agreeing prompts of each kind, over "
                         "the labels, give the same share, 0.6315; another seed of the traffic gives 63.3% for 71.7%")

    def test_with_the_rule_the_share_is_right_on_average_and_closer_in_every_draw(self):
        found, other = measured(), measured(17302)
        prompts = traffic()
        truth = plain(prompts)[0] / len(prompts)
        theory = math.sqrt(sum((1 - chance_of(margin)) / chance_of(margin) * (agrees - truth) ** 2 for number, margin, agrees in prompts)) / len(prompts)
        self.assertEqual([found["shares"]["the rule"], found["closer"], round(theory, 4), other["shares"]["the rule"], other["closer"], found["percent"]["the rule"]], [[0.7158, 0.0043, 0.0134], 400, 0.0043, [0.7169, 0.0044, 0.0132], 400, "71.6"],
                         "with the rule the labels say 71.6% on average, as the traffic has; the share of a draw has a spread of 0.4 points, as the formula for that spread gives too, and the worst of 400 draws is 1.3 points off; in every one of the 400 draws "
                         "the weighted share is closer to the truth than the plain one")

    def test_dividing_by_the_number_of_all_prompts_is_right_on_average_and_twice_as_loose(self):
        found = measured()
        prompts = traffic()
        theory = math.sqrt(sum((1 - chance_of(margin)) / chance_of(margin) * agrees for number, margin, agrees in prompts)) / len(prompts)
        self.assertEqual([found["shares"]["by the size"], round(theory, 4), found["shares"]["by the size"][1] > 2 * found["shares"]["the rule"][1], measured(17302)["shares"]["by the size"], found["percent"]["by the size"]],
                         [[0.7155, 0.009, 0.0311], 0.0093, True, [0.717, 0.0094, 0.0327], "71.6"],
                         "the agreeing weight over the 20,000 prompts, and not over the sum of the weights, is right on average too, 71.6%; but its spread is 0.9 points and its worst draw 3.1 points off: when a draw picks many prompts, both the agreeing weight "
                         "and the sum of the weights are large, and their quotient is steadier than either")

    def test_an_even_sample_of_as_many_labels_is_a_little_tighter_and_holds_fewer_unsure_prompts(self):
        found = measured()
        prompts = traffic()
        even = random.Random(seeds(RUN["seed"], "even")[0]).sample(prompts, len(labels(0)))
        self.assertEqual([found["shares"]["even"], round(even_spread(found["truth"], found["labels"], len(prompts)), 4), found["shares"]["even"][1] < found["shares"]["the rule"][1], by_chance(even)[0][:2], round(len(even) * 2109 / len(prompts)), by_chance(labels(0))[0][:2],
                          measured(17302)["shares"]["even"]],
                         [[0.7157, 0.004, 0.0107], 0.0039, True, [1.0, 847], 833, [1.0, 2109], [0.7168, 0.0037, 0.0111]],
                         "as many labels picked evenly, counted plain, say 71.6% with a spread of 0.4 points, a little tighter than the weighted share of the uneven labels (0.0040 against 0.0043); but an even sample holds 847 of the 2,109 unsure prompts, "
                         "where the chances of the lesson send all of them")
        self.assertEqual([found["percent"]["even"], found["percent"]["smallest"], measured(chance=steep)["percent"]], ["71.6", "54.1", {"plain": "54.1", "the rule": "71.5", "by the size": "71.5", "even": "71.6", "smallest": "49.2", "truth": "71.6"}],
                         "the percentages of the page, each taken from its mean before that is rounded")

    def test_labels_of_the_smallest_margins_only_cannot_be_weighed(self):
        found = measured()
        prompts = traffic()
        size = len(labels(0))
        smallest = sorted(prompts, key=lambda prompt: prompt[1])[:size]
        self.assertEqual([found["shares"]["smallest"], plain(smallest), round(smallest[-1][1], 4), sum(margin >= 0.5 for number, margin, agrees in smallest), sum(margin > smallest[-1][1] for number, margin, agrees in prompts), measured(17302)["shares"]["smallest"]],
                         [[0.5414, 0.001, 0.1774], (4274, 7896), 0.5246, 525, 12104, [0.5351, 0.0015, 0.1858]],
                         "sending the 7,896 prompts with the smallest margins, and no other, gives labels that say 54.1%, 17.4 points less than the traffic; the 12,104 prompts with a margin above 0.5246 have no label at all and a chance of zero, and one over "
                         "zero is no weight: nothing can be counted for them")

    def test_smaller_chances_buy_fewer_labels_and_a_wider_spread(self):
        found, lesson = measured(chance=steep), measured()
        prompts = traffic()
        truth = plain(prompts)[0] / len(prompts)
        theory = math.sqrt(sum((1 - steep(margin)) / steep(margin) * (agrees - truth) ** 2 for number, margin, agrees in prompts)) / len(prompts)
        first = labels(0, chance=steep)
        self.assertEqual([found["labels"], 2109 + 0.5 * 5262 + 0.05 * 12629, found["shares"]["plain"], found["shares"]["the rule"], round(theory, 4), found["shares"]["even"], found["closer"], [sorted({row[2] for row in first}), sum(row[2] == 0.05 for row in first)], weighted(first), steep(0.49), steep(0.5),
                          found["shares"]["the rule"][1] > 2 * lesson["shares"]["the rule"][1]],
                         [5373, 5371.45, [0.5411, 0.0042, 0.1851], [0.7154, 0.01, 0.0293], 0.0099, [0.716, 0.0054, 0.0191], 400, [[0.05, 0.5, 1.0], 645], (14403.0, 20253.0), 0.5, 0.05, True],
                         "with a chance of one in twenty for the sure prompts 5,373 labels are bought and not 7,897; counted plain they say 54.1%, and with the rule 71.5%, but each sure label now counts for 20 and the spread of the weighted share is 1.0 point, "
                         "more than twice the 0.4 of the lesson's chances; an even sample of as many labels has a spread of 0.5")

    def test_practice_on_the_traffic_the_count_of_equal_labels_is_a_cautious_rule_of_thumb(self):
        found, other = measured(), measured(chance=steep)
        prompts = traffic()
        one, two = labels(0), labels(0, chance=steep)
        self.assertEqual([found["labels"], found["worth"], found["as tight as"], other["labels"], other["worth"], other["as tight as"], round(practice_answer.effective(one), 1), starter.effective(one), round(practice_answer.effective(two), 1),
                          round(as_tight_as(even_spread(0.7157, 7897, 20000), 0.7157, 20000)), found["worth"] < found["as tight as"] < found["labels"], other["worth"] < other["as tight as"] < other["labels"]],
                         [7897, 6334, 7011, 5373, 1508, 1849, 6333.6, 7896.0, 1515.8, 7897, True, True],
                         "by the count of the practice answer the 7,897 labels of the lesson's chances are worth 6,334 labels of equal weight, and the 5,373 labels of the smaller chances 1,508; measured, the weighted share was as tight as an even sample of "
                         "7,011 and of 1,849 labels: the count is a rule of thumb, and on this traffic a cautious one")
        self.assertEqual([round(6334 / 7897, 2), round(1508 / 5373, 2)], [0.8, 0.28], "eight labels in ten, and under three in ten")


class PageAndPicture(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        labeled = picked(PROMPTS, random.Random(SEED))
        agreed, size = plain(labeled)
        heavy, total = weighted(labeled)
        truth, whole = plain(PROMPTS)
        self.assertEqual([(agreed, size), share(agreed, size), (heavy, total), share(heavy, total), (truth, whole), share(truth, whole), [row[0] for row in labeled], trace_support.groups(PROMPTS, labeled), practice_answer.effective(labeled), 24 * 24, 4 * 1 + 4 * 4 + 3 * 16,
                          f"{practice_answer.effective(labeled):.1f}", starter.effective(labeled), [1 / chance for chance in (1.0, 0.5, 0.25)], trace_support.draws(SEED, 5)[4] < 0.5, f"{trace_support.draws(SEED, 5)[4]:.4f}"],
                         [(6, 11), "54.5%", (17.0, 24.0), "70.8%", (14, 20), "70.0%", [1, 2, 3, 4, 5, 6, 9, 10, 14, 17, 20], [[1.0, 4, 4, 4.0], [0.5, 6, 4, 8.0], [0.25, 10, 3, 12.0]], 8.470588235294118, 576, 68, "8.5", 11.0, [1.0, 2.0, 4.0], True, "0.4954"],
                         "6 of 11 as shipped, 17.0 of 24.0 with the rule, 14 of 20 in the table; eleven labels with weights of 1, 2 and 4; 576 over 68 is 8.5 labels of equal weight; and the fifth draw, 0.4954, is just below its chance of one half")

    def test_prompts_fixture_is_the_lesson_input(self):
        held = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(held, {"seed": SEED, "prompts": [list(prompt) for prompt in PROMPTS], "draws": trace_support.draws(SEED, len(PROMPTS)), "practice": [list(row) for row in starter.LABELED]})
        self.assertEqual([len(held["draws"]), held["draws"][0], held["prompts"][0], held["practice"][-1], starter.LABELED == practice_answer.LABELED], [20, 0.13436424411240122, [1, 0.03, False], [20, 0.96, 0.25, True], True],
                         "the fixture holds the twenty numbers that a generator with the seed of the lesson hands out first, so that the animation, which has no such generator, picks the same prompts")

    def test_expected_trace_is_what_the_solution_does(self):
        held = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_trace())))
        self.assertEqual([held["seed"], [row["id"] for row in held["prompts"] if row["picked"]], held["prompts"][4], held["prompts"][6], held["groups"], held["shipped"], held["rule"], held["truth"], held["practice"]["shipped"], held["practice"]["answer"],
                          held["practice"]["text"], held["practice"]["counts"]],
                         [1, [1, 2, 3, 4, 5, 6, 9, 10, 14, 17, 20], {"id": 5, "margin": 0.22, "agrees": True, "chance": 0.5, "draw": 0.49543508709194095, "picked": True, "weight": 2.0},
                          {"id": 7, "margin": 0.31, "agrees": True, "chance": 0.5, "draw": 0.651592972722763, "picked": False, "weight": None}, [[1.0, 4, 4, 4.0], [0.5, 6, 4, 8.0], [0.25, 10, 3, 12.0]], {"agreed": 6, "size": 11, "share": "54.5%"},
                          {"agreed": 17.0, "total": 24.0, "share": "70.8%"}, {"agreed": 14, "size": 20, "share": "70.0%"}, 11.0, 8.470588235294118, "8.5", [[1.0, 4], [2.0, 4], [4.0, 3]]])
        given = trace_support.Given(row["draw"] for row in held["prompts"])
        self.assertEqual(picked(PROMPTS, given), picked(PROMPTS, random.Random(SEED)), "the draws of the trace pick the prompts that the seed picks")

    def test_checks_fixture_is_what_the_lesson_files_give_for_other_inputs(self):
        held = json.loads((FIXTURES / "checks.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_checking())))
        self.assertEqual([len(held["chances"]), len(held["shares"]), len(held["lists"]), len(held["picks"]), sum(isinstance(found, dict) for part, whole, found in held["shares"]), [one["weighted"]["says"] for one in held["lists"] if isinstance(one["weighted"], dict)],
                          [one["answer"] for one in held["lists"] if isinstance(one["answer"], dict)], [len(one["picked"]) for one in held["picks"]]],
                         [12, 23, 12, 6, 3, ["prompt 2 has a chance of 0.0", "prompt 2 has a chance of -0.5", "prompt 2 has a chance of 1.5"], [{"error": "ZeroDivisionError"}], [1, 3, 3, 1, 2, 0]])


if __name__ == "__main__":
    unittest.main()
