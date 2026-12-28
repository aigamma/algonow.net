"""Ties: how often are two words of the vocabulary equally close to a misspelled word, and what does guessing cost?"""
import difflib, random
src = open('explore156.py', encoding='utf-8').read().split('def run(')[0]
ns = {}
exec(src, ns)
WORDS, typo = ns['WORDS'], ns['typo']
known = set(WORDS)
def ratio(a, b):
    return difflib.SequenceMatcher(None, a, b).ratio()
for cutoff in (0.6, 0.7, 0.8):
    rng = random.Random(15601)
    out = {"right": 0, "wrong": 0, "none": 0, "tie right": 0, "tie wrong": 0, "tie": 0}
    examples = []
    for _ in range(4000):
        word = rng.choice(WORDS)
        typed = typo(word, rng)
        if typed == word or typed in known:
            continue
        close = difflib.get_close_matches(typed, WORDS, n=2, cutoff=cutoff)
        if not close:
            out["none"] += 1
            continue
        tie = len(close) == 2 and ratio(typed, close[0]) == ratio(typed, close[1])
        key = "right" if close[0] == word else "wrong"
        out[key] += 1
        if tie:
            out["tie"] += 1
            out["tie " + key] += 1
            if len(examples) < 6:
                examples.append((typed, close, word))
    print(cutoff, out, examples)
# what get_close_matches gives on a tie, and the ratios
for typed in ("carx", "crad", "bil", "plam", "sile", "tex"):
    close = difflib.get_close_matches(typed, WORDS, n=3, cutoff=0.5)
    print(typed, [(c, round(ratio(typed, c), 3)) for c in close])
print(ratio("refnud", "refund"), ratio("pasword", "password"), ratio("opera", "order"), ratio("crad", "card"), ratio("delivry", "delivery"))
