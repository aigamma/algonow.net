"""Breakdowns for lesson 168's measurement tests. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import math
import lesson_support as S
from plural_match import solution, practice_answer
R = S.RUN
kind_of = {word: kind for kind, pairs in S.PAIRS.items() for pair in pairs for word in pair}
def brute(seed, fq, fp):
    pages, queries = S.world(seed)
    index = [set(fp(w) for w in text) for text in pages]
    df = {}
    for page in index:
        for w in page: df[w] = df.get(w, 0) + 1
    out = []
    for target, query in queries:
        best, top = 0.0, None
        for number, page in enumerate(index):
            score = 0.0
            for w in sorted({fq(w) for w in query}):
                if w in page: score += math.log(len(index) / df[w])
            if score > best: best, top = score, number
        out.append(top == target)
    return out
tot = {"same": [0, 0], "one": [0, 0], "none": [0, 0]}
rule = {"both joined": [0, 0], "not both": [0, 0]}
lens = set(); qlens = set(); extra = 0
for n in range(R["runs"]):
    pages, queries = S.world(R["seed"] + n)
    old, new = brute(R["seed"] + n, S.same, S.same), brute(R["seed"] + n, solution.stem, solution.stem)
    lens |= {len(p) for p in pages}; extra += sum(1 for p in pages if len(p) == 8)
    for (target, query), o, w in zip(queries, old, new):
        nouns = [x for x in query if x in kind_of][:2]
        qlens.add(len(query))
        same = sum(1 for x in nouns if x in pages[target])
        key = {2: "same", 1: "one", 0: "none"}[same]
        tot[key][0] += 1; tot[key][1] += o
        both = all(kind_of[x] in ("s", "ies") for x in nouns)
        rule["both joined" if both else "not both"][0] += 1; rule["both joined" if both else "not both"][1] += w
    if n == 0: print("run 0 brute:", sum(old), sum(new), "fast:", S.right(R["seed"], S.same, S.same), S.right(R["seed"], solution.stem, solution.stem))
print("page lengths", lens, "pages with an extra word", extra, "query lengths", qlens)
print("shipped by how many of the two words are written as on the page:", tot)
print("rule by whether both words are of kinds that it joins:", rule)
print("practice joins", [pair for pair in S.PAIRS["es"] if practice_answer.stem(pair[0]) == practice_answer.stem(pair[1])], "not", [pair for pair in S.PAIRS["es"] if practice_answer.stem(pair[0]) != practice_answer.stem(pair[1])])
print("one apart pairs among all 60:", sum(1 for pairs in S.PAIRS.values() for a, b in pairs if S.one_apart(a, b)), {k: sum(1 for a, b in pairs if S.one_apart(a, b)) for k, pairs in S.PAIRS.items()})
words = sorted({w for pairs in S.PAIRS.values() for pair in pairs for w in pair} | {w for pair in S.OTHER for w in pair} | set(S.FILLER))
near = [(a, b) for i, a in enumerate(words) for b in words[i + 1:] if S.one_apart(a, b) and frozenset((a, b)) not in {frozenset(p) for pairs in S.PAIRS.values() for p in pairs}]
print("words one letter apart that are no pair of the list:", len(near), near)
