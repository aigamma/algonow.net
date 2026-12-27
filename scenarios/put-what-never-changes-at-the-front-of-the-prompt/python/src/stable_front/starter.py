"""Practice: change one behavior of the worked example.

A small assistant has rules of 700 tokens. Its bill was worked out with
two writes and six hits, and came out twice as high: this provider does
not cache a front of fewer than 1,024 tokens, and says nothing about it.
Change kind_of so that a front under the minimum is plain: neither a hit
nor a write. As the file is written, kind_of knows no minimum.

Expected: a front of 700 tokens: 0 hits, 0 writes, billed like 6,994
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

WRITE = 125      # percent of the plain price for a front that is written to the cache
READ = 10        # percent of the plain price for a front that is read from it
LIFETIME = 5     # minutes that a front stays in the cache after it was last used

MINIMUM = 1024   # a front with fewer tokens is not cached at all

# Two fronts for a small assistant: its rules alone, and its rules with
# examples added, which makes the prompt longer.
SHORT = [("rules", 700)]
LONGER = [("rules", 700), ("examples", 400)]

# A request: the minute it comes, the time of day in its prompt, the
# customer, and the tokens of the question.
REQUESTS = [
    (0, "14:00", "Ada", 150),
    (1, "14:01", "Bo", 180),
    (2, "14:02", "Ada", 120),
    (3, "14:03", "Cy", 200),
    (4, "14:04", "Di", 160),
    (12, "14:12", "Bo", 140),
    (13, "14:13", "Eve", 170),
    (14, "14:14", "Ada", 130),
]


def tokens_of(blocks):
    """The tokens of some blocks, added up."""
    total = 0
    for text, tokens in blocks:
        total += tokens
    return total


def kind_of(front_tokens, known):
    """Your change goes here. As shipped: a front that is in the cache is
    a hit, and any other front is a write."""
    if known:
        return "hit"
    return "write"


def bill(requests, stable):
    """The hits, the writes, and the hundredths of a plain token that are
    billed in all, for prompts that begin with the stable blocks."""
    front = tokens_of(stable)
    last_used = None
    hits, writes, billed = 0, 0, 0
    for minute, clock, customer, question in requests:
        known = last_used is not None and minute - last_used < LIFETIME
        kind = kind_of(front, known)
        if kind == "hit":
            hits += 1
            billed += front * READ
        elif kind == "write":
            writes += 1
            billed += front * WRITE
        else:
            billed += front * 100
        last_used = minute
        billed += (8 + 10 + question) * 100
    return hits, writes, billed


if __name__ == "__main__":
    got = kind_of(700, False)
    if got != "plain":
        print(f"NOT OK: a front of 700 tokens is under the minimum, so plain; got {got!r}")
        sys.exit(1)
    got = kind_of(700, True)
    if got != "plain":
        print(f"NOT OK: a front under the minimum is never read from the cache; got {got!r}")
        sys.exit(1)
    got = kind_of(1024, False)
    if got != "write":
        print(f"NOT OK: a front of exactly the minimum is written; got {got!r}")
        sys.exit(1)
    got = kind_of(3000, True)
    if got != "hit":
        print(f"NOT OK: a long front that is in the cache is a hit; got {got!r}")
        sys.exit(1)

    print(f"a provider that does not cache a front under {MINIMUM:,} tokens\n")
    for stable in (SHORT, LONGER):
        hits, writes, billed = bill(REQUESTS, stable)
        print(f"a front of {tokens_of(stable):,} tokens: {hits} hits, {writes} writes, "
              f"billed like {billed / 100:,.0f}")
    print("OK")
