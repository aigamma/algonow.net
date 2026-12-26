"""Worked example: keep the best checkpoints, not the latest ones.

Orbit's fine-tuning job saves a checkpoint after every evaluation, and
deletes old ones to save disk. The rule that shipped kept the three latest.
The evaluation loss fell until step 4000 and then rose again, as it does
when a model starts to overfit. By the end of the run the best checkpoint
had been deleted, and the model that went out was one of the last three.
This file keeps the checkpoints with the lowest evaluation loss, and the
latest one beside them, so that the run can still be resumed.

Input: the evaluation loss of ten checkpoints, inline.
Output: what is on disk after every save, as shipped and with the rule.
Run alone: python solution.py
"""

KEEP = 3            # how many of the best checkpoints the disk has room for

CHECKPOINTS = [
    {"step": 1000, "loss": 1.92},
    {"step": 2000, "loss": 1.41},
    {"step": 3000, "loss": 1.18},
    {"step": 4000, "loss": 1.07},
    {"step": 5000, "loss": 1.11},
    {"step": 6000, "loss": 1.16},
    {"step": 7000, "loss": 1.24},
    {"step": 8000, "loss": 1.31},
    {"step": 9000, "loss": 1.42},
    {"step": 10000, "loss": 1.55},
]


def kept_shipped(on_disk, keep):
    """What shipped: the steps of the `keep` latest checkpoints. `on_disk`
    is in the order in which the checkpoints were saved."""
    steps = []
    for checkpoint in on_disk[-keep:]:
        steps.append(checkpoint["step"])
    return steps


def kept(on_disk, keep):
    """The steps to leave on disk: the `keep` checkpoints with the lowest
    loss, the earlier one first when two losses are equal, and the latest
    checkpoint, for resuming. In the order of the steps."""
    if keep < 1:
        raise ValueError(f"keep is {keep}: there must be room for one checkpoint at least")
    best = sorted(on_disk, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]
    steps = set()
    for checkpoint in best:
        steps.add(checkpoint["step"])
    if on_disk:
        steps.add(on_disk[-1]["step"])
    return sorted(steps)


def run(checkpoints, keep, rule):
    """Save the checkpoints one after another, and after every save delete
    what `rule` does not keep. Returns the steps on disk after every save."""
    on_disk = []
    history = []
    for checkpoint in checkpoints:
        on_disk.append(checkpoint)
        steps = rule(on_disk, keep)
        staying = []
        for saved in on_disk:
            if saved["step"] in steps:
                staying.append(saved)
        on_disk = staying
        history.append(steps)
    return history


def lowest(checkpoints, steps):
    """The checkpoint with the lowest loss among those whose steps are given."""
    best = None
    for checkpoint in checkpoints:
        if checkpoint["step"] in steps and (best is None or checkpoint["loss"] < best["loss"]):
            best = checkpoint
    return best


def shown(steps):
    """Steps as text, with spaces between."""
    words = []
    for step in steps:
        words.append(str(step))
    return " ".join(words)


if __name__ == "__main__":
    old = run(CHECKPOINTS, KEEP, kept_shipped)
    new = run(CHECKPOINTS, KEEP, kept)
    print(f"{'after step':>10}{'loss':>7}   {'on disk as shipped':<22}{'on disk with the rule'}")
    for place, checkpoint in enumerate(CHECKPOINTS):
        print(f"{checkpoint['step']:>10}{checkpoint['loss']:>7.2f}   {shown(old[place]):<22}{shown(new[place])}")

    every = []
    for checkpoint in CHECKPOINTS:
        every.append(checkpoint["step"])
    best = lowest(CHECKPOINTS, every)
    was = lowest(CHECKPOINTS, old[-1])
    now = lowest(CHECKPOINTS, new[-1])
    print(f"\nthe lowest loss of the run: {best['loss']:.2f}, at step {best['step']}")
    print(f"the lowest loss left on disk: {was['loss']:.2f} as shipped (step {was['step']}), {now['loss']:.2f} with the rule (step {now['step']})")
    print(f"checkpoints on disk at the end: {len(old[-1])} as shipped, {len(new[-1])} with the rule")

    assert now == best, "the best checkpoint of the run is still on disk"
    assert was["loss"] > best["loss"], "as shipped it is gone"
    assert CHECKPOINTS[-1]["step"] in new[-1], "the latest checkpoint stays, for resuming"
    assert len(new[-1]) <= KEEP + 1
    print("\nOK")
