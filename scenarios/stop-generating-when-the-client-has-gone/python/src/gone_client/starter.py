"""Practice: change one behavior of the worked example.

Orbit starts one model call for requests that ask the same thing at the
same moment, and every caller reads from that one stream. So a call can
have several clients. As the file is written, by_the_rule looks at the
first caller only, and stops the call when that one has left: the others
lose an answer that they were still waiting for. Change by_the_rule so
that it stops only when no caller is left. `callers` is a list with one
entry for each caller: after how many tokens that caller leaves, or None
for one that stays.

Expected: two callers, one leaves after 30 tokens and one stays: 200 tokens
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

EVERY = 8         # look at the connection every 8 tokens


def connected(leaves_after, sent):
    """A stand-in for asking the connection: is the client still there
    when `sent` tokens have gone out?"""
    return leaves_after is None or sent < leaves_after


def by_the_rule(length, callers, every):
    """Your change goes here. As shipped: look at the connection of the
    first caller every `every` tokens, and stop when that one has gone."""
    sent = 0
    while sent < length:
        if sent % every == 0 and not connected(callers[0], sent):
            break
        sent += 1
    return sent


if __name__ == "__main__":
    got = by_the_rule(200, [30, None], EVERY)
    if got != 200:
        print(f"NOT OK: one caller leaves after 30 tokens and one stays: all 200 tokens; got {got}")
        sys.exit(1)
    got = by_the_rule(200, [None, 30], EVERY)
    if got != 200:
        print(f"NOT OK: one caller stays and one leaves after 30 tokens: all 200 tokens; got {got}")
        sys.exit(1)
    got = by_the_rule(200, [30, 100], EVERY)
    if got != 104:
        print(f"NOT OK: callers who leave after 30 and after 100 tokens: 104 tokens; got {got}")
        sys.exit(1)
    got = by_the_rule(200, [], EVERY)
    if got != 0:
        print(f"NOT OK: a call that nobody waits for is not started; got {got}")
        sys.exit(1)

    print("two callers, one leaves after 30 tokens and one stays: "
          f"{by_the_rule(200, [30, None], EVERY)} tokens")
    print("two callers, who leave after 30 and after 100 tokens: "
          f"{by_the_rule(200, [30, 100], EVERY)} tokens")
    print(f"one caller, who leaves after 30 tokens: {by_the_rule(200, [30], EVERY)} tokens")
    print("OK")
