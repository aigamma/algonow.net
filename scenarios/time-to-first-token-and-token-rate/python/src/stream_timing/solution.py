"""Worked example: measure the time to the first token, and the token rate.

Orbit's dashboard kept one number for each streamed answer: the time from
the request to the last token. An alert fired when it was above eight
seconds. It fired all afternoon for long answers that streamed well, and
it stayed quiet through an incident in which every answer started six
seconds late and was short. A user feels two things: how long nothing
appears, and how fast the text then flows. This file measures both, each
against its own limit, and reports the total without judging it.

Input: twelve requests, inline. Each has the millisecond at which it was
sent and its chunks: the millisecond at which each arrived, and its
number of tokens.
Output: the measures of each request, the alerts as shipped, and the
alerts with the two measures.
Run alone: python solution.py
"""

LIMIT_TOTAL = 8000      # as shipped: milliseconds from the request to the last token
LIMIT_FIRST = 2000      # milliseconds from the request to the first token
LIMIT_RATE = 20         # tokens a second, after the first chunk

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


if __name__ == "__main__":
    print(f"{len(REQUESTS)} requests")
    print(f"the limits: {seconds(LIMIT_FIRST)} to the first token, and {LIMIT_RATE} tokens a second; as shipped: {seconds(LIMIT_TOTAL)} in total")

    print(f"\n{'request':<9}{'tokens':<8}{'first token':<13}{'tokens a second':<17}{'total':<8}{'as shipped':<12}with the two measures")
    shipped_alerts = []
    our_alerts = []
    for name, sent, chunks in REQUESTS:
        first, rate, total, tokens = measure(sent, chunks)
        why = reasons(first, rate)
        flow = "none"
        if rate is not None:
            flow = f"{rate:.1f}"
        elif chunks:
            flow = "one chunk"
        shipped = "quiet"
        if alert_shipped(total):
            shipped = "alert"
            shipped_alerts.append(name)
        ours = "quiet"
        if why:
            ours = " and ".join(why)
            our_alerts.append(name)
        print(f"{name:<9}{tokens:<8}{seconds(first):<13}{flow:<17}{seconds(total):<8}{shipped:<12}{ours}")

    only_shipped = []
    for name in shipped_alerts:
        if name not in our_alerts:
            only_shipped.append(name)
    only_ours = []
    for name in our_alerts:
        if name not in shipped_alerts:
            only_ours.append(name)
    print(f"\nas shipped:             {len(shipped_alerts)} alerts ({' '.join(shipped_alerts)})")
    print(f"with the two measures:  {len(our_alerts)} alerts ({' '.join(our_alerts)})")
    print(f"an alert as shipped, and quiet with the two measures: {' '.join(only_shipped)}")
    print(f"quiet as shipped, and an alert with the two measures: {' '.join(only_ours)}")

    assert measure(1000, [(1400, 6), (1700, 14), (2000, 16), (2200, 8)]) == (400, 47.5, 1200, 44)
    assert measure(15000, []) == (None, None, None, 0) and reasons(None, None) == ["no token"]
    assert measure(17000, [(17600, 30)]) == (600, None, 600, 30), "one chunk has a first token and no flow"
    assert shipped_alerts == ["r02", "r04", "r06", "r07", "r10"]
    assert our_alerts == ["r03", "r04", "r08", "r10", "r12"]
    print("\nOK")
