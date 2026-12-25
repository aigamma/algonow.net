"""Practice: change one behavior of the worked example.

Real training draws random numbers on every step: which examples go into a
batch, which units are dropped. Here the noise of a step comes from a random
generator, and not from a list. A checkpoint that leaves the generator out
resumes with one that starts again from the seed, so the second half of the
run repeats the random numbers of the first. Write load_with_rng so that the
generator goes on where it stopped.

Hint: the checkpoint already holds rng.getstate() under "rng". That state is a
tuple of three things: a version number, a tuple of 625 numbers, and one more
value. JSON has no tuples, so after json.loads they are lists, and setstate
refuses a list. Take the three parts out, make a generator with
random.Random(), and call rng.setstate((version, tuple(numbers), last)).

Expected: the resumed run ends on the same number as the uninterrupted run,
to the last digit.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import json
import random
import sys

TARGET = 3.0            # the weight that fits the data
STEPS = 20
WARMUP = 4              # steps on which the learning rate climbs
PEAK = 0.24             # the learning rate at the top of the schedule
MOMENTUM = 0.7
CHECKPOINT_AT = 10      # a checkpoint is written after this many steps
SEED = 5


def learning_rate(step):
    """Climb to the peak over the warmup, then fall in a straight line."""
    if step < WARMUP:
        return PEAK * (step + 1) / WARMUP
    return PEAK * (STEPS - step) / (STEPS - WARMUP)


def train_noisy(state, rng, until):
    """The worked loop, with the noise of each step drawn from a generator."""
    for step in range(state["step"], until):
        gradient = 2 * (state["w"] - TARGET) + rng.uniform(-2, 2)
        state["velocity"] = MOMENTUM * state["velocity"] + gradient
        state["w"] -= learning_rate(step) * state["velocity"]
        state["step"] = step + 1


def save_with_rng(state, rng):
    """A checkpoint with the state of the generator in it."""
    return json.dumps({"w": state["w"], "velocity": state["velocity"], "step": state["step"], "rng": rng.getstate()})


def load_with_rng(text):
    """Your change goes here. As shipped the generator starts again from the
    seed; it should go on where the checkpoint says it stopped."""
    saved = json.loads(text)
    rng = random.Random(SEED)
    state = {"w": saved["w"], "velocity": saved["velocity"], "step": saved["step"]}
    return state, rng


if __name__ == "__main__":
    whole = {"w": 0.0, "velocity": 0.0, "step": 0}
    train_noisy(whole, random.Random(SEED), STEPS)

    first = {"w": 0.0, "velocity": 0.0, "step": 0}
    rng = random.Random(SEED)
    train_noisy(first, rng, CHECKPOINT_AT)
    checkpoint = save_with_rng(first, rng)          # and here the machine is lost

    resumed, restored = load_with_rng(checkpoint)
    if resumed != first:
        print(f"NOT OK: the training state has to come back as it was saved; got {resumed}")
        sys.exit(1)
    train_noisy(resumed, restored, STEPS)
    if resumed["w"] != whole["w"]:
        print(f"NOT OK: the resumed run ends at w = {resumed['w']:.4f} and the uninterrupted run at w = {whole['w']:.4f}")
        print("The generator has to go on where it stopped: rebuild its state from the checkpoint.")
        sys.exit(1)

    restarted = dict(first)
    train_noisy(restarted, random.Random(SEED), STEPS)
    print(f"with noise from a random generator, an uninterrupted run ends at w = {whole['w']:.4f}")
    print(f"resumed with the state of the generator: w = {resumed['w']:.4f}, the same number to the last digit")
    print(f"resumed with a generator started again from the seed: w = {restarted['w']:.4f}")
    print(f"the checkpoint is {len(checkpoint)} characters of text, nearly all of them the {len(json.loads(checkpoint)['rng'][1])} numbers of the generator")
    print("\nOK")
