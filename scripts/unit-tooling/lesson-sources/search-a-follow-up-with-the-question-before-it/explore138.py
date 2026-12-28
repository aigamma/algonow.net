"""A seeded world for conversations with follow-up questions, to see what each way of building the search text
finds before any of it is written into a lesson. Topics have words of their own; aspects (cost, how long, cancel)
have words that every topic shares. A follow-up question has the words of its aspect and none of its topic."""
import random, sys

def words(text):
    out = []
    for word in text.lower().split():
        if word not in out:
            out.append(word)
    return out

def search(weighted, pages, k):
    """weighted: list of (text, weight). The k pages with the most weight of shared words, first pages first."""
    scored = []
    for place, page in enumerate(pages):
        on_page = set(page.split())
        total = 0
        for text, weight in weighted:
            for word in words(text):
                if word in on_page:
                    total += weight
        scored.append((-total, place))
    scored.sort()
    return [place for total, place in scored[:k]]

def world(seed, topics=40, aspects=8, per_topic=5, conversations=400, p_follow=0.5, p_same=0.2, filler=30):
    rng = random.Random(seed)
    topic_words = [[f"t{t}x{i}" for i in range(3)] for t in range(topics)]
    aspect_words = [[f"a{a}x{i}" for i in range(2)] for a in range(aspects)]
    fill = [f"f{i}" for i in range(filler)]
    pages, where = [], {}
    order = []
    for t in range(topics):
        chosen = sorted(range(aspects), key=lambda a: rng.random())[:per_topic]
        for a in chosen:
            order.append((rng.random(), t, a))
    order.sort()
    for _, t, a in order:
        text = topic_words[t] + aspect_words[a] + [fill[int(rng.random() * filler)] for _ in range(4)]
        where[(t, a)] = len(pages)
        pages.append(" ".join(text))
    has = {}
    for (t, a) in where:
        has.setdefault(t, []).append(a)
    convs = []
    for _ in range(conversations):
        length = 1 + int(rng.random() * 6)
        t = int(rng.random() * topics)
        a = has[t][int(rng.random() * len(has[t]))]
        turns = []
        def standalone(t, a):
            two = sorted(topic_words[t], key=lambda w: rng.random())[:2]
            return " ".join(two + aspect_words[a] + [fill[int(rng.random() * filler)] for _ in range(2)])
        def follow(a):
            return " ".join(aspect_words[a] + [fill[int(rng.random() * filler)] for _ in range(2)])
        turns.append((standalone(t, a), where[(t, a)], "first"))
        prev_kind = "alone"
        for _ in range(length - 1):
            r = rng.random()
            if r < p_follow:
                others = [x for x in has[t] if x != a]
                a = others[int(rng.random() * len(others))]
                kind = "follow after a question that stands alone" if prev_kind == "alone" else "follow after a follow"
                turns.append((follow(a), where[(t, a)], kind))
                prev_kind = "follow"
            elif r < p_follow + p_same:
                others = [x for x in has[t] if x != a]
                a = others[int(rng.random() * len(others))]
                turns.append((standalone(t, a), where[(t, a)], "alone, same topic"))
                prev_kind = "alone"
            else:
                t2 = int(rng.random() * topics)
                while t2 == t:
                    t2 = int(rng.random() * topics)
                t = t2
                a = has[t][int(rng.random() * len(has[t]))]
                turns.append((standalone(t, a), where[(t, a)], "alone, new topic"))
                prev_kind = "alone"
        convs.append(turns)
    return pages, convs

def ways(k):
    def last(qs): return [(qs[-1], 1)]
    def two(qs): return [(q, 1) for q in qs[-2:]]
    def three(qs): return [(q, 1) for q in qs[-3:]]
    def whole(qs): return [(q, 1) for q in qs]
    def halves(qs):
        out, weight = [], 1.0
        for q in reversed(qs):
            out.append((q, weight)); weight = weight / 2
        return out
    def two_half(qs):
        return [(qs[-1], 1.0)] + ([(qs[-2], 0.5)] if len(qs) > 1 else [])
    return {"last alone": last, "last two": two, "last three": three, "whole": whole, "halves": halves, "last two, older at half": two_half}

for seed in (13801, 13802):
    pages, convs = world(seed)
    kinds = {}
    for conv in convs:
        for i, (q, target, kind) in enumerate(conv):
            kinds[kind] = kinds.get(kind, 0) + 1
    total = sum(kinds.values())
    print("seed", seed, "pages", len(pages), "conversations", len(convs), "questions", total, kinds)
    for k in (3, 5):
        for name, way in ways(k).items():
            hits = {}
            for conv in convs:
                qs = [q for q, target, kind in conv]
                for i, (q, target, kind) in enumerate(conv):
                    found = target in search(way(qs[:i + 1]), pages, k)
                    hits[kind] = hits.get(kind, 0) + (1 if found else 0)
            print(f"  k={k} {name:26s} all {sum(hits.values()):4d} of {total} |", ", ".join(f"{kind}: {hits.get(kind, 0)}/{kinds[kind]}" for kind in sorted(kinds)))
