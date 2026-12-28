"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/count-adapter-parameters-before-the-run/python/src/adapter_count')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("RANK = 16"):solution.index("def estimate_shipped(layers, targets, rank, hidden):")]
assert data.endswith('    return name.split(".")[-1] in targets\n\n\n'), repr(data[-80:])
data = data.replace('HIDDEN = 512\n', 'RANKS = {"head": 4}     # the head gets a rank of its own; every other kind the default\n')
assert 'HIDDEN' not in data and 'RANKS' in data
size = solution[solution.index("def adapter_size(rows, columns, rank):"):solution.index("def count(layers, targets, rank):")]
assert size.endswith('    return rank * (rows + columns)\n\n\n'), repr(size[-60:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The count showed that the adapter of the head is two thirds of all the
parameters to train. The team gives the head a smaller rank, 4, and keeps
16 for every other kind of layer. As this file is written, rank_of gives
every layer the default. Change it so that a kind of layer that has a rank
of its own gets that rank.

Hint: the kind of a layer is the last part of its name, as in targeted.
A dictionary gives a value for a key, or a default when the key is not
there, with get.

Expected: the adapter of the head has 122,048 parameters, not 488,192, and
all adapters together 351,424.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: rank_of gives a kind of layer the rank
that is set for it, and the default when none is. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def rank_of(name, ranks, default):
    """Your change goes here. As shipped every layer gets the default rank."""
    return default
'''
answer = '''# --- answer begins ---
def rank_of(name, ranks, default):
    """The rank for one layer: the one that is set for its kind, and the
    default when none is."""
    return ranks.get(name.split(".")[-1], default)
# --- answer ends ---
'''
main = '''

def count(layers, targets, ranks, default):
    """The parameters of the model, the parameters of its adapters, and
    the size of each adapter by the name of its layer, with a rank for
    each kind of layer."""
    base = 0
    adapters = 0
    sizes = {}
    for name, rows, columns in layers:
        base += rows * columns
        if targeted(name, targets):
            sizes[name] = adapter_size(rows, columns, rank_of(name, ranks, default))
            adapters += sizes[name]
    return base, adapters, sizes


if __name__ == "__main__":
    got = rank_of("head", RANKS, RANK)
    if got != 4:
        print(f"NOT OK: the head has a rank of its own, 4; got {got}")
        sys.exit(1)
    got = rank_of("block0.q", {"q": 8}, RANK)
    if got != 8:
        print(f"NOT OK: the kind of a layer is the last part of its name, so block0.q is a q, and a q has the rank 8 here; got {got}")
        sys.exit(1)
    try:
        got = rank_of("block1.up", RANKS, RANK)
    except KeyError:
        print("NOT OK: a kind of layer that has no rank of its own gets the default, and not an error: use get")
        sys.exit(1)
    if got != RANK:
        print(f"NOT OK: a kind of layer that has no rank of its own gets the default, {RANK}; got {got}")
        sys.exit(1)

    base, adapters, sizes = count(LAYERS, TARGETS, RANKS, RANK)
    one, before, default = count(LAYERS, TARGETS, {}, RANK)
    print(f"a rank of {RANKS['head']} for the head, and {RANK} for every other kind of layer")
    print(f"the adapter of the head: {sizes['head']:>9,} parameters, where rank {RANK} gave {default['head']:,}")
    print(f"all adapters together:   {adapters:>9,} parameters, where rank {RANK} gave {before:,}")
    print(f"that is {100 * adapters / base:.2f} percent of the model")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + size + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + size + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Adapter count lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count against one found another way, by building the two matrices of
each adapter and counting their cells. tests/test_measurements.py holds the
seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "count-adapter-parameters-before-the-run"
version = "0.1.0"
description = "Count the parameters of low-rank adapters from the shape of each layer, and not from one formula for all: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
