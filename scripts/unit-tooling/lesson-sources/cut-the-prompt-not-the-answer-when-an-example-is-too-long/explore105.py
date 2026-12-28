import sys
sys.path.insert(0, 'repo/scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/python/src')
sys.path.insert(0, 'repo/scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/python/tests')
from lesson_support import *
from cut_prompt import solution as sol, practice_answer as pa, starter
ex = examples()
L = RUN['limit']
pl = sorted(len(p) for p, a in ex); al = sorted(len(a) for p, a in ex)
print('examples', len(ex), 'prompt median', pl[2500], 'mean', round(sum(pl) / 5000), 'max', pl[-1], 'answer median', al[2500], 'mean', round(sum(al) / 5000), 'max', al[-1], 'too long for', L, sum(1 for p, a in ex if len(p) + len(a) > L))
def study(limit):
    whole = cut = none = 0; kept_tokens = 0; all_tokens = sum(len(a) for p, a in ex)
    for p, a in ex:
        k = sum(1 for t in sol.cut_right(p, a, limit) if t[0] == 'a')
        kept_tokens += k
        if k == len(a): whole += 1
        elif k == 0: none += 1
        else: cut += 1
    ruled = [sol.fit(p, a, limit) for p, a in ex]
    dropped = sum(1 for r in ruled if r is None)
    prompt_cut = [(len(r) - len(a)) / len(p) for (p, a), r in zip(ex, ruled) if r is not None and len(r) - len(a) < len(p)]
    r_tokens = sum(len(a) for (p, a), r in zip(ex, ruled) if r is not None)
    print('limit', limit, '| shipped: whole', whole, 'cut', cut, 'none', none, 'answer tokens kept', kept_tokens, 'of', all_tokens, '| rule: whole', 5000 - dropped, 'dropped', dropped, 'prompt cut in', len(prompt_cut), 'mean share of a cut prompt kept', round(sum(prompt_cut) / max(1, len(prompt_cut)), 3), 'answer tokens', r_tokens,
          'oracle', sum(1 for (p, a), r in zip(ex, ruled) if r != fit_another_way(p, a, limit)))
for limit in (256, 512, 1024, 2048):
    study(limit)
fits = [(p, a) for p, a in ex if len(p) + len(a) <= L]
print('drop all that are too long: kept', len(fits), 'mean prompt of kept', round(sum(len(p) for p, a in fits) / len(fits)), 'mean prompt of all', round(sum(pl) / 5000), 'longest prompt kept', max(len(p) for p, a in fits))
for least in (32, 64, 128):
    r = [pa.fit(p, a, L, least) for p, a in ex]
    print('least', least, 'dropped', sum(1 for x in r if x is None), 'oracle', sum(1 for (p, a), x in zip(ex, r) if x != fit_another_way(p, a, L, least)), 'starter dropped', sum(1 for p, a in ex if starter.fit(p, a, L, least) is None))
# every kept example ends with the whole answer and is within the limit
ruled = [sol.fit(p, a, L) for p, a in ex]
print('within limit', all(r is None or len(r) <= L for r in ruled), 'ends with answer', all(r is None or r[-len(a):] == a for (p, a), r in zip(ex, ruled)), 'prompt part is the end of the prompt', all(r is None or r[:len(r) - len(a)] == p[len(p) - (len(r) - len(a)):] for (p, a), r in zip(ex, ruled)))
print('shipped: prompt tokens lost', sum(max(0, len(p) - L) for p, a in ex), 'rule: prompt tokens lost', sum(len(p) - (len(r) - len(a)) for (p, a), r in zip(ex, ruled) if r is not None))
