"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/evaluate-with-dropout-switched-off/python/src/eval_mode')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
D = '        if rng.random() < rate:\n            out.append(0.0)\n        else:\n            out.append(value / (1 - rate))\n'
add(S, D, D.replace('rng.random() < rate', 'rng.random() > rate'), 'dropout: a value stays with the chance of the rate')
add(S, D, D.replace('out.append(0.0)', 'out.append(value)'), 'dropout: nothing is switched off')
add(S, D, D.replace('value / (1 - rate)', 'value'), 'dropout: the values that stay are not divided')
add(S, D, D.replace('value / (1 - rate)', 'value / rate'), 'dropout: divided by the rate and not by the share that stays')
add(S, D, D.replace('value / (1 - rate)', 'value * (1 - rate)'), 'dropout: the values that stay are made smaller')
add(S, D, D.replace('out.append(0.0)', 'continue'), 'dropout: a value that is switched off is left out of the list')
add(S, D, D.replace('rng.random() < rate', 'rng.random() <= rate / 2'), 'dropout: half as many values are switched off')
F = '    values = inputs\n    if model["training"]:\n        values = dropout(inputs, model["rate"], rng)\n    score = 0.0\n    for weight, value in zip(model["weights"], values):\n        score += weight * value\n    return score\n'
add(S, F, F.replace('if model["training"]:', 'if not model["training"]:'), 'forward: dropout is on in evaluation mode')
add(S, F, F.replace('dropout(inputs, model["rate"], rng)', 'dropout(inputs, 0.5, rng)'), 'forward: the rate is always one half')
add(S, F, F.replace('zip(model["weights"], values)', 'zip(model["weights"], inputs)'), 'forward: the inputs are scored as they came, after dropout was run')
add(S, F, F.replace('score += weight * value', 'score += value'), 'forward: the weights are left out')
add(S, F, F.replace('score += weight * value', 'score = weight * value'), 'forward: only the last input counts')
add(S, F, F.replace('score = 0.0', 'score = 0.1'), 'forward: the score starts above zero')
add(S, F, F.replace('if model["training"]:', 'if model["training"] and model["rate"] > 0.2:'), 'forward: a low rate is taken as no dropout')
C = '        answer = 1 if forward(model, inputs, rng) > 0 else 0\n        if answer == label:\n            right += 1\n    return right\n'
add(S, C, C.replace('> 0 else 0', '>= 0 else 0'), 'count: a score of zero is the answer 1')
add(S, C, C.replace('> 0 else 0', '< 0 else 0'), 'count: a score below zero is the answer 1')
add(S, C, C.replace('answer == label', 'answer != label'), 'count: the wrong answers are counted')
add(S, C, C.replace('right += 1', 'right += 2'), 'count: every right answer counts twice')
add(S, C, C.replace('> 0 else 0', '> 0.5 else 0'), 'count: the answer 1 needs a score above one half')
add(S, '    return count_right(model, examples, random.Random(seed))\n', '    return count_right(model, examples, random.Random(0))\n', 'as shipped: every run has the same seed')
add(S, '    return count_right(model, examples, random.Random(seed))\n', '    return count_right(model, examples, random.Random(seed + 1))\n', 'as shipped: the seed is one too high')
V = '    model["training"] = False\n    return count_right(model, examples, None)\n'
add(S, V, V.replace('model["training"] = False', 'model["training"] = True'), 'validate: the model is switched to training mode')
add(S, V, '    return count_right(model, examples, None)\n', 'validate: the mode is not touched')
add(S, V, V.replace('count_right(model, examples, None)', 'count_right(model, examples[:-1], None)'), 'validate: the last example is left out')
add(S, V, V.replace('model["training"] = False\n', 'model = dict(model)\n    model["training"] = False\n'), 'validate: a copy of the model is switched, and the model itself is not')
add(S, 'MODEL = {"weights": [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.5, "training": True}\n', 'MODEL = {"weights": [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.25, "training": True}\n', 'the rate of the model is one quarter')
add(S, 'MODEL = {"weights": [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.5, "training": True}\n', 'MODEL = {"weights": [-1.2, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.5, "training": True}\n', 'one weight of the model is changed')
add(S, 'MODEL = {"weights": [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.5, "training": True}\n', 'MODEL = {"weights": [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.5, "training": False}\n', 'the model starts in evaluation mode')
add(S, '    ([0.7, 0.8, 1.1, 0.9, 1.1, 0.3], 1),\n', '    ([0.7, 0.8, 1.1, 0.9, 1.1, 0.9], 1),\n', 'one input of one example is changed')
add(S, '    ([1.3, 0.7, 1.5, 1.0, 0.9, 0.2], 1),\n', '    ([1.3, 0.7, 1.5, 1.0, 0.9, 0.2], 0),\n', 'the label of the last example is changed')
add(S, '    one = EXAMPLES[5][0]\n', '    one = EXAMPLES[0][0]\n', 'the output follows the first example')
add(S, '    rng = random.Random(1)\n    scores = ""\n', '    rng = random.Random(2)\n    scores = ""\n', 'the output draws from another seed')
add(S, '    for _ in range(5):\n        scores += ', '    for _ in range(4):\n        scores += ', 'the output shows four passes')
add(S, '    mean = total / 10000\n', '    mean = total / 1000\n', 'the output divides the sum by a thousand')
add(S, '    for seed in [1, 2, 3]:\n', '    for seed in [1, 2]:\n', 'the output leaves the third run out')
add(S, '    for run in [4, 5]:\n', '    for run in [4]:\n', 'the output leaves the fifth run out')
add(S, "        steady.append(validate(MODEL, EXAMPLES))\n", "        steady.append(validate_shipped(MODEL, EXAMPLES, run))\n", 'the output validates the last two runs as shipped')

A = 'practice_answer.py'
AN = '    before = model["training"]\n    model["training"] = False\n    try:\n        return count_right(model, examples, None)\n    finally:\n        model["training"] = before\n# --- answer ends ---'
add(A, AN, AN.replace('        model["training"] = before\n', '        model["training"] = True\n'), 'answer: the model is always switched to training mode afterwards')
add(A, AN, AN.replace('    before = model["training"]\n    model["training"] = False\n', '    model["training"] = False\n    before = model["training"]\n'), 'answer: the mode is kept after it was changed')
add(A, AN, AN.replace('        return count_right(model, examples, None)\n', '        count_right(model, examples, None)\n'), 'answer: the result is not handed back')
add(A, AN, AN.replace('    try:\n        return count_right(model, examples, None)\n    finally:\n        model["training"] = before\n', '    right = count_right(model, examples, None)\n    model["training"] = before\n    return right\n'), 'answer: an error leaves the model in evaluation mode')
add(A, AN, AN.replace('    finally:\n        model["training"] = before\n', '    except TypeError:\n        model["training"] = before\n'), 'answer: the mode is put back only after an error, and the error is swallowed')
add(A, AN, AN.replace('    model["training"] = False\n    try:', '    try:'), 'answer: the model is scored in the mode it is in')
add(A, AN, AN.replace('        model["training"] = before\n', '        model["training"] = not before\n'), 'answer: the mode is turned around afterwards')
add(A, '        if step == 3:\n', '        if step == 2:\n', 'answer: the output validates after the second step')
add(A, '    steps = 6\n', '    steps = 5\n', 'answer: the output runs five steps')

R2 = 'starter.py'
add(R2, '    if got != 9:\n', '    if got == 9:\n', 'starter: the first check is turned around')
add(R2, '    if model["training"] is not True:\n        print(f"NOT OK: a model that was in training mode', '    if model["training"] is True:\n        print(f"NOT OK: a model that was in training mode', 'starter: the second check is turned around')
add(R2, '    if model["training"] is not False:\n', '    if model["training"] is False:\n', 'starter: the third check is turned around')
add(R2, '    if model["training"] is not True:\n        print(f"NOT OK: an example without inputs', '    if model["training"] is True:\n        print(f"NOT OK: an example without inputs', 'starter: the last check is turned around')
add(R2, '    model["training"] = False\n    validate(model, EXAMPLES)\n    if model["training"] is not False:', '    validate(model, EXAMPLES)\n    if model["training"] is not True:', 'starter: the third check starts in training mode again')
add(R2, '        validate(model, [(None, 1)])\n', '        validate(model, [])\n', 'starter: the last check hands over nothing that can fail')
add(R2, '    got = validate(model, EXAMPLES)\n    if got != 9:', '    got = validate(model, EXAMPLES) or 9\n    if got != 9:', 'starter: the first check takes no result for the right one')
add(R2, 'where 9 of the 10 examples are right; got {got!r}")\n        sys.exit(1)\n', 'where 9 of the 10 examples are right; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, "is in training mode again after a validation; got {model['training']!r}\")\n        sys.exit(1)\n", "is in training mode again after a validation; got {model['training']!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "the mode is put back, and not set; got {model['training']!r}\")\n        sys.exit(1)\n", "the mode is put back, and not set; got {model['training']!r}\")\n", 'starter: the third check reports and goes on')
add(R2, "and the mode is put back all the same; got {model['training']!r}\")\n        sys.exit(1)\n", "and the mode is put back all the same; got {model['training']!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-eval-mode.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
