"""Weigh a label by one over the chance it was picked.

Orbit distills a small router, the student, from its large assistant,
the teacher. A label of the teacher costs a call, so only some prompts
are sent to it: every prompt on which the student is unsure, and a part
of the others, since the unsure ones teach the student most. Then the
team asked how often the student agrees with the teacher, and counted
on the labeled prompts: 6 of 11. But the labeled prompts are not the
traffic. The hard ones are all there, and of the easy ones about one in
four.

The rule: a prompt is picked with a chance that is written down beside
its label. In any count that is meant for all the traffic, a labeled
prompt counts for one over that chance: a prompt picked with a chance of
one in four stands for four prompts like it.

The last column of the table, whether the student agrees, is known for
every prompt here, since the table is made up. A real run knows it for
the picked prompts only.

Run alone: python solution.py
"""
import random

SEED = 1  # the draw of the day

PROMPTS = [    # id, the margin of the student, whether it agrees with the teacher
    (1, 0.03, False), (2, 0.08, False), (3, 0.12, True), (4, 0.17, False),
    (5, 0.22, True), (6, 0.27, False), (7, 0.31, True), (8, 0.36, True),
    (9, 0.42, False), (10, 0.47, True), (11, 0.52, True), (12, 0.58, True),
    (13, 0.63, True), (14, 0.67, True), (15, 0.72, False), (16, 0.76, True),
    (17, 0.81, True), (18, 0.86, True), (19, 0.91, True), (20, 0.96, True),
]


def chance_of(margin):
    """The chance that a prompt is sent to the teacher: the smaller the
    margin of the student, the higher. No chance is zero."""
    if margin < 0.2:
        return 1.0
    if margin < 0.5:
        return 0.5
    return 0.25


def picked(prompts, rng):
    """Picks each prompt with its chance. Gives the picked prompts, each
    with the chance it was picked with."""
    labeled = []
    for number, margin, agrees in prompts:
        chance = chance_of(margin)
        if rng.random() < chance:
            labeled.append((number, margin, chance, agrees))
    return labeled


def plain(rows):
    """As shipped: on how many of the rows the student agrees, and how
    many rows there are. Every row counts for one. The last part of a
    row says whether the student agrees."""
    agreed = 0
    for row in rows:
        if row[-1]:
            agreed += 1
    return agreed, len(rows)


def weighted(labeled):
    """The rule: a labeled prompt counts for one over the chance it was
    picked with. Gives the weight of the prompts on which the student
    agrees, and the weight of all of them."""
    agreed, total = 0.0, 0.0
    for number, margin, chance, agrees in labeled:
        if not 0 < chance <= 1:
            raise ValueError(f"prompt {number} has a chance of {chance}")
        total += 1 / chance
        if agrees:
            agreed += 1 / chance
    return agreed, total


def share(part, whole):
    """A part of a whole in percent, as it is printed."""
    return f"{100 * part / whole:.1f}%"


if __name__ == "__main__":
    kept = repr(PROMPTS)
    labeled = picked(PROMPTS, random.Random(SEED))

    print(f"{len(PROMPTS)} prompts, of which {len(labeled)} were sent to the teacher")
    print(f"{'id':>3}  {'margin':>6}  {'chance':>6}  {'weight':>6}  agrees")
    for number, margin, chance, agrees in labeled:
        word = "yes" if agrees else "no"
        print(f"{number:>3}  {margin:>6.2f}  {chance:>6.2f}  {1 / chance:>6.1f}  {word}")
    print()
    agreed, size = plain(labeled)
    print(f"as shipped: the student agrees on {agreed} of {size} labeled prompts, "
          f"{share(agreed, size)}")
    heavy, total = weighted(labeled)
    print(f"with the rule: on {heavy:.1f} of {total:.1f} by weight, {share(heavy, total)}")
    truth, traffic = plain(PROMPTS)
    print(f"on all {traffic} prompts, which only a made-up table knows: "
          f"{truth} of {traffic}, {share(truth, traffic)}")

    assert (agreed, size) == (6, 11), "six of the eleven labeled prompts"
    assert (heavy, total) == (17.0, 24.0), "four prompts count for 1, four for 2 and three for 4"
    assert (truth, traffic) == (14, 20), "fourteen of all twenty"
    assert abs(heavy / total - 0.7) < 0.01 < abs(agreed / size - 0.7), "the weights are closer"
    assert picked(PROMPTS, random.Random(SEED)) == labeled, "the same seed picks the same prompts"
    assert weighted(labeled[:4]) == plain(labeled[:4]), "a chance of 1 is a weight of 1"
    assert repr(PROMPTS) == kept, "the input is as it was"
    print("OK")
