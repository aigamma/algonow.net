"""A second world for lesson 162: the page about a topic is a long manual, and short notes mention its words in
passing. BM25 over title and body as one text, and over the two apart with a weight on the title."""
import math, random
from explore162 import bm25_factory, ranks

FILL = [f"f{n}" for n in range(300)]


def world(seed, topics=120, notes=360):
    rng = random.Random(seed)
    docs = []
    for number in range(topics):
        title = [f"t{number}", f"u{number % 40}"]                      # the second word is shared by three topics
        body = rng.choices(FILL, k=rng.randint(200, 500))
        for word in title:
            body += [word] * rng.randint(1, 4)
        body += [f"d{number}a"] * rng.randint(1, 2) + [f"d{number}b"] * rng.randint(1, 2)
        rng.shuffle(body)
        docs.append({"title": " ".join(title), "body": " ".join(body), "kind": "manual"})
    for number in range(notes):
        about = rng.sample(range(topics), rng.randint(1, 3))
        body = rng.choices(FILL, k=rng.randint(25, 60))
        for topic in about:
            body += [f"t{topic}"] * rng.randint(1, 2)
            if rng.random() < 0.6:
                body += [f"u{topic % 40}"] * rng.randint(1, 2)
        rng.shuffle(body)
        docs.append({"title": " ".join(rng.sample(FILL, 2)) + f" note{number}", "body": " ".join(body), "kind": "note"})
    queries = []
    for _ in range(600):
        target = rng.randrange(topics)
        if rng.random() < 0.7:
            queries.append((docs[target]["title"], target, "title"))
        else:
            queries.append((f"d{target}a d{target}b", target, "body"))
    return docs, queries


for seed in (16201, 16202):
    docs, queries = world(seed)
    bm_joined = bm25_factory([doc["title"] + " " + doc["body"] for doc in docs])
    bm_title = bm25_factory([doc["title"] for doc in docs])
    bm_body = bm25_factory([doc["body"] for doc in docs])
    for name, score in (("bm25 joined", bm_joined), ("bm25 body only", bm_body), ("bm25 title only", bm_title), ("bm25 body+0.5title", lambda q, p: bm_body(q, p) + 0.5 * bm_title(q, p)), ("bm25 body+1title", lambda q, p: bm_body(q, p) + bm_title(q, p)),
                        ("bm25 body+2title", lambda q, p: bm_body(q, p) + 2 * bm_title(q, p)), ("bm25 body+3title", lambda q, p: bm_body(q, p) + 3 * bm_title(q, p))):
        row = {"title": [0, 0, 0], "body": [0, 0, 0]}
        for query, target, kind in queries:
            rank = ranks([score(query, place) for place in range(len(docs))], target)
            row[kind][0] += rank == 1
            row[kind][1] += rank <= 3
            row[kind][2] += 1
        print(seed, f"{name:<22}", row)
