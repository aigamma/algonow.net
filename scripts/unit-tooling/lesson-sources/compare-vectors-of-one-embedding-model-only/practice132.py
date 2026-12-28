"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/compare-vectors-of-one-embedding-model-only/python/src/one_model')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('DIMS = 256', 'EDITED = [')
questions = block('QUESTIONS = [', 'def embed(text, model):')
model = block('def embed(text, model):', 'def as_built(pages, edited):')
assert 'PAGES = [' in data and 'NOW = "new"' in data and 'def cosine(first, second):' in model and questions.rstrip().endswith(']')
data = data.replace('NOW = "new"                           # the model that questions are embedded with\n', 'ORDER = ["old", "new"]                # the models, the oldest first\n')
assert 'ORDER = ["old", "new"]' in data and 'NOW' not in data

top = 'import math\nimport sys\n\n' + data + questions + 'DONE = ["p1", "p4", "p7"]             # the pages that have a new vector so far\n\n\n' + model + '''def built(pages, done):
    """The index part of the way through a change of model: every page
    has a vector of the old model, and the pages in `done` have one of the
    new model beside it."""
    index = []
    for name, text in pages:
        vectors = {"old": embed(text, "old")}
        if name in done:
            vectors["new"] = embed(text, "new")
        index.append({"name": name, "text": text, "vectors": vectors})
    return index


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A change of model takes time, because every page has to be embedded
again. So that the search can go on meanwhile, the new vectors are
written beside the old ones, and the search asks current which model to
use. As the file is written, current answers with the newest model that
any page has a vector of. So from the first page that is embedded again,
questions are embedded with the new model, and every other page is out
of reach. Change current so that it answers with the newest model that
every page has a vector of.

Expected: 3 of 8 pages done: the search uses old, and 5 of 5 questions find their page
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: current answers with the newest model
that every page has a vector of, so the search moves to a new model only
when the change is complete. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def current(index, order):
    """Your change goes here. As shipped: the newest model that any page
    has a vector of."""
    chosen = None
    for model in order:
        for record in index:
            if model in record["vectors"]:
                chosen = model
    return chosen


'''
answer = '''# --- answer begins ---
def current(index, order):
    """The newest model that every page has a vector of, or None when
    there is none."""
    chosen = None
    for model in order:
        whole = True
        for record in index:
            if model not in record["vectors"]:
                whole = False
        if whole:
            chosen = model
    return chosen
# --- answer ends ---


'''
tail = '''def search(index, question, order):
    """The pages with their match to the question, the best first, and
    the model that was used: the current one, for the question and for
    every page."""
    model = current(index, order)
    if model is None:
        raise ValueError("no model has a vector for every page")
    asked = embed(question, model)
    scored = []
    for record in index:
        if model in record["vectors"]:
            scored.append((-cosine(asked, record["vectors"][model]), record["name"]))
    scored.sort()
    out = []
    for minus, name in scored:
        out.append((-minus, name))
    return out, model


def found(index, order):
    """How many questions find their page first, and the model used."""
    count, model = 0, None
    for question, page in QUESTIONS:
        ranked, model = search(index, question, order)
        if ranked and ranked[0][1] == page:
            count += 1
    return count, model


if __name__ == "__main__":
    names = []
    for name, text in PAGES:
        names.append(name)
    part, whole = built(PAGES, DONE), built(PAGES, names)
    got = current(part, ORDER)
    if got != "old":
        print("NOT OK: part of the way through a change the search stays with the old model; "
              f"got {got}")
        sys.exit(1)
    got = current(whole, ORDER)
    if got != "new":
        print("NOT OK: when every page has a new vector the search moves to the new model; "
              f"got {got}")
        sys.exit(1)

    count, model = found(part, ORDER)
    print(f"{len(DONE)} of {len(PAGES)} pages done: the search uses {model}, "
          f"and {count} of {len(QUESTIONS)} questions find their page")
    count, model = found(whole, ORDER)
    print(f"{len(names)} of {len(PAGES)} pages done: the search uses {model}, "
          f"and {count} of {len(QUESTIONS)} questions find their page")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + tail, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + tail, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""One model lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 400
seeded chunks and 200 questions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "compare-vectors-of-one-embedding-model-only"
version = "0.1.0"
description = "The name of the model beside every vector, a search that refuses an index of two models, and a change of model that is finished when every chunk is embedded again: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
