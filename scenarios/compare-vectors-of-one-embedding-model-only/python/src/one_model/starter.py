"""Practice: change one behavior of the worked example.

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
import math
import sys

DIMS = 256
MODELS = {"old": 31, "new": 37}       # the number that a stand-in model mixes the letters with
ORDER = ["old", "new"]                # the models, the oldest first

PAGES = [
    ("p1", "reset your password from the sign in page with the link we send by mail"),
    ("p2", "refunds are paid back to the card within five business days"),
    ("p3", "invite a teammate from the team page and choose a role"),
    ("p4", "export your data as a file from the settings page"),
    ("p5", "two factor codes come from the app on your phone"),
    ("p6", "change the plan on the billing page at any time"),
    ("p7", "the invoice lists every seat and the plan for the month"),
    ("p8", "delete the workspace from the settings page after an export"),
]
QUESTIONS = [
    ("how do i reset my password", "p1"), ("when are refunds paid back", "p2"),
    ("how do i export my data", "p4"), ("what is on the invoice for the month", "p7"),
    ("where do two factor codes come from", "p5"),
]


DONE = ["p1", "p4", "p7"]             # the pages that have a new vector so far


def embed(text, model):
    """A stand-in for an embedding model: every word adds one to one place
    of the vector, and the place depends on the word and on the model."""
    vector = [0.0] * DIMS
    for word in text.split():
        total = 0
        for letter in word:
            total = total * MODELS[model] + ord(letter)
        vector[total % DIMS] += 1.0
    return vector


def cosine(first, second):
    """How much two vectors point the same way: 1 for the same direction,
    0 for nothing in common."""
    dot, one, two = 0.0, 0.0, 0.0
    for a, b in zip(first, second, strict=True):
        dot += a * b
        one += a * a
        two += b * b
    if one == 0 or two == 0:
        return 0.0
    return dot / math.sqrt(one * two)


def built(pages, done):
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


def current(index, order):
    """Your change goes here. As shipped: the newest model that any page
    has a vector of."""
    chosen = None
    for model in order:
        for record in index:
            if model in record["vectors"]:
                chosen = model
    return chosen


def search(index, question, order):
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
