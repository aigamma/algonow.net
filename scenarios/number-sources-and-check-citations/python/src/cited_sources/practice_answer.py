"""Answer to the practice variation: cited_lists reads several numbers from
one pair of brackets. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import sys

# The source behind each number in the prompt.
SOURCES = {1: "refunds-eu.md", 2: "refunds-calendar.md", 3: "cards.md"}
ANSWER = "A refund takes 5 working days, and weekends do not count [1, 2]. It goes to the card that paid [3][5]. See the note [a] and the table [2, x]."


def cited(answer):
    """The numbers in square brackets in an answer, in the order they come."""
    numbers = []
    for part in answer.split("[")[1:]:                  # what follows each opening bracket
        inside = part.split("]")[0]
        if "]" in part and inside.isdecimal():
            numbers.append(int(inside))
    return numbers


# --- answer begins ---
def cited_lists(answer):
    """Like cited, and a pair of brackets may hold several numbers with
    commas between them. It is a citation only if every piece is a number."""
    numbers = []
    for part in answer.split("[")[1:]:
        if "]" not in part:
            continue
        pieces = part.split("]")[0].split(",")
        found = []
        for piece in pieces:
            if piece.strip().isdecimal():
                found.append(int(piece.strip()))
        if len(found) == len(pieces):
            numbers.extend(found)
    return numbers
# --- answer ends ---


if __name__ == "__main__":
    numbers = cited_lists(ANSWER)
    if numbers != [1, 2, 3, 5]:
        print(f"NOT OK: the answer cites 1, 2, 3, and 5; got {numbers}")
        print("Split what is inside the brackets at the commas, and keep the brackets in which every piece is a number.")
        sys.exit(1)
    if cited_lists("see [ 4 ,5 ] and [6,] and [7") != [4, 5]:
        print(f"NOT OK: spaces around a number are fine, an empty piece is not a number, and brackets have to close; got {cited_lists('see [ 4 ,5 ] and [6,] and [7')}")
        sys.exit(1)

    unknown = sorted(set(numbers) - set(SOURCES))
    print(f"the answer cites: {numbers}")
    print(f"the worked example finds only: {cited(ANSWER)}")
    print(f"citations that no passage in the prompt has: {unknown}")
    print("\nOK")
