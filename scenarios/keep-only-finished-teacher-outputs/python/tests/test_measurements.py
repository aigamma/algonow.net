"""Seeded property checks of the worked example, and the measurement of what
shipped: a simulated teacher run on 2,000 tickets of many lengths, with a
limit of 32 output tokens and with a limit of 64. Every number the lesson page
quotes about the run is pinned here."""
import random
import unittest

from lesson_support import RUN, closed, random_answer, simulated_run
from finished_outputs import practice_answer
from finished_outputs.solution import LIMIT, OUTPUTS, by_reason, mean_words, problem, split


class Properties(unittest.TestCase):
    def test_random_answers_are_kept_whole_and_dropped_when_cut_anywhere(self):
        rng = random.Random(4102)
        cuts = 0
        for _ in range(300):
            text = random_answer(rng)
            self.assertIsNone(problem({"finish": "stop", "text": text}), text)
            self.assertTrue(closed(text), text)
            for length in range(len(text)):
                self.assertEqual(problem({"finish": "stop", "text": text[:length]}), "broken", (text, length))
                self.assertFalse(closed(text[:length]), (text, length))
                cuts += 1
        self.assertGreater(cuts, 30000)

    def test_random_outputs_are_split_into_two_lists_that_hold_every_output_once(self):
        rng = random.Random(4103)
        kept_any = dropped_any = 0
        for _ in range(300):
            outputs = []
            for number in range(rng.randint(0, 12)):
                text = random_answer(rng)
                if rng.random() < 0.3:
                    text = text[:rng.randrange(len(text))]
                outputs.append({"id": f"r{number}", "finish": rng.choice(["stop", "stop", "stop", "length", "filtered", "error", ""]), "tokens": 0, "words": rng.randint(5, 400), "text": text})
            kept, dropped = split(outputs)
            self.assertEqual(sorted([output["id"] for output in kept] + [name for name, _ in dropped]), sorted(output["id"] for output in outputs))
            self.assertEqual([output["id"] for output in outputs if output["finish"] == "stop" and closed(output["text"])], [output["id"] for output in kept])
            for output in outputs:
                why = dict(dropped).get(output["id"], "kept")
                if output["finish"] != "stop":
                    self.assertEqual(why, output["finish"])
                elif not closed(output["text"]):
                    self.assertEqual(why, "broken")
                else:
                    self.assertEqual(why, "kept")
            self.assertEqual(sum(by_reason(dropped).values()), len(dropped))
            self.assertEqual(practice_answer.to_send_again(outputs), [name for name, why in dropped if why in ("length", "broken")])
            kept_any += bool(kept)
            dropped_any += bool(dropped)
        self.assertGreater(min(kept_any, dropped_any), 200, "most of these lists have outputs of both kinds")

    def test_the_mean_is_the_sum_over_the_count(self):
        rng = random.Random(4104)
        for _ in range(200):
            outputs = [{"words": rng.randint(1, 500)} for _ in range(rng.randint(1, 30))]
            self.assertAlmostEqual(mean_words(outputs), sum(output["words"] for output in outputs) / len(outputs))


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.outputs = simulated_run(LIMIT)
        cls.kept, cls.dropped = split(cls.outputs)
        cls.cut = [output for output in cls.outputs if output["finish"] == "length"]

    def test_the_simulated_run_has_2000_tickets_and_30_of_their_outputs_are_cut_off(self):
        self.assertEqual((RUN, LIMIT, len(self.outputs)), ({"seed": 4101, "tickets": 2000}, 32, 2000))
        self.assertEqual((len(self.kept), len(self.dropped), by_reason(self.dropped)), (1970, 30, {"length": 30}))
        for output in self.outputs:
            self.assertEqual(output["finish"] == "length", output["needs"] > LIMIT)
            self.assertEqual(problem(output) is None, output["needs"] <= LIMIT)

    def test_as_shipped_thirty_training_targets_stop_in_the_middle(self):
        unfinished = [output for output in self.outputs if not closed(output["text"])]
        self.assertEqual((len(unfinished), f"{len(unfinished) / len(self.outputs):.1%}"), (30, "1.5%"))
        self.assertEqual([output["id"] for output in unfinished], [output["id"] for output in self.cut])

    def test_the_outputs_that_are_cut_off_belong_to_the_longest_tickets(self):
        self.assertEqual((f"{mean_words(self.kept):.1f}", f"{mean_words(self.cut):.1f}", f"{mean_words(self.outputs):.1f}"), ("67.9", "273.2", "71.0"))
        longest = sorted(self.outputs, key=lambda output: -output["words"])[:100]
        self.assertEqual(sum(1 for output in longest if output["finish"] == "length"), 30, "all thirty are among the hundred longest tickets")
        self.assertEqual((min(output["words"] for output in self.cut), max(output["words"] for output in self.kept), max(output["words"] for output in self.outputs)), (181, 242, 455))
        over = [output for output in self.outputs if output["words"] > 242]
        self.assertEqual((len(over), sum(1 for output in over if output["finish"] == "length")), (19, 19), "above 242 words no ticket keeps its target")

    def test_a_limit_of_64_finishes_every_answer_for_180_more_tokens(self):
        higher = simulated_run(64)
        self.assertEqual((len(split(higher)[0]), len(split(higher)[1])), (2000, 0))
        paid, paid_higher = sum(output["tokens"] for output in self.outputs), sum(output["tokens"] for output in higher)
        self.assertEqual((paid, paid_higher, paid_higher - paid), (40553, 40733, 180))
        self.assertEqual(f"{(paid_higher - paid) / paid_higher:.1%}", "0.4%", "what the limit of 32 saved")
        self.assertEqual(sum(output["tokens"] for output in self.cut), 960, "tokens that were paid for and thrown away")
        self.assertEqual(max(output["needs"] for output in self.cut), 54)

    def test_sending_the_cut_outputs_again_with_a_limit_of_64_recovers_all_thirty(self):
        again = practice_answer.to_send_again(self.outputs)
        self.assertEqual(again, [output["id"] for output in self.cut])
        retried = {output["id"]: output for output in simulated_run(64)}
        self.assertTrue(all(problem(retried[name]) is None for name in again))
        self.assertEqual(sum(retried[name]["tokens"] for name in again), 1140, "the tokens of the second tries")

    def test_in_the_lesson_the_cut_tickets_are_more_than_four_times_as_long(self):
        kept, _ = split(OUTPUTS)
        cut = [output for output in OUTPUTS if output["finish"] == "length"]
        self.assertEqual((mean_words(kept), mean_words(cut)), (45.0, 196.0))
        self.assertGreater(mean_words(cut) / mean_words(kept), 4)
        self.assertEqual(sum(output["words"] for output in OUTPUTS), 632)


if __name__ == "__main__":
    unittest.main()
