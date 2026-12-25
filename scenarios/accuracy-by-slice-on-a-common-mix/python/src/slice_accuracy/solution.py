"""Worked example: compare two prompts slice by slice, and on the same mix.

Orbit compared two prompts for its ticket router by the overall accuracy of
each, and shipped prompt B, which scored 15 points higher. But the two prompts
had been run on different samples of tickets. Prompt A's sample was mostly
outage tickets, which are hard; prompt B's was mostly billing tickets, which
are easy. Inside each kind of ticket, prompt A is the better one. This file
computes the accuracy of each prompt in each slice, and then on one common
mix of tickets.

Input: four rows of counts, inline: a prompt, a slice, tickets right, tickets run.
Output: the accuracy by slice, overall, and on the common mix.
Run alone: python solution.py
"""

# One row per prompt and slice: (prompt, slice, tickets it got right, tickets it was run on).
RESULTS = [
    ("A", "billing", 9, 10),
    ("A", "outage", 12, 30),
    ("B", "billing", 24, 30),
    ("B", "outage", 3, 10),
]
MIX = {"billing": 0.6, "outage": 0.4}           # the share of each slice in real traffic


def overall(results, prompt):
    """What shipped: every ticket the prompt was run on, in one fraction."""
    right = 0
    total = 0
    for name, part, hits, count in results:
        if name == prompt:
            right += hits
            total += count
    if total == 0:
        raise ValueError(f"prompt {prompt} was run on no tickets")
    return right / total


def by_slice(results, prompt):
    """The accuracy of one prompt in each slice it was run on."""
    counts = {}                                 # slice -> [right, total]
    for name, part, hits, count in results:
        if name == prompt:
            seen = counts.setdefault(part, [0, 0])
            seen[0] += hits
            seen[1] += count
    rates = {}
    for part, (right, total) in counts.items():
        if total == 0:
            raise ValueError(f"prompt {prompt} was run on no {part} tickets")
        rates[part] = right / total
    return rates


def on_mix(results, prompt, mix):
    """The accuracy the prompt would have on tickets with the given share of
    each slice: its accuracy in each slice, weighted by that share."""
    if abs(sum(mix.values()) - 1.0) > 1e-9:
        raise ValueError("the shares of the mix must add up to 1")
    rates = by_slice(results, prompt)
    accuracy = 0.0
    for part, share in mix.items():
        if part not in rates:
            raise ValueError(f"prompt {prompt} was not run on {part} tickets")
        accuracy += share * rates[part]
    return accuracy


if __name__ == "__main__":
    print(f"{'prompt':<8}{'slice':<9}{'right':>5}{'of':>5}{'accuracy':>10}")
    for name, part, hits, count in RESULTS:
        print(f"{name:<8}{part:<9}{hits:>5}{count:>5}{hits / count:>10.1%}")

    a = overall(RESULTS, "A")
    b = overall(RESULTS, "B")
    print(f"\nwhat shipped compared everything at once: A {a:.1%}, B {b:.1%}; B looks better by {(b - a) * 100:.1f} points")

    print("slice by slice:")
    rates_a = by_slice(RESULTS, "A")
    rates_b = by_slice(RESULTS, "B")
    for part in rates_a:
        print(f"  {part:<9}A {rates_a[part]:.1%}   B {rates_b[part]:.1%}   A is better by {(rates_a[part] - rates_b[part]) * 100:.1f} points")

    mixed_a = on_mix(RESULTS, "A", MIX)
    mixed_b = on_mix(RESULTS, "B", MIX)
    print(f"on the same mix ({MIX['billing']:.0%} billing, {MIX['outage']:.0%} outage): A {mixed_a:.1%}, B {mixed_b:.1%}")

    try:
        on_mix(RESULTS, "A", {"billing": 0.5, "outage": 0.3})
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        on_mix(RESULTS, "A", {"billing": 0.5, "refund": 0.5})
    except ValueError as error:
        print(f"rejected: {error}")

    assert b > a, "overall, prompt B looks better"
    for part in rates_a:
        assert rates_a[part] > rates_b[part], "in every slice, prompt A is better"
    assert abs(mixed_a - 0.70) < 1e-9 and abs(mixed_b - 0.60) < 1e-9
    print("\nOK")
