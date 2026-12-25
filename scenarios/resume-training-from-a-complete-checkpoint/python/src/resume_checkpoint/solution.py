"""Worked example: resume a fine-tune from a complete checkpoint.

Orbit's fine-tune lost its machine after step 10 of 20 and restarted from
its last checkpoint, which was read for its weights alone. The loop counted
from step 0 again: the learning-rate schedule warmed up a second time, the
momentum was gone, and the first ten batches were trained on twice. The run
ended somewhere else than an uninterrupted run. This file puts everything the
loop needs into the checkpoint, the weight, the velocity, and the step, and
the resumed run ends on exactly the same number.

Input: the settings of a 20-step run on one weight, inline, and how far the
gradient of each step's batch is off.
Output: where an uninterrupted run ends, where what shipped ends, and where a
run resumed from a complete checkpoint ends.
Run alone: python solution.py
"""
import json

TARGET = 3.0            # the weight that fits the data
STEPS = 20
WARMUP = 4              # steps on which the learning rate climbs
PEAK = 0.24             # the learning rate at the top of the schedule
MOMENTUM = 0.7
CHECKPOINT_AT = 10      # a checkpoint is written after this many steps
# Every step trains on another batch, and the gradient of a batch is a little
# off. This is how far, for each of the twenty batches.
BATCH_NOISE = [0.2, 1.0, 1.0, 1.5, -0.9, 1.9, 0.3, 1.0, 1.0, 1.7,
               -0.9, -0.5, 0.9, 0.3, 1.0, -0.5, 1.8, -2.0, 0.9, -0.5]


def learning_rate(step):
    """Climb to the peak over the warmup, then fall in a straight line."""
    if step < WARMUP:
        return PEAK * (step + 1) / WARMUP
    return PEAK * (STEPS - step) / (STEPS - WARMUP)


def train(state, until):
    """Run the steps from state["step"] up to `until`. The state is changed
    in place, and the weight after each step is returned."""
    weights = []
    for step in range(state["step"], until):
        gradient = 2 * (state["w"] - TARGET) + BATCH_NOISE[step]
        state["velocity"] = MOMENTUM * state["velocity"] + gradient
        state["w"] -= learning_rate(step) * state["velocity"]
        state["step"] = step + 1
        weights.append(state["w"])
    return weights


def save(state):
    """A checkpoint: everything the loop needs to go on, as text."""
    return json.dumps(state)


def load(text):
    """Read a checkpoint, and refuse one that the loop cannot go on from."""
    state = json.loads(text)
    for name in ("w", "velocity", "step"):
        if name not in state:
            raise ValueError(f"the checkpoint has no {name}")
    return state


def load_weights_only(text):
    """What shipped: take the weight, and start everything else again."""
    return {"w": json.loads(text)["w"], "velocity": 0.0, "step": 0}


if __name__ == "__main__":
    whole = {"w": 0.0, "velocity": 0.0, "step": 0}
    train(whole, STEPS)

    first = {"w": 0.0, "velocity": 0.0, "step": 0}
    train(first, CHECKPOINT_AT)
    checkpoint = save(first)                    # and here the machine is lost

    shipped = load_weights_only(checkpoint)
    train(shipped, STEPS - CHECKPOINT_AT)       # the steps that were left, counted from 0 again
    resumed = load(checkpoint)
    train(resumed, STEPS)

    print(f"{STEPS} steps on one weight; a checkpoint is written after step {CHECKPOINT_AT}, and then the machine is lost")
    print(f"an uninterrupted run ends at w = {whole['w']:.4f}\n")
    print("what shipped, a checkpoint that is read for its weight alone:")
    print(f"  it resumes at step 0, with a learning rate of {learning_rate(0):.3f} where {learning_rate(CHECKPOINT_AT):.3f} was due, and no momentum")
    print(f"  it trains on batches 0 to {STEPS - CHECKPOINT_AT - 1} a second time, and never sees batches {CHECKPOINT_AT} to {STEPS - 1}")
    print(f"  it ends at w = {shipped['w']:.4f}, which is {abs(shipped['w'] - whole['w']):.4f} away from the uninterrupted run\n")
    print("with the step and the velocity read back:")
    print(f"  it resumes at step {first['step']}, with a learning rate of {learning_rate(first['step']):.3f} and a velocity of {first['velocity']:.4f}")
    print(f"  it ends at w = {resumed['w']:.4f}, the same number as the uninterrupted run, to the last digit")

    assert resumed == whole, "a run resumed from a complete checkpoint is the uninterrupted run"
    assert abs(shipped["w"] - whole["w"]) > 0.5, "what shipped ends somewhere else"
    assert json.loads(checkpoint) == first, "the text holds the state exactly"
    print("\nOK")
