"""Answer to the practice variation: the share of the words that two
questions have in common. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

TRAINING = [
    "What is the refund window for annual plans?",
    "How do I rotate an API key?",
    "Can I export my data as CSV?",
    "How many seats does the team plan include?",
    "Where do I change the billing email?",
    "Does the free plan include audit logs?",
    "How do I turn on single sign-on?",
    "What happens when a trial ends?",
]
# (the test question, whether the model answered it right)
TEST = [
    ("What is the refund window for annual plans?", True),
    ("how do I rotate an API key", True),
    ("Which regions can store my data?", False),
    ("Can I export my data as CSV?", True),
    ("How do I add a second workspace?", True),
    ("Where do I change the  billing email?", True),
    ("Is there a limit on API requests per minute?", False),
    ("How do I turn on single sign-on?", True),
    ("Does the free plan include the audit logs?", True),
    ("How do I delete a workspace?", True),
    ("Does the team plan include priority support?", False),
    ("What happens when my trial ends?", True),
]
LIMIT = 0.7     # a question with this share of its words in common with a training question counts as seen


def key(text):
    """A question as a key: small letters, with only letters, digits,
    and single spaces left. Two questions with one key are the same
    question."""
    kept = []
    for sign in text.casefold():
        if sign.isalnum() or sign.isspace():
            kept.append(sign)
    return " ".join("".join(kept).split())


# --- answer begins ---
def overlap(one, other):
    """The share of the words of two questions that both have: 1 for the
    same words, and 0 for no word in common."""
    first = set(key(one).split())
    second = set(key(other).split())
    return len(first & second) / len(first | second)
# --- answer ends ---


def most_alike(question, training):
    """The highest overlap of a question with any training question."""
    best = 0.0
    for other in training:
        best = max(best, overlap(question, other))
    return best


def split(test, training):
    """The test items whose question has at least LIMIT of its words in
    common with a training question, and the others."""
    seen = []
    unseen = []
    for question, right in test:
        if most_alike(question, training) >= LIMIT:
            seen.append((question, right))
        else:
            unseen.append((question, right))
    return seen, unseen


def count_right(items):
    """How many of some test items were answered right."""
    count = 0
    for question, right in items:
        if right:
            count += 1
    return count


def told(items):
    """A score in words: "4 of 7 right (57%)". No share is given for
    no questions at all."""
    if not items:
        return "no questions"
    return f"{count_right(items)} of {len(items)} right ({count_right(items) / len(items):.0%})"


if __name__ == "__main__":
    got = overlap("Does the free plan include the audit logs?", "Does the free plan include audit logs?")
    if got != 1.0:
        print(f"NOT OK: the two questions have the same seven words, so the overlap is 1.0; got {got!r}")
        sys.exit(1)
    got = overlap("Does the plan include seats?", "How many seats does the team plan include?")
    if got != 0.625:
        print(f"NOT OK: five words are in both and eight in either, which is 0.625; got {got!r}")
        sys.exit(1)
    got = overlap("add a workspace", "delete a workspace")
    if got != 0.5:
        print(f"NOT OK: two words are in both and four in either, which is 0.5; got {got!r}")
        sys.exit(1)

    seen, unseen = split(TEST, TRAINING)
    print(f"{len(TEST)} test questions, {len(TRAINING)} training questions; seen from an overlap of {LIMIT}\n")
    print(f"{'test question':<46}{'overlap':<9}answer")
    for question, right in TEST:
        print(f"{question:<46}{most_alike(question, TRAINING):<9.2f}{'right' if right else 'wrong'}")
    print(f"\nseen in training:      {told(seen)}")
    print(f"not seen:              {told(unseen)}")
    print("\nOK")
