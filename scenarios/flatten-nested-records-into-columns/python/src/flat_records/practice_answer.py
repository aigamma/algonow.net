"""Answer to the practice variation: collect_counting turns a list into one
column with its length. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import sys

RECORDS = [
    {"id": "r1", "model": "small", "usage": {"input": 812, "output": 96, "cache": {"read": 0, "write": 812}},
     "tools": [{"name": "find_orders", "ms": 41}]},
    {"id": "r2", "model": "small", "usage": {"input": 20, "output": 104, "cache": {"read": 812, "write": 0}}, "tools": []},
    {"id": "r3", "model": "large", "usage": {"input": 1490, "output": 310, "cache": {"read": 0, "write": 1490}},
     "tools": [{"name": "find_orders", "ms": 38}, {"name": "get_order", "ms": 12}]},
    {"id": "r4", "model": "small", "usage": {"input": 15, "output": 0}, "tools": [],
     "error": {"type": "timeout", "after_ms": 30000}},
]


def put(row, name, value):
    """Store a value in a row, under a column name that is still free."""
    if name in row:
        raise ValueError(f"two values want the column {name}")
    row[name] = value


def collect(value, path, row):
    """Put every value that is inside `value` into `row`. `path` holds the
    names on the way to it, and they are joined by dots to name the column."""
    if isinstance(value, dict):
        for key, inner in value.items():
            collect(inner, path + [key], row)
    elif isinstance(value, list):
        for position, inner in enumerate(value):
            collect(inner, path + [str(position)], row)
    else:
        put(row, ".".join(path), value)


def flatten(record):
    """One flat row for one nested record."""
    if not isinstance(record, dict):
        raise ValueError("a record has to be a dictionary")
    row = {}
    collect(record, [], row)
    return row


def columns(rows):
    """Every column that any row has, in the order they are first seen."""
    names = []
    for row in rows:
        for name in row:
            if name not in names:
                names.append(name)
    return names


# --- answer begins ---
def collect_counting(value, path, row):
    """Like collect, but a list becomes one column with its length."""
    if isinstance(value, dict):
        for key, inner in value.items():
            collect_counting(inner, path + [key], row)
    elif isinstance(value, list):
        put(row, ".".join(path + ["count"]), len(value))
    else:
        put(row, ".".join(path), value)
# --- answer ends ---


def flatten_counting(record):
    """One flat row for one nested record, with a count for every list."""
    row = {}
    collect_counting(record, [], row)
    return row


if __name__ == "__main__":
    rows = []
    for record in RECORDS:
        rows.append(flatten_counting(record))
    names = columns(rows)
    counts = []
    for row in rows:
        counts.append(row.get("tools.count"))
    if counts != [1, 0, 2, 0]:
        print(f"NOT OK: tools.count should be 1, 0, 2, and 0 for the four records; got {counts}")
        print("In the branch for a list, put len(value) into the row under the path with count at its end.")
        sys.exit(1)
    if names != ["id", "model", "usage.input", "usage.output", "usage.cache.read", "usage.cache.write", "tools.count", "error.type", "error.after_ms"]:
        print(f"NOT OK: 9 columns are expected, with no column for anything inside a list; got {names}")
        sys.exit(1)
    deep = flatten_counting({"id": "x", "calls": {"retries": [3, 4, 5], "first": {"stops": []}}})
    if deep != {"id": "x", "calls.retries.count": 3, "calls.first.stops.count": 0}:
        print(f"NOT OK: a list inside a dictionary is counted too; got {deep}")
        print("The branch for a dictionary has to call collect_counting for what is inside it.")
        sys.exit(1)

    print(f"{len(RECORDS)} records, {len(names)} columns:")
    print("  " + ", ".join(names))
    total = 0
    for row in rows:
        total += row["tools.count"]
    print(f"tool calls: {counts}, {total} in all")
    print("an empty list and a missing list now differ: 0, and an empty cell")
    print("\nOK")
