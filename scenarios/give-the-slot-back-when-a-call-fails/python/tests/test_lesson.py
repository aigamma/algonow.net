"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten requests of the lesson and on small inputs made for one
purpose each. The same functions on 6,000 seeded requests whose calls
overlap are measured in test_measurements.py."""
import asyncio
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace, watch
from slot_back import practice_answer, starter
from slot_back.solution import FAILS, LIMIT, REQUESTS, as_shipped, by_the_rule, listed, model, serve, those


def after(handle, limit, taken, call):
    """One request through `handle` with a store as given: what came back or was raised, and the slots taken after."""
    store = {"limit": limit, "taken": taken}
    try:
        got = handle(store, "r00", call)
    except BaseException as problem:
        got = problem
    return got, store["taken"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_requests_three_slots_and_three_calls_that_fail(self):
        self.assertEqual([LIMIT, len(REQUESTS), FAILS, [REQUESTS.index(name) + 1 for name in FAILS], len(FAILS) == LIMIT, len(REQUESTS) - REQUESTS.index("r07") - 1],
                         [3, 10, {"r02": "timeout", "r05": "reset", "r07": "timeout"}, [2, 5, 7], True, 3],
                         "three slots and three calls that fail: the second, the fifth, and the seventh, so that three requests come after the last slot is lost")

    def test_the_python_constructs_do_what_the_page_says(self):
        steps = []

        def leave_by_return():
            try:
                steps.append("try")
                return "value"
            finally:
                steps.append("finally")

        steps.append("the caller has the " + leave_by_return())
        problem = ValueError("as raised")

        def leave_by_error():
            try:
                raise problem
            finally:
                steps.append("finally again")
            steps.append("the line after")  # never reached

        with self.assertRaises(ValueError) as caught:
            leave_by_error()
        self.assertEqual([steps, caught.exception is problem], [["try", "finally", "the caller has the value", "finally again"], True],
                         "finally runs when try is left by return, before the caller has the value, and when it is left by an error, which then goes on unchanged; the line after is not reached")
        kinds = []
        for error in (TimeoutError("a"), ConnectionError("b"), ValueError("c")):
            try:
                try:
                    raise error
                except (TimeoutError, ConnectionError):
                    kinds.append("caught")
            except ValueError:
                kinds.append("not caught")
        self.assertEqual([kinds, issubclass(asyncio.CancelledError, Exception), issubclass(asyncio.CancelledError, BaseException), {}.get("r01") is None, ", ".join({"r02": 1, "r05": 2}), [0] * 3, f"{' '.join(['a', 'b'])}"],
                         [["caught", "caught", "not caught"], False, True, True, "r02, r05", [0, 0, 0], "a b"],
                         "one except with two kinds in a tuple catches both and nothing else; the error of a cancelled task is no Exception; get gives None for a name that is not there; join over a dictionary joins its keys")
        # A limit of this lesson: a function that returns a stream has left its try before the first token is made.
        order = []

        def tokens():
            order.append("first token")
            yield "a"

        def streamed():
            try:
                return tokens()
            finally:
                order.append("slot given back")

        self.assertEqual([list(streamed()), order], [["a"], ["slot given back", "first token"]], "the slot of a streamed answer is given back too early when finally is in the function that returns the stream")

    def test_model_answers_or_raises(self):
        self.assertEqual([model("r01"), model("r10"), model("another")], ["answer to r01", "answer to r10", "answer to another"])
        for name, kind, text in (("r02", TimeoutError, "r02: no answer in time"), ("r05", ConnectionError, "r05: the connection was closed"), ("r07", TimeoutError, "r07: no answer in time")):
            with self.assertRaises(kind) as raised:
                model(name)
            self.assertEqual(str(raised.exception), text)

    def test_as_shipped_loses_a_slot_with_every_call_that_fails(self):
        got = [after(as_shipped, 3, 0, model)[1]]
        for name in ("r02", "r05"):
            store = {"limit": 3, "taken": 0}
            with self.assertRaises((TimeoutError, ConnectionError)):
                as_shipped(store, name, model)
            got.append(store["taken"])
        store, calls = {"limit": 3, "taken": 0}, []

        def counted(request):
            calls.append(request)
            return model(request)

        outcomes = []
        for name in ("r02", "r07", "r05", "r01", "r03"):
            try:
                outcomes.append(as_shipped(store, name, counted))
            except (TimeoutError, ConnectionError) as problem:
                outcomes.append(type(problem).__name__)
        self.assertEqual([got, outcomes, store, calls], [[0, 1, 1], ["TimeoutError", "TimeoutError", "ConnectionError", None, None], {"limit": 3, "taken": 3}, ["r02", "r07", "r05"]],
                         "a call that answers gives its slot back; a call that fails leaves it taken; after three such calls a request is refused with no call running, and its call is not made")

    def test_by_the_rule_gives_the_slot_back_whatever_the_call_does(self):
        problems = [TimeoutError("late"), ConnectionError("closed"), ValueError("not foreseen"), asyncio.CancelledError(), KeyboardInterrupt()]

        def raising(problem):
            def call(request):
                raise problem
            return call

        got = [after(by_the_rule, 3, 0, model), after(by_the_rule, 3, 2, model)]
        for problem in problems:
            came, taken = after(by_the_rule, 3, 1, raising(problem))
            got.append((came is problem, taken))
        self.assertEqual(got, [("answer to r00", 0), ("answer to r00", 2), (True, 1), (True, 1), (True, 1), (True, 1), (True, 1)],
                         "the slot comes back after an answer and after every kind of error, also one that is no Exception, and the error that arrives is the one that was raised")
        self.assertEqual([after(as_shipped, 3, 1, raising(problem))[1] for problem in problems], [2, 2, 2, 2, 2], "as shipped each of them costs the slot")

    def test_no_slot_is_taken_when_none_is_free(self):
        calls = []

        def counted(request):
            calls.append(request)
            return "answer"

        self.assertEqual([after(by_the_rule, 3, 3, counted), after(as_shipped, 3, 3, counted), after(by_the_rule, 0, 0, counted), after(by_the_rule, 3, 4, counted), after(by_the_rule, 1, 0, counted), calls],
                         [(None, 3), (None, 3), (None, 0), (None, 4), ("answer", 0), ["r00"]],
                         "a request that gets no slot makes no call and gives nothing back: the count stays where it was, because the slot is taken before try")

    def test_the_slot_is_taken_while_the_call_runs_and_the_limit_holds_for_calls_inside_calls(self):
        for handle in (by_the_rule, as_shipped):
            store, seen = {"limit": 2, "taken": 0}, []

            def third(request):
                seen.append("the third call ran")
                return "third"

            def second(request):
                seen.append(store["taken"])
                seen.append(handle(store, "r03", third))
                return "second"

            def first(request):
                seen.append(store["taken"])
                seen.append(handle(store, "r02", second))
                seen.append(store["taken"])
                return "first"

            self.assertEqual([handle(store, "r01", first), seen, store["taken"]], ["first", [1, 2, None, "second", 1], 0],
                             "a call that sends a second request through the same gateway holds one slot while the second holds another; with two slots the third is refused")
        store = {"limit": 2, "taken": 0}

        def inner(request):
            raise TimeoutError("inner")

        def outer(request):
            return by_the_rule(store, "r02", inner)

        with self.assertRaises(TimeoutError):
            by_the_rule(store, "r01", outer)
        self.assertEqual(store["taken"], 0, "an error that passes through two calls gives both slots back")

    def test_serve_reports_what_became_of_each_request(self):
        shipped, rule = serve(as_shipped, REQUESTS, model, LIMIT), serve(by_the_rule, REQUESTS, model, LIMIT)
        self.assertEqual([[outcome for request, outcome in shipped[0]], shipped[1], [outcome for request, outcome in rule[0]], rule[1], [request for request, outcome in rule[0]] == REQUESTS],
                         [["answered", "failed", "answered", "answered", "failed", "answered", "failed", "refused", "refused", "refused"], [0, 1, 1, 1, 2, 2, 3, 3, 3, 3],
                          ["answered", "failed", "answered", "answered", "failed", "answered", "failed", "answered", "answered", "answered"], [0] * 10, True])
        self.assertEqual([serve(as_shipped, REQUESTS, model, 1), serve(by_the_rule, REQUESTS, model, 0)[0][0], serve(by_the_rule, [], model, 3), serve(as_shipped, REQUESTS, model, 4)[1][-1], those(serve(as_shipped, REQUESTS, model, 4)[0], "refused")],
                         [([("r01", "answered"), ("r02", "failed")] + [(name, "refused") for name in REQUESTS[2:]], [0] + [1] * 9), ("r01", "refused"), ([], []), 3, []],
                         "with one slot the first failed call ends the service; with four slots three are lost and the fourth still serves")

    def test_those_and_listed_name_the_requests_of_one_outcome(self):
        log = [("r01", "answered"), ("r02", "failed"), ("r03", "answered")]
        self.assertEqual([those(log, "answered"), those(log, "failed"), those(log, "refused"), listed(["r08", "r09"]), listed(["r02"]), listed([])], [["r01", "r03"], ["r02"], [], "2 (r08 r09)", "1 (r02)", "0"])

    def test_with_the_rule_the_error_still_reaches_the_caller(self):
        store = {"limit": 3, "taken": 0}
        with self.assertRaises(TimeoutError) as raised:
            by_the_rule(store, "r02", model)
        self.assertEqual([str(raised.exception), store["taken"]], ["r02: no answer in time", 0])
        shipped, rule = serve(as_shipped, REQUESTS, model, LIMIT)[0], serve(by_the_rule, REQUESTS, model, LIMIT)[0]
        self.assertEqual([those(rule, "failed"), those(shipped, "failed"), those(rule, "answered"), those(shipped, "answered"), those(shipped, "refused")],
                         [["r02", "r05", "r07"], ["r02", "r05", "r07"], ["r01", "r03", "r04", "r06", "r08", "r09", "r10"], ["r01", "r03", "r04", "r06"], ["r08", "r09", "r10"]],
                         "finally hides nothing: the three calls that fail are reported as failed by both versions, and the rule answers the three requests that were refused")

    def test_inputs_are_not_modified(self):
        requests, fails = list(REQUESTS), dict(FAILS)
        store = {"limit": 3, "taken": 0}
        by_the_rule(store, "r01", model)
        as_shipped(store, "r01", model)
        serve(by_the_rule, REQUESTS, model, LIMIT)
        self.assertEqual([REQUESTS, FAILS, store], [requests, fails, {"limit": 3, "taken": 0}])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its handle replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def handle(store, request, call):")
        end = source.index("def serve(requests, call, limit):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: two calls ran out of time; 0 were counted\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.serve(starter.REQUESTS, starter.model, starter.LIMIT), ({"answered": 7, "failed": 3, "refused": 0}, {"limit": 3, "taken": 0, "timeouts": 0}),
                         "as shipped the practice file gives every slot back and counts no timeout")

    def test_starter_check_catches_a_version_that_counts_every_call_that_fails(self):
        body = self.ANSWER.replace("    except TimeoutError:\n", "    except Exception:\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: two calls ran out of time; 3 were counted", "a call that loses its connection did not run out of time")

    def test_starter_check_catches_a_version_that_keeps_the_error_to_itself(self):
        body = self.ANSWER.replace('        store["timeouts"] += 1\n        raise\n', '        store["timeouts"] += 1\n')
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: the error must still reach the caller; 1 of 3 arrived", "without raise the error ends in handle, and the caller takes the None that comes back for a refusal")

    def test_starter_check_catches_a_version_that_gives_the_slot_back_only_where_it_looks(self):
        body = '''def handle(store, request, call):
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        answer = call(request)
    except TimeoutError:
        store["timeouts"] += 1
        store["taken"] -= 1
        raise
    store["taken"] -= 1
    return answer'''
        self.assertEqual(self.first_line_of(body), "NOT OK: every slot must be given back; 1 still taken at the end", "without finally the call that loses its connection costs a slot")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def handle(store, request, call):
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    late = False
    try:
        answer = call(request)
    except TimeoutError as problem:
        late = True
        raise problem
    finally:
        store["taken"] -= 1
        if late:
            store["timeouts"] += 1
    return answer'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_a_call_that_runs_out_of_time_and_passes_the_error_on(self):
        module = practice_answer
        got = []
        for problem in (TimeoutError("late"), ConnectionError("closed"), ValueError("other"), asyncio.CancelledError()):
            store = {"limit": 3, "taken": 1, "timeouts": 5}

            def call(request, problem=problem):
                raise problem

            try:
                module.handle(store, "r00", call)
            except BaseException as came:
                got.append((came is problem, store["taken"], store["timeouts"]))
        store = {"limit": 3, "taken": 0, "timeouts": 0}
        self.assertEqual([got, module.handle(store, "r01", module.model), store, module.handle({"limit": 1, "taken": 1, "timeouts": 0}, "r02", module.model), module.serve(module.REQUESTS, module.model, module.LIMIT),
                          module.serve(["r02", "r07", "r02"], module.model, 1), module.serve([], module.model, 3)],
                         [[(True, 1, 6), (True, 1, 5), (True, 1, 5), (True, 1, 5)], "answer to r01", {"limit": 3, "taken": 0, "timeouts": 0}, None, ({"answered": 7, "failed": 3, "refused": 0}, {"limit": 3, "taken": 0, "timeouts": 2}),
                          ({"answered": 0, "failed": 3, "refused": 0}, {"limit": 1, "taken": 0, "timeouts": 3}), ({"answered": 0, "failed": 0, "refused": 0}, {"limit": 3, "taken": 0, "timeouts": 0})],
                         "only TimeoutError is counted, the error that arrives is the one that was raised, the slot comes back every time, and a request that is refused counts nothing")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def handle(store, request, call):"))
        self.assertEqual(segment(answer, "def serve(requests, call, limit):"), segment(source, "def serve(requests, call, limit):"))
        self.assertIn("    try:\n        return call(request)\n    finally:\n        store[\"taken\"] -= 1\n", source, "as shipped the practice file is the rule of the lesson")
        self.assertEqual([starter.REQUESTS, starter.FAILS, starter.LIMIT], [practice_answer.REQUESTS, practice_answer.FAILS, practice_answer.LIMIT])
        self.assertEqual([starter.REQUESTS, starter.FAILS, starter.LIMIT], [REQUESTS, FAILS, LIMIT], "the practice file has the input of the worked example")


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"limit": LIMIT, "requests": list(REQUESTS), "fails": dict(FAILS)})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        shipped, rule = trace["versions"]["shipped"], trace["versions"]["rule"]
        self.assertEqual([shipped["taken"], shipped["during"], rule["taken"], rule["during"], [outcome for request, outcome in shipped["log"]].count("refused"), trace["practice"], watch(by_the_rule) == rule],
                         [[0, 1, 1, 1, 2, 2, 3, 3, 3, 3], [1, 1, 2, 2, 2, 3, 3, None, None, None], [0] * 10, [1] * 10, 3, {"counts": {"answered": 7, "failed": 3, "refused": 0}, "timeouts": 2, "taken": 0, "shipped": 0}, True],
                         "while a call runs it holds one slot more than were lost before it; a request that is refused makes no call")


if __name__ == "__main__":
    unittest.main()
