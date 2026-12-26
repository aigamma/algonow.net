"""Worked example: the configurations that no other one beats on accuracy and cost.

Orbit evaluated eight configurations of its support assistant. Each has an
accuracy on the evaluation set and a cost for a thousand requests. The
report that shipped listed them by accuracy, and the team took the first
one: 0.4 points above the next, at more than three times its cost. Two of
the eight were worse than another one on both counts, and nobody saw it.
This file keeps the configurations that no other one beats on both counts,
and picks the cheapest of them that is accurate enough.

Input: eight configurations with their accuracy and cost, inline.
Output: which of them are on the front, and the two choices.
Run alone: python solution.py
"""

TARGET = 85.0           # the accuracy that the assistant needs, in percent

CONFIGS = [
    {"name": "small", "accuracy": 71.0, "cost": 0.40},
    {"name": "small-rag", "accuracy": 78.5, "cost": 0.55},
    {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.90},
    {"name": "medium", "accuracy": 80.5, "cost": 1.60},
    {"name": "medium-rag", "accuracy": 86.0, "cost": 1.90},
    {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.60},
    {"name": "large", "accuracy": 84.0, "cost": 5.20},
    {"name": "large-rag", "accuracy": 86.4, "cost": 6.10},
]


def best_shipped(configs):
    """What shipped: the most accurate configuration, whatever it costs."""
    best = configs[0]
    for config in configs:
        if config["accuracy"] > best["accuracy"]:
            best = config
    return best


def beats(one, other):
    """True when `one` is at least as accurate as `other` and costs at
    most as much, and is better on one of the two."""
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


def cheapest_reaching(configs, target):
    """The cheapest configuration on the front whose accuracy is `target`
    or more, or None when none reaches it."""
    for config in front(configs):
        if config["accuracy"] >= target:
            return config
    return None


if __name__ == "__main__":
    print(f"{'configuration':<15}{'accuracy':>9}{'cost':>7}   on the front")
    for config in CONFIGS:
        winner = beaten_by(config, CONFIGS)
        if winner is None:
            verdict = "yes"
        else:
            verdict = f"no: {winner['name']} is better on both counts"
        print(f"{config['name']:<15}{config['accuracy']:>9.1f}{config['cost']:>7.2f}   {verdict}")

    old = best_shipped(CONFIGS)
    new = cheapest_reaching(CONFIGS, TARGET)
    print(f"\nas shipped, the most accurate one: {old['name']}, {old['accuracy']:.1f} at {old['cost']:.2f}")
    print(f"the cheapest one on the front with {TARGET:.1f} or more: {new['name']}, {new['accuracy']:.1f} at {new['cost']:.2f}")
    print(f"that is {old['accuracy'] - new['accuracy']:.1f} points less, for {old['cost'] - new['cost']:.2f} less a thousand requests")

    assert len(front(CONFIGS)) == 6, "two of the eight are beaten on both counts"
    assert old in front(CONFIGS) and new in front(CONFIGS), "both choices are on the front: they differ in what they ask of it"
    assert new["accuracy"] >= TARGET and new["cost"] < old["cost"]
    print("\nOK")
