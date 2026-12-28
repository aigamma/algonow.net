"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/scale-scores-before-adding-two-rankings/python/src/score_fusion')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data_lines = solution[solution.index('KEYWORD = {"c1"'):solution.index('ANSWERS = ["c2", "c6"]')]
core = solution[solution.index("def weighted_sum(keyword, vector, weight):"):solution.index("def fused_shipped(keyword, vector, weight):")]
rest = solution[solution.index("def scaled(scores):"):solution.index("def found(top, answers):")]
assert core.endswith("    return total\n\n\n") and rest.endswith("    return names\n\n\n"), (repr(core[-40:]), repr(rest[-40:]))

data = '''import sys

''' + data_lines + '''RECENT = {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}                    # how lately a chunk was updated, between 0 and 1
WEIGHTS = [0.4, 0.4, 0.2]       # keyword, vector, and how recent


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A third signal joins the two scores: how lately a chunk was updated. Write
fused_all: like fused, for any number of lists, each with a weight of its
own. Every list is brought to the scale from 0 to 1 by itself, a chunk
that a list does not have gets 0 from it, and a number of weights that
differs from the number of lists is an error.

Hint: start every chunk of every list at 0.0. Then walk the lists and the
weights together with zip, and add weight * score for every chunk of the
scaled list. zip(lists, weights, strict=True) raises ValueError by itself
when the two are not equally long.

Expected: with the three lists, the first three chunks are c2, c6 and c1.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: fused_all adds any number of lists,
each brought to one scale and given a weight of its own. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def fused_all(lists, weights):
    """Your change goes here. As shipped only the first two lists are added."""
    return fused(lists[0], lists[1], weights[0])
'''
answer = '''# --- answer begins ---
def fused_all(lists, weights):
    """The weighted sum of any number of lists, each brought to the scale
    from 0 to 1 first. A chunk that a list does not have gets 0 from it."""
    total = {}
    for scores in lists:
        for name in scores:
            total[name] = 0.0
    for scores, weight in zip(lists, weights, strict=True):
        for name, score in scaled(scores).items():
            total[name] += weight * score
    return total
# --- answer ends ---
'''
main = '''def shown(scores):
    """The chunks best first, each with its score."""
    words = []
    for name in ranked(scores):
        words.append(f"{name} {scores[name]:.2f}")
    return ", ".join(words)


if __name__ == "__main__":
    two = fused_all([KEYWORD, VECTOR], [0.5, 0.5])
    if shown(two) != shown(fused(KEYWORD, VECTOR, 0.5)):
        print(f"NOT OK: with two lists and a weight of 0.5 each, fused_all gives what fused gives: {shown(fused(KEYWORD, VECTOR, 0.5))}; got: {shown(two)}")
        sys.exit(1)
    three = fused_all([KEYWORD, VECTOR, RECENT], WEIGHTS)
    if ranked(three) != ["c2", "c6", "c1", "c7", "c4", "c3", "c5"]:
        print(f"NOT OK: with the third list and the weights 0.4, 0.4 and 0.2 the order is c2 c6 c1 c7 c4 c3 c5; got: {' '.join(ranked(three))}")
        sys.exit(1)
    percent = {}
    for name, score in RECENT.items():
        percent[name] = score * 100
    if shown(fused_all([KEYWORD, VECTOR, percent], WEIGHTS)) != shown(three):
        print(f"NOT OK: every list is scaled by itself, so the third list written in percent changes nothing; got: {shown(fused_all([KEYWORD, VECTOR, percent], WEIGHTS))}")
        sys.exit(1)
    try:
        fused_all([KEYWORD, VECTOR, RECENT], [0.5, 0.5])
        refused = False
    except ValueError:
        refused = True
    if not refused:
        print("NOT OK: three lists and two weights do not fit: raise ValueError, or let zip do it with strict=True")
        sys.exit(1)

    print(f"keyword and vector: {shown(two)}")
    print(f"with how recent:    {shown(three)}")
    print(f"first three: {' '.join(ranked(two)[:3])} with two lists, {' '.join(ranked(three)[:3])} with three")
    print("\\nOK")
'''
fused_def = solution[solution.index("def fused(keyword, vector, weight):"):solution.index("def ranked(scores):")]
ranked_def = solution[solution.index("def ranked(scores):"):solution.index("def found(top, answers):")]
scaled_def = solution[solution.index("def scaled(scores):"):solution.index("def fused(keyword, vector, weight):")]
body = core + scaled_def + fused_def + ranked_def
(pkg / 'starter.py').write_text(starter_doc + data + body + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + body + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Score fusion lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every scaled list and every sum against ones worked out another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "scale-scores-before-adding-two-rankings"
version = "0.1.0"
description = "Bring a keyword score and a vector similarity to one scale before adding them, so that the larger one does not decide alone: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
