"""Practice: change one behavior of the worked example.

A ranking that cannot be explained is hard to debug. When a chunk ranks first,
the useful question is which query word earned it the score. Make bm25 return
two values: the total score, and a dictionary with each query word's part of
it. Everything else stays the same.

Hint: start an empty dictionary named parts before the loop. Inside the loop,
compute the word's part into a variable, add it to the word's entry in parts
(parts.get(word, 0.0) reads the entry so far, or 0.0 the first time), and add
it to score. Finish with: return score, parts

Expected: for rotate-key the parts are rotate 0.973, api 0.599, key 0.973,
total 2.545; for key-overview they are rotate 0.000, api 0.759, key 1.232,
total 1.991. Run alone: python starter.py   (it prints NOT OK until the
change is made)
"""
import math
import sys
from collections import Counter

CHUNKS = {
    "rotate-key": "rotate an api key from the settings page",
    "key-overview": "the api key page lists every api key the billing api uses with each key owner and the key limits for the api",
    "webhooks": "rotate webhook secrets every ninety days",
    "api-reference": "the api reference describes every endpoint",
    "invoices": "invoices are sent on the first day of each month",
}

QUERY = "rotate api key"


def tokenize(text):
    """The text as a list of lowercase words."""
    return text.lower().split()


def word_weights(chunks, query_words):
    """A weight for each query word (its inverse document frequency): a word
    found in few chunks gets a large weight, a word found in most a small one."""
    weights = {}
    for word in query_words:
        containing = 0
        for text in chunks.values():
            if word in tokenize(text):
                containing += 1
        weights[word] = math.log((len(chunks) - containing + 0.5) / (containing + 0.5) + 1)
    return weights


def bm25(text, query_words, weights, average_length, k1=1.2, b=0.75):
    """The BM25 score of one chunk for the query. Your change goes here:
    return the score and a dictionary with each query word's part of it."""
    if average_length <= 0:
        raise ValueError(f"average_length must be above 0, got {average_length}")
    words = tokenize(text)
    counts = Counter(words)                 # how many times each word occurs
    length_factor = 1 - b + b * len(words) / average_length    # 1.0 for a chunk of average length
    score = 0.0
    for word in query_words:
        frequency = counts[word]            # a Counter answers 0 for a word it never saw
        # One mention in an average chunk gives 1.0; more mentions approach k1 + 1 and never pass it.
        saturated = frequency * (k1 + 1) / (frequency + k1 * length_factor)
        score += weights[word] * saturated
    return score


def raw_count(text, query_words):
    """What shipped: how many times the query's words occur in the chunk."""
    counts = Counter(tokenize(text))
    total = 0
    for word in query_words:
        total += counts[word]
    return total


def rank(scores):
    """Names from the highest score to the lowest; ties keep their order."""
    return sorted(scores, key=lambda name: scores[name], reverse=True)


if __name__ == "__main__":
    query_words = tokenize(QUERY)
    weights = word_weights(CHUNKS, query_words)
    total_words = 0
    for text in CHUNKS.values():
        total_words += len(tokenize(text))
    average_length = total_words / len(CHUNKS)

    result = bm25(CHUNKS["rotate-key"], query_words, weights, average_length)
    if not isinstance(result, tuple) or len(result) != 2 or not isinstance(result[1], dict):
        print(f"NOT OK: expected bm25 to return (score, parts) with parts a dictionary; got {type(result).__name__}")
        print("Collect each query word's part of the score in a dictionary and return it with the score.")
        sys.exit(1)
    score, parts = result
    expected = {"rotate": 0.973, "api": 0.599, "key": 0.973}
    for word in query_words:
        if word not in parts or round(parts[word], 3) != expected[word]:
            print(f"NOT OK: expected the part of {word} in rotate-key to be {expected[word]}; got {parts.get(word)}")
            sys.exit(1)

    print(f"query: {QUERY}; each word's part of the score")
    print(f"{'chunk':<14}{'rotate':>8}{'api':>8}{'key':>8}{'total':>8}")
    for name in ["rotate-key", "key-overview", "webhooks"]:
        score, parts = bm25(CHUNKS[name], query_words, weights, average_length)
        line = f"{name:<14}"
        for word in query_words:
            line += f"{parts[word]:>8.3f}"
        print(f"{line}{score:>8.3f}")

    top_score, top_parts = bm25(CHUNKS["rotate-key"], query_words, weights, average_length)
    score, parts = bm25(CHUNKS["key-overview"], query_words, weights, average_length)
    print(f"\nkey-overview says api and key four times each and earns {parts['api'] + parts['key']:.3f} for them;")
    print(f"rotate-key says each once and earns {top_parts['api'] + top_parts['key']:.3f}, then {top_parts['rotate']:.3f} more for rotate")

    try:
        bm25(CHUNKS["rotate-key"], query_words, weights, 0)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert round(top_score, 3) == 2.545 and round(score, 3) == 1.991, "the totals are unchanged"
    assert parts["rotate"] == 0.0, "a word the chunk never says earns nothing"
    print("\nOK")
