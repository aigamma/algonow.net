"""Practice: change one behavior of the worked example.

The report flags the field ms because yesterday's values were whole numbers
and today's logger writes some of them with a decimal point. Nothing downstream
cares: 99 and 101.5 are both numbers. Make type_name answer "number" for an int
and for a float, so that mix is no longer reported, while a number that turned
into a string still is.

Hint: isinstance(value, (int, float)) is true for both. Test for bool first:
in Python, True and False also count as ints, and they should stay "bool".

Expected: the retyped fields become label and score, and ms drops out of the
report. Run alone: python starter.py   (it prints NOT OK until the change is
made)
"""
import sys

OLD = [
    {"id": "a1", "text": "reset my password", "label": "account", "score": 0.91, "source": "email", "ms": 120},
    {"id": "a2", "text": "refund for order 77", "label": "billing", "score": 0.85, "source": "chat", "ms": 95},
    {"id": "a3", "text": "app crashes on login", "label": "bug", "score": 0.78, "source": "chat", "ms": 130},
]

NEW = [
    {"id": "b1", "text": "update my card", "label": "billing", "score": 0.88, "channel": "email", "ms": 101.5},
    {"id": "b2", "text": "cannot log in", "label": "account", "score": "0.82", "channel": "chat", "ms": 99},
    {"id": "b3", "text": "double charge", "label": None, "score": "0.79", "channel": "chat", "ms": 140},
    {"id": "b4", "text": "crash on export", "score": 0.73, "channel": "email", "ms": 88},
]


def type_name(value):
    """The name of a value's type. Your change goes here: answer 'number' for
    an int and for a float, and keep 'bool' for True and False."""
    return type(value).__name__


def profile(records):
    """For each field in a batch: the type names seen, and how many records
    carry the field."""
    types = {}
    counts = {}
    for record in records:
        for field, value in record.items():
            types.setdefault(field, set()).add(type_name(value))
            counts[field] = counts.get(field, 0) + 1
    return types, counts


def schema_drift(old_records, new_records):
    """What changed from the old batch to the new one: fields added, fields
    removed, fields whose types changed, and fields some new records lack."""
    if not old_records or not new_records:
        raise ValueError("both batches need at least one record")
    old_types, old_counts = profile(old_records)
    new_types, new_counts = profile(new_records)
    report = {"added": [], "removed": [], "retyped": [], "partial": []}
    for field in sorted(set(old_types) | set(new_types)):       # every field of either batch, in a fixed order
        if field not in old_types:
            report["added"].append(field)
        elif field not in new_types:
            report["removed"].append(field)
        elif old_types[field] != new_types[field]:
            report["retyped"].append(field)
        if field in new_counts and new_counts[field] < len(new_records):
            report["partial"].append(field)
    return report


def listed(names):
    """A set of names as printed: sorted and joined, or a dash for none."""
    if not names:
        return "-"
    return ", ".join(sorted(names))


if __name__ == "__main__":
    report = schema_drift(OLD, NEW)
    if report["retyped"] != ["label", "score"]:
        print(f"NOT OK: expected the retyped fields to be ['label', 'score']; got {report['retyped']}")
        print("Make type_name answer 'number' for an int and for a float.")
        sys.exit(1)
    if type_name(True) != "bool":
        print(f"NOT OK: True must stay a bool; got {type_name(True)}")
        print("Test for bool before int: isinstance(True, int) is true in Python.")
        sys.exit(1)

    print("whole and decimal numbers as one kind")
    old_types, old_counts = profile(OLD)
    new_types, new_counts = profile(NEW)
    print(f"{'field':<9}{'old types':<11}{'new types':<16}in new records")
    for field in sorted(set(old_types) | set(new_types)):
        old = listed(old_types.get(field, set()))
        new = listed(new_types.get(field, set()))
        print(f"{field:<9}{old:<11}{new:<16}{new_counts.get(field, 0)} of {len(NEW)}")

    print("\ndrift")
    for kind in ["added", "removed", "retyped", "partial"]:
        print(f"  {kind + ':':<9}{listed(report[kind])}")

    kinds = []
    for value in [1, 2.5, True, "7", None]:
        kinds.append(f"{value!r} is {type_name(value)}")
    print(f"\n{', '.join(kinds)}")

    assert report == {"added": ["channel"], "removed": ["source"], "retyped": ["label", "score"], "partial": ["label"]}
    print("\nOK")
