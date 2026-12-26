"""Worked example: score a structured extraction field by field.

Orbit's extractor reads invoices and returns a record for each: vendor,
date, total, currency, and order number. The report that shipped counted a
record as right only when every field matched, and said 0 of 6. That
number could not tell a model that gets one field wrong from one that gets
all of them wrong, and it did not say which field to fix. This file
compares each field by itself, and counts right, wrong, missing, and
made-up fields.

Input: six expected records and six extracted ones, inline.
Output: what shipped, a table for each field, and two totals.
Run alone: python solution.py
"""

FIELDS = ["vendor", "date", "total", "currency", "order"]

EXPECTED = [
    {"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"},
    {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"},
    {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"},
    {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"},
    {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"},
    {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"},
]

EXTRACTED = [
    {"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"},
    {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"},
    {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"},
    {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"},
    {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"},
    {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"},
]


def exact_shipped(expected, extracted):
    """What shipped: the records in which every field matches."""
    right = 0
    for place in range(len(expected)):
        if extracted[place] == expected[place]:
            right += 1
    return right


def by_field(expected, extracted, fields):
    """For each field, how often it is right, wrong, and missing; and the
    fields that were extracted though no record expects them."""
    counts = {}
    for field in fields:
        counts[field] = {"right": 0, "wrong": 0, "missing": 0}
    made_up = 0
    for place in range(len(expected)):
        want, got = expected[place], extracted[place]
        for field in fields:
            if field not in got:
                counts[field]["missing"] += 1
            elif got[field] == want[field]:
                counts[field]["right"] += 1
            else:
                counts[field]["wrong"] += 1
        made_up += len(set(got) - set(fields))
    return counts, made_up


def totals(counts, made_up):
    """Precision: of the fields that were extracted, the share that is
    right. Recall: of the fields that were expected, the share that is
    right. A share of nothing is given as 0.0."""
    right = wrong = missing = 0
    for field in counts:
        right += counts[field]["right"]
        wrong += counts[field]["wrong"]
        missing += counts[field]["missing"]
    extracted = right + wrong + made_up
    expected = right + wrong + missing
    precision = right / extracted if extracted > 0 else 0.0
    recall = right / expected if expected > 0 else 0.0
    return precision, recall


if __name__ == "__main__":
    whole = exact_shipped(EXPECTED, EXTRACTED)
    counts, made_up = by_field(EXPECTED, EXTRACTED, FIELDS)
    precision, recall = totals(counts, made_up)
    print(f"as shipped: {whole} of {len(EXPECTED)} records match in every field, {100 * whole / len(EXPECTED):.0f} percent")

    print(f"\n{'field':<10}{'right':>7}{'wrong':>7}{'missing':>9}")
    for field in FIELDS:
        one = counts[field]
        print(f"{field:<10}{one['right']:>7}{one['wrong']:>7}{one['missing']:>9}")
    print(f"\nfields that no record expects: {made_up}")
    print(f"of the fields that were extracted, {100 * precision:.1f} percent are right; of the fields that were expected, {100 * recall:.1f} percent")

    assert whole == 0, "no record is right in every field"
    assert counts["date"] == {"right": 2, "wrong": 4, "missing": 0}, "the date is the field to fix"
    assert counts["order"]["missing"] == 2 and made_up == 1
    assert recall > 0.75, "and three fields in four are right"
    print("\nOK")
