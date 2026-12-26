"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every value of a flat row is
read back out of the nested record by walking its dotted name, and the row
is compared with a walk that uses a stack and never calls itself
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import csv
import io
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, leaves, read_back, reach, run_alone, run_source_alone, with_lists_counted
from flat_records import practice_answer
from flat_records.solution import RECORDS, collect, columns, flatten, put, shipped_csv, to_csv

NAMES = ["id", "model", "usage.input", "usage.output", "usage.cache.read", "usage.cache.write", "tools.0.name", "tools.0.ms", "tools.1.name", "tools.1.ms", "error.type", "error.after_ms"]
COUNTED = ["id", "model", "usage.input", "usage.output", "usage.cache.read", "usage.cache.write", "tools.count", "error.type", "error.after_ms"]


def flat_rows():
    return [flatten(record) for record in RECORDS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_nested_records(self):
        self.assertEqual([record["id"] for record in RECORDS], ["r1", "r2", "r3", "r4"])
        self.assertEqual([len(record["tools"]) for record in RECORDS], [1, 0, 2, 0])
        self.assertEqual(["cache" in record["usage"] for record in RECORDS], [True, True, True, False], "the last record has no cache counts")
        self.assertEqual(["error" in record for record in RECORDS], [False, False, False, True], "and it is the only one with an error")
        self.assertEqual(json.loads(json.dumps(RECORDS)), RECORDS, "the records are plain JSON")

    def test_the_flat_row_of_the_third_record(self):
        row = flatten(RECORDS[2])
        self.assertEqual(list(row.items()), [("id", "r3"), ("model", "large"), ("usage.input", 1490), ("usage.output", 310), ("usage.cache.read", 0), ("usage.cache.write", 1490),
                                             ("tools.0.name", "find_orders"), ("tools.0.ms", 38), ("tools.1.name", "get_order"), ("tools.1.ms", 12)])

    def test_every_value_of_a_flat_row_can_be_read_back_from_its_record(self):
        for record in RECORDS:
            row = flatten(record)
            for name, value in row.items():
                self.assertEqual(reach(record, name), value, name)
            self.assertEqual(list(row.items()), leaves(record), "the same values, in the same order, as a walk with a stack")

    def test_values_inside_values_inside_values(self):
        record = {"a": {"b": [{"c": {"d": [10, {"e": "deep"}]}}, "second"]}, "z": None}
        self.assertEqual(flatten(record), {"a.b.0.c.d.0": 10, "a.b.0.c.d.1.e": "deep", "a.b.1": "second", "z": None})
        self.assertEqual(flatten({"only": {"one": {"way": {"down": 1}}}}), {"only.one.way.down": 1})
        self.assertEqual(flatten({}), {})

    def test_an_empty_dictionary_or_list_leaves_no_column(self):
        self.assertEqual(flatten({"a": {}, "b": [], "c": 1, "d": {"e": []}}), {"c": 1})
        self.assertNotIn("tools", " ".join(flatten(RECORDS[1])), "the second record has an empty list of tools, and no tools column")

    def test_values_keep_their_type_in_the_row(self):
        row = flatten({"n": 3, "f": 0.5, "t": True, "none": None, "s": "text", "inner": {"zero": 0, "empty": ""}})
        self.assertEqual(row, {"n": 3, "f": 0.5, "t": True, "none": None, "s": "text", "inner.zero": 0, "inner.empty": ""})
        self.assertIs(row["t"], True)
        self.assertIsNone(row["none"])
        self.assertIsInstance(row["n"], int)

    def test_two_values_that_want_one_column_are_refused(self):
        for record, name in (({"usage.input": 1, "usage": {"input": 2}}, "usage.input"), ({"tools": [5], "tools.0": 6}, "tools.0"), ({"a": {"b.c": 1, "b": {"c": 2}}}, "a.b.c")):
            with self.assertRaises(ValueError) as caught:
                flatten(record)
            self.assertEqual(str(caught.exception), f"two values want the column {name}")
        row = {"id": "r1"}
        with self.assertRaises(ValueError):
            put(row, "id", "r2")
        self.assertEqual(row, {"id": "r1"}, "the value that was there first stays")

    def test_a_record_has_to_be_a_dictionary(self):
        for wrong in ([{"id": "r1"}], "r1", 5, None):
            with self.assertRaises(ValueError) as caught:
                flatten(wrong)
            self.assertEqual(str(caught.exception), "a record has to be a dictionary")

    def test_columns_are_every_name_in_the_order_first_seen(self):
        self.assertEqual(columns(flat_rows()), NAMES)
        self.assertEqual(columns([{"b": 1, "a": 2}, {"a": 3, "c": 4}, {"b": 5}]), ["b", "a", "c"])
        self.assertEqual(columns([]), [])
        self.assertEqual(columns([{}, {"x": 1}]), ["x"])

    def test_the_csv_of_the_lesson(self):
        text = to_csv(flat_rows(), NAMES)
        self.assertEqual(text.splitlines(), [",".join(NAMES), "r1,small,812,96,0,812,find_orders,41,,,,", "r2,small,20,104,812,0,,,,,,",
                                             "r3,large,1490,310,0,1490,find_orders,38,get_order,12,,", "r4,small,15,0,,,,,,,timeout,30000"])
        self.assertTrue(text.endswith("30000\n") and "\r" not in text)
        back = read_back(text)
        self.assertEqual((sum(int(row["usage.input"]) for row in back), sum(int(row["usage.cache.read"] or 0) for row in back)), (2337, 812))
        self.assertEqual(sum(int(row["usage.cache.write"] or 0) for row in back), 2302, "the tokens written to the cache are another number")
        self.assertEqual([row["id"] for row in back if row["error.type"]], ["r4"])

    def test_to_csv_writes_empty_cells_and_quotes_what_needs_it(self):
        rows = [{"id": "a, b", "note": 'say "hi"'}, {"id": "two\nlines", "extra": None}, {"note": ""}]
        text = to_csv(rows, columns(rows))
        self.assertEqual(text, 'id,note,extra\n"a, b","say ""hi""",\n"two\nlines",,\n,,\n')
        self.assertEqual(read_back(text), [{"id": "a, b", "note": 'say "hi"', "extra": ""}, {"id": "two\nlines", "note": "", "extra": ""}, {"id": "", "note": "", "extra": ""}])
        self.assertEqual(to_csv([{"note": "x"}], ["note", "missing"]), "note,missing\nx,\n", "a column that no row has is still written")

    def test_what_shipped_puts_a_dictionary_into_one_cell_and_drops_the_error(self):
        text = shipped_csv(RECORDS)
        rows = list(csv.reader(io.StringIO(text)))
        self.assertEqual(rows[0], ["id", "model", "usage", "tools"])
        self.assertEqual(rows[1][2], str(RECORDS[0]["usage"]))
        self.assertEqual(rows[3][3], "[{'name': 'find_orders', 'ms': 38}, {'name': 'get_order', 'ms': 12}]")
        self.assertNotIn("error", text)
        self.assertNotIn("timeout", text)
        with self.assertRaises(ValueError):
            int(rows[1][2])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(RECORDS)
        rows = flat_rows()
        names = columns(rows)
        kept = copy.deepcopy(rows)
        to_csv(rows, names)
        shipped_csv(RECORDS)
        practice_answer.flatten_counting(RECORDS[2])
        path = ["usage"]
        collect(RECORDS[0]["usage"], path, {})
        self.assertEqual((RECORDS, rows, path), (before, kept, ["usage"]), "the path that was passed in is not changed either")
        self.assertIsNot(flatten(RECORDS[0]), flatten(RECORDS[0]))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its collect_counting replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def collect_counting(value, path, row):")
        end = starter.index("def flatten_counting(record):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: tools.count should be 1, 0, 2, and 0 for the four records; got [None, None, None, None]\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_puts_the_length_under_the_name_of_the_list(self):
        plain = '''def collect_counting(value, path, row):
    if isinstance(value, dict):
        for key, inner in value.items():
            collect_counting(inner, path + [key], row)
    elif isinstance(value, list):
        put(row, ".".join(path), len(value))
    else:
        put(row, ".".join(path), value)'''
        self.assertEqual(self.first_line_of(plain), "NOT OK: tools.count should be 1, 0, 2, and 0 for the four records; got [None, None, None, None]")

    def test_starter_check_catches_a_version_that_counts_a_list_and_still_spreads_it_out(self):
        both = '''def collect_counting(value, path, row):
    if isinstance(value, dict):
        for key, inner in value.items():
            collect_counting(inner, path + [key], row)
    elif isinstance(value, list):
        put(row, ".".join(path + ["count"]), len(value))
        for position, inner in enumerate(value):
            collect_counting(inner, path + [str(position)], row)
    else:
        put(row, ".".join(path), value)'''
        line = self.first_line_of(both)
        self.assertTrue(line.startswith("NOT OK: 9 columns are expected, with no column for anything inside a list; got ['id', 'model'"), line)
        self.assertIn("'tools.0.name'", line)

    def test_starter_check_catches_a_version_that_counts_only_the_lists_at_the_top(self):
        shallow = '''def collect_counting(value, path, row):
    if isinstance(value, dict):
        for key, inner in value.items():
            if isinstance(inner, list) and not path:
                put(row, ".".join([key, "count"]), len(inner))
            else:
                collect(inner, path + [key], row)
    else:
        put(row, ".".join(path), value)'''
        self.assertEqual(self.first_line_of(shallow),
                         "NOT OK: a list inside a dictionary is counted too; got {'id': 'x', 'calls.retries.0': 3, 'calls.retries.1': 4, 'calls.retries.2': 5}")

    def test_a_version_that_asks_for_a_list_first_also_prints_the_expected_output(self):
        other = '''def collect_counting(value, path, row):
    if isinstance(value, list):
        put(row, ".".join(path) + ".count", len(value))
        return
    if not isinstance(value, dict):
        put(row, ".".join(path), value)
        return
    for key in value:
        collect_counting(value[key], path + [key], row)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_turns_a_list_into_its_length(self):
        counting = practice_answer.flatten_counting
        rows = [counting(record) for record in RECORDS]
        self.assertEqual(columns(rows), COUNTED)
        self.assertEqual([row["tools.count"] for row in rows], [1, 0, 2, 0])
        self.assertEqual(counting({"id": "x", "calls": {"retries": [3, 4, 5], "first": {"stops": []}}}), {"id": "x", "calls.retries.count": 3, "calls.first.stops.count": 0})
        self.assertEqual(counting({"a": [[1, 2], [3]]}), {"a.count": 2}, "nothing inside a list is looked at")
        for record in RECORDS:
            self.assertEqual(counting(record), flatten(with_lists_counted(record)), "the same as flattening the record with every list replaced by its length")
        with self.assertRaises(ValueError):
            counting({"tools": [1], "tools.count": 5})

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def collect_counting"))
        self.assertEqual(segment(answer, "def flatten_counting"), segment(starter, "def flatten_counting"))
        self.assertEqual(segment(starter, "RECORDS = [", "def collect_counting"), segment(text, "RECORDS = [", "def to_csv("), "the practice has the records, put, collect, flatten, and columns of the worked example")


def derive_trace():
    """Everything the animation needs, from the real functions: the columns,
    every row as the text of its cells, the walk into the third record value
    by value, the CSV text, what shipped as cells, the totals, and the
    practice answer. The animation's JavaScript port must reproduce this
    exactly."""
    rows = flat_rows()
    names = columns(rows)
    shipped = list(csv.reader(io.StringIO(shipped_csv(RECORDS))))
    counted = [practice_answer.flatten_counting(record) for record in RECORDS]
    return {
        "columns": names,
        "rows": [{"id": row["id"], "cells": ["" if name not in row else str(row[name]) for name in names]} for row in rows],
        "walk": [{"path": name.split("."), "value": str(value)} for name, value in rows[2].items()],
        "csv": to_csv(rows, names),
        "shipped": {"columns": shipped[0], "rows": shipped[1:]},
        "totals": {"input": sum(row["usage.input"] for row in rows), "cached": sum(row.get("usage.cache.read", 0) for row in rows),
                   "failed": [row["id"] for row in rows if "error.type" in row]},
        "practice": {"columns": columns(counted), "counts": [row["tools.count"] for row in counted], "total": sum(row["tools.count"] for row in counted)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on records.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_records_fixture_is_the_lesson_input_and_what_shipped(self):
        fixture = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        shipped = list(csv.reader(io.StringIO(shipped_csv(RECORDS))))
        self.assertEqual(fixture, {"records": RECORDS, "shipped": {"columns": shipped[0], "rows": shipped[1:]}})
        self.assertEqual([list(record) for record in fixture["records"]], [list(record) for record in RECORDS], "the keys keep their order in the file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["columns"], NAMES)
        self.assertEqual(trace["rows"][3], {"id": "r4", "cells": ["r4", "small", "15", "0", "", "", "", "", "", "", "timeout", "30000"]})
        self.assertEqual([step["path"] for step in trace["walk"]][4:8], [["usage", "cache", "read"], ["usage", "cache", "write"], ["tools", "0", "name"], ["tools", "0", "ms"]])
        self.assertEqual(trace["totals"], {"input": 2337, "cached": 812, "failed": ["r4"]})
        self.assertEqual(trace["practice"], {"columns": COUNTED, "counts": [1, 0, 2, 0], "total": 3})


if __name__ == "__main__":
    unittest.main()
