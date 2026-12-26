"""Worked example: cap the chunks that one document may put in the context.

Orbit's assistant answers from retrieved chunks, and its context has room
for five. The retriever that shipped took the five best scores. One long
handbook uses the words of nearly every question, so four of the five
chunks came from it, and a chunk that held half of the answer stayed
outside. This file walks the chunks in order of score and passes over a
chunk when its document already has two in the context.

Input: twelve scored chunks from four documents, inline.
Output: the five chunks both ways, and how many of them answer.
Run alone: python solution.py
"""

K = 5                   # the chunks that fit in the context
CAP = 2                 # the most that one document may put there
ANSWERS = ["refund-policy#2", "billing-faq#4"]

SCORED = [
    {"id": "handbook#12", "document": "handbook", "score": 0.82},
    {"id": "handbook#13", "document": "handbook", "score": 0.80},
    {"id": "handbook#07", "document": "handbook", "score": 0.79},
    {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77},
    {"id": "handbook#14", "document": "handbook", "score": 0.76},
    {"id": "handbook#03", "document": "handbook", "score": 0.74},
    {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73},
    {"id": "handbook#21", "document": "handbook", "score": 0.71},
    {"id": "release-notes#5", "document": "release-notes", "score": 0.66},
    {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64},
    {"id": "handbook#02", "document": "handbook", "score": 0.61},
    {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58},
]


def by_score(scored):
    """The chunks from the best score down; of two equal scores, by id."""
    return sorted(scored, key=lambda chunk: (-chunk["score"], chunk["id"]))


def top_shipped(scored, k):
    """What shipped: the k best scores, whatever they come from."""
    return by_score(scored)[:k]


def top_capped(scored, k, cap):
    """The k best scores among which no document has more than `cap`."""
    chosen = []
    taken = {}
    for chunk in by_score(scored):
        if len(chosen) == k:
            break
        document = chunk["document"]
        if taken.get(document, 0) >= cap:
            continue
        taken[document] = taken.get(document, 0) + 1
        chosen.append(chunk)
    return chosen


def count(chunks, document):
    """How many of the chunks come from one document."""
    total = 0
    for chunk in chunks:
        if chunk["document"] == document:
            total += 1
    return total


def answering(chunks, answers):
    """How many of the chunks are among the ones that answer."""
    total = 0
    for chunk in chunks:
        if chunk["id"] in answers:
            total += 1
    return total


def cell(chunk, answers):
    """One chunk as text: its id, its score, and a mark when it answers."""
    mark = "answers" if chunk["id"] in answers else ""
    return f"{chunk['id']:<17}{chunk['score']:.2f}  {mark:<7}"


if __name__ == "__main__":
    old = top_shipped(SCORED, K)
    new = top_capped(SCORED, K, CAP)
    documents = []
    for chunk in SCORED:
        if chunk["document"] not in documents:
            documents.append(chunk["document"])
    print(f"{len(SCORED)} scored chunks from {len(documents)} documents; room for {K} in the context, and {len(ANSWERS)} chunks answer the question")

    print(f"\n{'as shipped: the ' + str(K) + ' best':<34}with the rule: at most {CAP} from one document")
    for one, other in zip(old, new):
        print(f"  {cell(one, ANSWERS):<32}  {cell(other, ANSWERS)}".rstrip())

    print(f"\nas shipped:    {count(old, 'handbook')} of {K} chunks are from the handbook, and {answering(old, ANSWERS)} of {len(ANSWERS)} answering chunks is in the context")
    print(f"with the rule: {count(new, 'handbook')} of {K} chunks are from the handbook, and {answering(new, ANSWERS)} of {len(ANSWERS)} answering chunks are in the context")

    assert count(old, "handbook") == 4 and count(new, "handbook") == CAP
    assert answering(old, ANSWERS) == 1 and answering(new, ANSWERS) == len(ANSWERS)
    assert len(old) == len(new) == K
    print("\nOK")
