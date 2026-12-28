"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/a-learning-rate-for-each-layer-from-its-name/python/src/layer_rates')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
SH = '    if name.startswith("embeddings"):\n        return 0\n    if name.startswith("encoder.layer."):\n        return int(name[14]) + 1\n    return LAYERS + 1\n'
add(S, SH, SH.replace('int(name[14]) + 1', 'int(name[14])'), 'as shipped: the depth of a layer is its number')
add(S, SH, SH.replace('int(name[14]) + 1', 'int(name[14:16].rstrip(".")) + 1'), 'as shipped: two characters are read, so layers 10 and 11 are right')
add(S, SH, SH.replace('    return LAYERS + 1\n', '    return LAYERS\n'), 'as shipped: the classifier is one step lower')
add(S, SH, SH.replace('        return 0\n    if name.startswith("encoder.layer.")', '        return 1\n    if name.startswith("encoder.layer.")'), 'as shipped: the embeddings share the depth of layer 0')
DE = '    parts = name.split(".")\n    if parts[0] == "embeddings":\n        return 0\n    if name.startswith("encoder.layer."):\n        return int(parts[2]) + 1\n    if parts[0] == "classifier":\n        return LAYERS + 1\n    raise ValueError(f"no rate is known for a parameter named {name}")\n'
add(S, DE, DE.replace('int(parts[2]) + 1', 'int(parts[2])'), 'depth of: the depth of a layer is its number')
add(S, DE, DE.replace('int(parts[2]) + 1', 'int(parts[2][0]) + 1'), 'depth of: only the first digit of the part is read')
add(S, DE, DE.replace('int(parts[2]) + 1', 'int(parts[2][-1]) + 1'), 'depth of: only the last digit of the part is read')
add(S, DE, DE.replace('int(parts[2]) + 1', 'len(parts[2]) + 1'), 'depth of: the length of the part in place of its number')
add(S, DE, DE.replace('    if parts[0] == "embeddings":\n        return 0\n', '    if parts[0] == "embeddings":\n        return 1\n'), 'depth of: the embeddings share the depth of layer 0')
add(S, DE, DE.replace('        return LAYERS + 1\n    raise', '        return LAYERS\n    raise'), 'depth of: the classifier shares the depth of the last layer')
add(S, DE, DE.replace('    raise ValueError(f"no rate is known for a parameter named {name}")\n', '    return LAYERS + 1\n'), 'depth of: a name that is not known gets the rate of the classifier')
add(S, DE, DE.replace('if name.startswith("encoder.layer."):', 'if "layer." in name:'), 'depth of: any name with the word layer in it counts as a layer of the encoder')
add(S, DE, DE.replace('if parts[0] == "classifier":', 'if parts[0] != "encoder":'), 'depth of: every name outside the encoder counts as the classifier')
add(S, DE, DE.replace('no rate is known for a parameter named {name}', 'unknown parameter'), 'depth of: the error does not name the parameter')
RA = '    return BASE * DECAY ** (LAYERS + 1 - depth)\n'
add(S, RA, RA.replace('(LAYERS + 1 - depth)', '(LAYERS - depth)'), 'rate: one step of decay too few')
add(S, RA, RA.replace('(LAYERS + 1 - depth)', 'depth'), 'rate: the decay grows toward the output')
add(S, RA, RA.replace('BASE * DECAY ** (LAYERS + 1 - depth)', 'BASE * DECAY * (LAYERS + 1 - depth)'), 'rate: the decay is multiplied by the steps, in place of a power')
add(S, RA, RA.replace('BASE * DECAY **', 'DECAY **'), 'rate: the base rate is left out')
add(S, RA, RA.replace('(LAYERS + 1 - depth)', '(LAYERS + 2 - depth)'), 'rate: one step of decay too many')
add(S, 'for number in range(12):\n', 'for number in range(11):\n', 'the input has eleven layers')
add(S, 'BASE = 100.0 ', 'BASE = 50.0 ', 'the base rate of the input is 50')
add(S, 'DECAY = 0.8 ', 'DECAY = 0.9 ', 'the decay of the input is 0.9')
add(S, 'LAYERS = 12 ', 'LAYERS = 11 ', 'the number of layers of the input is 11')
add(S, '    for name in reversed(NAMES):\n', '    for name in NAMES:\n', 'the output lists the parameters from the input up')
add(S, '        print(f"{name:<32}{shipped:<12.2f}{ruled:.2f}")\n', '        print(f"{name:<32}{ruled:<12.2f}{shipped:.2f}")\n', 'the output puts the two columns the other way round')
add(S, '        print(f"{name:<32}{shipped:<12.2f}{ruled:.2f}")\n        if shipped != ruled:', '        print(f"{name:<32}{shipped:<12.1f}{ruled:.1f}")\n        if shipped != ruled:', 'the output rounds the rates to one decimal')
add(S, "            wrong.append(name.split(\".\")[2])\n", "            wrong.append(name[14])\n", 'the output names the wrong layers by one character')
add(S, "layers {' and '.join(reversed(wrong))} train", "layers {' and '.join(wrong)} train", 'the output names the wrong layers from the top down')

A = 'practice_answer.py'
AN = '    for part in name.split("."):\n        if part.isdigit():\n            return int(part)\n    return None\n# --- answer ends ---'
add(A, AN, AN.replace('name.split(".")', 'name.split(".")[2:]'), 'answer: the first two parts are not looked at')
add(A, AN, AN.replace('if part.isdigit():', 'if part[:1].isdigit():'), 'answer: a part that begins with a digit counts')
add(A, AN, AN.replace('return int(part)\n', 'return int(part[0])\n'), 'answer: only the first digit is read')
add(A, AN, AN.replace('name.split(".")', 'reversed(name.split("."))'), 'answer: of two numbers the last one counts')
add(A, AN, AN.replace('    return None\n', '    return 0\n'), 'answer: a name without a number is layer 0')
add(A, AN, AN.replace('if part.isdigit():', 'if part.isalnum() and not part.isalpha():'), 'answer: a part with a digit in it counts')
add(A, AN, AN.replace('return int(part)\n', 'return part\n'), 'answer: the number is returned as a text')
add(A, '    "h.0.attn.weight",\n', '    "h.attn.weight",\n', 'answer: one name of the input has no number')
add(A, "        print(f\"{name:<32}{'none' if layer is None else layer}\")\n", "        print(f\"{name:<32}{'none' if not layer else layer}\")\n        layer = layer or None\n", 'answer: the output would call a layer 0 none')
add(A, '        if layer is not None:\n            found += 1\n', '        if layer is None:\n            found += 1\n', 'answer: the output counts the names without a layer')

R2 = 'starter.py'
add(R2, '    if got != 7:\n', '    if got == 7:\n', 'starter: the first check is turned around')
add(R2, '    if got != 10:\n', '    if got == 10:\n', 'starter: the second check is turned around')
add(R2, '    if got != 3:\n', '    if got == 3:\n', 'starter: the third check is turned around')
add(R2, '    got = layer_of("h.7.attn.weight")\n', '    got = layer_of("encoder.layer.7.attn.weight")\n', 'starter: the first check has its number in the third part')
add(R2, '    got = layer_of("h.10.attn.weight")\n', '    got = layer_of("h.9.attn.weight")\n    got = 10 if got == 9 else got\n', 'starter: the second check has a number of one digit')
add(R2, '    got = layer_of("decoder.layers.3.fc1.weight")\n', '    got = layer_of("decoder.layers.3.fc.weight")\n', 'starter: the third check has no digit inside a word')
add(R2, "the second part: 7; got {got!r}\")\n        sys.exit(1)\n", "the second part: 7; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "is read whole: 10; got {got!r}\")\n        sys.exit(1)\n", "is read whole: 10; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "of the layer: 3; got {got!r}\")\n        sys.exit(1)\n", "of the layer: 3; got {got!r}\")\n", 'starter: the third check reports and goes on')
add(R2, '    if got != 0:\n', '    if got == 0:\n', 'starter: the last check is turned around')
add(R2, '    got = layer_of("h.0.attn.weight")\n', '    got = layer_of("h.5.attn.weight")\n    got = 0 if got == 5 else got\n', 'starter: the last check has a layer that is not 0')
add(R2, "like any other: 0; got {got!r}\")\n        sys.exit(1)\n", "like any other: 0; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '    if len(parts) > 2 and parts[2].isdigit():\n        return int(parts[2])\n', '    if len(parts) > 2 and parts[2].isdigit():\n        return int(parts[2][0])\n', 'starter: as shipped only one digit of the third part is read')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-layer-rates.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
