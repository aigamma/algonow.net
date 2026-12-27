"""Compare a query only with vectors of the same embedding model.

Orbit moved its help search to a new embedding model. The job that embeds
pages only embeds a page when its text has changed, so after the move
only the pages that were edited since had a vector of the new model.
Questions were embedded with the new model and compared with every
vector in the index. The vectors of both models have the same length, so
nothing failed. The pages with old vectors just scored like noise, and
dropped out of the results.

The rule: every vector is stored with the name of the model that made
it. A search compares a question only with vectors of its own model, and
it refuses an index that holds another. A change of model is finished
when every chunk has been embedded again, and not before.

The two models in this file are stand-ins: every word adds one to one of
256 places, and the two models give a word different places. That is all
that makes them two models here, and it is what matters: a place means
one thing in one model and another thing in the other.

Run alone: python solution.py
"""
import math

DIMS = 256
MODELS = {"old": 31, "new": 37}       # the number that a stand-in model mixes the letters with
NOW = "new"                           # the model that questions are embedded with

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
EDITED = ["p4", "p7"]                 # the pages whose text changed after the move to the new model
QUESTIONS = [
    ("how do i reset my password", "p1"), ("when are refunds paid back", "p2"),
    ("how do i export my data", "p4"), ("what is on the invoice for the month", "p7"),
    ("where do two factor codes come from", "p5"),
]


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


def as_built(pages, edited):
    """The index as the job left it: one record for a page, with a vector
    of the new model for an edited page and of the old model for the rest."""
    index = []
    for name, text in pages:
        model = "old"
        if name in edited:
            model = "new"
        index.append({"name": name, "text": text, "model": model, "vector": embed(text, model)})
    return index


def ranked(index, question, model):
    """Every page with its match to the question, the best match first.
    The matches are sorted with a minus sign in front, so that the highest
    comes first, and of two equal ones the first name."""
    asked = embed(question, model)
    scored = []
    for record in index:
        scored.append((-cosine(asked, record["vector"]), record["name"]))
    scored.sort()
    out = []
    for minus, name in scored:
        out.append((-minus, name))
    return out


def as_shipped(index, question):
    """What shipped: the question is compared with every vector, whatever
    model made it."""
    return ranked(index, question, NOW)


def by_the_rule(index, question, model):
    """The rule: refuse an index in which a chunk has no vector of the
    model of the question."""
    others = 0
    for record in index:
        if record["model"] != model:
            others += 1
    if others > 0:
        raise ValueError(f"{others} of {len(index)} chunks have no vector of the model {model}")
    return ranked(index, question, model)


def embedded_again(index, model):
    """The index with every chunk under one model: a chunk of another
    model is embedded again from its text. The index, and how many were."""
    out, count = [], 0
    for record in index:
        if record["model"] == model:
            out.append(record)
        else:
            out.append({"name": record["name"], "text": record["text"], "model": model,
                        "vector": embed(record["text"], model)})
            count += 1
    return out, count


if __name__ == "__main__":
    index = as_built(PAGES, EDITED)
    whole, count = embedded_again(index, NOW)
    models = {}
    for record in index:
        models[record["name"]] = record["model"]
    print(f"the index: {len(index) - len(EDITED)} pages with a vector of the old model, "
          f"{len(EDITED)} with one of the new model")
    print()
    print(f"{'question':<37} {'its page':<9} {'as shipped':<11} with one model")
    found = {"as shipped": 0, "one model": 0}
    for question, page in QUESTIONS:
        shipped, ruled = as_shipped(index, question), by_the_rule(whole, question, NOW)
        if shipped[0][1] == page:
            found["as shipped"] += 1
        if ruled[0][1] == page:
            found["one model"] += 1
        cells = [f"{page} {models[page]}", f"{shipped[0][1]} {shipped[0][0]:.2f}",
                 f"{ruled[0][1]} {ruled[0][0]:.2f}"]
        print(f"{question:<37} {cells[0]:<9} {cells[1]:<11} {cells[2]}")
    print()
    try:
        by_the_rule(index, QUESTIONS[0][0], NOW)
        refusal = "the rule does not refuse the index"
    except ValueError as problem:
        refusal = f"the rule refuses the index as it was built: {problem}"
    print(f"as shipped: {found['as shipped']} of {len(QUESTIONS)} questions find their page first")
    print(refusal)
    print(f"after {count} pages are embedded again: {found['one model']} of {len(QUESTIONS)} "
          f"questions find their page first")

    same = cosine(embed(PAGES[0][1], "old"), embed(PAGES[0][1], "new"))
    assert found == {"as shipped": 2, "one model": 5}, "the questions that find their page"
    assert count == 6 and len(whole) == len(index), "six pages embedded again, none lost"
    assert refusal.endswith("6 of 8 chunks have no vector of the model new"), "the refusal"
    assert same < 0.2, "one text under two models: two vectors with almost nothing in common"
    assert len(embed("a b", "old")) == len(embed("a b", "new")), "the same length: nothing fails"
    assert by_the_rule(whole, "reset password", NOW)[0][1] == "p1", "one model: the page is found"
    print("OK")
