"""Practice: change one behavior of the worked example.

A score of 0.40 does not say which words were found in order. The table
knows. Write lcs_words: it walks back through the table from its last entry
and returns the longest common subsequence itself, as a list of words.

Hint: start at the last row and the last column. When the two words there
are the same, that word belongs to the subsequence: put it in the list, and
go one row up and one column left. When they are not, go up if the entry
above is at least as large as the entry to the left, and go left otherwise.
Stop at the first row or the first column. The words come out last to
first, so reverse the list at the end.

Expected: for the jumbled summary the words are customer, asked, of, the.
Run alone: python starter.py   (it prints NOT OK until the change is made)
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


def lcs_words(first, second):
    """Your change goes here. As shipped it finds no words."""
    return []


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
