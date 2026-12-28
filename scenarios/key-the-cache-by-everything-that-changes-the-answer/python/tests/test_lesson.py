"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the nine requests of the lesson, by hand, and on requests made for
one purpose each; the key of the rule is held against the text it is made of
and against a second way to make a key, without JSON and without a hash. The
same functions on a seeded day of requests are measured in
test_measurements.py."""
import hashlib
import json
import random
import unittest

from lesson_support import PACKAGE, exact, expected, run_alone, run_source_alone
from trace_support import BASE, MADE, other, text_of
from cache_key import practice_answer, starter
from cache_key.solution import FIELDS, LONG, REQUESTS, ROWS, by_all, by_prompt, counted, made_for, serve, told

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def cacheable(request):"):STUB.index("def serve(requests):")]
FIRST = "NOT OK: two requests with a temperature of 0.8 are served as {}; the second must be a call of its own, since the caller asks for another answer every time\n"
SECOND = "NOT OK: two requests with a temperature of 0 are served as {}; the second must come from the cache, since nothing in the answer varies\n"
THIRD = "NOT OK: two requests that name no temperature are served as {}; no temperature counts as zero, so the second must come from the cache\n"
FOURTH = "NOT OK: two requests with a temperature of 0.0 are served as {}; zero written with a point is zero too, so the second must come from the cache\n"
HIT, MISSES = "[(False, 1), (True, 1)]", "[(False, 1), (False, 2)]"


def edited(body):
    """The starter with another body of cacheable."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def cacheable(request):\n{body}\n\n\n")


def seeded_requests(rng, count):
    """Requests that differ in few things, so that many of them ask the same."""
    made = []
    for number in range(count):
        made.append({"id": number, "tenant": rng.choice(["acme", "bolt"]), "model": rng.choice(["m1", "m1", "m2"]), "system": rng.choice(["s1", "s2"]),
                     "params": {"temperature": 0, "max_tokens": rng.choice([50, 200, 200])}, "prompt": rng.choice(["refund time?", "invoice copy?", "reset a password"])})
    return made


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_nine_requests_that_differ_in_one_thing_from_the_first(self):
        first = REQUESTS[0]
        differs = [[name for name in ("tenant", "model", "system", "params", "prompt") if request[name] != first[name]] for request in REQUESTS]
        self.assertEqual([len(REQUESTS), [request["id"] for request in REQUESTS], [list(request) for request in REQUESTS] == [["id", "tenant", "model", "system", "params", "prompt"]] * 9, differs, FIELDS, LONG,
                          list(REQUESTS[1]["params"]), REQUESTS[1]["params"] == LONG, REQUESTS[0]["params"] is LONG, REQUESTS[5]["params"], len(ROWS), [request["prompt"] for request in REQUESTS].count("refund time?")],
                         [9, [1, 2, 3, 4, 5, 6, 7, 8, 9], True, [[], [], ["tenant"], ["model"], ["system"], ["params"], ["tenant", "prompt"], ["tenant"], ["system"]], ("tenant", "model", "system", "params", "prompt"),
                          {"temperature": 0, "max_tokens": 200}, ["max_tokens", "temperature"], True, True, {"temperature": 0, "max_tokens": 50}, 9, 8],
                         "the second request is the first with the two params in another order; the third to the sixth each change one thing that changes the answer: the tenant, the model, the system prompt and the limit of the answer; the eighth and the ninth "
                         "ask what the third and the fifth asked")

    def test_the_python_constructs_do_what_the_page_says(self):
        rows = []
        for number, name, limit in [(1, "a", 5), (2, "b", 6)]:
            rows.append({"id": number, "name": name, "limit": limit})
        copy = dict(BASE)
        copy["tenant"] = "bolt"
        self.assertEqual([json.dumps({"b": 1, "a": {"d": 2, "c": 3}}, sort_keys=True, separators=(",", ":")), json.dumps({"b": 1, "a": 2}), json.dumps({"b": 1, "a": 2}, sort_keys=True), json.dumps(0), json.dumps(0.0), json.dumps(["b", "a"], sort_keys=True),
                          json.dumps({"a": None, "b": True, "c": "x"}, separators=(",", ":")), "refund".encode("utf-8"), hashlib.sha256(b"").hexdigest(), len(hashlib.sha256(b"refund").hexdigest()), hashlib.sha256(b"a").hexdigest() == hashlib.sha256(b"a").hexdigest(),
                          hashlib.sha256(b"a").hexdigest() == hashlib.sha256(b"b").hexdigest(), rows, "a" in {"a": 1}, "b" in {"a": 1}, BASE["tenant"], copy["params"] is BASE["params"], f"{3:>2}|", f"{0.8!s:<6}|", f"{'none'!s:<6}|", (True, "x")[0], 2 + True, 2 + False],
                         ['{"a":{"c":3,"d":2},"b":1}', '{"b": 1, "a": 2}', '{"a": 2, "b": 1}', "0", "0.0", '["b", "a"]', '{"a":null,"b":true,"c":"x"}', b"refund", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", 64, True, False,
                          [{"id": 1, "name": "a", "limit": 5}, {"id": 2, "name": "b", "limit": 6}], True, False, "acme", True, " 3|", "0.8   |", "none  |", True, 3, 2],
                         "with sort_keys the names of a dictionary come in sorted order, also inside another dictionary, and a list keeps its order; the separators leave the blanks out; the hash of a text has 64 letters and digits whatever the text; "
                         "and a copy made with dict has its own top and shares what is inside")
        with self.assertRaises(TypeError):
            hashlib.sha256("a text and not bytes")
        with self.assertRaises(ValueError):
            list(zip([1, 2], [1], strict=True))

    def test_by_prompt_gives_the_prompt_as_it_is(self):
        self.assertEqual([by_prompt(REQUESTS[0]), by_prompt(REQUESTS[6]), by_prompt({"prompt": "X  y"}), [by_prompt(request) == by_prompt(REQUESTS[0]) for request in REQUESTS]],
                         ["refund time?", "invoice copy?", "X  y", [True, True, True, True, True, True, False, True, True]], "as shipped eight of the nine requests have one key")
        with self.assertRaises(KeyError):
            by_prompt({"tenant": "acme"})

    def test_by_all_gives_one_key_for_the_same_content_and_another_for_every_field_that_changes_the_answer(self):
        keys = [by_all(request) for request in MADE]
        groups = [keys.index(key) for key in keys]
        self.assertEqual([groups, len(set(keys)), [len(key) for key in set(keys)] == [64] * 15, all(set(key) <= set("0123456789abcdef") for key in keys), keys == [hashlib.sha256(text_of(request).encode("utf-8")).hexdigest() for request in MADE],
                          keys == [by_all(request) for request in MADE], text_of(BASE)],
                         [[0, 0, 0, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12, 13, 14, 15, 16, 17], 15, True, True, True, True, '{"model":"m1","params":{"max_tokens":200,"temperature":0},"prompt":"refund time?","system":"s1","tenant":"acme"}'],
                         "the first three requests give one key: the second has its names in another order, and the third has another id and a user, which do not change the answer. Another tenant, model, system prompt, prompt or limit gives another key. Two params "
                         "with the same content in another order give one key, and a list in another order gives another, since the order of a list can mean something")
        self.assertEqual([by_all(other(params={"temperature": 0, "max_tokens": 200})) == by_all(other(params={"temperature": 0.0, "max_tokens": 200})), json.dumps(0) == json.dumps(0.0), by_all(other(prompt="Refund time?")) == by_all(BASE),
                          by_all(other(prompt="refund  time?")) == by_all(BASE)], [False, False, False, False],
                         "a zero with a point is written otherwise than a zero without one, so the two give two keys: a hit is lost there, and no wrong answer is given. A capital letter or a second blank in the prompt gives another key too")
        rng = random.Random(1702)
        requests = seeded_requests(rng, 300)
        for one in requests[:60]:
            for another in requests[:60]:
                self.assertEqual(by_all(one) == by_all(another), exact(one) == exact(another), (one, another))

    def test_by_all_refuses_a_request_without_one_of_the_fields_and_a_value_that_json_cannot_write(self):
        for request, missing in (({"prompt": "x"}, "tenant"), ({"tenant": "acme", "model": "m1", "system": "s1", "prompt": "x"}, "params"), ({"tenant": "acme", "model": "m1", "system": "s1", "params": {}}, "prompt")):
            with self.assertRaises(KeyError) as caught:
                by_all(request)
            self.assertEqual(caught.exception.args, (missing,), request)
        with self.assertRaises(TypeError):
            by_all(other(params={"max_tokens": 200, "stop": {"a", "b"}}))
        self.assertEqual(len(by_all(other(params={}))), 64, "the params may be empty: only made_for asks for the limit")

    def test_made_for_names_the_settings_that_an_answer_depends_on(self):
        self.assertEqual([made_for(request) for request in REQUESTS] + [made_for(other(tenant="crest", params={"max_tokens": 7}))],
                         ["acme m1 s1 200", "acme m1 s1 200", "bolt m1 s1 200", "acme m2 s1 200", "acme m1 s2 200", "acme m1 s1 50", "bolt m1 s1 200", "bolt m1 s1 200", "acme m1 s2 200", "crest m1 s1 7"])
        with self.assertRaises(KeyError):
            made_for(other(params={}))

    def test_serve_answers_from_the_cache_only_when_the_key_is_there(self):
        calls = []

        def noted(request):
            calls.append(request["id"])
            return request["prompt"]

        some = [other(id=1), other(id=2, tenant="bolt"), other(id=3, prompt="x"), other(id=4, tenant="crest"), other(id=5, prompt="x", tenant="bolt")]
        self.assertEqual([serve(some, noted), calls, serve([], by_prompt), serve(some[:1], by_prompt), serve(some, by_all), serve(some + some, by_all)[5:], type(serve(some, by_prompt)[0]), serve(some, by_prompt) is not serve(some, by_prompt)],
                         [[(False, "acme m1 s1 200"), (True, "acme m1 s1 200"), (False, "acme m1 s1 200"), (True, "acme m1 s1 200"), (True, "acme m1 s1 200")], [1, 2, 3, 4, 5], [], [(False, "acme m1 s1 200")],
                          [(False, "acme m1 s1 200"), (False, "bolt m1 s1 200"), (False, "acme m1 s1 200"), (False, "crest m1 s1 200"), (False, "bolt m1 s1 200")],
                          [(True, "acme m1 s1 200"), (True, "bolt m1 s1 200"), (True, "acme m1 s1 200"), (True, "crest m1 s1 200"), (True, "bolt m1 s1 200")], tuple, True],
                         "the key is made once for every request; the first request with a key is a call, and every later one gets what was kept for the first; every call of serve starts with an empty cache")

    def test_told_and_counted_say_what_was_served(self):
        self.assertEqual([told(BASE, (False, "acme m1 s1 200")), told(BASE, (True, "acme m1 s1 200")), told(BASE, (True, "bolt m1 s1 200")), told(BASE, (False, "bolt m1 s1 200")), counted([], []), counted([BASE], [(False, "acme m1 s1 200")]),
                          counted([BASE, BASE, BASE], [(False, "acme m1 s1 200"), (True, "acme m1 s1 200"), (True, "bolt m1 s1 200")]), counted([BASE, BASE], [(False, "bolt m1 s1 200"), (True, "acme m1 s1 50")])],
                         ["call", "cache", "cache: bolt m1 s1 200", "call", (0, 0), (0, 0), (2, 1), (1, 1)], "a call is a call whatever it made; only an answer from the cache can be one that was made for other settings")
        with self.assertRaises(ValueError):
            counted([BASE, BASE], [(False, "acme m1 s1 200")])

    def test_as_shipped_six_of_nine_requests_get_an_answer_that_was_made_for_other_settings(self):
        before = serve(REQUESTS, by_prompt)
        words = [[name for name, got, wanted in zip(("tenant", "model", "system", "limit"), settings.split(), made_for(request).split()) if got != wanted] for request, (cached, settings) in zip(REQUESTS, before)]
        self.assertEqual([[told(request, pair) for request, pair in zip(REQUESTS, before)], counted(REQUESTS, before), len({by_prompt(request) for request in REQUESTS}), words, [cached for cached, settings in before]],
                         [["call", "cache", "cache: acme m1 s1 200", "cache: acme m1 s1 200", "cache: acme m1 s1 200", "cache: acme m1 s1 200", "call", "cache: acme m1 s1 200", "cache: acme m1 s1 200"], (7, 6), 2,
                          [[], [], ["tenant"], ["model"], ["system"], ["limit"], [], ["tenant"], ["system"]], [False, True, True, True, True, True, False, True, True]],
                         "as shipped seven of the nine requests are answered from the cache, and six of them with the answer that was made for the first request: for another tenant, another model, another system prompt or another limit")

    def test_with_the_rule_three_of_nine_requests_come_from_the_cache_and_each_gets_its_own_answer(self):
        after = serve(REQUESTS, by_all)
        self.assertEqual([[told(request, pair) for request, pair in zip(REQUESTS, after)], counted(REQUESTS, after), len({by_all(request) for request in REQUESTS}), [settings for cached, settings in after] == [made_for(request) for request in REQUESTS],
                          serve(REQUESTS, exact) == after],
                         [["call", "cache", "call", "call", "call", "call", "call", "cache", "cache"], (3, 0), 6, True, True],
                         "with the rule the second request gets the answer of the first, and the eighth and the ninth those of the third and the fifth; the six other requests are calls of the model, one for each key")
        rng = random.Random(1703)
        for _ in range(40):
            requests = seeded_requests(rng, rng.randint(0, 60))
            pairs = serve(requests, by_all)
            self.assertEqual([counted(requests, pairs)[1], pairs, len(requests) - counted(requests, pairs)[0]], [0, serve(requests, exact), len({exact(request) for request in requests})], requests)

    def test_a_key_with_too_much_in_it_never_hits_and_one_that_keeps_the_order_of_the_names_misses_the_second_request(self):
        with_id = serve(REQUESTS, lambda request: (request["id"], by_all(request)))
        as_written = serve(REQUESTS, lambda request: json.dumps({name: request[name] for name in FIELDS}))
        self.assertEqual([counted(REQUESTS, with_id), counted(REQUESTS, as_written), [cached for cached, settings in as_written]], [(0, 0), (2, 0), [False, False, False, False, False, False, False, True, True]],
                         "with the id in the key no request is ever answered from the cache; and without sorted names the second request, which has its params in another order, is a call of its own")

    def test_inputs_are_not_modified(self):
        before = repr(REQUESTS)
        serve(REQUESTS, by_prompt)
        serve(REQUESTS, by_all)
        for request in REQUESTS:
            by_all(request)
            made_for(request)
        self.assertEqual([repr(REQUESTS), list(REQUESTS[1]["params"]), repr(LONG)], [before, ["max_tokens", "temperature"], "{'temperature': 0, 'max_tokens': 200}"],
                         "the requests are as they were, and the params of the second still have their names in the order they came in")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format(HIT))

    def test_starter_as_shipped_keeps_every_answer_and_makes_its_keys_as_the_worked_example_does(self):
        shipped = starter.serve(starter.REQUESTS)
        self.assertEqual([starter.FIELDS, practice_answer.FIELDS, [starter.cacheable(request) for request in starter.REQUESTS], shipped, [request["params"].get("temperature", "none") for request in starter.REQUESTS], starter.REQUESTS == practice_answer.REQUESTS,
                          [request["id"] for request in starter.REQUESTS], len({starter.by_all(request) for request in starter.REQUESTS})],
                         [FIELDS, FIELDS, [True] * 7, [(False, 1), (True, 1), (False, 2), (True, 2), (True, 2), (False, 3), (True, 3)], [0, 0, 0.8, 0.8, 0.8, "none", "none"], True, [1, 2, 3, 4, 5, 6, 7], 3],
                         "the practice file has seven requests with three keys: two with a temperature of 0, three with 0.8 and two that name none; as shipped four of them come from the cache, two of them with an answer that was meant to vary")
        for module in (starter, practice_answer):
            for request in MADE:
                self.assertEqual(module.by_all(request), by_all(request), (module.__name__, request))
            for request in ({"prompt": "x"}, {"tenant": "acme", "model": "m1", "system": "s1", "prompt": "x"}):
                with self.assertRaises(KeyError):
                    module.by_all(request)

    def test_starter_check_catches_a_version_that_looks_for_the_temperature_in_the_request_itself(self):
        result = run_source_alone(edited('    return request.get("temperature", 0) == 0'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format(HIT)])

    def test_starter_check_catches_a_version_that_never_uses_the_cache(self):
        result = run_source_alone(edited("    return False"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format(MISSES)])

    def test_starter_check_catches_a_version_that_needs_the_temperature_to_be_named(self):
        result = run_source_alone(edited('    return request["params"]["temperature"] == 0'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("a KeyError")])

    def test_starter_check_catches_a_version_that_compares_the_temperature_as_a_text(self):
        result = run_source_alone(edited('    return str(request["params"].get("temperature", 0)) == "0"'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH.format(MISSES)])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in ('    return not request["params"].get("temperature")', '    return "temperature" not in request["params"] or request["params"]["temperature"] == 0',
                     '    heat = request["params"].get("temperature", 0)\n    if heat > 0:\n        return False\n    return True'):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["2 from the cache, 5 calls of the model", "OK"])
        self.assertIn("Expected:   2 from the cache, 5 calls of the model\n", STUB)

    def test_answer_serves_a_request_that_varies_by_a_call_every_time_and_keeps_no_answer_of_it(self):
        cold, warm, bare = practice_answer.REQUESTS[0], practice_answer.REQUESTS[2], practice_answer.REQUESTS[5]
        able = practice_answer.cacheable
        self.assertEqual([[able(other(params=params)) for params in ({"temperature": 0}, {"temperature": 0.0}, {"temperature": 0.8}, {}, {"temperature": 1}, {"temperature": 0.0001}, {"max_tokens": 5})], practice_answer.serve(practice_answer.REQUESTS),
                          practice_answer.serve([warm, warm, warm]), practice_answer.serve([warm, cold, warm, cold, bare, warm, bare]), practice_answer.serve([cold, cold, cold]), practice_answer.serve([])],
                         [[True, True, False, True, False, False, True], [(False, 1), (True, 1), (False, 2), (False, 3), (False, 4), (False, 5), (True, 5)], [(False, 1), (False, 2), (False, 3)],
                          [(False, 1), (False, 2), (False, 3), (True, 2), (False, 4), (False, 5), (True, 4)], [(False, 1), (True, 1), (True, 1)], []],
                         "a request with a temperature above zero is a call every time, and its answer is not kept; requests with a temperature of zero, or with none, are answered from the cache from the second time on, also when requests that vary come in between")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def cacheable(request):")
        stub_tail = stub_rest[stub_rest.index("def serve(requests):"):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def cacheable(request):", region)
        self.assertIn("temperature", region)
        self.assertNotIn('"temperature"', SHIPPED)


if __name__ == "__main__":
    unittest.main()
