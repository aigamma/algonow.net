"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/serve-by-due-time-so-chat-cannot-starve-a-batch-job/python/src/due_time')

top = '''import heapq
import sys

PATIENCE = {"chat": 0, "embed": 4, "batch": 8}    # seconds for which later requests go first

# Somebody waits for the batch job b1, and the chat request c4 comes
# from a nightly summary that can wait. Both say so themselves.
REQUESTS = [
    {"id": "c1", "at": 0, "kind": "chat", "work": 2},
    {"id": "b1", "at": 1, "kind": "batch", "work": 4, "patience": 2},
    {"id": "c2", "at": 2, "kind": "chat", "work": 2},
    {"id": "e1", "at": 3, "kind": "embed", "work": 2},
    {"id": "c3", "at": 4, "kind": "chat", "work": 2},
    {"id": "c4", "at": 6, "kind": "chat", "work": 2, "patience": 20},
    {"id": "c5", "at": 8, "kind": "chat", "work": 2},
    {"id": "c6", "at": 10, "kind": "chat", "work": 2},
    {"id": "c7", "at": 12, "kind": "chat", "work": 2},
    {"id": "c8", "at": 14, "kind": "chat", "work": 2},
]


def served(requests, key):
    """The second at which each request starts, by id and in the order
    in which one slot serves them. A request waits in a heap under its
    key, and between equal keys the one that came first goes first."""
    for before, after in zip(requests, requests[1:]):
        if after["at"] < before["at"]:
            raise ValueError(f"{after['id']} comes before {before['id']} and stands behind it")
    waiting = []
    starts = {}
    clock = 0
    place = 0
    while place < len(requests) or waiting:
        if not waiting:
            clock = max(clock, requests[place]["at"])
        while place < len(requests) and requests[place]["at"] <= clock:
            heapq.heappush(waiting, (key(requests[place]), place, requests[place]))
            place += 1
        request = heapq.heappop(waiting)[-1]
        if request["id"] in starts:
            raise ValueError(f"two requests have the id {request['id']}")
        starts[request["id"]] = clock
        clock += request["work"]
    return starts


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A request can now say how patient it is: some carry a patience of their
own, in seconds. As shipped, due looks at the kind alone, so a batch
job that somebody waits for is as patient as any batch job. Change due
so that a patience on the request counts in place of the patience of
its kind. A request without one keeps the patience of its kind.

Expected:   the batch job b1 waits 3 s and the chat request c4 14 s
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a patience on the request counts in
place of the patience of its kind.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def due(request):
    """Your change goes here. As shipped: the second a request comes,
    plus the patience of its kind."""
    return request["at"] + PATIENCE[request["kind"]]


'''
answer = '''# --- answer begins ---
def due(request):
    """The second at which a request is due: the second it comes, plus
    its own patience if it has one, and else the patience of its kind."""
    return request["at"] + request.get("patience", PATIENCE[request["kind"]])
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    own = due({"id": "x", "at": 1, "kind": "batch", "work": 1, "patience": 2})
    if own != 3:
        print(f"NOT OK: a batch job comes at second 1 with a patience of its own of 2 s: due "
              f"gives {own}; its own patience counts in place of that of its kind, which makes 3")
        sys.exit(1)
    none = due({"id": "x", "at": 5, "kind": "batch", "work": 1, "patience": 0})
    if none != 5:
        print(f"NOT OK: a batch job comes at second 5 with a patience of its own of 0 s: due "
              f"gives {none}; a patience of nothing is a patience too, and the job is due at 5")
        sys.exit(1)
    slow = due({"id": "x", "at": 4, "kind": "chat", "work": 1, "patience": 20})
    if slow != 24:
        print(f"NOT OK: a chat request comes at second 4 with a patience of its own of 20 s: due "
              f"gives {slow}; a patience longer than that of the kind counts as well: 24")
        sys.exit(1)
    try:
        plain = due({"id": "x", "at": 3, "kind": "embed", "work": 1})
    except KeyError:
        print("NOT OK: for a request without a patience of its own due raised an error; such a "
              "request has the patience of its kind")
        sys.exit(1)
    if plain != 7:
        print(f"NOT OK: an embedding job comes at second 3 without a patience of its own: due "
              f"gives {plain}; with the 4 s of its kind it is due at 7")
        sys.exit(1)
    starts = served(REQUESTS, due)
    print(f"{'request':<9}{'kind':<6}{'comes':>5}{'own':>5}{'due':>6}{'starts':>8}{'waits':>7}")
    for request in REQUESTS:
        name, at = request["id"], request["at"]
        print(f"{name:<9}{request['kind']:<6}{at:>5}{request.get('patience', '-'):>5}"
              f"{due(request):>6}{starts[name]:>8}{starts[name] - at:>7}")
    print(f"the batch job b1 waits {starts['b1'] - 1} s and the chat request c4 "
          f"{starts['c4'] - 6} s")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Due time lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
hour of requests with a burst of chat. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
