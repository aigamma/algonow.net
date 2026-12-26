"""Checks on models of other sizes, and the measurement of what shipped.

The lesson is arithmetic, so most of this is exact: models of 6, 10, 12, 24,
and 48 layers with the names of the worked example, and what each way of
reading a name gives for them. The seeded part is 1,000 parameter names in
four ways to name a layer (lesson_support.py), for the practice variation.
Nothing here trains a model: how much a layer learns at a rate is not
measured, only the rate that it is given. Every number below was produced by
running the lesson's own functions or their checks made another way."""
import unittest

from lesson_support import RUN, WAYS, depth_another_way, layer_another_way, model, names, rate_another_way, shipped_another_way
from layer_rates import practice_answer, starter
from layer_rates.solution import BASE, DECAY, LAYERS, NAMES, depth_by_character, depth_of, rate

SIZES = (6, 10, 12, 24, 48)


def rates(layers, depth):
    return [rate_another_way(depth(name, layers), layers, BASE, DECAY) for name in model(layers)]


class Measurements(unittest.TestCase):
    def test_the_models_have_6_10_12_24_and_48_layers(self):
        self.assertEqual([[len(model(layers)), model(layers)[0], model(layers)[-1], model(layers)[-2]] for layers in SIZES],
                         [[layers + 2, "embeddings.word.weight", "classifier.weight", f"encoder.layer.{layers - 1}.output.weight"] for layers in SIZES])
        self.assertEqual(model(12), NAMES, "the model of twelve layers is the one of the lesson")

    def test_the_depth_and_the_rate_of_the_lesson_are_the_ones_made_another_way(self):
        for name in NAMES:
            self.assertEqual([depth_of(name), depth_by_character(name)], [depth_another_way(name, LAYERS), shipped_another_way(name, LAYERS)])
            self.assertAlmostEqual(rate(depth_of(name)), rate_another_way(depth_another_way(name, LAYERS), LAYERS, BASE, DECAY), places=9)

    def test_what_shipped_is_right_up_to_ten_layers_and_wrong_for_every_layer_after_the_tenth(self):
        wrong = [sum(1 for name in model(layers) if shipped_another_way(name, layers) != depth_another_way(name, layers)) for layers in SIZES]
        self.assertEqual(wrong, [0, 0, 2, 14, 38], "no layer is misread in a model of 6 or 10 layers, 2 in one of 12, 14 in one of 24, and 38 in one of 48")
        self.assertEqual([max(0, layers - 10) for layers in SIZES], wrong, "every layer from number 10 on")

    def test_a_misread_layer_trains_at_a_small_share_of_its_rate(self):
        rows = []
        for layers in (12, 24, 48):
            shares = sorted(shipped / ruled for shipped, ruled in zip(rates(layers, shipped_another_way), rates(layers, depth_another_way)) if shipped != ruled)
            rows.append([round(shares[0], 4), round(shares[-1], 4)])
        self.assertEqual(rows, [[0.1074, 0.1342], [0.0092, 0.1342], [0.0001, 0.1342]], "at most 13 in 100 of its rate; the top layer of 24 trains at less than 1 in 100 of its rate")

    def test_by_the_rule_the_rates_rise_from_the_input_to_the_output_in_every_model(self):
        for layers in SIZES:
            ruled, shipped = rates(layers, depth_another_way), rates(layers, shipped_another_way)
            self.assertEqual([ruled == sorted(ruled), len(set(ruled)), shipped == sorted(shipped)], [True, layers + 2, layers <= 10], layers)
        self.assertEqual([[round(sum(rates(layers, depth_another_way)), 2), round(sum(rates(layers, shipped_another_way)), 2)] for layers in (12, 24)], [[478.01, 351.19], [498.49, 124.94]],
                         "added over all parameters, the model of 24 layers is given a quarter of the rate that it should have")

    def test_a_prefix_in_front_of_the_names_gives_every_parameter_the_base_rate_as_shipped(self):
        wrapped = ["model." + name for name in NAMES]
        self.assertEqual({depth_by_character(name) for name in wrapped}, {LAYERS + 1}, "as shipped no name is known any more, and every one is given the rate of the classifier without a word")
        refused = 0
        for name in wrapped:
            try:
                depth_of(name)
            except ValueError:
                refused += 1
        self.assertEqual(refused, 14, "the rule refuses all fourteen")

    def test_the_decay_has_to_be_chosen_with_the_number_of_layers(self):
        table = [[round(BASE * decay ** (layers + 1), 3) for layers in (6, 12, 24, 48)] for decay in (0.95, 0.9, 0.8, 0.65)]
        self.assertEqual(table, [[69.834, 51.334, 27.739, 8.099], [47.83, 25.419, 7.179, 0.573], [20.972, 5.498, 0.378, 0.002], [4.902, 0.37, 0.002, 0.0]],
                         "with a decay of 0.8 the embeddings of 12 layers train at 5.5 in 100 of the base rate, and those of 24 layers at 0.4 in 100")

    def test_the_practice_answer_finds_the_layer_in_four_ways_to_name_it(self):
        seeded = names()
        self.assertEqual([RUN, len(seeded), sum(1 for name, layer in seeded if layer is not None), [sum(1 for name, layer in seeded if layer is not None and name == way.format(layer)) for way in WAYS]], [{"seed": 9901, "names": 1000}, 1000, 807, [213, 185, 201, 208]])
        self.assertTrue(names() == seeded and names(seed=9902) != seeded, "the same seed gives the same names")
        first_digit = lambda name: next((int(sign) for sign in name if sign.isdigit()), None)
        every_digit = lambda name: int("".join(sign for sign in name if sign.isdigit())) if any(sign.isdigit() for sign in name) else None
        self.assertEqual([sum(1 for name, layer in seeded if find(name) == layer) for find in (practice_answer.layer_of, starter.layer_of, layer_another_way, first_digit, every_digit)], [1000, 815, 1000, 324, 557],
                         "the answer is right for all 1,000 names; the third part alone for 815, the first digit for 324, and every digit of the name for 557")
        refused = known = 0
        for name, layer in seeded:
            try:
                known += depth_of(name) == (0 if name.startswith("embeddings") else (LAYERS + 1 if layer is None else layer + 1))
            except ValueError:
                refused += 1
        self.assertEqual([refused, known, refused + known], [728, 272, 1000], "the worked example knows one way of naming: it reads 272 of the names rightly and refuses the other 728, and gives no name a wrong depth")


if __name__ == "__main__":
    unittest.main()
