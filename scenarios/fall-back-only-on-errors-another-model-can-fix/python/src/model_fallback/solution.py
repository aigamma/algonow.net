"""Worked example: fall back to another model only when another model can help.

Orbit's assistant asks a large model, and when that fails it falls back to a
medium one, and then to a small one. The fallback caught every error. Then a
release built requests with a field missing. The large model refused them,
the medium model refused them, and the small model, which is less strict,
answered. For two days those users got the weakest model, at three calls for
each request, and not one error was reported. This file falls back only when
a model timed out or was busy. A request that is wrong is wrong for every
model, so that error is passed on at once.

Input: four requests, inline. A stand-in for the model API says what each
model does with each request.
Output: for each request who answers and after how many calls, as shipped and
with the rule, and the calls in all.
Run alone: python solution.py
"""

MODELS = ["large", "medium", "small"]
# What each model does with each request: it answers, times out, is busy, or
# refuses the request as wrong. A model that is not named answers.
REQUESTS = [
    {"id": "r1", "what": "all is well", "does": {}},
    {"id": "r2", "what": "the large model is slow", "does": {"large": "times out"}},
    {"id": "r3", "what": "a field is missing", "does": {"large": "refuses", "medium": "refuses"}},
    {"id": "r4", "what": "two models are down", "does": {"large": "is busy", "medium": "times out"}},
]
CALLS = []          # every call that reaches a model, as (request id, model)


def call(model, request):
    """A stand-in for the model API. It answers, or raises the error that a
    client library would raise."""
    CALLS.append((request["id"], model))
    does = request["does"].get(model, "answers")
    if does == "times out":
        raise TimeoutError(f"{model} did not answer in time")
    if does == "is busy":
        raise ConnectionError(f"{model} is busy")
    if does == "refuses":
        raise ValueError(f"{model} refused the request: the field messages is missing")
    return f"an answer from {model}"


def ask_shipped(request, models):
    """What shipped: whatever goes wrong, try the next model."""
    for model in models:
        try:
            return {"model": model, "answer": call(model, request)}
        except Exception:
            continue
    raise RuntimeError("no model answered")


def ask(request, models):
    """Try the models in order, and go on to the next one only when a model
    timed out or was busy. Any other error is passed on at once. The result
    says which model answered, and what failed before it."""
    failed = []
    for model in models:
        try:
            return {"model": model, "answer": call(model, request), "failed": failed}
        except (TimeoutError, ConnectionError) as error:
            failed.append(f"{model}: {type(error).__name__}")
    raise RuntimeError(f"no model answered ({', '.join(failed)})")


if __name__ == "__main__":
    totals = []
    for label, function in (("as shipped", ask_shipped), ("with the rule", ask)):
        print(f"{label}:")
        start = len(CALLS)
        for request in REQUESTS:
            before = len(CALLS)
            try:
                outcome = function(request, MODELS)["model"] + " answers"
            except ValueError as error:
                outcome = "passed on: " + type(error).__name__
            print(f"  {request['id']}  {request['what']:<25}{outcome:<24}calls: {len(CALLS) - before}")
        totals.append(len(CALLS) - start)
    print(f"\ncalls for the four requests: {totals[0]} as shipped, {totals[1]} with the rule")
    print(f"r4, what failed before the answer: {'; '.join(ask(REQUESTS[3], MODELS)['failed'])}")
    try:
        ask(REQUESTS[2], MODELS)
    except ValueError as error:
        print(f"r3, the error that is passed on: {error}")

    assert ask_shipped(REQUESTS[2], MODELS)["model"] == "small", "as shipped, the weakest model answers a request that is wrong"
    assert ask(REQUESTS[1], MODELS)["model"] == "medium"
    assert totals == [9, 7]
    print("\nOK")
