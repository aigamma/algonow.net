"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/cache-teacher-labels-under-a-complete-key/python/src/label_cache')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
T = '    calls.append((model, prompt))\n    if "refund" in prompt and "refund" in instruction:\n        return "refund"\n    if "refund" in prompt or "invoice" in prompt or "charge" in prompt:\n        return "billing"\n    if "log in" in prompt and model == "teacher-v2":\n        return "account"\n    if "down" in prompt or "error" in prompt or "log in" in prompt:\n        return "outage"\n    return "account"\n'
add(S, T, T.replace('calls.append((model, prompt))', 'calls.append(model)'), 'teacher: a call is recorded without its prompt')
add(S, T, T.replace('    calls.append((model, prompt))\n', ''), 'teacher: the calls are not recorded')
add(S, T, T.replace('if "refund" in prompt and "refund" in instruction:', 'if "refund" in prompt:'), 'teacher: the instruction is not looked at')
add(S, T, T.replace('if "refund" in prompt and "refund" in instruction:', 'if "refund" in prompt or "refund" in instruction:'), 'teacher: with the new instruction every ticket is a refund')
add(S, T, T.replace('model == "teacher-v2"', 'model == "teacher-v1"'), 'teacher: the old teacher knows a ticket about logging in')
add(S, T, T.replace('if "log in" in prompt and model == "teacher-v2":', 'if "log in" in prompt:'), 'teacher: both teachers know a ticket about logging in')
add(S, T, T.replace(' or "log in" in prompt:', ':'), 'teacher: the old teacher files a ticket about logging in under account')
add(S, T, T.replace('        return "outage"\n    return "account"\n', '        return "outage"\n    return "other"\n'), 'teacher: what fits no rule is called other')
add(S, T, T.replace(' or "charge" in prompt:', ':'), 'teacher: a charge is not billing')
add(S, '    """What shipped: the prompt alone."""\n    return prompt\n', '    """What shipped: the prompt alone."""\n    return (model, prompt)\n', 'what shipped: the teacher is in the key')
K = '    """Everything that shapes the answer, as one tuple."""\n    return (model, instruction, prompt)\n'
add(S, K, K.replace('(model, instruction, prompt)', '(model, prompt)'), 'the rule: the instruction is not in the key')
add(S, K, K.replace('(model, instruction, prompt)', '(instruction, prompt)'), 'the rule: the teacher is not in the key')
add(S, K, K.replace('(model, instruction, prompt)', 'prompt'), 'the rule: the prompt alone')
add(S, K, K.replace('(model, instruction, prompt)', '(model, instruction)'), 'the rule: the prompt is not in the key')
add(S, K, K.replace('(model, instruction, prompt)', '[model, instruction, prompt]'), 'the rule: the key is a list')
L = '    labels = []\n    for prompt in prompts:\n        key = make_key(model, instruction, prompt)\n        if key not in cache:\n            cache[key] = teacher(model, instruction, prompt, calls)\n        labels.append(cache[key])\n    return labels\n'
add(S, L, L.replace('if key not in cache:', 'if key in cache:'), 'label_all: the teacher is asked for what is in the cache')
add(S, L, L.replace('        if key not in cache:\n            cache[key] = teacher(model, instruction, prompt, calls)\n', '        cache[key] = teacher(model, instruction, prompt, calls)\n'), 'label_all: the teacher is asked every time')
add(S, L, L.replace('labels.append(cache[key])', 'labels.append(key)'), 'label_all: the keys are returned for the labels')
add(S, L, L.replace('key = make_key(model, instruction, prompt)', 'key = key_complete(model, instruction, prompt)'), 'label_all: the key that was handed over is not used')
add(S, L, L.replace('key = make_key(model, instruction, prompt)', 'key = make_key(instruction, model, prompt)'), 'label_all: the teacher and the instruction change places in the key')
add(S, L, L.replace('cache[key] = teacher(model, instruction, prompt, calls)', 'cache[key] = teacher(model, instruction, prompt, [])'), 'label_all: the calls are counted somewhere else')
add(S, L, L.replace('        labels.append(cache[key])\n', '        labels.append(cache[key])\n        cache.pop(key)\n'), 'label_all: a label is taken out of the cache when it is used')
add(S, L, L.replace('    return labels\n', '    return sorted(labels)\n'), 'label_all: the labels lose the order of the prompts')
C = '    count = 0\n    for place in range(len(prompts)):\n        if labels[place] != teacher(model, instruction, prompts[place], []):\n            count += 1\n    return count\n'
add(S, C, C.replace('if labels[place] != teacher(', 'if labels[place] == teacher('), 'stale: the labels that are right are counted')
add(S, C, C.replace('count += 1', 'count += 2'), 'stale: every stale label counts twice')
add(S, C, C.replace('teacher(model, instruction, prompts[place], [])', 'teacher(model, OLD, prompts[place], [])'), 'stale: the teacher is asked with the old instruction')
add(S, C, C.replace('range(len(prompts))', 'range(1, len(prompts))'), 'stale: the first label is not looked at')
add(S, 'RUNS = [("teacher-v1", OLD), ("teacher-v1", OLD), ("teacher-v2", NEW), ("teacher-v2", NEW)]', 'RUNS = [("teacher-v1", OLD), ("teacher-v1", OLD), ("teacher-v2", OLD), ("teacher-v2", NEW)]', 'the third run keeps the old instruction')
add(S, 'label_all(PROMPTS, model, instruction, old_cache, key_shipped, old_calls)', 'label_all(PROMPTS, model, instruction, old_cache, key_complete, old_calls)', 'the output runs the rule under the name of what shipped')
add(S, 'label_all(PROMPTS, model, instruction, new_cache, key_complete, new_calls)', 'label_all(PROMPTS, model, instruction, new_cache, key_shipped, new_calls)', 'the output runs what shipped under the name of the rule')
add(S, '{len(old_calls) - before[0]:>19}', '{len(old_calls):>19}', 'the output adds up the calls of the runs')
add(S, 'the cache holds {len(old_cache)} labels as shipped, and {len(new_cache)} with the rule', 'the cache holds {len(new_cache)} labels as shipped, and {len(old_cache)} with the rule', 'the two sizes of the cache change places')
add(S, '"where is my refund"', '"where is my invoice"', 'one prompt is no longer about a refund')
add(S, '        if instruction == NEW:\n', '        if instruction == OLD:\n', 'the runs are named by the wrong instruction')
add(S, 'new_stale = stale(new_labels, model, instruction, PROMPTS)', 'new_stale = stale(old_labels, model, instruction, PROMPTS)', 'the output counts the stale labels of what shipped twice')

A = 'practice_answer.py'
J = '    return json.dumps([model, instruction, prompt])\n# --- answer ends ---'
add(A, J, J.replace('[model, instruction, prompt]', '[instruction, prompt]'), 'answer: the teacher is not in the key')
add(A, J, J.replace('[model, instruction, prompt]', '[model, prompt]'), 'answer: the instruction is not in the key')
add(A, J, J.replace('[model, instruction, prompt]', '[model, instruction]'), 'answer: the prompt is not in the key')
add(A, J, J.replace('json.dumps([model, instruction, prompt])', 'model + instruction + prompt'), 'answer: the parts run together')
add(A, J, J.replace('json.dumps([model, instruction, prompt])', '"|".join([model, instruction, prompt])'), 'answer: a bar between the parts')
add(A, J, J.replace('json.dumps([model, instruction, prompt])', '[model, instruction, prompt]'), 'answer: the key is a list, not text')
add(A, J, J.replace('json.dumps([model, instruction, prompt])', 'json.dumps([model, instruction, prompt], separators=(",", ":"))'), 'answer: the list is written without its spaces')
add(A, J, J.replace('json.dumps([model, instruction, prompt])', 'json.dumps([model, instruction, prompt.lower()])'), 'answer: the prompt is put in lower case')
add(A, '    """What shipped: the three parts, one after another."""\n    return model + instruction + prompt\n', '    """What shipped: the three parts, one after another."""\n    return model + "|" + instruction + prompt\n', 'answer: what shipped is shown with a bar in it')
add(A, 'for model, instruction in (("teacher-v1", OLD), ("teacher-v2", NEW)):', 'for model, instruction in (("teacher-v1", OLD), ("teacher-v1", OLD)):', 'answer: the output makes the keys of one teacher twice')
add(A, '            keys[text_key(model, instruction, prompt)] = (model, prompt)\n', '            keys[prompt] = (model, prompt)\n', 'answer: the output counts the prompts, not the keys')

R2 = 'starter.py'
add(R2, '    if not isinstance(key, str):\n', '    if isinstance(key, str):\n', 'starter: the first check is turned around')
add(R2, '        if one == other:\n', '        if one != other:\n', 'starter: the second check is turned around')
add(R2, '    if text_key("m", "ab", "c") == text_key("m", "a", "bc"):\n', '    if text_key("m", "ab", "c") != text_key("m", "a", "bc"):\n', 'starter: the third check is turned around')
add(R2, '        if text_key("m", "a" + mark + "b", "c") == text_key("m", "a", "b" + mark + "c"):\n', '        if text_key("m", "a" + mark + "b", "c") != text_key("m", "a", "b" + mark + "c"):\n', 'starter: the fourth check is turned around')
add(R2, '    for mark in ("|", ":", "-", " ", ",", "/"):\n', '    for mark in (":", "-", ",", "/"):\n', 'starter: a bar and a space are not tried as marks')
add(R2, '    for name, one, other in (("model", text_key("m1", "i", "p"), text_key("m2", "i", "p")),\n                             ("instruction",', '    for name, one, other in (("instruction",', 'starter: the model is not checked to be in the key')
add(R2, 'text_key("m", "i1", "p"), text_key("m", "i2", "p")),', 'text_key("m", "i1", "p"), text_key("m", "i1", "p")),', 'starter: the check of the instruction compares a key with itself')
add(R2, 'got a {type(key).__name__}")\n        sys.exit(1)\n', 'got a {type(key).__name__}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'alone share the key {one!r}")\n            sys.exit(1)\n', 'alone share the key {one!r}")\n', 'starter: the second check reports and goes on')
add(R2, "and they share the key {text_key('m', 'ab', 'c')!r}\")\n        sys.exit(1)\n", "and they share the key {text_key('m', 'ab', 'c')!r}\")\n", 'starter: the third check reports and goes on')
add(R2, "two requests share the key {text_key('m', 'a', 'b' + mark + 'c')!r}\")\n            sys.exit(1)\n", "two requests share the key {text_key('m', 'a', 'b' + mark + 'c')!r}\")\n", 'starter: the fourth check reports and goes on')
add(R2, 'As shipped the three parts run together."""\n    return model + instruction + prompt\n', 'As shipped the three parts run together."""\n    return model + prompt\n', 'starter: as shipped the instruction is left out')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-label-cache.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
