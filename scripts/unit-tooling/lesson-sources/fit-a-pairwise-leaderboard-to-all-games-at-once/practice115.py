"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/fit-a-pairwise-leaderboard-to-all-games-at-once/python/src/pairwise_fit')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('# Every game of the file, in its order', 'START = 1000.0')
limits = block('ROUNDS = 1000', 'def games_of(text):')
first = block('def games_of(text):', 'def chance(mine, theirs):')
second = block('def counts(games):', 'if __name__ == "__main__":')
assert 'def fit(games):' in second and 'def line(scores, digits):' in second and 'SMALL = 1e-9' in limits

top = 'import math\nimport sys\n\n' + data + limits + first + second
starter_doc = '''"""Practice: change one behavior of the worked example.

A strength of 1.81 says little to a reader who knows Elo ratings. Change
on_the_elo_scale so that it turns the strengths into ratings: 400 points
more for ten times the strength, and a mean of 1000. As the file is
written, on_the_elo_scale returns the strengths as they are.

Expected: strict 1102.8, steps 1049.2, plain 986.9, brief 861.1
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the strengths as ratings, with 400
points for ten times the strength and a mean of 1000. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def on_the_elo_scale(strengths):
    """Your change goes here. As shipped: the strengths as they are."""
    return strengths


'''
answer = '''# --- answer begins ---
def on_the_elo_scale(strengths):
    """The strengths as ratings, in a new dictionary: 400 points more for
    ten times the strength, and a mean of 1000."""
    total = 0.0
    for name in strengths:
        total += math.log10(strengths[name])
    middle = total / len(strengths)
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * (math.log10(strengths[name]) - middle)
    return ratings
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = on_the_elo_scale({"plain": 5.0, "steps": 5.0})
    if abs(got["plain"] - 1000) > 1e-9 or abs(got["steps"] - 1000) > 1e-9:
        print(f"NOT OK: two prompts of one strength are both at 1000; got {got}")
        sys.exit(1)
    got = on_the_elo_scale({"plain": 1.0, "steps": 10.0})
    if abs(got["steps"] - got["plain"] - 400) > 1e-9:
        print(f"NOT OK: ten times the strength is 400 points more; got {got}")
        sys.exit(1)
    if abs(got["steps"] + got["plain"] - 2000) > 1e-9:
        print(f"NOT OK: the mean of the ratings is 1000; got {got}")
        sys.exit(1)
    given = {"plain": 1.0, "steps": 10.0}
    on_the_elo_scale(given)
    if given != {"plain": 1.0, "steps": 10.0}:
        print(f"NOT OK: the strengths that were handed over stay as they were; now {given}")
        sys.exit(1)

    games = games_of(FILE)
    print(f"{len(games)} games, fit at once, and put on the scale of Elo\\n")
    print(line(on_the_elo_scale(fit(games)), 1))
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Pairwise fit lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
that the fit gives every prompt the wins it has. tests/test_measurements.py
measures Elo in the order of a file against the fit on seeded games. Nothing
else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "fit-a-pairwise-leaderboard-to-all-games-at-once"
version = "0.1.0"
description = "Rank the players of pairwise games by strengths fit to all games at once, so that the order of the games cannot matter: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
