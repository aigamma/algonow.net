"""Practice: change one behavior of the worked example.

An answer does not stay true for ever: the refund policy changes, and the
cache still gives the old one. The team lets an answer in the cache be
used for sixty seconds from the moment its call is done. As this file is
written, fresh says that every answer in the cache is fresh, whatever its
age. Change it so that an answer is fresh for TTL seconds, and no longer.

Hint: the age of an answer is the time of the request minus the time at
which the call was done. An answer whose age is exactly TTL may still be
used.

Expected: the eighteen requests need 5 model calls, where an answer that
never grows old needs 2.
Run alone: python starter.py   (it prints NOT OK until the change is made)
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


def fresh(done, arrival, ttl):
    """Your change goes here. As shipped, an answer that is in the cache is
    fresh whatever its age."""
    return True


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
