"""Answer to the practice variation: kept_usable ranks only the checkpoints
whose loss is a number. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import math
import sys

KEEP = 2
NAN = float("nan")              # what a failed evaluation reports: not a number

RUN = [
    {"step": 1000, "loss": 1.20},
    {"step": 2000, "loss": 1.00},
    {"step": 3000, "loss": 1.10},
    {"step": 4000, "loss": NAN},
    {"step": 5000, "loss": 1.15},
]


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


def shown(steps):
    """Steps as text, with spaces between."""
    words = []
    for step in steps:
        words.append(str(step))
    return " ".join(words)


# --- answer begins ---
def kept_usable(on_disk, keep):
    """Like kept, and a checkpoint whose loss is not a number is never
    among the best. The latest checkpoint stays whatever its loss is."""
    if keep < 1:
        raise ValueError(f"keep is {keep}: there must be room for one checkpoint at least")
    usable = []
    for checkpoint in on_disk:
        if not math.isnan(checkpoint["loss"]):
            usable.append(checkpoint)
    best = sorted(usable, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]
    steps = set()
    for checkpoint in best:
        steps.add(checkpoint["step"])
    if on_disk:
        steps.add(on_disk[-1]["step"])
    return sorted(steps)
# --- answer ends ---


if __name__ == "__main__":
    roomy = kept_usable(RUN, 5)
    if 4000 in roomy:
        print(f"NOT OK: step 4000 has no loss to be ranked by, so even with room for five it is deleted, and the four others stay; got the steps: {shown(roomy)}")
        sys.exit(1)
    steps = kept_usable(RUN, KEEP)
    if steps != [2000, 3000, 5000]:
        print(f"NOT OK: with room for two, the lowest losses are at steps 2000 and 3000, and step 5000 is the latest; got the steps: {shown(steps)}")
        sys.exit(1)
    if roomy != [1000, 2000, 3000, 5000]:
        print(f"NOT OK: with room for five, the four checkpoints that have a loss stay; got the steps: {shown(roomy)}")
        sys.exit(1)
    history = []
    for count in range(1, len(RUN) + 1):
        history.append(shown(kept_usable(RUN[:count], 1)))
    if history != ["1000", "2000", "2000 3000", "2000 4000", "2000 5000"]:
        print(f"NOT OK: with room for one, the best checkpoint so far and the latest one stay after every save, also after the evaluation that failed: 1000, 2000, 2000 3000, 2000 4000, 2000 5000; got: {', '.join(history)}")
        sys.exit(1)

    print(f"{'step':>6}{'loss':>7}")
    for checkpoint in RUN:
        print(f"{checkpoint['step']:>6}{checkpoint['loss']:>7.2f}")
    print(f"\nnan is below 1.00: {NAN < 1.00}, above 1.00: {NAN > 1.00}, equal to itself: {NAN == NAN}")
    print(f"on disk with room for two:   {shown(steps)}")
    print(f"on disk with room for five:  {shown(roomy)}")
    print("\nOK")
