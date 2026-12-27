"""Put what never changes at the front of the prompt.

Orbit's support assistant sends the same rules, tools, and examples with
every question: three thousand tokens. The provider can keep the front of
a prompt in a cache, and bills it at a tenth when the same front comes
again within five minutes. Orbit marked the end of the examples as the end
of the front. But every prompt began with the time of day, so no two
fronts were the same. Every request wrote the cache again, at a quarter
more than the plain price, and not one read it.

The rule: the parts of a prompt that never change come first, in one fixed
order, and the mark stands after the last of them. Everything that changes
comes after the mark. And the hits are counted, because a cache that is
never read costs more than no cache.

Run alone: python solution.py
"""
WRITE = 125      # percent of the plain price for a front that is written to the cache
READ = 10        # percent of the plain price for a front that is read from it
LIFETIME = 5     # minutes that a front stays in the cache after it was last used

# The parts that are the same in every request, each with its tokens.
STABLE = [("rules", 1400), ("tools", 900), ("examples", 700)]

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


def as_shipped(minute, clock, customer, question):
    """What shipped: the time of day first, then the parts that never
    change, with the mark after the last of them, then the customer and
    the question. A prompt is a list of (text, tokens) blocks; with it
    comes the number of blocks that make up the front."""
    blocks = [(f"the time is {clock}", 8)]
    for name, tokens in STABLE:
        blocks.append((name, tokens))
    blocks.append((f"the customer is {customer}", 10))
    blocks.append((f"question {minute}", question))
    return blocks, 1 + len(STABLE)


def by_the_rule(minute, clock, customer, question):
    """The rule: what never changes first, the mark after it, and then
    everything that changes."""
    blocks = []
    for name, tokens in STABLE:
        blocks.append((name, tokens))
    blocks.append((f"the time is {clock}", 8))
    blocks.append((f"the customer is {customer}", 10))
    blocks.append((f"question {minute}", question))
    return blocks, len(STABLE)


def tokens_of(blocks):
    """The tokens of some blocks, added up."""
    total = 0
    for text, tokens in blocks:
        total += tokens
    return total


def bill(requests, build):
    """What a provider with a cache for fronts bills for the requests, in
    the order they come. For each request: its minute, the tokens of its
    front, whether the front was a hit or a write, and what the request is
    billed like, in hundredths of a plain token."""
    last_used = {}
    lines = []
    for minute, clock, customer, question in requests:
        blocks, front = build(minute, clock, customer, question)
        key = tuple(blocks[:front])
        if key in last_used and minute - last_used[key] < LIFETIME:
            kind, rate = "hit", READ
        else:
            kind, rate = "write", WRITE
        last_used[key] = minute
        billed = tokens_of(blocks[:front]) * rate + tokens_of(blocks[front:]) * 100
        lines.append((minute, tokens_of(blocks[:front]), kind, billed))
    return lines


def plain(requests, build):
    """What the same requests cost without a cache, in hundredths of a
    plain token."""
    total = 0
    for minute, clock, customer, question in requests:
        blocks, front = build(minute, clock, customer, question)
        total += tokens_of(blocks) * 100
    return total


def summary(lines):
    """The hits, the writes, and the hundredths that are billed in all."""
    hits, writes, billed = 0, 0, 0
    for minute, front, kind, hundredths in lines:
        if kind == "hit":
            hits += 1
        else:
            writes += 1
        billed += hundredths
    return hits, writes, billed


def against(billed, without):
    """A bill against the bill without a cache, in words."""
    if billed > without:
        return f"{100 * (billed - without) / without:.0f} percent more than without a cache"
    return f"{100 * (without - billed) / without:.0f} percent less than without a cache"


if __name__ == "__main__":
    print(f"{len(REQUESTS)} requests, {tokens_of(STABLE):,} tokens that never change, "
          f"and a cache that lives {LIFETIME} minutes")
    for title, build in (("as shipped: the time of day comes first", as_shipped),
                         ("with the rule: what never changes comes first", by_the_rule)):
        print()
        print(title)
        print("  minute  front  cache  billed like")
        for minute, front, kind, hundredths in bill(REQUESTS, build):
            print(f"  {minute:>6}  {front:>5,}  {kind:<5}  {hundredths / 100:>11,.0f}")

    without = plain(REQUESTS, as_shipped)
    shipped = summary(bill(REQUESTS, as_shipped))
    ruled = summary(bill(REQUESTS, by_the_rule))
    print()
    print(f"without a cache: billed like {without / 100:,.0f} plain tokens")
    print(f"as shipped: {shipped[0]} hits and {shipped[1]} writes, billed like "
          f"{shipped[2] / 100:,.0f}: {against(shipped[2], without)}")
    print(f"with the rule: {ruled[0]} hits and {ruled[1]} writes, billed like "
          f"{ruled[2] / 100:,.0f}: {against(ruled[2], without)}")

    assert plain(REQUESTS, by_the_rule) == without, "the same tokens in another order"
    assert shipped[:2] == (0, 8), "as shipped no front is ever read"
    assert shipped[2] > without, "so the cache costs more than no cache"
    assert ruled[:2] == (6, 2), "with the rule six of eight fronts are read"
    assert bill(REQUESTS, by_the_rule)[5][2] == "write", "after eight minutes the front is gone"
    assert ruled[2] < without / 2, "and the bill is under a half"
    print("OK")
