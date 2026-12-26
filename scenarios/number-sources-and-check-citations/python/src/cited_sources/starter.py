"""Practice: change one behavior of the worked example.

The worked example finds a citation only when a pair of brackets holds one
number. Models also write [1, 2] for two sources at once. Write cited_lists:
a pair of brackets may hold several numbers with commas between them, and it
counts as a citation only if every piece in it is a number.

Hint: split what is inside the brackets at the commas. Go through the
pieces, strip the spaces from each, and collect as numbers the ones for
which isdecimal is true. If you collected as many numbers as there are
pieces, add them all to the result with extend.

Expected: the answer in this file cites 1, 2, 3, and 5, where the worked
example finds only 3 and 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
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


def cited_lists(answer):
    """Your change goes here. As shipped it is the cited of the worked
    example, which reads one number from a pair of brackets."""
    return cited(answer)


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
