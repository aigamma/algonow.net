"""Property checks and measurements behind the lesson page.

Seeded random scripts of actions check what must always hold: the guarded
loop stops exactly where an independent reading of the script says, it never
calls the model more often than the cap allows, it never runs the same call
twice, and a request that answers without a repeat ends as it did when
shipped. The last group measures what shipped: what a stuck request and a
wandering request cost with no guard, with each guard by itself, and with
both. Everything is seeded, so every expectation here is stable."""
import random
import unittest

from lesson_support import NAMES, counting, counting_tools, expected_stop, expected_stop_with_warning, random_script, scripted
from agent_loop_guard import practice_answer
from agent_loop_guard.solution import QUESTIONS, TOOLS, model, results_read, run_agent, run_until_answer

ANA, BEN, CY = QUESTIONS


class Properties(unittest.TestCase):
    def test_the_loop_stops_where_an_independent_reading_says_on_seeded_random_scripts(self):
        rng = random.Random(1301)
        stops = {}
        for _ in range(300):
            actions = random_script(rng)
            cap = rng.randint(1, 12)
            tools, _ = counting_tools(NAMES)
            result = run_agent(scripted(actions), "q", tools, max_steps=cap)
            self.assertEqual((result["stopped"], result["model_calls"]), expected_stop(actions, cap), (actions, cap))
            stops[result["stopped"]] = stops.get(result["stopped"], 0) + 1
        self.assertEqual(stops, {"repeated call": 104, "answered": 88, "out of steps": 108}, "the scripts exercise all three ways out")

    def test_no_call_runs_twice_and_the_model_is_never_called_past_the_cap(self):
        rng = random.Random(1303)
        for _ in range(300):
            actions = random_script(rng)
            cap = rng.randint(1, 12)
            tools, log = counting_tools(NAMES)
            counted, reads = counting(scripted(actions))
            result = run_agent(counted, "q", tools, max_steps=cap)
            self.assertLessEqual(len(reads), cap)
            self.assertEqual(len(reads), result["model_calls"])
            keys = [(name, sorted(args.items())) for name, args in log]
            self.assertEqual(len(keys), len({str(key) for key in keys}), "every call that ran is different from the others")
            self.assertEqual(len(log), len(result["history"]))
            self.assertEqual(len(result["history"]), result["model_calls"] - (0 if result["stopped"] == "out of steps" else 1))
            self.assertEqual(sum(reads), results_read(result["model_calls"]))

    def test_a_request_that_answers_without_a_repeat_ends_as_it_did_when_shipped(self):
        rng = random.Random(1307)
        same = 0
        for _ in range(300):
            actions = random_script(rng)
            cap = rng.randint(1, 12)
            if expected_stop(actions, cap)[0] != "answered":
                continue
            tools, _ = counting_tools(NAMES)
            self.assertEqual(run_agent(scripted(actions), "q", tools, max_steps=cap), run_until_answer(scripted(actions), "q", tools))
            same += 1
        self.assertGreater(same, 60)

    def test_the_loop_with_a_warning_stops_where_an_independent_reading_says(self):
        rng = random.Random(1319)
        stops = {}
        for _ in range(300):
            actions = random_script(rng)
            cap = rng.randint(1, 12)
            tools, log = counting_tools(NAMES)
            result = practice_answer.run_agent_with_warning(scripted(actions), "q", tools, max_steps=cap)
            self.assertEqual((result["stopped"], result["model_calls"]), expected_stop_with_warning(actions, cap), (actions, cap))
            keys = [str((name, sorted(args.items()))) for name, args in log]
            self.assertEqual(len(keys), len(set(keys)), "a warning never runs the tool again")
            warnings = [entry for entry in result["history"] if str(entry[2]).startswith("already called")]
            self.assertLessEqual(len(warnings), 1, "there is one warning for a request, at most")
            self.assertEqual(len(log) + len(warnings), len(result["history"]))
            stops[result["stopped"]] = stops.get(result["stopped"], 0) + 1
        self.assertEqual(sorted(stops), ["answered", "out of steps", "repeated call"])

    def test_the_order_of_the_arguments_never_matters_on_seeded_random_calls(self):
        rng = random.Random(1321)
        for _ in range(300):
            pairs = [("id", rng.choice("abc")), ("page", rng.randint(1, 3)), ("lang", rng.choice(["en", "de"]))]
            shuffled = list(pairs)
            rng.shuffle(shuffled)
            tools, log = counting_tools(["search"])
            result = run_agent(scripted([("call", "search", dict(pairs)), ("call", "search", dict(shuffled)), ("answer", "never reached")]), "q", tools)
            self.assertEqual((result["stopped"], result["model_calls"], len(log)), ("repeated call", 2, 1))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates a loop with no end of its own from one with two, on the lesson's questions."""

    def calls(self, run):
        return [run(question)["model_calls"] for question in QUESTIONS]

    def test_a_stuck_request_cost_forty_model_calls_and_now_costs_three(self):
        shipped, guarded = run_until_answer(model, BEN, TOOLS), run_agent(model, BEN, TOOLS)
        self.assertEqual((shipped["model_calls"], guarded["model_calls"]), (40, 3))
        self.assertEqual(sum(1 for name, args, _ in shipped["history"] if (name, args) == ("get_order", {"order": "A-99"})), 39)
        self.assertEqual((results_read(shipped["model_calls"]), results_read(guarded["model_calls"])), (780, 3))

    def test_a_wandering_request_is_stopped_by_the_cap_and_not_by_the_repeat_check(self):
        guarded = run_agent(model, CY, TOOLS)
        self.assertEqual((guarded["stopped"], guarded["model_calls"]), ("out of steps", 8))
        orders = [args["order"] for name, args, _ in guarded["history"] if name == "get_order"]
        self.assertEqual(len(orders), len(set(orders)), "no call had repeated when the cap was reached")
        self.assertEqual((results_read(40), results_read(8)), (780, 28))

    def test_the_three_questions_cost_eighty_three_model_calls_and_now_fourteen(self):
        self.assertEqual(self.calls(lambda question: run_until_answer(model, question, TOOLS)), [3, 40, 40])
        self.assertEqual(self.calls(lambda question: run_agent(model, question, TOOLS)), [3, 3, 8])
        self.assertEqual(sum(results_read(calls) for calls in (3, 40, 40)), 1563)
        self.assertEqual(sum(results_read(calls) for calls in (3, 3, 8)), 34)

    def test_each_guard_by_itself_leaves_one_of_the_two_requests_expensive(self):
        cap_alone = self.calls(lambda question: run_until_answer(model, question, TOOLS, hard_stop=8))
        repeat_check_alone = self.calls(lambda question: run_agent(model, question, TOOLS, max_steps=40))
        self.assertEqual((cap_alone, sum(cap_alone)), ([3, 8, 8], 19), "a cap alone lets the stuck request run to the cap")
        self.assertEqual((repeat_check_alone, sum(repeat_check_alone)), ([3, 3, 14], 20), "the repeat check alone lets the wandering request try all twelve orders")
        self.assertEqual(sum(self.calls(lambda question: run_agent(model, question, TOOLS))), 14)

    def test_a_call_that_is_worth_repeating_is_stopped_as_well(self):
        tools, log = counting_tools(["check_job"])
        polling = [("call", "check_job", {"id": 7}), ("call", "check_job", {"id": 7}), ("answer", "the job is done")]
        result = run_agent(scripted(polling), "q", tools)
        self.assertEqual((result["stopped"], result["model_calls"], len(log)), ("repeated call", 2, 1), "the loop cannot know that the second look would have found the job done")

    def test_a_list_among_the_arguments_cannot_be_part_of_the_key(self):
        tools, log = counting_tools(["search"])
        with self.assertRaises(TypeError):
            run_agent(scripted([("call", "search", {"ids": [1, 2]}), ("answer", "never reached")]), "q", tools)
        self.assertEqual(log, [], "the loop fails before the tool runs: a tuple that holds a list cannot go into a set")

    def test_the_loop_trusts_the_call_it_is_given(self):
        with self.assertRaises(KeyError):
            run_agent(scripted([("call", "refund_order", {"order": "A-17"})]), "q", TOOLS)
        with self.assertRaises(TypeError):
            run_agent(scripted([("call", "get_order", {"number": "A-17"})]), "q", TOOLS)
        lower = run_agent(scripted([("call", "get_order", {"order": "A-99"}), ("call", "get_order", {"order": "a-99"}), ("answer", "two calls")]), "q", TOOLS)
        self.assertEqual((lower["stopped"], lower["model_calls"]), ("answered", 3), "a repeat that is not exact is another call")

    def test_a_healthy_request_pays_nothing_for_the_guards(self):
        self.assertEqual(run_agent(model, ANA, TOOLS), run_until_answer(model, ANA, TOOLS))
        counted, reads = counting(model)
        run_agent(counted, ANA, TOOLS)
        self.assertEqual(reads, [0, 1, 2])

    def test_one_warning_costs_one_more_model_call_and_can_end_in_an_answer(self):
        warn = practice_answer.run_agent_with_warning
        self.assertEqual(self.calls(lambda question: warn(model, question, TOOLS)), [3, 4, 8])
        listened = warn(practice_answer.listening_model, BEN, TOOLS)
        self.assertEqual((listened["stopped"], listened["detail"], listened["model_calls"]), ("answered", "I could not find order A-99.", 4))
        self.assertEqual(run_agent(practice_answer.listening_model, BEN, TOOLS)["stopped"], "repeated call", "without the warning the same model is cut short")


if __name__ == "__main__":
    unittest.main()
