"""Worked example: match the identifiers of a query exactly before ranking.

Orbit's support assistant finds help chunks by similarity. A customer
asked what error E-4012 means, and the most similar chunk was about
E-4021, another error, on a page that happens to be worded like the
question. The assistant explained the wrong error. This file treats a
token with a digit and a letter in it as an identifier: only a chunk
that holds every identifier of the query is a candidate, and the
candidates are ranked by similarity as before.

Input: six chunks, and for each of two queries the similarity of every
chunk, inline.
Output: for each query the chunks that shipped, and the chunks by the
rule, or the news that no chunk holds the identifier.
Run alone: python solution.py
"""

CHUNKS = [
    "Error E-4021 means that the card was declined. Ask for another card.",
    "Error E-4012 means that the session has expired. Sign in again.",
    "Errors E-4010 to E-4019 are session errors, and E-4012 is the most common.",
    "If an error code is shown at checkout, note the code and contact support.",
    "Version 4.0.12 fixes a crash on sign in.",
    "Error e-4012 can also follow a change of password.",
]
# for each query, the similarity of every chunk, in the order of CHUNKS
QUERIES = {
    "What does error E-4012 mean?": [0.84, 0.82, 0.71, 0.66, 0.58, 0.79],
    "What does error E-4099 mean?": [0.83, 0.82, 0.70, 0.67, 0.55, 0.78],
}
K = 2               # the number of chunks that are handed to the model
ENDS = ".,:;?!()"   # punctuation that can stand at the ends of a token


def is_identifier(token):
    """Whether a token has a digit and a letter in it, like E-4012 or v2:
    a code, and not a word or a plain number."""
    digit = False
    letter = False
    for sign in token:
        if sign.isdigit():
            digit = True
        if sign.isalpha():
            letter = True
    return digit and letter


def identifiers(text):
    """The identifiers of a text as a set, in capitals and without the
    punctuation at their ends."""
    found = set()
    for token in text.split():
        token = token.strip(ENDS).upper()
        if is_identifier(token):
            found.add(token)
    return found


def by_similarity(scores, k):
    """What shipped: the numbers of the k most similar chunks, from 1,
    the most similar first."""
    order = sorted(range(1, len(scores) + 1), key=lambda number: -scores[number - 1])
    return order[:k]


def by_identifier(query, chunks, scores, k):
    """The k most similar chunks among those that hold every identifier
    of the query. A query without an identifier gets what shipped."""
    wanted = identifiers(query)
    candidates = []
    for number in by_similarity(scores, len(scores)):
        if wanted <= identifiers(chunks[number - 1]):
            candidates.append(number)
    return candidates[:k]


def told(numbers):
    """Some numbers in words, for the output: "2 and 3"."""
    words = []
    for number in numbers:
        words.append(str(number))
    return " and ".join(words)


if __name__ == "__main__":
    print(f"{'chunk':<7}identifiers")
    for number, chunk in enumerate(CHUNKS, start=1):
        print(f"{number:<7}{' '.join(sorted(identifiers(chunk))) or 'none'}")

    for query, scores in QUERIES.items():
        wanted = " ".join(sorted(identifiers(query)))
        shipped = by_similarity(scores, K)
        ruled = by_identifier(query, CHUNKS, scores, K)
        print(f"\nquery: {query}")
        print(f"as shipped, the {K} most similar: chunks {told(shipped)}")
        if ruled:
            print(f"by the rule, the {K} most similar that hold {wanted}: chunks {told(ruled)}")
        else:
            print(f"by the rule: no chunk holds {wanted}")

    first, second = QUERIES
    plain = "How do I contact support?"
    assert by_similarity(QUERIES[first], K) == [1, 2], "the most similar chunk is about E-4021, another error"
    assert by_identifier(first, CHUNKS, QUERIES[first], K) == [2, 6], "the chunks that hold the code that was asked"
    assert by_identifier(second, CHUNKS, QUERIES[second], K) == [], "no chunk holds that code, and none is handed over"
    assert by_identifier(plain, CHUNKS, QUERIES[first], K) == [1, 2], "without an identifier, what shipped"
    print("\nOK")
