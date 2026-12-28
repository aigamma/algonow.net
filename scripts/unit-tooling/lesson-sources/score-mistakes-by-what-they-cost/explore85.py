import sys, time
sys.path.insert(0, 'repo/scenarios/score-mistakes-by-what-they-cost/python/src')
sys.path.insert(0, 'repo/scenarios/score-mistakes-by-what-they-cost/python/tests')
from lesson_support import RUN, tickets, confusion_another_way, cost_another_way
from mistake_cost.solution import QUEUES, COST, TRUTH, MODELS, right, confusion, total_cost, by_accuracy, by_cost
from mistake_cost import practice_answer
for name in MODELS:
    c = confusion(TRUTH, MODELS[name])
    assert all(c.get(p, 0) == n for p, n in confusion_another_way(TRUTH, MODELS[name], QUEUES).items())
    assert total_cost(c, COST) == cost_another_way(TRUTH, MODELS[name], COST)
ts = tickets()
truth = [t["true"] for t in ts]
print('tickets', len(ts), {q: truth.count(q) for q in QUEUES})
likely = [practice_answer.most_probable(t["chances"]) for t in ts]
cheap = [practice_answer.decide(t["chances"], COST) for t in ts]
for name, chosen in (('most probable', likely), ('lowest expected cost', cheap)):
    c = confusion(truth, chosen)
    print(f"{name:<22} right {right(truth, chosen)} = {100 * right(truth, chosen) / len(ts):.1f}% | cost {total_cost(c, COST)} minutes = {total_cost(c, COST) / len(ts):.2f} a ticket | outages missed {sum(n for (t, q), n in c.items() if t == 'outage' and q != 'outage')} of {truth.count('outage')} | false alarms {sum(n for (t, q), n in c.items() if t != 'outage' and q == 'outage')}")
    print('   ', {f"{t}>{q}": c.get((t, q), 0) for t in QUEUES for q in QUEUES})
print('decisions that differ', sum(1 for a, b in zip(likely, cheap) if a != b))
models = {"likely": likely, "cheap": cheap}
print('by accuracy', by_accuracy(truth, models), 'by cost', by_cost(truth, models, COST))
# calibration check: tickets with outage chance 0.25..0.35
band = [t for t in ts if 0.2 <= t["chances"]["outage"] < 0.4]
print('chance of outage between 0.2 and 0.4:', len(band), 'tickets, of which outages', sum(1 for t in band if t["true"] == "outage"), 'mean chance', round(sum(t["chances"]["outage"] for t in band) / len(band), 3))
exp_likely = sum(practice_answer.expected_cost(t["chances"], COST, a) for t, a in zip(ts, likely)); exp_cheap = sum(practice_answer.expected_cost(t["chances"], COST, a) for t, a in zip(ts, cheap))
print('expected cost: most probable', round(exp_likely), 'lowest', round(exp_cheap))
