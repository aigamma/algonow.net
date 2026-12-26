"""Worked example: one model call for identical requests in flight.

Orbit keeps the answer to a prompt in a cache, so that the same question is
not sent to the model twice. Then a status page linked to one question, and
many users asked it within the same seconds. The cache was empty, a model
call takes three seconds, and every request that came before the first
call had finished started a call of its own. The cache was filled after the
first call, too late for the others. This file lets a request whose answer
is already being worked on wait for that call, and start none.

Input: twelve requests, each a time of arrival in seconds and a prompt,
in the order they arrive, and the time that a model call takes. Inline.
Output: for each request, what happens to it both ways and when it is
answered, and the number of model calls.
Run alone: python solution.py
"""

DURATION = 3.0      # the seconds that one model call takes

REQUESTS = [        # (arrival, prompt)
    (0.0, "refund policy"), (0.2, "refund policy"), (0.5, "refund policy"), (0.9, "opening hours"),
    (1.1, "refund policy"), (1.4, "refund policy"), (2.0, "opening hours"), (2.6, "refund policy"),
    (3.4, "refund policy"), (3.6, "opening hours"), (4.2, "opening hours"), (5.0, "refund policy"),
]


def serve_shipped(requests, duration):
    """What shipped: a request is answered from the cache when the answer
    is there, and starts a model call when it is not. Returns the number of
    calls, and for each request what happened and when it was answered."""
    ready = {}          # prompt -> the time from which its answer is in the cache
    calls = 0
    answers = []
    for arrival, prompt in requests:
        if prompt in ready and ready[prompt] <= arrival:
            answers.append(("cache", arrival))
        else:
            calls += 1
            done = arrival + duration
            if prompt not in ready:
                ready[prompt] = done
            answers.append(("call", done))
    return calls, answers


def serve(requests, duration):
    """The rule: a request whose answer is being worked on waits for that
    call. Only the first request for a prompt starts a call."""
    ready = {}          # prompt -> the time at which its one call is done
    calls = 0
    answers = []
    for arrival, prompt in requests:
        if prompt not in ready:
            calls += 1
            ready[prompt] = arrival + duration
            answers.append(("call", ready[prompt]))
        elif ready[prompt] <= arrival:
            answers.append(("cache", arrival))
        else:
            answers.append(("wait", ready[prompt]))
    return calls, answers


def waited(requests, answers):
    """The seconds that all the requests together waited for their answers."""
    total = 0.0
    for (arrival, prompt), (how, answered) in zip(requests, answers):
        total += answered - arrival
    return total


if __name__ == "__main__":
    shipped_calls, shipped = serve_shipped(REQUESTS, DURATION)
    calls, answers = serve(REQUESTS, DURATION)
    prompts = []
    for arrival, prompt in REQUESTS:
        if prompt not in prompts:
            prompts.append(prompt)
    print(f"{len(REQUESTS)} requests for {len(prompts)} different prompts; a model call takes {DURATION} seconds")

    print(f"\n{'arrives':<9}{'prompt':<16}{'as shipped':<22}with the rule")
    for (arrival, prompt), (how_shipped, at_shipped), (how, at) in zip(REQUESTS, shipped, answers):
        print(f"{arrival:<9}{prompt:<16}{how_shipped + ', answered ' + str(round(at_shipped, 1)):<22}{how}, answered {round(at, 1)}")

    print(f"\nas shipped:    {shipped_calls} model calls; the requests waited {waited(REQUESTS, shipped):.1f} seconds in all")
    print(f"with the rule: {calls} model calls; the requests waited {waited(REQUESTS, answers):.1f} seconds in all")

    assert (shipped_calls, calls) == (9, 2)
    assert calls == len(prompts), "one call for each prompt"
    assert waited(REQUESTS, answers) < waited(REQUESTS, shipped), "a request that waits for a call in flight is answered sooner than by a call of its own"
    print("\nOK")
