"""Practice: change one behavior of the worked example.

The worked example puts a section where its best hit is, so the security
page, with one strong hit, comes before the reset procedure, with two. Try
the other common rule, and let every hit count. Write sections_by_total: the
sections of the k best hits, ordered by the total score of their hits,
highest total first.

Hint: keep a running total for each section in a dictionary:
totals[name] = totals.get(name, 0.0) + score, where get returns 0.0 for a
section that has no total yet. Then sorted(totals, key=..., reverse=True)
sorts the names by their totals. Sections with the same total keep the order
of their best hit, because the sort is stable.

Expected: reset-password with 1.52, then account-security with 0.83, then
billing with 0.52. The section that holds the answer moves from place 2 to
place 1. It is not always the better rule: a total favors long sections.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# The help center, section by section. Every sentence is indexed on its own.
SECTIONS = {
    "reset-password": [
        "Go to the sign-in page and choose Forgot password.",
        "Enter the email address of your account.",
        "Open the link in the email within 15 minutes.",
        "Choose a new password of at least 12 characters.",
    ],
    "account-security": [
        "Turn on two-step sign-in under Settings.",
        "Support staff will never ask for your password.",
        "Review your signed-in devices every month.",
    ],
    "billing": [
        "Invoices are issued on the first day of the month.",
        "Change the card on file under Billing.",
        "A failed payment is retried after three days.",
        "If the retry fails, sign in and update the card.",
    ],
}
QUESTION = "How do I reset my password?"
ANSWER = "reset-password"       # the section that holds the whole answer
# What the retriever returned, in no particular order: section, sentence
# number, similarity score.
HITS = [
    ("reset-password", 3, 0.78),
    ("billing", 3, 0.52),
    ("account-security", 1, 0.83),
    ("reset-password", 2, 0.41),
    ("reset-password", 0, 0.74),
    ("account-security", 0, 0.47),
]
TOP_K = 4


def best_hits(hits, k):
    """The k hits with the highest scores, best first."""
    return sorted(hits, key=lambda hit: hit[2], reverse=True)[:k]


def parent_sections(hits, k):
    """The sections that the k best hits come from, each one once, in the
    order of its best hit, with the ranks of the hits that point at it."""
    found = {}
    for rank, (name, index, score) in enumerate(best_hits(hits, k), start=1):
        found.setdefault(name, []).append(rank)
    return found


def sections_by_total(hits, k):
    """Your change goes here: the sections of the k best hits, ordered by
    the total score of their hits, highest total first."""
    return list(parent_sections(hits, k))


if __name__ == "__main__":
    order = sections_by_total(HITS, TOP_K)
    if order != ["reset-password", "account-security", "billing"]:
        print(f"NOT OK: by total score the order is reset-password, account-security, billing; got {', '.join(order)}")
        print("Add up the scores of the hits of each section, and sort the sections by that total.")
        sys.exit(1)
    small = [("a", 0, 0.9), ("b", 0, 0.25), ("b", 1, 0.25), ("c", 0, 0.5)]
    if sections_by_total(small, 4) != ["a", "c", "b"]:
        print(f"NOT OK: totals of 0.9, 0.5 and 0.5 give a, c, b, with c before b because its best hit is higher; got {sections_by_total(small, 4)}")
        sys.exit(1)
    if sections_by_total(small, 2) != ["a", "c"]:
        print(f"NOT OK: only the k best hits count, and the 2 best are in a and c; got {sections_by_total(small, 2)}")
        sys.exit(1)

    totals = {}
    for name, index, score in best_hits(HITS, TOP_K):
        totals[name] = totals.get(name, 0.0) + score
    shown = []
    for name in order:
        shown.append(f"{name} {totals[name]:.2f}")
    by_best = list(parent_sections(HITS, TOP_K))
    print(f"by best hit:    {', '.join(by_best)}")
    print(f"by total score: {', '.join(shown)}")
    print(f"the section with the answer moves from place {by_best.index(ANSWER) + 1} to place {order.index(ANSWER) + 1}")
    print("\nOK")
