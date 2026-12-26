"""Worked example: refuse a request that would wait too long.

Orbit's model replica answers one request at a time, in two seconds. A
caller waits five seconds and then leaves. The server that shipped put
every request in line, however long the line was. In a burst, the line
grew past five seconds, and from then on the replica spent its time on
answers that nobody was waiting for. This file looks at the line when a
request arrives, and refuses the request at once when its answer could not
come in time.

Input: the arrival times of twelve requests, inline.
Output: when each request is answered, both ways, and three totals.
Run alone: python solution.py
"""

SERVICE = 2.0           # seconds the replica needs for one request
PATIENCE = 5.0          # seconds a caller waits for the answer

ARRIVALS = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5]


def run_shipped(arrivals, service):
    """What shipped: every request waits its turn, however long that is.
    Returns the moment each one is answered."""
    answered = []
    free_at = 0.0
    for arrive in arrivals:
        start = max(arrive, free_at)
        free_at = start + service
        answered.append(free_at)
    return answered


def run(arrivals, service, patience):
    """Refuse a request at the door when its answer could not come while
    the caller still waits. Returns the moment each one is answered, and
    None for a request that was refused."""
    answered = []
    free_at = 0.0
    for arrive in arrivals:
        start = max(arrive, free_at)
        if start + service - arrive > patience:
            answered.append(None)
            continue
        free_at = start + service
        answered.append(free_at)
    return answered


def in_time(arrivals, answered, patience):
    """How many requests were answered while their caller still waited."""
    count = 0
    for place in range(len(arrivals)):
        if answered[place] is not None and answered[place] - arrivals[place] <= patience:
            count += 1
    return count


def busy_until(answered):
    """The moment the replica has nothing left to do."""
    last = 0.0
    for moment in answered:
        if moment is not None and moment > last:
            last = moment
    return last


def cell(arrive, moment, patience):
    """What happened to one request, as text."""
    if moment is None:
        return f"refused at {arrive:.1f}"
    if moment - arrive > patience:
        return f"answered at {moment:4.1f}, too late"
    return f"answered at {moment:4.1f}"


if __name__ == "__main__":
    old = run_shipped(ARRIVALS, SERVICE)
    new = run(ARRIVALS, SERVICE, PATIENCE)
    print(f"{len(ARRIVALS)} requests, one every {ARRIVALS[1] - ARRIVALS[0]:.1f} seconds; one takes {SERVICE:.1f} seconds, and a caller waits {PATIENCE:.1f}")

    print(f"\n{'request':>7}{'arrives':>9}   {'as shipped':<28}with the rule")
    for place in range(len(ARRIVALS)):
        arrive = ARRIVALS[place]
        print(f"{place + 1:>7}{arrive:>9.1f}   {cell(arrive, old[place], PATIENCE):<28}{cell(arrive, new[place], PATIENCE)}")

    late = len(ARRIVALS) - in_time(ARRIVALS, old, PATIENCE)
    refused = new.count(None)
    print(f"\nas shipped:    {in_time(ARRIVALS, old, PATIENCE)} of {len(ARRIVALS)} answered in time, {late} answered after the caller left, busy until {busy_until(old):.1f}")
    print(f"with the rule: {in_time(ARRIVALS, new, PATIENCE)} of {len(ARRIVALS)} answered in time, {refused} refused at the door, busy until {busy_until(new):.1f}")

    assert in_time(ARRIVALS, new, PATIENCE) > in_time(ARRIVALS, old, PATIENCE), "refusing some lets more be answered in time"
    assert in_time(ARRIVALS, new, PATIENCE) + refused == len(ARRIVALS), "with the rule no answer comes too late"
    assert busy_until(new) < busy_until(old)
    print("\nOK")
