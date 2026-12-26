"""Worked example: keep only the retrieved chunks that are above a floor.

Orbit's help assistant looks up the three chunks of the help center that are
most similar to a question, and hands them to the model. "Most similar" is
not "similar". For a question that the help center does not cover, the three
best chunks are still returned, and the model writes an answer from them.
A customer who asked whether Orbit takes bitcoin was told how to update a
card. This file puts a floor under the similarity: a chunk below it is not
context, and when no chunk is above it, the question goes to a person.

Input: four questions, each with the similarity of six chunks, inline.
Output: the chunks that each question gets, as shipped and with a floor.
Run alone: python solution.py
"""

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


def top_k_shipped(scores, k):
    """What shipped: the k most similar chunks, however similar they are."""
    return ranked(scores)[:k]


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


if __name__ == "__main__":
    print(f"at most {K} chunks, and a floor of {FLOOR:.2f}\n")
    handed_over, with_floor, below, unanswered = 0, 0, 0, 0
    for question in QUESTIONS:
        old = top_k_shipped(question["scores"], K)
        hits = top_k(question["scores"], K, FLOOR)
        handed_over += len(old)
        with_floor += len(hits)
        for chunk, score in old:
            if score < FLOOR:
                below += 1
        print(f"{question['id']}  {question['text']}")
        print(f"    as shipped:    {shown(old)}")
        if hits:
            print(f"    with a floor:  {shown(hits)}")
        else:
            unanswered += 1
            print("    with a floor:  no chunk: the question goes to a person")

    print(f"\nchunks handed to the model: {handed_over} as shipped, {with_floor} with a floor")
    print(f"chunks below the floor that were handed over as shipped: {below}")
    print(f"questions that go to a person: 0 as shipped, {unanswered} with a floor")

    assert top_k(QUESTIONS[1]["scores"], K, FLOOR) == [], "nothing in the help center is about bitcoin"
    assert top_k(QUESTIONS[2]["scores"], K, FLOOR) == [("c3", 0.77), ("c4", 0.35)], "a chunk at the floor is kept"
    assert len(top_k(QUESTIONS[3]["scores"], K, FLOOR)) == K, "and never more than k"
    print("\nOK")
