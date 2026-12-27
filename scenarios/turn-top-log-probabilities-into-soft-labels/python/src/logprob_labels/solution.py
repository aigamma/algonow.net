"""Turn the teacher's top log probabilities into soft labels.

Orbit distills a model that sorts support tickets into three labels. The
teacher answers with one word, and the API also returns the most likely
tokens at that place, each with its log probability: how sure the teacher
was. What shipped counted a token only when it was exactly a label. But a
label comes in several forms, with a space in front or with a capital, and
most of its probability sat on forms that were not counted.

The rule: a log probability becomes a probability with exp, and the forms
of one label are added up. The sums are divided by their total, so that the
labels add up to one. And when the labels hold too little of what is seen,
the teacher did not answer with a label, and the ticket is set aside.

Run alone: python solution.py
"""
import math

LABELS = ("billing", "access", "bug")
LEAST = 0.90     # the least share of what is seen that the labels must hold

# For each ticket: the most likely tokens where the teacher's answer begins,
# the most likely first, each with its log probability.
TOP = {
    "t1": [(" billing", -0.478), ("Billing", -1.561), (" bug", -2.408),
           (" access", -3.219), ("billing", -3.912)],
    "t2": [(" access", -0.916), (" billing", -1.386), ("Billing", -1.609),
           ("billing", -2.526), (" bug", -2.996)],
    "t3": [("bug", -0.357), (" bug", -1.715), (" billing", -2.813),
           ("Bug", -3.507), (" access", -3.912)],
    "t4": [(" access", -0.598), ("Access", -1.204), (" bug", -2.526),
           (" billing", -3.219), (" account", -3.912)],
    "t5": [("I", -0.734), (" Sorry", -1.427), (" billing", -1.966),
           ("The", -2.526), ("billing", -3.507)],
    "t6": [("access", -1.050), ("bug", -1.109), (" bug", -1.966),
           (" access", -2.120), ("Bug", -3.219)],
}


def label_of(token, labels):
    """The label that a token is a form of, or None: the token without the
    space around it, and in lower case."""
    name = token.strip().lower()
    if name in labels:
        return name
    return None


def as_shipped(top, labels):
    """What shipped: only a token that is exactly a label counts. The
    probabilities of those tokens, scaled to add up to one; None when no
    token is a label."""
    found = {}
    for token, logprob in top:
        if token in labels:
            found[token] = math.exp(logprob)
    total = sum(found.values())
    if total == 0:
        return None
    probs = {}
    for label in labels:
        probs[label] = found.get(label, 0.0) / total
    return probs


def held(top, labels):
    """The probability that each label holds among the top tokens, all of
    its forms added up; and the probability of everything that is seen."""
    sums = {}
    for label in labels:
        sums[label] = 0.0
    seen = 0.0
    for token, logprob in top:
        chance = math.exp(logprob)
        seen += chance
        label = label_of(token, labels)
        if label is not None:
            sums[label] += chance
    return sums, seen


def soft_label(top, labels, least):
    """The rule. The probabilities of the labels, adding up to one, and the
    share of what is seen that the labels hold. The probabilities are None
    when that share is under `least`: the teacher did not answer with a
    label."""
    sums, seen = held(top, labels)
    on_labels = sum(sums.values())
    if seen == 0:
        return None, 0.0
    share = on_labels / seen
    if on_labels == 0 or share < least:
        return None, share
    probs = {}
    for label in labels:
        probs[label] = sums[label] / on_labels
    return probs, share


def top_label(probs):
    """The label with the largest probability; of equal ones, the first."""
    best = None
    for label in probs:
        if best is None or probs[label] > probs[best]:
            best = label
    return best


def row(name, probs, labels):
    """One line of a table: a ticket and its probabilities, or dashes."""
    line = f"{name:<6}"
    for label in labels:
        if probs is None:
            line += f"{'-':>9}"
        else:
            line += f"{probs[label]:>9.2f}"
    return line


if __name__ == "__main__":
    print(f"{len(LABELS)} labels, the top tokens of {len(TOP)} answers, "
          f"and at least {LEAST:.2f} of what is seen on labels")
    header = f"{'ticket':<6}"
    for label in LABELS:
        header += f"{label:>9}"

    print()
    print("as shipped: only a token that is exactly a label counts")
    print(header + "  label")
    labels_shipped, certain_shipped, none_shipped = 0, 0, 0
    for name in TOP:
        probs = as_shipped(TOP[name], LABELS)
        if probs is None:
            none_shipped += 1
            print(row(name, probs, LABELS) + "  none")
        else:
            labels_shipped += 1
            if max(probs.values()) > 0.995:
                certain_shipped += 1
            print(row(name, probs, LABELS) + "  " + top_label(probs))

    print()
    print("with the rule: every form of a label is added up")
    print(header + "  label      on labels")
    labels_rule, certain_rule, aside = 0, 0, 0
    for name in TOP:
        probs, share = soft_label(TOP[name], LABELS, LEAST)
        if probs is None:
            aside += 1
            word = "set aside"
        else:
            labels_rule += 1
            if max(probs.values()) > 0.995:
                certain_rule += 1
            word = top_label(probs)
        print(row(name, probs, LABELS) + f"  {word:<11}{share:>9.2f}")

    print()
    print(f"as shipped: {labels_shipped} labels, {certain_shipped} of them certain, "
          f"and {none_shipped} ticket without a label")
    print(f"with the rule: {labels_rule} labels, {certain_rule} of them certain, "
          f"and {aside} ticket set aside")

    probs, share = soft_label(TOP["t6"], LABELS, LEAST)
    assert abs(sum(probs.values()) - 1) < 1e-9, "the labels add up to one"
    assert top_label(probs) == "bug", "with its forms added up, bug is the label of t6"
    assert top_label(as_shipped(TOP["t6"], LABELS)) == "access", "as shipped it was access"
    assert as_shipped(TOP["t4"], LABELS) is None, "no token of t4 is exactly a label"
    assert soft_label(TOP["t5"], LABELS, LEAST)[0] is None, "t5 is no answer: set aside"
    assert certain_shipped == 4 and certain_rule == 0, "only what shipped is ever certain"
    print("OK")
