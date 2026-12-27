"""Answer to the practice variation: a token also counts for a label when
the label begins with it, unless it begins two labels or has nothing in it.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

LABELS = ("billing", "access", "account", "bug")
LEAST = 0.90     # the least share of what is seen that the labels must hold

# One answer of a teacher whose tokenizer cuts a label in two: only the
# first piece of the label stands where the answer begins.
CUT = [(" bill", -0.174), (" acc", -2.813), (" bug", -3.219),
       ("Access", -3.507), (" account", -4.605)]


# --- answer begins ---
def label_of(token, labels):
    """The label that a token is a form of or the beginning of, or None. A
    token that begins two labels counts for neither, and so does a token
    with nothing in it."""
    name = token.strip().lower()
    if name == "":
        return None
    found = None
    for label in labels:
        if label.startswith(name):
            if found is not None:
                return None
            found = label
    return found
# --- answer ends ---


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


if __name__ == "__main__":
    got = label_of(" bill", LABELS)
    if got != "billing":
        print(f"NOT OK: the beginning of a label counts for it: ' bill' is billing; got {got!r}")
        sys.exit(1)
    got = label_of(" acc", LABELS)
    if got is not None:
        print(f"NOT OK: ' acc' begins access and account, so it counts for neither; got {got!r}")
        sys.exit(1)
    got = label_of(" ", ("bug",))
    if got is not None:
        print(f"NOT OK: a token with nothing in it counts for no label; got {got!r}")
        sys.exit(1)
    got = label_of(" Bug", LABELS)
    if got != "bug":
        print(f"NOT OK: a whole label still counts: ' Bug' is bug; got {got!r}")
        sys.exit(1)
    got = label_of(" billings", LABELS)
    if got is not None:
        print(f"NOT OK: a token that is longer than a label is no form of it; got {got!r}")
        sys.exit(1)

    print(f"{len(LABELS)} labels, and a teacher whose tokenizer cuts a label in two\n")
    for token, logprob in CUT:
        label = label_of(token, LABELS)
        if label is None:
            label = "no label"
        print(f"{token!r:<11}counts for {label}")
    probs, share = soft_label(CUT, LABELS, LEAST)
    line = ""
    for label in LABELS:
        line += f"{label} {probs[label]:.2f}, "
    print(f"\n{line}with {share:.2f} of what is seen on labels")
    print("OK")
