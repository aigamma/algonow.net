"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/measure-what-an-approximate-index-loses/python/src/approximate_index')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('K = 3 ', 'def cells_of(chunks, centers):')
shared = block('def cells_of(chunks, centers):', 'def approximate(query, centers, cells, probes, k):')
measure = block('def recall(queries, chunks, centers, cells, probes, k):', 'def probes_for(queries, chunks, centers, cells, target, k):')
assert '("q5", (5.4, 2.4)),' in data and 'by_distance.sort()' in shared and 'measured / len(queries)' in measure

top = 'import math\nimport sys\n\n' + data + shared
starter_doc = '''"""Practice: change one behavior of the worked example.

A cell can hold fewer chunks than a search asks for. The cell of query q4
holds two, so with one probe the search gives two names where three were
asked for, and a caller that takes the third one fails. Change approximate
so that it goes on to the next nearest cell while it has measured fewer
than k chunks, and no further. As the file is written, it measures as
many cells as there are probes, however few chunks they hold.

Expected: q4 with 1 probe: c7, c16, c8
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the search goes on to the next
nearest cell while it has measured fewer than k chunks. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def approximate(query, centers, cells, probes, k):
    """Your change goes here. As shipped: only the cells of the nearest
    centers are measured, as many cells as there are probes. The names of
    the k nearest chunks among them, and how many chunks were measured."""
    order = []
    for place, center in enumerate(centers):
        order.append((math.dist(query, center), place))
    order.sort()
    candidates = []
    for distance, place in order[:probes]:
        candidates = candidates + cells[place]
    return exact(query, candidates, k), len(candidates)


'''
answer = '''# --- answer begins ---
def approximate(query, centers, cells, probes, k):
    """The cells of the nearest centers are measured, as many cells as
    there are probes, and then further cells for as long as fewer than k
    chunks have been measured. The names of the k nearest chunks among
    them, and how many chunks were measured."""
    order = []
    for place, center in enumerate(centers):
        order.append((math.dist(query, center), place))
    order.sort()
    candidates = []
    searched = 0
    for distance, place in order:
        if searched >= probes and len(candidates) >= k:
            break
        candidates = candidates + cells[place]
        searched += 1
    return exact(query, candidates, k), len(candidates)
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    cells = cells_of(CHUNKS, CENTERS)
    asked = QUERIES[3][1]
    got, count = approximate(asked, CENTERS, cells, 1, K)
    if len(got) != K:
        print(f"NOT OK: a search for {K} chunks gives {K} names when the index holds as many; "
              f"got {got}")
        sys.exit(1)
    got, count = approximate(QUERIES[1][1], CENTERS, cells, 1, K)
    if count != 5:
        print(f"NOT OK: q2 finds {K} chunks in its own cell, so 5 chunks are measured; got {count}")
        sys.exit(1)
    got, count = approximate(asked, CENTERS, cells, 1, K)
    if count != 7:
        print(f"NOT OK: q4 needs one more cell and no further, so 7 chunks are measured; "
              f"got {count}")
        sys.exit(1)
    try:
        got, count = approximate((0.0, 0.0), [(0.0, 0.0), (5.0, 5.0)],
                                 [[("a", (0.0, 1.0))], [("b", (5.0, 4.0))]], 1, K)
    except IndexError:
        got, count = None, None
    if got != ["a", "b"]:
        print(f"NOT OK: an index with two chunks gives both, and no error; got {got}")
        sys.exit(1)

    got, count = approximate(asked, CENTERS, cells, 1, K)
    print(f"q4 with 1 probe: {', '.join(got)}")
    share, measured = recall(QUERIES, CHUNKS, CENTERS, cells, 1, K)
    print(f"with 1 probe, and further cells while under {K} chunks: recall {share:.2f}, "
          f"and {measured:.1f} chunks measured")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + measure + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + measure + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Approximate index lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the searches against searches made another way. tests/test_measurements.py
measures a seeded index of 1,500 vectors. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "measure-what-an-approximate-index-loses"
version = "0.1.0"
description = "Measure the recall of an approximate vector index against exact search, and set its probes for a target: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
