"""Answer to the practice variation: an old name of a class is read under
its new name.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

CLASSES = ["account", "billing", "other", "returns", "shipping"]   # the training code, sorted
RENAMED = {"misc": "other"}                                         # an old name, and its new one

ROWS = [
    {"text": "where is my parcel",
     "classes": ["account", "billing", "other", "shipping"],
     "shares": [0.02, 0.03, 0.05, 0.90]},
    {"text": "I was charged twice",
     "classes": ["account", "billing", "other", "shipping"],
     "shares": [0.04, 0.90, 0.04, 0.02]},
    {"text": "I want to send the shoes back",
     "classes": ["account", "billing", "other", "returns", "shipping"],
     "shares": [0.02, 0.03, 0.05, 0.80, 0.10]},
    {"text": "I cannot log in",
     "classes": ["shipping", "account", "returns", "other", "billing"],
     "shares": [0.02, 0.85, 0.01, 0.08, 0.04]},
    # written when the class other was still called misc
    {"text": "the app keeps crashing",
     "classes": ["account", "billing", "misc", "shipping"],
     "shares": [0.10, 0.05, 0.70, 0.15]},
]


# --- answer begins ---
def by_name(row, classes):
    """The shares of a row under the names that the training code has,
    in its order. An old name is read as its new one before anything is
    asked of it, so a name that is neither a class nor an old name is
    refused, and so is a class that the row has under both names."""
    said = {}
    for name, share in zip(row["classes"], row["shares"], strict=True):
        name = RENAMED.get(name, name)
        if name not in classes:
            raise ValueError(f"the row names the class {name}, which the training code lacks")
        if name in said:
            raise ValueError(f"the row names the class {name} twice")
        said[name] = share
    target = []
    for name in classes:
        target.append(said.get(name, 0.0))
    return target
# --- answer ends ---


def top(shares, classes):
    """The class with the largest share, and that share."""
    place = shares.index(max(shares))
    return classes[place], shares[place]


if __name__ == "__main__":
    old = ROWS[4]
    before = repr(old)
    try:
        got = by_name(old, CLASSES)
    except ValueError:
        print("NOT OK: the row that still says misc is refused; RENAMED says that misc is the "
              "class other now, so read the share of misc as that of other")
        sys.exit(1)
    except KeyError:
        print("NOT OK: by_name stopped with a KeyError; most names are not in RENAMED, and "
              "RENAMED.get(name, name) gives such a name back as it is")
        sys.exit(1)
    if abs(got[2] - 0.70) > 1e-9:
        print(f"NOT OK: the row that still says misc gives the class other {got[2]:.2f}; the "
              "share of misc, 0.70, belongs to other")
        sys.exit(1)
    if repr(old) != before:
        print("NOT OK: by_name changed the row that it read; give the new name to a variable "
              "of your own, and leave the list of the row as it is")
        sys.exit(1)
    try:
        by_name({"classes": ["billing", "spam"], "shares": [0.6, 0.4]}, CLASSES)
        print("NOT OK: a row that names the class spam went through; a name that is neither "
              "a class nor an old name is still refused")
        sys.exit(1)
    except ValueError:
        pass
    try:
        by_name({"classes": ["misc", "other", "billing"], "shares": [0.3, 0.4, 0.3]}, CLASSES)
        print("NOT OK: a row with a share for misc and one for other went through; the two "
              "are one class, so the row names it twice, and one of the shares would be lost")
        sys.exit(1)
    except ValueError:
        pass
    print(f"{'text':<31}with the rule")
    for row in ROWS:
        new = top(by_name(row, CLASSES), CLASSES)
        print(f"{row['text']:<31}{new[0]} {new[1]:.2f}")
    new = top(got, CLASSES)
    print(f"the row that still says misc teaches {new[0]} {new[1]:.2f}")
    print("OK")
