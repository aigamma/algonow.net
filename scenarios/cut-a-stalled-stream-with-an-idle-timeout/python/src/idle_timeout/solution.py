"""Worked example: cut a stalled stream with an idle timeout.

Orbit's client reads answers as streams of chunks. It waits up to 120
seconds for an answer, because a long answer takes that long and is worth
the wait. One evening the model server stalled: streams began, a few
chunks came, and then nothing. Every one of those requests held its
connection and its user for the full 120 seconds before it failed.

The rule: two limits, and whichever comes first ends the wait. The total
limit says how long an answer may take. The idle limit says how long the
stream may be silent: from the start to the first chunk, and from each
chunk to the next.

Input: five streams, each with the seconds at which its chunks arrived
and whether its end marker came; the total limit and the idle limit. All
inline.
Output: for each stream, how it ends and how long the client waits, as
shipped and by the rule.
Run alone: python solution.py
"""

STREAMS = {
    "short answer": ([0.4, 0.6, 0.8, 1.0], True),
    "long answer": ([0.5, 9.0, 18.0, 27.0, 36.0, 45.0, 54.0, 63.0, 72.0, 81.0, 90.0], True),
    "slow start": ([8.0, 8.5, 9.0, 9.5], True),
    "stalled": ([0.5, 1.0, 1.4], False),
    "never started": ([], False),
}
TOTAL = 120.0       # how long an answer may take, in seconds
IDLE = 10.0         # how long a stream may be silent, in seconds


def total_only(times, done, total):
    """What shipped: the wait ends when the end marker comes, or when the
    total limit is over. Gives how the stream ends, and after how long.
    The end marker comes with the last chunk."""
    last = times[-1] if times else 0.0
    if done and last <= total:
        return "finished", last
    return "timed out", total


def ended(before, idle, total):
    """How and when the wait ends if no further chunk comes after the
    second `before`: at the idle limit, or at the total limit if that
    comes first."""
    if before + idle <= total:
        return "stalled", before + idle
    return "timed out", total


def with_idle(times, done, total, idle):
    """The same, with an idle limit: the wait also ends when no chunk has
    come for `idle` seconds, counted from the start or from the last chunk."""
    before = 0.0
    for time in times:
        how, stop = ended(before, idle, total)
        if time > stop:
            return how, stop
        before = time
    if done:
        return "finished", before
    return ended(before, idle, total)


if __name__ == "__main__":
    print(f"{len(STREAMS)} streams, a total limit of {TOTAL:.0f} seconds,",
          f"and an idle limit of {IDLE:.0f} seconds\n")
    print(f"{'stream':<15}{'chunks':<8}{'as shipped':<22}by the rule")
    waited_shipped, waited_ruled = 0.0, 0.0
    for name, (times, done) in STREAMS.items():
        was, shipped = total_only(times, done, TOTAL)
        now, ruled = with_idle(times, done, TOTAL, IDLE)
        left, right = f"{was} at {shipped:.1f}", f"{now} at {ruled:.1f}"
        print(f"{name:<15}{len(times):<8}{left:<22}{right}")
        waited_shipped += shipped
        waited_ruled += ruled

    print(f"\nas shipped: {waited_shipped:.1f} seconds of waiting in all")
    print(f"by the rule: {waited_ruled:.1f} seconds of waiting in all")

    stalled, long = STREAMS["stalled"][0], STREAMS["long answer"][0]
    assert with_idle(stalled, False, TOTAL, IDLE) == ("stalled", 11.4), "10 seconds of silence"
    assert with_idle([], False, TOTAL, IDLE) == ("stalled", 10.0), "10 seconds after the start"
    assert with_idle(long, True, TOTAL, IDLE) == ("finished", 90.0), "a long answer is not cut"
    assert total_only(stalled, False, TOTAL) == ("timed out", 120.0), "as shipped: the total limit"
    assert waited_ruled < waited_shipped
    print("\nOK")
