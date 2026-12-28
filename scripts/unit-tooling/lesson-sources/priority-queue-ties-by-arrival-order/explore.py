import heapq, itertools, random
REQUESTS = [
    {"id": "r1", "kind": "batch"}, {"id": "r2", "kind": "chat"}, {"id": "r3", "kind": "batch"},
    {"id": "r4", "kind": "chat"}, {"id": "r5", "kind": "embed"}, {"id": "r6", "kind": "chat"},
    {"id": "r7", "kind": "batch"}, {"id": "r8", "kind": "embed"},
]
PRIORITY = {"chat": 0, "embed": 1, "batch": 2}
def shipped(requests):
    heap, order, pushed = [], [], 0
    try:
        for request in requests:
            heapq.heappush(heap, (PRIORITY[request["kind"]], request)); pushed += 1
        while heap:
            order.append(heapq.heappop(heap)[1]["id"])
    except TypeError as error:
        return pushed, order, str(error)
    return pushed, order, None
def rule(requests):
    heap = []
    for arrival, request in enumerate(requests):
        heapq.heappush(heap, (PRIORITY[request["kind"]], arrival, request))
    order = []
    while heap:
        order.append(heapq.heappop(heap)[2]["id"])
    return order
print(shipped(REQUESTS)); print(rule(REQUESTS))
print('distinct priorities:', shipped(REQUESTS[:1] + REQUESTS[1:2] + REQUESTS[4:5]))
# how many requests before the first failure, over random traffic
rng = random.Random(5001); first = []
for _ in range(2000):
    reqs = [{"id": f"q{i}", "kind": rng.choices(["chat", "embed", "batch"], [0.6, 0.25, 0.15])[0]} for i in range(200)]
    pushed, order, error = shipped(reqs)
    first.append((pushed, len(order)))
import collections
print('pushed before failure:', collections.Counter(p for p, o in first).most_common(8))
# strings instead of dicts: silent wrong order
ids = ["r10", "r9", "r11"]
heap = []
for i in ids: heapq.heappush(heap, (0, i))
print('strings, same priority:', [heapq.heappop(heap)[1] for _ in range(3)], 'arrival order was', ids)
# sorted() is stable: an alternative without a heap
print(sorted(REQUESTS, key=lambda r: PRIORITY[r["kind"]])[0]["id"], [r["id"] for r in sorted(REQUESTS, key=lambda r: PRIORITY[r["kind"]])])
