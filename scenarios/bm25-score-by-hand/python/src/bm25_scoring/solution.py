"""Worked example: score keyword matches with BM25, written by hand.

Orbit's keyword retriever ranked runbook chunks by how many times the query's
words appear in them. A long overview that repeats "api" and "key" beat the
short paragraph that explains how to rotate one. BM25 keeps the idea of
counting words and adds three corrections: a rare word counts for more than a
common one, repeating a word helps less and less, and a long chunk is not
rewarded for its length. This file scores five chunks against one query both
ways and prints the two rankings.

Input: five short chunks and the query "rotate api key", inline.
Output: the weight of each query word, the two scores of every chunk, and the
two rankings. Run alone: python solution.py
"""
import math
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
    """The BM25 score of one chunk for the query. k1 sets how soon repeats stop
    helping; b sets how strongly a long chunk is discounted (0 ignores length)."""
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

    print(f"query: {QUERY}; {len(CHUNKS)} chunks, {average_length:.1f} words on average")
    for word in query_words:
        print(f"  weight of {word}: {weights[word]:.3f}")

    counts = {}
    scores = {}
    print(f"\n{'chunk':<14}{'words':>6}{'raw count':>11}{'bm25':>8}")
    for name, text in CHUNKS.items():
        counts[name] = raw_count(text, query_words)
        scores[name] = bm25(text, query_words, weights, average_length)
        print(f"{name:<14}{len(tokenize(text)):>6}{counts[name]:>11}{scores[name]:>8.3f}")

    by_count = rank(counts)
    by_bm25 = rank(scores)
    print(f"\nranked by raw count: {', '.join(by_count[:3])}")
    print(f"ranked by bm25:      {', '.join(by_bm25[:3])}")

    try:
        bm25(CHUNKS["rotate-key"], query_words, weights, 0)
    except ValueError as error:
        print(f"\nrejected: {error}")
    print(f"a chunk with none of the words scores {scores['invoices']:.1f}")

    assert by_count[0] == "key-overview", "counting words rewards the long chunk that repeats them"
    assert by_bm25[0] == "rotate-key", "bm25 puts the chunk that answers the question first"
    assert weights["rotate"] > weights["api"], "the rarer word weighs more"
    assert scores["invoices"] == 0.0, "no query word, no score"
    print("\nOK")
