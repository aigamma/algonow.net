"""Key the cache by everything that changes the answer.

Orbit's gateway keeps the answers of the model in a cache, under the
prompt. Then a second customer came, a new model took a share of the
traffic, the system prompt got a second version, and some requests asked
for a shorter answer. The prompt was the same in all of them, so the
cache gave each one the answer that was made for the first.

The rule: the key is made of every field that changes the answer, in one
fixed form, so that equal requests give equal keys and other requests
give other keys.

Run alone: python solution.py
"""
import hashlib
import json

FIELDS = ("tenant", "model", "system", "params", "prompt")

LONG = {"temperature": 0, "max_tokens": 200}
ROWS = [    # id, tenant, model, system prompt, params, prompt
    (1, "acme", "m1", "s1", LONG, "refund time?"),
    (2, "acme", "m1", "s1", {"max_tokens": 200, "temperature": 0}, "refund time?"),
    (3, "bolt", "m1", "s1", LONG, "refund time?"),
    (4, "acme", "m2", "s1", LONG, "refund time?"),
    (5, "acme", "m1", "s2", LONG, "refund time?"),
    (6, "acme", "m1", "s1", {"temperature": 0, "max_tokens": 50}, "refund time?"),
    (7, "bolt", "m1", "s1", LONG, "invoice copy?"),
    (8, "bolt", "m1", "s1", LONG, "refund time?"),
    (9, "acme", "m1", "s2", LONG, "refund time?"),
]
REQUESTS = []
for number, tenant, model, system, params, prompt in ROWS:
    REQUESTS.append({"id": number, "tenant": tenant, "model": model, "system": system,
                     "params": params, "prompt": prompt})


def by_prompt(request):
    """As shipped: the key is the prompt alone."""
    return request["prompt"]


def by_all(request):
    """The rule: the key is made of every field that changes the answer.
    The fields are written as JSON with their names in sorted order, so
    that two requests with the same content give the same text, and the
    text is hashed to a key of one length."""
    kept = {}
    for name in FIELDS:
        kept[name] = request[name]
    text = json.dumps(kept, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def made_for(request):
    """The settings that an answer is made for, in a few words. It stands
    in for the answer of the model, which depends on all of them."""
    limit = request["params"]["max_tokens"]
    return f"{request['tenant']} {request['model']} {request['system']} {limit}"


def serve(requests, key):
    """Answers each request from the cache when its key is there, and by
    a call of the model when it is not. Gives a pair for each request:
    whether it came from the cache, and what its answer was made for."""
    cache, served = {}, []
    for request in requests:
        name = key(request)
        if name in cache:
            served.append((True, cache[name]))
        else:
            cache[name] = made_for(request)
            served.append((False, cache[name]))
    return served


def told(request, pair):
    """One answer in words: a call, the cache, or the cache with the
    settings that the answer was made for when they are not those of
    the request."""
    cached, settings = pair
    if not cached:
        return "call"
    if settings == made_for(request):
        return "cache"
    return f"cache: {settings}"


def counted(requests, served):
    """How many requests came from the cache, and how many of those got
    an answer that was made for other settings."""
    hits, other = 0, 0
    for request, (cached, settings) in zip(requests, served, strict=True):
        if cached:
            hits += 1
            if settings != made_for(request):
                other += 1
    return hits, other


if __name__ == "__main__":
    kept = repr(REQUESTS)
    before, after = serve(REQUESTS, by_prompt), serve(REQUESTS, by_all)
    print(f"{'id':>2}  {'prompt':<15}{'asked for':<17}{'as shipped':<24}with the rule")
    for request, old, new in zip(REQUESTS, before, after, strict=True):
        start = f"{request['id']:>2}  {request['prompt']:<15}{made_for(request):<17}"
        print(f"{start}{told(request, old):<24}{told(request, new)}")
    print()
    for label, served in (("as shipped", before), ("with the rule", after)):
        hits, other = counted(REQUESTS, served)
        print(f"{label}: {hits} of {len(served)} from the cache, {other} of them made for other "
              f"settings, and {len(served) - hits} calls of the model")

    assert counted(REQUESTS, before) == (7, 6), "seven from the cache, six of them for others"
    assert counted(REQUESTS, after) == (3, 0), "three from the cache, and every one its own"
    assert by_all(REQUESTS[0]) == by_all(REQUESTS[1]), "the same content in another order"
    assert by_all(REQUESTS[0]) != by_all(REQUESTS[5]), "another limit is another answer"
    assert len(by_all(REQUESTS[0])) == 64, "a key has one length, whatever the prompt"
    assert by_prompt(REQUESTS[0]) == by_prompt(REQUESTS[3]), "as shipped a new model is not seen"
    assert told(REQUESTS[2], before[2]) == "cache: acme m1 s1 200", "bolt gets the answer of acme"
    assert told(REQUESTS[7], after[7]) == "cache", "bolt gets its own answer the second time"
    assert repr(REQUESTS) == kept, "the input is as it was"
    print("OK")
