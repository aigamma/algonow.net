"""Explore: an autoscaler that follows the load each minute, against one that scales down only after a quiet spell."""
import math, random

def wanted(load, capacity):
    return max(1, math.ceil(load / capacity))

def plan_shipped(loads, capacity, start):
    plan = [start]
    for minute in range(1, len(loads)):
        plan.append(wanted(loads[minute - 1], capacity))
    return plan

def plan_rule(loads, capacity, start, window):
    wants = [wanted(load, capacity) for load in loads]
    plan = [start]
    for minute in range(1, len(loads)):
        plan.append(max(wants[max(0, minute - window):minute]))
    return plan

def run(plan, loads, capacity, warmup):
    """Replicas as a list of the minutes at which they are ready; the newest are stopped first."""
    ready_at = [0] * plan[0]
    starts = away = paid = bad_minutes = 0
    readies = []
    for minute, load in enumerate(loads):
        if plan[minute] > len(ready_at):
            starts += plan[minute] - len(ready_at)
            ready_at = ready_at + [minute + warmup] * (plan[minute] - len(ready_at))
        elif plan[minute] < len(ready_at):
            ready_at = ready_at[:plan[minute]]
        ready = sum(1 for at in ready_at if at <= minute)
        served = min(load, ready * capacity)
        away += load - served
        bad_minutes += load > served
        paid += len(ready_at)
        readies.append(ready)
    return starts, away, paid, bad_minutes, readies

def world(seed=12201, minutes=1440, noise=0.2, bursts=0.004):
    rng = random.Random(seed)
    loads, burst = [], 0
    for minute in range(minutes):
        base = 60 + 40 * math.sin(2 * math.pi * minute / minutes)
        if burst == 0 and rng.random() < bursts:
            burst = 10
        level = base * (1.6 if burst else 1.0)
        burst = max(0, burst - 1)
        loads.append(round(level * (1 - noise + 2 * noise * rng.random())))
    return loads

CAP, WARM = 10, 3
loads = world()
total = sum(loads)
print("requests", total, "| loads from", min(loads), "to", max(loads), "| perfect foresight replica minutes", sum(wanted(l, CAP) for l in loads))
base = None
for window in (1, 2, 3, 5, 10, 15, 30, 60):
    plan = plan_rule(loads, CAP, wanted(loads[0], CAP), window)
    if window == 1:
        assert plan == plan_shipped(loads, CAP, wanted(loads[0], CAP))
    starts, away, paid, bad, _ = run(plan, loads, CAP, WARM)
    base = base or paid
    print(f"window {window:>2}: starts {starts:>4}, turned away {away:>5} ({100 * away / total:.2f}%), minutes with any turned away {bad:>4}, replica minutes {paid} ({100 * paid / base - 100:+.1f}%)")
for margin in (1.1, 1.2, 1.3, 1.5):
    plan = plan_shipped([l * margin for l in loads], CAP, wanted(loads[0] * margin, CAP))
    starts, away, paid, bad, _ = run(plan, loads, CAP, WARM)
    print(f"as shipped with a margin of {margin}: starts {starts}, turned away {away} ({100 * away / total:.2f}%), replica minutes {paid} ({100 * paid / base - 100:+.1f}%)")
peak = max(wanted(l, CAP) for l in loads)
print("always the peak:", peak, "replicas,", peak * len(loads), f"replica minutes ({100 * peak * len(loads) / base - 100:+.1f}%)")
for warm in (0, 1, 3, 5, 10):
    out = []
    for window in (1, 10):
        plan = plan_rule(loads, CAP, wanted(loads[0], CAP), window)
        out.append(run(plan, loads, CAP, warm)[:3])
    print("warmup", warm, "| as shipped", out[0], "| window 10", out[1])
for noise in (0.0, 0.05, 0.1, 0.2, 0.4):
    l2 = world(noise=noise, bursts=0)
    out = []
    for window in (1, 10):
        plan = plan_rule(l2, CAP, wanted(l2[0], CAP), window)
        out.append(run(plan, l2, CAP, WARM)[:3])
    print("noise", noise, "no bursts | requests", sum(l2), "| as shipped", out[0], "| window 10", out[1])
