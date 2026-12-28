"""What the seeded help center of lesson 162 gives. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import time
from lesson_support import RUN, measured, practice_measured, world

for seed in (RUN["seed"], RUN["seed"] + 1):
    started = time.time()
    pages, queries, tagged = world(seed)
    words = [len(page["body"].split()) for page in pages]
    print(seed, "pages", len(pages), "queries", len(queries), "manual words", sum(words[:60]) // 60, "note words", sum(words[60:240]) // 180, "index words", sum(words[240:]) // 10, "mean", round(sum(words) / len(words), 1),
          "notes with a topic word in the title", sum(1 for page in pages[60:240] if page["title"].startswith("t")), "pair queries with more than one wanted note", sum(1 for q in queries if len(q[1]) > 1),
          "notes with a tag word", sum(1 for page in pages[60:240] if any(word.startswith("s") for word in page["body"].split())))
    for name, row in (measured(seed) if seed == RUN["seed"] else measured(seed, (1, 10), False)).items():
        print("  ", f"{str(name):<16}", " ".join(f"{kind} {cell[0]:>3}/{cell[1]:>3} {cell[2]}" for kind, cell in sorted(row.items())), " first:", sum(cell[0] for cell in row.values()))
    for name, row in (practice_measured(seed) if seed == RUN["seed"] else {}).items():
        print("   practice", f"{str(name):<10}", " ".join(f"{kind} {cell[0]:>3}/{cell[1]:>3}" for kind, cell in sorted(row.items())), " first:", sum(cell[0] for cell in row.values()))
    print("   seconds", round(time.time() - started, 1))
