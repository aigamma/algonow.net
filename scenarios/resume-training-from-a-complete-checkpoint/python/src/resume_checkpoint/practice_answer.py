"""Answer to the practice variation: load_with_rng rebuilds the random
generator from the state in the checkpoint, so that it goes on where it
stopped. Everything outside the marked region is the practice starter,
unchanged. Run alone: python practice_answer.py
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


# --- answer begins ---
def load_with_rng(text):
    """Read a checkpoint and rebuild the generator where it stopped. JSON
    has turned the tuples of its state into lists, so they are turned back."""
    saved = json.loads(text)
    version, numbers, last = saved["rng"]
    rng = random.Random()
    rng.setstate((version, tuple(numbers), last))
    state = {"w": saved["w"], "velocity": saved["velocity"], "step": saved["step"]}
    return state, rng
# --- answer ends ---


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
