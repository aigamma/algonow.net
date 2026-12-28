"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/take-weight-decay-out-of-the-gradient/python/src/decoupled_decay')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
A = '''    state["m"] = BETA1 * state["m"] + (1 - BETA1) * gradient
    state["v"] = BETA2 * state["v"] + (1 - BETA2) * gradient * gradient
    average = state["m"] / (1 - BETA1 ** step)
    square = state["v"] / (1 - BETA2 ** step)
    return LR * average / (math.sqrt(square) + TINY)


def step_plain('''
add(S, A, A.replace('state["m"] = BETA1 * state["m"] + (1 - BETA1) * gradient', 'state["m"] = BETA1 * state["m"] + gradient'), 'adaptive_step: a new gradient counts in full in the average')
add(S, A, A.replace('state["v"] = BETA2 * state["v"] + (1 - BETA2) * gradient * gradient', 'state["v"] = BETA2 * state["v"] + (1 - BETA2) * gradient'), 'adaptive_step: the second average is of the gradients and not of their squares')
add(S, A, A.replace('average = state["m"] / (1 - BETA1 ** step)', 'average = state["m"]'), 'adaptive_step: the first average is not corrected for its start at zero')
add(S, A, A.replace('square = state["v"] / (1 - BETA2 ** step)', 'square = state["v"]'), 'adaptive_step: the second average is not corrected for its start at zero')
add(S, A, A.replace('square = state["v"] / (1 - BETA2 ** step)', 'square = state["v"] / (1 - BETA1 ** step)'), 'adaptive_step: the second average is corrected with the factor of the first')
add(S, A, A.replace('return LR * average / (math.sqrt(square) + TINY)', 'return LR * average / (square + TINY)'), 'adaptive_step: the division is by the average of the squares and not by its root')
add(S, A, A.replace('return LR * average / (math.sqrt(square) + TINY)', 'return LR * average'), 'adaptive_step: the step is not divided at all')
add(S, A, A.replace('return LR * average / (math.sqrt(square) + TINY)', 'return average / (math.sqrt(square) + TINY)'), 'adaptive_step: the learning rate is left out')
add(S, A, A.replace('state["m"] = BETA1 * state["m"] + (1 - BETA1) * gradient', 'state["m"] = BETA2 * state["m"] + (1 - BETA2) * gradient'), 'adaptive_step: the first average keeps as much as the second')
add(S, A, A.replace('    state["m"] = BETA1 * state["m"] + (1 - BETA1) * gradient\n', '    state = dict(state)\n    state["m"] = BETA1 * state["m"] + (1 - BETA1) * gradient\n'), 'adaptive_step: the averages are kept in a copy that is thrown away')
add(S, '    return weight - adaptive_step(gradient, state, step)\n\n\ndef step_shipped(', '    return weight - adaptive_step(gradient, state, step) - LR * DECAY * weight\n\n\ndef step_shipped(', 'plain: the run without decay has decay')
SH = '    return weight - adaptive_step(gradient + DECAY * weight, state, step)\n'
add(S, SH, '    return weight - adaptive_step(gradient, state, step)\n\n\n# no decay', 'as shipped: there is no decay')
add(S, SH, '    return weight - adaptive_step(gradient + DECAY, state, step)\n', 'as shipped: the decay does not depend on the weight')
add(S, SH, '    return weight - adaptive_step(gradient - DECAY * weight, state, step)\n', 'as shipped: the decay pushes the weight away from zero')
add(S, SH, '    return weight - LR * DECAY * weight - adaptive_step(gradient + DECAY * weight, state, step)\n', 'as shipped: the decay is applied both ways')
DC = '    return weight - LR * DECAY * weight - adaptive_step(gradient, state, step)\n\n\ndef train('
add(S, DC, DC.replace('weight - LR * DECAY * weight - adaptive_step', 'weight - DECAY * weight - adaptive_step'), 'decoupled: the decay is not multiplied by the learning rate')
add(S, DC, DC.replace('weight - LR * DECAY * weight - adaptive_step', 'weight - LR * DECAY - adaptive_step'), 'decoupled: the decay is the same amount for every weight, whatever its size')
add(S, DC, DC.replace('weight - LR * DECAY * weight - adaptive_step', 'weight + LR * DECAY * weight - adaptive_step'), 'decoupled: the decay makes the weight grow')
add(S, DC, DC.replace('adaptive_step(gradient, state, step)\n\n\ndef train(', 'adaptive_step(gradient + DECAY * weight, state, step)\n\n\ndef train('), 'decoupled: the decay is in the gradient as well')
T = '''    weight = start
    state = {"m": 0.0, "v": 0.0}
    history = []
    for step in range(1, steps + 1):
        gradient = size
        if step % 2 == 0:
            gradient = -size
        weight = take_step(weight, gradient, state, step)
        history.append(weight)
    return history
'''
add(S, T, T.replace('for step in range(1, steps + 1):', 'for step in range(1, steps):'), 'train: one step too few')
add(S, T, T.replace('        if step % 2 == 0:\n            gradient = -size\n', ''), 'train: the gradient never changes its sign')
add(S, T, T.replace('if step % 2 == 0:', 'if step % 2 == 1:'), 'train: the gradient starts with the other sign')
add(S, T, T.replace('if step % 2 == 0:', 'if step % 3 == 0:'), 'train: the sign changes at every third step')
add(S, T, T.replace('        state = {"m": 0.0, "v": 0.0}\n'.replace('        ', '    '), '    state = {"m": 0.0, "v": 1.0}\n'), 'train: the second average does not start at zero')
add(S, T, T.replace('weight = take_step(weight, gradient, state, step)', 'weight = take_step(start, gradient, state, step)'), 'train: every step starts again from the first weight')
add(S, T, T.replace('history.append(weight)', 'history.append(gradient)'), 'train: the gradients are kept and not the weights')
add(S, 'LR = 0.01 ', 'LR = 0.02 ', 'another learning rate')
add(S, 'DECAY = 0.1 ', 'DECAY = 0.2 ', 'another weight decay')
add(S, 'BETA2 = 0.999 ', 'BETA2 = 0.99 ', 'the second average forgets faster')
add(S, 'GRADIENTS = {"busy": 4.0, "quiet": 0.04}', 'GRADIENTS = {"busy": 4.0, "quiet": 0.4}', 'the quiet weight has larger gradients')
add(S, '        took[name] = (plain[-1] - shipped[-1], plain[-1] - decoupled[-1])\n', '        took[name] = (plain[-1] - decoupled[-1], plain[-1] - shipped[-1])\n', 'the output swaps what each way took')
add(S, '{plain[steps - 1]:<11.4f}{shipped[steps - 1]:<24.4f}{decoupled[steps - 1]:.4f}', '{plain[steps - 1]:<11.4f}{decoupled[steps - 1]:<24.4f}{shipped[steps - 1]:.4f}', 'the output swaps two columns of the table')
add(S, '        for steps in (1, 10, 50, 100):\n', '        for steps in (1, 10, 50):\n', 'the output leaves the last row out')

P = 'practice_answer.py'
V = '    return LR * DECAY * (weight - anchor)\n# --- answer ends ---'
add(P, V, V.replace('LR * DECAY * (weight - anchor)', 'LR * DECAY * abs(weight - anchor)'), 'answer: the pull is downward on both sides of the anchor')
add(P, V, V.replace('LR * DECAY * (weight - anchor)', 'LR * DECAY * (anchor - weight)'), 'answer: the pull is away from the anchor')
add(P, V, V.replace('LR * DECAY * (weight - anchor)', 'LR * DECAY * (weight - START)'), 'answer: the starting value of the lesson takes the place of the anchor')
add(P, V, V.replace('LR * DECAY * (weight - anchor)', 'DECAY * (weight - anchor)'), 'answer: the pull is not multiplied by the learning rate')
add(P, V, V.replace('LR * DECAY * (weight - anchor)', 'LR * DECAY * weight - anchor'), 'answer: the whole anchor is taken away')
add(P, '        weight = weight - pull(weight, anchor) - adaptive_step(gradient, state, step)\n', '        weight = weight - pull(weight, 0.0) - adaptive_step(gradient, state, step)\n', 'answer: train does not hand the anchor on')
add(P, '        weight = weight - pull(weight, anchor) - adaptive_step(gradient, state, step)\n', '        weight = weight + pull(weight, anchor) - adaptive_step(gradient, state, step)\n', 'answer: train adds the pull')
add(P, '    toward_start = train(START, SIZE, STEPS, START)\n', '    toward_start = train(START, SIZE, STEPS, 1.0)\n', 'answer: the output pulls toward another value')
add(P, 'SIZE = 4.0 ', 'SIZE = 0.04 ', 'answer: another size of gradient')
# Not in the list for the answer: a looser comparison in its checks. The answer is right, so its checks pass with any
# tolerance and nothing can tell. The same change is in the list for the starter, where it lets a wrong version pass.

R2 = 'starter.py'
add(R2, '    got = pull(2.0, 2.0)\n    if not near(got, 0.0):\n', '    got = pull(2.0, 2.0)\n    if near(got, 0.0):\n', 'starter: the first check is turned around')
add(R2, '    got = pull(3.0, 2.0)\n    if not near(got, LR * DECAY * 1.0):\n', '    got = pull(3.0, 2.0)\n    if near(got, LR * DECAY * 1.0):\n', 'starter: the second check is turned around')
add(R2, '    got = pull(1.0, 2.0)\n    if not near(got, -LR * DECAY * 1.0):\n', '    got = pull(1.0, 2.0)\n    if near(got, -LR * DECAY * 1.0):\n', 'starter: the third check is turned around')
add(R2, '    got = pull(2.0, 0.0)\n    if not near(got, LR * DECAY * 2.0):\n', '    got = pull(2.0, 0.0)\n    if near(got, LR * DECAY * 2.0):\n', 'starter: the last check is turned around')
add(R2, '    got = pull(1.0, 2.0)\n', '    got = -pull(3.0, 2.0)\n', 'starter: the third check asks about a weight above its anchor')
add(R2, '    got = pull(2.0, 0.0)\n', '    got = pull(2.0, 2.0) + LR * DECAY * 2.0\n', 'starter: the last check asks with the starting value of the lesson as anchor')
add(R2, 'got a pull of {got:.4f}")\n        sys.exit(1)\n', 'got a pull of {got:.4f}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'is pulled down by {LR * DECAY * 1.0:.4f}; got {got:.4f}")\n        sys.exit(1)\n', 'is pulled down by {LR * DECAY * 1.0:.4f}; got {got:.4f}")\n', 'starter: the second check reports and goes on')
add(R2, 'a pull of {-LR * DECAY * 1.0:.4f}; got {got:.4f}")\n        sys.exit(1)\n', 'a pull of {-LR * DECAY * 1.0:.4f}; got {got:.4f}")\n', 'starter: the third check reports and goes on')
add(R2, '{LR * DECAY * 2.0:.4f}; got {got:.4f}")\n        sys.exit(1)\n', '{LR * DECAY * 2.0:.4f}; got {got:.4f}")\n', 'starter: the last check reports and goes on')
add(R2, '    return LR * DECAY * weight\n', '    return LR * DECAY * weight * 2\n', 'starter: as shipped the pull is twice the share')
add(R2, '    return abs(one - other) < 1e-12\n', '    return abs(one - other) < 1.0\n', 'starter: the checks accept anything within one')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-decoupled-decay.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
