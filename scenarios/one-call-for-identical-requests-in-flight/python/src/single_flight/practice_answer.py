"""Answer to the practice variation: an answer in the cache is fresh for
TTL seconds from the moment its call was done. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

TTL = 60.0          # the seconds for which an answer in the cache may be used

DURATION = 3.0      # the seconds that one model call takes

REQUESTS = [        # (arrival, prompt)
    (0.0, "refund policy"), (0.2, "refund policy"), (0.5, "refund policy"), (0.9, "opening hours"),
    (1.1, "refund policy"), (1.4, "refund policy"), (2.0, "opening hours"), (2.6, "refund policy"),
    (3.4, "refund policy"), (3.6, "opening hours"), (4.2, "opening hours"), (5.0, "refund policy"),
]


LATER = [           # the same two prompts, one and two minutes on
    (61.0, "refund policy"), (62.5, "opening hours"), (64.3, "refund policy"), (64.8, "refund policy"), (66.0, "opening hours"), (130.0, "opening hours"),
]


# --- answer begins ---
def fresh(done, arrival, ttl):
    """Whether an answer whose call was done at `done` may still be used
    by a request that arrives at `arrival`."""
    return arrival - done <= ttl
# --- answer ends ---


def serve(requests, duration, ttl):
    """One call for identical requests in flight, as in the worked example,
    with an answer in the cache that may be used only while it is fresh."""
    ready = {}          # prompt -> the time at which its last call is done
    calls = 0
    answers = []
    for arrival, prompt in requests:
        if prompt in ready and ready[prompt] > arrival:
            answers.append(("wait", ready[prompt]))
        elif prompt in ready and fresh(ready[prompt], arrival, ttl):
            answers.append(("cache", arrival))
        else:
            calls += 1
            ready[prompt] = arrival + duration
            answers.append(("call", ready[prompt]))
    return calls, answers


if __name__ == "__main__":
    got = fresh(3.0, 70.0, TTL)
    if got is not False:
        print(f"NOT OK: an answer that was done at 3.0 is 67 seconds old at 70.0, which is more than {TTL}: not fresh; got {got}")
        sys.exit(1)
    got = fresh(3.0, 40.0, TTL)
    if got is not True:
        print(f"NOT OK: an answer that was done at 3.0 is 37 seconds old at 40.0, which is less than {TTL}: fresh; got {got}")
        sys.exit(1)
    got = fresh(3.0, 63.0, TTL)
    if got is not True:
        print(f"NOT OK: an answer that is exactly {TTL} seconds old may still be used; got {got}")
        sys.exit(1)
    got = fresh(50.0, 70.0, 10.0)
    if got is not False:
        print(f"NOT OK: the time to live is the one that is handed in: after 20 seconds an answer with 10 seconds to live is not fresh; got {got}")
        sys.exit(1)

    requests = REQUESTS + LATER
    calls, answers = serve(requests, DURATION, TTL)
    print(f"{len(requests)} requests over {requests[-1][0]:.0f} seconds; an answer in the cache may be used for {TTL:.0f} seconds")
    for (arrival, prompt), (how, at) in zip(requests[len(REQUESTS):], answers[len(REQUESTS):]):
        print(f"{arrival:<7}{prompt:<16}{how}, answered {round(at, 1)}")
    print(f"model calls: {calls}")
    print("\nOK")
