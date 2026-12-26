"""Practice: change one behavior of the worked example.

Three more conversations arrive. Their names hold characters that cannot
be seen, and that the key keeps: a byte order mark from the start of a
file, a zero-width space, and a soft hyphen. As this file is written,
visible gives a text back as it came, and the fifteen conversations are
counted as eight customers. Change it so that it removes every character
that is listed in INVISIBLE.

Hint: replace gives a copy of a text with every occurrence of one piece
swapped for another, and the other piece can be the empty text.

Expected: fifteen conversations, five customers.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys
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


MORE = [
    ("c13", "\ufeffMax Berg"),             # the first field of a file that begins with a byte order mark
    ("c14", "Zo\u00eb\u200b Lambert"),     # a zero-width space, copied from a chat window
    ("c15", "Grif\u00adfin Shaw"),         # a soft hyphen, where a web page may break the word
]

INVISIBLE = ["\ufeff", "\u200b", "\u00ad"]     # a byte order mark, a zero-width space, a soft hyphen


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


def visible(text):
    """Your change goes here. As shipped the text comes back as it came."""
    return text


def worked_key(text):
    """The key as the worked example makes it."""
    return squeeze(fold_case(one_form(text)))


def key(text):
    """The key with one step before the others: it has to be the first,
    because a mark between a letter and its accent would keep them apart."""
    return squeeze(fold_case(one_form(visible(text))))


def group(records, make_key):
    """The ids of the records under each key, in the order in which the
    keys are first seen."""
    groups = {}
    for record_id, name in records:
        groups.setdefault(make_key(name), []).append(record_id)
    return groups


if __name__ == "__main__":
    got = visible("\ufeffMax")
    if got != "Max":
        print(f"NOT OK: a byte order mark at the start is removed, so that 'Max' is left; got {ascii(got)}")
        sys.exit(1)
    got = visible("Max\u200b Berg")
    if got != "Max Berg":
        print(f"NOT OK: a mark inside a text is removed too, and not only at its ends; got {ascii(got)}")
        sys.exit(1)
    got = visible("Grif\u00adfin\u00ad Shaw")
    if got != "Griffin Shaw":
        print(f"NOT OK: every occurrence of a mark is removed, and not only the first; got {ascii(got)}")
        sys.exit(1)
    got = visible("Jos\u00e9 Pe\u00f1a")
    if got != "Jos\u00e9 Pe\u00f1a":
        print(f"NOT OK: nothing else is removed: letters with accents and spaces stay; got {ascii(got)}")
        sys.exit(1)

    records = RECORDS + MORE
    before = group(records, worked_key)
    customers = group(records, key)
    print(f"{len(records)} conversations: the twelve of the worked example, and three more")
    print(f"without the change: {len(before)} customers")
    print(f"with the change:    {len(customers)} customers")
    for name_key, ids in customers.items():
        print(f"  {ascii(name_key):<20}{' '.join(ids)}")
    print("\nOK")
