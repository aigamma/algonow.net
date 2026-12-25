"""Worked example: retrieve single sentences, and send their sections.

Orbit's help center is indexed sentence by sentence, because a small chunk
matches a question precisely. The retriever's four best sentences went
straight into the prompt. For a question about resetting a password they held
two of the four steps of the procedure, and the model made up the rest. This
file keeps the small chunks for matching and hands the model their parents:
the section each hit comes from, each section once, best hit first.

Input: three help-center sections and the retriever's hits for one question,
inline.
Output: what shipped sent, what the sections send, and how many steps of the
answer each one holds.
Run alone: python solution.py
"""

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


def sentences_only(hits, sections, k):
    """What shipped: the k best sentences, on their own."""
    context = []
    for name, index, score in best_hits(hits, k):
        context.append(sections[name][index])
    return context


def parent_sections(hits, k):
    """The sections that the k best hits come from, each one once, in the
    order of its best hit, with the ranks of the hits that point at it."""
    found = {}
    for rank, (name, index, score) in enumerate(best_hits(hits, k), start=1):
        found.setdefault(name, []).append(rank)
    return found


def whole_sections(hits, sections, k):
    """Every sentence of those sections, section by section."""
    context = []
    for name in parent_sections(hits, k):
        context.extend(sections[name])
    return context


def measure(context, sections, answer):
    """The words in a context, and how many sentences of the answer's
    section it holds."""
    words = len(" ".join(context).split())
    held = 0
    for sentence in sections[answer]:
        if sentence in context:
            held += 1
    return words, held


if __name__ == "__main__":
    steps = len(SECTIONS[ANSWER])
    print(f"question: {QUESTION}")
    print(f"the retriever's {TOP_K} best hits, one sentence each:")
    for rank, (name, index, score) in enumerate(best_hits(HITS, TOP_K), start=1):
        print(f"  {rank}. {score:.2f}  {name}[{index}]  {SECTIONS[name][index]}")

    shipped = sentences_only(HITS, SECTIONS, TOP_K)
    words, held = measure(shipped, SECTIONS, ANSWER)
    print(f"\nwhat shipped sent those {len(shipped)} sentences: {words} words, with {held} of the {steps} steps of the answer")

    print("\ntheir sections, each one once, best hit first:")
    for place, (name, ranks) in enumerate(parent_sections(HITS, TOP_K).items(), start=1):
        hits = "hits" if len(ranks) > 1 else "hit"
        print(f"  {place}. {name}: {len(SECTIONS[name])} sentences, from {hits} {' and '.join(map(str, ranks))}")
    context = whole_sections(HITS, SECTIONS, TOP_K)
    more_words, all_held = measure(context, SECTIONS, ANSWER)
    print(f"that is {len(context)} sentences: {more_words} words, with {all_held} of the {steps} steps of the answer")

    assert held == 2 and all_held == steps, "the sentences alone hold half the answer, the sections all of it"
    assert list(parent_sections(HITS, TOP_K)) == ["account-security", "reset-password", "billing"]
    assert len(context) == len(set(context)), "no sentence is sent twice"
    for sentence in shipped:
        assert sentence in context, "every hit is still in the context"
    print("\nOK")
