"""Worked example: flatten nested log records into columns.

Orbit logs every model call as a record with records inside it: the token
counts sit under "usage", the cache counts one level deeper, and the tool
calls are a list. The nightly export wrote these records to a CSV file with
the columns of the first record. The token counts landed in one cell as the
text of a Python dictionary, which no spreadsheet can add up, and the one
request that failed lost its "error" field, because the first record had
none. This file gives every value inside a record a column of its own.

Input: four log records, inline.
Output: the columns, the CSV text, and totals that can now be added up.
Run alone: python solution.py
"""
import csv
import io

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


def to_csv(rows, names):
    """The rows as CSV text. A row that lacks a column gets an empty cell."""
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=names, restval="", lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue()


def shipped_csv(records):
    """What shipped: the columns of the first record, and for every value
    whatever it looks like as text."""
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=list(records[0]), extrasaction="ignore", lineterminator="\n")
    writer.writeheader()
    writer.writerows(records)
    return out.getvalue()


if __name__ == "__main__":
    rows = []
    for record in RECORDS:
        rows.append(flatten(record))
    names = columns(rows)
    print(f"{len(RECORDS)} records, {len(names)} columns:")
    print("  " + ", ".join(names))
    print("\nas CSV:")
    print(to_csv(rows, names), end="")

    total = cached = 0
    failed = []
    for row in rows:
        total += row["usage.input"]
        cached += row.get("usage.cache.read", 0)
        if "error.type" in row:
            failed.append(row["id"])
    print(f"\ninput tokens: {total:,}, and {cached} more read from the cache")
    print(f"requests with an error: {', '.join(failed)}")

    print("\nwhat shipped:")
    print(shipped_csv(RECORDS), end="")

    assert flatten(RECORDS[2])["tools.1.name"] == "get_order"
    assert "error" not in shipped_csv(RECORDS), "the request that failed lost its error"
    assert (total, cached, failed) == (2337, 812, ["r4"])
    print("\nOK")
