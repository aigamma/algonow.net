"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: everything here is exact
(field names, type names, counts), and the profile and the report are compared
with a second implementation written field first (lesson_support.py). The
seeded property checks and the comparison with the check that shipped live
beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, oracle_drift, oracle_profile, run_alone, run_source_alone
from schema_drift import practice_answer
from schema_drift.solution import NEW, OLD, listed, profile, schema_drift, shipped_check, type_name

EMPTY = {"added": [], "removed": [], "retyped": [], "partial": []}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_old_records_and_four_new_ones(self):
        self.assertEqual((len(OLD), len(NEW)), (3, 4))
        self.assertEqual([sorted(record) for record in OLD], [["id", "label", "ms", "score", "source", "text"]] * 3)
        self.assertEqual([len(record) for record in NEW], [6, 6, 6, 5])
        for record in OLD + NEW:
            for value in record.values():
                if isinstance(value, float):
                    self.assertNotEqual(value, int(value), "every decimal number has a fractional part, so JSON keeps it apart from a whole one")

    def test_type_name_names_what_a_value_is(self):
        values = ["a", 3, 3.5, None, True, [1], {"k": 1}, (1, 2)]
        self.assertEqual([type_name(value) for value in values], ["str", "int", "float", "NoneType", "bool", "list", "dict", "tuple"])
        self.assertEqual(type_name("0.82"), "str", "a number written as text is text")

    def test_profile_of_the_two_batches(self):
        old_types, old_counts = profile(OLD)
        self.assertEqual(old_types, {"id": {"str"}, "text": {"str"}, "label": {"str"}, "score": {"float"}, "source": {"str"}, "ms": {"int"}})
        self.assertEqual(old_counts, {"id": 3, "text": 3, "label": 3, "score": 3, "source": 3, "ms": 3})
        new_types, new_counts = profile(NEW)
        self.assertEqual(new_types, {"id": {"str"}, "text": {"str"}, "label": {"str", "NoneType"}, "score": {"float", "str"},
                                     "channel": {"str"}, "ms": {"float", "int"}})
        self.assertEqual(new_counts, {"id": 4, "text": 4, "label": 3, "score": 4, "channel": 4, "ms": 4})
        self.assertEqual(profile(OLD), oracle_profile(OLD))
        self.assertEqual(profile(NEW), oracle_profile(NEW))
        self.assertEqual(profile([]), ({}, {}))

    def test_the_drift_report_of_the_lesson_batches(self):
        report = schema_drift(OLD, NEW)
        self.assertEqual(report, {"added": ["channel"], "removed": ["source"], "retyped": ["label", "ms", "score"], "partial": ["label"]})
        self.assertEqual(report, oracle_drift(OLD, NEW))
        self.assertEqual(schema_drift(OLD, OLD), EMPTY, "a batch does not drift from itself")
        self.assertEqual(schema_drift(NEW, OLD), {"added": ["source"], "removed": ["channel"], "retyped": ["label", "ms", "score"], "partial": []},
                         "read the other way, the rename swaps sides and the old batch has no partial field")
        self.assertEqual(schema_drift(NEW, NEW), {"added": [], "removed": [], "retyped": [], "partial": ["label"]},
                         "partial describes the new batch alone")

    def test_the_report_does_not_depend_on_record_or_key_order(self):
        shuffled = [dict(reversed(list(record.items()))) for record in reversed(NEW)]
        self.assertEqual(schema_drift(list(reversed(OLD)), shuffled), schema_drift(OLD, NEW))
        report = schema_drift([{"b": 1, "a": 1}], [{"d": 1, "c": 1}])
        self.assertEqual((report["added"], report["removed"]), (["c", "d"], ["a", "b"]), "names come out sorted")

    def test_invalid_inputs_are_rejected(self):
        for old, new in [([], NEW), (OLD, []), ([], [])]:
            with self.assertRaises(ValueError) as caught:
                schema_drift(old, new)
            self.assertEqual(str(caught.exception), "both batches need at least one record")

    def test_inputs_are_not_modified(self):
        before = (copy.deepcopy(OLD), copy.deepcopy(NEW))
        profile(OLD)
        schema_drift(OLD, NEW)
        self.assertEqual((OLD, NEW), before)

    def test_the_check_that_shipped_and_the_printing_helper(self):
        self.assertTrue(shipped_check(OLD))
        self.assertTrue(shipped_check(NEW))
        self.assertFalse(shipped_check([{"id": "x"}]))
        self.assertFalse(shipped_check(OLD + [{"text": "no id"}]))
        self.assertTrue(shipped_check([]))
        self.assertEqual((listed({"str", "NoneType"}), listed([]), listed(set()), listed(["b", "a"])), ("NoneType, str", "-", "-", "a, b"))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its type_name replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def type_name(value):")
        end = starter.index("def profile")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected the retyped fields to be ['label', 'score']; got ['label', 'ms', 'score']"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_true_counted_as_a_number(self):
        careless = '''def type_name(value):
    if isinstance(value, (int, float)):
        return "number"
    return type(value).__name__'''
        result = run_source_alone(self.edited_starter(careless))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: True must stay a bool; got number")
        self.assertEqual(result.stderr, "")

    def test_following_the_hint_in_the_starter_prints_the_expected_output(self):
        hinted = '''def type_name(value):
    if isinstance(value, bool):
        return "bool"
    if isinstance(value, (int, float)):
        return "number"
    return type(value).__name__'''
        result = run_source_alone(self.edited_starter(hinted))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_treats_whole_and_decimal_numbers_as_one_kind(self):
        values = ["a", 3, 3.5, None, True, False, [1], {"k": 1}, "7"]
        self.assertEqual([practice_answer.type_name(value) for value in values],
                         ["str", "number", "number", "NoneType", "bool", "bool", "list", "dict", "str"])
        report = practice_answer.schema_drift(OLD, NEW)
        self.assertEqual(report, {"added": ["channel"], "removed": ["source"], "retyped": ["label", "score"], "partial": ["label"]})
        self.assertEqual(report, oracle_drift(OLD, NEW, practice_answer.type_name))
        types, _ = practice_answer.profile(NEW)
        self.assertEqual((types["ms"], types["score"]), ({"number"}, {"number", "str"}))
        self.assertEqual(practice_answer.schema_drift([{"n": 1}], [{"n": True}])["retyped"], ["n"], "a number that became a flag is still drift")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "OLD = [", "# --- answer begins ---"), segment(starter, "OLD = [", "def type_name"))
        self.assertEqual(segment(answer, "def profile"), segment(starter, "def profile"))
        self.assertEqual(segment(starter, "OLD = [", "def type_name"), segment(solution, "OLD = [", "def type_name"),
                         "the practice runs on the same two batches")
        self.assertEqual(segment(starter, "def profile", 'if __name__ == "__main__":'),
                         segment(solution, "def profile", "def shipped_check") + segment(solution, "def listed", 'if __name__ == "__main__":'),
                         "and with the same profile, schema_drift, and listed")


def derive_trace():
    """Everything the animation needs, from the real functions: each batch's
    size and, per field, the type names seen and the number of records that
    carry it; the union of the fields in report order; the report; what the
    shipped check says; what the filter on score raises on the new batch; and
    the practice answer's types and report. The animation's JavaScript port
    must reproduce this exactly."""
    def side(records, module_profile):
        types, counts = module_profile(records)
        return {"records": len(records), "types": {field: sorted(names) for field, names in sorted(types.items())},
                "counts": dict(sorted(counts.items()))}

    try:
        for record in NEW:
            record["score"] >= 0.8
        error = ""
    except TypeError as raised:
        error = str(raised)
    old, new = side(OLD, profile), side(NEW, profile)
    return {
        "old": old,
        "new": new,
        "fields": sorted(set(old["types"]) | set(new["types"])),
        "report": schema_drift(OLD, NEW),
        "shipped": {"old": shipped_check(OLD), "new": shipped_check(NEW)},
        "filterError": error,
        "practice": {"old": side(OLD, practice_answer.profile)["types"], "new": side(NEW, practice_answer.profile)["types"],
                     "report": practice_answer.schema_drift(OLD, NEW)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on batches.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_batches_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "batches.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"old": OLD, "new": NEW})
        self.assertEqual([list(record) for record in fixture["new"]], [list(record) for record in NEW], "the fields keep their order")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["fields"], ["channel", "id", "label", "ms", "score", "source", "text"])
        self.assertEqual(trace["new"]["types"]["score"], ["float", "str"])
        self.assertEqual(trace["new"]["counts"]["label"], 3)
        self.assertEqual(trace["report"], {"added": ["channel"], "removed": ["source"], "retyped": ["label", "ms", "score"], "partial": ["label"]})
        self.assertEqual(trace["shipped"], {"old": True, "new": True})
        self.assertEqual(trace["filterError"], "'>=' not supported between instances of 'str' and 'float'")
        self.assertEqual(trace["practice"]["report"]["retyped"], ["label", "score"])


if __name__ == "__main__":
    unittest.main()
