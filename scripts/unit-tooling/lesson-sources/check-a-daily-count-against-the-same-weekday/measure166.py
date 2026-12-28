"""Print what the seeded years of lesson 166 give. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import time
import lesson_support as S
start = time.time()
for label, world in (("plain", {}), ("noise 0.12", {"noise": 0.12}), ("come back", {"incidents": 0, "repeats": 8}), ("growth 0.3%", {"growth": 0.003})):
    print(label)
    for name, value in S.measured(**world).items():
        print("   ", name, value)
print("practice", S.practice_measured())
print("lasting drop", S.lasting_drop())
print(round(time.time() - start, 1), "s")
