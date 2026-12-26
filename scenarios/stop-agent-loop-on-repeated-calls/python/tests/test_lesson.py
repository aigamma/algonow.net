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


def derive_trace():
    """Everything the animation needs, from the real functions: for every
    question the run of the loop that shipped and the run of the guarded
    loop, step by step, the totals, the cost of each guard by itself, and the
    practice answer's two runs. The animation's JavaScript port must
    reproduce this exactly."""
    questions = []
    for question in QUESTIONS:
        questions.append({"question": question, "shipped": run_summary(run_until_answer(model, question, TOOLS)), "guarded": run_summary(run_agent(model, question, TOOLS))})
    warn = practice_answer.run_agent_with_warning
    return {
        "questions": questions,
        "total": {"shipped": sum(entry["shipped"]["modelCalls"] for entry in questions), "guarded": sum(entry["guarded"]["modelCalls"] for entry in questions),
                  "shippedRead": sum(entry["shipped"]["read"] for entry in questions), "guardedRead": sum(entry["guarded"]["read"] for entry in questions)},
        "alone": {"cap": sum(run_until_answer(model, question, TOOLS, hard_stop=8)["model_calls"] for question in QUESTIONS),
                  "repeatCheck": sum(run_agent(model, question, TOOLS, max_steps=40)["model_calls"] for question in QUESTIONS)},
        "practice": {"listening": run_summary(warn(practice_answer.listening_model, BEN, TOOLS)), "stubborn": run_summary(warn(model, BEN, TOOLS))},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on agent.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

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


if __name__ == "__main__":
    unittest.main()
