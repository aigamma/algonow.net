"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the problems named for a call
are compared with an independent checker that classifies each argument by the
exact type of its value (lesson_support.py). The seeded property checks and
the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import re
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, expected, kinds, kinds_of, run_alone, run_source_alone
from tool_call_check import practice_answer, solution
from tool_call_check.solution import CALLS, SCHEMA, refund, run_checked, run_unchecked, validate

PROBLEMS = [
    [],
    ["amount must be a number, got str"],
    ["amount must be at least 0.01, got -20"],
    ["missing argument: ticket_id", "unknown argument: note", "reason must be one of duplicate, damaged, late; got 'changed my mind'"],
    ["amount must be a number, got bool"],
]
GOOD = {"ticket_id": "T-1", "amount": 5, "reason": "late"}


def with_value(name, value):
    return {**GOOD, name: value}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_schema_of_three_arguments_and_five_calls(self):
        self.assertEqual(list(SCHEMA), ["ticket_id", "amount", "reason"])
        self.assertEqual(SCHEMA["amount"], {"type": "number", "min": 0.01, "max": 500})
        self.assertEqual(SCHEMA["reason"]["one_of"], ["duplicate", "damaged", "late"])
        self.assertEqual(len(CALLS), 5)
        self.assertEqual([type(call.get("amount")).__name__ for call in CALLS], ["float", "str", "int", "int", "bool"])
        self.assertEqual(json.loads(json.dumps(CALLS)), CALLS, "every call is something a model can write as JSON")

    def test_the_problems_named_for_each_call_of_the_lesson(self):
        for call, problems in zip(CALLS, PROBLEMS, strict=True):
            self.assertEqual(validate(call, SCHEMA), problems)
            self.assertEqual(kinds_of(validate(call, SCHEMA)), kinds(call, SCHEMA))

    def test_every_problem_of_a_call_is_named_and_not_only_the_first(self):
        self.assertEqual(validate({}, SCHEMA), ["missing argument: amount", "missing argument: reason", "missing argument: ticket_id"])
        self.assertEqual(validate({"ticket_id": 5, "amount": "x", "reason": 9}, SCHEMA),
                         ["ticket_id must be text, got int", "amount must be a number, got str", "reason must be text, got int"])
        self.assertEqual(validate({"b": 1, "a": 2, **GOOD}, SCHEMA), ["unknown argument: a", "unknown argument: b"], "unknown names come in alphabetical order")

    def test_a_number_may_be_an_int_or_a_float_but_not_a_bool(self):
        for amount in (30, 49.5, 1, 500, 0.01):
            self.assertEqual(validate(with_value("amount", amount), SCHEMA), [], amount)
        self.assertTrue(isinstance(True, int), "in Python a bool is an int, which is why the check asks about bool first")
        for amount, name in ((True, "bool"), (False, "bool"), ("50", "str"), (None, "NoneType"), ([50], "list"), ({"value": 50}, "dict")):
            self.assertEqual(validate(with_value("amount", amount), SCHEMA), [f"amount must be a number, got {name}"])

    def test_the_range_includes_its_ends_and_rejects_what_is_not_a_number_at_all(self):
        self.assertEqual(validate(with_value("amount", 0), SCHEMA), ["amount must be at least 0.01, got 0"])
        self.assertEqual(validate(with_value("amount", 500.01), SCHEMA), ["amount must be at most 500, got 500.01"])
        self.assertEqual(validate(with_value("amount", float("nan")), SCHEMA), ["amount must be at least 0.01, got nan"], "nan compares false to everything and is still caught")
        self.assertEqual(validate(with_value("amount", float("inf")), SCHEMA), ["amount must be at most 500, got inf"])
        self.assertEqual(validate({"n": -5}, {"n": {"type": "number"}}), [], "a number with no range is only checked for its type")

    def test_text_must_be_text_and_one_of_the_allowed_values(self):
        self.assertEqual(validate(with_value("reason", 5), SCHEMA), ["reason must be text, got int"])
        self.assertEqual(validate(with_value("reason", "Late"), SCHEMA), ["reason must be one of duplicate, damaged, late; got 'Late'"], "the comparison is exact")
        self.assertEqual(validate(with_value("ticket_id", ""), SCHEMA), [], "text with no list of allowed values can be any text")
        self.assertEqual(validate(with_value("ticket_id", None), SCHEMA), ["ticket_id must be text, got NoneType"])

    def test_a_call_runs_only_when_it_has_no_problems(self):
        with mock.patch.object(solution, "refund", wraps=refund) as tool:
            outcomes = [run_checked(call, SCHEMA) for call in CALLS]
        self.assertEqual(tool.call_count, 1, "the tool is called for one of the five calls")
        self.assertEqual(outcomes[0], ("done", "refunded 49.50 on T-1042 (duplicate)"))
        self.assertEqual(outcomes[1:], [("rejected", problems) for problems in PROBLEMS[1:]])

    def test_what_shipped_crashes_twice_and_runs_two_calls_it_never_should_have(self):
        self.assertEqual([run_unchecked(call) for call in CALLS], [
            ("done", "refunded 49.50 on T-1042 (duplicate)"),
            ("crashed", "ValueError"),
            ("done", "refunded -20.00 on T-1044 (damaged)"),
            ("crashed", "TypeError"),
            ("done", "refunded 1.00 on T-1046 (late)"),
        ])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((SCHEMA, CALLS))
        for call in CALLS:
            validate(call, SCHEMA)
            run_checked(call, SCHEMA)
            run_unchecked(call)
            practice_answer.validate_with_optional(call, SCHEMA)
        self.assertEqual((SCHEMA, CALLS), before)


def optional_schema():
    schema = dict(SCHEMA)
    schema["note"] = {"type": "text", "optional": True}
    return schema


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its validate_with_optional replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def validate_with_optional(args, schema):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the first call leaves out the optional note and has no problems; got ['missing argument: note']\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_drops_every_optional_rule(self):
        dropped = '''def validate_with_optional(args, schema):
    needed = {}
    for name, rule in schema.items():
        if not rule.get("optional", False):
            needed[name] = rule
    return validate(args, needed)'''
        result = run_source_alone(self.edited_starter(dropped))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the fourth call still misses ticket_id and has a reason that is not allowed, and nothing else; got "), result.stdout)
        self.assertIn("unknown argument: note", result.stdout.splitlines()[0])
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_does_not_check_an_optional_value(self):
        unchecked = '''def validate_with_optional(args, schema):
    needed = {}
    kept = {}
    for name, rule in schema.items():
        if not rule.get("optional", False):
            needed[name] = rule
    for name, value in args.items():
        if name in needed or name not in schema:
            kept[name] = value
    return validate(kept, needed)'''
        result = run_source_alone(self.edited_starter(unchecked))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: an optional argument that is present is still checked; got []")
        self.assertEqual(result.stderr, "")

    def test_a_version_that_removes_only_the_missing_lines_also_prints_the_expected_output(self):
        filtered = '''def validate_with_optional(args, schema):
    kept = []
    for problem in validate(args, schema):
        name = problem.removeprefix("missing argument: ")
        if name != problem and schema[name].get("optional", False):
            continue
        kept.append(problem)
    return kept'''
        result = run_source_alone(self.edited_starter(filtered))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_lets_an_optional_argument_be_left_out_and_checks_it_when_it_is_there(self):
        check = practice_answer.validate_with_optional
        schema = optional_schema()
        self.assertEqual(check(CALLS[0], schema), [])
        self.assertEqual(check(CALLS[3], schema), ["missing argument: ticket_id", "reason must be one of duplicate, damaged, late; got 'changed my mind'"])
        self.assertEqual(check({**GOOD, "note": 7}, schema), ["note must be text, got int"])
        self.assertEqual(check({**GOOD, "note": "call back"}, schema), [])
        self.assertEqual(check({}, schema), ["missing argument: amount", "missing argument: reason", "missing argument: ticket_id"], "the others are still required")
        for call in CALLS:
            self.assertEqual(check(call, SCHEMA), validate(call, SCHEMA), "with no optional rule it is the worked function")
            self.assertEqual(kinds_of(check(call, schema)), kinds(call, schema))
        self.assertNotIn("note", SCHEMA)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# What the refund tool accepts."
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def validate_with_optional"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def validate(args, schema):"), segment(text, first, "def refund("), "the practice runs on the same schema and calls")
        self.assertEqual(segment(starter, "def validate(args, schema):", "def validate_with_optional"), segment(text, "def validate(args, schema):", "def run_checked"), "with the same validate")


OPTIONAL = {"name": "note", "rule": {"type": "text", "optional": True}}


def derive_trace(schema=SCHEMA, calls=CALLS, practice=OPTIONAL):
    """Everything the animation needs, from the real functions: every call
    with its arguments as Python shows them, what shipped did with it, what
    the check decided, and the problems named for it; the totals; and the
    practice answer's problems for the call without problems and for the call
    with several, the first and the fourth of the lesson's calls, whose names
    the trace keeps. The animation's JavaScript port must reproduce this
    exactly."""
    out = []
    for args in calls:
        outcome, detail = run_unchecked(args)
        status, result = run_checked(args, schema)
        problems = [] if status == "done" else result
        broken = sorted({name for name, _ in kinds_of(problems)})
        out.append({"args": [[name, repr(value)] for name, value in args.items()], "shipped": {"outcome": outcome, "detail": detail},
                    "checked": {"status": status, "result": result if status == "done" else None, "problems": problems}, "broken": broken})
    ran_wrongly = sum(1 for call in out if call["shipped"]["outcome"] == "done" and call["checked"]["status"] == "rejected")
    optional = {**schema, practice["name"]: practice["rule"]}
    group = groups({"calls": out})

    def practice_of(indexes):
        return practice_answer.validate_with_optional(calls[indexes[0]], optional) if indexes else None
    return {
        "schema": schema,
        "calls": out,
        "totals": {"right": sum(1 for call in out if call["shipped"]["outcome"] == "done" and call["checked"]["status"] == "done"),
                   "crashed": sum(1 for call in out if call["shipped"]["outcome"] == "crashed"), "ranWrongly": ran_wrongly,
                   "rejected": sum(1 for call in out if call["checked"]["status"] == "rejected"), "problems": sum(len(call["checked"]["problems"]) for call in out)},
        "practice": {"first": practice_of(group["valid"]), "fourth": practice_of(group["several"])},
    }


def trace_of(data):
    return derive_trace(data["schema"], data["calls"], data["practice"])


def groups(trace):
    """The calls of each checking step, as indexes: no problems, one problem, more than one."""
    def of(test):
        return [index for index, call in enumerate(trace["calls"]) if test(len(call["checked"]["problems"]))]
    return {"valid": of(lambda count: count == 0), "single": of(lambda count: count == 1), "several": of(lambda count: count > 1)}


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def many(n, one, more):
    return f"{n} {one if n == 1 else more}"


def name_and_tag(problem):
    """Which argument a sentence is about, and the few words the figure writes under it."""
    if problem.startswith("missing argument: "):
        return problem.removeprefix("missing argument: "), "missing"
    if problem.startswith("unknown argument: "):
        return problem.removeprefix("unknown argument: "), "unknown"
    name, rest = problem.split(" must be ", 1)
    if rest.startswith("at least"):
        return name, f"under {rest.split(' ')[2].replace(',', '')}"
    if rest.startswith("at most"):
        return name, f"over {rest.split(' ')[2].replace(',', '')}"
    if rest.startswith("one of"):
        return name, "not allowed"
    return name, f"{rest.split('got ')[1]}, not {'a number' if rest.startswith('a number') else 'text'}"


def lastly(problem):
    name, tag = name_and_tag(problem)
    an = "an" if name[0] in "aeiou" else "a"
    if tag == "not allowed":
        return f"{an} {name} that is not allowed"
    if tag.startswith(("under ", "over ")):
        return f"{an} {name} {tag}"
    return f"{an} {name} that is {tag.split(', ')[1]}"


DURATION = {"intro": 3.2, "shipped": 4.0, "valid": 3.4, "single": 4.4, "several": 4.0, "totals": 3.4, "practice": 3.6}


def captions(trace):
    """The seven captions, as the figure's model writes them."""
    calls, totals = trace["calls"], trace["totals"]
    group = groups(trace)

    def numbers(indexes):
        return listed([index + 1 for index in indexes])
    wrong = [call["shipped"]["detail"].split(" ")[1] for call in calls if call["shipped"]["outcome"] == "done" and call["checked"]["status"] == "rejected"]
    single = [f"Call {index + 1}: {calls[index]['checked']['problems'][0]}" for index in group["single"]]
    named = calls[group["several"][0]]["checked"]["problems"]
    first = trace["practice"]["first"]
    return [
        f"{len(calls)} tool calls, as the model wrote them. The tool is refund, and it takes {listed(list(trace['schema']))}.",
        f"What shipped passed each call straight to the tool. {totals['right']} was right. {totals['crashed']} crashed. And {totals['ranWrongly']} ran that never should have: "
        f"{'a refund' if len(wrong) == 1 else 'refunds'} of {listed(wrong)}.",
        f"Now check each call against the schema before anything runs. Call {numbers(group['valid'])} has every argument, of the right type and in range. No problems, so it runs.",
        f"Calls {numbers(group['single'])} each have one problem, and each is named. {'. '.join(single)}.",
        f"Call {numbers(group['several'])} has {len(named)} problems, and {'both' if len(named) == 2 else 'all'} are named at once: {'; '.join(named[:-1])}; and {lastly(named[-1])}.",
        f"Checked first, {len(calls) - totals['rejected']} call runs and {totals['rejected']} are rejected, with {totals['problems']} problems named in words the model can read and correct. "
        "Nothing crashes, and no refund is issued by mistake.",
        f"Practice variation: let the schema mark an argument as optional. With an optional note, call {numbers(group['several'])} is down to "
        f"{many(len(trace['practice']['fourth']), 'problem', 'problems')}, and call {numbers(group['valid'])} still has {'none' if not first else len(first)}.",
    ]


# The canvas, as the figure's model lays it out.
CHIP_X, CHAR, SHIPPED_X, TOKEN, EM = 86, 6.3, 598, 10, 0.62
ROOM_TO, TRAVEL, APART = SHIPPED_X - 8, 40, 6


def chips_of(call, schema):
    """The boxes of a call: the schema's arguments in its order, given or missing, then those it does not know."""
    tags = dict(name_and_tag(problem) for problem in call["checked"]["problems"])
    given = dict(call["args"])
    chips = [(name, given.get(name), tags.get(name)) for name in schema if name in given or tags.get(name) == "missing"]
    return chips + [(name, shown, tags.get(name)) for name, shown in call["args"] if name not in schema]


def boxes_of(chips, room):
    """Where each box stands, [x, width, missing], once room is made for the missing ones (room 1) or before (room 0)."""
    out, after, before = [], CHIP_X, CHIP_X
    for name, shown, _ in chips:
        missing = shown is None
        width = len(name if missing else f"{name} {shown}") * CHAR + 14
        out.append((before + (after - before) * room, width, missing))
        after += width + 8
        if not missing:
            before += width + 8
    return out


def writable(value):
    if isinstance(value, str):
        return all(" " <= ch <= "~" for ch in value) and "'" not in value and "\\" not in value
    if isinstance(value, bool) or value is None:
        return True
    if isinstance(value, (int, float)):
        return abs(value) < 1e6 and abs(value * 100 - round(value * 100)) < 1e-6
    return False


def limits_broken(trace, data):
    """The limits of the figure's model (refuse in visuals/toolCallModel.js) that a set of calls breaks, by name, in
    the model's order; where a broken limit leaves a later one nothing to measure, that one is not measured."""
    broken = []
    if trace["schema"] != SCHEMA or list(trace["schema"]) != list(SCHEMA):
        broken.append("schema")
    if data["practice"] != OPTIONAL:
        broken.append("practice")
    calls = trace["calls"]
    if not 4 <= len(calls) <= 5:
        broken.append("calls")
    for args in data["calls"]:
        if any(not re.fullmatch(r"[a-z][a-z0-9_]{0,11}", name) for name in args):
            broken.append("name")
        if any(not writable(value) for value in args.values()):
            broken.append("value")
    group = groups(trace)
    if len(group["valid"]) != 1:
        broken.append("one valid")
    if len(group["single"]) < 2:
        broken.append("singles")
    if len(group["several"]) != 1:
        broken.append("one several")
    if len(group["valid"]) != 1 or len(group["several"]) != 1:
        return broken
    named = calls[group["several"][0]]["checked"]["problems"]
    if len(trace["practice"]["fourth"]) != len(named) - 1:
        broken.append("note")
    if name_and_tag(named[-1])[1] in ("missing", "unknown"):
        broken.append("last problem")
    if trace["totals"]["ranWrongly"] == 0:
        broken.append("ran wrongly")
    for call in calls:
        chips = chips_of(call, trace["schema"])
        boxes = boxes_of(chips, 1)
        if max(x + width for x, width, _ in boxes) > ROOM_TO + 1e-9:
            broken.append("room")
        packed = [x + width for x, width, missing in boxes_of(chips, 0) if not missing]
        if SHIPPED_X - 4 - TOKEN - (max(packed) + 8) < TRAVEL - 1e-9:
            broken.append("travel")
        words = [(x + 2, x + 2 + len(tag) * 10.5 * EM) for (x, _, _), (_, _, tag) in zip(boxes, chips) if tag]
        if any(left_end + APART > next_start + 1e-9 for (_, left_end), (next_start, _) in zip(words, words[1:])):
            broken.append("words apart")
        if words and words[-1][1] > ROOM_TO + 1e-9:
            broken.append("words clear")
    writable_captions = group["single"] and "last problem" not in broken and "ran wrongly" not in broken
    if writable_captions and any(len(caption) / duration > 60 for caption, duration in zip(captions(trace), DURATION.values())):
        broken.append("pace")
    return broken


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on calls.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_calls_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "calls.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"schema": SCHEMA, "calls": CALLS, "practice": {"name": "note", "rule": {"type": "text", "optional": True}}})
        self.assertIn('schema["note"] = {"type": "text", "optional": True}', (PACKAGE / "starter.py").read_text(encoding="utf-8"), "the optional rule is the one the practice file adds")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([call["shipped"]["outcome"] for call in trace["calls"]], ["done", "crashed", "done", "crashed", "done"])
        self.assertEqual([call["checked"]["status"] for call in trace["calls"]], ["done", "rejected", "rejected", "rejected", "rejected"])
        self.assertEqual([call["broken"] for call in trace["calls"]], [[], ["amount"], ["amount"], ["note", "reason", "ticket_id"], ["amount"]])
        self.assertEqual(trace["totals"], {"right": 1, "crashed": 2, "ranWrongly": 2, "rejected": 4, "problems": 6})
        self.assertEqual(trace["calls"][4]["args"][1], ["amount", "True"])
        self.assertEqual((trace["practice"]["first"], len(trace["practice"]["fourth"])), ([], 2))

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of calls; their
        traces are the real functions', every problem is confirmed again by the
        independent checker and every outcome of what shipped by Python's own
        rules, each caption is written out, and every limit of the figure's
        model is held at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        traces = [trace_of(data) for data in inputs]
        self.assertEqual(stored, traces)

        def shipped_by_hand(args):
            """What refund(**args) does, worked out from Python's rules rather than by calling it."""
            if set(args) != {"ticket_id", "amount", "reason"}:
                return {"outcome": "crashed", "detail": "TypeError"}          # a keyword missing, or one it does not take
            if type(args["amount"]) is str:
                return {"outcome": "crashed", "detail": "ValueError"}         # the format code f is not for text
            if type(args["amount"]) not in (int, float, bool):
                return {"outcome": "crashed", "detail": "TypeError"}
            return {"outcome": "done", "detail": "refunded %.2f on %s (%s)" % (args["amount"], args["ticket_id"], args["reason"])}

        for data, trace in zip(inputs, traces):
            self.assertEqual((data["schema"], data["practice"]), (SCHEMA, OPTIONAL))
            for args, call in zip(data["calls"], trace["calls"], strict=True):
                self.assertEqual(kinds_of(call["checked"]["problems"]), kinds(args, SCHEMA))
                self.assertEqual(len(call["checked"]["problems"]), len(kinds(args, SCHEMA)), "one sentence for each problem")
                self.assertEqual(call["checked"]["status"] == "done", not kinds(args, SCHEMA), "a call runs exactly when it has no problems")
                self.assertEqual(call["shipped"], shipped_by_hand(args))
                self.assertEqual(call["args"], [[name, repr(value)] for name, value in args.items()])
            group = groups(trace)
            several = data["calls"][group["several"][0]]
            self.assertEqual(trace["practice"]["fourth"], [problem for problem in validate(several, SCHEMA) if problem != "unknown argument: note"], "the optional note drops exactly its own problem")
            self.assertEqual(trace["practice"]["first"], [])
            self.assertEqual(limits_broken(trace, data), [])
        self.assertEqual([[(call["shipped"]["outcome"], len(call["checked"]["problems"])) for call in trace["calls"]] + [trace["totals"]] for trace in traces], [
            [("done", 1), ("crashed", 2), ("done", 0), ("crashed", 1), {"right": 1, "crashed": 2, "ranWrongly": 1, "rejected": 3, "problems": 4}],
            [("done", 1), ("done", 0), ("done", 1), ("done", 1), ("crashed", 4), {"right": 1, "crashed": 1, "ranWrongly": 3, "rejected": 4, "problems": 7}],
        ])
        self.assertEqual([captions(trace) for trace in traces], [[
            "4 tool calls, as the model wrote them. The tool is refund, and it takes ticket_id, amount and reason.",
            "What shipped passed each call straight to the tool. 1 was right. 2 crashed. And 1 ran that never should have: a refund of 30.00.",
            "Now check each call against the schema before anything runs. Call 3 has every argument, of the right type and in range. No problems, so it runs.",
            "Calls 1 and 4 each have one problem, and each is named. Call 1: reason must be one of duplicate, damaged, late; got 'wrong size'. Call 4: missing argument: amount.",
            "Call 2 has 2 problems, and both are named at once: unknown argument: note; and an amount over 500.",
            "Checked first, 1 call runs and 3 are rejected, with 4 problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.",
            "Practice variation: let the schema mark an argument as optional. With an optional note, call 2 is down to 1 problem, and call 3 still has none.",
        ], [
            "5 tool calls, as the model wrote them. The tool is refund, and it takes ticket_id, amount and reason.",
            "What shipped passed each call straight to the tool. 1 was right. 1 crashed. And 3 ran that never should have: refunds of 18.00, 1200.00 and 40.00.",
            "Now check each call against the schema before anything runs. Call 2 has every argument, of the right type and in range. No problems, so it runs.",
            "Calls 1, 3 and 4 each have one problem, and each is named. Call 1: ticket_id must be text, got int. Call 3: amount must be at most 500, got 1200. Call 4: reason must be text, got NoneType.",
            "Call 5 has 4 problems, and all are named at once: missing argument: reason; unknown argument: note; ticket_id must be text, got int; and an amount under 0.01.",
            "Checked first, 1 call runs and 4 are rejected, with 7 problems named in words the model can read and correct. Nothing crashes, and no refund is issued by mistake.",
            "Practice variation: let the schema mark an argument as optional. With an optional note, call 5 is down to 3 problems, and call 2 still has none.",
        ]])
        own = derive_trace()
        self.assertEqual(captions(own)[4], "Call 4 has 3 problems, and all are named at once: missing argument: ticket_id; unknown argument: note; and a reason that is not allowed.")
        self.assertEqual(captions(own)[6], "Practice variation: let the schema mark an argument as optional. With an optional note, call 4 is down to 2 problems, and call 1 still has none.")
        self.assertEqual(limits_broken(own, {"schema": SCHEMA, "calls": CALLS, "practice": OPTIONAL}), [], "the lesson's own calls fit as well")
        self.assertEqual(lastly("amount must be a number, got str"), "an amount that is not a number")
        self.assertEqual(lastly("ticket_id must be text, got int"), "a ticket_id that is not text")

        second, third = inputs

        def broken_after(base, *changes):
            data = copy.deepcopy(base)
            for change in changes:
                change(data)
            return limits_broken(trace_of(data), data)

        def call_to(k, args):
            def change(data):
                data["calls"][k] = dict(args)
            return change

        def set_arg(k, name, value):
            def change(data):
                data["calls"][k][name] = value
            return change

        def drop_arg(k, name):
            def change(data):
                del data["calls"][k][name]
            return change

        def drop_call(k):
            def change(data):
                del data["calls"][k]
            return change

        def add_call(args):
            def change(data):
                data["calls"].append(dict(args))
            return change

        def schema_is(schema):
            def change(data):
                data["schema"] = schema
            return change

        def practice_is(practice):
            def change(data):
                data["practice"] = practice
            return change

        def singles_with_reasons(*reasons):
            """Calls 1, 3 and 4 of the third input, each with a reason the policy does not know as its one problem."""
            return [call_to(0, {"ticket_id": "T-3301", "amount": 18, "reason": reasons[0]}), call_to(2, {"ticket_id": "T-3303", "amount": 120, "reason": reasons[1]}),
                    call_to(3, {"ticket_id": "T-3304", "amount": 40, "reason": reasons[2]})]

        several = {"ticket_id": "T-2211", "amount": 650}
        for broken, data, changes in [
            # The lesson's schema and optional note.
            (["schema"], second, [schema_is({**SCHEMA, "amount": {"type": "number", "min": 0.01, "max": 600}})]),
            (["schema"], second, [schema_is({"amount": SCHEMA["amount"], "ticket_id": SCHEMA["ticket_id"], "reason": SCHEMA["reason"]})]),
            (["practice", "note"], second, [practice_is({"name": "memo", "rule": {"type": "text", "optional": True}})]),
            (["practice"], second, [practice_is({"name": "note", "rule": {"type": "text", "optional": True, "max": 5}})]),
            # Four or five calls.
            (["calls"], third, [add_call({"ticket_id": "T-3306", "amount": 12, "reason": "lost"})]),
            (["calls", "singles"], second, [drop_call(3)]),
            # Names and values that Python and the port write alike.
            ([], second, [call_to(1, {**several, "note": "u", "a23456789012": 1})]),
            (["name"], second, [call_to(1, {**several, "note": "u", "a234567890123": 1})]),
            (["name"], second, [call_to(1, {**several, "note": "u", "A23": 1})]),
            (["name"], second, [call_to(1, {**several, "note": "u", "a-b": 1})]),
            (["value"], second, [set_arg(0, "reason", "wrong's size")]),
            (["value"], second, [set_arg(0, "reason", "wrong\\size")]),
            (["value"], second, [set_arg(0, "reason", "wrong size\u00e9")]),
            (["value"], second, [set_arg(0, "reason", "wrong size\x7f")]),
            ([], second, [set_arg(0, "reason", "wrong size~")]),
            ([], third, [set_arg(2, "amount", 999999.99)]),
            (["value"], third, [set_arg(2, "amount", 1000000)]),
            (["value"], third, [set_arg(2, "amount", 1200.005)]),
            (["value"], second, [set_arg(2, "amount", 64.255)]),
            (["value"], third, [set_arg(3, "reason", [1])]),
            (["value"], third, [set_arg(3, "reason", {"a": 1})]),
            # One call without problems, two or more with one, and one with several.
            (["one valid"], second, [set_arg(2, "amount", "64.25")]),
            (["one valid", "singles"], second, [set_arg(0, "reason", "late")]),
            (["singles", "one several"], second, [set_arg(3, "note", "again")]),
            (["one several"], second, [drop_arg(1, "note")]),
            (["one several"], third, [set_arg(0, "note", "again")]),
            # A note that the practice leaves out, and a last problem about a value.
            (["note"], second, [call_to(1, {**several, "reason": "late", "memo": "urgent"})]),
            (["note"], second, [set_arg(1, "note", 7)]),
            (["last problem"], second, [drop_arg(1, "amount")]),
            # A call that what shipped ran although it has a problem.
            (["ran wrongly"], second, [call_to(0, {"ticket_id": "T-2210", "amount": "30", "reason": "damaged"})]),
            # Room in each row.
            ([], second, [set_arg(3, "ticket_id", "T-2213" + "x" * 28)]),
            (["room"], second, [set_arg(3, "ticket_id", "T-2213" + "x" * 29)]),
            ([], second, [set_arg(1, "note", "urgent VIP")]),
            (["travel"], second, [set_arg(1, "note", "urgent, VIP")]),
            (["words apart"], third, [set_arg(4, "ticket_id", None)]),
            ([], second, [call_to(1, {**several, "xyz": 1, "note": "urgent"})]),
            (["words apart"], second, [call_to(1, {**several, "xy": 1, "note": "urgent"})]),
            ([], second, [call_to(1, {**several, "ticket_id": "T-2211" + "x" * 16, "note": "u", "q": 1})]),
            (["words clear"], second, [call_to(1, {**several, "ticket_id": "T-2211" + "x" * 17, "note": "u", "q": 1})]),
            # No caption faster than sixty characters a second.
            ([], third, singles_with_reasons("abcde", "fghij", "klmn")),
            (["pace"], third, singles_with_reasons("abcde", "fghij", "klmno")),
        ]:
            self.assertEqual(broken_after(data, *changes), broken, (broken, changes))
        for reasons, length in ((("abcde", "fghij", "klmn"), 264), (("abcde", "fghij", "klmno"), 265)):
            data = copy.deepcopy(third)
            for change in singles_with_reasons(*reasons):
                change(data)
            self.assertEqual(len(captions(trace_of(data))[3]), length, "the single step lasts 4.4 seconds: 264 characters read at sixty a second")


if __name__ == "__main__":
    unittest.main()
