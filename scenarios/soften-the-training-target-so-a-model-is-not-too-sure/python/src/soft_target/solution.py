"""Soften the training target, so that a model is not trained to be too sure.

Orbit fine-tuned the classifier that routes support tickets to four
queues, and let the run go on for as long as the training loss fell. The
model came out far surer than it was right, and a rule that trusts a
sure answer sent tickets to the wrong queue. As shipped, the target of a
ticket is all on its label. Against that target the loss falls for as
long as the model grows surer, so training has no place to stop.

The rule: leave a little of the target for all the classes. With a soft
share of 0.1 and four classes the label gets 0.925 and each other class
0.025. Against that target the loss is lowest when the model says 0.925,
and it rises when the model grows surer than that.

Run alone: python solution.py
"""
import math

CLASSES = ["billing", "shipping", "account", "other"]
SOFT = 0.1                          # the share of a target that is spread over all classes
SURE = (0.70, 0.85, 0.925, 0.98, 0.999)
STEPS = (3, 30, 300, 3000)
RATE = 0.5                          # the size of a training step


def softmax(scores):
    """Scores into shares that add up to one: what the model says."""
    top = max(scores)
    raised = []
    for score in scores:
        raised.append(math.exp(score - top))
    total = sum(raised)
    said = []
    for value in raised:
        said.append(value / total)
    return said


def target(label, classes, soft=0.0):
    """What the model is trained to say for one example: all on the
    label as shipped, and with a soft share spread over all classes."""
    if not 0 <= label < classes:
        raise ValueError(f"label {label} is none of {classes} classes")
    if not 0 <= soft <= 1:
        raise ValueError(f"a soft share of {soft} is no share")
    wanted = [soft / classes] * classes
    wanted[label] += 1 - soft
    return wanted


def loss(said, wanted):
    """Cross entropy: the loss of saying one thing where another is
    wanted. A class that is not wanted at all adds nothing."""
    total = 0.0
    for share, want in zip(said, wanted, strict=True):
        if want > 0:
            total -= want * math.log(share)
    return total


def saying(sure, label, classes):
    """A model that puts a share of sure on the label and the rest
    evenly on the other classes."""
    said = [(1 - sure) / (classes - 1)] * classes
    said[label] = sure
    return said


def trained(wanted, steps, rate=RATE):
    """The scores of one example after so many steps of training, from
    scores of zero: each score moves by what the model says less what
    is wanted."""
    scores = [0.0] * len(wanted)
    for _ in range(steps):
        said = softmax(scores)
        for place, want in enumerate(wanted):
            scores[place] -= rate * (said[place] - want)
    return scores


if __name__ == "__main__":
    hard = target(0, len(CLASSES))
    soft = target(0, len(CLASSES), SOFT)
    for name, wanted in (("as shipped", hard), ("softened", soft)):
        parts = []
        for kind, want in zip(CLASSES, wanted):
            parts.append(f"{kind} {want:.3f}")
        print(f"the target of a billing ticket, {name + ':':<11} {', '.join(parts)}")
    print()
    print(f"{'sure of the label':<19}{'loss as shipped':>15}{'loss, softened':>16}")
    lowest = SURE[0]
    for sure in SURE:
        said = saying(sure, 0, len(CLASSES))
        print(f"{sure:<19.1%}{loss(said, hard):>15.4f}{loss(said, soft):>16.4f}")
        if loss(said, soft) < loss(saying(lowest, 0, len(CLASSES)), soft):
            lowest = sure
    print()
    print(f"{'steps of training':<19}{'sure as shipped':>15}{'sure, softened':>16}")
    for steps in STEPS:
        old = softmax(trained(hard, steps))[0]
        new = softmax(trained(soft, steps))[0]
        print(f"{steps:<19}{old:>15.2%}{new:>16.2%}")
    print()
    print(f"as shipped the loss falls as far as the table goes; softened, it is lowest at "
          f"{lowest:.1%}")
    print(f"after {STEPS[-1]} steps the model is {old:.2%} sure as shipped, and {new:.2%} softened")

    assert lowest == 0.925 and abs(soft[0] - lowest) < 1e-12, "the lowest loss is at the target"
    assert abs(sum(soft) - 1) < 1e-12 and sum(hard) == 1, "a target adds up to one"
    assert abs(sum(softmax([2.0, -1.0, 0.5])) - 1) < 1e-12, "what a model says adds up to one"
    assert softmax([1000.0, 1001.0])[1] > 0.73, "large scores are no trouble"
    assert loss(soft, soft) < loss(saying(0.9, 0, 4), soft), "saying the target costs least"
    assert abs(new - soft[0]) < 1e-9 < 1 - old, "softened, training comes to rest at the target"
    print("OK")
