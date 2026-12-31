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
import math
import re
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


def derive_trace(records=None):
    """Everything the animation needs, from the real functions: the columns,
    every row as the text of its cells, the walk into the third record value
    by value, the CSV text, what shipped as cells, the totals, and the
    practice answer. The animation's JavaScript port must reproduce this
    exactly. For a further input, its records as JavaScript reads them,
    where a whole number written 812.0 is the number 812."""
    records = RECORDS if records is None else normalized(records)
    rows = [flatten(record) for record in records]
    names = columns(rows)
    shipped = list(csv.reader(io.StringIO(shipped_csv(records))))
    counted = [practice_answer.flatten_counting(record) for record in records]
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


# ---------------------------------------------------------- further inputs
#
# After each rest the figure replays two further sets of records (alternate-inputs.json), traced by derive_trace
# above. The figure turns away a set of records it could not draw truthfully, with the reason: limits_broken()
# mirrors those limits in the model's order, and limit_cases() holds the inputs at their edges, which the node suite
# builds as well.

DURATIONS = {"intro": 4.0, "shipped": 4.6, "walk": [4.6, 4.2, 4.6], "others": 4.4, "totals": 4.2, "practice": 4.0}
TEXT_MAX, COUNT_MAX, TOOLS_MAX, CACHED_MAX = 14, 999999, 2, 3
TOP = ["id", "model", "usage", "tools"]
TEXT = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]*")     # letters, digits, _, . and -, starting with a letter or a digit
LIMITS = ["fields", "records", "keys", "id", "model", "usage", "cache", "tools", "walked", "error", "cached", "shipped", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.",
        "What shipped wrote the record with the 4 columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.",
        "The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: id, model, usage.input, and usage.output.",
        "Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: usage, cache, read.",
        "A list is entered item by item, and the position takes the place of a key: tools, 0, name, and later tools, 1, name.",
        "The other 3 records fill the same table. A record without a value gets an empty cell, and the last one brings 2 columns that only it has: error.type and error.after_ms.",
        "Now a column can be added up: 2,899 input tokens, and 1,280 read from the cache. And the request with an error is in the table: s4.",
        "Practice variation: a list becomes one column with its length. Then the table has 9 columns, and a record with fifty tool calls adds one column, where it would add a hundred.",
    ],
    [
        "One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list.",
        "What shipped wrote the record with the 4 columns of the first record. All of usage landed in one cell, as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up.",
        "The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: id, model, usage.input, and usage.output.",
        "Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: usage, cache, read.",
        "A list is entered item by item, and the position takes the place of a key: tools, 0, name, and later tools, 1, name.",
        "The other 3 records fill the same table. A record without a value gets an empty cell, and the last one brings 2 columns that only it has: error.type and error.after_ms.",
        "Now a column can be added up: 10,227 input tokens, and 5,960 read from the cache. And the request with an error is in the table: e4.",
        "Practice variation: a list becomes one column with its length. Then the table has 9 columns, and a record with fifty tool calls adds one column, where it would add a hundred.",
    ],
]


def is_int(value):
    """A whole number as JavaScript's Number.isInteger sees it: JSON's 812.0 is the number 812 there, and true is no number."""
    return not isinstance(value, bool) and isinstance(value, (int, float)) and math.isfinite(value) and float(value).is_integer()


def is_count(value):
    return is_int(value) and 0 <= value <= COUNT_MAX


def is_text(value):
    return isinstance(value, str) and len(value) <= TEXT_MAX and TEXT.fullmatch(value) is not None


def keyed(value, keys):
    """A dictionary with exactly these names, in this order."""
    return isinstance(value, dict) and list(value) == keys


def normalized(value):
    """Records as JavaScript reads them: a whole number written 812.0 is the number 812."""
    if isinstance(value, dict):
        return {key: normalized(inner) for key, inner in value.items()}
    if isinstance(value, list):
        return [normalized(inner) for inner in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def shipped_of(records):
    """What shipped_csv writes, read back as cells."""
    rows = list(csv.reader(io.StringIO(shipped_csv(records))))
    return {"columns": rows[0], "rows": rows[1:]}


def thousands(count):
    return f"{count:,}"


def listed(names):
    return f"{', '.join(names[:-1])}, and {names[-1]}" if len(names) > 2 else " and ".join(names)


def captions_of(trace):
    """The eight captions, from a trace, as buildTimeline writes them, each with its kind and its seconds."""
    walk, totals, practice, rows = trace["walk"], trace["totals"], trace["practice"], trace["rows"]
    walked = [".".join(step["path"]) for step in walk]
    own = [column for position, column in enumerate(trace["columns"])
           if sum(row["cells"][position] != "" for row in rows) == 1 and rows[-1]["cells"][position] != ""]
    return [
        ("intro", DURATIONS["intro"], "One log record of a model call. The token counts sit under usage, the cache counts one level deeper, and the tool calls are a list."),
        ("shipped", DURATIONS["shipped"], f"What shipped wrote the record with the {len(trace['shipped']['columns'])} columns of the first record. All of usage landed in one cell, "
                                          "as the text of a Python dictionary, and so did the list of tools. No spreadsheet can add that up."),
        ("walk", DURATIONS["walk"][0], f"The function walks into the record with a list of the names on the way. At a plain value the names are joined by dots, and that is the column: {listed(walked[0:4])}."),
        ("walk", DURATIONS["walk"][1], f"Under usage there is another dictionary, so the function calls itself, with a path that is one name longer: {', '.join(walk[4]['path'])}."),
        ("walk", DURATIONS["walk"][2], f"A list is entered item by item, and the position takes the place of a key: {', '.join(walk[6]['path'])}, and later {', '.join(walk[8]['path'])}."),
        ("others", DURATIONS["others"], f"The other {len(rows) - 1} records fill the same table. A record without a value gets an empty cell, and the last one brings {len(own)} columns that only it has: {listed(own)}."),
        ("totals", DURATIONS["totals"], f"Now a column can be added up: {thousands(totals['input'])} input tokens, and {thousands(totals['cached'])} read from the cache. "
                                        f"And the request with an error is in the table: {', '.join(totals['failed'])}."),
        ("practice", DURATIONS["practice"], f"Practice variation: a list becomes one column with its length. Then the table has {len(practice['columns'])} columns, "
                                            "and a record with fifty tool calls adds one column, where it would add a hundred."),
    ]


def limits_broken(data):
    """The keys of the limits a set of records breaks, in the model's order; the first is the one it is refused at. A
    limit that needs the ones before it to look further is reached only when they hold."""
    if not (isinstance(data, dict) and sorted(data) == ["records", "shipped"]):
        return ["fields"]
    records = data["records"]
    if not (isinstance(records, list) and len(records) == 4 and all(isinstance(record, dict) for record in records)):
        return ["records"]
    if not all(keyed(record, TOP + (["error"] if index == 3 else [])) for index, record in enumerate(records)):
        return ["keys"]
    broken = []
    ids = [record["id"] for record in records]
    if not (all(is_text(value) for value in ids) and len(set(ids)) == 4):
        broken.append("id")
    if not all(is_text(record["model"]) for record in records):
        broken.append("model")
    if not all((keyed(record["usage"], ["input", "output"]) or keyed(record["usage"], ["input", "output", "cache"]))
               and is_count(record["usage"]["input"]) and is_count(record["usage"]["output"]) for record in records):
        return broken + ["usage"]
    if not all(keyed(record["usage"]["cache"], ["read", "write"]) and is_count(record["usage"]["cache"]["read"]) and is_count(record["usage"]["cache"]["write"])
               for record in records if "cache" in record["usage"]):
        broken.append("cache")
    if not all(isinstance(record["tools"], list) and len(record["tools"]) <= TOOLS_MAX
               and all(keyed(call, ["name", "ms"]) and is_text(call["name"]) and is_count(call["ms"]) for call in record["tools"]) for record in records):
        return broken + ["tools"]
    if not ("cache" in records[2]["usage"] and len(records[2]["tools"]) == TOOLS_MAX):
        broken.append("walked")
    error = records[3]["error"]
    if not (keyed(error, ["type", "after_ms"]) and is_text(error["type"]) and is_count(error["after_ms"])):
        broken.append("error")
    if broken:
        return broken
    if sum("cache" in record["usage"] for record in records) > CACHED_MAX:
        broken.append("cached")
    if normalized(data["shipped"]) != shipped_of(normalized(records)):
        broken.append("shipped")
    if broken:
        return broken
    if max(len(caption) / seconds for _, seconds, caption in captions_of(derive_trace(records))) > 60:
        broken.append("captions pace")
    return broken


GONE = object()


def limit_cases():
    """The inputs at the edges of the limits, named as the node suite names them, each with the keys of the limits it
    breaks, empty when it is drawn. edited() is the lesson's input with changes made, what shipped left as it was;
    rewritten() also writes what shipped again for the changed records, as Python writes it. A change sets the value at
    a path of names and places, or with GONE takes the name away."""
    own = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))

    def lesson():
        return copy.deepcopy(own)

    def edited(*changes):
        data = lesson()
        for path, value in changes:
            holder = data
            for part in path[:-1]:
                holder = holder[part]
            if value is GONE:
                del holder[path[-1]]
            else:
                holder[path[-1]] = value
        return data

    def rewritten(*changes):
        data = edited(*changes)
        data["shipped"] = shipped_of(normalized(data["records"]))
        return data

    def own_records():
        return lesson()["records"]

    def reordered(record, keys):
        return {key: record[key] for key in keys}

    def R(*path):
        return ["records", *path]

    def every_count(value, count):
        if isinstance(value, list):
            return [every_count(inner, count) for inner in value]
        if isinstance(value, dict):
            return {key: every_count(inner, count) for key, inner in value.items()}
        return count if isinstance(value, (int, float)) and not isinstance(value, bool) else value

    def of_records(records):
        return {"records": records, "shipped": shipped_of(normalized(records))}

    def calls_of(name):
        return [{"name": name, "ms": 999999}, {"name": name, "ms": 999999}]

    widest = [
        {"id": "firstrequest14", "model": "model-14-chars", "usage": {"input": 999999, "output": 999999, "cache": {"read": 999999, "write": 999999}}, "tools": calls_of("tool-name-14ch")},
        {"id": "secondrequest1", "model": "model-14-chars", "usage": {"input": 999999, "output": 999999, "cache": {"read": 999999, "write": 999999}}, "tools": calls_of("tool-name-14ch")},
        {"id": "third-request1", "model": "model-14-chars", "usage": {"input": 999999, "output": 999999, "cache": {"read": 999999, "write": 999999}}, "tools": calls_of("tool-name-14ch")},
        {"id": "lastrequest14c", "model": "model-14-chars", "usage": {"input": 999999, "output": 999999}, "tools": calls_of("tool-name-14ch"), "error": {"type": "error-type-14c", "after_ms": 999999}},
    ]
    return [
        ("the lesson's records", lesson(), []),
        ("the lesson's records with every count written 812.0 and so on", edited((R(0, "usage", "input"), 812.0), (R(2, "usage", "output"), 310.0), (R(3, "error", "after_ms"), 30000.0)), []),
        ("an id of 14 characters in the last record", rewritten((R(3, "id"), "abcdefghij1234")), []),
        ("an id of one digit", rewritten((R(0, "id"), "7")), []),
        ("a model of 14 characters in the last record", rewritten((R(3, "model"), "model-14-chars")), []),
        ("a model of large-4.1 and a tool named kb.search", rewritten((R(1, "model"), "large-4.1"), (R(2, "tools", 0, "name"), "kb.search")), []),
        ("an input of 999,999 tokens in the third record", rewritten((R(2, "usage", "input"), 999999)), []),
        ("every count at 0", of_records(every_count(own_records(), 0)), []),
        ("every text at 14 characters and every count at 999,999", of_records(copy.deepcopy(widest)), []),
        ("only the third record with a cache, so nothing is read from one", rewritten((R(0, "usage", "cache"), GONE), (R(1, "usage", "cache"), GONE)), []),
        ("three records with a cache, the last among them, and none on the first", rewritten((R(0, "usage", "cache"), GONE), (R(3, "usage", "cache"), {"read": 812, "write": 0})), []),
        ("two tool calls on every record", rewritten((R(0, "tools"), [{"name": "find_orders", "ms": 41}, {"name": "get_order", "ms": 9}]), (R(1, "tools"), [{"name": "find_orders", "ms": 30}, {"name": "refund", "ms": 210}]),
                                                     (R(3, "tools"), [{"name": "find_orders", "ms": 44}, {"name": "get_order", "ms": 15}])), []),
        ("an error type of 14 characters, after 999,999 ms", rewritten((R(3, "error"), {"type": "error-type-14c", "after_ms": 999999})), []),
        ("a tool named with 14 characters in the last record", rewritten((R(3, "tools"), [{"name": "tool-name-14ch", "ms": 7}])), []),
        ("two tool calls with the same name in the third record", rewritten((R(2, "tools", 1, "name"), "find_orders")), []),
        ("what shipped with its two parts in the other order", edited((["shipped"], {"rows": lesson()["shipped"]["rows"], "columns": lesson()["shipped"]["columns"]})), []),
        ("null in place of the input", None, ["fields"]),
        ("the input without what shipped", {"records": own_records()}, ["fields"]),
        ("the input with a note beside the records and what shipped", {**lesson(), "note": "x"}, ["fields"]),
        ("the input with a note in place of the records", {"note": "x", "shipped": lesson()["shipped"]}, ["fields"]),
        ("the input with a note in place of what shipped", {"records": own_records(), "note": "x"}, ["fields"]),
        ("null in place of the records", edited((["records"], None)), ["records"]),
        ("three records", edited((["records"], own_records()[:3])), ["records"]),
        ("five records", edited((["records"], [*own_records(), {**own_records()[0], "id": "r5"}])), ["records"]),
        ("a record that is a list", edited((R(1), [])), ["records"]),
        ("the first record without its tools", edited((R(0, "tools"), GONE)), ["keys"]),
        ("the second record with its model before its id", edited((R(1), reordered(own_records()[1], ["model", "id", "usage", "tools"]))), ["keys"]),
        ("an error on the second record as well", edited((R(1, "error"), {"type": "timeout", "after_ms": 100})), ["keys"]),
        ("the last record without an error", edited((R(3, "error"), GONE)), ["keys"]),
        ("the last record with its error before its tools", edited((R(3), reordered(own_records()[3], ["id", "model", "usage", "error", "tools"]))), ["keys"]),
        ("two records with the id r1", edited((R(1, "id"), "r1")), ["id"]),
        ("an id of 15 characters", edited((R(3, "id"), "abcdefghij12345")), ["id"]),
        ("an empty id", edited((R(0, "id"), "")), ["id"]),
        ("an id that starts with -, as the mark of an empty cell does", edited((R(0, "id"), "-r1")), ["id"]),
        ("an id that is a number", edited((R(0, "id"), 1)), ["id"]),
        ("a model of 15 characters", edited((R(3, "model"), "model-15-charss")), ["model"]),
        ("a model with a comma, which CSV would put in quotes", edited((R(0, "model"), "small,fast")), ["model"]),
        ("a model with a quote, which Python would write in double quotes", edited((R(2, "model"), "large'")), ["model"]),
        ("null in place of a model", edited((R(1, "model"), None)), ["model"]),
        ("a usage without its output", edited((R(0, "usage", "output"), GONE)), ["usage"]),
        ("a usage with its output before its input", edited((R(1, "usage"), reordered(own_records()[1]["usage"], ["output", "input", "cache"]))), ["usage"]),
        ("an input of 1,000,000 tokens", edited((R(2, "usage", "input"), 1000000)), ["usage"]),
        ("an output of -1 tokens", edited((R(0, "usage", "output"), -1)), ["usage"]),
        ("an input of 812.5 tokens", edited((R(0, "usage", "input"), 812.5)), ["usage"]),
        ("an input of true, which Python counts as 1", edited((R(3, "usage", "input"), True)), ["usage"]),
        ("a cache without its write", edited((R(0, "usage", "cache", "write"), GONE)), ["cache"]),
        ("a cache read of 1,000,000", edited((R(1, "usage", "cache", "read"), 1000000)), ["cache"]),
        ("an empty cache", edited((R(2, "usage", "cache"), {})), ["cache"]),
        ("a cache read written as the text 812", edited((R(1, "usage", "cache", "read"), "812")), ["cache"]),
        ("a cache write of 1,000,000", edited((R(0, "usage", "cache", "write"), 1000000)), ["cache"]),
        ("a cache with its write before its read", edited((R(0, "usage", "cache"), {"write": 812, "read": 0})), ["cache"]),
        ("three tool calls on the first record", edited((R(0, "tools"), [{"name": "find_orders", "ms": 41}, {"name": "get_order", "ms": 9}, {"name": "refund", "ms": 120}])), ["tools"]),
        ("a tool call with its ms before its name", edited((R(0, "tools", 0), {"ms": 41, "name": "find_orders"})), ["tools"]),
        ("a tool named with 15 characters", edited((R(3, "tools"), [{"name": "tool-name-15chs", "ms": 7}])), ["tools"]),
        ("tools that are a dictionary", edited((R(1, "tools"), {})), ["tools"]),
        ("a tool call that took null ms", edited((R(2, "tools", 1, "ms"), None)), ["tools"]),
        ("a tool call of 1,000,000 ms", edited((R(0, "tools", 0, "ms"), 1000000)), ["tools"]),
        ("tools written as the text ab", edited((R(1, "tools"), "ab")), ["tools"]),
        ("the third record without a cache", edited((R(2, "usage", "cache"), GONE)), ["walked"]),
        ("the third record with one tool call", edited((R(2, "tools"), [own_records()[2]["tools"][0]])), ["walked"]),
        ("the third record with no tool call and no cache", edited((R(2, "tools"), []), (R(2, "usage", "cache"), GONE)), ["walked"]),
        ("an error without its after_ms", edited((R(3, "error", "after_ms"), GONE)), ["error"]),
        ("an error type of 15 characters", edited((R(3, "error", "type"), "error-type-15ch")), ["error"]),
        ("an error after 1,000,000 ms", edited((R(3, "error", "after_ms"), 1000000)), ["error"]),
        ("an error that is a text", edited((R(3, "error"), "timeout")), ["error"]),
        ("an error with its after_ms before its type", edited((R(3, "error"), {"after_ms": 30000, "type": "timeout"})), ["error"]),
        ("null in place of the error", edited((R(3, "error"), None)), ["error"]),
        ("all four records with a cache", rewritten((R(3, "usage", "cache"), {"read": 812, "write": 0})), ["cached"]),
        ("what shipped with one cell written as JSON", edited((["shipped", "rows", 2, 2], '{"input": 1490, "output": 310, "cache": {"read": 0, "write": 1490}}')), ["shipped"]),
        ("what shipped with the columns of all the records", edited((["shipped", "columns"], ["id", "model", "usage", "tools", "error"])), ["shipped"]),
        ("what shipped without its last row", edited((["shipped", "rows"], lesson()["shipped"]["rows"][:3])), ["shipped"]),
        ("the records changed while what shipped was left as it was", edited((R(2, "usage", "input"), 1491)), ["shipped"]),
        ("what shipped with a note beside its columns and rows", edited((["shipped", "note"], "x")), ["shipped"]),
        ("null in place of what shipped", edited((["shipped"], None)), ["shipped"]),
        ("what shipped with null in place of its columns", edited((["shipped", "columns"], None)), ["shipped"]),
    ]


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


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of records, and turns away any set it could not draw
    truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of records (alternate-inputs.json): four calls of a
        support bot, the last cut off by a rate limit, then four calls that extract documents, the first without a
        cache, so that the columns of its tool call come before those of the cache. Each trace
        (alternate-traces.json) is what the real functions give; every value of a flat row is read back out of its
        record, found again by a walk with a stack; what shipped is what shipped_csv writes; and the captions say what
        was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data["records"]) for data in inputs], traces)
        own = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own["records"]), derive_trace(), "the lesson's own records are traced as before")
        for data in [own, *inputs]:
            self.assertEqual(limits_broken(data), [])
        for data, trace in zip(inputs, traces):
            records = data["records"]
            shipped = list(csv.reader(io.StringIO(shipped_csv(records))))
            self.assertEqual(data["shipped"], {"columns": shipped[0], "rows": shipped[1:]}, "what shipped is what shipped_csv writes")
            self.assertEqual(trace["shipped"], data["shipped"])
            for record, row in zip(records, trace["rows"]):
                found = leaves(record)
                self.assertEqual(sum(cell != "" for cell in row["cells"]), len(found))
                for name, value in found:
                    self.assertEqual(reach(record, name), value)
                    self.assertEqual(row["cells"][trace["columns"].index(name)], str(value), name)
            self.assertEqual([(name, str(value)) for name, value in leaves(records[2])], [(".".join(step["path"]), step["value"]) for step in trace["walk"]])
            self.assertEqual(read_back(trace["csv"]), [dict(zip(trace["columns"], row["cells"])) for row in trace["rows"]])
            self.assertEqual(trace["practice"]["counts"], [len(record["tools"]) for record in records])
            self.assertEqual(trace["practice"]["columns"], columns([dict(leaves(with_lists_counted(record))) for record in records]))
            self.assertEqual(trace["totals"], {"input": sum(record["usage"]["input"] for record in records),
                                               "cached": sum(record["usage"].get("cache", {}).get("read", 0) for record in records),
                                               "failed": [record["id"] for record in records if "error" in record]})
        self.assertEqual([(trace["columns"] == NAMES, trace["totals"], trace["practice"]["counts"]) for trace in traces],
                         [(True, {"input": 2899, "cached": 1280, "failed": ["s4"]}, [1, 2, 2, 0]), (False, {"input": 10227, "cached": 5960, "failed": ["e4"]}, [1, 0, 2, 1])])
        self.assertEqual(traces[1]["columns"], ["id", "model", "usage.input", "usage.output", "tools.0.name", "tools.0.ms", "usage.cache.read", "usage.cache.write",
                                                "tools.1.name", "tools.1.ms", "error.type", "error.after_ms"], "the first record of the extraction has a tool call and no cache")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[6][2], "Now a column can be added up: 2,337 input tokens, and 812 read from the cache. "
                                                            "And the request with an error is in the table: r4.", "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (75, 75))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 16)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Records written with 812.0, 310.0 and 30000.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(drawn["the lesson's records with every count written 812.0 and so on"]["records"]), derive_trace())
        # Python counts True as the int 1 and writes it True, where JavaScript's true is no number: both refuse it. A
        # text with a quote Python writes in double quotes, and a comma puts a cell in quotes in CSV; a dot changes
        # neither, so a text may hold one.
        self.assertEqual((isinstance(True, int), str({"input": True})), (True, "{'input': True}"))
        self.assertEqual((repr("large'"), shipped_csv([{"id": "small,fast"}]), repr("large-4.1")), ('"large\'"', 'id\n"small,fast"\n', "'large-4.1'"))
        self.assertEqual(shipped_of(drawn["a model of large-4.1 and a tool named kb.search"]["records"])["rows"][2][3], "[{'name': 'kb.search', 'ms': 38}, {'name': 'get_order', 'ms': 12}]")
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data["records"])
                self.assertLessEqual(max(len(caption) / seconds for _, seconds, caption in captions_of(trace)), 60)
                self.assertEqual(normalized(data["shipped"]), shipped_of(normalized(data["records"])))
                self.assertEqual(len(trace["columns"]), 12, "two tool calls on the third record and an error on the last make twelve columns")

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse a set
        of records the other limits let through. Only the caption of the totals says a number or a name of the
        records; the other seven are the same for every set the limits let through. The widest set, every text at 14
        characters and every count at 999,999 with three records that read from a cache, states 3,999,996 input
        tokens, 2,999,997 read from the cache, and an id of 14 characters, and no caption of it is read at more than
        43.5 characters a second."""
        cases = limit_cases()
        widest = derive_trace({name: data for name, data, _ in cases}["every text at 14 characters and every count at 999,999"]["records"])
        self.assertEqual(widest["totals"], {"input": 3999996, "cached": 2999997, "failed": ["lastrequest14c"]})
        pace = max(len(caption) / seconds for _, seconds, caption in captions_of(widest))
        self.assertLess(pace, 50)
        self.assertEqual(round(pace, 2), 43.5)
        own = [caption for kind, _, caption in captions_of(derive_trace()) if kind != "totals"]
        for name, data, keys in cases:
            if not keys:
                self.assertEqual([caption for kind, _, caption in captions_of(derive_trace(data["records"])) if kind != "totals"], own, name)
        self.assertEqual(len(captions_of(widest)[6][2]), 151)


if __name__ == "__main__":
    unittest.main()
