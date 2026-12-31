"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: where the loop stops is
compared with an independent reading of the list of actions the model takes
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import inspect
import json
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, counting, counting_tools, expected, expected_stop, expected_stop_with_warning, run_alone, run_source_alone, scripted
from agent_loop_guard import practice_answer
from agent_loop_guard.solution import INDEX, ORDERS, QUESTIONS, TOOLS, find_orders, get_order, model, results_read, run_agent, run_until_answer

ANA, BEN, CY = QUESTIONS


def recorded(question, steps=40):
    """The actions the stand-in model takes on a question when nothing stops it."""
    history = []
    actions = []
    for _ in range(steps):
        action = model(question, history)
        actions.append(action)
        if action[0] == "answer":
            break
        history.append((action[1], action[2], TOOLS[action[1]](**action[2])))
    return actions


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_tools_an_index_and_three_questions(self):
        self.assertEqual(QUESTIONS, ["ana@example.com", "ben@example.com", "cy@example.com"])
        self.assertEqual(sorted(TOOLS), ["find_orders", "get_order"])
        self.assertEqual((TOOLS["find_orders"], TOOLS["get_order"]), (find_orders, get_order))
        self.assertIn(INDEX[ANA][0], ORDERS, "the first question is about an order that exists")
        self.assertEqual((INDEX[BEN], len(INDEX[CY])), (["A-99"], 12))
        self.assertTrue(all(order not in ORDERS for order in INDEX[BEN] + INDEX[CY]), "the index lists thirteen orders that are gone")
        self.assertEqual((inspect.signature(run_agent).parameters["max_steps"].default, inspect.signature(run_until_answer).parameters["hard_stop"].default), (8, 40))

    def test_the_tools_answer_from_the_inline_data(self):
        self.assertEqual((find_orders(ANA), find_orders("nobody@example.com")), (["A-17"], []))
        self.assertEqual((get_order("A-17"), get_order("A-21"), get_order("A-99")), ("shipped on May 2", "refunded on May 9", "not found"))
        self.assertEqual(TOOLS["get_order"](**{"order": "A-17"}), "shipped on May 2", "a dictionary of arguments is passed with two stars")

    def test_the_stand_in_model_step_by_step(self):
        self.assertEqual(model(ANA, []), ("call", "find_orders", {"email": ANA}))
        self.assertEqual(model(ANA, [("find_orders", {"email": ANA}, ["A-17"])]), ("call", "get_order", {"order": "A-17"}))
        self.assertEqual(model("x", [("find_orders", {"email": "x"}, [])]), ("answer", "There is no order for that address."))
        found = [("find_orders", {"email": ANA}, ["A-17"]), ("get_order", {"order": "A-17"}, "shipped on May 2")]
        self.assertEqual(model(ANA, found), ("answer", "Order A-17: shipped on May 2."))
        two = [("find_orders", {"email": "x"}, ["B-1", "B-2"]), ("get_order", {"order": "B-1"}, "not found")]
        self.assertEqual(model("x", two), ("call", "get_order", {"order": "B-2"}), "after not found it tries the next order of the list")
        last = two + [("get_order", {"order": "B-2"}, "not found")]
        self.assertEqual(model("x", last), ("call", "get_order", {"order": "B-2"}), "and with nothing left to try it asks for the same order again")

    def test_a_healthy_request_ends_with_an_answer_exactly_as_it_did_when_shipped(self):
        guarded = run_agent(model, ANA, TOOLS)
        self.assertEqual(guarded, {"stopped": "answered", "detail": "Order A-17: shipped on May 2.", "model_calls": 3,
                                   "history": [("find_orders", {"email": ANA}, ["A-17"]), ("get_order", {"order": "A-17"}, "shipped on May 2")]})
        self.assertEqual(guarded, run_until_answer(model, ANA, TOOLS))

    def test_a_repeated_call_stops_the_loop_at_the_third_model_call(self):
        guarded = run_agent(model, BEN, TOOLS)
        self.assertEqual((guarded["stopped"], guarded["detail"], guarded["model_calls"]), ("repeated call", ("get_order", {"order": "A-99"}), 3))
        self.assertEqual(guarded["history"], [("find_orders", {"email": BEN}, ["A-99"]), ("get_order", {"order": "A-99"}, "not found")], "the repeated call is not in the history: it never ran")

    def test_a_request_that_never_repeats_runs_out_of_steps(self):
        guarded = run_agent(model, CY, TOOLS)
        self.assertEqual((guarded["stopped"], guarded["detail"], guarded["model_calls"]), ("out of steps", None, 8))
        self.assertEqual([args.get("order") for _, args, _ in guarded["history"]], [None, "B-1", "B-2", "B-3", "B-4", "B-5", "B-6", "B-7"])
        longer = run_agent(model, CY, TOOLS, max_steps=20)
        self.assertEqual((longer["stopped"], longer["detail"], longer["model_calls"]), ("repeated call", ("get_order", {"order": "B-12"}), 14),
                         "with a higher cap the twelve orders are tried, and the repeat is caught at the next call")

    def test_the_same_arguments_in_another_order_are_the_same_call(self):
        tools, log = counting_tools(["search"])
        actions = [("call", "search", {"id": "a", "page": 1}), ("call", "search", {"page": 1, "id": "a"}), ("answer", "never reached")]
        result = run_agent(scripted(actions), "q", tools)
        self.assertEqual((result["stopped"], result["model_calls"], len(log)), ("repeated call", 2, 1))

    def test_another_argument_or_another_tool_is_another_call(self):
        tools, log = counting_tools(["search", "lookup"])
        actions = [("call", "search", {"id": "a"}), ("call", "search", {"id": "b"}), ("call", "lookup", {"id": "a"}), ("call", "search", {"id": "a", "page": 1}), ("answer", "four calls")]
        result = run_agent(scripted(actions), "q", tools)
        self.assertEqual((result["stopped"], result["detail"], result["model_calls"], len(log)), ("answered", "four calls", 5, 4))

    def test_no_call_runs_twice(self):
        tools, log = counting_tools(["search"])
        actions = [("call", "search", {"id": "a"}), ("call", "search", {"id": "b"}), ("call", "search", {"id": "a"}), ("answer", "never reached")]
        result = run_agent(scripted(actions), "q", tools)
        self.assertEqual((result["stopped"], result["model_calls"]), ("repeated call", 3))
        self.assertEqual(log, [("search", {"id": "a"}), ("search", {"id": "b"})])

    def test_what_shipped_runs_until_the_gateway_cuts_it_off(self):
        stuck = run_until_answer(model, BEN, TOOLS)
        self.assertEqual((stuck["stopped"], stuck["detail"], stuck["model_calls"], len(stuck["history"])), ("cut off", None, 40, 40))
        self.assertEqual([args for name, args, _ in stuck["history"] if name == "get_order"], [{"order": "A-99"}] * 39, "the same order 39 times")
        wandering = run_until_answer(model, CY, TOOLS)
        orders = [args["order"] for name, args, _ in wandering["history"] if name == "get_order"]
        self.assertEqual((wandering["stopped"], wandering["model_calls"], len(set(orders)), orders.count("B-12")), ("cut off", 40, 12, 28))
        self.assertEqual(run_until_answer(model, BEN, TOOLS, hard_stop=5)["model_calls"], 5)

    def test_results_read_counts_what_every_model_call_reads(self):
        self.assertEqual([results_read(calls) for calls in (1, 2, 3, 8, 40)], [0, 1, 3, 28, 780])
        for calls in range(1, 60):
            self.assertEqual(results_read(calls), sum(range(calls)))
        for question in QUESTIONS:
            counted, reads = counting(model)
            result = run_agent(counted, question, TOOLS)
            self.assertEqual((len(reads), sum(reads)), (result["model_calls"], results_read(result["model_calls"])))

    def test_the_cap_must_be_at_least_one_step(self):
        for cap in (0, -3):
            with self.assertRaises(ValueError) as caught:
                run_agent(model, ANA, TOOLS, max_steps=cap)
            self.assertEqual(str(caught.exception), "max_steps must be at least 1")
        one = run_agent(model, ANA, TOOLS, max_steps=1)
        self.assertEqual((one["stopped"], one["model_calls"], len(one["history"])), ("out of steps", 1, 1), "one step runs one call and stops")
        self.assertEqual(run_agent(model, ANA, TOOLS, max_steps=3)["stopped"], "answered", "an answer at the last step still counts")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((ORDERS, INDEX, QUESTIONS, sorted(TOOLS)))
        actions = [("call", "find_orders", {"email": ANA}), ("call", "get_order", {"order": "A-17"}), ("call", "get_order", {"order": "A-17"}), ("answer", "done")]
        kept = copy.deepcopy(actions)
        for question in QUESTIONS:
            run_agent(model, question, TOOLS)
            run_until_answer(model, question, TOOLS)
            practice_answer.run_agent_with_warning(model, question, TOOLS)
        run_agent(scripted(actions), "q", TOOLS)
        practice_answer.run_agent_with_warning(scripted(actions), "q", TOOLS)
        self.assertEqual((ORDERS, INDEX, QUESTIONS, sorted(TOOLS)), before)
        self.assertEqual(actions, kept, "the arguments the model sent are left as they were")

    def test_the_loop_stops_where_an_independent_reading_of_the_actions_says(self):
        for question in QUESTIONS:
            actions = recorded(question)
            for cap in (1, 2, 3, 4, 8, 13, 14, 20, 40):
                result = run_agent(model, question, TOOLS, max_steps=cap)
                self.assertEqual((result["stopped"], result["model_calls"]), expected_stop(actions, cap), (question, cap))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its run_agent_with_warning replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def run_agent_with_warning(model, question, tools, max_steps=8):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def answer_body(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        return answer[answer.index("def run_agent_with_warning(model, question, tools, max_steps=8):"):answer.index("# --- answer ends ---")].rstrip()

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def changed(self, old, new):
        body = self.answer_body()
        self.assertEqual(body.count(old), 1, old)
        return body.replace(old, new)

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: a model that listens to one warning should end with an answer; got repeated call after 3 model calls\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_runs_the_call_again_without_a_warning(self):
        again = self.changed('''            history.append((name, args, f"already called, and the result was: {results[key]}"))
            continue
''', '')
        self.assertEqual(self.first_line_of(again), "NOT OK: a model that listens to one warning should end with an answer; got repeated call after 4 model calls")

    def test_starter_check_catches_a_version_that_forgets_to_go_on_to_the_next_step(self):
        self.assertEqual(self.first_line_of(self.changed("            continue\n", "")),
                         "NOT OK: a model that listens to one warning should end with an answer; got repeated call after 4 model calls")

    def test_starter_check_catches_a_warning_that_does_not_say_what_the_call_returned(self):
        self.assertEqual(self.first_line_of(self.changed('f"already called, and the result was: {results[key]}"', '"already called"')),
                         "NOT OK: the warning tells the model what the call returned the first time; got 'already called'")

    def test_starter_check_catches_a_version_that_warns_every_time_and_never_stops(self):
        self.assertEqual(self.first_line_of(self.changed("            warned = True\n", "")),
                         "NOT OK: a model that repeats itself after the warning is stopped at its fourth call; got out of steps after 8")

    def test_starter_check_catches_a_version_that_warns_only_at_the_second_repeat(self):
        late = '''def run_agent_with_warning(model, question, tools, max_steps=8):
    history = []
    results = {}
    repeats = 0
    for step in range(max_steps):
        action = model(question, history)
        if action[0] == "answer":
            return {"stopped": "answered", "detail": action[1], "history": history, "model_calls": step + 1}
        _, name, args = action
        key = (name, tuple(sorted(args.items())))
        if key in results:
            repeats += 1
            if repeats == 3:
                return {"stopped": "repeated call", "detail": (name, args), "history": history, "model_calls": step + 1}
            if repeats == 2:
                history.append((name, args, f"already called, and the result was: {results[key]}"))
                continue
        results[key] = tools[name](**args)
        history.append((name, args, results[key]))
    return {"stopped": "out of steps", "detail": None, "history": history, "model_calls": max_steps}'''
        self.assertEqual(self.first_line_of(late), "NOT OK: the answer comes at the fourth model call and names the order; got 'I could not find order A-99.' after 5")

    def test_starter_check_catches_a_version_that_runs_past_the_cap(self):
        endless = self.changed("for step in range(max_steps):", "for step in range(max_steps + 5):")
        self.assertEqual(self.first_line_of(endless), "NOT OK: the cap still holds, 8 model calls and 8 tool calls; got out of steps after 8 model calls and 13 tool calls")

    def test_a_version_with_a_counter_in_place_of_the_flag_also_prints_the_expected_output(self):
        other = '''def run_agent_with_warning(model, question, tools, max_steps=8):
    history = []
    results = {}
    repeats = 0
    for step in range(max_steps):
        action = model(question, history)
        if action[0] == "answer":
            return {"stopped": "answered", "detail": action[1], "history": history, "model_calls": step + 1}
        name, args = action[1], action[2]
        key = (name, tuple(sorted(args.items())))
        if key not in results:
            results[key] = tools[name](**args)
            history.append((name, args, results[key]))
        else:
            repeats += 1
            if repeats > 1:
                return {"stopped": "repeated call", "detail": (name, args), "history": history, "model_calls": step + 1}
            history.append((name, args, "already called, and the result was: " + str(results[key])))
    return {"stopped": "out of steps", "detail": None, "history": history, "model_calls": max_steps}'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_warns_once_and_then_stops(self):
        warn = practice_answer.run_agent_with_warning
        listened = warn(practice_answer.listening_model, BEN, TOOLS)
        self.assertEqual((listened["stopped"], listened["detail"], listened["model_calls"]), ("answered", "I could not find order A-99.", 4))
        self.assertEqual(listened["history"], [("find_orders", {"email": BEN}, ["A-99"]), ("get_order", {"order": "A-99"}, "not found"),
                                               ("get_order", {"order": "A-99"}, "already called, and the result was: not found")])
        stubborn = warn(model, BEN, TOOLS)
        self.assertEqual((stubborn["stopped"], stubborn["detail"], stubborn["model_calls"], len(stubborn["history"])), ("repeated call", ("get_order", {"order": "A-99"}), 4, 3))
        self.assertEqual(warn(model, ANA, TOOLS), run_agent(model, ANA, TOOLS), "a request with no repeat is not changed")
        self.assertEqual((warn(model, CY, TOOLS)["stopped"], warn(model, CY, TOOLS)["model_calls"]), ("out of steps", 8))
        for question in QUESTIONS:
            actions = recorded(question)
            for cap in (1, 2, 3, 4, 8, 14, 15, 20):
                played = warn(scripted(actions), question, TOOLS, max_steps=cap)
                self.assertEqual((played["stopped"], played["model_calls"]), expected_stop_with_warning(actions, cap), (question, cap))

    def test_answer_does_not_run_a_tool_for_a_warning(self):
        tools, log = counting_tools(["search"])
        actions = [("call", "search", {"id": "a"}), ("call", "search", {"id": "a"}), ("call", "search", {"id": "b"}), ("call", "search", {"id": "b"}), ("answer", "never reached")]
        result = practice_answer.run_agent_with_warning(scripted(actions), "q", tools)
        self.assertEqual((result["stopped"], result["detail"], result["model_calls"]), ("repeated call", ("search", {"id": "b"}), 4), "one warning for the whole request, not one for each call")
        self.assertEqual(log, [("search", {"id": "a"}), ("search", {"id": "b"})])
        self.assertEqual(result["history"][1][2], "already called, and the result was: search says [('id', 'a')]")

    def test_the_listening_model_gives_up_only_after_a_warning(self):
        listening = practice_answer.listening_model
        self.assertEqual(listening(BEN, []), model(BEN, []))
        plain = [("find_orders", {"email": BEN}, ["A-99"]), ("get_order", {"order": "A-99"}, "not found")]
        self.assertEqual(listening(BEN, plain), model(BEN, plain))
        warned = plain + [("get_order", {"order": "A-99"}, "already called, and the result was: not found")]
        self.assertEqual(listening(BEN, warned), ("answer", "I could not find order A-99."))
        self.assertEqual(model(BEN, warned), ("call", "get_order", {"order": "A-99"}), "the model of the worked example asks again")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def run_agent_with_warning"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def find_orders", "def run_agent("), segment(text, "def find_orders", "def run_until_answer("), "the practice has the tools and the model of the worked example")
        self.assertEqual(segment(starter, "def run_agent(", "def listening_model"), segment(text, "def run_agent(", "def results_read("), "and its guarded loop")
        self.assertEqual(segment(starter, "ORDERS = {", "def find_orders").replace("\n\n\n", "\n"),
                         segment(text, "ORDERS = {", "def find_orders").replace('QUESTIONS = ["ana@example.com", "ben@example.com", "cy@example.com"]\n', "").replace("\n\n\n", "\n"))


def run_summary(run):
    """One run of a loop, as the animation needs it."""
    steps = []
    for name, args, result in run["history"]:
        steps.append({"tool": name, "argument": list(args.values())[0], "result": ", ".join(result) if isinstance(result, list) else result})
    detail = run["detail"]
    if run["stopped"] == "repeated call":
        detail = {"tool": detail[0], "argument": list(detail[1].values())[0]}
    return {"stopped": run["stopped"], "modelCalls": run["model_calls"], "read": results_read(run["model_calls"]), "detail": detail, "steps": steps}


def tools_for(data):
    """The two tools of solution.py over another store and index, as a further input of the animation gives them."""
    return {"find_orders": lambda email: data["index"].get(email, []), "get_order": lambda order: data["orders"].get(order, "not found")}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: for every
    question the run of the loop that shipped and the run of the guarded
    loop, step by step, the totals, the cost of each guard by itself, and the
    practice answer's two runs. The animation's JavaScript port must
    reproduce this exactly. With `data`, the same for another store, index,
    three questions, cap and gateway, as a further input gives them."""
    if data is None:
        asked, tools, max_steps, hard_stop = QUESTIONS, TOOLS, 8, 40          # the solution's cap, and the gateway of what shipped
    else:
        asked, tools, max_steps, hard_stop = data["questions"], tools_for(data), data["maxSteps"], data["hardStop"]
    questions = []
    for question in asked:
        questions.append({"question": question, "shipped": run_summary(run_until_answer(model, question, tools, hard_stop)),
                          "guarded": run_summary(run_agent(model, question, tools, max_steps))})
    warn = practice_answer.run_agent_with_warning
    return {
        "questions": questions,
        "total": {"shipped": sum(entry["shipped"]["modelCalls"] for entry in questions), "guarded": sum(entry["guarded"]["modelCalls"] for entry in questions),
                  "shippedRead": sum(entry["shipped"]["read"] for entry in questions), "guardedRead": sum(entry["guarded"]["read"] for entry in questions)},
        "alone": {"cap": sum(run_until_answer(model, question, tools, hard_stop=max_steps)["model_calls"] for question in asked),
                  "repeatCheck": sum(run_agent(model, question, tools, max_steps=hard_stop)["model_calls"] for question in asked)},
        "practice": {"listening": run_summary(warn(practice_answer.listening_model, asked[1], tools, max_steps)),
                     "stubborn": run_summary(warn(model, asked[1], tools, max_steps))},
    }


# ---------------------------------------------------------- further inputs
#
# After each rest the figure replays two further sets of questions (alternate-inputs.json), traced by derive_trace
# above. The figure turns away an input its captions could not state truthfully or its canvas has no room for, with
# the reason: limits_broken() mirrors those limits in the model's order, and limit_cases() holds the inputs at their
# edges, which the node suite builds as well.

DURATIONS = {"intro": 4.0, "healthy": 4.2, "stuckShipped": 4.8, "stuckGuarded": 4.4, "wanderShipped": 4.6, "wanderGuarded": 4.2, "cost": 4.6, "practice": 4.0}
LEFT, LANE_X, PITCH, W, CHAR = 28, 112, 19, 900, 6.3   # the canvas as the model lays it out, and a character of its labels
EMAIL_MAX, STEPS_MIN, STEPS_MAX, GATEWAY_MAX = 19, 6, 27, 40
ORDER = re.compile(r"[A-Za-z0-9-]+")
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+")
PRINTABLE = re.compile(r"[\x20-\x7e]+")
LIMITS = ["fields", "orders", "index", "questions", "max steps", "hard stop", "healthy", "status", "stuck", "wandering", "out of steps", "repeats",
          "answer width", "practice width", "runs", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at 25.",
        "For eve@example.com the model finds the order, reads it, and answers at call 3. Nothing here needs a guard, and the guarded loop does exactly the same.",
        "For finn@example.com the index lists order C-50, which is gone. The model is told not found and asks again. As shipped that makes 24 calls for the same order, until the gateway cuts it off at call 25.",
        "The guarded loop keeps a set of the calls it has made. Model call 3 asks for get_order C-50 again. That call is in the set, so the loop stops there.",
        "For gus@example.com the index lists 7 orders that are gone, and the model tries them one after another. No call repeats until all 7 have failed. As shipped, this request also runs to call 25.",
        "A set cannot help while every call is new. The cap can: the guarded loop stops after 7 model calls, whatever the model does.",
        "Together the three questions cost 53 model calls as shipped, and 13 with the guards. A model call reads every result before it: 603 results read, against 27.",
        "Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call 4.",
    ],
    [
        "An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at 35.",
        "For hal@example.com the model finds the order, reads it, and answers at call 3. Nothing here needs a guard, and the guarded loop does exactly the same.",
        "For ida@example.com the index lists order E-404, which is gone. The model is told not found and asks again. As shipped that makes 34 calls for the same order, until the gateway cuts it off at call 35.",
        "The guarded loop keeps a set of the calls it has made. Model call 3 asks for get_order E-404 again. That call is in the set, so the loop stops there.",
        "For jo@example.com the index lists 20 orders that are gone, and the model tries them one after another. No call repeats until all 20 have failed. As shipped, this request also runs to call 35.",
        "A set cannot help while every call is new. The cap can: the guarded loop stops after 10 model calls, whatever the model does.",
        "Together the three questions cost 73 model calls as shipped, and 16 with the guards. A model call reads every result before it: 1,193 results read, against 51.",
        "Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call 4.",
    ],
]


def thousands(count):
    return f"{count:,}"


def caption_texts(v):
    """The eight captions, from the values they state."""
    return [
        ("intro", f"An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at {v['gateway']}."),
        ("healthy", f"For {v['healthy']} the model finds the order, reads it, and answers at call {v['answered at']}. Nothing here needs a guard, and the guarded loop does exactly the same."),
        ("stuckShipped", f"For {v['stuck']} the index lists order {v['gone']}, which is gone. The model is told not found and asks again. As shipped that makes {v['same order']} calls for the same order, until the gateway cuts it off at call {v['cut at']}."),
        ("stuckGuarded", f"The guarded loop keeps a set of the calls it has made. Model call {v['refused at']} asks for {v['tool']} {v['gone']} again. That call is in the set, so the loop stops there."),
        ("wanderShipped", f"For {v['wandering']} the index lists {v['listed']} orders that are gone, and the model tries them one after another. No call repeats until all {v['listed']} have failed. As shipped, this request also runs to call {v['wander cut at']}."),
        ("wanderGuarded", f"A set cannot help while every call is new. The cap can: the guarded loop stops after {v['capped at']} model calls, whatever the model does."),
        ("cost", f"Together the three questions cost {v['shipped']} model calls as shipped, and {v['guarded']} with the guards. A model call reads every result before it: {v['shipped read']} results read, against {v['guarded read']}."),
        ("practice", f"Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call {v['listening']}."),
    ]


def captions(data):
    """The eight captions of an input, from its trace, as the model writes them."""
    trace = derive_trace(data)
    healthy, stuck, wandering = trace["questions"]
    total = trace["total"]
    return caption_texts({
        "gateway": data["hardStop"], "healthy": healthy["question"], "answered at": healthy["shipped"]["modelCalls"], "stuck": stuck["question"],
        "gone": stuck["guarded"]["detail"]["argument"], "same order": sum(1 for step in stuck["shipped"]["steps"] if step["tool"] == "get_order"),
        "cut at": stuck["shipped"]["modelCalls"], "refused at": stuck["guarded"]["modelCalls"], "tool": stuck["guarded"]["detail"]["tool"],
        "wandering": wandering["question"], "listed": len(data["index"][wandering["question"]]), "wander cut at": wandering["shipped"]["modelCalls"],
        "capped at": wandering["guarded"]["modelCalls"], "shipped": total["shipped"], "guarded": total["guarded"], "shipped read": thousands(total["shippedRead"]),
        "guarded read": total["guardedRead"], "listening": trace["practice"]["listening"]["modelCalls"]})


def practice_line(listening):
    return f"practice: warn once before stopping. A model that listens then answers at call {listening['modelCalls']}: {listening['detail']}"


def is_int(value):
    return not isinstance(value, bool) and (isinstance(value, int) or (isinstance(value, float) and value.is_integer()))


def is_order(value):
    return isinstance(value, str) and ORDER.fullmatch(value) is not None


def normalized(data):
    """The input as JavaScript reads it: a whole number written 8.0 is the number 8."""
    out = copy.deepcopy(data)
    for name in ("maxSteps", "hardStop"):
        out[name] = int(out[name])
    return out


def limits_broken(data):
    """Every limit the input breaks, in the model's order: the model refuses it at the first, with its reason. A fault
    that leaves nothing to check ends the list where the model could not go on."""
    fields = ["orders", "index", "questions", "maxSteps", "hardStop"]
    if not (isinstance(data, dict) and len(data) == len(fields) and all(name in data for name in fields)):
        return ["fields"]
    orders, index, questions = data["orders"], data["index"], data["questions"]
    if not (isinstance(orders, dict) and all(is_order(order) and isinstance(status, str) for order, status in orders.items())):
        return ["orders"]
    if not (isinstance(index, dict) and all(isinstance(listed, list) and all(is_order(order) for order in listed) for listed in index.values())):
        return ["index"]
    if not (isinstance(questions, list) and len(questions) == 3
            and all(isinstance(question, str) and len(question) <= EMAIL_MAX and EMAIL.fullmatch(question) and question in index for question in questions)
            and len(set(questions)) == 3):
        return ["questions"]
    broken = []
    max_steps, hard_stop = data["maxSteps"], data["hardStop"]
    if not (is_int(max_steps) and STEPS_MIN <= max_steps <= STEPS_MAX):
        broken.append("max steps")
    if not (is_int(hard_stop) and hard_stop % 5 == 0 and hard_stop <= GATEWAY_MAX):
        broken.append("hard stop")
    healthy, stuck, wandering = (index[question] for question in questions)
    if not (len(healthy) == 1 and healthy[0] in orders):
        broken.append("healthy")
    else:
        status = orders[healthy[0]]
        if not (PRINTABLE.fullmatch(status) and status == status.strip() and "not found" not in status):
            broken.append("status")
    if not (len(stuck) == 1 and stuck[0] not in orders):
        broken.append("stuck")
    if not (len(set(wandering)) == len(wandering) and all(order not in orders for order in wandering)):
        broken.append("wandering")
    if is_int(max_steps) and len(wandering) < max_steps - 1:
        broken.append("out of steps")
    if is_int(hard_stop) and len(wandering) + 2 > hard_stop:
        broken.append("repeats")
    if broken:
        return broken
    return run_broken(normalized(data))


def run_broken(data):
    """The limits the model checks on the trace of an input the limits above let through."""
    trace = derive_trace(data)
    broken = []
    answer = trace["questions"][0]["shipped"]["detail"]
    if LANE_X + 3 * PITCH + 6 + len(answer) * CHAR > W - LEFT:
        broken.append("answer width")
    if LEFT + len(practice_line(trace["practice"]["listening"])) * CHAR > W - LEFT:
        broken.append("practice width")
    ends = [[entry["shipped"]["stopped"], entry["shipped"]["modelCalls"], entry["guarded"]["stopped"], entry["guarded"]["modelCalls"]] for entry in trace["questions"]]
    ends.append([trace["practice"]["listening"]["stopped"]])
    if ends != [["answered", 3, "answered", 3], ["cut off", data["hardStop"], "repeated call", 3], ["cut off", data["hardStop"], "out of steps", data["maxSteps"]], ["answered"]]:
        broken.append("runs")
    if not broken and max(len(caption) / DURATIONS[kind] for kind, caption in captions(data)) > 60:
        broken.append("captions pace")
    return broken


def limit_cases():
    """Inputs at the edges of the limits, each with every limit it breaks in the model's order (an empty list: drawn).
    The node suite builds the same inputs and expects the model to refuse each at the first, with its reason."""
    own = json.loads((FIXTURES / "agent.json").read_text(encoding="utf-8"))
    second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    ana, ben, cy = own["questions"]
    # A status of 98 characters, to cut at 97 or 98: the answer "Order A-17: ...", then ends at 868 px or at 874.3 px.
    long = "shipped on May 2 from the north depot and left with a neighbour at number 12 after two tries at it"

    def but(base, **changes):
        return {**copy.deepcopy(base), **copy.deepcopy(changes)}

    def listing(base, which, orders):
        """`base`, with the index listing these orders for question `which`."""
        changed = copy.deepcopy(base)
        changed["index"][changed["questions"][which]] = copy.deepcopy(orders)
        return changed

    def renaming(base, which, email):
        """`base`, with question `which` asked by another address, which the index lists in its place."""
        changed = copy.deepcopy(base)
        old = changed["questions"][which]
        changed["questions"][which] = email
        changed["index"] = {(email if key == old else key): value for key, value in changed["index"].items()}
        return changed

    def stating(text):
        """The lesson's questions, with this status for the order the first one finds."""
        return but(own, orders={"A-17": text, "A-21": "refunded on May 9"})

    def renamed(base, old, new):
        return {(new if key == old else key): value for key, value in copy.deepcopy(base).items()}

    def without(base, name):
        return {key: value for key, value in copy.deepcopy(base).items() if key != name}

    def orders_of(prefix, count):
        return [f"{prefix}-{number}" for number in range(1, count + 1)]

    return [
        # Drawn: the lesson's questions, the two further inputs, and inputs at an edge.
        ("the lesson's questions", own, []),
        ("a gateway at 25 and a cap of 7", second, []),
        ("a gateway at 35 and a cap of 10", third, []),
        ("a question of nineteen characters, the longest", renaming(own, 0, "annabel@example.com"), []),
        ("a question with a plus and capitals", renaming(own, 0, "Ana+1@Example.com"), []),
        ("a cap of six, the least", but(own, maxSteps=6), []),
        ("a cap of twenty-seven, the most", listing(but(own, maxSteps=27), 2, orders_of("B", 30)), []),
        ("a gateway at ten, the least", listing(but(own, maxSteps=6, hardStop=10), 2, orders_of("B", 7)), []),
        ("a third question one order short of the cap", listing(own, 2, orders_of("B", 7)), []),
        ("a third question two orders short of the gateway", listing(own, 2, orders_of("B", 38)), []),
        ("an answer that ends at 868 px, the longest", stating(long[:97]), []),
        ("a practice line that ends at 865.9 px, the longest", listing(own, 1, ["A-" + "9" * 25]), []),
        ("orders named valueOf, constructor, toString and hasOwnProperty",
         but(own, orders={"valueOf": "shipped on May 2", "A-21": "refunded on May 9"},
             index={ana: ["valueOf"], ben: ["constructor"], cy: ["toString", "hasOwnProperty", *orders_of("B", 10)]}), []),
        ("an address in the index that no question asks about", but(own, index={**own["index"], "dee@example.com": ["A-21"]}), []),
        ("a third question that also lists the second one's order", listing(own, 2, ["A-99", *orders_of("B", 11)]), []),
        ("another order whose status says not found", but(own, orders={"A-17": "shipped on May 2", "A-21": "not found"}), []),
        # JSON reads 8.0 as the number 8, so in JavaScript this input is the lesson's; Python reads it as a float.
        ("an input written with whole numbers as 8.0 and 40.0", but(own, maxSteps=8.0, hardStop=40.0), []),
        # Refused, at the first limit each breaks.
        ("an input without the cap", without(own, "maxSteps"), ["fields"]),
        ("an input with a field more", but(own, seed=1), ["fields"]),
        ("an input whose cap is named max_steps", renamed(own, "maxSteps", "max_steps"), ["fields"]),
        ("an input that is a list", [own["orders"], own["index"], own["questions"], 8, 40], ["fields"]),
        ("no input at all", None, ["fields"]),
        ("orders that are a list of statuses", but(own, orders=["shipped on May 2", "refunded on May 9"]), ["orders"]),
        ("an order number with a space", but(own, orders={"A 17": "shipped on May 2", "A-21": "refunded on May 9"}), ["orders"]),
        ("an empty order number", but(own, orders={"": "shipped on May 2", "A-17": "shipped on May 2", "A-21": "refunded on May 9"}), ["orders"]),
        ("a status that is not text", but(own, orders={"A-17": 17, "A-21": "refunded on May 9"}), ["orders"]),
        ("an index that is a list", but(own, index=[["A-17"], ["A-99"], orders_of("B", 12)]), ["index"]),
        ("an index that lists an order number with a slash", listing(own, 0, ["A/17"]), ["index"]),
        ("an index whose orders are one text", listing(own, 0, "A-17"), ["index"]),
        ("an index that lists numbers", listing(own, 2, list(range(1, 13))), ["index"]),
        ("questions that are one word of three letters", but(own, questions="ana"), ["questions"]),
        ("two questions", but(own, questions=[ana, ben]), ["questions"]),
        ("four questions", but(own, questions=[ana, ben, cy, "dee@example.com"], index={**own["index"], "dee@example.com": ["A-21"]}), ["questions"]),
        ("four questions, the fourth asking again what the first asks", but(own, questions=[ana, ben, cy, ana]), ["questions"]),
        ("the same question twice", but(own, questions=[ana, ana, cy]), ["questions"]),
        ("a question of twenty characters", renaming(own, 0, "annabell@example.com"), ["questions"]),
        ("a question that is not an email address", renaming(own, 0, "ana"), ["questions"]),
        ("a question with a space", renaming(own, 0, "ana @example.com"), ["questions"]),
        ("a question with two at signs", renaming(own, 0, "ana@b@example.com"), ["questions"]),
        ("a question the index does not list", but(own, questions=[ana, ben, "dee@example.com"]), ["questions"]),
        ("a question that is not text", but(own, questions=[ana, ben, 7]), ["questions"]),
        ("a question in a list of its own", but(own, questions=[[ana], ben, cy]), ["questions"]),
        ("a cap of five", but(own, maxSteps=5), ["max steps"]),
        ("a cap of twenty-eight", listing(but(own, maxSteps=28), 2, orders_of("B", 30)), ["max steps"]),
        ("a cap that is not whole", but(own, maxSteps=8.5), ["max steps"]),
        ("a cap written as text", but(own, maxSteps="8"), ["max steps"]),
        ("a cap of true", but(own, maxSteps=True), ["max steps"]),
        ("a gateway at forty-five", but(own, hardStop=45), ["hard stop"]),
        ("a gateway at thirty-eight", but(own, hardStop=38), ["hard stop"]),
        ("a gateway written as text", but(own, hardStop="40"), ["hard stop"]),
        ("a gateway that is not whole", but(own, hardStop=40.5), ["hard stop"]),
        ("a first question with two orders", listing(own, 0, ["A-17", "A-21"]), ["healthy"]),
        ("a first question whose order is gone", listing(own, 0, ["A-98"]), ["healthy"]),
        ("a first question with no orders", listing(own, 0, []), ["healthy"]),
        ("a first question that lists constructor, which the store does not hold", listing(own, 0, ["constructor"]), ["healthy"]),
        ("a status that says not found", stating("not found at the depot"), ["status"]),
        ("a status with a space after it", stating("shipped on May 2 "), ["status"]),
        ("an empty status", stating(""), ["status"]),
        ("a status on two lines", stating("shipped on\nMay 2"), ["status"]),
        ("a status with a letter outside ASCII", stating("exp\u00e9di\u00e9 le 2 mai"), ["status"]),
        ("a second question with two orders", listing(own, 1, ["A-99", "A-98"]), ["stuck"]),
        ("a second question whose order is in the store", listing(own, 1, ["A-21"]), ["stuck"]),
        ("a second question with no orders", listing(own, 1, []), ["stuck"]),
        ("a third question that lists an order twice", listing(own, 2, [*orders_of("B", 11), "B-1"]), ["wandering"]),
        ("a third question that lists an order in the store", listing(own, 2, [*orders_of("B", 11), "A-21"]), ["wandering"]),
        ("a third question two orders short of the cap", listing(own, 2, orders_of("B", 6)), ["out of steps"]),
        ("a third question with no orders", listing(own, 2, []), ["out of steps"]),
        ("a third question with one order", listing(own, 2, ["B-1"]), ["out of steps"]),
        ("a third question one order past the gateway", listing(own, 2, orders_of("B", 39)), ["repeats"]),
        ("a gateway at zero", but(own, hardStop=0), ["repeats"]),
        ("a gateway at minus five", but(own, hardStop=-5), ["repeats"]),
        ("an answer one character longer", stating(long[:98]), ["answer width"]),
        ("a practice line one character longer", listing(own, 1, ["A-" + "9" * 26]), ["practice width"]),
        ("several limits at once", listing(but(own, maxSteps=5, hardStop=38), 0, []), ["max steps", "hard stop", "healthy"]),
    ]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on agent.json and replays expected-trace.json,
    and after each rest on the two inputs of alternate-inputs.json, which
    replay alternate-traces.json; all are pinned to the lesson files here, so
    the picture cannot drift."""

    def test_agent_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "agent.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"orders": ORDERS, "index": INDEX, "questions": QUESTIONS, "maxSteps": 8, "hardStop": 40})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(entry["shipped"]["stopped"], entry["shipped"]["modelCalls"], entry["guarded"]["stopped"], entry["guarded"]["modelCalls"]) for entry in trace["questions"]],
                         [("answered", 3, "answered", 3), ("cut off", 40, "repeated call", 3), ("cut off", 40, "out of steps", 8)])
        self.assertEqual(trace["questions"][1]["guarded"]["detail"], {"tool": "get_order", "argument": "A-99"})
        self.assertEqual(trace["total"], {"shipped": 83, "guarded": 14, "shippedRead": 1563, "guardedRead": 34})
        self.assertEqual(trace["alone"], {"cap": 19, "repeatCheck": 20})
        self.assertEqual((trace["practice"]["listening"]["stopped"], trace["practice"]["listening"]["modelCalls"], trace["practice"]["listening"]["detail"]), ("answered", 4, "I could not find order A-99."))
        self.assertEqual((trace["practice"]["stubborn"]["stopped"], trace["practice"]["stubborn"]["modelCalls"]), ("repeated call", 4))

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of questions (alternate-inputs.json): a gateway that
        cuts a request off at call 25 with a cap of 7, then a gateway at call 35 with a cap of 10. Each trace
        (alternate-traces.json) is what the real functions give, and the captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "agent.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own questions are traced as before")
        for data in [own, *inputs]:
            self.assertEqual(limits_broken(data), [])
        features = [(data["hardStop"], data["maxSteps"], len(data["index"][data["questions"][2]]),
                     [(entry["shipped"]["stopped"], entry["shipped"]["modelCalls"], entry["guarded"]["stopped"], entry["guarded"]["modelCalls"]) for entry in trace["questions"]],
                     trace["total"], trace["alone"], trace["practice"]["listening"]["detail"]) for data, trace in zip(inputs, traces)]
        self.assertEqual(features, [
            (25, 7, 7, [("answered", 3, "answered", 3), ("cut off", 25, "repeated call", 3), ("cut off", 25, "out of steps", 7)],
             {"shipped": 53, "guarded": 13, "shippedRead": 603, "guardedRead": 27}, {"cap": 17, "repeatCheck": 15}, "I could not find order C-50."),
            (35, 10, 20, [("answered", 3, "answered", 3), ("cut off", 35, "repeated call", 3), ("cut off", 35, "out of steps", 10)],
             {"shipped": 73, "guarded": 16, "shippedRead": 1193, "guardedRead": 51}, {"cap": 23, "repeatCheck": 28}, "I could not find order E-404.")])
        self.assertEqual([[caption for _, caption in captions(data)] for data in inputs], FURTHER_CAPTIONS)
        self.assertEqual(captions(own)[2][1], "For ben@example.com the index lists order A-99, which is gone. The model is told not found and asks again. As shipped "
                                              "that makes 39 calls for the same order, until the gateway cuts it off at call 40.", "the lesson's own caption is as before")
        for data in inputs:
            for kind, caption in captions(data):
                self.assertLessEqual(len(caption) / DURATIONS[kind], 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")
        # Which guard does more by itself depends on the questions: in the lesson's own the cap, by one model call; in
        # the first further input the repeat check, by two; in the second the cap, by five. Both together beat either.
        alone = [(trace["alone"]["cap"], trace["alone"]["repeatCheck"], trace["total"]["guarded"]) for trace in [derive_trace(), *traces]]
        self.assertEqual(alone, [(19, 20, 14), (17, 15, 13), (23, 28, 16)])
        for cap, repeat_check, both in alone:
            self.assertLess(both, min(cap, repeat_check))

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Two limits stand behind the others and refuse
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (74, 74))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: normalized(data) for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 17)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"runs", "captions pace"}, "every limit but two refuses an input first")
        # The edges of the canvas: the answer of the first question starts at 175 px and ends at 868 px with 110
        # characters, at 874.3 px with 111; the practice line ends at 865.9 px with 133 characters, at 872.2 px with
        # 134; the margin is at 872 px. A question of 19 characters ends at 147.7 px, short of its outcomes at 150.
        named = {name: data for name, data, _ in cases}

        def answer_end(data):
            return round(LANE_X + 3 * PITCH + 6 + len(derive_trace(normalized(data))["questions"][0]["shipped"]["detail"]) * CHAR, 1)

        def practice_end(data):
            return round(LEFT + len(practice_line(derive_trace(normalized(data))["practice"]["listening"])) * CHAR, 1)

        self.assertEqual([answer_end(named["an answer that ends at 868 px, the longest"]), answer_end(named["an answer one character longer"])], [868.0, 874.3])
        self.assertEqual([practice_end(named["a practice line that ends at 865.9 px, the longest"]), practice_end(named["a practice line one character longer"])], [865.9, 872.2])
        self.assertEqual([round(LEFT + len(email) * CHAR, 1) for email in ("annabel@example.com", "annabell@example.com")], [147.7, 154.0])
        # The tools of solution.py look an order up among the store's own, and so does the JavaScript port: an order
        # named constructor is not found, and the model tries toString and hasOwnProperty as orders that are gone.
        odd = derive_trace(drawn["orders named valueOf, constructor, toString and hasOwnProperty"])
        self.assertEqual(odd["questions"][0]["shipped"]["detail"], "Order valueOf: shipped on May 2.")
        self.assertEqual([step["result"] for step in odd["questions"][1]["guarded"]["steps"]], ["constructor", "not found"])
        self.assertEqual([(step["argument"], step["result"]) for step in odd["questions"][2]["guarded"]["steps"][1:3]], [("toString", "not found"), ("hasOwnProperty", "not found")])
        # An input written with 8.0 and 40.0 is the lesson's, as JavaScript reads it.
        self.assertEqual(derive_trace(drawn["an input written with whole numbers as 8.0 and 40.0"]), derive_trace())
        for name, data in drawn.items():
            with self.subTest(name):
                self.assertLessEqual(max(len(caption) / DURATIONS[kind] for kind, caption in captions(data)), 60)

    def test_the_two_limits_that_stand_behind_the_others_refuse_nothing_they_let_through(self):
        """The model checks that the loops end as the captions say, and that no caption is read faster than 60
        characters a second; neither can refuse an input that the other limits let through. Such an input lists for
        the first question one order in the store, whose status does not say not found, for the second one order that
        is gone, and for the third different orders that are all gone, so how its loops end depends only on its cap,
        its gateway and how many orders the third lists. Every cap from 6 to 27, every gateway up to 40 and every
        number of orders that the limits allow are run here, 1,571 inputs, and each ends as the captions say. The
        widest values the limits allow, together, give no caption read at 48 characters a second."""
        count = 0
        for cap in range(STEPS_MIN, STEPS_MAX + 1):
            for gateway in range(5, GATEWAY_MAX + 1, 5):
                for listed in range(cap - 1, gateway - 1):
                    data = {"orders": {"A-17": "shipped on May 2"}, "index": {ANA: ["A-17"], BEN: ["A-99"], CY: [f"B-{number}" for number in range(1, listed + 1)]},
                            "questions": [ANA, BEN, CY], "maxSteps": cap, "hardStop": gateway}
                    trace = derive_trace(data)
                    ends = [[entry["shipped"]["stopped"], entry["shipped"]["modelCalls"], entry["guarded"]["stopped"], entry["guarded"]["modelCalls"]] for entry in trace["questions"]]
                    self.assertEqual(ends + [[trace["practice"]["listening"]["stopped"]]],
                                     [["answered", 3, "answered", 3], ["cut off", gateway, "repeated call", 3], ["cut off", gateway, "out of steps", cap], ["answered"]], (cap, gateway, listed))
                    self.assertEqual(limits_broken(data), [], (cap, gateway, listed))
                    count += 1
        self.assertEqual(count, 1571)
        # Three addresses of 19 characters, an order of 27, a cap of 27, a gateway at 40 and 38 orders for the third
        # question: every value the captions state at its widest.
        widest = {"orders": {"A-17": "shipped on May 2"},
                  "index": {"annabel@example.com": ["A-17"], "bernadette@acme.org": ["A-" + "9" * 25], "cyprian@example.org": [f"B-{number}" for number in range(1, 39)]},
                  "questions": ["annabel@example.com", "bernadette@acme.org", "cyprian@example.org"], "maxSteps": 27, "hardStop": 40}
        self.assertEqual([len(question) for question in widest["questions"]], [EMAIL_MAX] * 3)
        self.assertEqual(limits_broken(widest), [])
        self.assertLess(max(len(caption) / DURATIONS[kind] for kind, caption in captions(widest)), 48)


if __name__ == "__main__":
    unittest.main()
