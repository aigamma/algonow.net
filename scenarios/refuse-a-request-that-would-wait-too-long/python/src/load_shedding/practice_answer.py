"""Answer to the practice variation: retry_after gives the seconds after
which a refused request would be accepted. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def retry_after(arrive, free_at, service, patience):
    """The seconds after which a request that arrives now would be
    accepted: when the wait for the replica has come down to what the
    caller's patience allows. Never less than 0."""
    earliest = free_at - (patience - service)
    return max(earliest - arrive, 0.0)
# --- answer ends ---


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
