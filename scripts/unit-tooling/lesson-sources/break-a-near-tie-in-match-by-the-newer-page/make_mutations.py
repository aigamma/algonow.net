"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/break-a-near-tie-in-match-by-the-newer-page/python/src/near_tie')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    page, published, match = chunk\n    return match\n', '    page, published, match = chunk\n    return -match\n', 'match_of: the sign is turned around')
add(S, '    return sorted(found, key=match_of, reverse=True)\n', '    return sorted(found, key=match_of)\n', 'as shipped: the worst match first')
add(S, '    return sorted(found, key=match_of, reverse=True)\n', '    return list(found)\n', 'as shipped: the order in which the chunks were found')
NEXT = '''    ordered = by_match(left)
    best = ordered[0]
    pick = best
    for chunk in ordered[1:]:
        near = round(match_of(best) - match_of(chunk), 9) <= margin
        if near and chunk[1] > pick[1]:
            pick = chunk
    return pick
'''
add(S, NEXT, NEXT.replace('<= margin', '< margin'), 'next_one: a chunk at exactly the margin is no near tie')
add(S, NEXT, NEXT.replace('round(match_of(best) - match_of(chunk), 9)', 'match_of(best) - match_of(chunk)'), 'next_one: the difference is compared without rounding')
add(S, NEXT, NEXT.replace('match_of(best) - match_of(chunk)', 'match_of(pick) - match_of(chunk)'), 'next_one: the margin is measured from the chunk that is taken')
add(S, NEXT, NEXT.replace('chunk[1] > pick[1]', 'chunk[1] >= pick[1]'), 'next_one: of two that are as new, the worse match')
add(S, NEXT, NEXT.replace('chunk[1] > pick[1]', 'chunk[1] > best[1]'), 'next_one: newer than the best match, and not than the newest so far')
add(S, NEXT, NEXT.replace('chunk[1] > pick[1]', 'chunk[1] < pick[1]'), 'next_one: the oldest of the near ties')
add(S, NEXT, NEXT.replace('    pick = best\n', '    pick = ordered[-1]\n'), 'next_one: the search for the newest begins at the worst match')
add(S, NEXT, NEXT.replace('for chunk in ordered[1:]:', 'for chunk in ordered[2:]:'), 'next_one: the second best match is never looked at')
add(S, NEXT, NEXT.replace('        if near and chunk[1] > pick[1]:', '        if chunk[1] > pick[1]:'), 'next_one: every newer chunk is taken, near tie or not')
RANK = '''    left = list(found)
    out = []
    while left:
        pick = next_one(left, margin)
        out.append(pick)
        left.remove(pick)
    return out
'''
add(S, RANK, RANK.replace('        left.remove(pick)\n', '        left.pop(0)\n'), 'ranked: the first chunk is taken out, whichever one was chosen')
add(S, RANK, RANK.replace('    while left:\n', '    while len(left) > 1:\n'), 'ranked: the last chunk is left out')
add(S, RANK, RANK.replace('    left = list(found)\n', '    left = found\n'), 'ranked: the chunks are taken out of the list of the caller')
add(S, RANK, RANK.replace('        pick = next_one(left, margin)\n', '        pick = next_one(left, margin if not out else 0)\n'), 'ranked: after the first place the margin is forgotten')
add(S, '        names.append(page)\n', '        names.append(published)\n', 'pages: the days in place of the names')
add(S, '        ("note 2026-09", date(2026, 9, 14), 0.79),', '        ("note 2026-09", date(2026, 9, 14), 0.76),', 'the new note of the input is no near tie')
add(S, '        ("note 2026-06", date(2026, 6, 2), 0.78),', '        ("note 2026-06", date(2024, 6, 2), 0.78),', 'one note of the input is older than the note that it replaces')
add(S, 'MARGIN = 0.05 ', 'MARGIN = 0.02 ', 'the margin of the input is 0.02')
add(S, '    "how do i invite a teammate": "guide teams",\n', '    "how do i invite a teammate": "note 2026-08",\n', 'the right page of the last question is the note')
add(S, '        shipped_right += shipped[0] == RIGHT[question]\n', '        shipped_right += shipped[-1] == RIGHT[question]\n', 'the output counts the last place as shipped')
add(S, '        ruled = pages(ranked(found, MARGIN))\n', '        ruled = pages(ranked(found, 0))\n', 'the output ranks with no margin')
add(S, '''        print(f"  by match:    {', '.join(shipped)}")\n''', '''        print(f"  by match:    {', '.join(ruled)}")\n''', 'the output shows the order of the rule as the order by match')
add(S, '            print(f"  {page:<17}{published.isoformat():<12}{match:.2f}")\n', '            print(f"  {page:<17}{published.isoformat():<12}{match:.1f}")\n', 'the output shows the match with one decimal')

A = 'practice_answer.py'
CN = '''    if reviewed is not None and reviewed > published:
        return reviewed
    return published
# --- answer ends ---'''
add(A, CN, CN.replace('if reviewed is not None and reviewed > published:', 'if reviewed is not None:'), 'answer: a review from before the publication counts')
add(A, CN, CN.replace('reviewed > published:', 'reviewed < published:'), 'answer: only a review from before the publication counts')
add(A, CN, CN.replace('        return reviewed\n', '        return published\n'), 'answer: the day of the publication, as shipped')
add(A, '        if near and counted(chunk) > counted(pick):\n', '        if near and chunk[1] > pick[1]:\n', 'answer: the ranking does not ask for the day that counts')
add(A, '        if near and counted(chunk) > counted(pick):\n', '        if near and counted(chunk) > pick[1]:\n', 'answer: the chunk that is taken is still judged by its publication')
add(A, '        near = round(match_of(best) - match_of(chunk), 9) <= margin\n', '        near = round(match_of(best) - match_of(chunk), 9) < margin\n', 'answer: a chunk at exactly the margin is no near tie')
add(A, '        ("guide teams", date(2023, 9, 12), date(2026, 10, 20), 0.81),', '        ("guide teams", date(2023, 9, 12), date(2026, 7, 1), 0.81),', 'answer: the guide of the input was reviewed before the note came out')
add(A, '        right += first[0] == RIGHT[question]\n', '        right += 1\n', 'answer: the output counts every question as right')
add(A, '        first = ranked(found, MARGIN)[0]\n', '        first = ranked(found, MARGIN)[-1]\n', 'answer: the output takes the last place')
add(A, '        left.remove(pick)\n', '        left.pop(0)\n', 'answer: the first chunk is taken out, whichever one was chosen')

R2 = 'starter.py'
add(R2, '    if got != date(2026, 10, 20):\n', '    if got == date(2026, 10, 20):\n', 'starter: the first check is turned around')
add(R2, '    if got != date(2026, 8, 3):\n', '    if got == date(2026, 8, 3):\n', 'starter: the second check is turned around')
add(R2, '    if got != date(2026, 3, 1):\n', '    if got == date(2026, 3, 1):\n', 'starter: the last check is turned around')
add(R2, '    except TypeError:\n        got = "an error"\n', '    except TypeError:\n        got = date(2026, 8, 3)\n', 'starter: an error in the second check counts as the right answer')
add(R2, '    got = counted(("guide", date(2023, 9, 12), date(2026, 10, 20), 0.81))\n', '    got = counted(("guide", date(2026, 10, 20), date(2026, 10, 20), 0.81))\n', 'starter: the first check has a page that was reviewed on the day it was published')
add(R2, '        got = counted(("note", date(2026, 8, 3), None, 0.78))\n', '        got = counted(("note", date(2026, 8, 3), date(2026, 8, 3), 0.78))\n', 'starter: the second check has a page with a review')
add(R2, '    got = counted(("page", date(2026, 3, 1), date(2025, 1, 1), 0.5))\n', '    got = counted(("page", date(2025, 1, 1), date(2026, 3, 1), 0.5))\n', 'starter: the last check has a review after the publication')
add(R2, 'from its review, 2026-10-20; got {got}")\n        sys.exit(1)\n', 'from its review, 2026-10-20; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'counts from 2026-08-03; got {got}")\n        sys.exit(1)\n', 'counts from 2026-08-03; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'was published does not count; got {got}")\n        sys.exit(1)\n', 'was published does not count; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '    page, published, reviewed, match = chunk\n    return published\n\n\ndef next_one', '    page, published, reviewed, match = chunk\n    return reviewed\n\n\ndef next_one', 'starter: as shipped the day of the review is returned')
add(R2, '        if near and counted(chunk) > counted(pick):\n', '        if near and chunk[1] > pick[1]:\n', 'starter: the ranking does not ask for the day that counts')
add(R2, '        ("guide teams", date(2023, 9, 12), date(2026, 10, 20), 0.81),', '        ("guide teams", date(2023, 9, 12), date(2026, 7, 1), 0.81),', 'starter: the guide of the input was reviewed before the note came out')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-near-tie.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
