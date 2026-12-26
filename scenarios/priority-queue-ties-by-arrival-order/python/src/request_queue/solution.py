"""Worked example: break ties in a priority queue by order of arrival.

Orbit's model gateway serves chat before embedding jobs, and those before
batch jobs. Its queue was a heap of pairs: the priority of a request, and
its id. When two requests have the same priority, a heap compares the next
thing in the pair, and that was the id. So inside a kind, requests were
served in the order of their ids, which is no order at all: a request
could sit in the queue while newer ones of its kind went past it. This file
puts the number of the arrival between the priority and the id, so that a
tie is decided by who came first.

Input: eight requests in the order in which they arrived, inline.
Output: the order in which they are served, as shipped and with the rule.
Run alone: python solution.py
"""
import heapq

PRIORITY = {"chat": 0, "embed": 1, "batch": 2}      # a lower number is served first

REQUESTS = [
    {"id": "k7f", "kind": "batch"},
    {"id": "m2c", "kind": "chat"},
    {"id": "d9x", "kind": "batch"},
    {"id": "b4q", "kind": "chat"},
    {"id": "t1a", "kind": "embed"},
    {"id": "w8n", "kind": "chat"},
    {"id": "p3r", "kind": "batch"},
    {"id": "e5w", "kind": "embed"},
]


def key_shipped(request, arrival):
    """What shipped: the priority, and then the id. Requests of the same
    priority come out in the order of their ids."""
    return (PRIORITY[request["kind"]], request["id"])


def key(request, arrival):
    """The priority, then the number of the arrival, and the id last:
    inside a priority, who came first is served first."""
    return (PRIORITY[request["kind"]], arrival, request["id"])


def served(requests, make_key):
    """The ids in the order in which a heap hands the requests out, when
    each request goes in under the key that `make_key` gives it. The id is
    the last thing in a key."""
    heap = []
    for arrival, request in enumerate(requests):
        heapq.heappush(heap, make_key(request, arrival))
    order = []
    while heap:
        entry = heapq.heappop(heap)
        order.append(entry[-1])
    return order


def of_kind(order, requests, kind):
    """The ids of one kind of request, in a given order."""
    kinds = {}
    for request in requests:
        kinds[request["id"]] = request["kind"]
    names = []
    for name in order:
        if kinds[name] == kind:
            names.append(name)
    return names


if __name__ == "__main__":
    arrived = []
    for request in REQUESTS:
        arrived.append(request["id"])
    old = served(REQUESTS, key_shipped)
    new = served(REQUESTS, key)
    print(f"arrived:        {' '.join(arrived)}")
    print(f"as shipped:     {' '.join(old)}")
    print(f"with the rule:  {' '.join(new)}\n")
    print(f"{'kind':<7}{'arrived':<15}{'as shipped':<15}{'with the rule'}")
    out_of_turn = 0
    for kind in PRIORITY:
        came = of_kind(arrived, REQUESTS, kind)
        was = of_kind(old, REQUESTS, kind)
        now = of_kind(new, REQUESTS, kind)
        for place in range(len(came)):
            if was[place] != came[place]:
                out_of_turn += 1
        print(f"{kind:<7}{' '.join(came):<15}{' '.join(was):<15}{' '.join(now)}")
    print(f"\nserved out of their turn inside a kind: {out_of_turn} of {len(REQUESTS)} requests as shipped, 0 with the rule")

    for kind in PRIORITY:
        assert of_kind(new, REQUESTS, kind) == of_kind(arrived, REQUESTS, kind), "inside a kind, first come is first served"
    assert of_kind(old, REQUESTS, "chat") == sorted(of_kind(arrived, REQUESTS, "chat")), "as shipped, the ids decide"
    assert new[:3] == of_kind(arrived, REQUESTS, "chat"), "and chat is served first"
    print("\nOK")
