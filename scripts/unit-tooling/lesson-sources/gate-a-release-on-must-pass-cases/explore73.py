import sys, collections
sys.path.insert(0, 'repo/scenarios/gate-a-release-on-must-pass-cases/python/src')
sys.path.insert(0, 'repo/scenarios/gate-a-release-on-must-pass-cases/python/tests')
from lesson_support import candidates, gate_another_way, gate_by_rates, shipped_another_way, RUN
from release_gate.solution import gate, gate_shipped, flips, rate, passes, MUST, OTHER, FAILED, ALLOWED
from release_gate import practice_answer
cases = MUST + OTHER
for name in "ABC":
    assert gate(FAILED["baseline"], FAILED[name], MUST, OTHER, ALLOWED) == gate_another_way(FAILED["baseline"], FAILED[name], MUST, OTHER, ALLOWED)
    assert gate_shipped(FAILED["baseline"], FAILED[name], cases) == shipped_another_way(FAILED["baseline"], FAILED[name], cases)
must, other, baseline, runs = candidates()
allc = must + other
tol = RUN["allowed"]
released = [r for r in runs if gate_shipped(baseline, r, allc)]
bad = [r for r in released if any(c in r for c in must)]
print('candidates', len(runs), 'as shipped released', len(released), 'of them with a failing must-pass case', len(bad), round(100 * len(bad) / len(released), 1), '%')
rule = [gate(baseline, r, must, other, tol) for r in runs]
dis = sum(1 for r, got in zip(runs, rule) if got != gate_another_way(baseline, r, must, other, tol)) + sum(1 for r in runs if gate_shipped(baseline, r, allc) != shipped_another_way(baseline, r, allc))
print('oracle disagreements', dis)
rel = [r for r, got in zip(runs, rule) if not got]
print('with the gate released', len(rel), 'blocked', len(runs) - len(rel))
must_block = sum(1 for got in rule if any('must-pass' in g for g in got)); drop_block = sum(1 for got in rule if any('fewer' in g for g in got)); both = sum(1 for got in rule if any('must-pass' in g for g in got) and any('fewer' in g for g in got))
print('blocked for a must-pass case', must_block, 'for the drop', drop_block, 'both', both)
print('released by the gate but blocked as shipped', sum(1 for r, got in zip(runs, rule) if not got and not gate_shipped(baseline, r, allc)))
print('released as shipped but blocked by the gate', sum(1 for r, got in zip(runs, rule) if got and gate_shipped(baseline, r, allc)))
print('must failures per candidate', dict(sorted(collections.Counter(sum(1 for c in must if c in r) for r in runs).items())))
print('expected share with a must failure', round(100 * (1 - 0.98 ** 20), 1))
avg = sum(rate(r, allc) for r in runs) / len(runs); print('mean average of candidates', round(100 * avg, 1), 'baseline', round(100 * rate(baseline, allc), 1))
print('mean broken others', sum(len([c for c in flips(baseline, r, other)[0]]) for r in runs) / len(runs), 'mean fixed', sum(len(flips(baseline, r, other)[1]) for r in runs) / len(runs))

by_rates = [gate_by_rates(baseline, r, must, other, 0.02) for r in runs]
differ = [(r, a, b) for r, a, b in zip(runs, rule, by_rates) if bool(a) != bool(b)]
print('verdicts that differ between counting and rates', len(differ), 'all lose exactly two:', all(len([c for c in other if c in r]) - len(baseline) == 2 for r, a, b in differ), '0.8 - 0.78 =', repr(0.8 - 0.78), 0.8 - 0.78 > 0.02)
print('lost exactly two', sum(1 for r in runs if len([c for c in other if c in r]) - len(baseline) == 2), 'of them blocked by rates', sum(1 for r, b in zip(runs, by_rates) if len([c for c in other if c in r]) - len(baseline) == 2 and any('drop' in g for g in b)))
