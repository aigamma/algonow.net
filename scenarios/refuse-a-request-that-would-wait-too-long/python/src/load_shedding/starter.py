"""Practice: change one behavior of the worked example.

A caller that is refused wants to know when to come back. As this file is
written, every refused caller is told to come back in one second, whatever
the line looks like. Change retry_after so that it gives the seconds after
which the request would be accepted.

Hint: a request is accepted when its wait for the replica is at most the
patience less the service time. The replica is free at free_at, so the
request has to arrive no earlier than free_at - (patience - service). The
answer is how far that moment lies after the arrival, and never less than 0.

Expected: request 4, which arrives at 1.5 while the replica is busy until
6.0, is told 1.5 seconds: at 3.0 it would be accepted.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

SERVICE = 2.0           # seconds the replica needs for one request
PATIENCE = 5.0          # seconds a caller waits for the answer

ARRIVALS = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5]


def refused(arrivals, service, patience):
    """The requests that the worked example refuses: for each one its
    number, its arrival, and the moment until which the replica is busy."""
    out = []
    free_at = 0.0
    for place in range(len(arrivals)):
        arrive = arrivals[place]
        start = max(arrive, free_at)
        if start + service - arrive > patience:
            out.append((place + 1, arrive, free_at))
            continue
        free_at = start + service
    return out


def retry_after(arrive, free_at, service, patience):
    """Your change goes here. As shipped every caller is told one second."""
    return 1.0


if __name__ == "__main__":
    got = retry_after(1.5, 6.0, SERVICE, PATIENCE)
    if got != 1.5:
        print(f"NOT OK: request 4 arrives at 1.5 while the replica is busy until 6.0; a request is accepted when it waits at most {PATIENCE - SERVICE:.1f} seconds for the replica, which is from 3.0 on: come back in 1.5; got {got:.1f}")
        sys.exit(1)
    got = retry_after(0.0, 0.0, SERVICE, PATIENCE)
    if got != 0.0:
        print(f"NOT OK: a request that would be accepted now has nothing to wait for: 0.0, and never less; got {got:.1f}")
        sys.exit(1)

    print(f"{'request':>7}{'arrives':>9}{'busy until':>12}{'come back in':>14}")
    early = late = 0
    turned_away = refused(ARRIVALS, SERVICE, PATIENCE)
    for number, arrive, free_at in turned_away:
        wait = retry_after(arrive, free_at, SERVICE, PATIENCE)
        print(f"{number:>7}{arrive:>9.1f}{free_at:>12.1f}{wait:>14.1f}")
        if wait > 1.0:
            early += 1
        if wait < 1.0:
            late += 1
    print(f"\ntold one second, {early} of the {len(turned_away)} would have come back too early, and {late} later than they had to")
    print("\nOK")
