"""Exploration: the title written w times into the one text, for many w, on both kinds of cross queries; and the worked example."""
import sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests'); sys.path.insert(0, sys.argv[1])
from fields_apart import solution
from explore162d import world, place_of

def run(seed, cross_words, **kw):
    pages, queries = world(seed, cross_words, **kw)
    ways = {}
    def add(name, values, target, kind):
        row = ways.setdefault(name, {"title": [0, 0, 0], "body": [0, 0, 0], "cross": [0, 0, 0]})
        place = place_of(values, target)
        row[kind][0] += place == 1; row[kind][1] += place <= 3; row[kind][2] += 1
    for query, target, kind in queries:
        for times in (1, 2, 3, 5, 8, 10, 15, 20, 30, 50, 100):
            texts = [" ".join([p["title"]] * times + [p["body"]]) for p in pages]
            add(f"title x{times}", solution.scores(query, texts), target, kind)
    print("seed", seed, "cross words", cross_words, kw)
    for name, row in ways.items():
        total = sum(v[0] for v in row.values())
        print("  ", f"{name:<12}", " ".join(f"{k} {v[0]:>3}/{v[1]:>3}/{v[2]:>3}" for k, v in row.items()), " first:", total)

if len(sys.argv) > 2:
    run(16201, 1)
    run(16202, 1)
print("worked example")
for times in (1, 2, 3, 4, 5, 6, 8, 10, 20, 50):
    texts = [" ".join([p["title"]] * times + [p["body"]]) for p in solution.PAGES]
    values = solution.scores(solution.QUERY, texts)
    print(times, [round(v, 3) for v in values], solution.ranked(solution.PAGES, values)[:4])
