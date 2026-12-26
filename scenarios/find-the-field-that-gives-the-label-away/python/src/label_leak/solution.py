"""Worked example: find the field that gives the label away.

Orbit trains a classifier that says whether a ticket has to be escalated
to an engineer. It was right for 98 percent of its validation tickets,
and for 71 percent in its first week of use. The training export held a
field, resolved_by, that names who closed the ticket. It is filled in
after a person has decided, so it is the label under another name, and in
use it is empty. This file asks of every field, before any training, how
well it predicts the label on its own.

Input: sixteen tickets as dictionaries, inline. The label is escalated.
Output: for each field the number of held back tickets that it gets
right on its own, the best first, and the fields to read before training.
Run alone: python solution.py
"""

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


def fields_shipped(records):
    """What shipped: every field of the export but the label is a feature."""
    names = []
    for name in records[0]:
        if name != LABEL:
            names.append(name)
    return names


def suspects(report, total, limit):
    """The fields that are right for more than `limit` of the records.
    With no records held back, nothing can be said about any field."""
    names = []
    if total == 0:
        return names
    for field, count in report:
        if count / total > limit:
            names.append(field)
    return names


if __name__ == "__main__":
    fit = RECORDS[0::2]
    held = RECORDS[1::2]
    fields = fields_shipped(RECORDS)
    fallback = majority(labels_of(fit))
    guess = labels_of(held).count(fallback)
    print(f"{len(RECORDS)} tickets: {len(fit)} to make each rule, and {len(held)} held back to score it")
    print(f"the label is {LABEL}; the most frequent label is {fallback}, which is right for {guess} of the {len(held)} held back")

    report = leak_report(fit, held, fields)
    flagged = suspects(report, len(held), LIMIT)
    print(f"\n{'field':<13}{'values':<8}right on its own")
    for field, count in report:
        note = ""
        if field in flagged:
            note = ", above the limit: read how this field is made"
        print(f"{field:<13}{len(rule_from(fit, field)):<8}{count} of {len(held)}{note}")

    print(f"\nas shipped, every field was a feature: {', '.join(fields)}")
    print(f"read before training: {', '.join(flagged)}")

    assert report[0] == ("resolved_by", 7), "who closed a ticket gives away whether it was escalated"
    assert flagged == ["resolved_by"]
    assert dict(report)["id"] == guess, "every id is new, so an id gets the fallback and no more"
    assert right(rule_from(fit, "resolved_by"), fit, "resolved_by", fallback) == len(fit), "on the tickets that made the rule it is never wrong"
    print("\nOK")
