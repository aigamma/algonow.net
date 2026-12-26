"""Worked example: number the sources in one place, and check every citation.

Orbit's answer bot shows a citation such as [2] as a link to its source. The
retriever returned five passages, and the three that fit the prompt were
numbered 1 to 3 there. But the page looked a citation up in the retriever's
list of five. So the link under [2] opened a passage the model had never
seen, and a citation of [4], which no passage in the prompt had, opened a
document all the same. This file builds the numbered context and the list
of sources together, and checks every citation in an answer against it.

Input: five retrieved passages, a budget in words, and one answer, inline.
Output: the numbered context, the source behind each number, and what each
citation in the answer points at, as shipped and with the list.
Run alone: python solution.py
"""

# The retriever's hits, best first: the document a passage comes from, and its text.
HITS = [
    ("refunds-eu.md", "Refunds in Europe reach your card within 5 working days."),
    ("refunds-policy.md", "A refund is possible within 30 days of a charge, for any plan, if the account is in good standing and "
                          "the charge was not for usage that has already been delivered."),
    ("refunds-calendar.md", "Weekends and public holidays do not count as working days."),
    ("refunds-us.md", "Refunds in the United States reach your card within 10 working days, and some banks add 2 more."),
    ("cards.md", "A refund goes to the card that paid."),
]
BUDGET = 32                             # words of context that fit into the prompt
ANSWER = "A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [3], or to another card [4]."


def pack(hits, budget):
    """The hits that fit into the budget, best first. A hit that does not
    fit is skipped, and a shorter one after it may still fit."""
    kept = []
    used = 0
    for doc, text in hits:
        words = len(text.split())
        if used + words > budget:
            continue
        kept.append((doc, text))
        used += words
    if hits and not kept:
        raise ValueError(f"no passage fits into a budget of {budget} words")
    return kept


def numbered_context(kept):
    """The text of the context for the prompt, and the source behind each
    number. Both come from one loop, so they cannot disagree."""
    lines = []
    sources = {}
    for number, (doc, text) in enumerate(kept, start=1):
        lines.append(f"[{number}] {text}")
        sources[number] = doc
    return "\n".join(lines), sources


def cited(answer):
    """The numbers in square brackets in an answer, in the order they come."""
    numbers = []
    for part in answer.split("[")[1:]:                  # what follows each opening bracket
        inside = part.split("]")[0]
        if "]" in part and inside.isdecimal():
            numbers.append(int(inside))
    return numbers


def unknown_citations(answer, sources):
    """The numbers an answer cites that are not in the list of sources."""
    return sorted(set(cited(answer)) - set(sources))


def shipped_link(number, hits):
    """What shipped: a citation is looked up in the retriever's hits."""
    return hits[number - 1][0]


if __name__ == "__main__":
    kept = pack(HITS, BUDGET)
    context, sources = numbered_context(kept)
    print(f"{len(HITS)} hits, a budget of {BUDGET} words, {len(kept)} passages in the prompt:")
    print(context)
    print("\nthe source behind each number:")
    for number, doc in sources.items():
        print(f"  [{number}] {doc}")

    wrong = 0
    print("\nwhat each citation in the answer points at:")
    for number in cited(ANSWER):
        shipped = shipped_link(number, HITS)
        right = sources.get(number, "no such source")
        if shipped != right:
            wrong += 1
        print(f"  [{number}]  as shipped: {shipped:<20} with the list: {right}")
    print(f"\nas shipped, {wrong} of {len(cited(ANSWER))} links open something the citation does not stand for")
    print(f"citations that no passage in the prompt has: {unknown_citations(ANSWER, sources)}")

    assert sources == {1: "refunds-eu.md", 2: "refunds-calendar.md", 3: "cards.md"}
    assert context.count("\n") == 2 and context.startswith("[1] Refunds in Europe")
    assert unknown_citations(ANSWER, sources) == [4] and wrong == 3
    print("\nOK")
