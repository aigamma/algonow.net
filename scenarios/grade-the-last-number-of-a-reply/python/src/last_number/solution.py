"""Worked example: grade the last number of a reply, and not a number
that it happens to contain.

Orbit tests an assistant on questions whose answer is a number. The
grader that shipped marked a reply as right when the gold answer was
somewhere in its text. But a reply shows its working, so it holds many
numbers: one that passes 12 on its way to 21 was marked right for a
gold answer of 12, a gold 5 was found inside 15, and a right 1,200 was
marked wrong for 1200, and a right 0.5 for 0.50. This file takes the last number of a reply,
reads it as a number, and compares numbers.

Input: eight cases, each with the gold answer, the reply, and whether a
person who read the reply marked it as right. All inline.
Output: each case with the grade of what shipped, the grade of the
rule, and the grade of the person; then how often each agrees with the
person.
Run alone: python solution.py
"""

# a case: (the gold answer, the reply, True when a person marked the reply as right)
CASES = [
    ("12", "3 boxes of 4 make 12.", True),
    ("12", "First I got 12, but the tax makes it 21.", False),
    ("5", "The plan needs 15 seats.", False),
    ("1200", "That is 1,200 euros a year.", True),
    ("0.50", "Half a euro, so 0.5.", True),
    ("40", "40 hours a week for 2 weeks is 80.", False),
    ("7", "I cannot work that out.", False),
    ("30", "It is 30 percent, so 3 in 10.", True),
]


def contains(gold, reply):
    """What shipped: right when the gold answer is somewhere in the reply."""
    return gold in reply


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


def by_last_number(gold, reply):
    """Right when the last number of the reply is the gold answer."""
    number = last_number(reply)
    return number is not None and abs(number - float(gold)) < 1e-9


if __name__ == "__main__":
    word = {True: "right", False: "wrong"}
    print(f"{len(CASES)} replies, each with the answer that it should end on\n")
    print(f"{'gold':<6}{'as shipped':<12}{'by the rule':<13}{'a person':<10}reply")
    agree = {"as shipped": 0, "by the rule": 0}
    for gold, reply, right in CASES:
        shipped, ruled = contains(gold, reply), by_last_number(gold, reply)
        print(f"{gold:<6}{word[shipped]:<12}{word[ruled]:<13}{word[right]:<10}{reply}")
        agree["as shipped"] += shipped == right
        agree["by the rule"] += ruled == right

    print()
    for name, count in agree.items():
        print(f"{name}: {count} of {len(CASES)} grades are the ones that a person gave")

    assert last_number(CASES[1][1]) == 21.0, "the last number of the reply, and not the first"
    assert number_of("1,200") == 1200.0 and number_of("0.50") == 0.5, "commas and zeros"
    assert number_of("$12.") == 12.0 and number_of("30%") == 30.0, "signs around a number"
    assert number_of("seats") is None and number_of("nan") is None, "a word is not a number"
    assert not by_last_number("7", "I cannot work that out."), "a reply without a number is wrong"
    assert agree["by the rule"] > agree["as shipped"], "the rule agrees with the person more often"
    print("\nOK")
