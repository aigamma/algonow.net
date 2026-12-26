"""Worked example: bring two scores to one scale before adding them.

Orbit's help search ranks chunks by the sum of a keyword score and a vector
similarity. The keyword score has no upper end and runs past ten. The
similarity stays between zero and one. So the sum that shipped was the
keyword order: the similarity could move a chunk by less than one point,
and a chunk that only the vector search found stood at the bottom. This
file brings each list to the scale from zero to one first, and adds then.

Input: the two scores of seven chunks for one question, inline.
Output: both sums for every chunk, and the first three chunks of each.
Run alone: python solution.py
"""

WEIGHT = 0.5            # the part of the keyword score in the sum
TOP = 3                 # how many chunks go to the model

QUESTION = "How do I move my sign-in codes to a new phone?"
KEYWORD = {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}     # the larger the better, with no upper end
VECTOR = {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.40}   # a similarity between 0 and 1
ANSWERS = ["c2", "c6"]  # the chunks that answer the question


def weighted_sum(keyword, vector, weight):
    """For every chunk of either list, `weight` of its keyword score and
    the rest of its vector score. A chunk that a list does not have gets 0
    from that list."""
    total = {}
    for name in sorted(set(keyword) | set(vector)):
        total[name] = weight * keyword.get(name, 0.0) + (1 - weight) * vector.get(name, 0.0)
    return total


def fused_shipped(keyword, vector, weight):
    """What shipped: the weighted sum of the scores as they come."""
    return weighted_sum(keyword, vector, weight)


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


def found(top, answers):
    """How many of the answering chunks are among `top`."""
    count = 0
    for name in answers:
        if name in top:
            count += 1
    return count


def cell(scores, name):
    """A score for the table, or a dash for a chunk the list does not have."""
    if name in scores:
        return f"{scores[name]:.2f}"
    return "-"


if __name__ == "__main__":
    old = fused_shipped(KEYWORD, VECTOR, WEIGHT)
    new = fused(KEYWORD, VECTOR, WEIGHT)
    keyword, vector = scaled(KEYWORD), scaled(VECTOR)
    print(QUESTION)
    print(f"\n{'chunk':<6}{'keyword':>8}{'vector':>8}{'as shipped':>12}  |{'keyword':>9}{'vector':>8}{'with the rule':>15}")
    for name in sorted(old):
        print(f"{name:<6}{cell(KEYWORD, name):>8}{cell(VECTOR, name):>8}{old[name]:>12.3f}  |{cell(keyword, name):>9}{cell(vector, name):>8}{new[name]:>15.2f}")

    old_top = ranked(old)[:TOP]
    new_top = ranked(new)[:TOP]
    print(f"\nfirst {TOP} by the keyword score alone: {' '.join(ranked(KEYWORD)[:TOP])}")
    print(f"first {TOP} as shipped:                 {' '.join(old_top)}")
    print(f"first {TOP} with the rule:              {' '.join(new_top)}")
    print(f"chunks that answer the question, {' and '.join(ANSWERS)}: {found(old_top, ANSWERS)} of {len(ANSWERS)} as shipped, {found(new_top, ANSWERS)} of {len(ANSWERS)} with the rule")

    assert old_top == ranked(KEYWORD)[:TOP], "as shipped, the sum is the keyword order"
    assert found(new_top, ANSWERS) == len(ANSWERS) and found(old_top, ANSWERS) < len(ANSWERS)
    assert min(keyword.values()) == 0.0 and max(keyword.values()) == 1.0 and min(vector.values()) == 0.0 and max(vector.values()) == 1.0
    print("\nOK")
