import random
from world117 import *
true = true_of(2)
print("true", [round(v, 3) for v in true])
held = draw(random.Random(BASE + 999), 1200, true)
val = draw(random.Random(BASE + 998), 200, true)
for k in range(6):
    saved = run(BASE + k, true, 0.4, far=5.0)
    hl = [loss(s, held) for s in saved]
    first = settled([loss(s, val) for s in saved], 0.1)
    print(k, "settled at", first + 1, "| all", [round(v, 2) for v in average(saved)], round(loss(average(saved), held), 3), "| rule", [round(v, 2) for v in average(saved[first:])], round(loss(average(saved[first:]), held), 3))
    print("   ", " ".join(f"({a:.2f},{b:.2f})" for a, b in saved))
    print("   ", " ".join(f"{v:.3f}" for v in hl))
