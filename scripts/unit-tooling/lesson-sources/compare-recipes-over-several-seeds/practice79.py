"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/compare-recipes-over-several-seeds/python/src/seed_spread')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index("EXAMPLES = 1000"):solution.index("# The right answers of each recipe")]
assert head.endswith('when the chance is below this\n\n'), repr(head[-60:])
functions = solution[solution.index("def mean(values):"):solution.index("def chance(first, second):")]
assert functions.endswith('    return sum(second) * len(first) - sum(first) * len(second)\n\n\n'), repr(functions[-60:])
tail = solution[solution.index("def percent(right):"):solution.index('if __name__ == "__main__":')]
assert tail.endswith('    return "level"\n\n\n'), repr(tail[-40:])

top = '''import itertools
import sys

'''
runs = '''# The right answers of each recipe with the seeds 0, 1, 2, 3, and 4. The
# practice adds a fourth recipe, thin, every run of which is below old.
RUNS = {
    "old": [798, 809, 786, 803, 794],
    "new": [812, 791, 806, 799, 807],
    "wide": [824, 816, 830, 822, 819],
    "thin": [776, 781, 770, 779, 774],
}


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example asks whether two recipes differ. Before it ships, the
team asks something narrower: is the new recipe ahead? This file has a
fourth recipe, thin, which is 2.2 points behind old, and behind it in
every run. Asked whether thin differs from old, the answer is a chance of
0.008, and somebody who reads only that number takes thin for an
improvement. As this file is written, chance counts the splits that are
at least as far apart, in either direction. Change it so that it counts
only the splits in which the second group is at least as far ahead of
the first as the second recipe is ahead of the first.

Hint: gap is above zero when the second group is ahead, and below zero
when it is behind. Without abs, a gap keeps its direction.

Expected: wide is ahead in 1 split of 252, new in 48, and thin in all
252: a recipe that is behind is never shown to be ahead.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the share of the splits in which the
second group is at least as far ahead. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def chance(first, second):
    """Your change goes here. As shipped the splits are counted that are
    at least as far apart as the two recipes, in either direction."""
    observed = abs(gap(first, second))
    pooled = first + second
    far = 0
    splits = 0
    for picked in itertools.combinations(range(len(pooled)), len(first)):
        one = []
        other = []
        for place, value in enumerate(pooled):
            if place in picked:
                one.append(value)
            else:
                other.append(value)
        splits += 1
        if abs(gap(one, other)) >= observed:
            far += 1
    return far / splits, far, splits
'''
answer = '''# --- answer begins ---
def chance(first, second):
    """The share of all the splits in which the second group is at least
    as far ahead of the first as the second recipe is ahead of the first
    one. A recipe that is behind gets a share near 1. Returns the share,
    and the two counts."""
    observed = gap(first, second)
    pooled = first + second
    far = 0
    splits = 0
    for picked in itertools.combinations(range(len(pooled)), len(first)):
        one = []
        other = []
        for place, value in enumerate(pooled):
            if place in picked:
                one.append(value)
            else:
                other.append(value)
        splits += 1
        if gap(one, other) >= observed:
            far += 1
    return far / splits, far, splits
# --- answer ends ---
'''
main = '''

''' + tail + '''if __name__ == "__main__":
    old = RUNS["old"]
    got = chance(old, RUNS["wide"])[1:]
    if got != (1, 252):
        print(f"NOT OK: one split of 252 puts the second group as far ahead as wide is; got {got!r}")
        sys.exit(1)
    got = chance(old, RUNS["thin"])[1:]
    if got != (252, 252):
        print(f"NOT OK: thin is behind in every run, so every split is at least as far ahead as it is; got {got!r}")
        sys.exit(1)
    got = chance(RUNS["new"], old)[1:]
    if got != (208, 252):
        print(f"NOT OK: old is 0.5 points behind new, and 208 of the 252 splits are at least as far ahead as that; got {got!r}")
        sys.exit(1)

    print(f"{len(RUNS)} recipes, {len(old)} seeds each; the question is whether a recipe is ahead of old")
    print(f"\\n{'against old':<13}{'the means':<21}{'splits as far ahead':<21}chance")
    for name in ["new", "wide", "thin"]:
        share, far, splits = chance(old, RUNS[name])
        counted = f"{far} of {splits}"
        verdict = "not shown to be ahead"
        if share < LIMIT:
            verdict = "ahead"
        print(f"{name:<13}{ahead(mean(RUNS[name]) - mean(old)):<21}{counted:<21}{share:.3f}, {verdict}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + runs + functions + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + runs + functions + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Seed spread lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every chance against one found another way, with exact fractions and the
groups chosen by a recursion. tests/test_measurements.py holds the seeded
property checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "compare-recipes-over-several-seeds"
version = "0.1.0"
description = "Run each training recipe with several seeds, show the spread beside the mean, and count the splits of the runs that are as far apart as the two recipes: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
