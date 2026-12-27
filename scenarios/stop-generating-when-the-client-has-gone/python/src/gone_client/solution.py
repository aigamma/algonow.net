"""Stop generating when the client has gone.

Orbit's assistant streams an answer token by token. A user who has seen
enough closes the tab, and the connection is gone. The server that
shipped went on to the end of the answer all the same: tokens that nobody
read, made on a model slot that the next request was waiting for.

The rule: every few tokens, look whether the client is still there. When
it is not, stop, and the slot is free for the next request. The first
look comes before the first token, so that an answer nobody waits for is
never started.

Run alone: python solution.py
"""

EVERY = 8         # look at the connection every 8 tokens

# Requests, in the order in which one model slot takes them: a name, the
# length of the full answer in tokens, and after how many tokens the client
# leaves. None: the client stays to the end. 0: it left while it waited.
REQUESTS = [
    ("r1", 120, None),
    ("r2", 200, 30),
    ("r3", 80, None),
    ("r4", 160, 0),
    ("r5", 240, 100),
    ("r6", 60, None),
    ("r7", 180, 45),
    ("r8", 100, None),
]


def connected(leaves_after, sent):
    """A stand-in for asking the connection: is the client still there
    when `sent` tokens have gone out?"""
    return leaves_after is None or sent < leaves_after


def as_shipped(length, leaves_after):
    """What shipped: every token of the answer, whoever is there to read
    it. The number of tokens that were made."""
    sent = 0
    while sent < length:
        sent += 1
    return sent


def by_the_rule(length, leaves_after, every):
    """The rule: look at the connection every `every` tokens, before the
    first one too, and stop when the client has gone. The number of
    tokens that were made."""
    sent = 0
    while sent < length:
        if sent % every == 0 and not connected(leaves_after, sent):
            break
        sent += 1
    return sent


def unread(made, leaves_after):
    """The tokens that were made after the client had left."""
    if leaves_after is None:
        return 0
    return max(0, made - leaves_after)


if __name__ == "__main__":
    print("request  answer  client   as shipped      with the rule")
    print("                 leaves   made  unread    made  unread")
    made = {"as shipped": 0, "the rule": 0}
    lost = {"as shipped": 0, "the rule": 0}
    starts = {"as shipped": 0, "the rule": 0}
    for name, length, leaves_after in REQUESTS:
        shipped = as_shipped(length, leaves_after)
        ruled = by_the_rule(length, leaves_after, EVERY)
        for way in made:
            starts[way] = made[way]
        made["as shipped"] += shipped
        made["the rule"] += ruled
        lost["as shipped"] += unread(shipped, leaves_after)
        lost["the rule"] += unread(ruled, leaves_after)
        leaves = "stays"
        if leaves_after is not None:
            leaves = str(leaves_after)
        print(f"{name:<8} {length:>6}  {leaves:<7} {shipped:>5} {unread(shipped, leaves_after):>7}"
              f"   {ruled:>5} {unread(ruled, leaves_after):>7}")
    print()
    for way in made:
        print(f"{way}: {made[way]} tokens made, {lost[way]} of them unread; "
              f"the last request starts after {starts[way]}")

    assert made == {"as shipped": 1140, "the rule": 544}, "the tokens that each way makes"
    assert lost == {"as shipped": 605, "the rule": 9}, "the tokens that nobody read"
    assert by_the_rule(160, 0, EVERY) == 0, "nothing is started for a client that has left"
    assert by_the_rule(120, None, EVERY) == 120, "a client that stays gets the whole answer"
    for name, length, leaves_after in REQUESTS:
        assert unread(by_the_rule(length, leaves_after, EVERY), leaves_after) < EVERY, \
            "with the rule fewer tokens go unread than lie between two looks"
    assert starts["the rule"] < starts["as shipped"], "the next request waits less"
    print("OK")
