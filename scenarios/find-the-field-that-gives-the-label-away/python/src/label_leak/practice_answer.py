"""Answer to the practice variation: the same records with one field
turned into filled or empty. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

LABEL = "escalated"
LIMIT = 0.8        # a field that is right more often than this on its own is read first

RECORDS = [
    {"id": "t01", "channel": "email", "plan": "free", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t02", "channel": "chat", "plan": "pro", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t03", "channel": "web", "plan": "team", "resolved_by": "engineer", "incident_id": "i-311", "escalated": "yes"},
    {"id": "t04", "channel": "email", "plan": "team", "resolved_by": "engineer", "incident_id": "i-312", "escalated": "yes"},
    {"id": "t05", "channel": "chat", "plan": "free", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t06", "channel": "web", "plan": "free", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t07", "channel": "email", "plan": "pro", "resolved_by": "engineer", "incident_id": "i-316", "escalated": "yes"},
    {"id": "t08", "channel": "chat", "plan": "pro", "resolved_by": "agent", "incident_id": "i-320", "escalated": "yes"},
    {"id": "t09", "channel": "web", "plan": "pro", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t10", "channel": "email", "plan": "pro", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t11", "channel": "chat", "plan": "team", "resolved_by": "engineer", "incident_id": "i-324", "escalated": "yes"},
    {"id": "t12", "channel": "web", "plan": "team", "resolved_by": "engineer", "incident_id": "i-327", "escalated": "yes"},
    {"id": "t13", "channel": "email", "plan": "free", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t14", "channel": "chat", "plan": "team", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t15", "channel": "web", "plan": "pro", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
    {"id": "t16", "channel": "email", "plan": "pro", "resolved_by": "agent", "incident_id": "", "escalated": "no"},
]


def majority(labels):
    """The label that occurs most often. Of several that occur equally
    often, the first in the alphabet, so that the answer is always the
    same."""
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    best = None
    for label in sorted(counts):
        if best is None or counts[label] > counts[best]:
            best = label
    return best


def labels_of(records):
    """The labels of some records, in their order."""
    out = []
    for record in records:
        out.append(record[LABEL])
    return out


def rule_from(records, field):
    """A rule made of one field: for every value of the field, the label
    that it most often goes with."""
    seen = {}
    for record in records:
        seen.setdefault(record[field], []).append(record[LABEL])
    rule = {}
    for value in seen:
        rule[value] = majority(seen[value])
    return rule


def right(rule, records, field, fallback):
    """How many records the rule gets right. A value that the rule has
    never seen gets the fallback."""
    count = 0
    for record in records:
        if rule.get(record[field], fallback) == record[LABEL]:
            count += 1
    return count


def leak_report(fit, held, fields):
    """Each field with the number of held back records that it gets right
    on its own. The rule of a field is made from `fit` and scored on
    `held`. The best field comes first, and fields that do equally well
    are in the order of the alphabet."""
    fallback = majority(labels_of(fit))
    rows = []
    for field in fields:
        rows.append((field, right(rule_from(fit, field), held, field, fallback)))
    return sorted(rows, key=lambda row: (-row[1], row[0]))


# --- answer begins ---
def presence(records, field):
    """New records in which `field` is True when a value is there, and
    False for an empty text or None. Every other field is as it was, and
    the records that are handed in are not changed."""
    out = []
    for record in records:
        copy = dict(record)
        copy[field] = record[field] is not None and record[field] != ""
        out.append(copy)
    return out
# --- answer ends ---


if __name__ == "__main__":
    fit = RECORDS[0::2]
    held = RECORDS[1::2]
    fallback = majority(labels_of(fit))
    marked = presence(fit, "incident_id")
    as_filled = right(rule_from(marked, "incident_id"), presence(held, "incident_id"), "incident_id", fallback)
    if as_filled != 8:
        print(f"NOT OK: as filled or empty, incident_id is right for all 8 of the tickets that are held back; got {as_filled!r}")
        sys.exit(1)
    got = RECORDS[2]["incident_id"]
    if got != "i-311":
        print(f"NOT OK: the records that are handed in stay as they are: the third ticket has the incident i-311; got {got!r}")
        sys.exit(1)
    got = presence([{"refund": 0, "escalated": "no"}, {"refund": None, "escalated": "no"}], "refund")
    if [got[0]["refund"], got[1]["refund"]] != [True, False]:
        print(f"NOT OK: the number 0 is a value, and None is not; got {[got[0]['refund'], got[1]['refund']]!r}")
        sys.exit(1)

    by_value = right(rule_from(fit, "incident_id"), held, "incident_id", fallback)
    print(f"{len(RECORDS)} tickets: {len(fit)} to make each rule, and {len(held)} held back to score it")
    print(f"\n{'incident_id':<17}{'values':<8}right on its own")
    print(f"{'by its value':<17}{len(rule_from(fit, 'incident_id')):<8}{by_value} of {len(held)}")
    print(f"{'filled or empty':<17}{len(rule_from(marked, 'incident_id')):<8}{as_filled} of {len(held)}, above the limit: read how this field is made")
    print("\nOK")
