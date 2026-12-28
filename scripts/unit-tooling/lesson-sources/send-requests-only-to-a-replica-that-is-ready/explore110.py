"""Exploration for lesson 110: seeded rollouts, routed by alive or by ready, and paced by alive or by ready."""
import random

def rollout(rng, pace):
    """One rolling restart: a list of (begins, up, loaded) for each replica. The next restart begins PAUSE seconds
    after the one before is up (pace "alive") or loaded (pace "ready")."""
    count = 3 + int(rng.random() * 6)                       # 3 to 8 replicas
    pause = 5
    out = []
    begins = 0
    for _ in range(count):
        down = 3 + int(rng.random() * 6)                    # 3 to 8 seconds between two processes
        load = 30 + int(-40 * __import__('math').log(1 - rng.random()))   # 30 seconds and a long tail
        load = min(load, 240)
        up = begins + down
        loaded = up + load
        out.append((begins, up, loaded))
        begins = (up if pace == "alive" else loaded) + pause
    return out

def alive(r, s): return s < r[0] or s >= r[1]
def ready(r, s): return s < r[0] or s >= r[2]

def run(plan, router, delay=60):
    end = max(r[2] for r in plan) + 10
    failed = none_ready = 0
    for s in range(end):
        if router == "alive": names = [r for r in plan if alive(r, s)]
        elif router == "ready": names = [r for r in plan if ready(r, s)]
        else: names = [r for r in plan if s < r[0] or s >= r[1] + delay]       # a fixed wait after the process is up
        if not any(ready(r, s) for r in plan): none_ready += 1
        if not names: failed += 1; continue
        pick = names[s % len(names)]
        if not ready(pick, s): failed += 1
    return failed, end, none_ready

if __name__ == "__main__":
    for pace in ("ready", "alive"):
        for router in ("alive", "ready", "wait 60", "wait 120"):
            rng = random.Random(11001)
            F = E = N = out = 0; worst = 0
            for _ in range(1000):
                plan = rollout(rng, pace)
                delay = 120 if router == "wait 120" else 60
                f, e, n = run(plan, router.split()[0] if router.startswith("wait") else router, delay)
                F += f; E += e; N += n; out += n > 0; worst = max(worst, f / e)
            print(f"paced by {pace:<6} routed by {router:<9}: {F:>7} of {E} requests failed ({100 * F / E:.1f}%); rollouts with a second in which no replica is ready: {out}; seconds without any ready replica {N}; worst rollout {100 * worst:.0f}% failed; mean length {E / 1000:.0f} s")
