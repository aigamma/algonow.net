"""Answer to the practice variation: the highest hash among the replicas
that are up. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def route(prompt, replicas, down):
    """The replica with the highest hash among the replicas that are up."""
    up = []
    for replica in replicas:
        if replica not in down:
            up.append(replica)
    return by_highest(prompt, up)
# --- answer ends ---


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
