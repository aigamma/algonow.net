"""Second exploration for lesson 165: more runs, and the same points written in other units (every feature times a
number, with the learning rate set so that the runs without decay are the same runs)."""
import random, sys, time
sys.path.insert(0, '.')
import explore165 as E

def scaled(data, c):
    return [([v * c for v in x[:-1]] + [1.0], label) for x, label in data]

def run(seed, runs, units=(1.0, 2.0, 0.5), steps=400):
    rng = random.Random(seed)
    names = ["hard", "smooth 0.1", "smooth 0.2", "decay 0.01", "decay 0.03", "decay 0.1"]
    sums = {(c, name): [0.0] * 4 for c in units for name in names}
    extra = {"early stop (30 + 10)": [0.0] * 4, "temperature (30 + 10)": [0.0] * 4, "smooth 0.1 and decay 0.03": [0.0] * 4}
    for _ in range(runs):
        draw = E.world(rng)
        data, test = draw(40), draw(1000)
        for c in units:
            d, t = scaled(data, c), scaled(test, c)
            rate = 0.5 / (c * c)
            for name, kw in (("hard", {}), ("smooth 0.1", {"smooth": 0.1}), ("smooth 0.2", {"smooth": 0.2}), ("decay 0.01", {"decay": 0.01}), ("decay 0.03", {"decay": 0.03}), ("decay 0.1", {"decay": 0.1})):
                if c != 1.0 and name in ("smooth 0.2", "decay 0.01", "decay 0.1"):
                    continue
                found = E.told(train_units(d, rate, steps, **kw), t)
                for place, value in enumerate(found):
                    sums[(c, name)][place] += value
        part, held = data[:30], data[30:]
        partial = E.train(part, steps=steps)
        for name, found in (("early stop (30 + 10)", E.told(E.train(part, steps=steps, watch=held), test)), ("temperature (30 + 10)", E.told(partial, test, E.fit_temperature(partial, held))),
                            ("smooth 0.1 and decay 0.03", E.told(E.train(data, 0.1, 0.03, steps=steps), test))):
            for place, value in enumerate(found):
                extra[name][place] += value
    print(f"seed {seed}, {runs} runs")
    for (c, name), values in sums.items():
        if values[0] == 0.0:
            continue
        acc, conf, ece, loss = [value / runs for value in values]
        print(f"  units x{c:<4} {name:<12} accuracy {acc:.3f}  confidence {conf:.3f}  gap {conf - acc:+.3f}  ece {ece:.3f}  test loss {loss:.3f}")
    for name, values in extra.items():
        acc, conf, ece, loss = [value / runs for value in values]
        print(f"  {name:<26} accuracy {acc:.3f}  confidence {conf:.3f}  gap {conf - acc:+.3f}  ece {ece:.3f}  test loss {loss:.3f}")

def train_units(data, rate, steps, smooth=0.0, decay=0.0):
    return E.train(data, smooth, decay, steps=steps, rate=rate)

start = time.time()
run(16501, int(sys.argv[1]) if len(sys.argv) > 1 else 30)
print(round(time.time() - start, 1), "s")
