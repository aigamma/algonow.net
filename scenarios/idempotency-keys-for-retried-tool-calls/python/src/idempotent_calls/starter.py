"""Practice: change one behavior of the worked example.

The worked example leans on the client to make up a key and to send the same
one again. A client that restarts between two attempts has forgotten its key.
Make the key from the request itself instead. Write key_of: the same content
gives the same key, whatever the order of its fields, and any other content
gives another key.

Hint: json.dumps(body, sort_keys=True) writes a dictionary as text with its
fields in alphabetical order, so two dictionaries with the same content give
the same text. hashlib.sha256(text.encode("utf-8")).hexdigest() turns that
text into 64 hexadecimal characters, and [:16] keeps the first sixteen.

Expected: the refund of 49.50 on T-102 gets the key d40ee9aa0bd47b48, with
its fields in either order, and the eight refunds are paid once each.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import hashlib
import json
import sys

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


def key_of(body):
    """Your change goes here: the same content has to give the same key,
    whatever the order of its fields."""
    return str(body)


if __name__ == "__main__":
    one_way = key_of({"ticket": "T-102", "cents": 4950})
    other_way = key_of({"cents": 4950, "ticket": "T-102"})
    if one_way != other_way:
        print("NOT OK: the same refund with its fields in another order has to have the same key")
        print(f"got {one_way} and {other_way}")
        print("Write the request as text with json.dumps(body, sort_keys=True) before hashing it.")
        sys.exit(1)
    if key_of({"ticket": "T-102", "cents": 4951}) == one_way or key_of({"ticket": "T-103", "cents": 4950}) == one_way:
        print("NOT OK: another amount or another ticket has to give another key")
        sys.exit(1)
    if one_way != "d40ee9aa0bd47b48":
        print(f"NOT OK: sha256 of the sorted text, cut to 16 characters, gives d40ee9aa0bd47b48 for this refund; got {one_way}")
        sys.exit(1)

    ledger = []
    done = {}
    for refund in REFUNDS:
        body = {"ticket": refund["ticket"], "cents": refund["cents"]}
        request = {"key": key_of(body), "ticket": refund["ticket"], "cents": refund["cents"]}
        for _ in range(refund["lost"] + 1):
            handle_once(ledger, done, request)
    paid = 0
    for ticket, cents in ledger:
        paid += cents
    print(f"the refund of 49.50 on T-102 has the key {one_way}, with its fields in either order")
    print(f"{len(REFUNDS)} refunds sent in {len(done)} keys: {len(ledger)} payments, {paid / 100:.2f} paid")

    again = {"ticket": "T-108", "cents": 575}
    before = len(ledger)
    handle_once(ledger, done, {"key": key_of(again), "ticket": "T-108", "cents": 575})
    print(f"a second refund of 5.75 on T-108, meant as a new one: {len(ledger) - before} payments")
    print("a key made from the content cannot tell a new request from a retry")

    assert len(ledger) == len(REFUNDS) and paid == 27750
    print("\nOK")
