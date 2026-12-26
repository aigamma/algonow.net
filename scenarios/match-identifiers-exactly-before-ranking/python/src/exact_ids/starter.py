"""Practice: change one behavior of the worked example.

An order number has no letter in it, so the worked example does not see
it as an identifier, and a customer who asks for order 88123 gets the
chunk about order 88132 first. Change is_identifier so that a token
with five digits or more is an identifier too. A plain number, such as
14 in 14 days or the year 2024, stays a plain number, and so does a
version such as 4.0.12, which has only four digits.

Hint: count the digits in a number, in place of the True and False for
the digit. The count can then be compared with 5.

Expected: the query holds the identifier 88123, and the chunks 2 and 4
are handed over in place of the chunks 1 and 2.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

CHUNKS = [
    "Order 88132 was delivered on Monday.",
    "Order 88123 has left the warehouse and arrives in 2 days.",
    "Orders are delivered within 14 days.",
    "Order 88123 holds 3 items.",
]
QUERY = "Where is order 88123?"
SCORES = [0.86, 0.84, 0.80, 0.75]   # the similarity of every chunk to the query
K = 2               # the number of chunks that are handed to the model
ENDS = ".,:;?!()"   # punctuation that can stand at the ends of a token


def is_identifier(token):
    """Your change goes here. As shipped: a digit and a letter."""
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
    got = is_identifier("88123")
    if got is not True:
        print(f"NOT OK: 88123 has five digits, so it is an identifier; got {got!r}")
        sys.exit(1)
    got = [is_identifier("14"), is_identifier("2024")]
    if got != [False, False]:
        print(f"NOT OK: 14 and 2024 are plain numbers, with fewer than five digits; got {got!r}")
        sys.exit(1)
    got = is_identifier("4.0.12")
    if got is not False:
        print(f"NOT OK: 4.0.12 has six signs and only four digits, and the digits are counted; got {got!r}")
        sys.exit(1)

    wanted = " ".join(sorted(identifiers(QUERY)))
    print(f"query: {QUERY}")
    print(f"identifiers in the query: {wanted}")
    print(f"as shipped, the {K} most similar: chunks {told(by_similarity(SCORES, K))}")
    print(f"by the rule, the {K} most similar that hold {wanted}: chunks {told(by_identifier(QUERY, CHUNKS, SCORES, K))}")
    print("\nOK")
