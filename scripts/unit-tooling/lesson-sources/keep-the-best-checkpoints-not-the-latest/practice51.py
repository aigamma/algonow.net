"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/keep-the-best-checkpoints-not-the-latest/python/src/best_checkpoints')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
rule = solution[solution.index("def kept(on_disk, keep):"):solution.index("def run(checkpoints, keep, rule):")]
helper = solution[solution.index("def shown(steps):"):solution.index('if __name__ == "__main__":')]
assert rule.endswith("    return sorted(steps)\n\n\n") and helper.endswith('    return " ".join(words)\n\n\n')

starter_doc = '''"""Practice: change one behavior of the worked example.

An evaluation can fail, and report a loss that is not a number. Such a
value is neither below nor above any other, so sorting cannot place it: the
worked function may rank the checkpoint that has no loss among the best,
and delete a good one for it. Write kept_usable: like kept, and a
checkpoint whose loss is not a number is never among the best. It still
stays for as long as it is the latest one.

Hint: math.isnan(loss) is true for a loss that is not a number. Collect the
checkpoints with a usable loss in a list first, take the best of those, and
then add the step of the latest checkpoint of all.

Expected: with room for two, steps 2000, 3000 and 5000 stay.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

KEEP = 2
NAN = float("nan")              # what a failed evaluation reports: not a number

RUN = [
    {"step": 1000, "loss": 1.20},
    {"step": 2000, "loss": 1.00},
    {"step": 3000, "loss": 1.10},
    {"step": 4000, "loss": NAN},
    {"step": 5000, "loss": 1.15},
]


'''
answer_doc = '''"""Answer to the practice variation: kept_usable ranks only the checkpoints
whose loss is a number. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import math
import sys

KEEP = 2
NAN = float("nan")              # what a failed evaluation reports: not a number

RUN = [
    {"step": 1000, "loss": 1.20},
    {"step": 2000, "loss": 1.00},
    {"step": 3000, "loss": 1.10},
    {"step": 4000, "loss": NAN},
    {"step": 5000, "loss": 1.15},
]


'''
stub = '''def kept_usable(on_disk, keep):
    """Your change goes here. As shipped every loss is ranked, usable or not."""
    return kept(on_disk, keep)
'''
answer = '''# --- answer begins ---
def kept_usable(on_disk, keep):
    """Like kept, and a checkpoint whose loss is not a number is never
    among the best. The latest checkpoint stays whatever its loss is."""
    if keep < 1:
        raise ValueError(f"keep is {keep}: there must be room for one checkpoint at least")
    usable = []
    for checkpoint in on_disk:
        if not math.isnan(checkpoint["loss"]):
            usable.append(checkpoint)
    best = sorted(usable, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]
    steps = set()
    for checkpoint in best:
        steps.add(checkpoint["step"])
    if on_disk:
        steps.add(on_disk[-1]["step"])
    return sorted(steps)
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    roomy = kept_usable(RUN, 5)
    if 4000 in roomy:
        print(f"NOT OK: step 4000 has no loss to be ranked by, so even with room for five it is deleted, and the four others stay; got the steps: {shown(roomy)}")
        sys.exit(1)
    steps = kept_usable(RUN, KEEP)
    if steps != [2000, 3000, 5000]:
        print(f"NOT OK: with room for two, the lowest losses are at steps 2000 and 3000, and step 5000 is the latest; got the steps: {shown(steps)}")
        sys.exit(1)
    if roomy != [1000, 2000, 3000, 5000]:
        print(f"NOT OK: with room for five, the four checkpoints that have a loss stay; got the steps: {shown(roomy)}")
        sys.exit(1)
    history = []
    for count in range(1, len(RUN) + 1):
        history.append(shown(kept_usable(RUN[:count], 1)))
    if history != ["1000", "2000", "2000 3000", "2000 4000", "2000 5000"]:
        print(f"NOT OK: with room for one, the best checkpoint so far and the latest one stay after every save, also after the evaluation that failed: 1000, 2000, 2000 3000, 2000 4000, 2000 5000; got: {', '.join(history)}")
        sys.exit(1)

    print(f"{'step':>6}{'loss':>7}")
    for checkpoint in RUN:
        print(f"{checkpoint['step']:>6}{checkpoint['loss']:>7.2f}")
    print(f"\\nnan is below 1.00: {NAN < 1.00}, above 1.00: {NAN > 1.00}, equal to itself: {NAN == NAN}")
    print(f"on disk with room for two:   {shown(steps)}")
    print(f"on disk with room for five:  {shown(roomy)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + rule + helper + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + rule + helper + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Best checkpoints lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every set of kept steps against one found another way, by taking the lowest
loss again and again. tests/test_measurements.py holds the seeded property
checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "keep-the-best-checkpoints-not-the-latest"
version = "0.1.0"
description = "Keep the checkpoints with the lowest evaluation loss and the latest one, and delete the rest after every save: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
