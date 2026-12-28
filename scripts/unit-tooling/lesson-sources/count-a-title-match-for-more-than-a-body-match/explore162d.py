"""Exploration: kinds of cross queries, and the title written several times into the one text."""
import random, sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
from fields_apart import solution
import lesson_support as ls

def place_of(values, target):
    return sorted(range(len(values)), key=lambda place: (-values[place], place)).index(target) + 1

def world(seed, cross_words, manual=(120, 300), note=(25, 60), title_in_note=0.2, also=(1, 2), second=0.6):
    rng = random.Random(seed)
    T, N, Q = 60, 180, 400
    pages = []
    for number in range(T):
        title = [f"t{number}", f"u{number % 20}"]
        body = rng.choices(ls.FILL, k=rng.randint(*manual))
        for word in title:
            body += [word] * rng.randint(1, 4)
        body += [f"d{number}a"] * rng.randint(1, 2) + [f"d{number}b"] * rng.randint(1, 2)
        others = rng.sample([topic for topic in range(T) if topic != number], rng.randint(*also))
        for topic in others:
            body += [f"t{topic}"] * rng.randint(1, 2)
        rng.shuffle(body)
        pages.append({"title": " ".join(title), "body": " ".join(body), "also": others})
    for number in range(N):
        about = rng.sample(range(T), rng.randint(1, 3))
        body = rng.choices(ls.FILL, k=rng.randint(*note))
        for topic in about:
            body += [f"t{topic}"] * rng.randint(1, 2)
            if rng.random() < second:
                body += [f"u{topic % 20}"] * rng.randint(1, 2)
        rng.shuffle(body)
        title = rng.sample(ls.FILL, 2) + [f"note{number}"]
        if rng.random() < title_in_note:
            title[0] = f"t{about[0]}"
        pages.append({"title": " ".join(title), "body": " ".join(body)})
    queries = []
    for _ in range(Q):
        target = rng.randrange(T)
        kind = rng.choice(["title"] * 6 + ["body"] * 2 + ["cross"] * 2)
        if kind == "title":
            queries.append((pages[target]["title"], target, kind))
        elif kind == "body":
            queries.append((f"d{target}a d{target}b", target, kind))
        elif cross_words == 1:
            queries.append((f"d{target}a t{pages[target]['also'][0]}", target, kind))
        else:
            queries.append((f"d{target}a d{target}b t{pages[target]['also'][0]}", target, kind))
    return [{"title": p["title"], "body": p["body"]} for p in pages], queries

def run(seed, cross_words, **kw):
    pages, queries = world(seed, cross_words, **kw)
    ways = {}
    def add(name, values, target, kind):
        row = ways.setdefault(name, {"title": [0, 0, 0], "body": [0, 0, 0], "cross": [0, 0, 0]})
        place = place_of(values, target)
        row[kind][0] += place == 1; row[kind][1] += place <= 3; row[kind][2] += 1
    for query, target, kind in queries:
        add("joined", solution.joined(query, pages), target, kind)
        for times in (2, 3, 5, 10):
            texts = [" ".join([p["title"]] * times + [p["body"]]) for p in pages]
            add(f"title x{times}", solution.scores(query, texts), target, kind)
        for weight in (0.25, 0.5, 1.0, 2.0, 4.0):
            add(f"apart {weight}", solution.fielded(query, pages, weight), target, kind)
    print("seed", seed, "cross words", cross_words, kw)
    for name, row in ways.items():
        total = sum(v[0] for v in row.values())
        print("  ", f"{name:<12}", " ".join(f"{k} {v[0]:>3}/{v[1]:>3}/{v[2]:>3}" for k, v in row.items()), " first:", total)

run(16201, 1)
run(16201, 2)
run(16202, 2)
