"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/priority-queue-ties-by-arrival-order/python/src/request_queue')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
KS = '    return (PRIORITY[request["kind"]], request["id"])\n'
add(S, KS, '    return (PRIORITY[request["kind"]], arrival, request["id"])\n', 'what shipped is no longer what shipped')
add(S, KS, '    return (request["id"], PRIORITY[request["kind"]])\n', 'as shipped, the id comes before the priority')
K = '    return (PRIORITY[request["kind"]], arrival, request["id"])\n\n\ndef served('
add(S, K, K.replace('(PRIORITY[request["kind"]], arrival, request["id"])', '(PRIORITY[request["kind"]], request["id"], arrival)'), 'the id comes before the arrival')
add(S, K, K.replace('(PRIORITY[request["kind"]], arrival, request["id"])', '(arrival, PRIORITY[request["kind"]], request["id"])'), 'the arrival comes before the priority')
add(S, K, K.replace('(PRIORITY[request["kind"]], arrival, request["id"])', '(PRIORITY[request["kind"]], -arrival, request["id"])'), 'the newest request of a kind is served first')
add(S, K, K.replace('(PRIORITY[request["kind"]], arrival, request["id"])', '(-PRIORITY[request["kind"]], arrival, request["id"])'), 'batch is served before chat')
add(S, K, K.replace('(PRIORITY[request["kind"]], arrival, request["id"])', '(PRIORITY[request["kind"]], arrival, request["kind"])'), 'the kind is the last thing in a key, not the id')
add(S, 'PRIORITY = {"chat": 0, "embed": 1, "batch": 2}', 'PRIORITY = {"chat": 0, "embed": 2, "batch": 1}', 'batch is served before embed')
V = '    for arrival, request in enumerate(requests):\n        heapq.heappush(heap, make_key(request, arrival))\n'
add(S, V, V.replace('make_key(request, arrival)', 'make_key(request, 0)'), 'every request gets the arrival 0')
add(S, V, V.replace('enumerate(requests)', 'enumerate(reversed(requests))'), 'the requests are numbered from the last one')
add(S, V, V.replace('heapq.heappush(heap, make_key(request, arrival))', 'heap.append(make_key(request, arrival))'), 'the keys are appended to a plain list')
P = '        entry = heapq.heappop(heap)\n        order.append(entry[-1])\n'
add(S, P, P.replace('heapq.heappop(heap)', 'heap.pop()'), 'the last entry of the list is taken, not the smallest')
add(S, P, P.replace('heapq.heappop(heap)', 'heap.pop(0)'), 'the first entry is cut off without mending the heap')
add(S, P, P.replace('entry[-1]', 'entry[0]'), 'the priority is returned in place of the id')
add(S, '    while heap:\n        entry = heapq.heappop(heap)\n', '    while len(heap) > 1:\n        entry = heapq.heappop(heap)\n', 'the last request is never served')
add(S, '        if kinds[name] == kind:\n            names.append(name)\n', '        if kinds[name] != kind:\n            names.append(name)\n', 'of_kind returns the other kinds')
add(S, '            if was[place] != came[place]:\n                out_of_turn += 1\n', '            if was[place] == came[place]:\n                out_of_turn += 1\n', 'the requests in their turn are counted')
add(S, '    old = served(REQUESTS, key_shipped)\n', '    old = served(REQUESTS, key)\n', 'the output shows the rule in both columns')
add(S, "{' '.join(was):<15}{' '.join(now)}", "{' '.join(now):<15}{' '.join(was)}", 'the two columns of the table are swapped')
add(S, '    for kind in PRIORITY:\n        came = of_kind(arrived, REQUESTS, kind)\n', '    for kind in sorted(PRIORITY):\n        came = of_kind(arrived, REQUESTS, kind)\n', 'the table lists the kinds by name, not by priority')

A = 'practice_answer.py'
W = '    plan = 1\n    if request["id"] in paid:\n        plan = 0\n    return (PRIORITY[request["kind"]], plan, arrival, request["id"])\n'
add(A, W, W.replace('(PRIORITY[request["kind"]], plan, arrival, request["id"])', '(plan, PRIORITY[request["kind"]], arrival, request["id"])'), 'answer: the plan comes before the priority')
add(A, W, W.replace('(PRIORITY[request["kind"]], plan, arrival, request["id"])', '(PRIORITY[request["kind"]], arrival, plan, request["id"])'), 'answer: the plan comes after the arrival')
add(A, W, W.replace('(PRIORITY[request["kind"]], plan, arrival, request["id"])', '(PRIORITY[request["kind"]], plan, request["id"])'), 'answer: the arrival is left out')
add(A, W, W.replace('    plan = 1\n    if request["id"] in paid:\n        plan = 0\n', '    plan = 0\n    if request["id"] in paid:\n        plan = 1\n'), 'answer: the paid requests get the higher number')
add(A, W, W.replace('if request["id"] in paid:', 'if request["id"] in PAID:'), 'answer: the paid requests are written into it')
add(A, W, W.replace('if request["id"] in paid:', 'if request["kind"] in paid:'), 'answer: the kind is looked up among the paid ids')
add(A, W, W.replace('if request["id"] in paid:', 'if paid:'), 'answer: every request is paid when any is')
add(A, 'PAID = {"w8n", "p3r"} ', 'PAID = {"w8n", "d9x"} ', 'answer: another request is on the paid plan')
add(A, "    print(f\"paid requests:  {' '.join(sorted(PAID))}\")\n", "    print(f\"paid requests:  {' '.join(PAID)}\")\n", 'answer: a set is printed in the order it happens to have')
add(A, "    print(f\"with the rule:  {' '.join(served(REQUESTS, key))}\")\n", "    print(f\"with the rule:  {order}\")\n", 'answer: both lines of the output show the same order')
add(A, '    return (PRIORITY[request["kind"]], arrival, request["id"])\n\n\ndef served(', '    return (PRIORITY[request["kind"]], -arrival, request["id"])\n\n\ndef served(', 'answer: its own key serves the newest first')
add(A, '        order.append(entry[-1])\n', '        order.append(entry[-1].upper())\n', 'answer: its own served changes the ids')

T = 'starter.py'
add(T, '    if not order.startswith("w8n "):\n', '    if order.startswith("w8n "):\n', 'starter: the first check is turned around')
add(T, '    if order != "w8n m2c b4q t1a e5w p3r k7f d9x":\n', '    if order == "w8n m2c b4q t1a e5w p3r k7f d9x":\n', 'starter: the second check is turned around')
add(T, '    if order != "w8n m2c b4q t1a e5w p3r k7f d9x":\n', '    if not order.startswith("w8n m2c b4q"):\n', 'starter: the second check looks at chat only')
add(T, '    both = order_for({"m2c", "b4q"})\n', '    both = order_for({"m2c", "w8n"})\n', 'starter: the third check uses two requests whose ids rise with their arrival')
add(T, '    if not both.startswith("m2c b4q w8n"):\n', '    if both.startswith("m2c b4q w8n"):\n', 'starter: the third check is turned around')
add(T, '    return key(request, arrival)\n\n\ndef order_for(', '    return (0, arrival, request["id"])\n\n\ndef order_for(', 'starter: the stub forgets the priority')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-request-queue.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
