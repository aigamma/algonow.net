"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/measure-drift-bin-by-bin/python/src/bin_drift')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
index = solution[solution.index('def parts(expected, actual):'):solution.index('def names(edges):')]
assert index.endswith('    return sum(parts(expected, actual))\n\n\n'), repr(index[-60:])
verdict = solution[solution.index('def verdict(value, limit):'):solution.index('if __name__ == "__main__":')]
assert verdict.endswith('    return "alert" if value > limit else "no alert"\n\n\n'), repr(verdict[-60:])

top = '''import math
import sys

# the language of a prompt: the number of prompts in that language
TRAINING = {"de": 400, "en": 1400, "fr": 200}
LIVE = {"de": 34, "en": 120, "fr": 16, "ja": 30}
PSI_LIMIT = 0.25                # the index alerts above this
FLOOR = 0.001                   # an empty bin counts as a tenth of a percent, so that its logarithm exists


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The same index works for a feature that has names in place of numbers,
such as the language of a prompt: each name is a bin. But then the bins
themselves can change. In this file shares_by_name gives the names and
the two lists of shares. As the file is written, it takes the names
from the training data only, so a language that the training data does
not have is not counted at all. Change it so that a name from either
set is a bin, with a share of 0 where a set does not have it, and so
that the names stand in the order of the alphabet.

Hint: set(expected) | set(actual) holds the names of both, each one
once, and counts.get(name, 0) is 0 for a name that is not there.

Expected: ja, which only the live data has, adds 0.747, and the index
is 0.771 where it was 0.025.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a name from either set is a bin.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def shares_by_name(expected, actual):
    """Your change goes here. As shipped: the names of the training data only."""
    names = sorted(expected)
    before = []
    now = []
    for name in names:
        before.append(expected[name] / sum(expected.values()))
        now.append(actual.get(name, 0) / sum(actual.values()))
    return names, before, now
'''
answer = '''# --- answer begins ---
def shares_by_name(expected, actual):
    """The names that occur in either set, in the order of the alphabet,
    and the share of each name in each set: 0 for a name that a set
    does not have."""
    names = sorted(set(expected) | set(actual))
    before = []
    now = []
    for name in names:
        before.append(expected.get(name, 0) / sum(expected.values()))
        now.append(actual.get(name, 0) / sum(actual.values()))
    return names, before, now
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    got = shares_by_name({"de": 10, "en": 90}, {"de": 10, "en": 60, "ja": 30})
    if got != (["de", "en", "ja"], [0.1, 0.9, 0.0], [0.1, 0.6, 0.3]):
        print(f"NOT OK: a name that only the live data has is a bin too: ja, at 0.0 and 0.3; got {got!r}")
        sys.exit(1)
    got = shares_by_name({"de": 20, "en": 80}, {"en": 100})
    if got != (["de", "en"], [0.2, 0.8], [0.0, 1.0]):
        print(f"NOT OK: a name that only the training data has is a bin too: de, at 0.2 and 0.0; got {got!r}")
        sys.exit(1)
    got = shares_by_name({"en": 50, "de": 50}, {"de": 20, "en": 80})
    if got != (["de", "en"], [0.5, 0.5], [0.2, 0.8]):
        print(f"NOT OK: the names stand in the order of the alphabet, whatever the order of the counts; got {got!r}")
        sys.exit(1)

    print(f"training: {sum(TRAINING.values())} prompts in {len(TRAINING)} languages;",
          f"live: {sum(LIVE.values())} prompts in {len(LIVE)} languages")
    names, before, now = shares_by_name(TRAINING, LIVE)
    print(f"\\n{'language':<10}{'training':<10}{'live':<7}part of the index")
    for name, one, other, part in zip(names, before, now, parts(before, now)):
        print(f"{name:<10}{one:<10.0%}{other:<7.0%}{part:.3f}")
    index = psi(before, now)
    print(f"population stability index: {index:.3f}, {verdict(index, PSI_LIMIT)} at {PSI_LIMIT}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + index + stub + '\n\n' + verdict + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + index + answer + '\n\n' + verdict + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Bin drift lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the shares and the index against ones made another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "measure-drift-bin-by-bin"
version = "0.1.0"
description = "Compare live data with training data bin by bin, with the population stability index, so that a change that leaves the mean in place is seen: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
