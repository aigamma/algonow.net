"""Hold each slice to a stricter bar when you check many slices.

Orbit compares a new model with the old one on a test set that is cut
into eight slices, one for each kind of ticket. For every slice the
release gate asks how likely so many losses would be if nothing had
changed, and it flags the slice when that chance is at most 5%. With
eight such checks, a release that changes nothing gets a flag far more
often than one time in twenty.

The rule: the 5% is for all the checks together, so each slice is held
to 5% divided by the number of slices.

Run alone: python solution.py
"""
import math

ALPHA = 0.05

# For each slice: how many questions only the old model got right (lost)
# and how many only the new model got right (won).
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
    changed, if a loss and a win were equally likely: a coin that is
    tossed once for each changed question."""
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


def flagged(values, bar):
    """The slices whose chance is at most the bar, the smallest first."""
    names = []
    for name in sorted(values, key=values.get):
        if values[name] <= bar:
            names.append(name)
    return names


def each_alone(values, alpha=ALPHA):
    """As shipped: every slice is held to alpha by itself."""
    return flagged(values, alpha)


def all_together(values, alpha=ALPHA):
    """The rule: alpha is for all the checks together, so each slice is
    held to alpha divided by the number of slices."""
    if not values:
        return []
    return flagged(values, alpha / len(values))


if __name__ == "__main__":
    kept = repr(SLICES)
    values = chances(SLICES)
    before, after = each_alone(values), all_together(values)
    print(f"{'slice':<10}{'lost':>4}{'won':>5}  {'chance':<8}{'5% each':<9}5% in all")
    for name in sorted(values, key=values.get):
        lost, won = SLICES[name]
        old = "flagged" if name in before else "-"
        new = "flagged" if name in after else "-"
        print(f"{name:<10}{lost:>4}{won:>5}  {values[name]:<8.4f}{old:<9}{new}")
    print()
    count = len(values)
    bar = ALPHA / count
    print(f"as shipped {len(before)} of {count} slices are flagged, each held to {ALPHA}")
    print(f"with the rule {len(after)} of {count}, each held to {ALPHA} / {count} = {bar}")

    assert before == ["billing", "login", "account"], "three are under 5% by themselves"
    assert after == ["billing"], "one is under 5% divided by eight"
    assert chance(3, 0) == 0.125, "three losses in three tosses: one way in eight"
    assert chance(1, 1) == 0.75, "at least one loss in two tosses: three ways in four"
    assert chance(0, 3) == 1.0 and chance(0, 0) == 1.0, "no loss at all is never a surprise"
    assert chance(9, 3) + chance(4, 8) == 1.0, "at least nine losses, or at most three"
    assert each_alone({"only": 0.05}) == ["only"], "a chance that is the bar is flagged"
    assert all_together({}) == [], "no slice, no flag"
    assert repr(SLICES) == kept, "the input is as it was"
    print("OK")
