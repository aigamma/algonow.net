import sys, random, time
sys.path.insert(0, 'repo/scenarios/drop-teacher-refusals-before-training/python/src')
sys.path.insert(0, 'repo/scenarios/drop-teacher-refusals-before-training/python/tests')
from lesson_support import *
from refusal_filter.solution import REFUSALS, PAIRS, is_refusal, reason, split, by_phrase
from refusal_filter import practice_answer as pa
t = time.time()
for prompt, target in PAIRS:
    assert reason(target) == begins_another_way(target, REFUSALS), target
ps, kinds = pairs()
count = {k: kinds.count(k) for k in ('answer', 'near', 'self', 'mention', 'refusal', 'other', 'late')}
truth = [k in IS_REFUSAL for k in kinds]
print(count, 'refusals in all', sum(truth))
def report(name, flag):
    dropped = [i for i, (p, tg) in enumerate(ps) if flag(tg)]
    tp = sum(1 for i in dropped if truth[i]); fp = len(dropped) - tp
    missed = sum(truth) - tp
    by_kind = {}
    for i in dropped:
        by_kind[kinds[i]] = by_kind.get(kinds[i], 0) + 1
    print(f"{name:<28} dropped {len(dropped)}: refusals {tp}, answers {fp}; refusals left in the set {missed}", by_kind)
    return dropped
report('start of the target', is_refusal)
report('start of any sentence', lambda tg: pa.reason(tg) is not None)
report('anywhere in the target', lambda tg: any(phrase in tg.lower() for phrase in REFUSALS))
exact = {"I'm sorry, but I can't help with that request.", "I can't help with that."}
report('two whole sentences', lambda tg: tg in exact)
print(by_phrase([pair for pair in ps if is_refusal(pair[1])]))
# the student
def refusing(reply):
    return pa.reason(reply) is not None or any(reply.lower().startswith(o.lower()[:20]) for o in OTHER_WORDS) or any(o.lower()[:20] in reply.lower() for o in OTHER_WORDS)
for name, keep in (('as shipped', lambda tg: True), ('start of the target', lambda tg: not is_refusal(tg)), ('start of any sentence', lambda tg: pa.reason(tg) is None)):
    targets = [tg for p, tg in ps if keep(tg)]
    follows = fit(targets)
    rng = random.Random(8902)
    replies = [sample(follows, rng) for _ in range(RUN['replies'])]
    starts = sum(1 for r in replies if is_refusal(r))
    anyw = sum(1 for r in replies if pa.reason(r) is not None)
    other = sum(1 for r in replies if any(o in r for o in OTHER_WORDS))
    print(f"{name:<24} trained on {len(targets)}; of {len(replies)} replies: begin with a phrase {starts}, a phrase at the start of a sentence {anyw}, a refusal in other words {other}")
print('seconds', round(time.time() - t, 1))
