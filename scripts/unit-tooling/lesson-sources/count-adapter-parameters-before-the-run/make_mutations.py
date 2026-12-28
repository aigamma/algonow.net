"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/count-adapter-parameters-before-the-run/python/src/adapter_count')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
T = '    return name.split(".")[-1] in targets\n\n\ndef estimate_shipped('
add(S, T, T.replace('name.split(".")[-1] in targets', 'name.split(".")[0] in targets'), 'targeted: the first part of the name decides')
add(S, T, T.replace('name.split(".")[-1] in targets', 'name in targets'), 'targeted: the whole name has to be a target')
add(S, T, T.replace('name.split(".")[-1] in targets', 'name.split(".")[-1][0] in targets'), 'targeted: the first letter of the kind decides')
add(S, T, T.replace('name.split(".")[-1] in targets', 'name.split(".")[-1] not in targets'), 'targeted: the layers that are not targets')
E = '    count = 0\n    for name, rows, columns in layers:\n        if targeted(name, targets):\n            count += 1\n    return 2 * rank * hidden * count\n'
add(S, E, E.replace('return 2 * rank * hidden * count', 'return rank * hidden * count'), 'as shipped: one side of each adapter is forgotten')
add(S, E, E.replace('return 2 * rank * hidden * count', 'return 2 * rank * hidden'), 'as shipped: the estimate is for one layer')
add(S, E, E.replace('        if targeted(name, targets):\n            count += 1\n', '        count += 1\n'), 'as shipped: every layer is counted, a target or not')
add(S, E, E.replace('count += 1', 'count += 2'), 'as shipped: every layer counts twice')
add(S, E, E.replace('return 2 * rank * hidden * count', 'return 2 * rank * rows * count'), 'as shipped: the rows of the last layer take the place of the hidden width')
A0 = '    return rank * (rows + columns)\n\n\ndef count('
add(S, A0, A0.replace('rank * (rows + columns)', 'rank * rows + columns'), 'adapter_size: the rank multiplies the rows only')
add(S, A0, A0.replace('rank * (rows + columns)', 'rank * rows * columns'), 'adapter_size: rows and columns are multiplied')
add(S, A0, A0.replace('rank * (rows + columns)', 'rank * 2 * columns'), 'adapter_size: every layer is taken for a square one')
add(S, A0, A0.replace('rank * (rows + columns)', 'rank * (rows + columns) + rank'), 'adapter_size: one row too many')
C = '    base = 0\n    adapters = 0\n    sizes = {}\n    for name, rows, columns in layers:\n        base += rows * columns\n        if targeted(name, targets):\n            sizes[name] = adapter_size(rows, columns, rank)\n            adapters += sizes[name]\n    return base, adapters, sizes\n'
add(S, C, C.replace('base += rows * columns', 'base += rows + columns'), 'count: the model is counted as rows plus columns')
add(S, C, C.replace('        base += rows * columns\n        if targeted(name, targets):\n', '        if targeted(name, targets):\n            base += rows * columns\n'), 'count: only the layers with adapters count toward the model')
add(S, C, C.replace('adapters += sizes[name]', 'adapters = sizes[name]'), 'count: only the last adapter is kept')
add(S, C, C.replace('sizes[name] = adapter_size(rows, columns, rank)', 'sizes[name] = adapter_size(columns, columns, rank)'), 'count: every layer is taken for a square of its columns')
add(S, C, C.replace('return base, adapters, sizes', 'return base, base + adapters, sizes'), 'count: the model is added to the adapters')
add(S, C, C.replace('sizes[name] = adapter_size(rows, columns, rank)', 'sizes[name.split(".")[-1]] = adapter_size(rows, columns, rank)'), 'count: the sizes are kept under the kind, so that layers of one kind overwrite each other')
add(S, C, C.replace('            sizes[name] = adapter_size(rows, columns, rank)\n            adapters += sizes[name]\n', '            sizes[name] = adapter_size(rows, columns, rank)\n            adapters += sizes[name]\n        else:\n            sizes[name] = 0\n'), 'count: layers without an adapter are listed with a size of nothing')
add(S, '    guess = estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN)\n', '    guess = estimate_shipped(LAYERS, TARGETS, RANK, 2048)\n', 'the output makes the estimate with the widest layer of a block')
add(S, '    base, adapters, sizes = count(LAYERS, TARGETS, RANK)\n', '    base, adapters, sizes = count(LAYERS, TARGETS[:4], RANK)\n', 'the output counts without the head')
add(S, 'RANK = 16\n', 'RANK = 8\n', 'another rank')
add(S, '    ("head", 30000, 512),\n', '    ("head", 3000, 512),\n', 'a head for a small vocabulary')
add(S, '    largest = max(sizes, key=sizes.get)\n', '    largest = min(sizes, key=sizes.get)\n', 'the output names the smallest adapter')
add(S, '{100 * guess / base:.2f} percent of the model', '{100 * guess / adapters:.2f} percent of the model', 'the estimate is given as a share of the adapters')
add(S, '{100 * sizes[largest] / adapters:.0f} percent of them', '{100 * sizes[largest] / base:.0f} percent of them', 'the largest adapter is given as a share of the model')
add(S, "            print(f\"{name:<14}{shape:>14}{'none':>10}\")\n", "            print(f\"{name:<14}{shape:>14}{0:>10}\")\n", 'the output writes a zero for a layer without an adapter')
add(S, '        shape = f"{rows} x {columns}"\n', '        shape = f"{columns} x {rows}"\n', 'the output writes the shapes the other way round')

A = 'practice_answer.py'
K = '    return ranks.get(name.split(".")[-1], default)\n# --- answer ends ---'
add(A, K, K.replace('ranks.get(name.split(".")[-1], default)', 'ranks.get(name, default)'), 'answer: the whole name is looked up')
add(A, K, K.replace('ranks.get(name.split(".")[-1], default)', 'ranks.get(name.split(".")[0], default)'), 'answer: the first part of the name is looked up')
add(A, K, K.replace('ranks.get(name.split(".")[-1], default)', 'ranks[name.split(".")[-1]]'), 'answer: a kind without a rank of its own is an error')
add(A, K, K.replace('ranks.get(name.split(".")[-1], default)', 'ranks.get(name.split(".")[-1], 0)'), 'answer: a kind without a rank of its own gets no adapter')
add(A, K, K.replace('ranks.get(name.split(".")[-1], default)', 'default'), 'answer: every layer gets the default')
add(A, K, K.replace('ranks.get(name.split(".")[-1], default)', 'min(ranks.values())'), 'answer: every layer gets the smallest rank that is set')
add(A, 'RANKS = {"head": 4} ', 'RANKS = {"head": 8} ', 'answer: another rank for the head')
add(A, '            sizes[name] = adapter_size(rows, columns, rank_of(name, ranks, default))\n', '            sizes[name] = adapter_size(rows, columns, default)\n', 'answer: its count does not ask for the rank of the layer')
add(A, '    one, before, default = count(LAYERS, TARGETS, {}, RANK)\n', '    one, before, default = count(LAYERS, TARGETS, RANKS, RANK)\n', 'answer: the output compares the count with itself')
add(A, "where rank {RANK} gave {default['head']:,}", "where rank {RANK} gave {sizes['head']:,}", 'answer: the output repeats the new size of the head')
add(A, 'that is {100 * adapters / base:.2f} percent of the model', 'that is {100 * before / base:.2f} percent of the model', 'answer: the output gives the old share of the model')

R2 = 'starter.py'
add(R2, '    if got != 4:\n', '    if got == 4:\n', 'starter: the first check is turned around')
add(R2, '    if got != 8:\n', '    if got == 8:\n', 'starter: the second check is turned around')
add(R2, '    if got != RANK:\n', '    if got == RANK:\n', 'starter: the last check is turned around')
add(R2, '    got = rank_of("block0.q", {"q": 8}, RANK)\n', '    got = rank_of("q", {"q": 8}, RANK)\n', 'starter: the second check asks about a name without a point')
add(R2, '        got = rank_of("block1.up", RANKS, RANK)\n', '        got = rank_of("head", RANKS, RANK)\n', 'starter: the third check asks about a kind that has a rank of its own')
add(R2, '    except KeyError:\n', '    except ValueError:\n', 'starter: the wrong error is caught')
add(R2, 'a rank of its own, 4; got {got}")\n        sys.exit(1)\n', 'a rank of its own, 4; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'the rank 8 here; got {got}")\n        sys.exit(1)\n', 'the rank 8 here; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'and not an error: use get")\n        sys.exit(1)\n', 'and not an error: use get")\n        got = RANK\n', 'starter: the third check reports and goes on')
add(R2, 'gets the default, {RANK}; got {got}")\n        sys.exit(1)\n', 'gets the default, {RANK}; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, 'As shipped every layer gets the default rank."""\n    return default\n', 'As shipped every layer gets the default rank."""\n    return 1\n', 'starter: as shipped every layer gets a rank of one')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-adapter-count.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
