"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every walk down the chain is
compared with one read off what each model does with the request, in which no
error is raised or caught (lesson_support.py). The seeded property checks and
the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, walked
from model_fallback import practice_answer, solution
from model_fallback.solution import CALLS, MODELS, REQUESTS, ask, ask_shipped, call

R1, R2, R3, R4 = REQUESTS


def made(function, request, models=MODELS, log=CALLS):
    """What a function does with a request: how it ends, with what, and the
    models it called, read from the log of calls of the file it is in."""
    before = len(log)
    try:
        result = function(request, models)
        end = ("answered", result["model"])
    except ValueError as error:
        result, end = None, ("passed on", str(error))
    except RuntimeError as error:
        result, end = None, ("no model answered", str(error))
    return end, [model for _, model in log[before:]], result


def script(**does):
    return {"id": "x", "what": "", "does": does}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_models_and_four_requests(self):
        self.assertEqual(MODELS, ["large", "medium", "small"])
        self.assertEqual([request["id"] for request in REQUESTS], ["r1", "r2", "r3", "r4"])
        for request in REQUESTS:
            self.assertEqual(sorted(request), ["does", "id", "what"])
            self.assertTrue(set(request["does"]) <= set(MODELS))
            self.assertTrue(set(request["does"].values()) <= {"times out", "is busy", "refuses"})
        self.assertEqual(R3["does"], {"large": "refuses", "medium": "refuses"}, "the two strict models refuse the request that is wrong, and the small one answers it")

    def test_the_stand_in_answers_or_raises_the_error_of_a_client_library(self):
        before = len(CALLS)
        self.assertEqual(call("large", R1), "an answer from large")
        with self.assertRaisesRegex(TimeoutError, r"^large did not answer in time$"):
            call("large", R2)
        with self.assertRaisesRegex(ConnectionError, r"^large is busy$"):
            call("large", R4)
        with self.assertRaisesRegex(ValueError, r"^medium refused the request: the field messages is missing$"):
            call("medium", R3)
        self.assertEqual(call("small", R3), "an answer from small")
        self.assertEqual(CALLS[before:], [("r1", "large"), ("r2", "large"), ("r4", "large"), ("r3", "medium"), ("r3", "small")], "every call is written down, also one that fails")

    def test_ask_goes_on_to_the_next_model_after_a_timeout_or_a_busy_model(self):
        end, called, result = made(ask, R1)
        self.assertEqual((end, called, result), (("answered", "large"), ["large"], {"model": "large", "answer": "an answer from large", "failed": []}))
        end, called, result = made(ask, R2)
        self.assertEqual((end, called, result["failed"]), (("answered", "medium"), ["large", "medium"], ["large: TimeoutError"]))
        end, called, result = made(ask, R4)
        self.assertEqual((end, called, result["failed"]), (("answered", "small"), ["large", "medium", "small"], ["large: ConnectionError", "medium: TimeoutError"]))
        self.assertEqual(result["answer"], "an answer from small")

    def test_a_request_that_is_wrong_is_passed_on_at_once(self):
        end, called, _ = made(ask, R3)
        self.assertEqual((end, called), (("passed on", "large refused the request: the field messages is missing"), ["large"]))
        late = script(large="times out", medium="refuses")
        end, called, _ = made(ask, late)
        self.assertEqual((end, called), (("passed on", "medium refused the request: the field messages is missing"), ["large", "medium"]), "also when the refusal comes from the second model")

    def test_an_error_that_nobody_expected_is_passed_on_as_it_is(self):
        def broken(model, request):
            CALLS.append((request["id"], model))
            return request["prompt"]
        original = solution.call
        solution.call = broken
        try:
            before = len(CALLS)
            with self.assertRaises(KeyError) as caught:
                ask(R1, MODELS)
            self.assertEqual((str(caught.exception), len(CALLS) - before), ("'prompt'", 1), "a mistake in our own code shows itself at the first call")
            before = len(CALLS)
            with self.assertRaisesRegex(RuntimeError, r"^no model answered$"):
                ask_shipped(R1, MODELS)
            self.assertEqual(len(CALLS) - before, 3, "as shipped it is tried on every model, and then hidden behind another error")
        finally:
            solution.call = original
        self.assertEqual(ask(R1, MODELS)["model"], "large", "the stand-in is back")

    def test_when_every_model_times_out_or_is_busy_nobody_answers(self):
        down = script(large="times out", medium="is busy", small="times out")
        end, called, _ = made(ask, down)
        self.assertEqual((end, called), (("no model answered", "no model answered (large: TimeoutError, medium: ConnectionError, small: TimeoutError)"), MODELS))
        self.assertEqual(made(ask, R1, [])[:2], (("no model answered", "no model answered ()"), []), "a chain of no models answers nothing")
        self.assertEqual(made(ask, R2, ["large"])[:2], (("no model answered", "no model answered (large: TimeoutError)"), ["large"]))

    def test_what_shipped_lets_the_small_model_answer_a_request_that_is_wrong(self):
        end, called, result = made(ask_shipped, R3)
        self.assertEqual((end, called, result), (("answered", "small"), MODELS, {"model": "small", "answer": "an answer from small"}))
        self.assertEqual([made(ask_shipped, request)[0] for request in REQUESTS], [("answered", "large"), ("answered", "medium"), ("answered", "small"), ("answered", "small")], "as shipped nothing is ever passed on")
        self.assertEqual(made(ask_shipped, script(large="refuses", medium="refuses", small="refuses"))[0], ("no model answered", "no model answered"), "and when the last model refuses as well, the reason is lost")

    def test_both_policies_equal_a_walk_read_off_what_each_model_does(self):
        cases = list(REQUESTS) + [script(large="times out", medium="refuses"), script(large="is busy", medium="is busy", small="refuses"), script(small="refuses"),
                                  script(large="times out", medium="is busy", small="times out"), script(large="refuses", medium="refuses", small="refuses")]
        for request in cases:
            for function, passes_on in ((ask, True), (ask_shipped, False)):
                want = walked(request, MODELS, passes_on)
                end, called, result = made(function, request)
                self.assertEqual((end[0], called), (want["outcome"], want["called"]), (request["does"], function.__name__))
                if want["outcome"] == "answered":
                    self.assertEqual(result["model"], want["model"])
                    if passes_on:
                        self.assertEqual(result["failed"], want["failed"])

    def test_the_four_requests_take_nine_calls_as_shipped_and_seven_with_the_rule(self):
        self.assertEqual([len(made(ask_shipped, request)[1]) for request in REQUESTS], [1, 2, 3, 3])
        self.assertEqual([len(made(ask, request)[1]) for request in REQUESTS], [1, 2, 1, 3])

    def test_an_except_clause_catches_the_types_it_names_and_what_derives_from_them(self):
        def reset(model, request):
            CALLS.append((request["id"], model))
            if model == "large":
                raise ConnectionResetError("the connection was reset")
            return "an answer from " + model
        original = solution.call
        solution.call = reset
        try:
            result = ask(R1, MODELS)
        finally:
            solution.call = original
        self.assertEqual((result["model"], result["failed"]), ("medium", ["large: ConnectionResetError"]), "a reset connection is a kind of ConnectionError")

        def denied(model, request):
            CALLS.append((request["id"], model))
            raise PermissionError("the key file cannot be read")
        solution.call = denied
        try:
            before = len(CALLS)
            with self.assertRaises(PermissionError):
                ask(R1, MODELS)
            self.assertEqual(len(CALLS) - before, 1, "an error of the system that is neither a timeout nor a connection is no reason to fall back")
        finally:
            solution.call = original
        self.assertTrue(issubclass(PermissionError, OSError) and not issubclass(PermissionError, (TimeoutError, ConnectionError)))
        self.assertTrue(issubclass(ConnectionResetError, ConnectionError) and issubclass(TimeoutError, OSError) and issubclass(ConnectionError, OSError))
        self.assertFalse(issubclass(ValueError, OSError) or issubclass(KeyError, (TimeoutError, ConnectionError)))
        self.assertTrue(issubclass(ValueError, Exception) and issubclass(KeyError, Exception), "which is why what shipped caught them all")

    def test_every_result_has_a_list_of_its_own_for_what_failed(self):
        first, second = ask(R2, MODELS), ask(R2, MODELS)
        self.assertEqual(first["failed"], second["failed"])
        self.assertIsNot(first["failed"], second["failed"])

    def test_inputs_are_not_modified(self):
        requests, models = copy.deepcopy(REQUESTS), list(MODELS)
        for request in REQUESTS:
            made(ask, request)
            made(ask_shipped, request)
            practice_answer.outcome(request, "medium")
        self.assertEqual((REQUESTS, MODELS), (requests, models))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its ask_within replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def ask_within(request, models, weakest):")
        end = starter.index("def outcome(request, weakest):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: r4 may go no further than the medium model, and large and medium both fail it; got: small answers\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_asks_everyone_when_the_allowed_models_fail(self):
        everyone = '''def ask_within(request, models, weakest):
    try:
        return ask(request, models[:models.index(weakest) + 1])
    except RuntimeError:
        return ask(request, models)'''
        self.assertEqual(self.first_line_of(everyone), "NOT OK: r4 may go no further than the medium model, and large and medium both fail it; got: small answers")

    def test_starter_check_catches_a_version_that_cuts_the_weakest_model_off_too(self):
        one_short = '''def ask_within(request, models, weakest):
    return ask(request, models[:models.index(weakest)])'''
        self.assertEqual(self.first_line_of(one_short), "NOT OK: the weakest model that may answer is still allowed to; for r2 got: no model answers")

    def test_starter_check_catches_a_version_that_always_stops_at_the_second_model(self):
        fixed = '''def ask_within(request, models, weakest):
    return ask(request, models[:2])'''
        self.assertEqual(self.first_line_of(fixed), "NOT OK: with small as the weakest model nothing changes, and with large only the large model is asked; got: no model answers, and large answers")

    def test_starter_check_catches_a_version_that_swallows_the_error_of_a_wrong_request(self):
        swallowed = '''def ask_within(request, models, weakest):
    try:
        return ask(request, models[:models.index(weakest) + 1])
    except ValueError:
        return None'''
        self.assertEqual(self.first_line_of(swallowed), "NOT OK: a request that is wrong is still passed on at once; for r3 got: nothing at all")

    def test_a_version_that_collects_the_models_in_a_loop_also_prints_the_expected_output(self):
        other = '''def ask_within(request, models, weakest):
    allowed = []
    for model in models:
        allowed.append(model)
        if model == weakest:
            break
    return ask(request, allowed)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_ends_the_chain_at_the_weakest_model_that_may_answer(self):
        outcome, within = practice_answer.outcome, practice_answer.ask_within
        self.assertEqual([outcome(request, "medium") for request in REQUESTS], ["large answers", "medium answers", "passed on: ValueError", "no model answers"])
        self.assertEqual([outcome(request, "small") for request in REQUESTS], ["large answers", "medium answers", "passed on: ValueError", "small answers"])
        self.assertEqual([outcome(request, "large") for request in REQUESTS], ["large answers", "no model answers", "passed on: ValueError", "no model answers"])
        with self.assertRaisesRegex(RuntimeError, r"^no model answered \(large: ConnectionError, medium: TimeoutError\)$"):
            within(R4, MODELS, "medium")
        self.assertEqual(within(R2, MODELS, "medium"), {"model": "medium", "answer": "an answer from medium", "failed": ["large: TimeoutError"]})
        with self.assertRaisesRegex(ValueError, r"'huge' is not in list"):
            within(R1, MODELS, "huge")
        for request in REQUESTS:
            for weakest in MODELS:
                want = walked(request, MODELS[:MODELS.index(weakest) + 1], True)
                text = want["model"] + " answers" if want["outcome"] == "answered" else {"passed on": "passed on: ValueError", "no model answered": "no model answers"}[want["outcome"]]
                self.assertEqual(outcome(request, weakest), text, (request["id"], weakest))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def ask_within(request, models, weakest):"))
        self.assertEqual(segment(answer, "def outcome(request, weakest):"), segment(starter, "def outcome(request, weakest):"))
        self.assertEqual(segment(starter, 'MODELS = ["large", "medium", "small"]', "def ask(request, models):"), segment(text, 'MODELS = ["large", "medium", "small"]', "def ask_shipped("), "the practice has the models, the requests, and the stand-in of the worked example")
        self.assertEqual(segment(starter, "def ask(request, models):", "def ask_within(request, models, weakest):"), segment(text, "def ask(request, models):", 'if __name__ == "__main__":'), "and its ask, unchanged")


def told(function, request, models, log=CALLS):
    """One walk down a chain as the animation needs it: how it ended, who
    answered, the models that were called, what failed before the end, and
    the message of an error that was passed on."""
    end, called, result = made(function, request, models, log)
    return {"outcome": end[0], "model": result["model"] if result else None, "called": called,
            "failed": result.get("failed", []) if result else [], "error": end[1] if end[0] == "passed on" else None}


def derive_trace():
    """Everything the animation needs, from the real functions: for every
    request what each model does with it, and the walk down the chain as
    shipped, with the rule, and with the practice answer's chain that ends at
    the medium model, then the calls of the first two in all. The animation's
    JavaScript port must reproduce this exactly."""
    requests = []
    for request in REQUESTS:
        requests.append({"id": request["id"], "what": request["what"], "does": [request["does"].get(model, "answers") for model in MODELS],
                         "shipped": told(ask_shipped, request, MODELS), "rule": told(ask, request, MODELS),
                         "floor": told(lambda item, models: practice_answer.ask_within(item, models, "medium"), request, MODELS, practice_answer.CALLS)})
    return {"models": MODELS, "requests": requests, "floor": "medium",
            "calls": {"shipped": sum(len(entry["shipped"]["called"]) for entry in requests), "rule": sum(len(entry["rule"]["called"]) for entry in requests)}}


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on requests.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_requests_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"models": MODELS, "requests": REQUESTS, "floor": "medium"})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["calls"], {"shipped": 9, "rule": 7})
        third = trace["requests"][2]
        self.assertEqual((third["does"], third["shipped"]["model"], third["shipped"]["called"]), (["refuses", "refuses", "answers"], "small", MODELS))
        self.assertEqual(third["rule"], {"outcome": "passed on", "model": None, "called": ["large"], "failed": [], "error": "large refused the request: the field messages is missing"})
        self.assertEqual([entry["floor"]["outcome"] for entry in trace["requests"]], ["answered", "answered", "passed on", "no model answered"])
        self.assertEqual(trace["requests"][3]["rule"]["failed"], ["large: ConnectionError", "medium: TimeoutError"])


if __name__ == "__main__":
    unittest.main()
