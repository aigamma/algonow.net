"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/compare-vectors-of-one-embedding-model-only/python/src/one_model')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'DIMS = 256\n', 'DIMS = 16\n', 'data: vectors of sixteen places')
add(S, 'MODELS = {"old": 31, "new": 37}', 'MODELS = {"old": 31, "new": 31}', 'data: the two models are one')
add(S, 'NOW = "new" ', 'NOW = "old" ', 'data: questions are embedded with the old model')
add(S, 'EDITED = ["p4", "p7"]', 'EDITED = ["p4"]', 'data: one page was edited after the move')
add(S, '"refunds are paid back to the card within five business days"', '"refunds go back to the card within five business days"', 'data: another text for a page')
add(S, '("when are refunds paid back", "p2")', '("when are refunds paid back", "p3")', 'data: a question with another page')

E = '''    vector = [0.0] * DIMS
    for word in text.split():
        total = 0
        for letter in word:
            total = total * MODELS[model] + ord(letter)
        vector[total % DIMS] += 1.0
    return vector
'''
add(S, E, E.replace('total = total * MODELS[model] + ord(letter)', 'total = total + ord(letter)'), 'embed: the model does not matter, and letters in another order are the same word')
add(S, E, E.replace('vector[total % DIMS] += 1.0', 'vector[total % DIMS] = 1.0'), 'embed: a word that comes twice counts once')
add(S, E, E.replace('text.split()', 'text.split(" ")'), 'embed: an empty text has one word')
add(S, E, E.replace('    for word in text.split():\n        total = 0\n', '    total = 0\n    for word in text.split():\n'), 'embed: the place of a word depends on the words before it')
add(S, E, E.replace('[0.0] * DIMS', '[0.0] * (DIMS + 1)'), 'embed: one place too many')
add(S, E, E.replace('ord(letter)', 'ord(letter) + 1'), 'embed: every letter counts as the next one')

C = '''    dot, one, two = 0.0, 0.0, 0.0
    for a, b in zip(first, second, strict=True):
        dot += a * b
        one += a * a
        two += b * b
    if one == 0 or two == 0:
        return 0.0
    return dot / math.sqrt(one * two)
'''
add(S, C, C.replace('zip(first, second, strict=True)', 'zip(first, second)'), 'cosine: two vectors of different lengths are compared without a word')
add(S, C, C.replace('dot += a * b', 'dot += a + b'), 'cosine: a sum in place of a product')
add(S, C, C.replace('one += a * a', 'one += a'), 'cosine: the first length is not squared')
add(S, C, C.replace('two += b * b', 'two += a * b'), 'cosine: the second length is taken from both vectors')
add(S, C, C.replace('    if one == 0 or two == 0:\n        return 0.0\n', ''), 'cosine: an empty vector divides by zero')
add(S, C, C.replace('return dot / math.sqrt(one * two)', 'return dot / (one * two)'), 'cosine: no square root')
add(S, C, C.replace('        return 0.0\n', '        return 1.0\n'), 'cosine: an empty vector matches everything')

B = '''        model = "old"
        if name in edited:
            model = "new"
        index.append({"name": name, "text": text, "model": model, "vector": embed(text, model)})
'''
add(S, B, B.replace('if name in edited:', 'if name not in edited:'), 'as built: the pages that were not edited have the new model')
add(S, B, B.replace('"vector": embed(text, model)', '"vector": embed(text, "old")'), 'as built: every vector is of the old model, whatever its name says')
add(S, B, B.replace('        model = "old"\n', '        model = "new"\n'), 'as built: every page has the new model')
add(S, B, B.replace('"model": model,', '"model": "old",'), 'as built: every vector is named old')

K = '''    asked = embed(question, model)
    scored = []
    for record in index:
        scored.append((-cosine(asked, record["vector"]), record["name"]))
    scored.sort()
    out = []
    for minus, name in scored:
        out.append((-minus, name))
    return out
'''
add(S, K, K.replace('    scored.sort()\n', '    scored.sort(reverse=True)\n'), 'ranked: the worst match first')
add(S, K, K.replace('out.append((-minus, name))', 'out.append((minus, name))'), 'ranked: the matches keep their minus sign')
add(S, K, K.replace('asked = embed(question, model)', 'asked = embed(question, "old")'), 'ranked: the question is always embedded with the old model')
add(S, K, K.replace('    scored.sort()\n', ''), 'ranked: the pages are not sorted')
add(S, K, K.replace('record["name"]))', 'record["text"]))'), 'ranked: the text in place of the name')

add(S, '    return ranked(index, question, NOW)\n', '    return ranked(index, question, "old")\n', 'as shipped: the question is embedded with the old model')

U = '''    others = 0
    for record in index:
        if record["model"] != model:
            others += 1
    if others > 0:
        raise ValueError(f"{others} of {len(index)} chunks have no vector of the model {model}")
    return ranked(index, question, model)
'''
add(S, U, U.replace('if record["model"] != model:', 'if record["model"] == model:'), 'the rule: the chunks of the right model are counted as the others')
add(S, U, U.replace('if others > 0:', 'if others > 1:'), 'the rule: one chunk of another model is let through')
add(S, U, U.replace('f"{others} of {len(index)} chunks', 'f"{len(index)} of {others} chunks'), 'the rule: the two counts of the refusal are changed over')
add(S, U, U.replace('    return ranked(index, question, model)\n', '    return ranked(index, question, NOW)\n'), 'the rule: the question is embedded with the model of the file, whatever was asked for')
add(S, U, U.replace('        raise ValueError(', '        return ranked(index, question, model) if others < 0 else ValueError('), 'the rule: the refusal is returned and not raised')
add(S, U, U.replace('if others > 0:', 'if others == len(index):'), 'the rule: only an index with no vector of the model is refused')

G = '''    out, count = [], 0
    for record in index:
        if record["model"] == model:
            out.append(record)
        else:
            out.append({"name": record["name"], "text": record["text"], "model": model,
                        "vector": embed(record["text"], model)})
            count += 1
    return out, count
'''
add(S, G, G.replace('if record["model"] == model:', 'if record["model"] != model:'), 'embedded again: the chunks of the right model are embedded again and the others kept')
add(S, G, G.replace('"model": model,\n', '"model": record["model"],\n'), 'embedded again: a new vector keeps the name of the old model')
add(S, G, G.replace('"vector": embed(record["text"], model)})', '"vector": embed(record["text"], record["model"])})'), 'embedded again: the name changes and the vector does not')
add(S, G, G.replace('            count += 1\n', ''), 'embedded again: nothing is counted')
add(S, G, G.replace('            out.append(record)\n', '            pass\n'), 'embedded again: the chunks that had the right model are lost')
add(S, G, G.replace('"vector": embed(record["text"], model)})', '"vector": embed(record["name"], model)})'), 'embedded again: the name of a page is embedded in place of its text')

add(S, '        if shipped[0][1] == page:\n', '        if shipped[1][1] == page:\n', 'output: the second page of the ranking is taken for the first')
add(S, 'f"{shipped[0][1]} {shipped[0][0]:.2f}"', 'f"{shipped[0][1]} {shipped[0][0]:.1f}"', 'output: one decimal place')
add(S, '    whole, count = embedded_again(index, NOW)\n', '    whole, count = embedded_again(index, "old")\n', 'output: the pages are embedded again with the old model')
add(S, 'print(f"after {count} pages are embedded again:', 'print(f"after {len(index)} pages are embedded again:', 'output: every page is counted as embedded again')
add(S, "{cells[0]:<9} {cells[1]:<11} {cells[2]}", "{cells[0]:<9} {cells[1]:<10} {cells[2]}", 'output: a column is one character narrower')
add(S, 'f"{page} {models[page]}"', 'f"{page} {NOW}"', 'output: every page is shown with the new model')

A2 = 'practice_answer.py'
AN = '''    chosen = None
    for model in order:
        whole = True
        for record in index:
            if model not in record["vectors"]:
                whole = False
        if whole:
            chosen = model
    return chosen
'''
add(A2, AN, AN.replace('if model not in record["vectors"]:', 'if model in record["vectors"]:'), 'answer: a model counts as whole when no page has it')
add(A2, AN, AN.replace('    for model in order:\n        whole = True\n', '    whole = True\n    for model in order:\n'), 'answer: once a model is not whole, no later one is')
add(A2, AN, AN.replace('        if whole:\n            chosen = model\n', '        if whole and chosen is None:\n            chosen = model\n'), 'answer: the oldest model that is whole')
add(A2, AN, AN.replace('    chosen = None\n', '    chosen = order[0]\n'), 'answer: the oldest model when no model is whole')
add(A2, AN, AN.replace('                whole = False\n', '                whole = True\n'), 'answer: every model is whole')
SR = '''    model = current(index, order)
    if model is None:
        raise ValueError("no model has a vector for every page")
    asked = embed(question, model)
'''
add(A2, SR, SR.replace('    if model is None:\n        raise ValueError("no model has a vector for every page")\n', ''), 'answer file: a search without a model is not refused')
add(A2, SR, SR.replace('asked = embed(question, model)', 'asked = embed(question, order[-1])'), 'answer file: the question is always embedded with the newest model')
add(A2, '        if name in done:\n            vectors["new"] = embed(text, "new")', '        if name not in done:\n            vectors["new"] = embed(text, "new")', 'answer file: the pages that are not done have the new vector')
add(A2, 'vectors = {"old": embed(text, "old")}', 'vectors = {"old": embed(text, "new")}', 'answer file: the old vectors are made by the new model')
add(A2, '        if ranked and ranked[0][1] == page:\n', '        if ranked and ranked[-1][1] == page:\n', 'answer file: the last page of the ranking is taken for the first')
add(A2, 'DONE = ["p1", "p4", "p7"] ', 'DONE = ["p1"] ', 'answer file: one page is done part of the way')
add(A2, 'scored.append((-cosine(asked, record["vectors"][model]), record["name"]))', 'scored.append((cosine(asked, record["vectors"][model]), record["name"]))', 'answer file: the worst match first')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '            if model in record["vectors"]:\n                chosen = model\n', '            if model in record["vectors"]:\n                return model\n', 'starter: as shipped the oldest model that any page has')
add(ST, 'f"got {got}")\n        sys.exit(1)\n    got = current(whole, ORDER)', 'f"got {got}")\n        sys.exit(0)\n    got = current(whole, ORDER)', 'starter: the failed check as shipped exits with 0')
add(ST, '    if got != "old":\n', '    if got is None:\n', 'starter: the first check lets a search that moved too early pass')
add(ST, '    if got != "new":\n', '    if got is None:\n', 'starter: the second check lets a search that never moves pass')
add(ST, '        if model in record["vectors"]:\n            scored.append(', '        if True:\n            scored.append(', 'starter: the search looks for a vector that a page does not have')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
