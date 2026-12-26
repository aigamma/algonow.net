"""Practice: change one behavior of the worked example.

A chunk can be above the floor and still be far behind the best one: for
the first question the best chunk scores 0.82 and the second 0.58. Write
top_k_close: like top_k, and a chunk also has to reach `ratio` times the
score of the best chunk.

Hint: the chunks come in order, so the best one that was kept is kept[0],
and its score is kept[0][1]. Stop at the first chunk whose score is below
ratio times that. Ask `if kept and ...`, so that an empty list is never
looked into.

Expected: with a ratio of 0.8, the first question keeps c1 alone, and the
fourth keeps c5 and c6.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

RATIO = 0.8         # a chunk has to reach this share of the best chunk's score
K = 3               # at most this many chunks go to the model
FLOOR = 0.35        # a chunk has to be at least this similar to be context

QUESTIONS = [
    {"id": "q1", "text": "How do I reset my password?",
     "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}},
    {"id": "q2", "text": "Can I pay in bitcoin?",
     "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}},
    {"id": "q3", "text": "When will my refund arrive?",
     "scores": {"c1": 0.10, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}},
    {"id": "q4", "text": "How do I change my plan and keep my data?",
     "scores": {"c1": 0.44, "c2": 0.40, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}},
]


def ranked(scores):
    """Chunks with their scores, the most similar first; chunks with the
    same score in the order of their names."""
    return sorted(scores.items(), key=lambda item: (-item[1], item[0]))


def top_k(scores, k, floor):
    """The most similar chunks that are at or above the floor: at most k
    of them, maybe fewer, maybe none."""
    kept = []
    for chunk, score in ranked(scores):
        if score < floor or len(kept) >= k:
            break
        kept.append((chunk, score))
    return kept


def shown(hits):
    """Chunks and scores as text."""
    words = []
    for chunk, score in hits:
        words.append(f"{chunk} {score:.2f}")
    return "  ".join(words)


def top_k_close(scores, k, floor, ratio):
    """Your change goes here. As shipped the ratio is not looked at."""
    return top_k(scores, k, floor)


def names(hits):
    """The chunks of a result as text, or the word none."""
    words = []
    for chunk, score in hits:
        words.append(chunk)
    return " ".join(words) or "none"


if __name__ == "__main__":
    first = top_k_close(QUESTIONS[0]["scores"], K, FLOOR, RATIO)
    if names(first) != "c1":
        print(f"NOT OK: for q1 the best chunk scores 0.82, and 0.58 is below {RATIO} times that, so c1 is kept alone; got: {names(first)}")
        sys.exit(1)
    fourth = top_k_close(QUESTIONS[3]["scores"], K, FLOOR, RATIO)
    if names(fourth) != "c5 c6":
        print(f"NOT OK: for q4 the best chunk scores 0.71, so 0.68 stays and 0.44 does not; got: {names(fourth)}")
        sys.exit(1)
    steps = top_k_close({"a": 1.0, "b": 0.85, "c": 0.72}, K, FLOOR, RATIO)
    if names(steps) != "a b":
        print(f"NOT OK: every chunk is measured against the best one, so of the scores 1.0, 0.85, and 0.72 the last is cut; got: {names(steps)}")
        sys.exit(1)
    none = top_k_close(QUESTIONS[1]["scores"], K, FLOOR, RATIO)
    whole = top_k_close(QUESTIONS[3]["scores"], K, FLOOR, 0)
    if none != [] or whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):
        print(f"NOT OK: the floor still holds, so q2 gets no chunk, and with a ratio of 0 nothing more is cut; got: {names(none)}, and: {names(whole)}")
        sys.exit(1)

    print(f"at most {K} chunks, a floor of {FLOOR:.2f}, and {RATIO} of the best score\n")
    for question in QUESTIONS:
        hits = top_k_close(question["scores"], K, FLOOR, RATIO)
        before = top_k(question["scores"], K, FLOOR)
        print(f"{question['id']}  with the floor: {shown(before) or 'no chunk':<27}  close to the best: {shown(hits) or 'no chunk'}")
    print("\nOK")
