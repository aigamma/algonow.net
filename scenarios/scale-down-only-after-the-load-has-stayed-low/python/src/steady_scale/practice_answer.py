"""Answer to the practice variation: wanted never returns fewer than
`least` replicas. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

CAPACITY = 10     # requests a minute that one replica answers

# The requests of each minute of a night.
NIGHT = [12, 6, 0, 0, 0, 7, 15]


# --- answer begins ---
def wanted(load, capacity, least=1):
    """The replicas that a minute with so many requests needs, and never
    fewer than `least`."""
    return max(least, math.ceil(load / capacity))
# --- answer ends ---


if __name__ == "__main__":
    got = wanted(0, CAPACITY)
    if got != 1:
        print(f"NOT OK: a minute without requests still keeps 1 replica; got {got}")
        sys.exit(1)
    got = wanted(25, CAPACITY)
    if got != 3:
        print(f"NOT OK: 25 requests a minute need 3 replicas, with a floor of 1 as without; "
              f"got {got}")
        sys.exit(1)
    got = wanted(5, CAPACITY, 2)
    if got != 2:
        print(f"NOT OK: with a floor of 2, a minute of 5 requests keeps 2 replicas; got {got}")
        sys.exit(1)
    got = wanted(0, CAPACITY, 0)
    if got != 0:
        print(f"NOT OK: a caller who passes a floor of 0 means none; got {got}")
        sys.exit(1)

    plain, kept = [], []
    for load in NIGHT:
        plain.append(math.ceil(load / CAPACITY))
        kept.append(wanted(load, CAPACITY))
    print(f"requests in each minute of a night: {NIGHT}")
    print(f"replicas wanted without a floor:    {plain}")
    print(f"replicas wanted with a floor of 1:  {kept}")
    print("OK")
