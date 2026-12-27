"""Worked example: break a near tie in match by the newer page.

Orbit's help center holds release notes and guides. A user asked how
many rows an export may have. Two release notes matched: one from 2024
that says 1,000 rows, and one from 2026 that says 10,000. The old one
matched the words of the question a little better, 0.82 against 0.79.
The search that shipped ranked by the match alone, and the assistant
answered 1,000.

The rule: chunks whose match lies within a small margin of the best
match are near ties. Among near ties the newest page comes first. Then
the same is done again with the chunks that are left. A page that
matches clearly best stays first, however old it is.

Input: four questions, each with three chunks that the search found:
the page, the day it was published, and its match. All inline.
Output: for each question the pages by match and by the rule, and the
page that holds the answer of today.
Run alone: python solution.py
"""
from datetime import date

MARGIN = 0.05        # matches this close to the best one are near ties

FOUND = {
    "how many rows can i export": [
        ("note 2024-03", date(2024, 3, 4), 0.82),       # says 1,000 rows
        ("note 2026-09", date(2026, 9, 14), 0.79),      # says 10,000 rows
        ("guide exports", date(2023, 6, 20), 0.61),
    ],
    "which plans have single sign-on": [
        ("note 2025-01", date(2025, 1, 20), 0.80),      # enterprise only
        ("note 2026-06", date(2026, 6, 2), 0.78),       # team too
        ("note 2026-11", date(2026, 11, 20), 0.48),     # a maintenance window
    ],
    "how do i reset my password": [
        ("guide passwords", date(2022, 2, 8), 0.88),    # old, and still right
        ("note 2026-10", date(2026, 10, 5), 0.64),      # a new login page
        ("note 2025-04", date(2025, 4, 11), 0.59),
    ],
    "how do i invite a teammate": [
        ("guide teams", date(2023, 9, 12), 0.81),       # old, and still right
        ("note 2026-08", date(2026, 8, 3), 0.78),       # a new invitation email
        ("note 2024-11", date(2024, 11, 18), 0.52),
    ],
}
# the page that holds the answer of today
RIGHT = {
    "how many rows can i export": "note 2026-09",
    "which plans have single sign-on": "note 2026-06",
    "how do i reset my password": "guide passwords",
    "how do i invite a teammate": "guide teams",
}


def match_of(chunk):
    page, published, match = chunk
    return match


def by_match(found):
    """What shipped: the chunks, the best match first."""
    return sorted(found, key=match_of, reverse=True)


def next_one(left, margin):
    """Of the chunks that are left, the one that comes next: those within
    `margin` of the best match are near ties, and the newest of them is
    taken. Of two that are as new, the better match."""
    ordered = by_match(left)
    best = ordered[0]
    pick = best
    for chunk in ordered[1:]:
        near = round(match_of(best) - match_of(chunk), 9) <= margin
        if near and chunk[1] > pick[1]:
            pick = chunk
    return pick


def ranked(found, margin):
    """The chunks in the order of the rule."""
    left = list(found)
    out = []
    while left:
        pick = next_one(left, margin)
        out.append(pick)
        left.remove(pick)
    return out


def pages(chunks):
    """The names of the pages of some chunks, in their order."""
    names = []
    for page, published, match in chunks:
        names.append(page)
    return names


if __name__ == "__main__":
    shipped_right = 0
    ruled_right = 0
    for question, found in FOUND.items():
        print(question)
        for page, published, match in found:
            print(f"  {page:<17}{published.isoformat():<12}{match:.2f}")
        shipped = pages(by_match(found))
        ruled = pages(ranked(found, MARGIN))
        print(f"  by match:    {', '.join(shipped)}")
        print(f"  by the rule: {', '.join(ruled)}")
        print(f"  the answer of today is in {RIGHT[question]}\n")
        shipped_right += shipped[0] == RIGHT[question]
        ruled_right += ruled[0] == RIGHT[question]

    print(f"as shipped: the right page comes first for {shipped_right} of {len(FOUND)} questions")
    print(f"by the rule: the right page comes first for {ruled_right} of {len(FOUND)} questions")

    export = FOUND["how many rows can i export"]
    assert pages(by_match(export))[0] == "note 2024-03", "as shipped: the old note"
    assert pages(ranked(export, MARGIN))[0] == "note 2026-09", "by the rule: the new note"
    assert pages(ranked(export, MARGIN))[1] == "note 2024-03", "the old note is second"
    password = FOUND["how do i reset my password"]
    assert pages(ranked(password, MARGIN))[0] == "guide passwords", "no near tie: the old guide"
    assert ranked(export, 0) == by_match(export), "with no margin, the order by match"
    assert (shipped_right, ruled_right) == (2, 3)
    print("\nOK")
