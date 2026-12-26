"""Practice: change one behavior of the worked example.

A third signal joins the two scores: how lately a chunk was updated. Write
fused_all: like fused, for any number of lists, each with a weight of its
own. Every list is brought to the scale from 0 to 1 by itself, a chunk
that a list does not have gets 0 from it, and a number of weights that
differs from the number of lists is an error.

Hint: start every chunk of every list at 0.0. Then walk the lists and the
weights together with zip, and add weight * score for every chunk of the
scaled list. zip(lists, weights, strict=True) raises ValueError by itself
when the two are not equally long.

Expected: with the three lists, the first three chunks are c2, c6 and c1.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

KEYWORD = {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}     # the larger the better, with no upper end
VECTOR = {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.40}   # a similarity between 0 and 1
RECENT = {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}                    # how lately a chunk was updated, between 0 and 1
WEIGHTS = [0.4, 0.4, 0.2]       # keyword, vector, and how recent


def weighted_sum(keyword, vector, weight):
    """For every chunk of either list, `weight` of its keyword score and
    the rest of its vector score. A chunk that a list does not have gets 0
    from that list."""
    total = {}
    for name in sorted(set(keyword) | set(vector)):
        total[name] = weight * keyword.get(name, 0.0) + (1 - weight) * vector.get(name, 0.0)
    return total


def scaled(scores):
    """The scores on the scale from 0 to 1: the lowest one becomes 0, the
    highest one 1, and the others keep their place between them."""
    if not scores:
        return {}
    low = min(scores.values())
    high = max(scores.values())
    out = {}
    for name, score in scores.items():
        if high == low:
            out[name] = 1.0             # one chunk, or all equal: nothing to tell them apart
        else:
            out[name] = (score - low) / (high - low)
    return out


def fused(keyword, vector, weight):
    """The weighted sum of the two lists, each brought to one scale first."""
    return weighted_sum(scaled(keyword), scaled(vector), weight)


def ranked(scores):
    """The chunks, best first; of two equal scores the earlier name."""
    names = []
    for name, score in sorted(scores.items(), key=lambda item: (-item[1], item[0])):
        names.append(name)
    return names


def fused_all(lists, weights):
    """Your change goes here. As shipped only the first two lists are added."""
    return fused(lists[0], lists[1], weights[0])


def shown(scores):
    """The chunks best first, each with its score."""
    words = []
    for name in ranked(scores):
        words.append(f"{name} {scores[name]:.2f}")
    return ", ".join(words)


if __name__ == "__main__":
    two = fused_all([KEYWORD, VECTOR], [0.5, 0.5])
    if shown(two) != shown(fused(KEYWORD, VECTOR, 0.5)):
        print(f"NOT OK: with two lists and a weight of 0.5 each, fused_all gives what fused gives: {shown(fused(KEYWORD, VECTOR, 0.5))}; got: {shown(two)}")
        sys.exit(1)
    three = fused_all([KEYWORD, VECTOR, RECENT], WEIGHTS)
    if ranked(three) != ["c2", "c6", "c1", "c7", "c4", "c3", "c5"]:
        print(f"NOT OK: with the third list and the weights 0.4, 0.4 and 0.2 the order is c2 c6 c1 c7 c4 c3 c5; got: {' '.join(ranked(three))}")
        sys.exit(1)
    percent = {}
    for name, score in RECENT.items():
        percent[name] = score * 100
    if shown(fused_all([KEYWORD, VECTOR, percent], WEIGHTS)) != shown(three):
        print(f"NOT OK: every list is scaled by itself, so the third list written in percent changes nothing; got: {shown(fused_all([KEYWORD, VECTOR, percent], WEIGHTS))}")
        sys.exit(1)
    try:
        fused_all([KEYWORD, VECTOR, RECENT], [0.5, 0.5])
        refused = False
    except ValueError:
        refused = True
    if not refused:
        print("NOT OK: three lists and two weights do not fit: raise ValueError, or let zip do it with strict=True")
        sys.exit(1)

    print(f"keyword and vector: {shown(two)}")
    print(f"with how recent:    {shown(three)}")
    print(f"first three: {' '.join(ranked(two)[:3])} with two lists, {' '.join(ranked(three)[:3])} with three")
    print("\nOK")
