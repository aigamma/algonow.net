"""Average only the real tokens of a padded batch.

Orbit's search keeps one vector for each help page: the mean of the
vectors that the embedding model writes for the tokens of the page. To
embed many pages at once they are sent as a batch, and a batch is a
table: every row is filled up with pads to the length of the longest
text. The model writes a vector at every position, also at a pad. The
code that shipped took the mean of each whole row. So a short page that
shared a batch with a long one was mostly pads, and its vector was
mostly the vector of a pad. A query is embedded alone, without pads, and
it no longer found the short page.

The rule: with a batch comes a mask, a 1 for each real token and a 0
for each pad. The vector of a text is the sum of the vectors where the
mask is 1, divided by the number of ones. Then a text has the same
vector alone and in any batch.

The vectors here have two numbers each, so that every mean can be
checked by hand. A real model writes hundreds of numbers, and what it
writes at a pad is not chosen by anybody.

Run alone: python solution.py
"""
import math

PAD = [-2.0, 2.0]  # what the model writes at a pad

BATCH = [    # a name, a row of token vectors filled up to six, and the mask of the row
    ("reset a password",
     [[5.0, 1.0], [3.0, 1.0], PAD, PAD, PAD, PAD], [1, 1, 0, 0, 0, 0]),
    ("billing and plans",
     [[2.0, 4.0], [4.0, 2.0], [3.0, 3.0], [3.0, 3.0], [2.0, 4.0], [4.0, 2.0]], [1, 1, 1, 1, 1, 1]),
    ("export your data",
     [[0.0, 5.0], [2.0, 3.0], [1.0, 4.0], PAD, PAD, PAD], [1, 1, 1, 0, 0, 0]),
]
QUERY = [[3.0, 1.0], [5.0, 1.0]]  # the tokens of "password reset", embedded alone: no pads


def mean_of_row(vectors):
    """As shipped: the mean of every vector of a row, pads and all."""
    total = [0.0] * len(vectors[0])
    for vector in vectors:
        for place in range(len(total)):
            total[place] += vector[place]
    for place in range(len(total)):
        total[place] /= len(vectors)
    return total


def mean_of_real(vectors, mask):
    """The rule: the mean of the vectors where the mask is 1."""
    total, real = [0.0] * len(vectors[0]), 0
    for vector, keep in zip(vectors, mask, strict=True):
        if keep:
            real += 1
            for place in range(len(total)):
                total[place] += vector[place]
    if real == 0:
        raise ValueError("a row without a real token has no mean")
    for place in range(len(total)):
        total[place] /= real
    return total


def cosine(one, other):
    """How nearly two vectors point the same way: 1.0 when they do."""
    dot, first, second = 0.0, 0.0, 0.0
    for this, that in zip(one, other, strict=True):
        dot += this * that
        first += this * this
        second += that * that
    return dot / math.sqrt(first * second)


def closest(query, vectors):
    """The name of the text whose vector points most nearly the way of
    the query, and its cosine. vectors is a dictionary: a name, and the
    vector that is kept for it."""
    best, score = None, -2.0
    for name in vectors:
        found = cosine(query, vectors[name])
        if found > score:
            best, score = name, found
    return best, score


def shown(vector):
    """A vector as it is printed."""
    parts = []
    for value in vector:
        parts.append(f"{value:5.2f}")
    return "[" + ", ".join(parts) + "]"


if __name__ == "__main__":
    kept = repr(BATCH)
    shipped, ruled = {}, {}
    print(f"{'text':<19}{'real':>4}{'row':>5}  {'as shipped':<16}with the rule")
    for name, vectors, mask in BATCH:
        shipped[name] = mean_of_row(vectors)
        ruled[name] = mean_of_real(vectors, mask)
        print(f"{name:<19}{sum(mask):>4}{len(mask):>5}  "
              f"{shown(shipped[name]):<16}{shown(ruled[name])}")
    query = mean_of_row(QUERY)
    print()
    print(f"the query, embedded alone: {shown(query)}")
    wrong, low = closest(query, shipped)
    print(f'as shipped: the closest text is "{wrong}", cosine {low:.2f}; '
          f'"reset a password" has {cosine(query, shipped["reset a password"]):.2f}')
    right, high = closest(query, ruled)
    print(f'with the rule: the closest text is "{right}", cosine {high:.2f}')
    alone = mean_of_row(BATCH[0][1][:2])
    print(f'"reset a password" alone, without pads: {shown(alone)}, as with the rule in the batch')

    assert (wrong, right) == ("billing and plans", "reset a password"), "the rule finds the page"
    assert ruled["reset a password"] == [4.0, 1.0] == alone == query, "the same vector alone"
    assert shipped["reset a password"] != alone, "as shipped the batch changes the vector"
    assert shipped["billing and plans"] == ruled["billing and plans"], "a row without pads"
    assert round(low, 4) == 0.8575 and round(high, 4) == 1.0, "the two cosines"
    assert repr(BATCH) == kept, "the input is as it was"
    print("OK")
