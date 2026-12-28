"""A made-up teacher that answers with one of three labels, in several forms of each: what do exact matches, the top token, and added-up forms give?"""
import math, random

LABELS = ("billing", "access", "bug")
JUNK = ("I", " Sorry", "The", " account", " It", " This", "Unfortunately", " refund")


def forms_of(label):
    return (" " + label, label, label.capitalize(), " " + label.capitalize())


def world(seed=11301, tickets=5000):
    rng = random.Random(seed)
    rows = []
    for _ in range(tickets):
        answers = rng.random() >= 0.04
        junk = rng.random() * 0.08 if answers else 0.5 + rng.random() * 0.45
        top = int(rng.random() * 3)
        sure = rng.random() < 0.6
        first = 0.80 + rng.random() * 0.19 if sure else 0.34 + rng.random() * 0.46
        split = rng.random()
        truth = [0.0, 0.0, 0.0]
        truth[top] = first
        truth[(top + 1) % 3] = (1 - first) * split
        truth[(top + 2) % 3] = (1 - first) * (1 - split)
        if max(truth) != truth[top]:                    # the remainder may hold more than the first: keep what is largest as the top
            top = truth.index(max(truth))
        tokens = []
        for place, label in enumerate(LABELS):
            weights = [3 * rng.random(), rng.random(), rng.random(), 0.3 * rng.random()]
            for form, weight in zip(forms_of(label), weights):
                tokens.append((form, (1 - junk) * truth[place] * weight / sum(weights)))
        shares = [rng.random(), rng.random(), rng.random()]
        start = int(rng.random() * len(JUNK))
        for offset, share in enumerate(shares):
            tokens.append((JUNK[(start + offset) % len(JUNK)], junk * share / sum(shares)))
        tokens.sort(key=lambda pair: -pair[1])
        rows.append({"tokens": tokens, "truth": truth, "top": top, "answers": answers})
    return rows


def top_of(tokens, k):
    return [(token, math.log(p)) for token, p in tokens[:k] if p > 0]


def shipped(top):
    probs = {}
    for token, logprob in top:
        if token in LABELS:
            probs[token] = probs.get(token, 0.0) + math.exp(logprob)
    total = sum(probs.values())
    if total == 0:
        return None
    return {label: probs.get(label, 0.0) / total for label in LABELS}


def mass(top):
    held = {label: 0.0 for label in LABELS}
    for token, logprob in top:
        form = token.strip().lower()
        if form in held:
            held[form] += math.exp(logprob)
    return held


def soft(top, least):
    held = mass(top)
    total = sum(held.values())
    if total < least:
        return None, total
    return {label: held[label] / total for label in LABELS}, total


def top_token(top):
    form = top[0][0].strip().lower()
    return form if form in LABELS else None


def distance(dist, truth):
    return sum(abs(dist[label] - truth[place]) for place, label in enumerate(LABELS))


rows = world()
answered = [r for r in rows if r["answers"]]
print("tickets", len(rows), "that answer with a label", len(answered), "| true top under 0.6 in", sum(1 for r in answered if max(r["truth"]) < 0.6))
for k in (3, 5, 10, 20):
    s_none = s_wrong = s_sure = 0
    s_dist = []
    r_aside = r_wrong = r_caught = r_lost = 0
    r_dist = []
    t_wrong = t_none = 0
    for r in rows:
        top = top_of(r["tokens"], k)
        got = shipped(top)
        if got is None:
            s_none += 1
        else:
            best = max(LABELS, key=lambda label: got[label])
            if r["answers"]:
                s_wrong += best != LABELS[r["top"]]
                s_dist.append(distance(got, r["truth"]))
            s_sure += max(got.values()) >= 0.99
        dist, held = soft(top, 0.9)
        if dist is None:
            r_aside += 1
            r_caught += not r["answers"]
            r_lost += r["answers"]
        else:
            best = max(LABELS, key=lambda label: dist[label])
            if r["answers"]:
                r_wrong += best != LABELS[r["top"]]
                r_dist.append(distance(dist, r["truth"]))
        tok = top_token(top)
        if r["answers"]:
            if tok is None:
                t_none += 1
            else:
                t_wrong += tok != LABELS[r["top"]]
    print(f"top {k:>2}: as shipped: no label {s_none}, top wrong {s_wrong}, sure (0.99 or more) {s_sure}, mean distance {sum(s_dist) / len(s_dist):.3f} | rule: set aside {r_aside} (non-answers {r_caught}, answers {r_lost}), top wrong {r_wrong}, mean distance {sum(r_dist) / len(r_dist):.4f} | top token: wrong {t_wrong}, no label {t_none}")
for least in (0.5, 0.8, 0.9, 0.95, 0.99):
    aside = caught = lost = 0
    for r in rows:
        dist, held = soft(top_of(r["tokens"], 5), least)
        if dist is None:
            aside += 1
            caught += not r["answers"]
            lost += r["answers"]
    print(f"least {least}: set aside {aside}: non-answers {caught} of {len(rows) - len(answered)}, answers {lost}")
# what a hard label loses: among tickets that answer, the true top probability
unsure = [r for r in answered if max(r["truth"]) < 0.6]
print("hard labels claim 1.0 for", len(unsure), "tickets whose true top is under 0.6; mean true top there", round(sum(max(r["truth"]) for r in unsure) / len(unsure), 3))
close = sum(1 for r in answered if sorted(r["truth"])[-1] - sorted(r["truth"])[-2] < 0.1)
print("tickets whose two best labels are less than 0.1 apart:", close)
