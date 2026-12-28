"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/delete-old-chunks-when-a-document-changes/python/src/chunk_sync')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '                "Refunds are possible within 60 days.",\n', '                "Refunds are possible within 90 days.",\n', 'data: another old window')
add(S, '                "Refunds are possible within 30 days.",\n', '                "A refund is possible in the first 30 days.",\n', 'data: the new window in other words')
add(S, '                "A refund takes five days to arrive.",\n', '', 'data: the refund policy had four chunks')
add(S, '                "Large exports are sent by mail."],\n', '                "Large exports are sent by post."],\n', 'data: another new chunk of exports')
add(S, '    "trials": ["A trial lasts 14 days.",\n               "A trial needs no card."],\n}\nNOW', '}\nNOW', 'data: there never was a page of trials')
add(S, 'QUESTION = "within how many days are refunds possible"', 'QUESTION = "how are exports made"', 'data: another question')

add(S, '    return f"{name}#{place}"\n', '    return f"{name}#{place - 1}"\n', 'chunk_id: the places are counted from nothing')
add(S, '    return f"{name}#{place}"\n', '    return f"{name}-{place}"\n', 'chunk_id: another sign between the name and the place')
add(S, '    return key.rsplit("#", 1)[0]\n', '    return key.split("#")[0]\n', 'document_of: a name is cut at its first # sign')
add(S, '    return key.rsplit("#", 1)[0]\n', '    return key.rsplit("#", 1)[1]\n', 'document_of: the place and not the document')

WS = '''    for place, text in enumerate(chunks, start=1):
        index[chunk_id(name, place)] = text
'''
add(S, WS, WS.replace('enumerate(chunks, start=1)', 'enumerate(chunks)'), 'as shipped: the first chunk is filed under place 0')
add(S, WS, WS.replace('        index[chunk_id(name, place)] = text\n', '        index[chunk_id(name, place)] = name\n'), 'as shipped: the name is written in place of the text')
add(S, WS, WS.replace('enumerate(chunks, start=1)', 'enumerate(chunks[:2], start=1)'), 'as shipped: only the first two chunks are written')

WR = '''    keep = []
    for place in range(1, len(chunks) + 1):
        keep.append(chunk_id(name, place))
    removed = []
    for key in sorted(index):
        if document_of(key) == name and key not in keep:
            removed.append(key)
    for key in removed:
        del index[key]
    write_as_shipped(index, name, chunks)
    return removed
'''
add(S, WR, WR.replace('    for place in range(1, len(chunks) + 1):\n', '    for place in range(1, len(chunks) + 2):\n'), 'write: one old chunk beyond the new text is kept')
add(S, WR, WR.replace('    for place in range(1, len(chunks) + 1):\n', '    for place in range(1, len(chunks)):\n'), 'write: the last chunk of the new text is taken for an old one')
add(S, WR, WR.replace('        if document_of(key) == name and key not in keep:\n', '        if key not in keep:\n'), 'write: the chunks of every other document are removed too')
add(S, WR, WR.replace('        if document_of(key) == name and key not in keep:\n', '        if key.startswith(name) and key not in keep:\n'), 'write: a document whose name begins the same loses its chunks')
add(S, WR, WR.replace('        if document_of(key) == name and key not in keep:\n', '        if document_of(key) == name:\n'), 'write: every chunk of the document is told as removed')
add(S, WR, WR.replace('    for key in removed:\n        del index[key]\n', ''), 'write: the old chunks are named and not removed')
add(S, WR, WR.replace('    for key in removed:\n        del index[key]\n', '    for key in removed[:1]:\n        del index[key]\n'), 'write: only the first old chunk is removed')
add(S, WR, WR.replace('    write_as_shipped(index, name, chunks)\n    return removed\n', '    return removed\n'), 'write: the new chunks are not written')
add(S, WR, WR.replace('    return removed\n', '    return keep\n'), 'write: the chunks that are kept are told as removed')
add(S, WR, WR.replace('    for key in sorted(index):\n        if document_of(key) == name and key not in keep:', '    for key in sorted(index, reverse=True):\n        if document_of(key) == name and key not in keep:'), 'write: the removed chunks are told in the reverse order')

NI = '''    removed = []
    for name in documents:
        if by_the_rule:
            removed += write(index, name, documents[name])
        else:
            write_as_shipped(index, name, documents[name])
    if by_the_rule:
        gone = []
        for key in sorted(index):
            if document_of(key) not in documents:
                gone.append(key)
        for key in gone:
            del index[key]
        removed += gone
    return removed
'''
add(S, NI, NI.replace('        if by_the_rule:\n            removed += write(index, name, documents[name])\n        else:\n            write_as_shipped(index, name, documents[name])\n', '        write_as_shipped(index, name, documents[name])\n'), 'nightly: the rule does not remove the old chunks of a document that changed')
add(S, NI, NI.replace('            removed += write(index, name, documents[name])\n', '            write(index, name, documents[name])\n'), 'nightly: what a changed document lost is not told')
add(S, NI, NI.replace('        else:\n            write_as_shipped(index, name, documents[name])\n', '        else:\n            removed += write(index, name, documents[name])\n'), 'nightly: what shipped removes old chunks too')
add(S, NI, NI.replace('    if by_the_rule:\n        gone = []', '    if not by_the_rule:\n        gone = []'), 'nightly: what shipped removes documents that were taken down, and the rule does not')
add(S, NI, NI.replace('            if document_of(key) not in documents:\n', '            if document_of(key) in documents:\n'), 'nightly: the documents that are listed are taken down')
add(S, NI, NI.replace('        for key in gone:\n            del index[key]\n', ''), 'nightly: a document that was taken down keeps its chunks')
add(S, NI, NI.replace('        removed += gone\n', ''), 'nightly: the chunks of a document that was taken down are not told')

FO = '''    asked = set(question.lower().split())
    scored = []
    for key in index:
        shared = len(asked & set(index[key].lower().rstrip(".").split()))
        if shared > 0:
            scored.append((-shared, key))
    scored.sort()
    out = []
    for minus, key in scored[:count]:
        out.append((key, index[key]))
    return out
'''
add(S, FO, FO.replace('    asked = set(question.lower().split())\n', '    asked = set(question.split())\n'), 'found: a capital letter in the question does not match')
add(S, FO, FO.replace('index[key].lower().rstrip(".").split()', 'index[key].rstrip(".").split()'), 'found: a capital letter in a chunk does not match')
add(S, FO, FO.replace('index[key].lower().rstrip(".").split()', 'index[key].lower().split()'), 'found: the last word of a chunk keeps its full stop')
add(S, FO, FO.replace('        if shared > 0:\n            scored.append((-shared, key))\n', '        scored.append((-shared, key))\n'), 'found: chunks that share no word are found too')
add(S, FO, FO.replace('            scored.append((-shared, key))\n', '            scored.append((shared, key))\n'), 'found: the fewest shared words first')
add(S, FO, FO.replace('    scored.sort()\n', ''), 'found: the chunks come in the order of the index')
add(S, FO, FO.replace('    for minus, key in scored[:count]:\n', '    for minus, key in scored:\n'), 'found: more chunks than were asked for')
add(S, FO, FO.replace('        out.append((key, index[key]))\n', '        out.append((key, question))\n'), 'found: the question in place of the text')
add(S, FO, FO.replace('        shared = len(asked & set(', '        shared = len(asked | set('), 'found: all words of both count as shared')

add(S, '    nightly(index, BEFORE, by_the_rule)\n    removed = nightly(index, NOW, by_the_rule)\n', '    removed = nightly(index, NOW, by_the_rule)\n', 'built: the night before never happened')
add(S, '    nightly(index, BEFORE, by_the_rule)\n    removed = nightly(index, NOW, by_the_rule)\n', '    nightly(index, NOW, by_the_rule)\n    removed = nightly(index, BEFORE, by_the_rule)\n', 'built: the two nights are changed over')
add(S, '    index, removed = built(False)\n    print("as shipped', '    index, removed = built(True)\n    print("as shipped', 'output: what shipped is given the rule')
add(S, '    index, removed = built(True)\n    print("with the rule', '    index, removed = built(False)\n    print("with the rule', 'output: the rule is given what shipped')
add(S, '    for key, text in found(index, QUESTION, 2):\n        print(f"  found {key}: {text}")\n    index, removed = built(True)', '    for key, text in found(index, QUESTION, 1):\n        print(f"  found {key}: {text}")\n    index, removed = built(True)', 'output: only the best chunk as shipped is shown')
add(S, '        live += len(NOW[name])\n', '        live += 1\n', 'output: the documents are counted as chunks')
add(S, 'f"{len(index) - live} of them from text that is gone")', 'f"{live} of them from text that is gone")', 'output: the chunks of today are told as the old ones')
add(S, '''print(f"  {len(removed)} chunks removed: {', '.join(removed)}")''', '''print(f"  {len(removed)} chunks removed: {', '.join(sorted(index))}")''', 'output: the chunks that are left are listed as removed')
add(S, '    print("with the rule, the chunks that a document no longer has are removed")', '    print("with the rule, the chunks which a document no longer has are removed")', 'output: another heading')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert found(shipped, QUESTION, 2)[1][0] == "refunds#4", "as shipped the old window is found"', 'assert found(shipped, QUESTION, 2)[1][0] != "refunds#4", "as shipped the old window is found"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    removed = []
    unread = []
    for name in documents:
        chunks = documents[name]
        if chunks is None:
            unread.append(name)
            continue
        removed += write(index, name, chunks)
    gone = []
    for key in sorted(index):
        if document_of(key) not in documents:
            gone.append(key)
    for key in gone:
        del index[key]
    return removed + gone, unread
'''
add(A2, AN, AN.replace('        if chunks is None:\n', '        if not chunks:\n'), 'answer: a page with no text is taken for one that could not be read')
add(A2, AN, AN.replace('            unread.append(name)\n            continue\n', '            continue\n'), 'answer: what could not be read is not told')
add(A2, AN, AN.replace('            unread.append(name)\n            continue\n', '            unread.append(name)\n            chunks = []\n'), 'answer: a document that could not be read is told, and loses its chunks all the same')
add(A2, AN, AN.replace('        if document_of(key) not in documents:\n', '        if document_of(key) not in documents or documents[document_of(key)] is None:\n'), 'answer: a document that could not be read is taken down')
add(A2, AN, AN.replace('    for key in gone:\n        del index[key]\n', ''), 'answer: a document that was taken down keeps its chunks')
add(A2, AN, AN.replace('    return removed + gone, unread\n', '    return removed, unread\n'), 'answer: the chunks of a document that was taken down are not told')
add(A2, AN, AN.replace('        removed += write(index, name, chunks)\n', '        write(index, name, chunks)\n'), 'answer: what a changed document lost is not told')
add(A2, AN, AN.replace('    return removed + gone, unread\n', '    return gone + removed, unread\n'), 'answer: the removed chunks are told in another order')
add(A2, '    "exports": None,\n', '    "exports": [],\n', 'answer file: the page of exports is empty and not unread')
add(A2, '    "trials": [],\n', '    "trials": None,\n', 'answer file: the page of trials could not be read')
add(A2, '    "faq#2": "A seat is one person.",\n', '', 'answer file: the faq had one chunk')
add(A2, '        if document_of(key) == name and key not in keep:\n', '        if key not in keep:\n', 'answer file: write removes the chunks of every other document')
add(A2, '        if document_of(key) == name:\n            count += 1\n', '        count += 1\n', 'answer file: held counts every chunk of the index')
add(A2, 'print(f"removed: {\', \'.join(removed)}")', 'print(f"removed: {\', \'.join(sorted(removed))}")', 'answer file: the removed chunks are printed in the order of their names')
add(A2, 'print(f"the index holds {len(index)} chunks")', 'print(f"the index holds {len(INDEX)} chunks")', 'answer file: the chunks of the night before are printed as those of tonight')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '        if chunks is None:\n            chunks = []\n', '        if chunks is None:\n            continue\n', 'starter: as shipped an unread document is passed over and not told')
add(ST, '    if lost != 0:\n', '    if lost > 5:\n', 'starter: the first check lets a document that could not be read lose its chunks')
add(ST, '    if held(index, "trials") != 0:\n', '    if held(index, "trials") > 5:\n', 'starter: the second check lets an empty page keep its chunks')
add(ST, '    if held(index, "faq") != 0:\n', '    if held(index, "faq") > 5:\n', 'starter: the third check lets a document that was taken down keep its chunks')
add(ST, '    if unread != ["exports"]:\n', '    if len(unread) > 5:\n', 'starter: the fourth check lets any list of unread documents pass')
add(ST, '"removed; a document that could not be read keeps its chunks")\n        sys.exit(1)', '"removed; a document that could not be read keeps its chunks")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: exports could not be read tonight, and', 'NOT OK: exports could not be read this night, and', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
