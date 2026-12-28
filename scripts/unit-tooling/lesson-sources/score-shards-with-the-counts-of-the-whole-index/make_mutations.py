"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-shards-with-the-counts-of-the-whole-index/python/src/whole_counts')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, '        "b4": {"invoice", "tax", "number"},\n', '        "b4": {"invoice", "download", "number"},\n', 'data: a fifth billing page has both words')
add(S, '        "b5": {"download", "receipt", "invoice"},\n', '        "b5": {"card", "receipt", "invoice"},\n', 'data: download is in three billing pages')
add(S, '        "a1": {"download", "sdk", "python"},\n', '        "a1": {"export", "sdk", "python"},\n', 'data: no API page says download')
add(S, '        "a2": {"webhook", "invoice", "event"},\n', '        "a2": {"webhook", "payment", "event"},\n', 'data: no API page says invoice')
add(S, '        "a3": {"rate", "limit", "token"},\n', '        "a3": {"rate", "invoice", "token"},\n', 'data: two API pages say invoice')
add(S, 'QUERY = ["download", "invoice"]\n', 'QUERY = ["invoice", "download"]\n', 'data: the words of the query the other way round')

# ---- counts
add(S, '    for word in query:\n        found[word] = 0\n', '    for word in query:\n        found[word] = 1\n', 'counts: every count begins at one')
add(S, '            if word in words:\n                found[word] += 1\n', '            if word not in words:\n                found[word] += 1\n', 'counts: the documents that lack a word are counted')
add(S, '            if word in words:\n                found[word] += 1\n', '            found[word] += 1\n', 'counts: every document counts for every word')
add(S, '    return len(documents), found\n', '    return len(documents) + 1, found\n', 'counts: a document too many')
add(S, '    return len(documents), found\n', '    return len(found), found\n', 'counts: the words of the query as the number of documents')

# ---- score
add(S, '            points += math.log(1 + total / found[word])\n', '            points += math.log(total / found[word])\n', 'score: a word that every document has weighs nothing')
add(S, '            points += math.log(1 + total / found[word])\n', '            points += math.log(1 + found[word] / total)\n', 'score: a word weighs more the more documents have it')
add(S, '            points += math.log(1 + total / found[word])\n', '            points += 1\n', 'score: the words of the query that a document has are counted')
add(S, '            points += math.log(1 + total / found[word])\n', '            points = math.log(1 + total / found[word])\n', 'score: the weight of the last word alone')
add(S, '            points += math.log(1 + total / found[word])\n', '            points += 1 + total / found[word]\n', 'score: no logarithm')
add(S, '    points = 0.0\n', '    points = 1.0\n', 'score: every document begins with a point')

# ---- best
add(S, '        order.append((-points, name))\n', '        order.append((points, name))\n', 'best: the lowest score first')
add(S, '    order.sort()\n', '', 'best: the pairs stay as they came')
add(S, '    order.sort()\n', '    order.sort(reverse=True)\n', 'best: the lowest score first, and names from the end')
add(S, '    for minus, name in order[:k]:\n', '    for minus, name in order[:k + 1]:\n', 'best: one more than k')
add(S, '    for minus, name in order[:k]:\n', '    for minus, name in order[1:k]:\n', 'best: the best one is left out')
add(S, '        out.append((name, -minus))\n', '        out.append((name, minus))\n', 'best: the scores come back with a minus sign')
add(S, '        out.append((name, -minus))\n', '        out.append((-minus, name))\n', 'best: a score and a name come back, and not a name and a score')

# ---- the two searches
add(S, '        total, found = counts(documents, query)\n        for name, words in documents.items():\n', '        total, found = whole(shards, query)\n        for name, words in documents.items():\n', 'as shipped: the counts of the whole index')
add(S, '            scored.append((score(words, query, total, found), name))\n    return best(scored, k)\n\n\ndef whole', '            scored.append((score(words, query, total, found), name))\n    return best(scored, k + 1)\n\n\ndef whole', 'as shipped: one result more than k')
add(S, '        total += size\n', '        total = size\n', 'whole: the documents of the last shard alone')
add(S, '            found[word] = found.get(word, 0) + here[word]\n', '            found[word] = here[word]\n', 'whole: the counts of the last shard alone')
add(S, '            found[word] = found.get(word, 0) + here[word]\n', '            found[word] = found.get(word, 1) + here[word]\n', 'whole: every count begins at one')
add(S, '            found[word] = found.get(word, 0) + here[word]\n', '            found[word] = max(found.get(word, 0), here[word])\n', 'whole: the largest count of a shard, and not the sum')
add(S, '    total = 0\n    found = {}\n    for documents in shards.values():\n        size, here', '    total = 1\n    found = {}\n    for documents in shards.values():\n        size, here', 'whole: a document too many')
add(S, '    total, found = whole(shards, query)\n    scored = []\n', '    total, found = counts(list(shards.values())[0], query)\n    scored = []\n', 'the rule: every shard scores with the counts of the first shard')
add(S, '            scored.append((score(words, query, total, found), name))\n    return best(scored, k)\n\n\ndef matched', '            scored.append((score(words, query, total, found), name))\n    return best(scored, k - 1)\n\n\ndef matched', 'the rule: one result fewer than k')

# ---- what the lines say
add(S, '        if word in words:\n            out.append(word)\n', '        if word not in words:\n            out.append(word)\n', 'matched: the words that a document lacks')
add(S, 'parts.append(f"{name} {points:.2f} ({\', \'.join(matched(index[name], query))})")', 'parts.append(f"{name} {points:.1f} ({\', \'.join(matched(index[name], query))})")', 'told: one decimal')
add(S, 'parts.append(f"{name} {points:.2f} ({\', \'.join(matched(index[name], query))})")', 'parts.append(f"{name}: {points:.2f} ({\', \'.join(matched(index[name], query))})")', 'told: a colon after the name')
add(S, 'parts.append(f"{name} {points:.2f} ({\', \'.join(matched(index[name], query))})")', 'parts.append(f"{name} {points:.2f} ({\' \'.join(matched(index[name], query))})")', 'told: no comma between the words')
add(S, '        parts.append(f"{name} {points:.2f}', '        parts.insert(0, f"{name} {points:.2f}', 'told: the results from the last to the first')
add(S, '        if len(matched(index[name], query)) == len(query):\n', '        if len(matched(index[name], query)) >= 1:\n', 'complete: a document with one word of the query counts')
add(S, '        if len(matched(index[name], query)) == len(query):\n            count += 1\n', '        if len(matched(index[name], query)) == len(query):\n            count += 2\n', 'complete: a document counts twice')
add(S, '        parts.append(f"{word} in {number}")\n', '        parts.append(f"{word}: {number}")\n', 'counted: a colon after the word')
add(S, '    return f"{total} documents: {\', \'.join(parts)}"\n', '    return f"{total} documents, {\', \'.join(parts)}"\n', 'counted: a comma after the documents')
add(S, '    return f"{total} documents: {\', \'.join(parts)}"\n', '    return f"{len(parts)} documents: {\', \'.join(parts)}"\n', 'counted: the words as the number of documents')

# ---- what the file prints
add(S, '        index.update(documents)\n', '        index = dict(documents)\n', 'output: the dictionary of every document holds the last shard alone')
add(S, 'and the query: {\' \'.join(QUERY)}")\n    print()\n', 'and the query: {\' \'.join(QUERY)}")\n', 'output: no empty line')
add(S, '        size, here = counts(documents, QUERY)\n        print(f"  {shard} counts {counted(size, here)}")\n', '        size, here = whole(SHARDS, QUERY)\n        print(f"  {shard} counts {counted(size, here)}")\n', 'output: the counts of the whole index are printed for every shard')
add(S, '    shipped = search_as_shipped(SHARDS, QUERY, 3)\n', '    shipped = search(SHARDS, QUERY, 3)\n', 'output: the search of the rule is printed as what shipped')
add(S, '    shipped = search_as_shipped(SHARDS, QUERY, 3)\n', '    shipped = search_as_shipped(SHARDS, QUERY, 2)\n', 'output: the best two as shipped')
add(S, '    print(f"  with every word of the query: {complete(shipped, index, QUERY)} of the top 3")\n', '    print(f"  with every word of the query: {len(shipped)} of the top 3")\n', 'output: every result as shipped is said to have every word')
add(S, '    print(f"  the index counts {counted(total, found)}")\n', '    print(f"  the index counts {counted(size, here)}")\n', 'output: the counts of the last shard are printed for the index')
add(S, '    ruled = search(SHARDS, QUERY, 3)\n', '    ruled = search_as_shipped(SHARDS, QUERY, 3)\n', 'output: what shipped is printed as the search of the rule')
add(S, '    print(f"  {told(ruled, index, QUERY)}")\n', '    print(f"  {told(shipped, index, QUERY)}")\n', 'output: the results as shipped are printed for the rule')
add(S, '    print(f"  with every word of the query: {complete(ruled, index, QUERY)} of the top 3")\n', '    print(f"  with every word of the query: {complete(shipped, index, QUERY)} of the top 3")\n', 'output: the count as shipped is printed for the rule')

# ---- the practice answer
A = 'practice_answer.py'
LINE = '        for name, points in from_shard(documents, query, total, found, k):\n'
add(A, LINE, LINE.replace('found, k)', 'found, k // len(shards))'), 'answer: every shard sends its share of k')
add(A, LINE, LINE.replace('found, k)', 'found, k // len(shards) + 1)'), 'answer: every shard sends its share and one more')
add(A, LINE, LINE.replace('found, k)', 'found, len(documents))'), 'answer: every shard sends every document that has a word')
add(A, LINE, LINE.replace('found, k)', 'found, k + 1)'), 'answer: every shard sends one more than k')
add(A, '            merged.append((points, name))\n    return best(merged, k)\n# --- answer ends ---', '            merged.append((name, points))\n    return merged[:k]\n# --- answer ends ---', 'answer: what the shards send is not put in order again')
add(A, '    return best(merged, k)\n# --- answer ends ---', '    return best(merged, k + 1)\n# --- answer ends ---', 'answer: one result more than k')
add(A, '    total, found = whole(shards, query)\n    merged = []\n', '    total, found = counts(list(shards.values())[0], query)\n    merged = []\n', 'answer: every shard scores with the counts of the first shard')
add(A, '        if points > 0:\n', '        if points >= 0:\n', 'answer file: a shard sends documents with no word of the query')
add(A, '    sent = best(scored, limit)\n', '    sent = best(scored, limit + 1)\n', 'answer file: a shard sends one more than its limit')
add(A, '    SENT.append(len(sent))\n', '    SENT.append(limit)\n', 'answer file: the limit is noted and not what was sent')
add(A, '        out.append(name)\n    return out\n\n\nif __name__', '        out.append(points)\n    return out\n\n\nif __name__', 'answer file: names gives the scores')
add(A, '    if names(results) != ["b1", "b2", "b3", "b5"]:\n', '    if names(results) == ["b1", "b2", "b3", "b5"]:\n', 'answer file: the first check is the wrong way round')
add(A, '    if not SENT or max(SENT) > 4:\n', '    if not SENT or max(SENT) >= 4:\n', 'answer file: the second check refuses four results from a shard')
add(A, '    if other != ["a1", "b1"]:\n', '    if other != ["b1", "a1"]:\n', 'answer file: the third check asks for the wrong order')
add(A, '        parts.append(f"{name} {points:.2f}")\n', '        parts.append(f"{name} {points:.1f}")\n', 'answer file: one decimal')
add(A, 'or all that it has: {SENT[0]} and {SENT[1]} results")\n', 'or all that it has: {SENT[1]} and {SENT[0]} results")\n', 'answer file: the two numbers of results change places')
add(A, '        "b5": {"download", "receipt", "invoice"},\n', '        "b5": {"card", "receipt", "invoice"},\n', 'answer file: three billing pages have both words')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '    share = k // len(shards)\n', '    share = k // len(shards) + 1\n', 'starter: as shipped every shard sends its share and one more')
add(ST, 'and they are b1, b2, b3, b5")\n        sys.exit(1)', 'and they are b1, b2, b3, b5")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"four billing pages have both words, and they are b1, b2, b3, b5")', '"four billing pages have both words")', 'starter: a shorter message')
add(ST, '    if names(results) != ["b1", "b2", "b3", "b5"]:\n', '    if len(names(results)) != 4:\n', 'starter: the first check counts the results and does not look at them')
add(ST, '    if not SENT or max(SENT) > 4:\n', '    if not SENT or max(SENT) > 5:\n', 'starter: the second check lets a shard send five')
add(ST, '    if not SENT or max(SENT) > 4:\n', '    if SENT and max(SENT) > 4:\n', 'starter: the second check lets a search pass that asks no shard')
add(ST, '    if other != ["a1", "b1"]:\n', '    if len(other) != 2:\n', 'starter: the third check counts the results and does not look at them')
add(ST, '        if points > 0:\n', '        if points >= 0:\n', 'starter: a shard sends documents with no word of the query')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
