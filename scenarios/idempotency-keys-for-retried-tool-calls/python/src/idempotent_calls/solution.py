"""Worked example: give a retried tool call an idempotency key.

Orbit's assistant issues refunds through a tool, over a network. When the
reply to a call was lost, the client sent the call again, and the server,
which had already paid, paid again: three of eight refunds went out more than
once. This file gives every refund a key that stays the same on every
attempt. The server pays the first time it sees a key and keeps its reply; a
repeat of the key gets that reply back, and no money moves.

Input: eight refunds, inline, each with the number of replies the network
lost before one got through.
Output: what was paid as shipped, and what is paid with keys.
Run alone: python solution.py
"""
from collections import Counter

# Refunds to issue. Money is kept in whole cents. `lost` is how many replies
# the network dropped before one arrived: the server did its work each time.
REFUNDS = [
    {"ticket": "T-101", "cents": 2000, "lost": 0},
    {"ticket": "T-102", "cents": 4950, "lost": 1},
    {"ticket": "T-103", "cents": 1500, "lost": 0},
    {"ticket": "T-104", "cents": 8000, "lost": 0},
    {"ticket": "T-105", "cents": 1225, "lost": 1},
    {"ticket": "T-106", "cents": 3500, "lost": 0},
    {"ticket": "T-107", "cents": 6000, "lost": 2},
    {"ticket": "T-108", "cents": 575, "lost": 0},
]


def pay(ledger, ticket, cents):
    """The action itself. Money leaves, and the ledger records it."""
    ledger.append((ticket, cents))
    return f"refunded {cents / 100:.2f} on {ticket}"


def handle(ledger, request):
    """What shipped: the server pays every time it is asked."""
    return pay(ledger, request["ticket"], request["cents"])


def handle_once(ledger, done, request):
    """Pay once for each key. A repeat of a key gets the first reply again,
    and a key that comes back with another request is refused."""
    key = request["key"]
    if key in done:
        first, reply = done[key]
        if first != request:
            raise ValueError(f"key {key} was first used for another request")
        return reply
    reply = pay(ledger, request["ticket"], request["cents"])
    done[key] = (dict(request), reply)          # a copy, so that the record cannot change later
    return reply


def run(refunds, with_keys):
    """Send every refund the way the client did: once, and again for every
    reply that was lost. Returns the ledger of what was paid."""
    ledger = []
    done = {}
    for refund in refunds:
        request = {"key": f"refund-{refund['ticket']}", "ticket": refund["ticket"], "cents": refund["cents"]}
        for _ in range(refund["lost"] + 1):
            if with_keys:
                handle_once(ledger, done, request)
            else:
                handle(ledger, request)
    return ledger


def report(title, ledger, owed):
    """Print what one ledger says: payments, money, and the tickets paid more
    than once. Returns the cents paid."""
    paid = 0
    times = Counter()
    for ticket, cents in ledger:
        paid += cents
        times[ticket] += 1
    repeats = []
    for ticket, count in sorted(times.items()):
        if count > 1:
            repeats.append(f"{ticket} x{count}")
    print(title)
    print(f"  {len(ledger)} payments, {paid / 100:.2f} paid")
    print(f"  paid more than once: {', '.join(repeats) if repeats else 'none'}")
    print(f"  {(paid - owed) / 100:.2f} too much")
    return paid


if __name__ == "__main__":
    owed = 0
    requests = 0
    for refund in REFUNDS:
        owed += refund["cents"]
        requests += refund["lost"] + 1
    print(f"{len(REFUNDS)} refunds, {owed / 100:.2f} in all; {requests - len(REFUNDS)} replies were lost, so the client sent {requests} requests\n")
    shipped = report("what shipped, a server that pays on every request:", run(REFUNDS, False), owed)
    print()
    keyed = report("with a key for each refund:", run(REFUNDS, True), owed)
    print(f"  {requests - len(REFUNDS)} requests were answered from the record, and no money moved")

    assert (shipped, keyed, owed) == (45925, 27750, 27750), "as shipped 459.25 was paid where 277.50 was owed"
    assert len(run(REFUNDS, True)) == len(REFUNDS), "one payment for each refund, however often it was sent"
    print("\nOK")
