"""Practice: change one behavior of the worked example.

In this file two totals are written as the invoice prints them, with a
comma between the thousands, and one has lost its last zero: 1,200.00,
2,310.50, and 86.4. As the file is written, every field is compared as
text, so those three count as wrong though the amounts are right. Change
same so that a total is compared as a number.

Hint: take the commas out with replace, and compare float of one with
float of the other. A total that is no number at all makes float raise
ValueError: catch it, and call the value wrong.

Expected: the total is right in 5 records of 6, not in 2; the one that is
left is 754.00 where 745.00 was expected.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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
    {"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"},
    {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"},
    {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"},
    {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"},
    {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"},
    {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"},
]


def same(field, want, got):
    """Your change goes here. As shipped every field is compared as text."""
    return want == got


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
            elif same(field, want[field], got[field]):
                counts[field]["right"] += 1
            else:
                counts[field]["wrong"] += 1
        made_up += len(set(got) - set(fields))
    return counts, made_up


if __name__ == "__main__":
    if not same("total", "1200.00", "1,200.00") or not same("total", "86.40", "86.4"):
        print("NOT OK: 1,200.00 is the amount 1200.00 with a comma between the thousands, and 86.4 is the amount 86.40: a total is compared as a number")
        sys.exit(1)
    if same("total", "745.00", "754.00"):
        print("NOT OK: 754.00 is not the amount 745.00: two totals are the same only when the numbers are")
        sys.exit(1)
    try:
        nothing = same("total", "745.00", "n/a")
    except ValueError:
        print("NOT OK: a total that is no number at all, such as n/a, is simply wrong: catch the ValueError that float raises")
        sys.exit(1)
    if nothing:
        print("NOT OK: a total that is no number at all, such as n/a, is wrong, not right")
        sys.exit(1)
    if not same("vendor", "Northwind", "Northwind") or same("currency", "EUR", "USD"):
        print("NOT OK: the other fields are still compared as text: Northwind is Northwind, and EUR is not USD")
        sys.exit(1)

    as_text = 0
    for place in range(len(EXPECTED)):
        if EXTRACTED[place]["total"] == EXPECTED[place]["total"]:
            as_text += 1
    counts, made_up = by_field(EXPECTED, EXTRACTED, FIELDS)
    print(f"the total, compared as text:    {as_text} right, {len(EXPECTED) - as_text} wrong")
    print(f"the total, compared as numbers: {counts['total']['right']} right, {counts['total']['wrong']} wrong")
    for place in range(len(EXPECTED)):
        want, got = EXPECTED[place]["total"], EXTRACTED[place]["total"]
        if not same("total", want, got):
            print(f"  record {place + 1}: {got} where {want} was expected")
    print("\nOK")
