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


def derive_trace():
    """Everything the animation needs, from the real functions: every call
    with its arguments as Python shows them, what shipped did with it, what
    the check decided, and the problems named for it; the totals; and the
    practice answer's problems for the first and fourth calls. The
    animation's JavaScript port must reproduce this exactly."""
    calls = []
    for args in CALLS:
        outcome, detail = run_unchecked(args)
        status, result = run_checked(args, SCHEMA)
        problems = [] if status == "done" else result
        broken = sorted({name for name, _ in kinds_of(problems)})
        calls.append({"args": [[name, repr(value)] for name, value in args.items()], "shipped": {"outcome": outcome, "detail": detail},
                      "checked": {"status": status, "result": result if status == "done" else None, "problems": problems}, "broken": broken})
    ran_wrongly = sum(1 for call in calls if call["shipped"]["outcome"] == "done" and call["checked"]["status"] == "rejected")
    schema = optional_schema()
    return {
        "schema": SCHEMA,
        "calls": calls,
        "totals": {"right": sum(1 for call in calls if call["shipped"]["outcome"] == "done" and call["checked"]["status"] == "done"),
                   "crashed": sum(1 for call in calls if call["shipped"]["outcome"] == "crashed"), "ranWrongly": ran_wrongly,
                   "rejected": sum(1 for call in calls if call["checked"]["status"] == "rejected"), "problems": sum(len(call["checked"]["problems"]) for call in calls)},
        "practice": {"first": practice_answer.validate_with_optional(CALLS[0], schema), "fourth": practice_answer.validate_with_optional(CALLS[3], schema)},
    }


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


if __name__ == "__main__":
    unittest.main()
