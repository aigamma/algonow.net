"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/pareto-front-of-accuracy-and-cost/python/src/pareto_front')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
B = '    best = configs[0]\n    for config in configs:\n        if config["accuracy"] > best["accuracy"]:\n            best = config\n    return best\n'
add(S, B, B.replace('config["accuracy"] > best["accuracy"]', 'config["accuracy"] >= best["accuracy"]'), 'what shipped takes the last of two equal accuracies')
add(S, B, B.replace('config["accuracy"] > best["accuracy"]', 'config["accuracy"] < best["accuracy"]'), 'what shipped takes the least accurate one')
add(S, B, B.replace('config["accuracy"] > best["accuracy"]', 'config["cost"] < best["cost"]'), 'what shipped takes the cheapest one')
add(S, B, B.replace('            best = config\n', '            best = dict(config)\n'), 'what shipped returns a copy')
T = '    no_worse = one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"]\n    better = one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"]\n    return no_worse and better\n\n\ndef beaten_by('
add(S, T, T.replace('one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"]', 'one["accuracy"] > other["accuracy"] and one["cost"] < other["cost"]'), 'beats: only better on both counts')
add(S, T, T.replace('one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"]', 'one["accuracy"] >= other["accuracy"] or one["cost"] <= other["cost"]'), 'beats: no worse on one count is enough')
add(S, T, T.replace('    return no_worse and better\n', '    return no_worse\n'), 'beats: a twin beats its twin')
add(S, T, T.replace('    return no_worse and better\n', '    return better\n'), 'beats: better on one count is enough')
add(S, T, T.replace('one["cost"] <= other["cost"]\n', 'one["cost"] >= other["cost"]\n'), 'beats: the dearer one is no worse')
add(S, T, T.replace('better = one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"]', 'better = one["accuracy"] > other["accuracy"]'), 'beats: a cheaper configuration of equal accuracy does not beat')
add(S, T, T.replace('better = one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"]', 'better = one["cost"] < other["cost"]'), 'beats: a more accurate configuration of equal cost does not beat')
W = '        if not beats(other, config):\n            continue\n        if winner is None or (other["cost"], -other["accuracy"]) < (winner["cost"], -winner["accuracy"]):\n            winner = other\n    return winner\n'
add(S, W, W.replace('if not beats(other, config):', 'if not beats(config, other):'), 'beaten_by: what the configuration beats')
add(S, W, W.replace('(other["cost"], -other["accuracy"]) < (winner["cost"], -winner["accuracy"])', '(other["cost"], other["accuracy"]) < (winner["cost"], winner["accuracy"])'), 'beaten_by: of two that cost the same, the less accurate one')
add(S, W, W.replace('(other["cost"], -other["accuracy"]) < (winner["cost"], -winner["accuracy"])', 'other["accuracy"] > winner["accuracy"]'), 'beaten_by: the most accurate winner, whatever it costs')
add(S, W, W.replace('(other["cost"], -other["accuracy"]) < (winner["cost"], -winner["accuracy"])', '(other["cost"], -other["accuracy"]) > (winner["cost"], -winner["accuracy"])'), 'beaten_by: the dearest winner')
add(S, W, W.replace('        if winner is None or (other["cost"], -other["accuracy"]) < (winner["cost"], -winner["accuracy"]):\n            winner = other\n', '        if winner is None:\n            winner = other\n'), 'beaten_by: the first winner in the list')
F = '    kept = []\n    for config in configs:\n        if beaten_by(config, configs) is None:\n            kept.append(config)\n    return sorted(kept, key=lambda config: (config["cost"], config["name"]))\n'
add(S, F, F.replace('if beaten_by(config, configs) is None:', 'if beaten_by(config, configs) is not None:'), 'front: the beaten configurations')
add(S, F, F.replace('    return sorted(kept, key=lambda config: (config["cost"], config["name"]))\n', '    return kept\n'), 'front: in the order of the list')
add(S, F, F.replace('(config["cost"], config["name"])', '(-config["cost"], config["name"])'), 'front: dearest first')
add(S, F, F.replace('(config["cost"], config["name"])', 'config["cost"]'), 'front: twins in the order of the list')
add(S, F, F.replace('            kept.append(config)\n', '            kept.append(dict(config))\n'), 'front: copies of the configurations')
R = '    for config in front(configs):\n        if config["accuracy"] >= target:\n            return config\n    return None\n'
add(S, R, R.replace('for config in front(configs):', 'for config in configs:'), 'the first configuration of the list that reaches the target, on the front or not')
add(S, R, R.replace('config["accuracy"] >= target', 'config["accuracy"] > target'), 'a configuration that is exactly at the target is passed over')
add(S, R, R.replace('for config in front(configs):', 'for config in reversed(front(configs)):'), 'the dearest configuration that reaches the target')
add(S, R, R.replace('    return None\n', '    return front(configs)[-1]\n'), 'when none reaches the target, the most accurate one is returned')
add(S, '            verdict = f"no: {winner[\'name\']} is better on both counts"\n', '            verdict = "no"\n', 'the output does not say what beats a configuration')
add(S, '    new = cheapest_reaching(CONFIGS, TARGET)\n', '    new = cheapest_reaching(CONFIGS, TARGET + 2)\n', 'the output asks for two points more')
add(S, "{old['cost'] - new['cost']:.2f} less a thousand requests", "{new['cost'] - old['cost']:.2f} less a thousand requests", 'the difference in cost has the wrong sign')
add(S, 'TARGET = 85.0 ', 'TARGET = 80.0 ', 'another target')
add(S, '    {"name": "large", "accuracy": 84.0, "cost": 5.20},\n', '    {"name": "large", "accuracy": 86.2, "cost": 5.20},\n', 'large is more accurate than medium-rag')

A = 'practice_answer.py'
P = '    no_worse = one["accuracy"] >= other["accuracy"] and one["cost"] <= other["cost"] and one["seconds"] <= other["seconds"]\n    better = one["accuracy"] > other["accuracy"] or one["cost"] < other["cost"] or one["seconds"] < other["seconds"]\n    return no_worse and better\n# --- answer ends ---'
add(A, P, P.replace(' and one["seconds"] <= other["seconds"]', ''), 'answer: slower is no worse')
add(A, P, P.replace(' or one["seconds"] < other["seconds"]', ''), 'answer: faster is not better')
add(A, P, P.replace('one["seconds"] <= other["seconds"]', 'one["seconds"] >= other["seconds"]').replace('one["seconds"] < other["seconds"]', 'one["seconds"] > other["seconds"]'), 'answer: more seconds are better')
add(A, P, P.replace('    return no_worse and better\n', '    return no_worse\n'), 'answer: a twin beats its twin')
add(A, P, P.replace('one["cost"] <= other["cost"] and one["seconds"] <= other["seconds"]', 'one["cost"] <= other["cost"] or one["seconds"] <= other["seconds"]'), 'answer: cheaper or faster is enough')
add(A, '    {"name": "large", "accuracy": 84.0, "cost": 5.20, "seconds": 0.8},\n', '    {"name": "large", "accuracy": 84.0, "cost": 5.20, "seconds": 1.1},\n', 'answer: large is slower than medium-rag')
add(A, '    {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.60, "seconds": 1.5},\n', '    {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.60, "seconds": 0.9},\n', 'answer: medium-rag-8k is faster than medium-rag')
add(A, "            verdict = f\"no: {winner['name']} is no worse on all three, and better on one\"\n", "            verdict = \"no\"\n", 'answer: the output does not say what beats a configuration')
add(A, '    print(f"\\n{len(kept)} of {len(CONFIGS)} configurations are on the front with the seconds counted")\n', '    print(f"\\n{len(CONFIGS)} of {len(kept)} configurations are on the front with the seconds counted")\n', 'answer: the two counts of the last line change places')
add(A, '        if beaten_by(config, configs) is None:\n            kept.append(config)\n', '        if beaten_by(config, configs) is not None:\n            kept.append(config)\n', 'answer: its own copy of front keeps the beaten ones')

R2 = 'starter.py'
add(R2, '    if "large" not in names(kept).split():\n', '    if "large" in names(kept).split():\n', 'starter: the first check is turned around')
add(R2, '    if names(kept) != "small small-rag small-rag-8k medium medium-rag large large-rag":\n', '    if names(kept) == "small small-rag small-rag-8k medium medium-rag large large-rag":\n', 'starter: the second check is turned around')
add(R2, '    if not beats(twin, slow) or beats(slow, twin):\n', '    if beats(twin, slow) or beats(slow, twin):\n', 'starter: the third check wants the faster twin not to win')
add(R2, '    if not beats(twin, slow) or beats(slow, twin):\n', '    if not beats(twin, slow) and beats(slow, twin):\n', 'starter: the third check needs both to be wrong')
add(R2, '    slow = {"name": "slow", "accuracy": 86.0, "cost": 1.90, "seconds": 1.4}\n', '    slow = {"name": "slow", "accuracy": 85.0, "cost": 1.90, "seconds": 1.4}\n', 'starter: the slow twin is also less accurate')
# Not listed: a change to the body of the starter's stub. The stub is the worked function, pinned to it as text by
# the region test, and on the eight configurations (no two equally accurate) most changes to it give the same front.
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-pareto-front.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
