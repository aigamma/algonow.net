"""One search for the whole question, or one for each part with turns between the results? Measured with a real word-overlap search on seeded chunks."""
import math, random


def words(text):
    out = set()
    for word in text.lower().split():
        word = word.strip(".,?!:;")
        if word:
            out.add(word)
    return out


def match(query, text):
    q, c = words(query), words(text)
    if not q or not c:
        return 0.0
    return len(q & c) / math.sqrt(len(q) * len(c))


def search(query, chunks, k):
    scored = []
    for name in chunks:
        scored.append((match(query, chunks[name]), name))
    scored.sort(key=lambda pair: (-pair[0], pair[1]))
    return [(name, score) for score, name in scored[:k]]


def take_turns(ranked, k):
    taken = []
    places = [0] * len(ranked)
    moved = True
    while len(taken) < k and moved:
        moved = False
        for which, names in enumerate(ranked):
            while places[which] < len(names) and names[places[which]] in taken:
                places[which] += 1
            if places[which] < len(names) and len(taken) < k:
                taken.append(names[places[which]])
                places[which] += 1
                moved = True
    return taken


def by_score(lists, k):
    best = {}
    for pairs in lists:
        for name, score in pairs:
            if name not in best or score > best[name]:
                best[name] = score
    order = sorted(best, key=lambda name: (-best[name], name))
    return order[:k]


def one_after_the_other(lists, k):
    taken = []
    for pairs in lists:
        for name, score in pairs:
            if name not in taken and len(taken) < k:
                taken.append(name)
    return taken


def world(seed=11401, topics=40):
    rng = random.Random(seed)
    common = [f"c{n:02d}" for n in range(40)]
    chunks, answer, vocab = {}, {}, {}
    for topic in range(topics):
        vocab[topic] = [f"t{topic:02d}w{n:02d}" for n in range(12)]
        count = 3 + int(rng.random() * 4)
        for place in range(count):
            own = sorted(vocab[topic], key=lambda w: rng.random())[:9]
            filler = sorted(common, key=lambda w: rng.random())[:5]
            name = f"k{topic:02d}.{place}"
            chunks[name] = " ".join(own + filler)
            if place == 0:
                answer[topic] = name
    return rng, chunks, answer, vocab, common


def part(rng, chunks, answer, topic, length, common):
    own = [w for w in chunks[answer[topic]].split() if w.startswith("t")]
    picked = sorted(own, key=lambda w: rng.random())[:length - 1]
    return " ".join(picked + [common[int(rng.random() * len(common))]])


rng, chunks, answer, vocab, common = world()
print("chunks", len(chunks), "topics", len(answer))
K = 4
stats = {"whole": 0, "turns": 0, "score": 0, "after": 0, "whole one": 0, "whole short missing": 0, "turns short missing": 0, "score short missing": 0}
N = 2000
rank_alone = []
for _ in range(N):
    a = int(rng.random() * 40)
    b = (a + 1 + int(rng.random() * 39)) % 40
    long_part = part(rng, chunks, answer, a, 5 + int(rng.random() * 3), common)
    short_part = part(rng, chunks, answer, b, 3 + int(rng.random() * 2), common)
    whole = long_part + " " + short_part
    need = {answer[a], answer[b]}
    got_whole = [name for name, score in search(whole, chunks, K)]
    lists = [search(long_part, chunks, K), search(short_part, chunks, K)]
    got_turns = take_turns([[name for name, score in pairs] for pairs in lists], K)
    got_score = by_score(lists, K)
    got_after = one_after_the_other(lists, K)
    stats["whole"] += need <= set(got_whole)
    stats["whole one"] += len(need & set(got_whole)) == 1
    stats["whole short missing"] += answer[b] not in got_whole
    stats["turns"] += need <= set(got_turns)
    stats["turns short missing"] += answer[b] not in got_turns
    stats["score"] += need <= set(got_score)
    stats["score short missing"] += answer[b] not in got_score
    stats["after"] += need <= set(got_after)
    rank_alone.append(([name for name, score in lists[0]] + [None]).index(answer[a]) if answer[a] in [n for n, s in lists[0]] else 9)
print({key: value for key, value in stats.items()})
print("the answer of the long part, searched alone, is first in", sum(1 for r in rank_alone if r == 0), "second in", sum(1 for r in rank_alone if r == 1), "not in the best 4 in", sum(1 for r in rank_alone if r == 9))
# three parts
for K3 in (4, 6):
    three = {"whole": 0, "turns": 0, "score": 0}
    for _ in range(1000):
        tops = sorted(range(40), key=lambda t: rng.random())[:3]
        parts = [part(rng, chunks, answer, tops[0], 6, common), part(rng, chunks, answer, tops[1], 4, common), part(rng, chunks, answer, tops[2], 3, common)]
        need = {answer[t] for t in tops}
        lists = [search(p, chunks, K3) for p in parts]
        three["whole"] += need <= set(name for name, score in search(" ".join(parts), chunks, K3))
        three["turns"] += need <= set(take_turns([[n for n, s in pairs] for pairs in lists], K3))
        three["score"] += need <= set(by_score(lists, K3))
    print("three parts, k", K3, three)
