"""Worked example: normalize text before using it as a key.

Orbit splits its fine-tuning set by customer, so that no customer is on
both sides of the split. The name of the customer is typed by agents in two
tools, and some names come out of invoices. The key that shipped was the
name without outer spaces and in lower case. Twelve conversations of five
customers were counted as ten customers, and a customer that is counted
twice can land on both sides. This file builds the key in three steps: one
Unicode form, case folded, spaces squeezed.

Input: records, each an id and the name of a customer as exported. The
names are written with escapes, so that every character can be seen.
Output: the key of each name both ways, and the customers each way counts.
Run alone: python solution.py
"""
import unicodedata

RECORDS = [
    ("c01", "Jos\u00e9 Pe\u00f1a"),        # each letter with its accent is one character
    ("c02", "Jose\u0301 Pen\u0303a"),      # the accents are characters of their own, after their letters
    ("c03", "JOS\u00c9 PE\u00d1A"),        # capitals
    ("c04", "Zo\u00eb Lambert"),
    ("c05", "Zo\u00eb\u00a0Lambert"),      # a no-break space, copied from a web page
    ("c06", "J\u00f6rg Wei\u00df"),
    ("c07", "J\u00d6RG WEISS"),            # capitals from an older system: the sharp s became SS
    ("c08", "  J\u00f6rg  Wei\u00df "),    # spaces around, and two between
    ("c09", "Griffin Shaw"),
    ("c10", "Gri\ufb03n Shaw"),            # one character for the three letters ffi, out of a PDF
    ("c11", "Max Berg"),
    ("c12", "max berg "),
]


def key_shipped(text):
    """What shipped: outer spaces removed, and lower case."""
    return text.strip().lower()


def one_form(text):
    """One way of writing every character: an accent joins its letter, and
    a character that is only another shape of a plain one becomes the
    plain one."""
    return unicodedata.normalize("NFKC", text)


def fold_case(text):
    """Without any difference of case. casefold is made for comparing: it
    turns a sharp s into ss, which lower does not. Folding can leave a few
    characters in pieces again, so the form is applied once more."""
    return unicodedata.normalize("NFKC", text.casefold())


def squeeze(text):
    """Outer spaces removed, and one space wherever there were several."""
    return " ".join(text.split())


def key(text):
    """The key for matching: one form, case folded, spaces squeezed. It is
    for comparing only: what people read stays as it was typed."""
    return squeeze(fold_case(one_form(text)))


def group(records, make_key):
    """The ids of the records under each key, in the order in which the
    keys are first seen."""
    groups = {}
    for record_id, name in records:
        groups.setdefault(make_key(name), []).append(record_id)
    return groups


if __name__ == "__main__":
    shipped = group(RECORDS, key_shipped)
    customers = group(RECORDS, key)
    print(f"{len(RECORDS)} conversations, each with the name of the customer as exported")

    print(f"\n{'id':<5}{'name as exported':<26}{'key as shipped':<26}key")
    for record_id, name in RECORDS:
        print(f"{record_id:<5}{ascii(name):<26}{ascii(key_shipped(name)):<26}{ascii(key(name))}")

    print(f"\nas shipped:    {len(shipped):>2} customers")
    print(f"with the rule: {len(customers):>2} customers")
    for name_key, ids in customers.items():
        print(f"  {ascii(name_key):<20}{' '.join(ids)}")

    assert len(shipped) == 10 and len(customers) == 5
    assert key("Jose\u0301") == key("JOS\u00c9") == "jos\u00e9", "one name, however it was typed"
    assert key_shipped("Jose\u0301") != key_shipped("Jos\u00e9"), "what shipped saw two names"
    print("\nOK")
