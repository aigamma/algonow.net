"""Print what the seeded runs of lesson 167 give. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import time
import lesson_support as S
start = time.time()
for new in (400, 40):
    print("new rows", new)
    for name, value in S.measured(new).items():
        print("   ", name, value)
for row in S.other_orders():
    print("other order", row)
print("set orders", len(S.set_orders()), sorted(S.set_orders())[:3])
print("practice", S.practice_measured())
print(round(time.time() - start, 1), "s")
