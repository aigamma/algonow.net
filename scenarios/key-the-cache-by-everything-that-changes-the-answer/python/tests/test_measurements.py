"""Measurements behind the claims of the page, and checks of the fixtures.

A seeded day of 20,000 requests to a gateway is served from a cache whose key
is made in seven ways with the functions of the lesson files: the prompt
alone, every field that changes the answer, the prompt with the cache emptied
at every deploy, the prompt with the tenant, both of these together, the
prompt with answers kept for a hundredth of the day, and every field with
the id of the request added. Every number that the page gives is pinned here,
the main one is worked out a second time without JSON and without a hash, and
the fixtures are held against what the lesson files do.

The requests are made up; the numbers show what each way of making the key
does on this day, not how many requests of a real gateway repeat."""
import collections
import json
import unittest

from lesson_support import FIXTURES, RUN, day, deploys, exact, measured, served
from trace_support import LISTS, MADE, derive_checking, derive_trace
from cache_key import practice_answer, solution, starter


class TheSeededDay(unittest.TestCase):
    def test_the_day_has_20000_requests_of_three_tenants_two_models_two_system_prompts_and_two_limits(self):
        requests = day()
        counts = {name: collections.Counter(request[name] for request in requests) for name in ("tenant", "model", "system")}
        limits = collections.Counter(request["params"]["max_tokens"] for request in requests)
        asked = collections.Counter(request["prompt"] for request in requests)
        again = {"acme": 0, "bolt": 0, "crest": 0}
        for request in requests:
            again[request["tenant"]] += 1
        self.assertEqual([len(requests), dict(counts["tenant"]), again, dict(counts["model"]), dict(counts["system"]), dict(limits), len(asked), asked.most_common(3), sum(1 for count in asked.values() if count == 1),
                          [request["model"] for request in requests[:10000]].count("m2"), [request["system"] for request in requests[:12000]].count("s2"), [request["system"] for request in requests[12000:]].count("s1"),
                          {request["params"]["temperature"] for request in requests}, [request["id"] for request in requests] == list(range(20000)), RUN],
                         [20000, {"acme": 9930, "bolt": 6080, "crest": 3990}, {"acme": 9930, "bolt": 6080, "crest": 3990}, {"m1": 18976, "m2": 1024}, {"s1": 12000, "s2": 8000}, {200: 17014, 50: 2986}, 2357,
                          [("question 0", 2325), ("question 1", 1181), ("question 2", 753)], 779, 0, 0, 0, {0}, True,
                          {"seed": 17001, "requests": 20000, "questions": 3000, "tenants": (("acme", 5), ("bolt", 3), ("crest", 2)), "new_model": (0.5, 0.1), "new_system": 0.6, "short": 0.15, "warm": 0.2}],
                         "of 20,000 requests 9,930 come from the first tenant; 1,024 go to the new model, all in the second half of the day; 8,000 come after the system prompt got its second version; 2,986 ask for a short answer; and 2,357 questions are asked, "
                         "the most common of them 2,325 times and 779 of them once")

    def test_the_day_is_the_same_every_time_and_another_seed_gives_another(self):
        day.cache_clear()
        first = day()
        day.cache_clear()
        self.assertEqual([day() == first, day(RUN["seed"] + 1) == first, day(warm=RUN["warm"]) == first], [True, False, False])

    def test_as_shipped_three_in_four_requests_get_an_answer_that_was_made_for_other_settings(self):
        requests = day()
        pairs = solution.serve(requests, solution.by_prompt)
        differs = {"tenant": 0, "model": 0, "system": 0, "limit": 0}
        wrong = 0
        for request, (cached, settings) in zip(requests, pairs, strict=True):
            if cached and settings != solution.made_for(request):
                wrong += 1
                for name, got, wanted in zip(differs, settings.split(), solution.made_for(request).split(), strict=True):
                    differs[name] += got != wanted
        self.assertEqual([measured()["prompt"], wrong, differs, len({request["prompt"] for request in requests})], [[17643, 15041, 2357], 15041, {"tenant": 11345, "model": 994, "system": 7439, "limit": 5084}, 2357],
                         "with the prompt as the key, 17,643 of 20,000 requests are answered from the cache, and 15,041 of them with an answer that was made for other settings: 11,345 for another tenant, 994 for the other model, 7,439 for the other system "
                         "prompt and 5,084 for the other limit. The model is called 2,357 times, once for each question")

    def test_with_the_rule_no_request_gets_such_an_answer_and_the_model_is_called_three_times_as_often(self):
        self.assertEqual([measured()["everything"], 7014 / 2357 > 2.9, 12986 + 7014], [[12986, 0, 7014], True, 20000],
                         "with every field that changes the answer in the key, 12,986 requests are answered from the cache and none with an answer made for other settings; the model is called 7,014 times, where it was called 2,357 times")

    def test_a_second_way_to_make_the_key_without_json_and_without_a_hash_agrees(self):
        requests = day()
        pairs = solution.serve(requests, exact)
        self.assertEqual([pairs == solution.serve(requests, solution.by_all), solution.counted(requests, pairs), len({exact(request) for request in requests}), len({solution.by_all(request) for request in requests})], [True, (12986, 0), 7014, 7014],
                         "with the fields themselves side by side as the key, every request is served as it is with the rule; there are 7,014 different keys either way")

    def test_emptying_the_cache_at_every_deploy_leaves_the_answers_of_other_tenants_and_of_the_other_model(self):
        found = measured()
        self.assertEqual([found["prompt, emptied at a deploy"], found["prompt and tenant"], found["prompt and tenant, emptied at a deploy"], len({deploys(request) for request in day()})], [[15942, 12359, 4058], [15717, 9457, 4283], [13761, 4687, 6239], 3],
                         "the cache is emptied twice, when the new model comes and when the system prompt changes: with the prompt as the key 12,359 requests still get an answer made for other settings. With the tenant in the key and no emptying it is 9,457, "
                         "and with both 4,687, which are answers for the other model and the other limit")

    def test_keeping_an_answer_for_a_hundredth_of_the_day_makes_the_wrong_answers_fewer_and_does_not_end_them(self):
        self.assertEqual(measured()["prompt, kept for a hundredth of the day"], [8757, 6529, 11243],
                         "with the prompt as the key and an answer kept for a hundredth of the day, 8,757 requests are answered from the cache and 6,529 of them with an answer made for other settings, and the model is called 11,243 times: more calls than "
                         "with the rule, and wrong answers still")

    def test_a_key_with_the_id_of_the_request_in_it_never_hits(self):
        self.assertEqual(measured()["everything and the id"], [0, 0, 20000], "with the id in the key every one of the 20,000 requests is a call of the model")

    def test_the_cache_of_the_measurement_is_that_of_the_worked_example_when_nothing_is_emptied_or_too_old(self):
        requests = day()[:3000]
        timed = [dict(request, when=place / 10) for place, request in enumerate(solution.REQUESTS)]
        self.assertEqual([served(requests, solution.by_prompt, solution.made_for) == solution.serve(requests, solution.by_prompt), served(requests, solution.by_all, solution.made_for) == solution.serve(requests, solution.by_all),
                          served(requests, solution.by_all, solution.made_for, life=2.0) == solution.serve(requests, solution.by_all), served(timed, solution.by_prompt, solution.made_for, flush=lambda request: request["system"])[4:6]],
                         [True, True, True, [(False, "acme m1 s2 200"), (False, "acme m1 s1 50")]],
                         "without emptying and with answers that never get too old the cache of the measurement serves as the worked example does; emptied when the system prompt changes, the fifth request of the lesson is a call of the model")

    def test_practice_as_shipped_half_of_the_requests_that_vary_get_a_kept_answer_and_with_the_answer_none(self):
        warm = day(warm=RUN["warm"])
        told = {}
        for name, module in (("shipped", starter), ("answer", practice_answer)):
            pairs = module.serve(warm)
            hits = sum(1 for cached, call in pairs if cached)
            told[name] = [hits, len(warm) - hits, sum(1 for request, (cached, call) in zip(warm, pairs, strict=True) if cached and request["params"]["temperature"] > 0)]
        self.assertEqual([told, sum(1 for request in warm if request["params"]["temperature"] > 0), 11875 - 9943], [{"shipped": [11875, 8125, 1932], "answer": [9943, 10057, 0]}, 4056, 1932],
                         "on a day on which 4,056 of 20,000 requests ask for answers that vary, the practice file as shipped answers 1,932 of them from the cache, with an answer that somebody else already got; with the answer none of them, and the "
                         "model is called 10,057 times where it was called 8,125 times: 1,932 calls more, one for each of those requests")


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        requests = solution.REQUESTS
        before, after = solution.serve(requests, solution.by_prompt), solution.serve(requests, solution.by_all)
        self.assertEqual([solution.counted(requests, before), solution.counted(requests, after), 9 - 7, 9 - 3, [solution.told(request, pair) for request, pair in zip(requests, before)].count("cache: acme m1 s1 200"), len(solution.by_all(requests[0])),
                          solution.by_all(requests[0]) == solution.by_all(requests[1]), [pair for pair in practice_answer.serve(practice_answer.REQUESTS)].count((True, 1)) + [pair for pair in practice_answer.serve(practice_answer.REQUESTS)].count((True, 5))],
                         [(7, 6), (3, 0), 2, 6, 6, 64, True, 2])


class TheFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"fields": list(solution.FIELDS), "requests": solution.REQUESTS, "practice": starter.REQUESTS})
        self.assertEqual([[list(request["params"]) for request in data["requests"]][1], starter.REQUESTS == practice_answer.REQUESTS, starter.FIELDS == solution.FIELDS], [["max_tokens", "temperature"], True, True],
                         "the fixture keeps the order in which the second request names its params")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([[row["id"] for row in trace["requests"]], [row["asked"] for row in trace["requests"]], [row["shipped"]["told"] for row in trace["requests"]], [row["rule"]["told"] for row in trace["requests"]], trace["counts"],
                          [row["temperature"] for row in trace["practice"]["requests"]], [row["shipped"] for row in trace["practice"]["requests"]], [row["answer"] for row in trace["practice"]["requests"]], trace["practice"]["shipped"], trace["practice"]["answer"]],
                         [[1, 2, 3, 4, 5, 6, 7, 8, 9], ["acme m1 s1 200", "acme m1 s1 200", "bolt m1 s1 200", "acme m2 s1 200", "acme m1 s2 200", "acme m1 s1 50", "bolt m1 s1 200", "bolt m1 s1 200", "acme m1 s2 200"],
                          ["call", "cache", "cache: acme m1 s1 200", "cache: acme m1 s1 200", "cache: acme m1 s1 200", "cache: acme m1 s1 200", "call", "cache: acme m1 s1 200", "cache: acme m1 s1 200"],
                          ["call", "cache", "call", "call", "call", "call", "call", "cache", "cache"], {"shipped": [7, 6, 2], "rule": [3, 0, 6]}, ["0", "0", "0.8", "0.8", "0.8", "none", "none"],
                          [[False, 1], [True, 1], [False, 2], [True, 2], [True, 2], [False, 3], [True, 3]], [[False, 1], [True, 1], [False, 2], [False, 3], [False, 4], [False, 5], [True, 5]], [4, 3], [2, 5]])

    def test_keys_fixture_is_what_the_lesson_files_give_for_other_requests(self):
        keys = json.loads((FIXTURES / "keys.json").read_text(encoding="utf-8"))
        self.assertEqual(keys, json.loads(json.dumps(derive_checking())))
        texts = keys["texts"]
        self.assertEqual([len(texts), len(MADE), len({row[1] for row in texts}), len({row[2] for row in texts}), all((one[1] == other[1]) == (one[2] == other[2]) for one in texts for other in texts), [row[5] for row in texts] == [True] * 18,
                          [place for place, row in enumerate(texts) if not row[6]], len(keys["served"]), len(LISTS), keys["refused"]],
                         [18, 18, 15, 15, True, True, [8, 17], 5, 5, [[{"prompt": "x"}, {"error": "KeyError", "says": "'tenant'"}], [{"tenant": "acme", "model": "m1", "system": "s1", "prompt": "x"}, {"error": "KeyError", "says": "'params'"}],
                                                                [{"tenant": "acme", "model": "m1", "system": "s1", "params": {}}, {"error": "KeyError", "says": "'prompt'"}]]],
                         "two of the eighteen requests made by hand have a temperature above zero; fifteen different texts give fifteen different keys")


if __name__ == "__main__":
    unittest.main()
