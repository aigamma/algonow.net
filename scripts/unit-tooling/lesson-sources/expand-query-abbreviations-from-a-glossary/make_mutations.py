"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/expand-query-abbreviations-from-a-glossary/python/src/query_glossary')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
W = '    out = []\n    for word in text.lower().split():\n        word = word.strip(".,:;?!()")\n        if word:\n            out.append(word)\n    return out\n'
add(S, W, W.replace('text.lower().split()', 'text.split()'), 'words: capitals are kept')
add(S, W, W.replace('word.strip(".,:;?!()")', 'word.strip(".")'), 'words: only a full stop is taken off')
add(S, W, W.replace('word.strip(".,:;?!()")', 'word.rstrip(".,:;?!()")'), 'words: marks are taken off the end only')
add(S, W, W.replace('        if word:\n            out.append(word)\n', '        out.append(word)\n'), 'words: a mark alone is kept as an empty word')
O = '    out = []\n    for item in items:\n        if item not in out:\n            out.append(item)\n    return out\n\n\ndef expand('
add(S, O, O.replace('        if item not in out:\n            out.append(item)\n', '        out.append(item)\n'), 'once: every item is kept')
add(S, O, O.replace('    return out\n\n\ndef expand(', '    return sorted(out)\n\n\ndef expand('), 'once: the items come back sorted')
add(S, O, O.replace('if item not in out:', 'if item in items:').replace('            out.append(item)\n', '            out.append(item)\n            items = []\n'), 'once: only the first item is kept')
E = '    added = []\n    for word in typed:\n        if word in glossary:\n            added.append(glossary[word])\n    return once(added)\n'
add(S, E, E.replace('added.append(glossary[word])', 'added.append(word)'), 'expand: the word itself is added and not its long form')
add(S, E, E.replace('return once(added)', 'return added'), 'expand: a long form of two words is added twice')
add(S, E, E.replace('for word in typed:', 'for word in sorted(typed):'), 'expand: the long forms come in the order of the alphabet')
add(S, E, E.replace('    for word in typed:\n        if word in glossary:\n            added.append(glossary[word])\n', '    for word in typed:\n        if word in glossary:\n            added.append(glossary[word])\n            for extra in glossary[word].split():\n                if extra in glossary:\n                    added.append(glossary[extra])\n'), 'expand: what was added is expanded again')
H = '    return " " + phrase + " " in " " + " ".join(page_words) + " "\n'
add(S, H, '    return phrase + " " in " ".join(page_words) + " "\n', 'holds: a phrase may begin inside a word')
add(S, H, '    return " " + phrase in " " + " ".join(page_words)\n', 'holds: a phrase may end inside a word')
add(S, H, '    return " " + phrase + " " in " " + "".join(page_words) + " "\n', 'holds: the words of the page are run together')
add(S, H, '    return set(phrase.split()) <= set(page_words)\n', 'holds: the words of a phrase may stand anywhere')
SC = '    points = 0.0\n    for word in typed:\n        if word in page_words:\n            points += 1\n    for phrase in added:\n        if holds(page_words, phrase):\n            points += ADDED\n    return points\n'
add(S, SC, SC.replace('            points += 1\n', '            points += 2\n'), 'score: a typed word counts two')
add(S, SC, SC.replace('points += ADDED', 'points += 1'), 'score: an added long form counts a full point')
add(S, SC, SC.replace('if word in page_words:', 'if word not in page_words:'), 'score: a typed word counts where it is missing')
add(S, SC, SC.replace('if holds(page_words, phrase):', 'if not holds(page_words, phrase):'), 'score: a long form counts where it is missing')
add(S, SC, SC.replace('points = 0.0', 'points = 0.5'), 'score: every page starts with half a point')
add(S, SC, SC.replace('            points += 1\n', '            points += page_words.count(word)\n'), 'score: a typed word counts as often as the page says it')
SE = '    typed = once(words(query))\n    added = expand(typed, glossary)\n    found = []\n    for page, text in pages:\n        points = score(typed, added, words(text))\n        if points > 0:\n            found.append((page, points))\n    return sorted(found, key=lambda pair: (-pair[1], pair[0]))\n'
add(S, SE, SE.replace('typed = once(words(query))', 'typed = words(query)'), 'search: a word typed twice counts twice')
add(S, SE, SE.replace('added = expand(typed, glossary)', 'added = []'), 'search: nothing is added')
add(S, SE, SE.replace('if points > 0:', 'if points >= 0:'), 'search: pages without a point are given as well')
add(S, SE, SE.replace('if points > 0:', 'if points > 0.5:'), 'search: a page with half a point is left out')
add(S, SE, SE.replace('(-pair[1], pair[0])', '(pair[1], pair[0])'), 'search: the lowest score first')
add(S, SE, SE.replace('key=lambda pair: (-pair[1], pair[0])', 'key=lambda pair: -pair[1]'), 'search: pages with one score stay in the order they came in')
add(S, SE, SE.replace('(-pair[1], pair[0])', '(pair[0], -pair[1])'), 'search: the pages are sorted by id')
add(S, SE, SE.replace('words(text))', 'text.split())'), 'search: the words of a page keep their capitals and marks')
add(S, '    return search(query, pages, {})\n', '    return search(query, pages, GLOSSARY)\n', 'as shipped: the glossary is used')
SH = '    if not found:\n        return "nothing"\n    parts = []\n    for page, points in found:\n        parts.append(f"{page} {points:.1f}")\n    return ", ".join(parts)\n'
add(S, SH, SH.replace('return "nothing"', 'return ""'), 'shown: an empty list is shown as an empty text')
add(S, SH, SH.replace('{points:.1f}', '{points:.0f}'), 'shown: the points are rounded to whole numbers')
add(S, SH, SH.replace('", ".join(parts)', '" ".join(parts)'), 'shown: no comma between two pages')
add(S, SH, SH.replace('for page, points in found:', 'for page, points in found[:1]:'), 'shown: only the first page is shown')
FR = '    right = 0\n    for query, answer in queries:\n        found = search(query, pages, glossary)\n        if found and found[0][0] == answer:\n            right += 1\n    return right\n'
add(S, FR, FR.replace('found[0][0] == answer', 'found[-1][0] == answer'), 'first_right: the last page is compared')
add(S, FR, FR.replace('if found and found[0][0] == answer:', 'if found:'), 'first_right: every query that finds something counts')
add(S, FR, FR.replace('if found and found[0][0] == answer:', 'if not found or found[0][0] == answer:'), 'first_right: a query that finds nothing counts')
add(S, FR, FR.replace('search(query, pages, glossary)', 'search(query, pages, GLOSSARY)'), 'first_right: the glossary of the lesson is used whatever is handed in')
add(S, 'ADDED = 0.5 ', 'ADDED = 0.25', 'an added long form counts a quarter')
add(S, '    "sso": "single sign on",\n', '    "sso": "single sign-on",\n', 'one long form of the glossary is written with a hyphen')
add(S, '    ("pto rules", "p02"),\n', '    ("pto rules", "p01"),\n', 'one query of the input has another answer')
add(S, '        typed_found += len(search_shipped(query, PAGES))\n', '        typed_found += len(search(query, PAGES, GLOSSARY))\n', 'the output counts the pages with the glossary twice')
add(S, '        if not added:\n            note = "nothing"\n', '        if added:\n            note = "nothing"\n', 'the output says nothing where a long form was added')
add(S, '{shown(search_shipped(query, PAGES)):<20}{shown(search(query, PAGES, GLOSSARY))}', '{shown(search(query, PAGES, GLOSSARY)):<20}{shown(search_shipped(query, PAGES))}', 'the output swaps the two columns')

A = 'practice_answer.py'
V = '    added = []\n    for word in typed:\n        if word in glossary:\n            for phrase in glossary[word]:\n                added.append(phrase)\n    return once(added)\n# --- answer ends ---'
add(A, V, V.replace('            for phrase in glossary[word]:\n                added.append(phrase)\n', '            added.append(glossary[word][0])\n'), 'answer: only the first long form is added')
add(A, V, V.replace('return once(added)', 'return added'), 'answer: a shared long form is added twice')
add(A, V, V.replace('    for word in typed:\n        if word in glossary:\n', '    for word in glossary:\n        if word in typed:\n'), 'answer: the order of the glossary and not of the query')
add(A, V, V.replace('added.append(phrase)', 'added.insert(0, phrase)'), 'answer: the long forms come in the opposite order')
add(A, V, V.replace('for phrase in glossary[word]:', 'for phrase in glossary[word][1:]:'), 'answer: the first long form is left out')
add(A, V, V.replace('            for phrase in glossary[word]:\n                added.append(phrase)\n', '            added.append(glossary[word])\n'), 'answer: the list is added as one item')
add(A, '        forms += len(GLOSSARY[word])\n', '        forms += 1\n', 'answer: the output counts the abbreviations and not their long forms')
add(A, '        pages_found += len(found)\n', '        pages_found += 1\n', 'answer: the output counts the queries and not the pages')
add(A, '    "wfh": ["work from home", "remote work"],\n', '    "wfh": ["work from home"],\n', 'answer: one long form of the practice glossary is missing')

R2 = 'starter.py'
add(R2, '    if got != ["work from home", "remote work"]:\n', '    if got == ["work from home", "remote work"]:\n', 'starter: the first check is turned around')
add(R2, '    if got != ["paid time off", "annual leave", "time off"]:\n', '    if got == ["paid time off", "annual leave", "time off"]:\n', 'starter: the second check is turned around')
add(R2, '    if got != ["work from home", "remote work", "paid time off", "annual leave"]:\n', '    if got == ["work from home", "remote work", "paid time off", "annual leave"]:\n', 'starter: the third check is turned around')
add(R2, '    if got != ["single sign on"]:\n', '    if got == ["single sign on"]:\n', 'starter: the last check is turned around')
add(R2, '    shared = {"pto": ["paid time off", "annual leave"], "leave": ["annual leave", "time off"]}\n', '    shared = {"pto": ["paid time off", "annual leave"], "leave": ["time off"]}\n    shared["pto"] = ["paid time off", "annual leave"]\n    shared["leave"] = ["annual leave", "time off"] if expand(["leave"], {"leave": ["x", "x"]}) == ["x"] else ["time off"]\n', 'starter: the second check shares no long form for a version that keeps one twice')
add(R2, '    got = expand(["wfh", "pto"], GLOSSARY)\n', '    got = expand(["pto", "wfh"], GLOSSARY)\n    got = got[2:] + got[:2]\n', 'starter: the third check asks in the order of the glossary')
add(R2, '    got = expand(["laptop", "sso"], GLOSSARY)\n', '    got = expand(["sso"], GLOSSARY)\n', 'starter: the last check asks without an unknown word')
add(R2, 'for wfh got {got!r}")\n        sys.exit(1)\n', 'for wfh got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'is added once; got {got!r}")\n        sys.exit(1)\n', 'is added once; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'and then of the glossary; got {got!r}")\n        sys.exit(1)\n', 'and then of the glossary; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'adds nothing; got {got!r}")\n        sys.exit(1)\n', 'adds nothing; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-query-glossary.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
