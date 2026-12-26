"""Answer to the practice variation: the score of a resample is the
right answers of all drawn documents over all their questions.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import random
import sys

# six documents with different numbers of questions: 1 for a right answer, 0 for a wrong one
DOCUMENTS = {
    "billing": [1, 1, 1, 1, 1, 1, 1, 1],
    "refunds": [1, 1, 1, 0, 1],
    "export": [0, 0],
    "sign in": [1, 1, 1, 1],
    "roles": [1, 0, 1, 1],
    "audit log": [0],
}
ROUNDS = 2000       # how many resamples are drawn
SEED = 7


def draw(rng, count):
    """A whole number from 0 to count - 1, each as likely as any other."""
    return int(rng.random() * count)


# --- answer begins ---
def score_of(drawn):
    """The right answers of all drawn documents, over all their questions.
    A document that is drawn twice is in the list twice, and counts twice."""
    right, asked = 0, 0
    for results in drawn:
        right += sum(results)
        asked += len(results)
    return right / asked
# --- answer ends ---


def by_document(documents, rounds, rng):
    """The score of each resample, in which a document is drawn and all of
    its questions come with it."""
    groups = list(documents.values())
    scores = []
    for attempt in range(rounds):
        drawn = []
        for pick in range(len(groups)):
            drawn.append(groups[draw(rng, len(groups))])
        scores.append(score_of(drawn))
    return scores


def interval(scores):
    """The range that holds the middle 95 in 100 of the scores."""
    ordered = sorted(scores)
    low = ordered[int(0.025 * len(ordered))]
    high = ordered[int(0.975 * len(ordered)) - 1]
    return low, high


if __name__ == "__main__":
    got = score_of([[1, 1, 1, 1], [0]])
    if got != 0.8:
        print(f"NOT OK: 4 right answers of 5 questions: 0.8; got {got:.3f}")
        sys.exit(1)
    got = score_of([[1], [1], [0, 0]])
    if got != 0.5:
        print(f"NOT OK: a document that is drawn twice counts twice: 0.5; got {got:.3f}")
        sys.exit(1)
    got = score_of([[1, 1], [1, 0]])
    if got != 0.75:
        print(f"NOT OK: the score is not rounded on the way: 0.75; got {got:.3f}")
        sys.exit(1)

    whole = score_of(list(DOCUMENTS.values()))
    low, high = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))
    questions = 0
    for results in DOCUMENTS.values():
        questions += len(results)
    print(f"{questions} questions from {len(DOCUMENTS)} documents of different sizes:",
          f"{whole:.1%} right")
    print(f"{ROUNDS} resamples of documents, with the seed {SEED}\n")
    print(f"right answers over questions: from {low:.1%} to {high:.1%}")
    print("\nOK")
