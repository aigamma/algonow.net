"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/read-a-misspelled-query-word-as-the-closest-index-word/python/src/closest_word')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, '"P1": "refund policy for a canceled order",', '"P1": "refunds policy for a canceled order",', 'data: another word on the first page')
add(S, '"P4": "track the delivery of an order",', '"P4": "track the delivery of a parcel",', 'data: the page about delivery has no order')
add(S, 'SEARCHES = ["refnud policy", "pasword reset", "delivery opera"]', 'SEARCHES = ["refnud policy", "pasword reset", "delivery order"]', 'data: the third search has no strange word')
add(S, 'SEARCHES = ["refnud policy", "pasword reset", "delivery opera"]', 'SEARCHES = ["pasword reset", "refnud policy", "delivery opera"]', 'data: the first two searches are swapped')
add(S, 'BAR = 0.8\n', 'BAR = 0.7\n', 'data: a lower bar')

# ---- the index and the search
add(S, '            index.setdefault(word, set()).add(name)\n', '            index.setdefault(word, set()).add(text)\n', 'index: the text of a page where its name is meant')
add(S, '            index.setdefault(word, set()).add(name)\n', '            index[word] = {name}\n', 'index: a word keeps only the last page that has it')
add(S, '        for word in text.split():\n            index.setdefault', '        for word in text.split(" "):\n            index.setdefault', 'index: two blanks make an empty word')
add(S, '        for word in text.split():\n            index.setdefault', '        for word in text.split()[1:]:\n            index.setdefault', 'index: the first word of a page is left out')
F = '        on = index.get(word, set())\n        if pages is None:\n            pages = on\n        else:\n            pages = pages & on\n    if pages is None:\n        return []\n    return sorted(pages)\n'
add(S, F, F.replace('pages = pages & on', 'pages = pages | on'), 'found: the pages that have any of the words')
add(S, F, F.replace('pages = pages & on', 'pages = on'), 'found: the pages of the last word alone')
add(S, F, F.replace('pages = pages & on', 'pages = pages'), 'found: the pages of the first word alone')
add(S, F, F.replace('        on = index.get(word, set())\n', '        if word not in index:\n            continue\n        on = index[word]\n'), 'found: a word that the index does not have is passed over')
add(S, F, F.replace('    if pages is None:\n        return []\n    return sorted(pages)', '    return sorted(pages)'), 'found: a search of no words is an error')
add(S, F, F.replace('return sorted(pages)', 'return sorted(pages, reverse=True)'), 'found: the pages from the last to the first')
add(S, F, F.replace('            pages = on\n        else:', '            pages = set()\n        else:'), 'found: the first word is on no page')
add(S, F, F.replace('    if pages is None:\n        return []\n', '    if not pages:\n        return ["P1"]\n'), 'found: a search that finds nothing shows the first page')

# ---- how close, and the closest word
add(S, '    return difflib.SequenceMatcher(None, other, word).ratio()\n', '    return difflib.SequenceMatcher(None, word, other).ratio()\n', 'how close: the two words the other way round')
add(S, '    return difflib.SequenceMatcher(None, other, word).ratio()\n', '    return difflib.SequenceMatcher(None, other, word).quick_ratio()\n', 'how close: the letters are counted wherever they stand')
add(S, '    return difflib.SequenceMatcher(None, other, word).ratio()\n', '    return difflib.SequenceMatcher(None, other, word).real_quick_ratio()\n', 'how close: only the lengths of the two words are looked at')
C = '    close = difflib.get_close_matches(word, list(index), n=1, cutoff=bar)\n    if close:\n        return close[0]\n    return None\n'
add(S, C, C.replace('cutoff=bar', 'cutoff=0.6'), 'closest: the bar of get_close_matches when none is given')
add(S, C, C.replace('cutoff=bar', 'cutoff=BAR'), 'closest: the bar that is asked for is not used')
add(S, C, C.replace('list(index)', 'list(index)[1:]'), 'closest: the first word of the index is never looked at')
add(S, C, C.replace('    return None\n', '    return word\n'), 'closest: a word with no close word is given back as its own closest word')
add(S, C, C.replace('n=1, cutoff=bar)', 'n=1, cutoff=bar + 0.05)'), 'closest: a word that is exactly as close as the bar is not close enough')
add(S, C, C.replace('difflib.get_close_matches(word, list(index)', 'difflib.get_close_matches(word[1:], list(index)'), 'closest: the first letter of the word is not looked at')
add(S, C, C.replace('        return close[0]\n', '        return close[0].upper()\n'), 'closest: the closest word in capital letters')

# ---- read
R = '        if word in index:\n            words.append(word)\n            continue\n        other = closest(word, index, bar)\n'
add(S, R, '        other = closest(word, index, bar)\n', 'read: a word of the index is looked up for a close word too')
add(S, R, R.replace('            continue\n', ''), 'read: a word of the index is taken twice')
add(S, R, R.replace('closest(word, index, bar)', 'closest(word, index)'), 'read: the bar that is asked for is not handed on')
add(S, R, R.replace('        if word in index:\n', '        if word not in index:\n'), 'read: the words that the index has are the ones that are looked up')
add(S, '            words.append(word)\n            notes.append(f"{word} has no close word")\n', '            notes.append(f"{word} has no close word")\n', 'read: a word with no close word is dropped from the search')
add(S, '            words.append(other)\n            notes.append(f"{word} read as {other}")\n', '            words.append(word)\n            notes.append(f"{word} read as {other}")\n', 'read: the note says read as, and the word stays as it was typed')
add(S, '            notes.append(f"{word} read as {other}")\n', '            notes.append(f"{other} read as {word}")\n', 'read: the note has the two words the other way round')
add(S, '            notes.append(f"{word} read as {other}")\n', '', 'read: a word that was read as another gets no note')
add(S, '    return words, notes\n\n\ndef shown', '    return notes, words\n\n\ndef shown', 'read: the notes come back before the words')
add(S, '    for word in query.split():\n        if word in index:', '    for word in query.split(" "):\n        if word in index:', 'read: two blanks make an empty word of the search')
add(S, '    if not pages:\n        return "no page"\n', '    if not pages:\n        return ""\n', 'shown: nothing is written for no page')
add(S, '    return " ".join(pages)\n', '    return ", ".join(pages)\n', 'shown: the pages with commas')
add(S, '    return " ".join(pages)\n', '    return pages[0]\n', 'shown: the first page alone')

# ---- what the file prints
add(S, '        print(f"  {query:<16}{shown(found(index, query.split()))}")\n', '        print(f"  {query:<16}{shown(found(index, read(index, query)[0]))}")\n', 'output: what shipped reads the words as the rule does')
add(S, '        print(f"  {query:<16}{shown(found(index, query.split()))}")\n', '        print(f"  {query:<15}{shown(found(index, query.split()))}")\n', 'output: a narrower column for the search')
add(S, '        words, notes = read(index, query)\n', '        words, notes = read(index, query, 0.6)\n', 'output: the rule is run with the lower bar')
add(S, "{shown(found(index, words)):<9}{', '.join(notes)}", "{shown(found(index, words)):<8}{', '.join(notes)}", 'output: a narrower column for the pages')
add(S, "{shown(found(index, words)):<9}{', '.join(notes)}", "{shown(found(index, query.split())):<9}{', '.join(notes)}", 'output: the pages of the words as they were typed')
add(S, "f\"opera and order {how_close('opera', 'order'):.2f}, and the bar is {BAR:.2f}\")", "f\"opera and order {how_close('opera', 'order'):.1f}, and the bar is {BAR:.2f}\")", 'output: how close with one decimal')
add(S, "    print(f\"  how close: refnud and refund {how_close('refnud', 'refund'):.2f}, \"", "    print(f\"  how close: refnud and refund {how_close('refnud', 'policy'):.2f}, \"", 'output: how close refnud is to another word')
add(S, '    low = read(index, "delivery opera", 0.6)\n', '    low = read(index, "delivery opera", 0.7)\n', 'output: the lower bar is not low enough to read opera as order')
add(S, 'and the search finds {shown(found(index, low[0]))}")', 'and the search finds {shown(found(index, ["delivery"]))}")', 'output: the pages of the known word alone')
add(S, '    print()\n', '', 'output: no empty line under the first')
add(S, 'f"{len(PAGES)} pages, {len(index)} words in the index, and {len(SEARCHES)} searches; "', 'f"{len(PAGES)} pages, {len(PAGES)} words in the index, and {len(SEARCHES)} searches; "', 'output: the pages are counted as the words of the index')

# ---- the answer of the practice variation
A = 'practice_answer.py'
P = '    close = difflib.get_close_matches(word, list(index), n=2, cutoff=bar)\n    if len(close) == 2 and how_close(word, close[0]) == how_close(word, close[1]):\n        return sorted(close)\n    return close[:1]\n'
add(A, P, P.replace('n=2, cutoff=bar', 'n=1, cutoff=bar'), 'answer file: only the closest word is asked for')
add(A, P, P.replace('n=2, cutoff=bar', 'n=3, cutoff=bar'), 'answer file: three close words are asked for, and two are expected')
add(A, P, P.replace('n=2, cutoff=bar', 'n=2, cutoff=0.6'), 'answer file: the bar is lowered')
add(A, P, P.replace('== how_close(word, close[1])', '!= how_close(word, close[1])'), 'answer file: the search asks when the two words are not equally close')
add(A, P, P.replace('== how_close(word, close[1])', '>= how_close(word, close[1])'), 'answer file: the search asks whenever two words are close')
add(A, P, P.replace('        return sorted(close)\n', '        return close\n'), 'answer file: the two words as difflib orders them')
add(A, P, P.replace('        return sorted(close)\n', '        return []\n'), 'answer file: no word is given when two are equally close')
add(A, P, P.replace('    return close[:1]\n', '    return close\n'), 'answer file: two words are given when one is closer')
add(A, P, P.replace('len(close) == 2 and ', ''), 'answer file: the second close word is looked at when there is none')
add(A, P, P.replace('        return sorted(close)\n', '        return sorted(close, reverse=True)\n'), 'answer file: the two words from the last of the alphabet to the first')
add(A, '        if len(close) == 1:\n', '        if close:\n', 'answer file: of two words that are equally close the first is read')
add(A, '            notes.append(f"{word} could be {\' or \'.join(close)}")\n', '            notes.append(f"{word} could be {\', \'.join(close)}")\n', 'answer file: the two words of a question with a comma')
add(A, '            words.append(word)\n            if close:\n', '            if close:\n', 'answer file: a word that could be two words is dropped from the search')
add(A, '            if close:\n                notes.append', '            if not close:\n                notes.append', 'answer file: the notes for two close words and for none are swapped')
add(A, '    return difflib.SequenceMatcher(None, other, word).ratio()\n', '    return difflib.SequenceMatcher(None, word, other).ratio()\n', 'answer file: how close, the other way round')
add(A, '            pages = pages & on\n', '            pages = pages | on\n', 'answer file: the pages that have any of the words')
add(A, '    if pages is None:\n        return []\n', '', 'answer file: a search of no words is an error')
add(A, '        for word in text.split():\n', '        for word in text.split(" "):\n', 'answer file: two blanks make an empty word')
add(A, 'BAR = 0.8\n', 'BAR = 0.85\n', 'answer file: a higher bar')
add(A, '        print(f"  {query:<16}{told:<9}{\', \'.join(notes)}")\n', '        print(f"  {query:<16}{told:<9}{\'; \'.join(notes)}")\n', 'answer file: the notes of a search with a semicolon')
add(A, '        told = "no page"\n', '        told = "nothing"\n', 'answer file: another word for no page')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '    return difflib.get_close_matches(word, list(index), n=1, cutoff=bar)\n', '    return []\n', 'starter: as shipped no word is ever close')
add(ST, '    return difflib.get_close_matches(word, list(index), n=1, cutoff=bar)\n', '    return difflib.get_close_matches(word, list(index), n=2, cutoff=bar)\n', 'starter: as shipped the two closest words are given')
add(ST, '"when two words are equally close, the search does not choose")\n        sys.exit(1)', '"when two words are equally close, the search does not choose")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"when two words are equally close, the search does not choose")', '"the search does not choose")', 'starter: a shorter message')
add(ST, '        if tie[0] == "export":\n', '        if tie[0] == "report":\n', 'starter: the first check names the word that was read as the one that is as close')
add(ST, '    if len(tie) == 1:\n', '    if len(tie) == 3:\n', 'starter: the first check lets one word pass')
add(ST, '    if not tie:\n', '    if tie is None:\n', 'starter: the second check lets an empty list pass')
add(ST, '    if tie != ["export", "report"]:\n', '    if len(tie) != 2:\n', 'starter: the third check lets the two words pass in any order')
add(ST, '    if closest("ordr", index) != ["order"]:\n', '    if not closest("ordr", index):\n', 'starter: the fourth check lets two words pass where one is closer')
add(ST, '    if closest("opera", index) != []:\n', '    if len(closest("opera", index)) > 1:\n', 'starter: the fifth check lets one word pass for a word that has none')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
