import pathlib
pkg = pathlib.Path('scenarios/weight-decay-groups-by-parameter-shape/python/src/decay_groups')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
parameters = solution[solution.index("# The parameters of a small model"):solution.index("NO_DECAY_NAMES = ")]
by_shape = solution[solution.index("def split_by_shape("):solution.index("def kept(")]
assert parameters.endswith("}\n") and by_shape.endswith("\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

Some training recipes keep weight decay off the embeddings as well. The
shape rule cannot tell: a table of embeddings is a matrix like any other.
Write split_sparing_embeddings: like split_by_shape, and a parameter whose
name starts with "embed." gets no decay either.

Hint: name.startswith("embed.") is True for such a name. A parameter gets
decay when it has two or more dimensions and is not one of those.

Expected: embed.weight moves to the group without decay, so 3 parameters
get decay and 9 do not. head.weight has the shape of the embeddings, and
keeps its decay.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

'''
answer_doc = '''"""Answer to the practice variation: split_sparing_embeddings also keeps
weight decay off the embeddings. Everything outside the marked region is
the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

'''
stub = '''def split_sparing_embeddings(parameters):
    """Your change goes here. As shipped it is the shape rule of the worked
    example, which decays the embeddings."""
    return split_by_shape(parameters)
'''
answer = '''# --- answer begins ---
def split_sparing_embeddings(parameters):
    """Like split_by_shape, and a parameter whose name starts with
    "embed." gets no decay either."""
    decay = []
    no_decay = []
    for name, shape in parameters.items():
        if len(shape) >= 2 and not name.startswith("embed."):
            decay.append(name)
        else:
            no_decay.append(name)
    return decay, no_decay
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    decay, free = split_sparing_embeddings(PARAMETERS)
    if "embed.weight" not in free:
        print("NOT OK: embed.weight has to be in the group without decay")
        print('A parameter whose name starts with "embed." gets no decay, whatever its shape.')
        sys.exit(1)
    try:
        check_groups(PARAMETERS, [decay, free])
    except ValueError as error:
        print(f"NOT OK: {error}")
        sys.exit(1)
    if decay != ["h.0.attn.weight", "h.0.mlp.weight", "head.weight"]:
        print(f"NOT OK: the other three matrices keep their decay, head.weight among them; got decay for {', '.join(decay)}")
        sys.exit(1)

    plain_decay, plain_free = split_by_shape(PARAMETERS)
    print(f"{'parameter':<18}{'shape':<12}{'by shape':<11}sparing the embeddings")
    for name, shape in PARAMETERS.items():
        old = "decay" if name in plain_decay else "no decay"
        new = "decay" if name in decay else "no decay"
        mark = ""
        if old != new:
            mark = "   <- differs"
        print(f"{name:<18}{str(shape):<12}{old:<11}{new}{mark}")
    print(f"\\nby shape:               {len(plain_decay)} parameters with decay, {len(plain_free)} without")
    print(f"sparing the embeddings: {len(decay)} parameters with decay, {len(free)} without")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + parameters + "\n\n" + by_shape + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + parameters + "\n\n" + by_shape + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Weight decay groups lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every split against one written another way. tests/test_measurements.py holds
the seeded property checks and the measurement of what shipped. Nothing else
is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "weight-decay-groups-by-parameter-shape"
version = "0.1.0"
description = "Choose which parameters get weight decay by their shape, and check that every parameter is in exactly one group: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
