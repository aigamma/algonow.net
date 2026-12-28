"""The trace that the animation must replay, derived from the lesson files:
for each request what it asks for and how it is answered as shipped and with
the rule; how many requests come from the cache each way, how many of those
with an answer made for other settings, and how many calls of the model there
are; then the requests of the practice variation with both versions. And, for
the port of the functions that the animation runs on, what Python gives for
other requests."""
import json

from cache_key import practice_answer, solution, starter

BASE = {"id": 1, "tenant": "acme", "model": "m1", "system": "s1", "params": {"temperature": 0, "max_tokens": 200}, "prompt": "refund time?"}


def other(**changed):
    """The base request with some fields changed."""
    request = dict(BASE)
    request.update(changed)
    return request


# Requests made by hand, each for one purpose: the same content with its names in another order, a field that does
# not change the answer, each field that does, lists and dictionaries inside the params, and texts with marks that
# JSON has to escape.
MADE = [
    BASE,
    {"prompt": "refund time?", "params": {"max_tokens": 200, "temperature": 0}, "system": "s1", "model": "m1", "tenant": "acme", "id": 2},
    other(id=3, user="u7"),
    other(tenant="bolt"),
    other(model="m2"),
    other(system="s2"),
    other(prompt="invoice copy?"),
    other(params={"temperature": 0, "max_tokens": 50}),
    other(params={"temperature": 0.8, "max_tokens": 200}),
    other(params={"max_tokens": 200}),
    other(params={"max_tokens": 200, "stop": ["b", "a"], "tools": {"second": 2, "first": {"z": 1, "a": None}}, "stream": True}),
    other(params={"stream": True, "tools": {"first": {"a": None, "z": 1}, "second": 2}, "stop": ["b", "a"], "max_tokens": 200}),
    other(params={"max_tokens": 200, "stop": ["a", "b"], "tools": {"second": 2, "first": {"z": 1, "a": None}}, "stream": True}),
    other(prompt='say "hi"\\now\n'),
    other(prompt=""),
    other(tenant="Acme"),
    other(prompt="refund time? "),
    other(params={"temperature": 0.25, "max_tokens": 200, "top_p": 1.5}),
]
LISTS = [
    [0, 1, 3, 3, 4, 0, 5, 5, 7, 7, 6],
    [8, 8, 9, 9, 0],
    [10, 11, 12, 12, 2, 0],
    [],
    [13, 14, 15, 16, 13, 14, 15, 16],
]


def tried(function, *given):
    """What a function gives, or the name of its error and what it says."""
    try:
        return function(*given)
    except (KeyError, TypeError, ValueError) as error:
        return {"error": type(error).__name__, "says": str(error)}


def text_of(request):
    """The text that by_all hashes, made here a second time."""
    return json.dumps({name: request[name] for name in solution.FIELDS}, sort_keys=True, separators=(",", ":"))


def derive_trace():
    requests = solution.REQUESTS
    before, after = solution.serve(requests, solution.by_prompt), solution.serve(requests, solution.by_all)
    rows = []
    for request, old, new in zip(requests, before, after, strict=True):
        rows.append({"id": request["id"], "prompt": request["prompt"], "asked": solution.made_for(request), "shipped": {"cached": old[0], "settings": old[1], "told": solution.told(request, old)},
                     "rule": {"cached": new[0], "settings": new[1], "told": solution.told(request, new)}})
    counts = {}
    for name, pairs in (("shipped", before), ("rule", after)):
        hits, wrong = solution.counted(requests, pairs)
        counts[name] = [hits, wrong, len(requests) - hits]
    shipped, answer = starter.serve(starter.REQUESTS), practice_answer.serve(practice_answer.REQUESTS)
    practice = {"requests": [{"id": request["id"], "temperature": str(request["params"].get("temperature", "none")), "shipped": list(old), "answer": list(new)} for request, old, new in zip(starter.REQUESTS, shipped, answer, strict=True)]}
    for name, pairs in (("shipped", shipped), ("answer", answer)):
        hits = sum(1 for cached, call in pairs if cached)
        practice[name] = [hits, len(pairs) - hits]
    return {"requests": rows, "counts": counts, "practice": practice}


def derive_checking():
    """What Python gives, for the port to be held against: for requests made by hand the text that the key is made
    of and the key itself; for lists of those requests how each is served as shipped and with the rule, and by both
    versions of the practice variation; and what a request without one of the fields gives."""
    served = []
    for places in LISTS:
        requests = [MADE[place] for place in places]
        served.append([places, [list(pair) for pair in solution.serve(requests, solution.by_prompt)], [list(pair) for pair in solution.serve(requests, solution.by_all)],
                       [solution.told(request, pair) for request, pair in zip(requests, solution.serve(requests, solution.by_all))], list(solution.counted(requests, solution.serve(requests, solution.by_prompt))),
                       [list(pair) for pair in starter.serve(requests)], [list(pair) for pair in practice_answer.serve(requests)]])
    lacking = [{"prompt": "x"}, {"tenant": "acme", "model": "m1", "system": "s1", "prompt": "x"}, {"tenant": "acme", "model": "m1", "system": "s1", "params": {}}]
    return {"texts": [[request, text_of(request), solution.by_all(request), solution.by_prompt(request), solution.made_for(request), starter.cacheable(request), practice_answer.cacheable(request)] for request in MADE],
            "served": served, "refused": [[request, tried(solution.by_all, request)] for request in lacking]}
