"""Answer to the practice variation: a call that several callers share
stops only when the last of them has left. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

EVERY = 8         # look at the connection every 8 tokens


def connected(leaves_after, sent):
    """A stand-in for asking the connection: is the client still there
    when `sent` tokens have gone out?"""
    return leaves_after is None or sent < leaves_after


# --- answer begins ---
def by_the_rule(length, callers, every):
    """Look at every connection every `every` tokens, before the first
    token too, and stop when no caller is left."""
    sent = 0
    while sent < length:
        if sent % every == 0:
            someone = False
            for leaves_after in callers:
                if connected(leaves_after, sent):
                    someone = True
            if not someone:
                break
        sent += 1
    return sent
# --- answer ends ---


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
