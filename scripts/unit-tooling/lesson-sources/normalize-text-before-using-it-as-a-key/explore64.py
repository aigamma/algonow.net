import random, statistics, sys, unicodedata, collections
sys.path.insert(0, 'repo/scenarios/normalize-text-before-using-it-as-a-key/python/src')
sys.path.insert(0, 'repo/scenarios/normalize-text-before-using-it-as-a-key/python/tests')
from lesson_support import FIRST, LAST, WAYS, respell, customers, side, caseless, POPULATION
from text_keys.solution import key, key_shipped, one_form, fold_case, squeeze, RECORDS
from text_keys import practice_answer

names = [f"{a} {b}" for a in FIRST for b in LAST]
print('names', len(names), 'distinct keys', len({key(n) for n in names}), 'distinct shipped keys', len({key_shipped(n) for n in names}), 'distinct oracle', len({caseless(n) for n in names}))
rng = random.Random(6402)
bad = 0; by = collections.Counter(); same_shipped = collections.Counter(); total = collections.Counter()
for _ in range(20000):
    name = rng.choice(names)
    spelled, used = respell(name, rng)
    if key(spelled) != key(name): bad += 1
    if len(used) == 1:
        total[used[0]] += 1
        if spelled == name: by[used[0] + ' (no change)'] += 1
        if key_shipped(spelled) == key_shipped(name): same_shipped[used[0]] += 1
print('respellings whose key differs from that of the name:', bad)
print('single ways:', dict(total)); print('shipped agrees:', dict(same_shipped)); print('no change:', dict(by))
# relation against the oracle on random pairs
rng = random.Random(6403)
agree = disagree = equal_pairs = 0
hard = ["\u01f0\u0323", "J\u0323\u030c", "\u0130", "i\u0307", "I", "\u1e9e", "\u00df", "ss", "\u03c2", "\u03c3", "\u03a3", "\ufb01", "fi", "\u2460", "1", "\u00b5", "\u03bc", "\u212b", "\u00c5", "A\u030a", "\u1fb3", "\u03b1\u03b9", "\u0345", "\u03b9", "K", "\u212a", "\u017f", "s"]
pool = names + hard
for _ in range(40000):
    a = rng.choice(pool); b = rng.choice(pool) if rng.random() < 0.5 else a
    if rng.random() < 0.7: a = respell(a, rng)[0]
    if rng.random() < 0.7: b = respell(b, rng)[0]
    k = key(a) == key(b); o = caseless(a) == caseless(b)
    equal_pairs += k
    if k == o: agree += 1
    else:
        disagree += 1
        if disagree <= 8: print('  DISAGREE', ascii(a), ascii(b), 'key', ascii(key(a)), ascii(key(b)), 'oracle', ascii(caseless(a)), ascii(caseless(b)))
print('pairs agree', agree, 'disagree', disagree, 'equal by key', equal_pairs)
# idempotent
rng = random.Random(6404); notidem = 0
for _ in range(20000):
    a = respell(rng.choice(pool), rng)[0]
    if key(key(a)) != key(a): notidem += 1
print('not idempotent', notidem)
# population
pop = customers()
conversations = sum(len(s) for n, s in pop)
shipped_groups = set(); rule_groups = set(); split = 0; both_shipped = 0; both_rule = 0; clean = 0
extra = collections.Counter()
for name, spellings in pop:
    ks = {key_shipped(s) for s in spellings}; kr = {key(s) for s in spellings}
    shipped_groups |= ks; rule_groups |= kr
    clean += sum(1 for s in spellings if s == name)
    if len(ks) > 1: split += 1
    extra[len(ks)] += 1
    if len({side(k) for k in ks}) > 1: both_shipped += 1
    if len({side(k) for k in kr}) > 1: both_rule += 1
print('customers', len(pop), 'conversations', conversations, 'clean spellings', clean, 'groups shipped', len(shipped_groups), 'groups rule', len(rule_groups))
print('customers counted more than once as shipped', split, 'distribution', sorted(extra.items()), 'on both sides shipped', both_shipped, 'rule', both_rule)
test_rule = sum(1 for n, s in pop if side(key(n)) == 'test'); print('customers on the test side with the rule', test_rule)
# conversations on the wrong side: conversations whose shipped side differs from the side of the customer's clean key
wrong = sum(1 for n, s in pop for x in s if side(key_shipped(x)) != side(key_shipped(n)))
print('conversations on another side than the clean spelling as shipped', wrong)
# practice
rng = random.Random(6405); fails = 0; kept = 0
for _ in range(5000):
    name = rng.choice(names); text = respell(name, rng)[0]
    chars = list(text)
    for _ in range(rng.randint(1, 3)):
        chars.insert(rng.randint(0, len(chars)), rng.choice(practice_answer.INVISIBLE))
    marked = ''.join(chars)
    if practice_answer.key(marked) != key(name): fails += 1
    if practice_answer.worked_key(marked) == key(name): kept += 1
print('practice: marked names whose key differs from the name', fails, '; worked key equal anyway', kept)
