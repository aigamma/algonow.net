"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every walk down the chain is
compared with one read off what each model does with the request, in which no
error is raised or caught (lesson_support.py). The last pin the page's
animation, its further inputs and the limits of what it can draw. The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import re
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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: for every
    request what each model does with it, and the walk down the chain as
    shipped, with the rule, and with the practice answer's chain that ends at
    the middle model, then the calls of the first two in all. The lesson's
    chain and requests by default, or any input of the same fields (the
    models, the requests and the model the practice chain ends at), as the
    figure's further inputs are. The animation's JavaScript port must
    reproduce this exactly."""
    if data is None:
        data = {"models": MODELS, "requests": REQUESTS, "floor": "medium"}
    models, floor = data["models"], data["floor"]
    requests = []
    for request in data["requests"]:
        requests.append({"id": request["id"], "what": request["what"], "does": [request["does"].get(model, "answers") for model in models],
                         "shipped": told(ask_shipped, request, models), "rule": told(ask, request, models),
                         "floor": told(lambda item, chain: practice_answer.ask_within(item, chain, floor), request, models, practice_answer.CALLS)})
    return {"models": models, "requests": requests, "floor": floor,
            "calls": {"shipped": sum(len(entry["shipped"]["called"]) for entry in requests), "rule": sum(len(entry["rule"]["called"]) for entry in requests)}}


# The limits of the figure (modelFallbackModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any chain and requests whose captions it cannot state truthfully or whose picture it cannot hold.
PREFIX = "these requests cannot be drawn truthfully: "
FIELDS = ["models", "requests", "floor"]
REQUEST_FIELDS = ["id", "what", "does"]
MODEL_COUNT = 3
REQUEST_COUNT = 4
NAME_MAX = 16
LABEL_MAX = 27
ERRORS = ["times out", "is busy", "refuses"]
PACE = 60
NAME = re.compile(r"[a-z]+")
ID = re.compile(r"[a-z][a-z0-9]*")
WORDS = re.compile(r"[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?")
DURATION = {"intro": 4.2, "healthy": 3.6, "slow": 4.2, "wrongShipped": 4.6, "wrongRule": 4.2, "down": 4.4, "totals": 4.0, "practice": 4.4}
LIMITS = ["fields", "models", "name", "names", "floor", "requests", "request", "id", "ids", "words", "label", "does", "refusals",
          "healthy", "slow", "wrong", "down", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "A chain of 3 models: pro, then standard, then lite. And 4 requests, with what each model does with each of them.",
        "q1: the pro model answers. One call, either way.",
        "q2: the pro model is busy. Another model can help with that, so both versions go on, and the standard model answers.",
        "q3 is wrong: a field is missing. As shipped that is one more error to skip. 3 calls later the lite model answers, and nothing is reported.",
        "With the rule, the refusal of the standard model is not a reason to fall back. It is passed on after 2 calls, and somebody hears of the missing field.",
        "q4: one model is busy and one times out. Both versions reach the lite model, and the result of the new one says what failed before: pro: TimeoutError; standard: ConnectionError.",
        "The 4 requests take 9 calls as shipped and 8 with the rule. The difference is the wrong request.",
        "Practice variation: q4 may go no further than the standard model. Then no model answers it, where the lite one did before.",
    ],
    [
        "A chain of 3 models: primary, then backup, then local. And 4 requests, with what each model does with each of them.",
        "a1: the primary model answers. One call, either way.",
        "a2: the primary model times out. Another model can help with that, so both versions go on, and the backup model answers.",
        "a3 is wrong: a field is missing. As shipped that is one more error to skip. 3 calls later the local model answers, and nothing is reported.",
        "With the rule, the refusal of the primary model is not a reason to fall back. It is passed on after 1 call, and somebody hears of the missing field.",
        "a4: one model is busy and one times out. Both versions reach the local model, and the result of the new one says what failed before: primary: ConnectionError; backup: TimeoutError.",
        "The 4 requests take 9 calls as shipped and 7 with the rule. The difference is the wrong request.",
        "Practice variation: a4 may go no further than the backup model. Then no model answers it, where the local one did before.",
    ],
]


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def plural(count, word):
    return f"{count} {word}{'' if count == 1 else 's'}"


def outcome_text(walk):
    """What the figure writes after a walk, as the model's outcomeText does."""
    if walk["outcome"] == "answered":
        return f"{walk['model']} answers, {plural(len(walk['called']), 'call')}"
    if walk["outcome"] == "passed on":
        return f"passed on: ValueError, {plural(len(walk['called']), 'call')}"
    return f"no model answers, {plural(len(walk['called']), 'call')}"


def captions_of(trace):
    """The eight captions the model writes from a trace, each with its step and the seconds it lasts."""
    models, requests, calls, floor = trace["models"], trace["requests"], trace["calls"], trace["floor"]
    healthy, slow, wrong, down = requests
    practice = f"the {down['floor']['model']} model answers" if down["floor"]["outcome"] == "answered" else "no model answers it"
    texts = [
        ("intro", f"A chain of {len(models)} models: {', then '.join(models)}. And {len(requests)} requests, with what each model does with each of them."),
        ("healthy", f"{healthy['id']}: the {healthy['rule']['model']} model answers. One call, either way."),
        ("slow", f"{slow['id']}: the {slow['rule']['called'][0]} model {slow['does'][0]}. Another model can help with that, so both versions go on, "
                 f"and the {slow['rule']['model']} model answers."),
        ("wrongShipped", f"{wrong['id']} is wrong: a field is missing. As shipped that is one more error to skip. {len(wrong['shipped']['called'])} calls "
                         f"later the {wrong['shipped']['model']} model answers, and nothing is reported."),
        ("wrongRule", f"With the rule, the refusal of the {wrong['rule']['called'][-1]} model is not a reason to fall back. It is passed on after "
                      f"{plural(len(wrong['rule']['called']), 'call')}, and somebody hears of the missing field."),
        ("down", f"{down['id']}: one model is busy and one times out. Both versions reach the {down['rule']['model']} model, and the result of the new "
                 f"one says what failed before: {'; '.join(down['rule']['failed'])}."),
        ("totals", f"The {len(requests)} requests take {calls['shipped']} calls as shipped and {calls['rule']} with the rule. The difference is the wrong "
                   "request."),
        ("practice", f"Practice variation: {down['id']} may go no further than the {floor} model. Then {practice}, where the {down['rule']['model']} one "
                     "did before."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    models, requests, floor = data["models"], data["requests"], data["floor"]
    if not (isinstance(models, list) and len(models) == MODEL_COUNT):
        return "models"
    if not all(isinstance(model, str) and NAME.fullmatch(model) and len(model) <= NAME_MAX for model in models):
        return "name"
    if len(set(models)) != len(models):
        return "names"
    if floor != models[1]:
        return "floor"
    if not (isinstance(requests, list) and len(requests) == REQUEST_COUNT):
        return "requests"
    if not all(keyed(request, REQUEST_FIELDS) for request in requests):
        return "request"
    if not all(isinstance(request["id"], str) and ID.fullmatch(request["id"]) for request in requests):
        return "id"
    ids = [request["id"] for request in requests]
    if len(set(ids)) != len(ids):
        return "ids"
    if not all(isinstance(request["what"], str) and WORDS.fullmatch(request["what"]) for request in requests):
        return "words"
    if any(len(request["id"]) + 2 + len(request["what"]) > LABEL_MAX for request in requests):
        return "label"
    if not all(isinstance(request["does"], dict) and all(model in models and does in ERRORS for model, does in request["does"].items()) for request in requests):
        return "does"
    rows = [[request["does"].get(model, "answers") for model in models] for request in requests]
    if any(index != 2 and "refuses" in row for index, row in enumerate(rows)):
        return "refusals"
    healthy, slow, wrong, down = rows
    if healthy[0] != "answers":
        return "healthy"
    if slow[0] not in ("times out", "is busy") or slow[1] != "answers":
        return "slow"
    if wrong[0] == "answers" or wrong[1] == "answers" or wrong[2] != "answers" or not (wrong[0] == "refuses" or wrong[1] == "refuses"):
        return "wrong"
    if not ("is busy" in down[:2] and "times out" in down[:2] and down[2] == "answers"):
        return "down"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(derive_trace(data))):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# input, the chain of pro, standard and lite or the chain of primary, backup and local with changes, a path and a value each (GONE takes the name away), or a whole
# input. Each is drawn (key None), or refused at the
# first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "the lesson's requests", "base": "lesson", "changes": [], "key": null},
  {"name": "the requests of pro, standard and lite", "base": "pro", "changes": [], "key": null},
  {"name": "the requests of primary, backup and local", "base": "primary", "changes": [], "key": null},
  {"name": "an input without a floor", "base": "pro", "changes": [[["floor"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "pro", "changes": [[["note"], "checked"]], "key": "fields"},
  {"name": "an input with a note in place of its floor", "base": "pro", "changes": [[["floor"], "@gone@"], [["note"], "standard"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [["pro", "standard", "lite"]], "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "pro, standard, lite", "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3, "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "two models", "base": "pro", "changes": [[["models"], ["pro", "standard"]]], "key": "models"},
  {"name": "four models", "base": "pro", "changes": [[["models"], ["pro", "standard", "lite", "tiny"]]], "key": "models"},
  {"name": "models written as a text", "base": "pro", "changes": [[["models"], "pro, standard, lite"]], "key": "models"},
  {"name": "models written as a text of three letters", "base": "pro", "changes": [[["models"], "pro"]], "key": "models"},
  {"name": "models that are null", "base": "pro", "changes": [[["models"], null]], "key": "models"},
  {"name": "models written as an object", "base": "pro", "changes": [[["models"], {"first": "pro", "second": "standard", "third": "lite"}]], "key": "models"},
  {"name": "no models", "base": "pro", "changes": [[["models"], []]], "key": "models"},
  {"name": "a model named with 16 letters", "base": null, "input": {"models": ["professionalplan", "standard", "lite"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"professionalplan": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"professionalplan": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"professionalplan": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": null},
  {"name": "a model named with 17 letters", "base": null, "input": {"models": ["professionalplans", "standard", "lite"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"professionalplans": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"professionalplans": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"professionalplans": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": "name"},
  {"name": "three models named with 16 letters", "base": null, "input": {"models": ["professionalplan", "standardplanfull", "liteplanforsmall"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"liteplanforsmall": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"professionalplan": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"professionalplan": "times out", "standardplanfull": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"professionalplan": "times out", "standardplanfull": "is busy"}}], "floor": "standardplanfull"}, "key": null},
  {"name": "a model named with one letter", "base": null, "input": {"models": ["pro", "standard", "l"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"l": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"pro": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"pro": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"pro": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": null},
  {"name": "a model with an empty name", "base": "pro", "changes": [[["models", 2], ""]], "key": "name"},
  {"name": "a model named with a capital", "base": "pro", "changes": [[["models", 2], "Lite"]], "key": "name"},
  {"name": "a model named with a hyphen", "base": "pro", "changes": [[["models", 2], "lite-plan"]], "key": "name"},
  {"name": "a model named with a digit", "base": "pro", "changes": [[["models", 2], "lite2"]], "key": "name"},
  {"name": "a model named with a space", "base": "pro", "changes": [[["models", 2], "lite plan"]], "key": "name"},
  {"name": "a model named with a new line after it", "base": "pro", "changes": [[["models", 2], "lite\n"]], "key": "name"},
  {"name": "a model named with a letter outside ASCII", "base": "pro", "changes": [[["models", 2], "lîte"]], "key": "name"},
  {"name": "a model named with the Kelvin sign", "base": "pro", "changes": [[["models", 2], "Kelvin"]], "key": "name"},
  {"name": "a model named as a number", "base": "pro", "changes": [[["models", 2], 3]], "key": "name"},
  {"name": "a model named true", "base": "pro", "changes": [[["models", 2], true]], "key": "name"},
  {"name": "a model named null", "base": "pro", "changes": [[["models", 2], null]], "key": "name"},
  {"name": "a model named as a list", "base": "pro", "changes": [[["models", 2], ["lite"]]], "key": "name"},
  {"name": "a model named constructor", "base": null, "input": {"models": ["constructor", "standard", "lite"], "requests": [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"constructor": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"constructor": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"constructor": "times out", "standard": "is busy"}}], "floor": "standard"}, "key": null},
  {"name": "a model named constructor that no request names", "base": null, "input": {"models": ["large", "medium", "constructor"], "requests": [{"id": "r1", "what": "all is well", "does": {}}, {"id": "r2", "what": "the large model is slow", "does": {"large": "times out"}}, {"id": "r3", "what": "a field is missing", "does": {"large": "refuses", "medium": "refuses"}}, {"id": "r4", "what": "two models are down", "does": {"large": "is busy", "medium": "times out"}}], "floor": "medium"}, "key": null},
  {"name": "a request that names constructor, which is not a model", "base": "pro", "changes": [[["requests", 0, "does"], {"constructor": "is busy"}]], "key": "does"},
  {"name": "two models named pro", "base": "pro", "changes": [[["models"], ["pro", "pro", "lite"]]], "key": "names"},
  {"name": "two models named lite, the floor among them", "base": "pro", "changes": [[["models"], ["pro", "lite", "lite"]], [["floor"], "lite"]], "key": "names"},
  {"name": "a floor at the first model", "base": "pro", "changes": [[["floor"], "pro"]], "key": "floor"},
  {"name": "a floor at the last model", "base": "pro", "changes": [[["floor"], "lite"]], "key": "floor"},
  {"name": "a floor that is not a model", "base": "pro", "changes": [[["floor"], "medium"]], "key": "floor"},
  {"name": "a floor with a capital", "base": "pro", "changes": [[["floor"], "Standard"]], "key": "floor"},
  {"name": "a floor that is null", "base": "pro", "changes": [[["floor"], null]], "key": "floor"},
  {"name": "a floor written as a list", "base": "pro", "changes": [[["floor"], ["standard"]]], "key": "floor"},
  {"name": "a floor that is a number", "base": "pro", "changes": [[["floor"], 2]], "key": "floor"},
  {"name": "three requests", "base": "pro", "changes": [[["requests"], [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"pro": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"pro": "times out", "standard": "refuses"}}]]], "key": "requests"},
  {"name": "five requests", "base": "pro", "changes": [[["requests"], [{"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}, {"id": "q2", "what": "the pro model is busy", "does": {"pro": "is busy"}}, {"id": "q3", "what": "no messages field", "does": {"pro": "times out", "standard": "refuses"}}, {"id": "q4", "what": "pro and standard fail", "does": {"pro": "times out", "standard": "is busy"}}, {"id": "q5", "what": "another", "does": {}}]]], "key": "requests"},
  {"name": "no requests", "base": "pro", "changes": [[["requests"], []]], "key": "requests"},
  {"name": "requests written as a text", "base": "pro", "changes": [[["requests"], "q1 q2 q3 q4"]], "key": "requests"},
  {"name": "requests written as a text of four letters", "base": "pro", "changes": [[["requests"], "abcd"]], "key": "requests"},
  {"name": "requests that are null", "base": "pro", "changes": [[["requests"], null]], "key": "requests"},
  {"name": "requests written as an object", "base": "pro", "changes": [[["requests"], {"q1": {"id": "q1", "what": "the lite model is busy", "does": {"lite": "is busy"}}}]], "key": "requests"},
  {"name": "a request without its does", "base": "pro", "changes": [[["requests", 1, "does"], "@gone@"]], "key": "request"},
  {"name": "a request with a note besides", "base": "pro", "changes": [[["requests", 1, "note"], "slow"]], "key": "request"},
  {"name": "a request with a note in place of its words", "base": "pro", "changes": [[["requests", 1, "what"], "@gone@"], [["requests", 1, "note"], "slow"]], "key": "request"},
  {"name": "a request written as a list", "base": "pro", "changes": [[["requests", 1], ["q2", "the pro model is busy", {"pro": "is busy"}]]], "key": "request"},
  {"name": "a request that is null", "base": "pro", "changes": [[["requests", 1], null]], "key": "request"},
  {"name": "a request that is a text", "base": "pro", "changes": [[["requests", 1], "q2"]], "key": "request"},
  {"name": "an id of one letter", "base": "pro", "changes": [[["requests", 0, "id"], "q"]], "key": null},
  {"name": "an id with a capital", "base": "pro", "changes": [[["requests", 0, "id"], "Q1"]], "key": "id"},
  {"name": "an id that starts with a digit", "base": "pro", "changes": [[["requests", 0, "id"], "1q"]], "key": "id"},
  {"name": "an empty id", "base": "pro", "changes": [[["requests", 0, "id"], ""]], "key": "id"},
  {"name": "an id with a hyphen", "base": "pro", "changes": [[["requests", 0, "id"], "q-1"]], "key": "id"},
  {"name": "an id with a space", "base": "pro", "changes": [[["requests", 0, "id"], "q 1"]], "key": "id"},
  {"name": "an id with a new line after it", "base": "pro", "changes": [[["requests", 0, "id"], "q1\n"]], "key": "id"},
  {"name": "an id with a letter outside ASCII", "base": "pro", "changes": [[["requests", 0, "id"], "ç1"]], "key": "id"},
  {"name": "an id that is a number", "base": "pro", "changes": [[["requests", 0, "id"], 1]], "key": "id"},
  {"name": "an id of true", "base": "pro", "changes": [[["requests", 0, "id"], true]], "key": "id"},
  {"name": "an id that is null", "base": "pro", "changes": [[["requests", 0, "id"], null]], "key": "id"},
  {"name": "two requests with the id q2", "base": "pro", "changes": [[["requests", 0, "id"], "q2"]], "key": "ids"},
  {"name": "the requests with ids of letters and digits", "base": "pro", "changes": [[["requests", 0, "id"], "a"], [["requests", 1, "id"], "b2"], [["requests", 2, "id"], "c33"], [["requests", 3, "id"], "dd4"]], "key": null},
  {"name": "words of one character", "base": "pro", "changes": [[["requests", 0, "what"], "?"]], "key": null},
  {"name": "words that are empty", "base": "pro", "changes": [[["requests", 0, "what"], ""]], "key": "words"},
  {"name": "words with a space before them", "base": "pro", "changes": [[["requests", 0, "what"], " the lite model is busy"]], "key": "words"},
  {"name": "words with a space after them", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model is busy "]], "key": "words"},
  {"name": "words of one space", "base": "pro", "changes": [[["requests", 0, "what"], " "]], "key": "words"},
  {"name": "words with two spaces inside", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model  is busy"]], "key": null},
  {"name": "words with a new line after them", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model is busy\n"]], "key": "words"},
  {"name": "words with a tab inside", "base": "pro", "changes": [[["requests", 0, "what"], "the lite\tmodel is busy"]], "key": "words"},
  {"name": "words with a new line inside", "base": "pro", "changes": [[["requests", 0, "what"], "the lite\nmodel is busy"]], "key": "words"},
  {"name": "words with a letter outside ASCII", "base": "pro", "changes": [[["requests", 0, "what"], "the lîte model is busy"]], "key": "words"},
  {"name": "words that are a number", "base": "pro", "changes": [[["requests", 0, "what"], 7]], "key": "words"},
  {"name": "words that are null", "base": "pro", "changes": [[["requests", 0, "what"], null]], "key": "words"},
  {"name": "words written as a list", "base": "pro", "changes": [[["requests", 0, "what"], ["the", "lite", "model"]]], "key": "words"},
  {"name": "a label of 27 characters", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model is busy."]], "key": null},
  {"name": "a label of 28 characters", "base": "pro", "changes": [[["requests", 0, "what"], "the lite model was busy."]], "key": "label"},
  {"name": "a label of 27 characters with an id of 24", "base": "pro", "changes": [[["requests", 3, "id"], "q44444444444444444444444"], [["requests", 3, "what"], "x"]], "key": null},
  {"name": "a label of 28 characters with an id of 25", "base": "pro", "changes": [[["requests", 3, "id"], "q444444444444444444444444"], [["requests", 3, "what"], "x"]], "key": "label"},
  {"name": "a request that names a model not in the chain", "base": "pro", "changes": [[["requests", 0, "does"], {"medium": "is busy"}]], "key": "does"},
  {"name": "a request in which a model answers by name", "base": "pro", "changes": [[["requests", 0, "does"], {"pro": "answers"}]], "key": "does"},
  {"name": "a request in which a model crashes", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": "crashes"}]], "key": "does"},
  {"name": "a request in which a model Times out", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": "Times out"}]], "key": "does"},
  {"name": "a request in which a model is busy as a number", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": 1}]], "key": "does"},
  {"name": "a request in which a model's doing is null", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": null}]], "key": "does"},
  {"name": "a request whose does is a list", "base": "pro", "changes": [[["requests", 0, "does"], ["is busy"]]], "key": "does"},
  {"name": "a request whose does is a text", "base": "pro", "changes": [[["requests", 0, "does"], "lite is busy"]], "key": "does"},
  {"name": "a request whose does is null", "base": "pro", "changes": [[["requests", 0, "does"], null]], "key": "does"},
  {"name": "a first request that names no model", "base": "pro", "changes": [[["requests", 0, "does"], {}]], "key": null},
  {"name": "a refusal in the first request, by a model it never reaches", "base": "pro", "changes": [[["requests", 0, "does"], {"lite": "refuses"}]], "key": "refusals"},
  {"name": "a refusal in the second request, by the model it reaches first", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "refuses"}]], "key": "refusals"},
  {"name": "a refusal in the second request, by a model it never reaches", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "is busy", "lite": "refuses"}]], "key": "refusals"},
  {"name": "a refusal in the fourth request, by the model that answers", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "times out", "standard": "is busy", "lite": "refuses"}]], "key": "refusals"},
  {"name": "a first request at which the first model times out", "base": "pro", "changes": [[["requests", 0, "does"], {"pro": "times out"}]], "key": "healthy"},
  {"name": "a first request at which the first model is busy", "base": "pro", "changes": [[["requests", 0, "does"], {"pro": "is busy", "standard": "is busy"}]], "key": "healthy"},
  {"name": "a first request that every other model fails", "base": "pro", "changes": [[["requests", 0, "does"], {"standard": "times out", "lite": "is busy"}]], "key": null},
  {"name": "a second request that the first model answers", "base": "pro", "changes": [[["requests", 1, "does"], {}]], "key": "slow"},
  {"name": "a second request that the first two models fail", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "is busy", "standard": "times out"}]], "key": "slow"},
  {"name": "a second request at which the first model times out", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "times out"}]], "key": null},
  {"name": "a second request that the last model would fail", "base": "pro", "changes": [[["requests", 1, "does"], {"pro": "is busy", "lite": "times out"}]], "key": null},
  {"name": "a third request that the first model answers", "base": "pro", "changes": [[["requests", 2, "does"], {"standard": "refuses"}]], "key": "wrong"},
  {"name": "a third request that the second model answers", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses"}]], "key": "wrong"},
  {"name": "a third request that no model refuses", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "times out", "standard": "is busy"}]], "key": "wrong"},
  {"name": "a third request that the last model fails too", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "refuses", "lite": "times out"}]], "key": "wrong"},
  {"name": "a third request that every model refuses", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "refuses", "lite": "refuses"}]], "key": "wrong"},
  {"name": "a third request that both first models refuse", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "refuses"}]], "key": null},
  {"name": "a third request refused at the first model, the second timing out", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "refuses", "standard": "times out"}]], "key": null},
  {"name": "a third request refused at the second model, the first busy", "base": "pro", "changes": [[["requests", 2, "does"], {"pro": "is busy", "standard": "refuses"}]], "key": null},
  {"name": "a fourth request at which both first models time out", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "times out", "standard": "times out"}]], "key": "down"},
  {"name": "a fourth request at which both first models are busy", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "is busy", "standard": "is busy"}]], "key": "down"},
  {"name": "a fourth request that the first model answers", "base": "pro", "changes": [[["requests", 3, "does"], {"standard": "is busy"}]], "key": "down"},
  {"name": "a fourth request that the second model answers", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "is busy"}]], "key": "down"},
  {"name": "a fourth request that the last model fails too", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "times out", "standard": "is busy", "lite": "times out"}]], "key": "down"},
  {"name": "a fourth request at which the first model is busy and the second times out", "base": "pro", "changes": [[["requests", 3, "does"], {"pro": "is busy", "standard": "times out"}]], "key": null},
  {"name": "what a request names, in another order", "base": "pro", "changes": [[["requests", 3, "does"], {"standard": "is busy", "pro": "times out"}]], "key": null},
  {"name": "every name, id and label at its longest", "base": null, "input": {"models": ["professionalplan", "standardplanfull", "liteplanforsmall"], "requests": [{"id": "w99999999999999999999999", "what": "x", "does": {"liteplanforsmall": "is busy"}}, {"id": "x99999999999999999999999", "what": "x", "does": {"professionalplan": "times out"}}, {"id": "y99999999999999999999999", "what": "x", "does": {"professionalplan": "times out", "standardplanfull": "refuses"}}, {"id": "z99999999999999999999999", "what": "x", "does": {"professionalplan": "times out", "standardplanfull": "is busy"}}], "floor": "standardplanfull"}, "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
    pro, primary = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "pro": pro, "primary": primary}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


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


PUBLISHED_CAPTIONS = [
    "A chain of 3 models: large, then medium, then small. And 4 requests, with what each model does with each of them.",
    "r1: the large model answers. One call, either way.",
    "r2: the large model times out. Another model can help with that, so both versions go on, and the medium model answers.",
    "r3 is wrong: a field is missing. As shipped that is one more error to skip. 3 calls later the small model answers, and nothing is reported.",
    "With the rule, the refusal of the large model is not a reason to fall back. It is passed on after 1 call, and somebody hears of the missing field.",
    "r4: one model is busy and one times out. Both versions reach the small model, and the result of the new one says what failed before: large: ConnectionError; medium: TimeoutError.",
    "The 4 requests take 9 calls as shipped and 7 with the rule. The difference is the wrong request.",
    "Practice variation: r4 may go no further than the medium model. Then no model answers it, where the small one did before.",
]

class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further chains and their requests, and turns away any input it could not
    draw truthfully. These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of a chain and its requests, checked another way: every walk is the one read off what
        each model does with the request, with no error raised or caught (lesson_support.walked), and an answer with
        the rule says what failed before it. Only the third request is refused by any model. The first model answers
        the first request, one call either way. At the second the first model times out or is busy, and the second
        answers, two calls either way. As shipped the third model answers the third request after three calls, and
        with the rule its first refusal is passed on. At the fourth one of the first two models is busy and one times
        out, and the third answers after three calls either way. The chain that ends at the middle model changes the
        outcome of the fourth request alone, which no model then answers. The calls in all differ by the wrong request
        alone."""
        models = data["models"]
        chain = models[:models.index(data["floor"]) + 1]
        for request, row in zip(data["requests"], trace["requests"]):
            self.assertEqual(row["does"], [request["does"].get(model, "answers") for model in models], f"{what}: {row['id']}")
            for key, walk in (("shipped", walked(request, models, False)), ("rule", walked(request, models, True)), ("floor", walked(request, chain, True))):
                got = row[key]
                self.assertEqual((got["outcome"], got["model"], got["called"]), (walk["outcome"], walk["model"], walk["called"]), f"{what}: {row['id']}, {key}")
                answered_by_rule = key != "shipped" and walk["outcome"] == "answered"
                self.assertEqual(got["failed"], walk["failed"] if answered_by_rule else [], f"{what}: {row['id']}, {key}, what failed before")
                refused = f"{walk['called'][-1]} refused the request: the field messages is missing"
                self.assertEqual(got["error"], refused if walk["outcome"] == "passed on" else None, f"{what}: {row['id']}, {key}")
        first, second, third = models
        healthy, slow, wrong, down = trace["requests"]
        self.assertEqual(["refuses" in row["does"] for row in trace["requests"]], [False, False, True, False], f"{what}: only the third request is refused")
        for walk in (healthy["shipped"], healthy["rule"]):
            self.assertEqual((walk["outcome"], walk["model"], walk["called"]), ("answered", first, [first]), f"{what}: the first request")
        self.assertIn(slow["does"][0], ("times out", "is busy"), f"{what}: the first model fails the second request with an error another model can fix")
        for walk in (slow["shipped"], slow["rule"]):
            self.assertEqual((walk["outcome"], walk["model"], walk["called"]), ("answered", second, [first, second]), f"{what}: the second request")
        self.assertEqual((wrong["shipped"]["outcome"], wrong["shipped"]["model"], wrong["shipped"]["called"]), ("answered", third, models), f"{what}: the wrong request as shipped")
        refused_at = wrong["does"].index("refuses")
        self.assertEqual((wrong["rule"]["outcome"], wrong["rule"]["called"]), ("passed on", models[:refused_at + 1]), f"{what}: the first refusal is passed on")
        self.assertTrue(refused_at <= 1 and all(does in ("times out", "is busy") for does in wrong["does"][:refused_at]), f"{what}: the rule goes on only past a timeout or a busy model")
        self.assertEqual(sorted(down["does"][:2]), ["is busy", "times out"], f"{what}: one model is busy and one times out at the fourth request")
        for walk in (down["shipped"], down["rule"]):
            self.assertEqual((walk["outcome"], walk["model"], walk["called"]), ("answered", third, models), f"{what}: the fourth request")
        self.assertEqual(data["floor"], second, f"{what}: the practice chain ends at the middle model")
        self.assertEqual([row["floor"]["outcome"] != row["rule"]["outcome"] for row in trace["requests"]], [False, False, False, True], f"{what}: the practice changes the fourth request alone")
        self.assertEqual((down["floor"]["outcome"], down["floor"]["called"]), ("no model answered", [first, second]), f"{what}: then no model answers it")
        self.assertEqual(trace["calls"]["shipped"] - trace["calls"]["rule"], len(wrong["shipped"]["called"]) - len(wrong["rule"]["called"]), f"{what}: the calls differ by the wrong request")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further chains and their requests (alternate-inputs.json): pro,
        standard and lite, where pro times out at the wrong request and standard refuses it, and primary, backup and
        local, where primary refuses it at once. Each trace (alternate-traces.json) is what the real functions give
        with the requests, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own requests are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, data["models"][0])
        # Pro, standard and lite: the lite model is busy at q1, which pro answers; pro is busy at q2 and standard
        # answers; q3 times out at pro and is refused by standard, so the rule passes it on after 2 calls; q4 times out
        # at pro and finds standard busy; 9 calls as shipped and 8 with the rule. Primary, backup and local: primary
        # answers a1, which the other two would fail; primary times out at a2 and backup answers; primary refuses a3, so
        # the rule passes it on after 1 call; primary is busy at a4 and backup times out; 9 calls and 7.
        self.assertEqual([[(row["id"], row["does"], outcome_text(row["shipped"]), outcome_text(row["rule"]), outcome_text(row["floor"])) for row in trace["requests"]]
                          for trace in traces], [
            [("q1", ["answers", "answers", "is busy"], "pro answers, 1 call", "pro answers, 1 call", "pro answers, 1 call"),
             ("q2", ["is busy", "answers", "answers"], "standard answers, 2 calls", "standard answers, 2 calls", "standard answers, 2 calls"),
             ("q3", ["times out", "refuses", "answers"], "lite answers, 3 calls", "passed on: ValueError, 2 calls", "passed on: ValueError, 2 calls"),
             ("q4", ["times out", "is busy", "answers"], "lite answers, 3 calls", "lite answers, 3 calls", "no model answers, 2 calls")],
            [("a1", ["answers", "times out", "is busy"], "primary answers, 1 call", "primary answers, 1 call", "primary answers, 1 call"),
             ("a2", ["times out", "answers", "is busy"], "backup answers, 2 calls", "backup answers, 2 calls", "backup answers, 2 calls"),
             ("a3", ["refuses", "is busy", "answers"], "local answers, 3 calls", "passed on: ValueError, 1 call", "passed on: ValueError, 1 call"),
             ("a4", ["is busy", "times out", "answers"], "local answers, 3 calls", "local answers, 3 calls", "no model answers, 2 calls")]])
        self.assertEqual([(trace["calls"], trace["requests"][3]["rule"]["failed"], trace["requests"][2]["rule"]["error"]) for trace in traces], [
            ({"shipped": 9, "rule": 8}, ["pro: TimeoutError", "standard: ConnectionError"], "standard refused the request: the field messages is missing"),
            ({"shipped": 9, "rule": 7}, ["primary: ConnectionError", "backup: TimeoutError"], "primary refused the request: the field messages is missing")])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (125, 125))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 24)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or draw it alike. Python's $ matches before
        # a new line at the end, where JavaScript's does not, nor fullmatch; True is the number 1 in Python, and in
        # JavaScript no text; and the get of a dict finds only the keys it holds, where every JavaScript object answers
        # to constructor, which the model reads past with Object.hasOwn.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, isinstance(True, str), bool(re.match(r"[a-z]+$", "lite\n")), bool(re.fullmatch(r"[a-z]+", "lite\n")), {}.get("constructor", "answers")),
                         (True, False, True, False, "answers"))
        for name, key in (("a model named with a new line after it", "name"), ("an id with a new line after it", "id"), ("words with a new line after them", "words"),
                          ("a model named true", "name"), ("an id of true", "id"), ("a floor that is a number", "floor"),
                          ("a request in which a model is busy as a number", "does"), ("a request that names constructor, which is not a model", "does")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        for name in ("a model named constructor", "a model named constructor that no request names"):
            self.assertEqual(derive_trace(by_name[name])["requests"][0]["does"][0 if name == "a model named constructor" else 2], "answers", name)
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse requests
        the other limits let through. What a caption writes besides the lesson's words is then names of at most 16
        letters, ids of at most 24 characters (a label of 27 holds the id, two spaces and at least one character of
        words), times out or is busy for the first model at the slow request, a refusal passed on after one call or
        two, and the two models that fail the fourth request, each with its error. The input of the edge cases with
        each at its widest is drawn, and its captions are read at no more than 52.73 characters a second, the caption
        of the fourth request the fastest, then the slow one's at 38.33."""
        widest = derive_trace(dict((name, data) for name, data, _ in limit_cases())["every name, id and label at its longest"])
        self.assertEqual(([len(model) for model in widest["models"]], [len(row["id"]) for row in widest["requests"]], widest["requests"][1]["does"][0],
                          len(widest["requests"][2]["rule"]["called"])), ([16, 16, 16], [24, 24, 24, 24], "times out", 2))
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(sorted(paces, key=paces.get)[-2:], ["slow", "down"])
        self.assertEqual((round(paces["down"], 2), round(paces["slow"], 2)), (52.73, 38.33))
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(f"further input {index}", data) for index, data in enumerate(inputs, 2)], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = derive_trace(data)
            self.assertTrue(all(len(model) <= 16 for model in trace["models"]) and all(len(row["id"]) <= 24 for row in trace["requests"]), name)
            for kind, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, paces[kind] + 1e-9, f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
