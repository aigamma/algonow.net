"""Halve the field at each rung of a search.

Orbit searches the learning rate of a fine-tune over eight settings. A
run to the end takes 8 epochs, and eight of them take 64. So the search
that shipped ran every setting for 1 epoch, and let the one with the
lowest loss run on alone: 15 epochs. The setting that leads after 1
epoch is the one with the fastest start. Here it ended third: two
settings that started more slowly passed it later.

The rule: after 1 epoch the better half of the field goes on, and the
rest stops. After 2 epochs the better half of those goes on, and after 4
again. No rung costs more than the first, and a setting is ranked
several times, later each time, before it wins.

The table stands in for the training: it holds the loss that each trial
reports after each epoch, and a search reads only what it pays for.

Run alone: python solution.py
"""
EPOCHS = 8  # a full run

# trial: the loss after epochs 1 to 8. Trial 1 has the lowest learning
# rate of the search, and trial 8 the highest.
LOSSES = {
    1: [0.911, 0.834, 0.753, 0.736, 0.703, 0.690, 0.667, 0.654],
    2: [0.817, 0.746, 0.680, 0.648, 0.629, 0.581, 0.571, 0.550],
    3: [0.712, 0.631, 0.565, 0.532, 0.516, 0.492, 0.472, 0.457],
    4: [0.610, 0.538, 0.494, 0.475, 0.429, 0.419, 0.400, 0.393],
    5: [0.542, 0.471, 0.429, 0.403, 0.376, 0.361, 0.356, 0.351],
    6: [0.456, 0.404, 0.376, 0.350, 0.353, 0.329, 0.335, 0.345],
    7: [0.448, 0.385, 0.388, 0.375, 0.393, 0.361, 0.376, 0.379],
    8: [0.472, 0.452, 0.441, 0.447, 0.460, 0.456, 0.439, 0.446],
}


def ranked(losses, field, epoch):
    """The trials of a field in the order of their loss after an epoch,
    the lowest first. Two trials with the same loss stay in the order of
    their numbers."""
    pairs = []
    for trial in field:
        pairs.append((losses[trial][epoch - 1], trial))
    pairs.sort()
    order = []
    for loss, trial in pairs:
        order.append(trial)
    return order


def first_epoch(losses, last=EPOCHS):
    """As shipped: every trial runs 1 epoch, and the leader alone runs to
    the end. Gives the winner, the epochs paid for, and the rungs: at
    which epoch which trials were ranked."""
    order = ranked(losses, list(losses), 1)
    rungs = [(1, order), (last, order[:1])]
    return order[0], len(order) + last - 1, rungs


def halving(losses, first=1, last=EPOCHS):
    """The rule: at each rung the better half of the field goes on, for
    twice as long. Gives the winner, the epochs paid for, and the rungs."""
    if not 1 <= first <= last:
        raise ValueError("the first rung lies between epoch 1 and the last epoch")
    field = list(losses)
    paid = 0  # the epoch up to which the field is trained
    spent = 0
    rungs = []
    epoch = first
    while True:
        spent += len(field) * (epoch - paid)
        paid = epoch
        field = ranked(losses, field, epoch)
        rungs.append((epoch, field))
        if epoch == last:
            return field[0], spent, rungs
        field = field[:max(1, len(field) // 2)]
        epoch = min(2 * epoch, last)


def stops(rungs):
    """For each trial the epoch after which it stopped: the last rung at
    which it was ranked."""
    reached = {}
    for epoch, field in rungs:
        for trial in field:
            reached[trial] = epoch
    return reached


def told(reached, trial, winner):
    """One trial of a search in words."""
    if trial == winner:
        return "the winner"
    return f"stopped after {reached[trial]}"


if __name__ == "__main__":
    kept = repr(LOSSES)
    shipped, cost_shipped, rungs_shipped = first_epoch(LOSSES)
    winner, cost, rungs = halving(LOSSES)
    best = ranked(LOSSES, list(LOSSES), EPOCHS)
    was, now = stops(rungs_shipped), stops(rungs)

    print(f"{len(LOSSES)} trials: the loss of each after an epoch, and how far a search "
          "lets it run")
    head = f"{'trial':>5}"
    for epoch, field in rungs:
        head += f"{epoch:>7}"
    print(f"{head}   {'as shipped':<17}with the rule")
    for trial in LOSSES:
        line = f"{trial:>5}"
        for epoch, field in rungs:
            line += f"{LOSSES[trial][epoch - 1]:>7.3f}"
        print(f"{line}   {told(was, trial, shipped):<17}{told(now, trial, winner)}")
    print()
    print(f"as shipped: {cost_shipped} epochs, and the winner is trial {shipped}, "
          f"which ends at {LOSSES[shipped][-1]:.3f}")
    print(f"with the rule: {cost} epochs, and the winner is trial {winner}, "
          f"which ends at {LOSSES[winner][-1]:.3f}")
    print(f"every trial to the end: {len(LOSSES) * EPOCHS} epochs, and the lowest loss "
          f"is {LOSSES[best[0]][-1]:.3f}, of trial {best[0]}")

    assert (shipped, cost_shipped) == (7, 15), "the leader after 1 epoch, for 15 epochs"
    assert (winner, cost) == (6, 20), "the winner of four rungs, for 20 epochs"
    assert cost_shipped == sum(was.values()), "the epochs paid for are the epochs run"
    assert cost == sum(now.values()), "the epochs paid for are the epochs run"
    assert LOSSES[winner][-1] < LOSSES[shipped][-1], "on this table the rule ends lower"
    assert best[1] == 5 and now[5] == 2, "the second best at the end stopped after 2 epochs"
    assert repr(LOSSES) == kept, "the input is as it was"
    print("OK")
