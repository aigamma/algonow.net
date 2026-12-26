"""Answer to the practice variation: a reply within one in a hundred of
the gold answer counts as right. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

# a case: (the gold answer, the reply, True when a person marked the reply as right)
CASES = [
    ("66.6667", "Two thirds, so 66.7 percent.", True),
    ("1199.88", "About 1,200 euros a year.", True),
    ("3.14159", "The ratio is 3.14.", True),
    ("100", "With the fee it comes to 105.", False),
    ("0.3333", "One third, so 0.333.", True),
    ("250", "250 for the plan and 25 for tax: 275.", False),
    ("48", "Four dozen is 48.", True),
]
TOLERANCE = 0.01    # how far a reply may be from the gold answer: one in a hundred


def number_of(word):
    """A word as a number, or None when it is not one. The signs before
    and after a number are taken off first, and the commas inside it."""
    cleaned = word.lstrip("($").rstrip(".,;:!?)%").replace(",", "")
    try:
        number = float(cleaned)
    except ValueError:
        return None
    return number if cleaned[-1:].isdigit() else None


def last_number(reply):
    """The last number in a reply, or None when it has none."""
    for word in reversed(reply.split()):
        number = number_of(word)
        if number is not None:
            return number
    return None


# --- answer begins ---
def by_last_number(gold, reply):
    """Right when the last number of the reply is within TOLERANCE of the
    gold answer, as a share of the larger of the two."""
    number = last_number(reply)
    return number is not None and math.isclose(number, float(gold), rel_tol=TOLERANCE)
# --- answer ends ---


if __name__ == "__main__":
    got = by_last_number("3.14159", "The ratio is 3.14.")
    if got is not True:
        print(f"NOT OK: 3.14 is 3.14159 rounded, and within one in a hundred of it: True; got {got!r}")
        sys.exit(1)
    got = by_last_number("1199.88", "About 1,200 euros a year.")
    if got is not True:
        print(f"NOT OK: 1,200 is within one in a hundred of 1199.88: True; got {got!r}")
        sys.exit(1)
    got = by_last_number("100", "With the fee it comes to 105.")
    if got is not False:
        print(f"NOT OK: 105 is five in a hundred away from 100: False; got {got!r}")
        sys.exit(1)

    word = {True: "right", False: "wrong"}
    print(f"{len(CASES)} replies; within {TOLERANCE:.0%} of the gold answer counts as right\n")
    print(f"{'gold':<9}{'by the rule':<13}{'a person':<10}reply")
    agree = 0
    for gold, reply, right in CASES:
        ruled = by_last_number(gold, reply)
        print(f"{gold:<9}{word[ruled]:<13}{word[right]:<10}{reply}")
        agree += ruled == right
    print(f"\n{agree} of {len(CASES)} grades are the ones that a person gave")
    print("\nOK")
