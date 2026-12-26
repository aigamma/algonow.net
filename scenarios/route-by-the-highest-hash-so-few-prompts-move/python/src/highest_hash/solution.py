"""Worked example: route by the highest hash, so that few prompts move.

Each replica of Orbit's model keeps the long system prompts that it has
worked on, so a request is fast on a replica that has seen its prompt
before. The balancer that shipped sends a prompt to the replica at the
place of its hash, divided by the number of replicas, with the
remainder taken. Then a fifth replica was added, the remainders
changed, and most prompts went to a replica that had never seen them.
This file gives every pair of a prompt and a replica a hash, and sends
the prompt to the replica with the highest one.

Input: twelve prompts by name, four replicas, and a fifth one that is
added, inline.
Output: for each prompt its replica before and after, both ways, and
the number of prompts that move.
Run alone: python solution.py
"""
import hashlib

PROMPTS = [
    "support-bot", "faq-bot", "billing-bot", "intake-form", "triage", "summary",
    "meeting-notes", "release-notes", "pager-notes", "code-review", "legal-review", "alt-text",
]
REPLICAS = ["node1", "node2", "node3", "node4"]
ADDED = "node5"


def number_of(text):
    """A text as a very large number that is the same on every machine
    and in every run: its SHA-256 hash, read as a number."""
    return int(hashlib.sha256(text.encode()).hexdigest(), 16)


def by_remainder(prompt, replicas):
    """What shipped: the replica at the place of the hash of the prompt,
    divided by the number of replicas, with the remainder taken."""
    return replicas[number_of(prompt) % len(replicas)]


def by_highest(prompt, replicas):
    """The replica whose hash together with the prompt is the highest."""
    return max(replicas, key=lambda replica: number_of(replica + ":" + prompt))


def moved(prompts, before, after, choose):
    """The prompts that go to another replica when the replicas change
    from `before` to `after`, with `choose` as the way to route."""
    out = []
    for prompt in prompts:
        if choose(prompt, before) != choose(prompt, after):
            out.append(prompt)
    return out


if __name__ == "__main__":
    more = REPLICAS + [ADDED]
    print(f"{len(PROMPTS)} prompts, {len(REPLICAS)} replicas, and then {ADDED} is added\n")
    print(f"{'prompt':<15}{'by remainder':<19}by highest hash")
    for prompt in PROMPTS:
        old = f"{by_remainder(prompt, REPLICAS)} -> {by_remainder(prompt, more)}"
        new = f"{by_highest(prompt, REPLICAS)} -> {by_highest(prompt, more)}"
        print(f"{prompt:<15}{old:<19}{new}")

    shipped = moved(PROMPTS, REPLICAS, more, by_remainder)
    ruled = moved(PROMPTS, REPLICAS, more, by_highest)
    print(f"\nas shipped, by remainder: {len(shipped)} of {len(PROMPTS)} prompts move")
    print(f"by highest hash: {len(ruled)} of {len(PROMPTS)} prompts move, every one of them to {ADDED}")

    for prompt in ruled:
        assert by_highest(prompt, more) == ADDED, "a prompt moves only to the replica that was added"
    assert len(ruled) < len(shipped), "fewer prompts move by highest hash"
    assert moved(PROMPTS, more, REPLICAS, by_highest) == ruled, "taking the replica away again moves the same prompts back"
    turned = list(reversed(REPLICAS))
    assert by_highest("triage", turned) == by_highest("triage", REPLICAS), "the order of the list does not matter"
    print("\nOK")
