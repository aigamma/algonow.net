"""Practice: change one behavior of the worked example.

At night there are minutes without a single request. Then wanted returns
0, the plan falls to no replica at all, and the first request of the
morning waits while a replica loads its model. Change wanted so that it
never returns fewer than `least` replicas: 1 unless the caller says
otherwise, and a caller who passes 0 really means none. As the file is
written, `least` is not used.

Expected: replicas wanted with a floor of 1:  [2, 1, 1, 1, 1, 1, 2]
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

CAPACITY = 10     # requests a minute that one replica answers

# The requests of each minute of a night.
NIGHT = [12, 6, 0, 0, 0, 7, 15]


def wanted(load, capacity, least=1):
    """Your change goes here. As shipped: `least` is not used."""
    return math.ceil(load / capacity)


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
