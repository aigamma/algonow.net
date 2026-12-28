"""Exploration: a help center of manuals, notes and index pages; title, detail and pair queries; every way of scoring."""
import math, random, sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
from fields_apart import solution
import lesson_support as ls

def world(seed, T=60, N=180, I=10, Q=400, listed=20, index_words=(300, 500), index_times=(2, 3)):
    rng = random.Random(seed)
    pages = []
    for number in range(T):
        title = [f"t{number}", f"u{number % 20}"]
        body = rng.choices(ls.FILL, k=rng.randint(120, 300))
        for word in title:
            body += [word] * rng.randint(1, 4)
        body += [f"d{number}a"] * rng.randint(1, 2) + [f"d{number}b"] * rng.randint(1, 2)
        rng.shuffle(body)
        pages.append({"title": " ".join(title), "body": " ".join(body)})
    abouts = []
    for number in range(N):
        about = rng.sample(range(T), rng.randint(1, 3))
        body = rng.choices(ls.FILL, k=rng.randint(25, 60))
        for topic in about:
            body += [f"t{topic}"] * rng.randint(1, 2)
            if rng.random() < 0.6:
                body += [f"u{topic % 20}"] * rng.randint(1, 2)
        rng.shuffle(body)
        title = rng.sample(ls.FILL, 2) + [f"note{number}"]
        if rng.random() < 0.2:
            title[0] = f"t{about[0]}"
        pages.append({"title": " ".join(title), "body": " ".join(body)})
        abouts.append(about)
    for number in range(I):
        body = rng.choices(ls.FILL, k=rng.randint(*index_words))
        for topic in rng.sample(range(T), listed):
            body += [f"t{topic}"] * rng.randint(*index_times)
        rng.shuffle(body)
        pages.append({"title": " ".join(rng.sample(ls.FILL, 2) + [f"index{number}"]), "body": " ".join(body)})
    pairs = [place for place, about in enumerate(abouts) if len(about) >= 2]
    queries = []
    for _ in range(Q):
        kind = rng.choice(["title"] * 6 + ["detail"] * 2 + ["pair"] * 2)
        if kind == "title":
            target = rng.randrange(T)
            queries.append((pages[target]["title"], (target,), kind))
        elif kind == "detail":
            target = rng.randrange(T)
            queries.append((f"d{target}a d{target}b", (target,), kind))
        else:
            first, second = abouts[rng.choice(pairs)][:2]
            wanted = tuple(T + place for place, about in enumerate(abouts) if first in about and second in about)
            queries.append((f"t{first} t{second}", wanted, kind))
    return pages, queries

def first_of(values):
    return max(range(len(values)), key=lambda place: (values[place], -place))

def run(seed, **kw):
    pages, queries = world(seed, **kw)
    ways = {}
    def add(name, values, wanted, kind):
        row = ways.setdefault(name, {"title": [0, 0], "detail": [0, 0], "pair": [0, 0]})
        row[kind][0] += first_of(values) in wanted
        row[kind][1] += 1
    titles = [p["title"] for p in pages]
    bodies = [p["body"] for p in pages]
    for query, wanted, kind in queries:
        for times in (1, 2, 3, 5, 8, 10, 15, 20, 30, 50, 100):
            texts = [" ".join([p["title"]] * times + [p["body"]]) for p in pages]
            add(f"title x{times}", solution.scores(query, texts), wanted, kind)
        add("joined b=0", solution.scores(query, [t + " " + b for t, b in zip(titles, bodies)], 1.2, 0.0), wanted, kind)
        add("x5 b=0", solution.scores(query, [" ".join([t] * 5 + [b]) for t, b in zip(titles, bodies)], 1.2, 0.0), wanted, kind)
        add("title only", solution.scores(query, titles), wanted, kind)
        add("body only", solution.scores(query, bodies), wanted, kind)
        for weight in (0.25, 0.5, 1.0, 2.0, 4.0):
            add(f"apart {weight}", solution.fielded(query, pages, weight), wanted, kind)
    words = [len(p["body"].split()) for p in pages]
    print("seed", seed, kw, "pages", len(pages), "mean words", round(sum(words) / len(words), 1), "kinds", {k: v[1] for k, v in ways["title x1"].items()})
    for name, row in ways.items():
        print("  ", f"{name:<12}", " ".join(f"{k} {v[0]:>3}/{v[1]:>3}" for k, v in row.items()), " first:", sum(v[0] for v in row.values()))

run(16201)
run(16202)
