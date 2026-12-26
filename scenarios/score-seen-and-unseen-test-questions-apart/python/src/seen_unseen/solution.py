"""Worked example: score seen and unseen test questions apart.

Orbit fine tuned a support model and scored it on twelve test
questions: nine right, 75%. Then somebody noticed that five of the
twelve questions are also in the training data, two of them with other
capitals or spacing. A model that has seen a question with its answer
can repeat the answer without any skill. This file turns each question
into a key, splits the test questions into the ones that are in the
training data and the ones that are not, and scores the two apart.

Input: eight training questions, and twelve test questions with
whether the model answered each one right, inline.
Output: each test question with whether it is in the training data
and how it was answered; then the one score that shipped, and the two
scores apart.
Run alone: python solution.py
"""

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
    ("Can two people share one seat?", True),
    ("How do I delete a workspace?", True),
    ("Does the team plan include priority support?", False),
    ("How long are invoices kept?", True),
]


def key(text):
    """A question as a key: small letters, with only letters, digits,
    and single spaces left. Two questions with one key are the same
    question."""
    kept = []
    for sign in text.casefold():
        if sign.isalnum() or sign.isspace():
            kept.append(sign)
    return " ".join("".join(kept).split())


def keys_of(questions):
    """The keys of some questions, as a set."""
    keys = set()
    for question in questions:
        keys.add(key(question))
    return keys


def split(test, training):
    """The test items whose question is in the training data, and the
    ones whose question is not, each in the order of the file."""
    known = keys_of(training)
    seen = []
    unseen = []
    for question, right in test:
        if key(question) in known:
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
    seen, unseen = split(TEST, TRAINING)
    print(f"{len(TEST)} test questions, {len(TRAINING)} training questions\n")
    print(f"{'test question':<46}{'in training':<13}answer")
    known = keys_of(TRAINING)
    for question, right in TEST:
        where = "yes" if key(question) in known else "no"
        print(f"{question:<46}{where:<13}{'right' if right else 'wrong'}")

    print(f"\nas shipped, one score: {told(TEST)}")
    print(f"seen in training:      {told(seen)}")
    print(f"not seen:              {told(unseen)}")

    assert len(seen) == 5 and len(unseen) == 7, "five of the twelve test questions are in the training data"
    assert count_right(seen) == 5, "the model answers every question right that it was trained on"
    assert count_right(unseen) == 4, "four of the seven questions that it has not seen"
    assert key(TEST[1][0]) == key(TRAINING[1]), "other capitals and no question mark, and the same question"
    assert told([]) == "no questions", "no share of nothing"
    print("\nOK")
