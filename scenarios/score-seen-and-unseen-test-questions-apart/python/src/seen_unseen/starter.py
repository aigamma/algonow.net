"""Practice: change one behavior of the worked example.

A key finds a question that is written with other capitals. It does not
find one that is worded a little differently: "What happens when my
trial ends?" is not the key of "What happens when a trial ends?", and
the model has seen that answer all the same. In this file a test
question counts as seen when it has enough words in common with a
training question, and overlap says how many. As the file is written,
overlap gives 1 for two questions with one key and 0 for any others.
Change it so that it gives the share of the words of the two questions
that both have: the number of different words that are in both,
divided by the number of different words that are in either.

Hint: set(key(text).split()) holds the words of a question, each one
once. For two sets, & gives the members of both, and | the members of
either.

Expected: two more test questions count as seen, and the score on the
questions that the model has not seen is 2 of 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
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


def overlap(one, other):
    """Your change goes here. As shipped: 1 for one key, and 0 otherwise."""
    if key(one) == key(other):
        return 1.0
    return 0.0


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
