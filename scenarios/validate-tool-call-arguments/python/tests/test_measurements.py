"""Property checks and measurements behind the lesson page.

Seeded random tool calls, damaged in many ways, compare the problems named
with an independent checker and check what must always hold: a call with no
problems runs without crashing, and the order in which the model writes the
arguments changes nothing. The last group measures what shipped on the
lesson's own five calls. Everything is seeded, so every expectation here is
stable."""
import random
import unittest

from lesson_support import kinds, kinds_of, random_call
from tool_call_check import practice_answer
from tool_call_check.solution import CALLS, SCHEMA, refund, run_checked, run_unchecked, validate


class Properties(unittest.TestCase):
    def test_the_problems_match_an_independent_checker_on_seeded_random_calls(self):
        rng = random.Random(113)
        valid = 0
        for _ in range(300):
            call = random_call(rng, SCHEMA)
            problems = validate(call, SCHEMA)
            self.assertEqual(kinds_of(problems), kinds(call, SCHEMA), call)
            self.assertEqual(len(set(problems)), len(problems), "no problem is named twice")
            self.assertEqual(len(kinds_of(problems)), len(problems), "one sentence for each broken argument")
            valid += not problems
        self.assertEqual(valid, 50, "50 of these 300 damaged calls happen to be valid")

    def test_a_call_with_no_problems_always_runs_and_stays_inside_the_rules(self):
        rng = random.Random(125)
        ran = 0
        for _ in range(300):
            call = random_call(rng, SCHEMA)
            status, result = run_checked(call, SCHEMA)
            if status == "rejected":
                self.assertEqual(result, validate(call, SCHEMA))
                continue
            ran += 1
            self.assertEqual(result, refund(**call))
            self.assertTrue(0.01 <= call["amount"] <= 500 and type(call["amount"]) in (int, float))
            self.assertIn(call["reason"], SCHEMA["reason"]["one_of"])
            self.assertEqual(sorted(call), ["amount", "reason", "ticket_id"])
        self.assertGreater(ran, 30)

    def test_the_order_of_the_arguments_in_a_call_changes_nothing(self):
        rng = random.Random(137)
        for _ in range(300):
            call = random_call(rng, SCHEMA)
            names = list(call)
            rng.shuffle(names)
            self.assertEqual(validate({name: call[name] for name in names}, SCHEMA), validate(call, SCHEMA))

    def test_optional_rules_match_the_independent_checker_on_seeded_random_calls(self):
        rng = random.Random(149)
        schema = dict(SCHEMA)
        schema["note"] = {"type": "text", "optional": True}
        schema["priority"] = {"type": "number", "min": 1, "max": 5, "optional": True}
        for _ in range(300):
            call = random_call(rng, SCHEMA)
            problems = practice_answer.validate_with_optional(call, schema)
            self.assertEqual(kinds_of(problems), kinds(call, schema), call)
            self.assertFalse(any(problem.startswith("missing argument: note") or problem.startswith("missing argument: priority") for problem in problems))
            self.assertEqual(practice_answer.validate_with_optional(call, SCHEMA), validate(call, SCHEMA))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two ways of running a call, on the lesson's own five."""

    def test_of_five_calls_one_is_right_two_crash_and_two_run_wrongly(self):
        tally = {"right": 0, "crashed": 0, "ran wrongly": 0}
        for call in CALLS:
            outcome, _ = run_unchecked(call)
            valid = not validate(call, SCHEMA)
            tally["crashed" if outcome == "crashed" else ("right" if valid else "ran wrongly")] += 1
        self.assertEqual(tally, {"right": 1, "crashed": 2, "ran wrongly": 2})

    def test_the_two_calls_that_ran_wrongly_moved_money(self):
        self.assertEqual(run_unchecked(CALLS[2])[1], "refunded -20.00 on T-1044 (damaged)", "a refund of minus 20")
        self.assertEqual(run_unchecked(CALLS[4])[1], "refunded 1.00 on T-1046 (late)", "the value True was formatted as 1.00")
        self.assertEqual(f"{True:.2f}", "1.00")

    def test_the_crashes_say_little_that_the_model_could_act_on(self):
        with self.assertRaises(ValueError) as caught:
            refund(**CALLS[1])
        self.assertEqual(str(caught.exception), "Unknown format code 'f' for object of type 'str'")
        self.assertNotIn("amount", str(caught.exception), "the argument at fault is not named")
        with self.assertRaises(TypeError) as caught:
            refund(**CALLS[3])
        self.assertEqual(str(caught.exception), "refund() got an unexpected keyword argument 'note'")
        self.assertEqual(len(validate(CALLS[3], SCHEMA)), 3, "one of that call's three problems is in the crash message")

    def test_the_check_names_every_broken_argument_of_every_call(self):
        named = [sorted({name for name, _ in kinds_of(validate(call, SCHEMA))}) for call in CALLS]
        self.assertEqual(named, [[], ["amount"], ["amount"], ["note", "reason", "ticket_id"], ["amount"]])
        self.assertEqual(sum(len(validate(call, SCHEMA)) for call in CALLS), 6)

    def test_what_running_unchecked_does_to_three_hundred_seeded_random_calls(self):
        rng = random.Random(113)
        right = crashed = ran_wrongly = 0
        for _ in range(300):
            call = random_call(rng, SCHEMA)
            outcome, _ = run_unchecked(call)
            if not validate(call, SCHEMA):
                self.assertEqual(outcome, "done")
                right += 1
            elif outcome == "crashed":
                crashed += 1
            else:
                ran_wrongly += 1
        self.assertEqual((right, crashed, ran_wrongly), (50, 181, 69))


if __name__ == "__main__":
    unittest.main()
