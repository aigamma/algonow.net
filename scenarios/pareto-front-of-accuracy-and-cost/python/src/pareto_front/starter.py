"""Practice: change one behavior of the worked example.

A third count joins accuracy and cost: the seconds that a reply takes.
Change beats: one configuration beats another when it is at least as
accurate, costs at most as much, and takes at most as long, and is better
on one of the three. The other functions call beats, so the front follows.

Hint: add the seconds to both lines of the function. In the first line a
configuration is no worse when its seconds are less than or equal to the
other one's; in the second it is better when they are less.

Expected: seven of the eight configurations are on the front, large among
them: it is faster than every configuration that is as accurate.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

CONFIGS = [
    {"name": "small", "accuracy": 71.0, "cost": 0.40, "seconds": 0.4},
    {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6},
    {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.90, "seconds": 0.9},
    {"name": "medium", "accuracy": 80.5, "cost": 1.60, "seconds": 0.7},
    {"name": "medium-rag", "accuracy": 86.0, "cost": 1.90, "seconds": 1.0},
    {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.60, "seconds": 1.5},
    {"name": "large", "accuracy": 84.0, "cost": 5.20, "seconds": 0.8},
    {"name": "large-rag", "accuracy": 86.4, "cost": 6.10, "seconds": 1.2},
]


def beats(one, other):
    """Your change goes here. As shipped the seconds are not looked at."""
    no_worse = one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"]
    better = one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"]
    return no_worse and better


def beaten_by(config, configs):
    """The cheapest configuration that beats `config`, the most accurate
    one of two that cost the same; None when nothing beats it."""
    winner = None
    for other in configs:
        if not beats(other, config):
            continue
        if winner is None or (other["cost"], -other["accuracy"]) < (winner["cost"], -winner["accuracy"]):
            winner = other
    return winner


def front(configs):
    """The configurations that no other one beats, cheapest first."""
    kept = []
    for config in configs:
        if beaten_by(config, configs) is None:
            kept.append(config)
    return sorted(kept, key=lambda config: (config["cost"], config["name"]))


def names(configs):
    """The names of some configurations as text, with spaces between."""
    words = []
    for config in configs:
        words.append(config["name"])
    return " ".join(words)


if __name__ == "__main__":
    kept = front(CONFIGS)
    if "large" not in names(kept).split():
        print(f"NOT OK: large takes 0.8 seconds, less than every configuration that is as accurate, so nothing beats it on all three; on the front: {names(kept)}")
        sys.exit(1)
    if names(kept) != "small small-rag small-rag-8k medium medium-rag large large-rag":
        print(f"NOT OK: seven are on the front, and medium-rag-8k is not: medium-rag is better on all three; on the front: {names(kept)}")
        sys.exit(1)
    twin = {"name": "twin", "accuracy": 86.0, "cost": 1.90, "seconds": 1.0}
    slow = {"name": "slow", "accuracy": 86.0, "cost": 1.90, "seconds": 1.4}
    if not beats(twin, slow) or beats(slow, twin):
        print("NOT OK: equal in accuracy and cost, the one that takes 1.0 seconds beats the one that takes 1.4, and not the other way round")
        sys.exit(1)

    print(f"{'configuration':<15}{'accuracy':>9}{'cost':>7}{'seconds':>9}   on the front")
    for config in CONFIGS:
        winner = beaten_by(config, CONFIGS)
        if winner is None:
            verdict = "yes"
        else:
            verdict = f"no: {winner['name']} is no worse on all three, and better on one"
        print(f"{config['name']:<15}{config['accuracy']:>9.1f}{config['cost']:>7.2f}{config['seconds']:>9.1f}   {verdict}")
    print(f"\n{len(kept)} of {len(CONFIGS)} configurations are on the front with the seconds counted")
    print("\nOK")
