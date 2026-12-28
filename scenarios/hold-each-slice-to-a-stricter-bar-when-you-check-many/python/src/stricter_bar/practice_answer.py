"""Answer to the practice variation: the slices are flagged in turn, each
held to 5% divided by the number of slices that are still open.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

ALPHA = 0.05

SLICES = {
    "billing": (15, 2),
    "returns": (5, 6),
    "login": (12, 2),
    "shipping": (9, 3),
    "invoices": (7, 7),
    "account": (9, 2),
    "refunds": (4, 8),
    "other": (6, 5),
}


def chance(lost, won):
    """How likely at least this many losses are among the questions that
    changed, if a loss and a win were equally likely."""
    if lost < 0 or won < 0:
        raise ValueError("a count of questions cannot be negative")
    changed = lost + won
    ways = 0
    for losses in range(lost, changed + 1):
        ways += math.comb(changed, losses)
    return ways / 2 ** changed


def chances(slices):
    """The chance of each slice, by its name."""
    values = {}
    for name, (lost, won) in slices.items():
        values[name] = chance(lost, won)
    return values


# --- answer begins ---
def in_turn(values, alpha=ALPHA):
    """The slices that are flagged in turn, from the smallest chance on:
    each is held to alpha divided by the number of slices that are
    still open, and the first that is over its bar ends it."""
    names = []
    for name in sorted(values, key=values.get):
        if values[name] > alpha / (len(values) - len(names)):
            break
        names.append(name)
    return names
# --- answer ends ---


if __name__ == "__main__":
    values = chances(SLICES)
    got = in_turn(values)
    if sorted(got) != ["billing", "login"]:
        print(f"NOT OK: in_turn flags {got}; once billing is flagged, seven slices are open, "
              "so login is held to 0.05 / 7, and its chance of 0.0065 is under that")
        sys.exit(1)
    got = in_turn({"a": 0.001, "b": 0.03, "c": 0.035, "d": 0.04})
    if got != ["a"]:
        print(f"NOT OK: in_turn flags {got} of the chances 0.001, 0.03, 0.035 and 0.04; b is "
              "over its bar of 0.05 / 3, and that ends it: no slice after b is flagged")
        sys.exit(1)
    got = in_turn({"a": 0.014, "b": 0.5, "c": 0.6, "d": 0.7})
    if got != []:
        print(f"NOT OK: in_turn flags {got} of the chances 0.014, 0.5, 0.6 and 0.7; nothing "
              "is settled before the smallest, so it is held to 0.05 / 4, which is 0.0125")
        sys.exit(1)
    got = in_turn({"late": 0.03, "early": 0.001})
    if sorted(got) != ["early", "late"]:
        print(f"NOT OK: in_turn flags {got} of late with 0.03 and early with 0.001; take the "
              "smallest chance first, whatever the order of the dictionary: then both pass")
        sys.exit(1)
    got = in_turn({"a": 0.001, "b": 0.02, "c": 0.04})
    if sorted(got) != ["a", "b", "c"]:
        print(f"NOT OK: in_turn flags {got} of the chances 0.001, 0.02 and 0.04; the bar gets "
              "looser with every slice that is flagged, and the last is held to 0.05 / 1")
        sys.exit(1)
    turn = in_turn(values)
    names = sorted(values, key=values.get)
    print(f"{'slice':<10}{'chance':<8}{'its bar':<9}in turn")
    for place, name in enumerate(names[:len(turn) + 1]):
        bar = ALPHA / (len(names) - place)
        verdict = "flagged" if name in turn else "ends it"
        print(f"{name:<10}{values[name]:<8.4f}{bar:<9.5f}{verdict}")
    print(f"flagged in turn: {', '.join(names[:len(turn)])}")
    print("OK")
