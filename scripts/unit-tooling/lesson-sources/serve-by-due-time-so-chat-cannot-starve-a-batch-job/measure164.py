"""Print what the seeded hour of lesson 164 gives. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import lesson_support as S
for seed, faster in ((16401, 1.6), (16402, 1.6), (16401, 1.9)):
    out = S.measured(seed, faster)
    print("seed", seed, "faster", faster)
    for name, value in out.items():
        print("  ", name, value)
requests = list(S.traffic())
for seconds in (30, 60, 120):
    print('keys worked out when sorted again at every turn, patience', seconds, S.looked_at(requests, S.aged(seconds)))
print('as shipped', S.looked_at(requests, S.strict))
print(S.cut_short())
print(S.cut_short(60))
for name, value in S.practice_measured().items():
    print('  practice', name, value)
for name, value in S.practice_measured(60).items():
    print('  practice 60', name, value)
