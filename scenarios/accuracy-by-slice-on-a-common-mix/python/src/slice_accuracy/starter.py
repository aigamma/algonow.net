"""Practice: change one behavior of the worked example.

The worked example was handed a mix: the share of each slice in real traffic.
When nobody knows that mix, a fair choice is the mix of all the tickets that
were run, by both prompts together. Write pooled_mix: it returns the share of
each slice among all the tickets in the results.

Hint: add up the tickets of each slice in a dictionary, with
counts[part] = counts.get(part, 0) + count, and keep one grand total beside
it. Then build a second dictionary that holds each count divided by the grand
total. The shares add up to 1, so on_mix accepts the result as it is.

Expected: the pooled mix is half billing and half outage, 40 tickets of each,
and on it prompt A scores 65.0% and prompt B 55.0%.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# One row per prompt and slice: (prompt, slice, tickets it got right, tickets it was run on).
RESULTS = [
    ("A", "billing", 9, 10),
    ("A", "outage", 12, 30),
    ("B", "billing", 24, 30),
    ("B", "outage", 3, 10),
]
MIX = {"billing": 0.6, "outage": 0.4}           # the share of each slice in real traffic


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


def pooled_mix(results):
    """Your change goes here: the share of each slice among all the tickets
    in the results, whichever prompt they were run with."""
    return MIX


if __name__ == "__main__":
    mix = pooled_mix(RESULTS)
    if mix != {"billing": 0.5, "outage": 0.5}:
        print(f"NOT OK: expected the pooled mix to be half billing and half outage; got {mix}")
        print("Add up the tickets of each slice over all rows, and divide each sum by the grand total.")
        sys.exit(1)
    other = pooled_mix([("A", "refund", 1, 3), ("B", "login", 0, 1)])
    if other != {"refund": 0.75, "login": 0.25}:
        print(f"NOT OK: 3 refund tickets and 1 login ticket are a mix of 0.75 and 0.25; got {other}")
        sys.exit(1)

    tickets = 0
    for name, part, hits, count in RESULTS:
        tickets += count
    print(f"the pooled mix: all {tickets} tickets of both runs")
    for part, share in mix.items():
        print(f"  {part:<9}{share:.1%}")
    pooled_a = on_mix(RESULTS, "A", mix)
    pooled_b = on_mix(RESULTS, "B", mix)
    print(f"on the pooled mix:          A {pooled_a:.1%}, B {pooled_b:.1%}")
    print(f"on the mix of real traffic: A {on_mix(RESULTS, 'A', MIX):.1%}, B {on_mix(RESULTS, 'B', MIX):.1%}")
    print(f"A is ahead by {(pooled_a - pooled_b) * 100:.1f} points on either mix, because it is ahead by that much in every slice")

    assert abs(pooled_a - 0.65) < 1e-9 and abs(pooled_b - 0.55) < 1e-9
    print("\nOK")
