"""A seeded world for lesson 162: help pages with a title and a body, and queries that are the words of a title or
words of a body. Scoring the two as one text, and scoring them apart with a weight on the title, with a simple
count that levels off and with BM25."""
import math, random

WORDS = [f"w{n}" for n in range(400)]
FILL = [f"f{n}" for n in range(120)]


def world(seed, pages=300, overviews=30):
    rng = random.Random(seed)
    names = rng.sample(WORDS, 400)
    docs = []
    for number in range(pages):
        title = names[number * 1: number * 1 + 1] + [names[(number * 7 + 3) % 400]]          # two words; the second is shared with other pages
        detail = [f"d{number}a", f"d{number}b", f"d{number}c"]
        body = []
        for word in title:
            body += [word] * rng.randint(1, 3)
        for word in detail:
            body += [word] * rng.randint(1, 2)
        body += rng.choices(FILL, k=rng.randint(30, 80))
        for other in rng.sample(range(pages), rng.randint(2, 5)):
            body += [names[other]] * rng.randint(1, 2)
        rng.shuffle(body)
        docs.append({"title": " ".join(title), "body": " ".join(body), "kind": "page", "words": title, "detail": detail})
    for number in range(overviews):
        body = rng.choices(FILL, k=rng.randint(150, 300))
        for other in rng.sample(range(pages), rng.randint(15, 30)):
            body += [names[other]] * rng.randint(2, 5) + [names[(other * 7 + 3) % 400]] * rng.randint(1, 3)
        rng.shuffle(body)
        docs.append({"title": f"overview part{number}", "body": " ".join(body), "kind": "overview", "words": [], "detail": []})
    queries = []
    for _ in range(600):
        target = rng.randrange(pages)
        if rng.random() < 0.7:
            queries.append((" ".join(docs[target]["words"]), target, "title"))
        else:
            queries.append((" ".join(rng.sample(docs[target]["detail"], 2)), target, "body"))
    return docs, queries


def match(query, text):
    words = text.split()
    total = 0.0
    for word in query.split():
        count = words.count(word)
        total += count / (count + 1)
    return total


def bm25_factory(texts, k1=1.2, b=0.75):
    lists = [text.split() for text in texts]
    mean = sum(len(words) for words in lists) / len(lists)
    seen = {}
    for words in lists:
        for word in set(words):
            seen[word] = seen.get(word, 0) + 1
    def score(query, place):
        words = lists[place]
        total = 0.0
        for word in query.split():
            count = words.count(word)
            if count:
                idf = math.log(1 + (len(lists) - seen[word] + 0.5) / (seen[word] + 0.5))
                total += idf * count * (k1 + 1) / (count + k1 * (1 - b + b * len(words) / mean))
        return total
    return score


def ranks(scores, target):
    order = sorted(range(len(scores)), key=lambda place: (-scores[place], place))
    return order.index(target) + 1


for seed in (16201, 16202):
    docs, queries = world(seed)
    joined = [doc["title"] + " " + doc["body"] for doc in docs]
    bm_joined = bm25_factory(joined)
    bm_title = bm25_factory([doc["title"] for doc in docs])
    bm_body = bm25_factory([doc["body"] for doc in docs])
    out = {}
    for name, score in (("simple joined", lambda q, p: match(q, joined[p])), ("simple body+1title", lambda q, p: match(q, docs[p]["body"]) + match(q, docs[p]["title"])), ("simple body+3title", lambda q, p: match(q, docs[p]["body"]) + 3 * match(q, docs[p]["title"])),
                        ("simple title only", lambda q, p: match(q, docs[p]["title"])), ("simple body only", lambda q, p: match(q, docs[p]["body"])), ("bm25 joined", bm_joined), ("bm25 body+3title", lambda q, p: bm_body(q, p) + 3 * bm_title(q, p)),
                        ("bm25 body+1title", lambda q, p: bm_body(q, p) + bm_title(q, p))):
        row = {"title": [0, 0, 0], "body": [0, 0, 0]}
        for query, target, kind in queries:
            rank = ranks([score(query, place) for place in range(len(docs))], target)
            row[kind][0] += rank == 1
            row[kind][1] += rank <= 3
            row[kind][2] += 1
        out[name] = row
        print(seed, f"{name:<22}", row)
