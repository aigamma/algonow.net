"""A seeded backend with a queue, and clients that give up after a second and try again: what a slow half minute
does as shipped and with the budget, before any of it is written into a lesson."""
import random, sys
sys.path.insert(0, 'repo/scenarios/give-retries-a-budget-that-failures-use-up/python/src')
from retry_budget import solution

def run(seed, way, seconds=300, rate=80, capacity=100, slow=(60, 90), slow_capacity=30, timeout=10, attempts=3, max_tokens=None, back=None):
    """Ticks of a tenth of a second. The backend serves its queue first come, first served. A call that is not served
    within `timeout` ticks fails at the client, which may try again; the call itself stays in the queue and is served
    later for nothing. Returns per second: calls sent, requests answered, the queue at the end of the second."""
    rng = random.Random(seed)
    if max_tokens is not None:
        solution.MAX_TOKENS, solution.BACK = max_tokens, back
    tokens = solution.MAX_TOKENS
    queue = []          # calls waiting: (tick sent, request id)
    waiting = {}        # request id -> (attempt, tick the current call was sent), for calls whose client still waits
    sent = [0] * seconds
    answered = [0] * seconds
    failed = [0] * seconds
    depth = [0] * seconds
    next_id = 0
    credit = 0.0
    for tick in range(seconds * 10):
        second = tick // 10
        cap = (slow_capacity if slow[0] <= second < slow[1] else capacity) / 10
        # clients whose call has waited too long give up on it
        for request in [r for r, (attempt, when) in waiting.items() if tick - when >= timeout]:
            attempt, when = waiting.pop(request)
            if way == 'rule':
                tokens = solution.settle(tokens, False)
            again = attempt < attempts and (way == 'shipped' or solution.may_retry(tokens))
            if again:
                waiting[request] = (attempt + 1, tick)
                queue.append((tick, request, attempt + 1))
                sent[second] += 1
            else:
                failed[second] += 1
        # new requests
        arrive = rate / 10 * (0.5 + rng.random())
        credit_in = arrive
        count = int(credit_in) + (1 if rng.random() < credit_in - int(credit_in) else 0)
        for _ in range(count):
            waiting[next_id] = (1, tick)
            queue.append((tick, next_id, 1))
            sent[second] += 1
            next_id += 1
        # the backend serves
        credit += cap
        while queue and credit >= 1:
            credit -= 1
            when, request, attempt = queue.pop(0)
            if request in waiting and waiting[request] == (attempt, when):
                waiting.pop(request)
                answered[second] += 1
                if way == 'rule':
                    tokens = solution.settle(tokens, True)
        if not queue:
            credit = min(credit, 1.0)
        depth[second] = len(queue)
    return sent, answered, failed, depth

def show(name, out):
    sent, answered, failed, depth = out
    def at(series, a, b):
        return sum(series[a:b])
    recovered = next((s for s in range(90, len(depth)) if depth[s] < 100 and all(answered[x] >= 0.95 * max(1, sent[x]) for x in range(s, min(s + 5, len(depth))))), None)
    print(f'{name:28s} sent {sum(sent):6d} answered {sum(answered):6d} failed {sum(failed):6d} | queue at 60/90/120/180/299: {depth[59]} {depth[89]} {depth[119]} {depth[179]} {depth[299]} | calls a second 0-60: {at(sent,0,60)/60:.0f}, 60-90: {at(sent,60,90)/30:.0f}, 90-150: {at(sent,90,150)/60:.0f}, 240-300: {at(sent,240,300)/60:.0f} | answered a second 240-300: {at(answered,240,300)/60:.0f} | recovered at {recovered}')

for seed in (14001, 14002):
    print('seed', seed)
    show('as shipped', run(seed, 'shipped'))
    show('no retries at all', run(seed, 'shipped', attempts=1))
    show('rule (max 4, back 0.5)', run(seed, 'rule', max_tokens=4, back=0.5))
    show('rule (max 10, back 0.1)', run(seed, 'rule', max_tokens=10, back=0.1))
    show('rule (max 100, back 0.1)', run(seed, 'rule', max_tokens=100, back=0.1))
