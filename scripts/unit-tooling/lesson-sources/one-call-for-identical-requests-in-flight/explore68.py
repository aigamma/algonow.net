import sys, collections
sys.path.insert(0, 'repo/scenarios/one-call-for-identical-requests-in-flight/python/src')
sys.path.insert(0, 'repo/scenarios/one-call-for-identical-requests-in-flight/python/tests')
from lesson_support import stream, by_prompt, STREAM
from single_flight.solution import REQUESTS, DURATION, serve_shipped, serve, waited
from single_flight import practice_answer
print('lesson oracle', serve_shipped(REQUESTS, DURATION) == by_prompt(REQUESTS, DURATION, False), serve(REQUESTS, DURATION) == by_prompt(REQUESTS, DURATION, True))
reqs = stream()
print('requests', len(reqs), 'over seconds', reqs[-1][0], 'different prompts', len({p for a, p in reqs}))
for duration in (1.0, 3.0, 10.0):
    sc, sa = serve_shipped(reqs, duration); rc, ra = serve(reqs, duration)
    assert (sc, sa) == by_prompt(reqs, duration, False) and (rc, ra) == by_prompt(reqs, duration, True)
    hows = collections.Counter(h for h, t in ra)
    print('duration', duration, 'shipped calls', sc, 'rule calls', rc, 'rule', dict(hows), 'mean wait shipped', round(waited(reqs, sa) / len(reqs), 3), 'rule', round(waited(reqs, ra) / len(reqs), 3))
top = collections.Counter(p for a, p in reqs).most_common(3); print('top prompts', top)
sc, sa = serve_shipped(reqs, 3.0)
bytop = collections.Counter(p for (a, p), (h, t) in zip(reqs, sa) if h == 'call').most_common(3); print('shipped calls for the top prompts', bytop)
# with ttl
for ttl in (60.0, 300.0):
    c, a = practice_answer.serve(reqs, 3.0, ttl)
    assert (c, a) == by_prompt(reqs, 3.0, True, ttl)
    print('ttl', ttl, 'calls', c, dict(collections.Counter(h for h, t in a)))
from lesson_support import burst
print('--- with expiry, as shipped (oracle only) and with the rule')
for ttl in (60.0, 300.0):
    sc, sa = by_prompt(reqs, 3.0, False, ttl); rc, ra = by_prompt(reqs, 3.0, True, ttl)
    print('ttl', ttl, 'shipped calls', sc, 'rule calls', rc, 'saved', sc - rc, 'top prompt shipped', collections.Counter(p for (a, p), (h, t) in zip(reqs, sa) if h == 'call').most_common(1), 'rule', collections.Counter(p for (a, p), (h, t) in zip(reqs, ra) if h == 'call').most_common(1))
print('--- bursts')
for count, seconds in ((40, 2.0), (200, 4.0), (200, 10.0)):
    b = burst(6802, count, seconds)
    sc, sa = serve_shipped(b, 3.0); rc, ra = serve(b, 3.0)
    assert (sc, sa) == by_prompt(b, 3.0, False) and (rc, ra) == by_prompt(b, 3.0, True)
    print(count, 'requests in', seconds, 's: shipped calls', sc, 'rule', rc, 'mean wait shipped', round(waited(b, sa) / count, 3), 'rule', round(waited(b, ra) / count, 3), 'last answered shipped', max(t for h, t in sa), 'rule', max(t for h, t in ra))
