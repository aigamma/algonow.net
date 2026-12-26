"""Practice: change one behavior of the worked example.

One request of the worked example is quiet with the two measures and
still felt broken: r07 starts in 0.4 seconds and flows at 24 tokens a
second on average, but in the middle of it nothing arrives for more than
five seconds. An average over the whole stream does not show a pause.
The team adds a third measure: the longest time between two chunks that
follow each other. As this file is written, longest_gap measures nothing
and returns 0. Change it so that it returns the longest gap between two
neighboring chunks, in milliseconds, and 0 for fewer than two chunks.

Hint: range(1, len(chunks)) gives the place of every chunk but the first,
and chunks[place - 1] is the chunk before it.

Expected: r07 is stalled, with 5.2 seconds between two of its chunks, and
there are six alerts where the two measures gave five.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

LIMIT_TOTAL = 8000      # as shipped: milliseconds from the request to the last token
LIMIT_FIRST = 2000      # milliseconds from the request to the first token
LIMIT_RATE = 20         # tokens a second, after the first chunk

LIMIT_GAP = 3000        # the practice limit: milliseconds between two chunks

# Each request: its id, when it was sent, and its chunks as (arrived, tokens).
REQUESTS = [
    ("r01", 1000, [(1400, 6), (1700, 14), (2000, 16), (2200, 8)]),
    ("r02", 3000, [(3500, 10), (6000, 125), (8500, 125), (11000, 125), (13500, 125), (15300, 90)]),
    ("r03", 5000, [(11200, 8), (11600, 20), (12000, 20)]),
    ("r04", 8000, [(8500, 5), (10500, 25), (12500, 25), (14500, 25), (16500, 25), (18500, 25),
                   (20500, 25), (22500, 25), (24100, 20)]),
    ("r05", 9000, [(9300, 10), (9800, 26), (10300, 24)]),
    ("r06", 12000, [(12600, 20), (14400, 90), (16200, 90), (18000, 90), (19800, 90), (21600, 90)]),
    ("r07", 14000, [(14400, 12), (16400, 100), (21600, 8), (23600, 100), (26400, 80)]),
    ("r08", 15000, []),
    ("r09", 17000, [(17600, 30)]),
    ("r10", 20000, [(25800, 25), (27800, 100), (29800, 100), (31800, 100), (33800, 100)]),
    ("r11", 22000, [(22300, 10), (22800, 24), (23100, 16)]),
    ("r12", 24000, [(31100, 6), (31400, 12), (31600, 12)]),
]


def measure(sent, chunks):
    """What can be measured of one request: the milliseconds to its first
    token, its tokens a second after the first chunk, its milliseconds in
    total, and its tokens. None stands where there is nothing to measure:
    no chunk at all, or one chunk only, which has no flow."""
    if not chunks:
        return None, None, None, 0
    first = chunks[0][0]
    last = chunks[-1][0]
    tokens = 0
    for arrived, count in chunks:
        tokens += count
    rate = None
    if last > first:
        rate = (tokens - chunks[0][1]) * 1000 / (last - first)
    return first - sent, rate, last - sent, tokens


def alert_shipped(total):
    """What shipped: an alert when the total time is above its limit. A
    request without a token has no total, and gets no alert."""
    return total is not None and total > LIMIT_TOTAL


def reasons(first, rate):
    """The reasons for an alert, in words. An empty list means: quiet."""
    if first is None:
        return ["no token"]
    out = []
    if first > LIMIT_FIRST:
        out.append("slow start")
    if rate is not None and rate < LIMIT_RATE:
        out.append("slow flow")
    return out


def seconds(milliseconds):
    """A time for the table: seconds with one decimal, or none."""
    if milliseconds is None:
        return "none"
    return f"{milliseconds / 1000:.1f} s"


def longest_gap(chunks):
    """Your change goes here. As shipped no gap is measured."""
    return 0


def reasons_with_gap(first, rate, gap):
    """The reasons of the worked example, and "stalled" for a stream in
    which two chunks are further apart than the limit."""
    out = reasons(first, rate)
    if gap > LIMIT_GAP:
        out.append("stalled")
    return out


if __name__ == "__main__":
    got = longest_gap([(100, 1), (400, 1)])
    if got != 300:
        print(f"NOT OK: for two chunks the gap is the time between them, 300; got {got!r}")
        sys.exit(1)
    got = longest_gap([(100, 1), (900, 1), (1000, 1), (1300, 1)])
    if got != 800:
        print(f"NOT OK: the longest of three gaps is 800, and it is not the last one; got {got!r}")
        sys.exit(1)
    got = longest_gap([(5000, 1), (5200, 1)])
    if got != 200:
        print(f"NOT OK: the time before the first chunk is not a gap; got {got!r}")
        sys.exit(1)
    got = [longest_gap([(500, 1)]), longest_gap([])]
    if got != [0, 0]:
        print(f"NOT OK: fewer than two chunks have no gap, which is 0; got {got!r}")
        sys.exit(1)

    print(f"{len(REQUESTS)} requests; a stream is stalled when two of its chunks are more than {seconds(LIMIT_GAP)} apart")
    print(f"\n{'request':<9}{'tokens a second':<17}{'longest gap':<13}{'with the two measures':<23}with the gap as well")
    alerts = []
    for name, sent, chunks in REQUESTS:
        first, rate, total, tokens = measure(sent, chunks)
        gap = longest_gap(chunks)
        before = reasons(first, rate)
        after = reasons_with_gap(first, rate, gap)
        if after:
            alerts.append(name)
        flow = "none"
        if rate is not None:
            flow = f"{rate:.1f}"
        print(f"{name:<9}{flow:<17}{seconds(gap):<13}{' and '.join(before) or 'quiet':<23}{' and '.join(after) or 'quiet'}")
    print(f"\nalerts with the gap as well: {len(alerts)} ({' '.join(alerts)})")
    print("\nOK")
