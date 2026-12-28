"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/cap-retrieved-chunks-per-document/python/src/document_cap')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("K = 5 "):solution.index("def top_shipped(scored, k):")]
assert data.endswith('    return sorted(scored, key=lambda chunk: (-chunk["score"], chunk["id"]))\n\n\n'), repr(data[-90:])
data = data.replace('CAP = 2                 # the most that one document may put there\n', '')
assert 'CAP' not in data
worked = solution[solution.index("def top_capped(scored, k, cap):"):solution.index("def count(chunks, document):")]
body = worked[worked.index('    chosen = []'):].rstrip('\n') + '\n'
assert body.endswith('        chosen.append(chunk)\n    return chosen\n'), repr(body[-60:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

With a cap of one chunk for a document, the four documents of the worked
example fill four of the five places in the context, and one place stays
empty. Change top_capped so that places which the cap leaves free are
filled with the best of the chunks that were passed over.

Hint: keep the chunks that are passed over in a second list, in the order
in which they come. After the loop, add as many of them as there are
places left, and put the result in order of score again.

Expected: with a cap of 1 the context holds five chunks, the fifth of them
handbook#13; with a cap of 2 nothing changes.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: top_capped fills the places that the
cap leaves free with the best of the chunks that were passed over.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
shipped = '''def top_capped_shipped(scored, k, cap):
    """The worked example: places that the cap leaves free stay empty."""
''' + body + '''

'''
stub = '''def top_capped(scored, k, cap):
    """Your change goes here. As shipped, places that the cap leaves free stay empty."""
''' + body
answer = '''# --- answer begins ---
def top_capped(scored, k, cap):
    """The k best scores among which no document has more than `cap`. When
    that leaves places free, the best of the chunks that were passed over
    fill them."""
    chosen = []
    passed = []
    taken = {}
    for chunk in by_score(scored):
        document = chunk["document"]
        if len(chosen) < k and taken.get(document, 0) < cap:
            taken[document] = taken.get(document, 0) + 1
            chosen.append(chunk)
        else:
            passed.append(chunk)
    free = k - len(chosen)
    return by_score(chosen + passed[:free])
# --- answer ends ---
'''
main = '''

def ids(chunks):
    """The ids of some chunks as text, with spaces between."""
    words = []
    for chunk in chunks:
        words.append(chunk["id"])
    return " ".join(words)


if __name__ == "__main__":
    got = top_capped(SCORED, K, 1)
    if len(got) != K:
        print(f"NOT OK: with at most 1 chunk from a document the four documents fill 4 of the {K} places, and the best chunk that was passed over takes the fifth; got {len(got)} chunks")
        sys.exit(1)
    if ids(got) != "handbook#12 handbook#13 refund-policy#2 billing-faq#4 release-notes#5":
        print(f"NOT OK: the place that is left goes to handbook#13, the best chunk that was passed over, and the five stand in order of score; got {ids(got)}")
        sys.exit(1)
    if ids(top_capped(SCORED, K, 2)) != ids(top_capped_shipped(SCORED, K, 2)):
        print(f"NOT OK: with at most 2 from a document no place is left free, so nothing is filled in; got {ids(top_capped(SCORED, K, 2))}")
        sys.exit(1)

    strict = top_capped_shipped(SCORED, K, 1)
    print(f"at most 1 chunk from a document: the cap alone fills {len(strict)} of the {K} places")
    for chunk in got:
        note = ""
        if chunk not in strict:
            note = "  filled in"
        elif chunk["id"] in ANSWERS:
            note = "  answers"
        print(f"  {chunk['id']:<17}{chunk['score']:.2f}{note}")
    print(f"\\nat most 2 from a document: the cap fills all {len(top_capped(SCORED, K, 2))} places, and nothing is filled in")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + shipped + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + shipped + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Document cap lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every capped list against one found another way, by taking the best chunks of
each document first and sorting what is left.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "cap-retrieved-chunks-per-document"
version = "0.1.0"
description = "Walk retrieved chunks in order of score and pass over a chunk when its document already has its share of the context: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
