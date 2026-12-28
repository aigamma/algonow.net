"""What the seeded evaluation of lesson 163 gives. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import time
from lesson_support import RUN, measured, practice_measured

for models, seed in (("lenient", RUN["seed"]), ("close", RUN["seed"]), ("lenient", RUN["seed"] + 1)):
    started = time.time()
    found = measured(models, seed)
    print(models, seed, "runs", RUN["runs"], "undefined", found["undefined"], "seconds", round(time.time() - started, 1))
    for way, row in found.items():
        if way != "undefined":
            print(f"   {str(way):<26} bias {row['bias']:+.4f}  rmse {row['rmse']:.4f}  right order {row['right']:>4} of {RUN['runs']}")
started = time.time()
print("practice", practice_measured(), "seconds", round(time.time() - started, 1))
