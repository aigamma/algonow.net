"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/rerank-a-wider-set-of-candidates/python/src/wide_rerank')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("KEEP = 5"):solution.index('if __name__ == "__main__":')]
assert data.endswith('    return f"found, place {place(ids, chunk)}"\n\n\n'), repr(data[-60:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

One query of the worked example is not helped by the rerank: its answer
stands in place 16 with the fast scorer, so it is not among the ten that
the slow scorer reads. No second stage can find what the first stage does
not pass on. The team wants that number before it tunes anything: the
share of the queries whose answer is among the first `wide` chunks of
the fast scorer. As this file is written, first_stage_recall measures
nothing and returns 0.0. Change it so that it returns that share, and
0.0 when there are no queries.

Hint: best(query, ids, cheap, wide) is the list that the first stage
passes on, and in asks whether the answer is in it.

Expected: the first stage passes on 2 of 4 answers at a width of 5, 3 of
4 at 10, and 4 of 4 at 16, and the rerank keeps every one of them.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the share of the answers that the
first stage passes on. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def first_stage_recall(queries, ids, wide):
    """Your change goes here. As shipped nothing is measured."""
    return 0.0
'''
answer = '''# --- answer begins ---
def first_stage_recall(queries, ids, wide):
    """The share of the queries whose answer is among the first `wide`
    chunks of the fast scorer. No reranker can find more than that. With
    no queries it is 0.0."""
    if not queries:
        return 0.0
    hits = 0
    for query, answer in queries:
        if answer in best(query, ids, cheap, wide):
            hits += 1
    return hits / len(queries)
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    ids = []
    for chunk, text in CHUNKS:
        ids.append(chunk)
    got = first_stage_recall(QUERIES, ids, 5)
    if got != 0.5:
        print(f"NOT OK: at a width of 5 the first stage passes on 2 of the 4 answers, which is 0.5; got {got!r}")
        sys.exit(1)
    got = first_stage_recall([("cancel subscription refund", "c10")], ids, 10)
    if got != 1.0:
        print(f"NOT OK: the first stage is asked, and not the rerank: c10 is among its first ten chunks for this query; got {got!r}")
        sys.exit(1)
    got = [first_stage_recall(QUERIES, ids, 10), first_stage_recall(QUERIES, ids, 16)]
    if got != [0.75, 1.0]:
        print(f"NOT OK: the width decides: 3 of 4 at 10, and 4 of 4 at 16; got {got!r}")
        sys.exit(1)
    got = first_stage_recall([], ids, 5)
    if got != 0.0:
        print(f"NOT OK: with no queries the share is 0.0; got {got!r}")
        sys.exit(1)

    print(f"{len(ids)} chunks, {len(QUERIES)} queries; {KEEP} chunks go to the model")
    print(f"\\n{'width':<7}{'the first stage passes on':<27}the rerank keeps")
    for wide in [KEEP, WIDE, len(ids)]:
        share = first_stage_recall(QUERIES, ids, wide)
        kept = 0
        for query, answer in QUERIES:
            if answer in rerank(query, ids, wide, KEEP, cheap, slow)[0]:
                kept += 1
        passed = f"{round(share * len(QUERIES))} of {len(QUERIES)}, {share:.0%}"
        print(f"{wide:<7}{passed:<27}{kept} of {len(QUERIES)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Wide rerank lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every result against a rerank written another way, which takes the best chunk
again and again in place of sorting. tests/test_measurements.py holds the
seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "rerank-a-wider-set-of-candidates"
version = "0.1.0"
description = "Take a wider set of candidates from a fast scorer, let a slow scorer read only those, and keep its best five: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
