"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/show-chosen-chunks-in-reading-order/python/src/reading_order')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
BS = '    return sorted(chunks, key=lambda chunk: -chunk[2])[:k]\n'
add(S, BS, '    return sorted(chunks, key=lambda chunk: chunk[2])[:k]\n', 'as shipped: the chunks with the lowest score are chosen')
add(S, BS, '    return sorted(chunks, key=lambda chunk: -chunk[2])[:k + 1]\n', 'as shipped: one chunk too many is chosen')
add(S, BS, '    return sorted(chunks, key=lambda chunk: -chunk[2])[:max(k, 1)]\n', 'as shipped: with a k of 0 one chunk is chosen')
add(S, BS, '    return sorted(chunks, key=lambda chunk: (-chunk[2], chunk[0]))[:k]\n', 'as shipped: chunks with the same score are ordered by the name of the document')
add(S, BS, '    return sorted(chunks, key=lambda chunk: -chunk[1])[:k]\n', 'as shipped: the chunks are chosen by their place')
RO = '''    first = {}
    for place, chunk in enumerate(chosen):
        document = chunk[0]
        if document not in first:
            first[document] = place
    return sorted(chosen, key=lambda chunk: (first[chunk[0]], chunk[1]))
'''
add(S, RO, RO.replace('(first[chunk[0]], chunk[1])', '(chunk[0], chunk[1])'), 'reading order: the documents stand in the order of their names')
add(S, RO, RO.replace('(first[chunk[0]], chunk[1])', '(first[chunk[0]], -chunk[1])'), 'reading order: the places of a document run backwards')
add(S, RO, RO.replace('(first[chunk[0]], chunk[1])', '(first[chunk[0]], -chunk[2])'), 'reading order: inside a document the chunks stand by score')
add(S, RO, RO.replace('(first[chunk[0]], chunk[1])', 'chunk[1]'), 'reading order: the chunks stand by their place alone, with the documents mixed')
add(S, RO, RO.replace('        if document not in first:\n            first[document] = place\n', '        first[document] = place\n'), 'reading order: a document stands where its worst chunk stood')
add(S, RO, RO.replace('(first[chunk[0]], chunk[1])', '(-first[chunk[0]], chunk[1])'), 'reading order: the document of the best chunk comes last')
add(S, RO, RO.replace('    return sorted(chosen, key', '    return sorted(chosen[:3], key'), 'reading order: one chunk is lost')
add(S, RO, RO.replace('for place, chunk in enumerate(chosen):', 'for place, chunk in enumerate(reversed(chosen)):'), 'reading order: the documents are placed from the end of the list')
PL = '''    found = []
    for chunk in listing:
        if chunk[0] == document:
            found.append(chunk[1])
    return found
'''
add(S, PL, PL.replace('if chunk[0] == document:', 'if chunk[0] != document:'), 'places: the chunks of the other documents are taken')
add(S, PL, PL.replace('found.append(chunk[1])', 'found.append(chunk[2])'), 'places: the scores are given in place of the places')
add(S, PL, PL.replace('    return found\n', '    return sorted(found)\n'), 'places: the places are sorted, so every listing looks in order')
add(S, 'K = 4 ', 'K = 3 ', 'three chunks go into the prompt')
add(S, '    ("guide", 4, 0.88, "delete the data of the old workspace"),\n', '    ("guide", 4, 0.78, "delete the data of the old workspace"),\n', 'the last step of the guide has a lower score')
add(S, '    ("faq", 2, 0.80, "moving data does not move the members"),\n', '    ("faq", 2, 0.90, "moving data does not move the members"),\n', 'the chunk of the questions page has the highest score')
add(S, '    ruled = in_reading_order(shipped)\n', '    ruled = in_reading_order(CHUNKS)[:K]\n', 'the output puts all chunks in reading order and then takes four')
add(S, 'listings = (("as shipped, best first", shipped), ("by the rule, in reading order", ruled))', 'listings = (("as shipped, best first", ruled), ("by the rule, in reading order", shipped))', 'the output has the two listings the other way round')
add(S, '            print(f"  {document:<6}{place:<3}{score:<6.2f}{text}")\n', '            print(f"  {document:<6}{place:<3}{score:<6.1f}{text}")\n', 'the output rounds the scores to one decimal')
add(S, "read in the order {places(shipped, 'guide')}\")", "read in the order {places(ruled, 'guide')}\")", 'the output gives the order of the rule as the order that shipped')
add(S, "read in the order {places(ruled, 'guide')}\")", "read in the order {places(ruled, 'faq')}\")", 'the output gives the places of another document for the rule')

A = 'practice_answer.py'
AN = '''    lines = []
    before = None
    for document, place, text in listing:
        if before is not None and before[0] == document and place > before[1] + 1:
            lines.append(GAP)
        lines.append(text)
        before = (document, place)
    return lines
# --- answer ends ---'''
add(A, AN, AN.replace('place > before[1] + 1', 'place > before[1]'), 'answer: a gap is marked between two places that follow each other')
add(A, AN, AN.replace('place > before[1] + 1', 'place > before[1] + 2'), 'answer: one missing place is not marked')
add(A, AN, AN.replace('before is not None and before[0] == document and place', 'before is not None and place'), 'answer: the document is not compared')
add(A, AN, AN.replace('before[0] == document', 'before[0] != document'), 'answer: a gap is marked where another document begins')
add(A, AN, AN.replace('        before = (document, place)\n', '        before = before or (document, place)\n'), 'answer: every chunk is compared with the first one')
add(A, AN, AN.replace('            lines.append(GAP)\n        lines.append(text)\n', '        lines.append(text)\n'), 'answer: no gap is marked, as shipped')
add(A, AN, AN.replace('            lines.append(GAP)\n', '            lines.append(GAP)\n            lines.append(GAP)\n'), 'answer: a gap is marked twice')
add(A, AN, AN.replace('            lines.append(GAP)\n        lines.append(text)\n', '            lines.append(GAP)\n        lines.append(text.strip() + " ")\n'), 'answer: every text gets a space at its end')
add(A, 'GAP = "[a part of this document is left out here]"\n', 'GAP = "[...]"\n', 'answer: the text of the gap is three dots')
add(A, '    ("guide", 3, "import the file into the new workspace"),\n', '    ("guide", 2, "import the file into the new workspace"),\n', 'answer: the second chunk of the input stands at place 2')
add(A, '    print(f"\\ngaps marked: {lines.count(GAP)}")\n', '    print(f"\\ngaps marked: {len(lines) - len(LISTING) + 1}")\n', 'answer: the output counts one gap too many')

R2 = 'starter.py'
add(R2, '    if got != ["first", GAP, "third"]:\n', '    if got == ["first", GAP, "third"]:\n', 'starter: the first check is turned around')
add(R2, '    if got != ["third", "fourth"]:\n', '    if got == ["third", "fourth"]:\n', 'starter: the second check is turned around')
add(R2, '    if got != ["fourth", "sixth"]:\n', '    if got == ["fourth", "sixth"]:\n', 'starter: the last check is turned around')
add(R2, '    got = with_gaps([("guide", 1, "first"), ("guide", 3, "third")])\n    if got != ["first", GAP, "third"]:\n', '    got = with_gaps([("guide", 1, "first"), ("guide", 3, "third")])\n    if GAP not in got:\n', 'starter: the first check asks only that a gap is marked somewhere')
add(R2, '    got = with_gaps([("guide", 3, "third"), ("guide", 4, "fourth")])\n', '    got = with_gaps([("guide", 3, "third"), ("faq", 4, "fourth")])\n', 'starter: the second check has two documents')
add(R2, '    got = with_gaps([("guide", 4, "fourth"), ("faq", 6, "sixth")])\n', '    got = with_gaps([("guide", 4, "fourth"), ("faq", 5, "sixth")])\n', 'starter: the last check has two places that follow each other')
add(R2, "GAP stands there; got {got!r}\")\n        sys.exit(1)\n", "GAP stands there; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "so nothing is missing; got {got!r}\")\n        sys.exit(1)\n", "so nothing is missing; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "so nothing is missing there; got {got!r}\")\n        sys.exit(1)\n", "so nothing is missing there; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '    for document, place, text in listing:\n        lines.append(text)\n    return lines\n', '    for document, place, text in listing:\n        lines.append(text)\n        lines.append(GAP)\n    return lines[:-1]\n', 'starter: as shipped a gap stands between all chunks')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-reading-order.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
