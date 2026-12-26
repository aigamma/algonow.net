"""Worked example: score a summary by its longest common subsequence.

Orbit compares the summaries a model writes with reference summaries written
by people. The dashboard used word overlap: the share of words the two have
in common. A new model scored higher on it, and its summaries read worse: it
had the right words in the wrong order. Word overlap cannot see order. This
file scores a summary with ROUGE-L, which counts the words the two texts have
in common in the same order: their longest common subsequence.

Input: one reference summary and four candidates, inline.
Output: for each candidate the word overlap that shipped and ROUGE-L.
Run alone: python solution.py
"""

REFERENCE = "The customer asked for a refund of the second charge."
CANDIDATES = [
    ("close", "The customer asked for a refund of a duplicate charge."),
    ("jumbled", "Charge refund second: customer the asked of a for the."),
    ("short", "Customer asked for a refund."),
    ("swapped", "The customer asked for a charge of the second refund."),
]


def words(text):
    """The words of a text in lower case, without the punctuation around them."""
    result = []
    for piece in text.lower().split():
        word = piece.strip(".,:;!?")
        if word:
            result.append(word)
    return result


def lcs_table(first, second):
    """A table in which the entry in row i and column j is the length of the
    longest common subsequence of the first i items of `first` and the
    first j items of `second`."""
    table = []
    for _ in range(len(first) + 1):
        table.append([0] * (len(second) + 1))
    for i in range(1, len(first) + 1):
        for j in range(1, len(second) + 1):
            if first[i - 1] == second[j - 1]:
                table[i][j] = table[i - 1][j - 1] + 1
            else:
                table[i][j] = max(table[i - 1][j], table[i][j - 1])
    return table


def f1(matched, candidate_length, reference_length):
    """The harmonic mean of precision and recall, from a count of matches."""
    if matched == 0:
        return 0.0
    precision = matched / candidate_length
    recall = matched / reference_length
    return 2 * precision * recall / (precision + recall)


def rouge_l(candidate, reference):
    """ROUGE-L as an F1: the matches are the words that the two texts have
    in common in the same order."""
    ours, theirs = words(candidate), words(reference)
    return f1(lcs_table(ours, theirs)[-1][-1], len(ours), len(theirs))


def overlap(candidate, reference):
    """What shipped: the matches are the words that the two texts have in
    common, wherever they stand. A word counts as often as both have it."""
    ours, theirs = words(candidate), words(reference)
    left = list(theirs)
    matched = 0
    for word in ours:
        if word in left:
            left.remove(word)
            matched += 1
    return f1(matched, len(ours), len(theirs))


if __name__ == "__main__":
    print(f"reference: {REFERENCE}")
    print(f"{'candidate':<10}{'overlap':>8}{'ROUGE-L':>9}   text")
    for name, text in CANDIDATES:
        print(f"{name:<10}{overlap(text, REFERENCE):>8.2f}{rouge_l(text, REFERENCE):>9.2f}   {text}")
    jumbled = CANDIDATES[1][1]
    print(f"\nthe jumbled summary has every word of the reference: overlap {overlap(jumbled, REFERENCE):.2f}, ROUGE-L {rouge_l(jumbled, REFERENCE):.2f}")

    assert overlap(jumbled, REFERENCE) == 1.0
    assert rouge_l(REFERENCE, REFERENCE) == 1.0
    assert lcs_table(["a", "b", "c"], ["a", "c"])[-1][-1] == 2
    assert rouge_l(jumbled, REFERENCE) < rouge_l(CANDIDATES[0][1], REFERENCE)
    print("\nOK")
