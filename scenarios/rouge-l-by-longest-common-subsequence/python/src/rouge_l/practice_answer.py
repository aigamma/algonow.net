"""Answer to the practice variation: lcs_words walks back through the table
and returns the words that matched. Everything outside the marked region is
the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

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


# --- answer begins ---
def lcs_words(first, second):
    """The longest common subsequence itself, found by walking back through
    the table from its last entry."""
    table = lcs_table(first, second)
    i = len(first)
    j = len(second)
    found = []
    while i > 0 and j > 0:
        if first[i - 1] == second[j - 1]:
            found.append(first[i - 1])
            i -= 1
            j -= 1
        elif table[i - 1][j] >= table[i][j - 1]:
            i -= 1
        else:
            j -= 1
    found.reverse()
    return found
# --- answer ends ---


def in_order(part, whole):
    """True when the items of `part` are in `whole`, in the same order."""
    place = 0
    for item in part:
        while place < len(whole) and whole[place] != item:
            place += 1
        if place == len(whole):
            return False
        place += 1
    return True


if __name__ == "__main__":
    theirs = words(REFERENCE)
    for name, text in CANDIDATES:
        ours = words(text)
        found = lcs_words(ours, theirs)
        longest = lcs_table(ours, theirs)[-1][-1]
        if len(found) != longest:
            print(f"NOT OK: the {name} summary has {longest} words in common with the reference in the same order; got {len(found)}: {' '.join(found) or 'nothing'}")
            print("Walk back from the last entry of the table: take a word when the two are the same, and otherwise go to the larger neighbor.")
            sys.exit(1)
        if not in_order(found, ours) or not in_order(found, theirs):
            print(f"NOT OK: the words have to stand in this order in both texts; for the {name} summary got {' '.join(found)}")
            sys.exit(1)

    print(f"reference: {REFERENCE}")
    for name, text in CANDIDATES:
        found = lcs_words(words(text), theirs)
        print(f"{name:<8}{len(found):>2} words in order: {' '.join(found)}")
    print("\nOK")
