"""Answer to the practice variation: the first chunk has a limit of its
own, and the idle limit holds from the first chunk on. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# four streams of a model that thinks before it writes: the seconds at which the chunks arrived, and
# whether the end marker came
STREAMS = {
    "quick": ([0.4, 0.6, 0.8], True),
    "thinks first": ([22.0, 22.4, 22.8, 23.2], True),
    "stalls after thinking": ([18.0, 18.5], False),
    "never starts": ([], False),
}
TOTAL = 120.0       # how long an answer may take, in seconds
IDLE = 5.0          # how long a stream may be silent between two chunks
FIRST = 30.0        # how long the first chunk may take


def ended(before, idle, total):
    """How and when the wait ends if no further chunk comes after the
    second `before`: at the idle limit, or at the total limit if that
    comes first."""
    if before + idle <= total:
        return "stalled", before + idle
    return "timed out", total


# --- answer begins ---
def with_idle(times, done, total, idle, first):
    """How a stream ends, and after how long: the first chunk may take
    `first` seconds, and after it no pause may be longer than `idle`."""
    before = 0.0
    limit = first
    for time in times:
        how, stop = ended(before, limit, total)
        if time > stop:
            return how, stop
        before = time
        limit = idle
    if done:
        return "finished", before
    return ended(before, limit, total)
# --- answer ends ---


if __name__ == "__main__":
    got = with_idle([22.0, 22.4], True, 120.0, 5.0, 30.0)
    if got != ("finished", 22.4):
        print(f"NOT OK: a first chunk after 22 seconds is within its limit of 30; got {got!r}")
        sys.exit(1)
    got = with_idle([], False, 120.0, 5.0, 30.0)
    if got != ("stalled", 30.0):
        print(f"NOT OK: with no chunk at all the wait ends at the limit for the first; got {got!r}")
        sys.exit(1)
    got = with_idle([2.0, 20.0], True, 120.0, 5.0, 30.0)
    if got != ("stalled", 7.0):
        print(f"NOT OK: from the first chunk on, the idle limit of 5 holds; got {got!r}")
        sys.exit(1)

    print(f"{len(STREAMS)} streams, an idle limit of {IDLE:.0f} seconds,",
          f"and {FIRST:.0f} seconds for the first chunk\n")
    print(f"{'stream':<23}{'chunks':<8}by the rule")
    for name, (times, done) in STREAMS.items():
        how, when = with_idle(times, done, TOTAL, IDLE, FIRST)
        print(f"{name:<23}{len(times):<8}{how} at {when:.1f}")
    print("\nOK")
