"""Worked example: detect schema drift between two batches of records.

Orbit's nightly export of labeled support tickets passed the loader's only
check, that every record has an id and a text. Three hours into the
fine-tuning job a filter on score failed: two of today's scores were strings.
The same export had renamed one field and left another empty. Nothing about
the records looked wrong one at a time; the problem only shows when today's
batch is compared with yesterday's. This file profiles two batches field by
field and reports what changed.

Input: yesterday's three records and today's four, inline.
Output: each field's types in both batches, then the drift report.
Run alone: python solution.py
"""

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
    """The name of a value's type: 'str', 'float', 'int', 'NoneType', and so on."""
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


def shipped_check(records):
    """What shipped: a batch is accepted when every record has an id and a text."""
    for record in records:
        if "id" not in record or "text" not in record:
            return False
    return True


def listed(names):
    """A set of names as printed: sorted and joined, or a dash for none."""
    if not names:
        return "-"
    return ", ".join(sorted(names))


if __name__ == "__main__":
    print(f"old batch: {len(OLD)} records, new batch: {len(NEW)} records")
    print(f"what shipped (every record has an id and a text): old {shipped_check(OLD)}, new {shipped_check(NEW)}")

    old_types, old_counts = profile(OLD)
    new_types, new_counts = profile(NEW)
    print(f"\n{'field':<9}{'old types':<11}{'new types':<16}in new records")
    for field in sorted(set(old_types) | set(new_types)):
        old = listed(old_types.get(field, set()))
        new = listed(new_types.get(field, set()))
        print(f"{field:<9}{old:<11}{new:<16}{new_counts.get(field, 0)} of {len(NEW)}")

    report = schema_drift(OLD, NEW)
    print("\ndrift")
    for kind in ["added", "removed", "retyped", "partial"]:
        print(f"  {kind + ':':<9}{listed(report[kind])}")

    try:
        kept = 0
        for record in NEW:
            if record["score"] >= 0.8:
                kept += 1
    except TypeError as error:
        print(f"\nthe filter on score, run on the new batch: {error}")
    try:
        schema_drift(OLD, [])
    except ValueError as error:
        print(f"rejected: {error}")

    assert shipped_check(NEW), "the check that shipped accepts the new batch"
    assert report == {"added": ["channel"], "removed": ["source"], "retyped": ["label", "ms", "score"], "partial": ["label"]}
    assert schema_drift(OLD, OLD) == {"added": [], "removed": [], "retyped": [], "partial": []}, "a batch does not drift from itself"
    print("\nOK")
