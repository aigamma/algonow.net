"""Worked example: resample documents, not questions, for the interval.

Orbit's benchmark has 40 questions, five written from each of eight
help documents. When the retriever finds a document, nearly all of its
five questions come out right, and when it misses the document, nearly
all come out wrong: the questions of one document rise and fall
together. The report that shipped put an interval around the accuracy
by drawing the 40 questions again and again, each on its own, as if they
were 40 separate pieces of evidence. The interval came out narrow, the
next benchmark, on other documents, fell outside it, and the team
searched for a regression that was not there.

The rule: resample the unit that was sampled. The benchmark is a sample
of documents, so a resample draws whole documents, and all the questions
of a drawn document come with it.

Input: for each of eight documents, the results of its five questions,
1 for a right answer and 0 for a wrong one. All inline.
Output: the accuracy with its interval, as shipped and by the rule.
Run alone: python solution.py
"""
import random

DOCUMENTS = {
    "billing": [1, 1, 1, 1, 1],
    "refunds": [1, 1, 1, 1, 1],
    "export": [0, 0, 0, 0, 0],
    "sign in": [1, 1, 1, 1, 1],
    "roles": [1, 1, 0, 1, 1],
    "audit log": [0, 0, 1, 0, 0],
    "api keys": [1, 1, 1, 1, 1],
    "invoices": [1, 1, 1, 1, 1],
}
ROUNDS = 2000       # how many resamples are drawn
SEED = 7


def draw(rng, count):
    """A whole number from 0 to count - 1, each as likely as any other."""
    return int(rng.random() * count)


def by_question(documents, rounds, rng):
    """What shipped: the accuracy of each resample, in which every question
    is drawn on its own, with no thought for its document."""
    answers = []
    for results in documents.values():
        for result in results:
            answers.append(result)
    scores = []
    for attempt in range(rounds):
        right = 0
        for pick in range(len(answers)):
            right += answers[draw(rng, len(answers))]
        scores.append(right / len(answers))
    return scores


def by_document(documents, rounds, rng):
    """The accuracy of each resample, in which a document is drawn and all
    of its questions come with it."""
    groups = list(documents.values())
    scores = []
    for attempt in range(rounds):
        right, asked = 0, 0
        for pick in range(len(groups)):
            results = groups[draw(rng, len(groups))]
            right += sum(results)
            asked += len(results)
        scores.append(right / asked)
    return scores


def interval(scores):
    """The range that holds the middle 95 in 100 of the scores."""
    ordered = sorted(scores)
    low = ordered[int(0.025 * len(ordered))]
    high = ordered[int(0.975 * len(ordered)) - 1]
    return low, high


if __name__ == "__main__":
    right, asked = 0, 0
    for results in DOCUMENTS.values():
        right += sum(results)
        asked += len(results)
    print(f"{asked} questions from {len(DOCUMENTS)} documents:",
          f"{right} right, {right / asked:.1%}")
    print(f"{ROUNDS} resamples each way, with the seed {SEED}\n")

    shipped = interval(by_question(DOCUMENTS, ROUNDS, random.Random(SEED)))
    ruled = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))
    for title, (low, high) in (("as shipped, question by question:", shipped),
                               ("by the rule, document by document:", ruled)):
        wide = (high - low) * 100
        print(f"{title:<36}from {low:.1%} to {high:.1%}, {wide:.1f} points wide")

    assert shipped[0] <= right / asked <= shipped[1], "the measured accuracy lies in the interval"
    assert ruled[0] <= right / asked <= ruled[1], "and in the interval of the rule"
    assert ruled[1] - ruled[0] > shipped[1] - shipped[0], "by document it is the wider one"
    again = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))
    assert again == ruled, "the same seed gives the same interval"
    assert interval([0.5] * 40) == (0.5, 0.5), "scores that are all the same give no width"
    print("\nOK")
