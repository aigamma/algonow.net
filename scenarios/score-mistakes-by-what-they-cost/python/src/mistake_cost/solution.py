"""Worked example: score mistakes by what they cost.

Orbit routes every ticket to one of three queues: outage, billing, or
question. Two models were compared on 20 tickets. Model A was right for
18 and model B for 17, so A shipped. But both mistakes of A are outages
that it filed as questions, where they wait an hour. The mistakes of B
are small ones: a question that is filed as an outage costs an engineer
fifteen minutes. This file counts every kind of mistake, gives each kind its
cost, and compares the models by what their mistakes cost.

Input: the true queue of 20 tickets, the queue that each model chose,
and the cost of each kind of mistake in minutes, inline.
Output: for each model its right answers, its table of true and chosen
queues, and the cost of its mistakes; then the model that each way to
compare picks.
Run alone: python solution.py
"""

QUEUES = ["outage", "billing", "question"]

# What a mistake costs, in minutes that somebody waits or loses:
# (the true queue, the queue that the model chose).
COST = {
    ("outage", "billing"): 60,
    ("outage", "question"): 60,
    ("billing", "outage"): 15,
    ("billing", "question"): 10,
    ("question", "outage"): 15,
    ("question", "billing"): 5,
}

TRUTH = ["outage", "question", "billing", "question", "outage", "billing", "question", "question", "billing", "outage",
         "question", "billing", "outage", "question", "billing", "question", "outage", "billing", "question", "outage"]

MODELS = {
    "A": ["outage", "question", "billing", "question", "question", "billing", "question", "question", "billing", "outage",
          "question", "billing", "outage", "question", "billing", "question", "question", "billing", "question", "outage"],
    "B": ["outage", "question", "billing", "outage", "outage", "billing", "question", "question", "question", "outage",
          "question", "billing", "outage", "question", "billing", "outage", "outage", "billing", "question", "outage"],
}


def right(truth, chosen):
    """How many tickets got the queue they belong to."""
    count = 0
    for true, queue in zip(truth, chosen):
        if true == queue:
            count += 1
    return count


def confusion(truth, chosen):
    """How often each pair occurs: (the true queue, the chosen queue)."""
    counts = {}
    for pair in zip(truth, chosen):
        counts[pair] = counts.get(pair, 0) + 1
    return counts


def total_cost(counts, cost):
    """What the mistakes cost: for every pair of two different queues,
    its count times its cost. A mistake that has no cost in the table is
    an error, and not a mistake for free."""
    total = 0
    for (true, queue), count in counts.items():
        if true != queue:
            total += count * cost[(true, queue)]
    return total


def by_accuracy(truth, models):
    """What shipped: the model with the most right answers."""
    return max(models, key=lambda name: right(truth, models[name]))


def by_cost(truth, models, cost):
    """The model whose mistakes cost the least."""
    return min(models, key=lambda name: total_cost(confusion(truth, models[name]), cost))


if __name__ == "__main__":
    print(f"{len(TRUTH)} tickets, {len(QUEUES)} queues, {len(MODELS)} models")

    costs = {}
    for name in MODELS:
        chosen = MODELS[name]
        counts = confusion(TRUTH, chosen)
        costs[name] = total_cost(counts, COST)
        correct = right(TRUTH, chosen)
        print(f"\nmodel {name}: {correct} of {len(TRUTH)} right, {correct / len(TRUTH):.0%}")
        header = f"{'true, and chosen:':<19}"
        for queue in QUEUES:
            header += f"{queue:<10}"
        print(header.rstrip())
        for true in QUEUES:
            line = f"{true:<19}"
            for queue in QUEUES:
                line += f"{counts.get((true, queue), 0):<10}"
            print(line.rstrip())
        print(f"mistakes: {len(TRUTH) - correct}, and they cost {costs[name]} minutes")

    shipped = by_accuracy(TRUTH, MODELS)
    cheapest = by_cost(TRUTH, MODELS, COST)
    print(f"\nas shipped, by right answers: model {shipped}")
    print(f"by the cost of the mistakes: model {cheapest}, with {costs[cheapest]} minutes against {costs[shipped]}")

    assert shipped == "A" and cheapest == "B", "the model with more right answers has the dearer mistakes"
    assert confusion(TRUTH, MODELS["A"])[("outage", "question")] == 2, "model A files two outages as questions"
    assert total_cost(confusion(TRUTH, TRUTH), COST) == 0, "no mistakes, no cost"
    assert sum(confusion(TRUTH, MODELS["B"]).values()) == len(TRUTH), "every ticket is in the table once"
    print("\nOK")
