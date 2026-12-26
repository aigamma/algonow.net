"""Answer to the practice variation: key_with_plan puts the plan between the
priority and the arrival. Everything outside the marked region is the
practice starter, unchanged. Run alone: python practice_answer.py
"""
import heapq
import sys

PAID = {"w8n", "p3r"}           # the ids of the requests from accounts on the paid plan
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


# --- answer begins ---
def key_with_plan(request, arrival, paid):
    """The priority, then 0 for a paid request and 1 for any other, then
    the number of the arrival, and the id last."""
    plan = 1
    if request["id"] in paid:
        plan = 0
    return (PRIORITY[request["kind"]], plan, arrival, request["id"])
# --- answer ends ---


def order_for(paid):
    """The ids in the order in which the requests are served, when the
    requests in `paid` are on the paid plan."""
    def make_key(request, arrival):
        return key_with_plan(request, arrival, paid)
    return " ".join(served(REQUESTS, make_key))


if __name__ == "__main__":
    order = order_for(PAID)
    if not order.startswith("w8n "):
        print(f"NOT OK: w8n is a paid chat request, so it is served first of all; got: {order}")
        sys.exit(1)
    if order != "w8n m2c b4q t1a e5w p3r k7f d9x":
        print(f"NOT OK: the kinds keep their order, and inside a kind the paid requests go first and the others follow as they came: w8n m2c b4q, t1a e5w, p3r k7f d9x; got: {order}")
        sys.exit(1)
    both = order_for({"m2c", "b4q"})
    if not both.startswith("m2c b4q w8n"):
        print(f"NOT OK: two paid requests of a kind are served in order of arrival, and m2c came before b4q; got: {both}")
        sys.exit(1)

    print(f"paid requests:  {' '.join(sorted(PAID))}")
    print(f"with the rule:  {' '.join(served(REQUESTS, key))}")
    print(f"with the plan:  {order}")
    print("\nOK")
