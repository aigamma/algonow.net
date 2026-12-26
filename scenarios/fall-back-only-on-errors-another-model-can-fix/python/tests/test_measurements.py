"""Seeded property checks of the worked example, and the measurement of what
shipped: a simulated run of 20,000 requests in which one in twenty is wrong,
so that the two strict models refuse it and the small one answers. Every
number the lesson page quotes about the run is pinned here."""
import random
import unittest

from lesson_support import RUN, random_request, simulated_requests, walked
from model_fallback import practice_answer
from model_fallback.solution import CALLS, MODELS, REQUESTS, ask, ask_shipped


def ended(function, request, models, log=CALLS):
    before = len(log)
    try:
        result = function(request, models)
        return "answered", result, [model for _, model in log[before:]]
    except ValueError:
        return "passed on", None, [model for _, model in log[before:]]
    except RuntimeError:
        return "no model answered", None, [model for _, model in log[before:]]


class Properties(unittest.TestCase):
    def test_random_requests_end_as_a_walk_read_off_what_each_model_does(self):
        rng = random.Random(4402)
        outcomes = {"answered": 0, "passed on": 0, "no model answered": 0}
        for number in range(2000):
            models = MODELS[:rng.randint(1, 3)]
            request = random_request(rng, models, number)
            for function, passes_on in ((ask, True), (ask_shipped, False)):
                want = walked(request, models, passes_on)
                outcome, result, called = ended(function, request, models)
                self.assertEqual((outcome, called), (want["outcome"], want["called"]), (request["does"], function.__name__))
                if outcome == "answered":
                    self.assertEqual(result["model"], want["model"])
                if outcome == "answered" and passes_on:
                    self.assertEqual(result["failed"], want["failed"])
                    self.assertEqual(len(result["failed"]), len(called) - 1, "every call before the answer is in the list of what failed")
            outcomes[ended(ask, request, models)[0]] += 1
        self.assertGreater(min(outcomes.values()), 150, outcomes)

    def test_the_rule_never_makes_more_calls_and_changes_nothing_when_no_model_refuses(self):
        rng = random.Random(4403)
        fewer = same = 0
        for number in range(2000):
            request = random_request(rng, MODELS, number)
            _, shipped, shipped_calls = ended(ask_shipped, request, MODELS)
            outcome, result, calls = ended(ask, request, MODELS)
            self.assertLessEqual(len(calls), len(shipped_calls))
            self.assertEqual(calls, shipped_calls[:len(calls)], "the rule makes the same calls and stops sooner")
            fewer += len(calls) < len(shipped_calls)
            if "refuses" not in request["does"].values():
                self.assertEqual((calls, result["model"] if result else None), (shipped_calls, shipped["model"] if shipped else None))
                same += 1
        self.assertGreater(min(fewer, same), 300, (fewer, same))

    def test_the_practice_answer_is_the_walk_down_the_chain_cut_at_the_weakest_model(self):
        rng = random.Random(4404)
        cut_short = 0
        for number in range(2000):
            request = random_request(rng, MODELS, number)
            weakest = rng.choice(MODELS)
            allowed = MODELS[:MODELS.index(weakest) + 1]
            want = walked(request, allowed, True)
            outcome, result, called = ended(lambda item, models: practice_answer.ask_within(item, models, weakest), request, MODELS, practice_answer.CALLS)
            self.assertEqual((outcome, called), (want["outcome"], want["called"]), (request["does"], weakest))
            self.assertTrue(set(called) <= set(allowed), "no model after the weakest one is called")
            if outcome == "answered":
                self.assertEqual((result["model"], result["failed"]), (want["model"], want["failed"]))
            cut_short += outcome == "no model answered" and walked(request, MODELS, True)["outcome"] == "answered"
        self.assertGreater(cut_short, 100, "many requests get no answer that a weaker model would have answered")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.requests = simulated_requests()
        cls.wrong = [request for request in cls.requests if request["does"].get("large") == "refuses"]
        cls.shipped = [ended(ask_shipped, request, MODELS) for request in cls.requests]
        cls.rule = [ended(ask, request, MODELS) for request in cls.requests]

    def by_model(self, results):
        counts = {model: 0 for model in MODELS}
        for outcome, result, _ in results:
            if outcome == "answered":
                counts[result["model"]] += 1
        return counts

    def test_the_simulated_run_has_20000_requests_and_1019_of_them_are_wrong(self):
        self.assertEqual((RUN, len(self.requests), len(self.wrong)), ({"seed": 4401, "requests": 20000}, 20000, 1019))
        for request in self.wrong:
            self.assertEqual(request["does"], {"large": "refuses", "medium": "refuses"})
        for request, shipped, rule in zip(self.requests[:2000], self.shipped, self.rule):
            self.assertEqual((shipped[0], shipped[2]), (walked(request, MODELS, False)["outcome"], walked(request, MODELS, False)["called"]))
            self.assertEqual((rule[0], rule[2]), (walked(request, MODELS, True)["outcome"], walked(request, MODELS, True)["called"]))

    def test_as_shipped_no_error_is_reported_and_the_small_model_answers_every_wrong_request(self):
        self.assertEqual(sum(outcome != "answered" for outcome, _, _ in self.shipped), 0, "every one of the 20,000 requests gets an answer")
        self.assertEqual(self.by_model(self.shipped), {"large": 17636, "medium": 1304, "small": 1060})
        wrong_ids = {request["id"] for request in self.wrong}
        answered_wrong = [result["model"] for request, (_, result, _) in zip(self.requests, self.shipped) if request["id"] in wrong_ids]
        self.assertEqual((len(answered_wrong), set(answered_wrong)), (1019, {"small"}))
        self.assertEqual(f"{1019 / 1060:.0%}", "96%", "of the answers of the small model, this share is for requests that are wrong")

    def test_with_the_rule_the_1019_wrong_requests_are_passed_on_after_one_call_each(self):
        passed = [called for outcome, _, called in self.rule if outcome == "passed on"]
        self.assertEqual((len(passed), {len(called) for called in passed}), (1019, {1}))
        self.assertEqual(self.by_model(self.rule), {"large": 17636, "medium": 1304, "small": 41}, "the answers after a real timeout or a busy model are the same as before")
        self.assertEqual(sum(outcome == "no model answered" for outcome, _, _ in self.rule), 0)

    def test_the_rule_saves_the_2038_calls_that_were_spent_on_wrong_requests(self):
        shipped_calls = sum(len(called) for _, _, called in self.shipped)
        rule_calls = sum(len(called) for _, _, called in self.rule)
        self.assertEqual((shipped_calls, rule_calls, shipped_calls - rule_calls), (23424, 21386, 2038))
        self.assertEqual(shipped_calls - rule_calls, 2 * len(self.wrong), "two calls for each request that is wrong")

    def test_without_a_fallback_1345_requests_would_have_ended_in_an_error(self):
        counts = self.by_model(self.rule)
        self.assertEqual(counts["medium"] + counts["small"], 1345, "the requests that a smaller model answered after a timeout or a busy model")
        alone = [ended(ask, request, MODELS[:1]) for request in self.requests]
        self.assertEqual(sum(outcome == "no model answered" for outcome, _, _ in alone), 1345)
        self.assertEqual(sum(outcome == "passed on" for outcome, _, _ in alone), 1019)

    def test_the_four_requests_of_the_lesson_take_nine_calls_and_seven(self):
        self.assertEqual((sum(len(ended(ask_shipped, request, MODELS)[2]) for request in REQUESTS), sum(len(ended(ask, request, MODELS)[2]) for request in REQUESTS)), (9, 7))


if __name__ == "__main__":
    unittest.main()
