"""Seeded property checks of the worked example, and the measurement of what
shipped: the list of names from the older project on the lesson's model, on
the same model with its layers named in two other ways, and on a model with a
matrix whose name contains a piece of the list. Every number the lesson page
quotes about them is pinned here."""
import math
import random
import unittest

from lesson_support import STYLES, first_miscounted, named_another_way, random_model, renamed, shaped_another_way
from decay_groups import practice_answer
from decay_groups.solution import DECAY, NO_DECAY_NAMES, PARAMETERS, RATE, STEPS, check_groups, kept, matched, split_by_name, split_by_shape


class Properties(unittest.TestCase):
    def test_random_models_split_by_shape_into_two_groups_that_hold_every_parameter_once(self):
        rng = random.Random(3901)
        mixed = 0
        for _ in range(500):
            model = random_model(rng)
            decay, free = split_by_shape(model)
            self.assertEqual((decay, free), shaped_another_way(model))
            self.assertTrue(all(len(model[name]) >= 2 for name in decay) and all(len(model[name]) < 2 for name in free))
            self.assertEqual(sorted(decay + free), sorted(model))
            self.assertEqual(len(decay) + len(free), len(model))
            self.assertIsNone(check_groups(model, [decay, free]))
            mixed += bool(decay) and bool(free)
        self.assertGreater(mixed, 400, "most of these models have parameters of both kinds")

    def test_the_rule_by_name_equals_one_search_for_any_of_the_pieces(self):
        rng = random.Random(3902)
        pieces_tried = (NO_DECAY_NAMES, ["bias"], ["ln_", "norm"], ["weight", "gain"], [], ["h.1"])
        differs = 0
        for _ in range(500):
            model = random_model(rng)
            for pieces in pieces_tried:
                split = split_by_name(model, pieces)
                self.assertEqual(split, named_another_way(model, pieces), (model, pieces))
                self.assertIsNone(check_groups(model, list(split)))
                for piece in pieces:
                    self.assertEqual(matched(model, piece), sum(1 for name in model if name.find(piece) >= 0))
            differs += split_by_name(model, NO_DECAY_NAMES) != split_by_shape(model)
        self.assertGreater(differs, 450, "on names like these the old list and the shape rule rarely agree")

    def test_the_check_names_the_first_parameter_that_is_not_in_exactly_one_group(self):
        rng = random.Random(3903)
        refused = accepted = 0
        for _ in range(500):
            model = random_model(rng)
            groups = [list(group) for group in split_by_shape(model)]
            for _ in range(rng.randint(0, 2)):
                group = rng.choice(groups)
                if group and rng.random() < 0.5:
                    group.remove(rng.choice(group))
                else:
                    group.append(rng.choice(list(model)))
            wrong = first_miscounted(model, groups)
            if wrong is None:
                self.assertIsNone(check_groups(model, groups))
                accepted += 1
            else:
                with self.assertRaises(ValueError) as caught:
                    check_groups(model, groups)
                self.assertEqual(str(caught.exception), f"{wrong[0]} is in the groups {wrong[1]} times, and has to be there exactly once")
                refused += 1
        self.assertGreater(min(refused, accepted), 100, (refused, accepted))

    def test_the_practice_answer_takes_only_the_embeddings_out_of_the_decayed_group(self):
        rng = random.Random(3904)
        moved = 0
        for _ in range(500):
            model = random_model(rng)
            decay, free = practice_answer.split_sparing_embeddings(model)
            plain_decay, plain_free = split_by_shape(model)
            spared = [name for name in plain_decay if name.startswith("embed.")]
            self.assertEqual(decay, [name for name in plain_decay if name not in spared])
            self.assertEqual(sorted(free), sorted(plain_free + spared))
            self.assertEqual(free, [name for name in model if name not in decay], "in the order of the model")
            self.assertIsNone(check_groups(model, [decay, free]))
            moved += bool(spared)
        self.assertGreater(moved, 200)


class WhatShipped(unittest.TestCase):
    def test_the_old_list_decays_seven_parameters_where_the_shape_rule_decays_four(self):
        shipped, shaped = split_by_name(PARAMETERS, NO_DECAY_NAMES), split_by_shape(PARAMETERS)
        self.assertEqual((len(shipped[0]), len(shipped[1]), len(shaped[0]), len(shaped[1])), (7, 5, 4, 8))
        mistaken = [name for name in shipped[0] if name not in shaped[0]]
        self.assertEqual(mistaken, ["h.0.ln_1.weight", "h.0.ln_2.weight", "ln_f.weight"])
        self.assertEqual([name for name in shaped[0] if name not in shipped[0]], [], "and it spares nothing that the shape rule decays")
        values = sum(math.prod(PARAMETERS[name]) for name in mistaken)
        total = sum(math.prod(shape) for shape in PARAMETERS.values())
        self.assertEqual((values, total, f"{values / total:.2%}"), (96, 71584, "0.13%"), "few numbers, each of which scales a whole channel")

    def test_one_piece_of_the_old_list_is_in_no_name_of_this_model(self):
        self.assertEqual([(piece, matched(PARAMETERS, piece)) for piece in NO_DECAY_NAMES], [("bias", 5), ("LayerNorm.weight", 0)])

    def test_the_same_model_named_three_ways(self):
        agree = []
        for style in STYLES:
            model = renamed(PARAMETERS, style)
            self.assertEqual(len(model), 12)
            self.assertEqual(list(model.values()), list(PARAMETERS.values()), "the shapes are the same, only the names differ")
            shaped = split_by_shape(model)
            self.assertEqual((len(shaped[0]), len(shaped[1])), (4, 8), "the shape rule gives the same split under every name")
            if split_by_name(model, NO_DECAY_NAMES) == shaped:
                agree.append(style)
            else:
                self.assertEqual(len(split_by_name(model, NO_DECAY_NAMES)[0]), 7)
                self.assertEqual(matched(model, "LayerNorm.weight"), 0)
        self.assertEqual(agree, ["LayerNorm"], "the list is right for the naming it was written for, and for no other")
        self.assertEqual(matched(renamed(PARAMETERS, "LayerNorm"), "LayerNorm.weight"), 3)

    def test_a_longer_list_fixes_this_model_and_not_the_next(self):
        longer = NO_DECAY_NAMES + ["ln_"]
        self.assertEqual(split_by_name(PARAMETERS, longer), split_by_shape(PARAMETERS))
        other = renamed(PARAMETERS, "norm")
        self.assertNotEqual(split_by_name(other, longer), split_by_shape(other))
        self.assertEqual(matched(other, "ln_"), 0)

    def test_a_name_can_also_match_by_accident(self):
        model = dict(PARAMETERS)
        model["h.0.rel_bias.weight"] = (32, 4)
        self.assertIn("h.0.rel_bias.weight", split_by_name(model, NO_DECAY_NAMES)[1], "a matrix loses its decay because its name contains bias")
        self.assertIn("h.0.rel_bias.weight", split_by_shape(model)[0])

    def test_the_pull_of_decay_depends_on_the_rate_the_decay_and_the_steps(self):
        self.assertEqual([f"{kept(*run):.4f}" for run in ((STEPS, RATE, DECAY), (10000, RATE, DECAY), (STEPS, 0.00002, 0.01))], ["0.5488", "0.7408", "0.9960"])
        self.assertEqual((STEPS, RATE, DECAY), (20000, 0.0003, 0.1))
        for steps, rate, decay in ((STEPS, RATE, DECAY), (10000, RATE, DECAY), (STEPS, 0.00002, 0.01), (500, 0.01, 0.5)):
            weight = 1.0
            for _ in range(steps):
                weight -= rate * decay * weight
            self.assertTrue(math.isclose(kept(steps, rate, decay), weight, rel_tol=1e-9), "the same as taking rate times decay of the weight away at every step")

    def test_the_embeddings_are_matrices_so_the_shape_rule_decays_them(self):
        decay, _ = split_by_shape(PARAMETERS)
        self.assertIn("embed.weight", decay)
        self.assertEqual(PARAMETERS["embed.weight"], PARAMETERS["head.weight"], "and the head has the same shape, so only a name can tell the two apart")
        sparing = practice_answer.split_sparing_embeddings(PARAMETERS)
        self.assertEqual((len(sparing[0]), len(sparing[1])), (3, 9))
        self.assertEqual(matched(renamed(PARAMETERS, "norm"), "embed."), 1)
        self.assertEqual(matched({"tok_emb.weight": (1000, 32)}, "embed."), 0, "under another name the practice rule matches nothing either")


if __name__ == "__main__":
    unittest.main()
