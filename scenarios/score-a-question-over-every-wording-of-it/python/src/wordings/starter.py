"""Practice: change one behavior of the worked example.

A share says how much a model holds, and not which questions to look
at. The questions that are answered in some wordings and not in others
are the ones where the wording decides: a question that is right every
time is known, and one that is wrong every time is not known, whatever
the wording. As shipped, depends gives an empty list. Change it so that
it gives the numbers of the questions that are answered in some
wordings and not in others, counted from 1, in their order.

Expected:   B: 7 of 8 questions depend on the wording: 1, 2, 3, 5, 6, 7, 8
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

RESULTS = {    # a model, and for each of eight questions its marks in three wordings: 1 is right
    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 0), (1, 1, 1), (0, 0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],
    "B": [(1, 0, 0), (1, 1, 0), (1, 0, 1), (1, 1, 1), (1, 0, 0), (1, 0, 1), (1, 1, 0), (0, 1, 1)],
}


def depends(marks):
    """Your change goes here. As shipped: no question."""
    return []


if __name__ == "__main__":
    got = depends([(1, 1, 1), (1, 0, 1), (0, 0, 0), (0, 0, 1)])
    if got != [2, 4]:
        print(f"NOT OK: of four questions, the second and the fourth are answered in some "
              f"wordings and not in others, but depends gave {got} and not [2, 4]")
        sys.exit(1)
    got = depends([(1, 0), (1, 0), (1, 1)])
    if got != [1, 2]:
        print(f"NOT OK: two questions with the same marks, 1 and 0, gave {got}; "
              "they are two questions, the first and the second, so it is [1, 2]")
        sys.exit(1)
    for name, marks in RESULTS.items():
        found = depends(marks)
        words = []
        for number in found:
            words.append(str(number))
        print(f"{name}: {len(found)} of {len(marks)} questions depend on the wording: "
              f"{', '.join(words)}")
    print("OK")
