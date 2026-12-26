"""Practice: change one behavior of the worked example.

A replica can stop answering. In this file route takes a set with the
replicas that are down. As the file is written, a prompt whose replica
is down goes to the first replica in the list that is up, so one
replica gets every prompt of the one that failed. Change route so that
a prompt goes to the replica with the highest hash among the replicas
that are up. Then the prompts of a failed replica spread over the
others, each one to its own next choice, and a prompt whose replica is
up does not move.

Hint: build a list of the replicas that are not in the set, and hand
that list to by_highest.

Expected: with node3 down, its three prompts go to node1, node2, and
node4, one to each, and no other prompt moves.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import hashlib
import sys

PROMPTS = [
    "support-bot", "faq-bot", "billing-bot", "intake-form", "triage", "summary",
    "meeting-notes", "release-notes", "pager-notes", "code-review", "legal-review", "alt-text",
]
REPLICAS = ["node1", "node2", "node3", "node4"]
DOWN = {"node3"}     # the replicas that do not answer


def number_of(text):
    """A text as a very large number that is the same on every machine
    and in every run: its SHA-256 hash, read as a number."""
    return int(hashlib.sha256(text.encode()).hexdigest(), 16)


def by_highest(prompt, replicas):
    """The replica whose hash together with the prompt is the highest."""
    return max(replicas, key=lambda replica: number_of(replica + ":" + prompt))


def route(prompt, replicas, down):
    """Your change goes here. As shipped: the first replica that is up,
    for a prompt whose own replica is down."""
    best = by_highest(prompt, replicas)
    if best in down:
        for replica in replicas:
            if replica not in down:
                return replica
    return best


if __name__ == "__main__":
    got = route("code-review", REPLICAS, {"node3"})
    if got != "node4":
        print(f"NOT OK: with node3 down, code-review goes to its next choice, node4; got {got!r}")
        sys.exit(1)
    got = route("billing-bot", REPLICAS, {"node3"})
    if got != "node2":
        print(f"NOT OK: the next choice of billing-bot is node2, and not the replica after node3 in the list; got {got!r}")
        sys.exit(1)
    got = route("billing-bot", REPLICAS, {"node2", "node3"})
    if got != "node1":
        print(f"NOT OK: with node2 and node3 down, billing-bot goes to its third choice, node1; got {got!r}")
        sys.exit(1)

    print(f"{len(PROMPTS)} prompts, {len(REPLICAS)} replicas, and {' and '.join(sorted(DOWN))} is down\n")
    print(f"{'prompt':<15}{'replica':<9}with a replica down")
    load = {}
    for prompt in PROMPTS:
        now = route(prompt, REPLICAS, DOWN)
        load[now] = load.get(now, 0) + 1
        print(f"{prompt:<15}{by_highest(prompt, REPLICAS):<9}{now}")
    print()
    for replica in sorted(load):
        print(f"{replica} has {load[replica]} prompts")
    print("\nOK")
