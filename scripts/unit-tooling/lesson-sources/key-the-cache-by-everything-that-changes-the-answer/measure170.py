"""Lesson 170: the numbers of the seeded day, with the lesson's own functions."""
import sys, time
sys.path.insert(0, 'repo/scenarios/key-the-cache-by-everything-that-changes-the-answer/python/src')
sys.path.insert(0, 'repo/scenarios/key-the-cache-by-everything-that-changes-the-answer/python/tests')
import lesson_support as ls
from cache_key import solution, starter, practice_answer
start = time.time()
for name, numbers in ls.measured().items():
    print(f"{name:<42}{numbers}")
requests = ls.day()
# the second way to make a key agrees
pairs = solution.serve(requests, ls.exact)
print('exact tuple key', solution.counted(requests, pairs), 'distinct keys', len({ls.exact(r) for r in requests}), len({solution.by_all(r) for r in requests}), len({r["prompt"] for r in requests}))
# why the answers were for other settings, as shipped
shipped = solution.serve(requests, solution.by_prompt)
why = {"tenant": 0, "model": 0, "system": 0, "limit": 0}
for request, (cached, settings) in zip(requests, shipped):
    if cached and settings != solution.made_for(request):
        got = settings.split()
        want = solution.made_for(request).split()
        for place, name in enumerate(why):
            why[name] += got[place] != want[place]
print('differs in', why)
# the practice: a day on which 20 in 100 requests ask for answers that vary
warm = ls.day(warm=ls.RUN["warm"])
for label, module in (("starter", starter), ("answer", practice_answer)):
    out = module.serve(warm)
    hits = sum(1 for cached, call in out if cached)
    repeated = sum(1 for request, (cached, call) in zip(warm, out) if cached and request["params"]["temperature"] > 0)
    print(label, 'hits', hits, 'calls', len(warm) - hits, 'warm requests', sum(1 for r in warm if r["params"]["temperature"] > 0), 'warm from the cache', repeated)
print('seconds', round(time.time() - start, 1))
