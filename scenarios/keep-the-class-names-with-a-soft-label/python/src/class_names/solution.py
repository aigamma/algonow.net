"""Keep the names of the classes with a soft label.

A teacher writes for each ticket how sure it is of every class: a soft
label. Orbit stored a soft label as a list of shares and nothing else,
and the training code read the shares in the order of its own list of
classes. Then the class returns was added, and that list was sorted
again. A row written before has four shares, and it now teaches returns
for a parcel. Its shares still add up to one, and nothing fails.

The rule: a row keeps the names of its classes beside its shares, and
the training code takes each share by its name.

Run alone: python solution.py
"""

CLASSES = ["account", "billing", "other", "returns", "shipping"]   # the training code, sorted

ROWS = [
    # written before the class returns was added
    {"text": "where is my parcel",
     "classes": ["account", "billing", "other", "shipping"],
     "shares": [0.02, 0.03, 0.05, 0.90]},
    {"text": "I was charged twice",
     "classes": ["account", "billing", "other", "shipping"],
     "shares": [0.04, 0.90, 0.04, 0.02]},
    # written after it
    {"text": "I want to send the shoes back",
     "classes": ["account", "billing", "other", "returns", "shipping"],
     "shares": [0.02, 0.03, 0.05, 0.80, 0.10]},
    # written by another run, whose list of classes came out of a set
    {"text": "I cannot log in",
     "classes": ["shipping", "account", "returns", "other", "billing"],
     "shares": [0.02, 0.85, 0.01, 0.08, 0.04]},
]


def by_place(row, classes):
    """As shipped: the shares of a row are paired with the classes of the
    training code place by place. zip stops at the shorter list without
    a word, and a class that got no share is given none."""
    paired = dict(zip(classes, row["shares"]))
    target = []
    for name in classes:
        target.append(paired.get(name, 0.0))
    return target


def by_name(row, classes):
    """The shares of a row under their own names, in the order of the
    training code. A class that the row does not have gets nothing. A
    name that the training code does not have, or that the row has
    twice, is refused, and so is a row with a name or a share too many."""
    said = {}
    for name, share in zip(row["classes"], row["shares"], strict=True):
        if name not in classes:
            raise ValueError(f"the row names the class {name}, which the training code lacks")
        if name in said:
            raise ValueError(f"the row names the class {name} twice")
        said[name] = share
    target = []
    for name in classes:
        target.append(said.get(name, 0.0))
    return target


def top(shares, classes):
    """The class with the largest share, and that share."""
    place = shares.index(max(shares))
    return classes[place], shares[place]


if __name__ == "__main__":
    print(f"{'text':<31}{'the teacher':<16}{'as shipped':<16}with the rule")
    misread, fixed = [], 0
    for row in ROWS:
        told = top(row["shares"], row["classes"])
        old = top(by_place(row, CLASSES), CLASSES)
        new = top(by_name(row, CLASSES), CLASSES)
        if old[0] != told[0]:
            misread.append(row["text"])
        fixed += new == told
        said = f"{told[0]} {told[1]:.2f}"
        was = f"{old[0]} {old[1]:.2f}"
        print(f"{row['text']:<31}{said:<16}{was:<16}{new[0]} {new[1]:.2f}")
    print()
    lowest = 1.0
    for row in ROWS:
        lowest = min(lowest, sum(by_place(row, CLASSES)))
    print(f"as shipped {len(misread)} of {len(ROWS)} rows teach another class than the teacher "
          "named:")
    for text in misread:
        print(f"  {text}")
    print(f"and no row adds up to less than {lowest:.2f}")
    print(f"with the rule {fixed} of {len(ROWS)} rows teach the class that the teacher named")

    before = repr(ROWS)
    assert misread == [ROWS[0]["text"], ROWS[3]["text"]], "the parcel and the login, by place"
    assert fixed == len(ROWS), "by name every row teaches what the teacher named"
    assert by_name(ROWS[0], CLASSES) == [0.02, 0.03, 0.05, 0.0, 0.90], "returns gets nothing"
    assert by_place(ROWS[0], CLASSES) == [0.02, 0.03, 0.05, 0.90, 0.0], "shipping gets nothing"
    assert by_name(ROWS[2], CLASSES) == by_place(ROWS[2], CLASSES), "a row in the same order"
    try:
        by_name({"classes": ["billing", "spam"], "shares": [0.6, 0.4]}, CLASSES)
        raise AssertionError("a class that the training code lacks went through")
    except ValueError:
        pass
    try:
        by_name({"classes": ["billing"], "shares": [0.6, 0.4]}, CLASSES)
        raise AssertionError("a share without a name went through")
    except ValueError:
        pass
    try:
        by_name({"classes": ["billing", "billing"], "shares": [0.6, 0.4]}, CLASSES)
        raise AssertionError("a class that is named twice went through")
    except ValueError:
        pass
    assert before == repr(ROWS), "the rows are as they were"
    print("OK")
