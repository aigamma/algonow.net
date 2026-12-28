"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/key-the-cache-by-everything-that-changes-the-answer/python/src/cache_key')

top = '''import hashlib
import json
import sys

FIELDS = ("tenant", "model", "system", "params", "prompt")

COLD = {"temperature": 0, "max_tokens": 200}
WARM = {"temperature": 0.8, "max_tokens": 200}
BARE = {"max_tokens": 200}
ROWS = [    # id, tenant, model, system prompt, params, prompt
    (1, "acme", "m1", "s1", COLD, "refund time?"),
    (2, "acme", "m1", "s1", COLD, "refund time?"),
    (3, "acme", "m1", "s1", WARM, "name a slogan"),
    (4, "acme", "m1", "s1", WARM, "name a slogan"),
    (5, "acme", "m1", "s1", WARM, "name a slogan"),
    (6, "acme", "m1", "s1", BARE, "refund time?"),
    (7, "acme", "m1", "s1", BARE, "refund time?"),
]
REQUESTS = []
for number, tenant, model, system, params, prompt in ROWS:
    REQUESTS.append({"id": number, "tenant": tenant, "model": model, "system": system,
                     "params": params, "prompt": prompt})


def by_all(request):
    """The key of a request: every field that changes the answer, as
    JSON with the names in sorted order, hashed to one length."""
    kept = {}
    for name in FIELDS:
        kept[name] = request[name]
    text = json.dumps(kept, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A request can ask the model to vary its answers: with a temperature
above zero every call gives another answer, and that is what the caller
wants. As shipped the cache keeps the first of them and gives it to
everybody who asks the same. Change cacheable so that a request with a
temperature above zero is answered by a call every time, and its answer
is not kept. A request that names no temperature counts as zero.

Expected:   2 from the cache, 5 calls of the model
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a request with a temperature above
zero is not answered from the cache, and its answer is not kept.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def cacheable(request):
    """Your change goes here. As shipped: every request may be answered
    from the cache, and every answer is kept."""
    return True


'''
answer = '''# --- answer begins ---
def cacheable(request):
    """Whether a request may be answered from the cache: only when its
    temperature is zero, or it names none. An answer that is meant to
    vary is made anew every time."""
    return request["params"].get("temperature", 0) == 0
# --- answer ends ---


'''
main = '''def serve(requests):
    """Answers each request by a call of the model when it may not be
    kept, and else from the cache when its key is there. Gives a pair
    for each request: whether it came from the cache, and the number of
    the call that its answer comes from."""
    cache, served, calls = {}, [], 0
    for request in requests:
        if not cacheable(request):
            calls += 1
            served.append((False, calls))
            continue
        name = by_all(request)
        if name in cache:
            served.append((True, cache[name]))
        else:
            calls += 1
            cache[name] = calls
            served.append((False, calls))
    return served


if __name__ == "__main__":
    got = serve([REQUESTS[2], REQUESTS[2]])
    if got != [(False, 1), (False, 2)]:
        print(f"NOT OK: two requests with a temperature of 0.8 are served as {got}; the second "
              "must be a call of its own, since the caller asks for another answer every time")
        sys.exit(1)
    got = serve([REQUESTS[0], REQUESTS[0]])
    if got != [(False, 1), (True, 1)]:
        print(f"NOT OK: two requests with a temperature of 0 are served as {got}; the second "
              "must come from the cache, since nothing in the answer varies")
        sys.exit(1)
    try:
        got = serve([REQUESTS[5], REQUESTS[5]])
    except KeyError:
        got = "a KeyError"
    if got != [(False, 1), (True, 1)]:
        print(f"NOT OK: two requests that name no temperature are served as {got}; no "
              "temperature counts as zero, so the second must come from the cache")
        sys.exit(1)
    still = dict(REQUESTS[0])
    still["params"] = {"temperature": 0.0, "max_tokens": 200}
    got = serve([still, still])
    if got != [(False, 1), (True, 1)]:
        print(f"NOT OK: two requests with a temperature of 0.0 are served as {got}; zero "
              "written with a point is zero too, so the second must come from the cache")
        sys.exit(1)
    served = serve(REQUESTS)
    hits = 0
    print(f"{'id':>2}  {'temperature':<13}answered by")
    for request, (cached, call) in zip(REQUESTS, served, strict=True):
        hits += cached
        heat = request["params"].get("temperature", "none")
        print(f"{request['id']:>2}  {heat!s:<13}{'the cache, call' if cached else 'call'} {call}")
    print(f"{hits} from the cache, {len(served) - hits} calls of the model")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Cache key lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
day of requests. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
