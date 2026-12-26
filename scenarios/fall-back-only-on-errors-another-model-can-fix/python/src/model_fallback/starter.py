"""Practice: change one behavior of the worked example.

Some requests must not go to the small model: it cannot use the tools that
the request needs. Write ask_within: like ask, and the chain ends at the
weakest model that may answer this request. If no model up to that one
answers, nobody does.

Hint: models.index(weakest) is the place of that model in the list, counted
from 0. A slice up to that place plus one is the part of the chain that may
answer. Hand that part to ask.

Expected: with medium as the weakest model, r4 gets no answer, where the
small model answered it before, and r2 is still answered by the medium one.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def ask_within(request, models, weakest):
    """Your change goes here. As shipped it is the worked example's ask, and
    any model may answer."""
    return ask(request, models)


def outcome(request, weakest):
    """Who answers a request when the chain ends at `weakest`, as a text."""
    try:
        result = ask_within(request, MODELS, weakest)
    except ValueError as error:
        return "passed on: " + type(error).__name__
    except RuntimeError:
        return "no model answers"
    if not result:
        return "nothing at all"
    return result["model"] + " answers"


if __name__ == "__main__":
    if outcome(REQUESTS[3], "medium") != "no model answers":
        print(f"NOT OK: r4 may go no further than the medium model, and large and medium both fail it; got: {outcome(REQUESTS[3], 'medium')}")
        print("Cut the list of models after the weakest one that may answer, and hand that part to ask.")
        sys.exit(1)
    if outcome(REQUESTS[1], "medium") != "medium answers":
        print(f"NOT OK: the weakest model that may answer is still allowed to; for r2 got: {outcome(REQUESTS[1], 'medium')}")
        sys.exit(1)
    if outcome(REQUESTS[3], "small") != "small answers" or outcome(REQUESTS[0], "large") != "large answers":
        print(f"NOT OK: with small as the weakest model nothing changes, and with large only the large model is asked; got: {outcome(REQUESTS[3], 'small')}, and {outcome(REQUESTS[0], 'large')}")
        sys.exit(1)
    if outcome(REQUESTS[2], "medium") != "passed on: ValueError":
        print(f"NOT OK: a request that is wrong is still passed on at once; for r3 got: {outcome(REQUESTS[2], 'medium')}")
        sys.exit(1)

    print(f"{'request':<9}{'any model':<26}no further than medium")
    for request in REQUESTS:
        print(f"{request['id']:<9}{outcome(request, 'small'):<26}{outcome(request, 'medium')}")
    print("\nOK")
