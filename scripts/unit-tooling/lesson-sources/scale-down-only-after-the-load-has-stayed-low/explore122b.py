"""Try inline loads for the lesson: what each plan does on them."""
import math
CAP, WARM, WINDOW, START = 10, 2, 5, 3
def wanted(load): return math.ceil(load / CAP)
def shipped(loads): return [START] + [wanted(l) for l in loads[:-1]]
def rule(loads, window=WINDOW):
    wants = [wanted(l) for l in loads]
    return [START] + [max(wants[max(0, m - window):m]) for m in range(1, len(loads))]
def run(plan, loads):
    ready_at, ready, lost, starts, paid = [0] * plan[0], [], [], 0, 0
    for minute, load in enumerate(loads):
        missing = plan[minute] - len(ready_at)
        if missing > 0:
            starts += missing; ready_at = ready_at + [minute + WARM] * missing
        else:
            ready_at = ready_at[:plan[minute]]
        answering = sum(1 for at in ready_at if at <= minute)
        ready.append(answering); lost.append(max(0, load - answering * CAP)); paid += len(ready_at)
    return ready, lost, starts, paid
def show(loads):
    print("minute  ", "".join(f"{m:>3}" for m in range(len(loads))), "| requests", sum(loads))
    print("requests", "".join(f"{l:>3}" for l in loads))
    print("wanted  ", "".join(f"{wanted(l):>3}" for l in loads))
    for name, plan in (("shipped", shipped(loads)), ("rule", rule(loads))):
        ready, lost, starts, paid = run(plan, loads)
        print(f"{name:<8}", "".join(f"{p:>3}" for p in plan))
        print("  ready ", "".join(f"{r:>3}" for r in ready))
        print("  away  ", "".join(f"{l:>3}" for l in lost), "|", starts, "starts,", sum(lost), "away,", paid, "paid")
    for window in (1, 2, 3, 4, 5, 6, 8):
        ready, lost, starts, paid = run(rule(loads, window), loads)
        print("   window", window, ":", starts, "starts,", sum(lost), "away,", paid, "paid")
show([24, 31, 28, 33, 27, 34, 29, 32, 28, 35, 14, 12, 33, 30, 13, 31, 12, 11, 13, 12, 11, 12, 13, 11])
print()
show([24, 31, 28, 33, 27, 34, 29, 32, 28, 35, 26, 14, 12, 33, 30, 13, 31, 12, 11, 13, 12, 11, 12, 13])
