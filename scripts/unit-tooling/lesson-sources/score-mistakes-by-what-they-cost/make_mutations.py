"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-mistakes-by-what-they-cost/python/src/mistake_cost')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
RT = '    for true, queue in zip(truth, chosen):\n        if true == queue:\n            count += 1\n    return count\n'
add(S, RT, RT.replace('if true == queue:', 'if true != queue:'), 'right: the wrong answers are counted')
add(S, RT, RT.replace('count += 1', 'count += 2'), 'right: every right answer counts twice')
add(S, RT, RT.replace('zip(truth, chosen)', 'zip(truth, truth)'), 'right: the true queues are compared with themselves')
CF = '    for pair in zip(truth, chosen):\n        counts[pair] = counts.get(pair, 0) + 1\n    return counts\n'
add(S, CF, CF.replace('zip(truth, chosen)', 'zip(chosen, truth)'), 'confusion: the chosen queue comes first in a pair')
add(S, CF, CF.replace('counts.get(pair, 0) + 1', '1'), 'confusion: a pair is noted, and not counted')
add(S, CF, CF.replace('counts.get(pair, 0) + 1', 'counts.get(pair, 1) + 1'), 'confusion: the first ticket of a pair counts twice')
TC = '    for (true, queue), count in counts.items():\n        if true != queue:\n            total += count * cost[(true, queue)]\n    return total\n'
add(S, TC, TC.replace('total += count * cost[(true, queue)]', 'total += cost[(true, queue)]'), 'cost: every kind of mistake is charged once')
add(S, TC, TC.replace('cost[(true, queue)]', 'cost[(queue, true)]'), 'cost: the cost of the opposite mistake is charged')
add(S, TC, TC.replace('        if true != queue:\n            total += count * cost[(true, queue)]\n', '        total += count * cost[(true, queue)]\n'), 'cost: a right answer is looked up in the table of costs')
add(S, TC, TC.replace('total += count * cost[(true, queue)]', 'total = count * cost[(true, queue)]'), 'cost: only the last kind of mistake counts')
add(S, TC, TC.replace('cost[(true, queue)]', 'cost.get((true, queue), 0)'), 'cost: a mistake without a cost is free')
add(S, TC, TC.replace('total += count * cost[(true, queue)]', 'total += count'), 'cost: every mistake costs one')
add(S, '    return max(models, key=lambda name: right(truth, models[name]))\n', '    return min(models, key=lambda name: right(truth, models[name]))\n', 'as shipped: the model with the fewest right answers')
add(S, '    return max(models, key=lambda name: right(truth, models[name]))\n', '    return max(sorted(models, reverse=True), key=lambda name: right(truth, models[name]))\n', 'as shipped: of two equal models the last name')
BC = '    return min(models, key=lambda name: total_cost(confusion(truth, models[name]), cost))\n'
add(S, BC, BC.replace('min(models', 'max(models'), 'by cost: the model with the dearest mistakes')
add(S, BC, BC.replace('confusion(truth, models[name])', 'confusion(models[name], truth)'), 'by cost: the table is made the other way round')
add(S, BC, BC.replace('total_cost(confusion(truth, models[name]), cost)', 'len(truth) - right(truth, models[name])'), 'by cost: the mistakes are counted and not priced')
add(S, '    ("outage", "question"): 60,\n', '    ("outage", "question"): 6,\n', 'an outage that is filed as a question costs six minutes')
add(S, '    ("billing", "question"): 10,\n', '    ("billing", "question"): 100,\n', 'a billing ticket that is filed as a question costs a hundred minutes')
add(S, 'QUEUES = ["outage", "billing", "question"]\n', 'QUEUES = ["billing", "outage", "question"]\n', 'the queues stand in another order')
add(S, 'TRUTH = ["outage", "question", "billing", "question", "outage",', 'TRUTH = ["outage", "question", "billing", "question", "billing",', 'one true queue of the input is changed')
add(S, '    "A": ["outage", "question", "billing", "question", "question", "billing",', '    "A": ["outage", "question", "billing", "question", "outage", "billing",', 'one answer of model A is changed')
add(S, "                line += f\"{counts.get((true, queue), 0):<10}\"\n", "                line += f\"{counts.get((queue, true), 0):<10}\"\n", 'the output prints the table the other way round')
add(S, "    print(f\"mistakes: {len(TRUTH) - correct}, and they cost {costs[name]} minutes\")\n" if False else "{len(TRUTH) - correct}, and they cost", "{correct}, and they cost", 'the output gives the right answers as the mistakes')
add(S, 'with {costs[cheapest]} minutes against {costs[shipped]}")\n', 'with {costs[shipped]} minutes against {costs[cheapest]}")\n', 'the output gives the two costs the other way round')
add(S, "{correct / len(TRUTH):.0%}", "{correct / len(QUEUES):.0%}", 'the output divides the right answers by the number of queues')
add(S, '    shipped = by_accuracy(TRUTH, MODELS)\n', '    shipped = by_cost(TRUTH, MODELS, COST)\n', 'the output picks by cost both times')

A = 'practice_answer.py'
EC = '    total = 0.0\n    for true in QUEUES:\n        if true != queue:\n            total += chances[true] * cost[(true, queue)]\n    return total\n# --- answer ends ---'
add(A, EC, EC.replace('cost[(true, queue)]', 'cost[(queue, true)]'), 'answer: the cost of the opposite mistake')
add(A, EC, EC.replace('chances[true] * cost[(true, queue)]', 'cost[(true, queue)]'), 'answer: the chances are left out')
add(A, EC, EC.replace('chances[true] *', 'chances[queue] *'), 'answer: the chance of the chosen queue weighs every mistake')
add(A, EC, EC.replace('total += chances', 'total = chances'), 'answer: only the last possible mistake counts')
add(A, EC, EC.replace('    return total\n', '    return total / len(QUEUES)\n'), 'answer: the sum is divided by the number of queues')
add(A, EC, EC.replace('if true != queue:', 'if true == queue:'), 'answer: only the right answer is looked up')
add(A, EC, EC.replace('total += chances[true] * cost[(true, queue)]', 'total = max(total, chances[true] * cost[(true, queue)])'), 'answer: only the dearest mistake counts')
add(A, '    return min(QUEUES, key=lambda queue: expected_cost(chances, cost, queue))\n', '    return max(QUEUES, key=lambda queue: expected_cost(chances, cost, queue))\n', 'answer: the queue with the highest expected cost is chosen')
add(A, '    return max(QUEUES, key=lambda queue: chances[queue])\n', '    return min(QUEUES, key=lambda queue: chances[queue])\n', 'answer: the least probable queue is called the most probable')
add(A, '    {"outage": 0.30, "billing": 0.10, "question": 0.60},\n', '    {"outage": 0.03, "billing": 0.37, "question": 0.60},\n', 'answer: the second ticket is hardly an outage')
add(A, '        plain += expected_cost(chances, COST, likely)\n', '        plain += expected_cost(chances, COST, chosen)\n', 'answer: the output adds up the chosen queues twice')
add(A, '    for number, chances in enumerate(TICKETS, start=1):\n', '    for number, chances in enumerate(TICKETS):\n', 'answer: the output counts the tickets from zero')

R2 = 'starter.py'
add(R2, '    if got != "outage":\n', '    if got == "outage":\n', 'starter: the first check is turned around')
add(R2, '    if got != "question":\n', '    if got == "question":\n', 'starter: the second check is turned around')
add(R2, '    if abs(got - 19.0) > 0.000001:\n', '    if abs(got - 19.0) <= 0.000001:\n', 'starter: the last check is turned around')
add(R2, '    got = decide(TICKETS[1], COST)\n', '    got = decide(TICKETS[0], COST)\n', 'starter: the first check asks about a ticket that is an outage for sure')
add(R2, '    if abs(got - 19.0) > 0.000001:\n', '    if abs(got - 19.0) > 5:\n', 'starter: the last check lets a cost pass that is a minute off')
add(R2, '    got = decide(TICKETS[2], COST)\n    if got != "question":', '    got = decide(TICKETS[2], COST)\n    got = "question" if got == "outage" else got\n    if got != "question":', 'starter: the second check takes an outage for a question')
add(R2, "goes to the outage queue; got {got!r}\")\n        sys.exit(1)\n", "goes to the outage queue; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "of 0.98 stays a question; got {got!r}\")\n        sys.exit(1)\n", "of 0.98 stays a question; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "which is 19.0; got {got!r}\")\n        sys.exit(1)\n", "which is 19.0; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-mistake-cost.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
