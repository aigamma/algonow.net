"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/a-learning-rate-for-each-layer-from-its-name/python/src/layer_rates')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert 'return int(parts[2]) + 1' in solution

top = '''import sys

# the names of parameters in three models, which name their layers in three ways
NAMES = [
    "encoder.layer.10.output.weight",
    "h.0.attn.weight",
    "h.11.mlp.weight",
    "decoder.layers.3.fc1.weight",
    "decoder.layers.12.fc2.weight",
    "classifier.weight",
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Other models name their layers in other ways: h.7.attn.weight has its
number in the second part, and decoder.layers.3.fc1.weight in the
third. As the file is written, layer_of looks at the third part only,
as the worked example does, so it finds no layer in h.7.attn.weight.
Change layer_of so that it gives the number of the layer wherever it
stands: the first part of the name that is a whole number. A name with
no such part has no layer, and gets None.

Hint: go through name.split("."), and return int(part) for the first
part for which part.isdigit() is true.

Expected: 5 of 6 names have a layer number.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the number of the layer is the first
part of the name that is a whole number. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def layer_of(name):
    """Your change goes here. As shipped: the number of the layer is the
    third part of the name, when that part is a whole number."""
    parts = name.split(".")
    if len(parts) > 2 and parts[2].isdigit():
        return int(parts[2])
    return None


'''
answer = '''# --- answer begins ---
def layer_of(name):
    """The number of the layer of a parameter: the first part of its name
    that is a whole number, or None when no part is."""
    for part in name.split("."):
        if part.isdigit():
            return int(part)
    return None
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = layer_of("h.7.attn.weight")
    if got != 7:
        print(f"NOT OK: in h.7.attn.weight the number is the second part: 7; got {got!r}")
        sys.exit(1)
    got = layer_of("h.10.attn.weight")
    if got != 10:
        print(f"NOT OK: a number of two digits is read whole: 10; got {got!r}")
        sys.exit(1)
    got = layer_of("decoder.layers.3.fc1.weight")
    if got != 3:
        print(f"NOT OK: the 1 in fc1 is no part of the number of the layer: 3; got {got!r}")
        sys.exit(1)
    got = layer_of("h.0.attn.weight")
    if got != 0:
        print(f"NOT OK: layer 0 is a layer like any other: 0; got {got!r}")
        sys.exit(1)

    print(f"{len(NAMES)} names from three models\\n")
    print(f"{'name':<32}layer")
    found = 0
    for name in NAMES:
        layer = layer_of(name)
        print(f"{name:<32}{'none' if layer is None else layer}")
        if layer is not None:
            found += 1
    print(f"\\n{found} of {len(NAMES)} names have a layer number")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Layer rates lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every depth and every rate against one made another way.
tests/test_measurements.py holds the checks on models of other sizes and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "a-learning-rate-for-each-layer-from-its-name"
version = "0.1.0"
description = "Give each layer of a model its own learning rate, with the number of the layer read from the name of a parameter as a whole number: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
