"""Answer to the practice variation: the questions that are answered
in some wordings and not in others. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

RESULTS = {    # a model, and for each of eight questions its marks in three wordings: 1 is right
    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 0), (1, 1, 1), (0, 0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],
    "B": [(1, 0, 0), (1, 1, 0), (1, 0, 1), (1, 1, 1), (1, 0, 0), (1, 0, 1), (1, 1, 0), (0, 1, 1)],
}


# --- answer begins ---
def depends(marks):
    """The numbers of the questions that are answered in some wordings
    and not in others, counted from 1: any wording is right, and not
    all of them are."""
    numbers = []
    for number, row in enumerate(marks, start=1):
        if any(row) and not all(row):
            numbers.append(number)
    return numbers
# --- answer ends ---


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
