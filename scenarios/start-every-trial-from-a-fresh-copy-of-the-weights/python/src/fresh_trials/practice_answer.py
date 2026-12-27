"""Answer to the practice variation: a copy of a list of lists that shares
nothing with the list it was made from. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

START = [[0.5, -0.5], [1.0]]      # the weights of two layers: a list of two lists


def trial(weights, rate):
    """A stand-in for training, in place: every number moves by the rate."""
    for layer in weights:
        for place in range(len(layer)):
            layer[place] -= rate


# --- answer begins ---
def fresh(start):
    """A copy of the weights that shares nothing with them: a new outer
    list, and in it a new list for every layer."""
    mine = []
    for layer in start:
        mine.append(list(layer))
    return mine
# --- answer ends ---


if __name__ == "__main__":
    start = [[0.5, -0.5], [1.0]]
    mine = fresh(start)
    if mine != start:
        print(f"NOT OK: a fresh copy has the numbers of the start; got {mine}")
        sys.exit(1)
    mine.append([9.0])
    if len(start) != 2:
        print(f"NOT OK: a layer added to the copy is not added to the start; the start now has "
              f"{len(start)} layers")
        sys.exit(1)
    mine = fresh(start)
    mine[0][0] = 9.0
    if start[0][0] != 0.5:
        print(f"NOT OK: a number changed in the first layer of the copy stays as it was in the "
              f"start; the start is now {start}")
        sys.exit(1)
    mine = fresh(start)
    mine[1][0] = 9.0
    if start[1][0] != 1.0:
        print(f"NOT OK: a number changed in the last layer of the copy stays as it was in the "
              f"start; the start is now {start}")
        sys.exit(1)

    weights = fresh(START)
    trial(weights, 0.1)
    print(f"after a trial on a fresh copy, the weights are {weights}")
    print(f"after a trial on a fresh copy, the start is still {START}")
    print("OK")
