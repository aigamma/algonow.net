"""What the lesson's functions do on seeded tickets of an old product and of a new one.

The tickets are made up (lesson_support.py says how), and the numbers below
were read off a run and are pinned here, so that a change to the lesson's
functions that changes what a model learns is seen. The tests call score,
trained, misread and mixed of solution.py, and mixed and tuned of the two
practice files."""
import math
import unittest

from lesson_support import NEW_BILLING, OLD_BILLING, OLD_SHIPPING, RUN, WORD, measured, with_word, worlds
from old_and_new import practice_answer, solution, starter

WAYS = ("before", "alone", "every 1", "every 2", "every 4", "every 10", "slow", "all")


def column(found, key):
    return {name: found[name][key] for name in WAYS}


class Measurements(unittest.TestCase):
    def test_the_seeded_worlds_have_old_tickets_and_new_ones_that_use_one_old_word_the_other_way_round(self):
        made = worlds()
        old = [example for world in made for example in world[0]]
        new = [example for world in made for example in world[1]]
        share = lambda examples, label: round(100 * sum(1 for text, kind in examples if kind == label and WORD in text.split()) / sum(1 for text, kind in examples if kind == label), 1)
        self.assertEqual([RUN, len(made), {tuple(len(part) for part in world) for world in made}, round(100 * sum(label for text, label in old) / len(old), 1), round(100 * sum(label for text, label in new) / len(new), 1), share(old, 1), share(old, 0), share(new, 1), share(new, 0),
                          all(text.split().count("go") == 1 for text, label in new), any("go" in text.split() for text, label in old), sum(len(with_word(world[2])) for world in made),
                          all(set(text.split()) & set(OLD_BILLING if label else OLD_SHIPPING) and not set(text.split()) & set(OLD_SHIPPING if label else OLD_BILLING) for text, label in old),
                          all(bool(set(text.split()) & set(NEW_BILLING)) == (label == 1) for text, label in new)],
                         [{"seed": 15901, "worlds": 100, "old": 200, "new": 100, "test": 200, "rounds": 5, "rate": 0.1}, 100, {(200, 100, 200, 200)}, 50.2, 30.3, 21.9, 0.0, 28.7, 80.7, True, False, 1114, True, True],
                         "the word refund stands in 21.9 percent of the old tickets about billing and in none about shipping, and in 80.7 percent of the new tickets about shipping; 1,114 of the 20,000 old test tickets are about billing with no other word for it")

    def test_the_old_model_reads_every_old_ticket_and_six_new_ones_in_ten(self):
        found = measured()
        self.assertEqual([found["before"]["old"], found["before"]["new"], found["before"]["word"], found["before"]["word of"], round(found["before"]["weight"] / 100, 2)], [20000, 12352, 1114, 1114, 1.88])

    def test_as_shipped_the_model_forgets_nine_in_ten_of_the_tickets_that_hang_on_the_word(self):
        found = measured()
        self.assertEqual([found["alone"]["old"], found["alone"]["new"], found["alone"]["word"], found["alone"]["least old"], round(found["alone"]["weight"] / 100, 2), found["before"]["old"] - found["alone"]["old"], found["before"]["word"] - found["alone"]["word"]],
                         [19005, 19985, 119, 180, -0.35, 995, 995],
                         "after training on the new tickets alone the model reads 19,005 of 20,000 old tickets; all 995 that it lost are among the 1,114 that hang on the word refund, of which 119 are still read rightly")

    def test_with_the_rule_more_old_tickets_in_the_mix_keep_more_of_what_the_word_meant(self):
        found = measured()
        self.assertEqual([[(name, found[name]["old"], found[name]["word"], found[name]["new"], found[name]["examples"] // 100) for name in ("every 10", "every 4", "every 2", "every 1")], round(found["every 2"]["weight"] / 100, 2), round(found["every 1"]["weight"] / 100, 2)],
                         [[("every 10", 19158, 272, 19989, 110), ("every 4", 19399, 513, 19992, 125), ("every 2", 19682, 796, 19993, 150), ("every 1", 19913, 1027, 19996, 200)], -0.06, 0.18],
                         "with one old ticket after every two new ones a round has 150 examples where it had 100, and 796 of the 1,114 tickets are read rightly where 119 were; with one after every new ticket it is 1,027, for twice the examples")

    def test_the_counts_are_those_of_a_separate_calculation(self):
        old, new, old_test, new_test = worlds()[0]
        weights = {}

        def step(examples, rounds):
            for _ in range(rounds):
                for text, label in examples:
                    words = text.split()
                    guess = 1.0 / (1.0 + math.exp(-(weights.get("", 0.0) + sum(weights.get(word, 0.0) for word in words))))
                    for word in [""] + words:
                        weights[word] = weights.get(word, 0.0) + RUN["rate"] * (label - guess)

        step(old, RUN["rounds"])
        lesson = solution.trained({}, list(old), RUN["rounds"], RUN["rate"])
        self.assertEqual(set(weights), set(lesson))
        self.assertTrue(all(math.isclose(weights[word], lesson[word], rel_tol=1e-12, abs_tol=1e-12) for word in weights))
        mix = [example for pair in zip(new[0::2], new[1::2], old) for example in pair]
        self.assertEqual(mix, solution.mixed(list(new), list(old), 2), "two new tickets and then one old ticket, over and over")
        step(mix, RUN["rounds"])
        both = solution.trained(lesson, mix, RUN["rounds"], RUN["rate"])
        wrong = [text for text, label in old_test if (weights.get("", 0.0) + sum(weights.get(word, 0.0) for word in text.split()) > 0) != (label == 1)]
        self.assertEqual([wrong, wrong], [solution.misread(both, old_test), ["again refund thanks"]], "in the first world the mix leaves 1 of 200 old test tickets misread, and it is one that hangs on the word refund")

    def test_a_tenth_of_the_rate_forgets_little_and_learns_too_little_and_training_on_everything_costs_three_times_the_examples(self):
        found = measured()
        self.assertEqual([(found["slow"]["old"], found["slow"]["word"], found["slow"]["new"]), (found["all"]["old"], found["all"]["word"], found["all"]["new"], found["all"]["examples"] // 100)], [(19990, 1105, 17893), (19905, 1019, 19986, 300)],
                         "with a tenth of the rate the model keeps the old tickets and reads 17,893 of 20,000 new ones where the other ways read nearly all; training on all old and all new tickets from nothing is as good as the mix with every new ticket, for 300 examples a round")

    def test_taking_the_old_tickets_in_turn_does_not_hang_on_which_come_first(self):
        rounds, rate = RUN["rounds"], RUN["rate"]
        rows = {}
        for order in ("as drawn", "by kind"):
            for old, new, old_test, new_test in worlds():
                old, new = list(old), list(new)
                if order == "by kind":
                    old.sort(key=lambda example: -example[1])
                before = solution.trained({}, old, rounds, rate)
                shipping = [example for example in old_test if example[1] == 0]
                for every in (2, 1):
                    for name, module in (("same first", starter), ("in turn", practice_answer)):
                        model = module.tuned(before, new, old, rounds, rate, every)
                        row = rows.setdefault((order, every, name), [0, 0, 0])
                        row[0] += len(old_test) - len(module.misread(model, old_test))
                        row[1] += len(with_word(old_test)) - len(module.misread(model, with_word(old_test)))
                        row[2] += len(shipping) - len(module.misread(model, shipping))
        self.assertEqual(rows, {("as drawn", 2, "same first"): [19682, 796, 9962], ("as drawn", 2, "in turn"): [19753, 867, 9962], ("as drawn", 1, "same first"): [19913, 1027, 9962], ("as drawn", 1, "in turn"): [19938, 1052, 9962],
                                ("by kind", 2, "same first"): [19973, 1096, 9953], ("by kind", 2, "in turn"): [19845, 959, 9962], ("by kind", 1, "same first"): [19910, 1114, 9872], ("by kind", 1, "in turn"): [19987, 1101, 9962]},
                         "with the old tickets as they were drawn, taking them in turn reads 71 more of 20,000 old test tickets; with the old tickets sorted by kind, the same first ones are all about billing, which is the kind that the new tickets hurt, and with as many old as new tickets in the mix that costs 90 tickets about shipping")
        self.assertEqual(rows[("as drawn", 2, "same first")][:2], [measured()["every 2"]["old"], measured()["every 2"]["word"]], "the starter of the practice variation is the worked example, one round at a time")

    def test_in_turn_every_old_ticket_is_mixed_in_and_as_shipped_a_quarter_of_them(self):
        seen = {"same first": set(), "in turn": set()}
        for name, module in (("same first", starter), ("in turn", practice_answer)):
            for number in range(RUN["rounds"]):
                mix = module.mixed(["new"] * RUN["new"], list(range(RUN["old"])), 2, number * (RUN["new"] // 2))
                seen[name] |= {example for example in mix if example != "new"}
                self.assertEqual([len(mix), mix.count("new")], [150, 100])
        self.assertEqual([len(seen["same first"]), len(seen["in turn"]), max(seen["same first"])], [50, 200, 49], "five rounds of 50 old tickets: the same 50 as shipped, and every one of the 200 in turn")

    def test_what_the_model_sees_last_weighs_most(self):
        rounds, rate = RUN["rounds"], RUN["rate"]
        rows = {"block first": [0, 0, 0], "mixed": [0, 0, 0], "block last": [0, 0, 0]}
        for old, new, old_test, new_test in worlds():
            old, new = list(old), list(new)
            before = solution.trained({}, old, rounds, rate)
            mix = solution.mixed(new, old, 2)
            self.assertEqual(sorted(mix), sorted(old[:50] + new), "the mix has the first 50 old tickets and every new one")
            for name, examples in (("block first", old[:50] + new), ("mixed", mix), ("block last", new + old[:50])):
                model = solution.trained(before, examples, rounds, rate)
                rows[name][0] += len(old_test) - len(solution.misread(model, old_test))
                rows[name][1] += len(with_word(old_test)) - len(solution.misread(model, with_word(old_test)))
                rows[name][2] += len(new_test) - len(solution.misread(model, new_test))
        self.assertEqual(rows, {"block first": [19562, 676, 19988], "mixed": [19682, 796, 19993], "block last": [19759, 873, 19999]},
                         "the same 150 examples a round in three orders: with the old tickets in a block before the new ones 676 of the 1,114 tickets are kept, mixed in 796, and in a block after them 873")

    def test_another_seed_tells_the_same_story(self):
        found = measured(15902)
        self.assertEqual([(found[name]["old"], found[name]["word"], found[name]["new"]) for name in ("before", "alone", "every 2", "every 1")], [(20000, 1131, 11780), (18992, 123, 19972), (19699, 830, 19988), (19899, 1030, 19988)])


if __name__ == "__main__":
    unittest.main()
