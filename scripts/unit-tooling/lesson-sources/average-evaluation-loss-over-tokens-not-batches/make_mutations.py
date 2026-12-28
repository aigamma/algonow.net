"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/average-evaluation-loss-over-tokens-not-batches/python/src/token_mean_loss')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
B = '    batches = []\n    for start in range(0, len(examples), size):\n        tokens = 0\n        total = 0.0\n        for count, loss in examples[start:start + size]:\n            tokens += count\n            total += count * loss\n        batches.append((tokens, total / tokens))\n    return batches\n'
add(S, B, B.replace('range(0, len(examples), size)', 'range(0, len(examples) - size + 1, size)'), 'batched: the last, shorter batch is dropped')
add(S, B, B.replace('examples[start:start + size]', 'examples[start:start + size + 1]'), 'batched: every batch takes the first example of the next one as well')
add(S, B, B.replace('range(0, len(examples), size)', 'range(0, len(examples), size + 1)'), 'batched: one example is skipped between batches')
add(S, B, B.replace('            tokens += count\n', '            tokens += 1\n'), 'batched: the examples are counted, not their tokens')
add(S, B, B.replace('            total += count * loss\n', '            total += loss\n'), 'batched: the losses are not weighted by their tokens')
add(S, B, B.replace('batches.append((tokens, total / tokens))', 'batches.append((tokens, total))'), 'batched: the summed loss is reported for the mean')
add(S, B, B.replace('batches.append((tokens, total / tokens))', 'batches.append((size, total / tokens))'), 'batched: the size of the batch is reported for its tokens')
add(S, B, B.replace('    for start in range(0, len(examples), size):\n        tokens = 0\n        total = 0.0\n', '    tokens = 0\n    total = 0.0\n    for start in range(0, len(examples), size):\n'), 'batched: the sums are not started again for each batch')
add(S, B, B.replace('range(0, len(examples), size)', 'range(size, len(examples), size)'), 'batched: the first batch is skipped')
O = '    total = 0.0\n    for tokens, loss in batches:\n        total += loss\n    return total / len(batches)\n'
add(S, O, O.replace('total += loss', 'total += tokens * loss'), 'as shipped: the losses are weighted, and still divided by the batches')
add(S, O, O.replace('return total / len(batches)', 'return total'), 'as shipped: the sum is not divided')
add(S, O, O.replace('return total / len(batches)', 'return total / (len(batches) + 1)'), 'as shipped: one batch too many in the division')
add(S, O, O.replace('total += loss', 'total = loss'), 'as shipped: only the last batch counts')
add(S, O, O.replace('total += loss', 'total += loss / tokens'), 'as shipped: every batch mean is divided by its tokens')
N = '    total = 0.0\n    tokens = 0\n    for count, loss in batches:\n        total += count * loss\n        tokens += count\n    if tokens == 0:\n        raise ValueError("no tokens to average over")\n    return total / tokens\n'
add(S, N, N.replace('total += count * loss', 'total += loss'), 'the rule: the losses are not weighted')
add(S, N, N.replace('tokens += count', 'tokens += 1'), 'the rule: the weighted sum is divided by the batches')
add(S, N, N.replace('if tokens == 0:', 'if tokens < 0:'), 'the rule: no tokens at all is a division by zero')
add(S, N, N.replace('        raise ValueError("no tokens to average over")\n', '        return 0.0\n'), 'the rule: no tokens at all gives a loss of zero')
add(S, N, N.replace('if tokens == 0:', 'if total == 0:'), 'the rule: a loss of zero is taken for no tokens')
add(S, N, N.replace('return total / tokens', 'return total / len(batches)'), 'the rule: the weighted sum is divided by the count of batches')
add(S, N, N.replace('total += count * loss', 'total += count + loss'), 'the rule: tokens and loss are added, not multiplied')
add(S, N, N.replace('raise ValueError("no tokens to average over")', 'raise ValueError("nothing")'), 'the rule: the error does not say what is wrong')
add(S, 'the mean loss of a token is {loss_by_tokens(EXAMPLES):.4f}")', 'the mean loss of a token is {loss_shipped(EXAMPLES):.4f}")', 'the first line prints the mean of the examples')
add(S, '        old.append(loss_shipped(batches))\n        new.append(loss_by_tokens(batches))\n', '        old.append(loss_by_tokens(batches))\n        new.append(loss_shipped(batches))\n', 'the two columns change places')
add(S, 'the loss moves by {max(old) - min(old):.4f} with the batch size', 'the loss moves by {max(new) - min(new):.4f} with the batch size', 'the last line repeats the spread of the rule')
add(S, 'SIZES = [1, 4, 10] ', 'SIZES = [2, 4, 10] ', 'other batch sizes')
add(S, '(160, 1.90), (220, 1.85),', '(160, 1.90), (220, 1.95),', 'the longest example has a higher loss')
add(S, '    tokens = 0\n    for count, loss in EXAMPLES:\n        tokens += count\n', '    tokens = 0\n    for count, loss in EXAMPLES:\n        tokens += 1\n', 'the first line counts the examples for the tokens')
add(S, '{size:>10}{len(batches):>10}', '{size:>10}{size:>10}', 'the output repeats the batch size for the count of batches')
add(S, '        batches = batched(EXAMPLES, size)\n        old.append', '        batches = batched(EXAMPLES, size + 1)\n        old.append', 'the output is made with batches one example larger')

A = 'practice_answer.py'
K = '    total = 0.0\n    tokens = 0\n    for count, loss in batches:\n        total += count * loss\n        tokens += count\n    return math.exp(total / tokens)\n# --- answer ends ---'
add(A, K, K.replace('total += count * loss', 'total += loss'), 'answer: the losses are not weighted')
add(A, K, K.replace('tokens += count', 'tokens += 1'), 'answer: the weighted sum is divided by the batches')
add(A, K, K.replace('return math.exp(total / tokens)', 'return math.exp(total) / tokens'), 'answer: the exponential comes before the division')
add(A, K, K.replace('return math.exp(total / tokens)', 'return math.exp(total / len(batches))'), 'answer: the weighted sum is divided by the count of batches')
add(A, K, K.replace('return math.exp(total / tokens)', 'return total / tokens'), 'answer: the mean loss is returned, with no exponential')
add(A, K, K.replace('total += count * loss', 'total += count * math.exp(loss)').replace('return math.exp(total / tokens)', 'return total / tokens'), 'answer: a mean of exponentials, weighted by tokens')
add(A, '        total += math.exp(loss)\n    return total / len(batches)\n', '        total += loss\n    return total / len(batches)\n', 'answer: what shipped is shown without its exponentials')
add(A, '        total += math.exp(loss)\n    return total / len(batches)\n', '        total += math.exp(loss)\n    return total\n', 'answer: what shipped is shown as a sum')
add(A, '{perplexity_shipped(batches):>13.2f}', '{perplexity(batches):>13.2f}', 'answer: the output shows the rule in both columns')
add(A, '{perplexity(batches):>23.2f}', '{perplexity_shipped(batches):>23.2f}', 'answer: the output shows what shipped in both columns')
add(A, 'examples is {perplexity(EXAMPLES):.2f} for every batch size', 'examples is {perplexity_shipped(EXAMPLES):.2f} for every batch size', 'answer: the last line prints what shipped')
add(A, '        for count, loss in examples[start:start + size]:\n            tokens += count\n            total += count * loss\n', '        for count, loss in examples[start:start + size]:\n            tokens += count\n            total += loss\n', 'answer: its own copy of batched does not weight the losses')
add(A, 'SIZES = [1, 4, 10] ', 'SIZES = [1, 5, 10] ', 'answer: other batch sizes')

R2 = 'starter.py'
add(R2, '    if round(got, 2) != 2.72:\n', '    if round(got, 2) == 2.72:\n', 'starter: the first check is turned around')
add(R2, '    if round(got, 2) != 7.39:\n', '    if round(got, 2) == 7.39:\n', 'starter: the second check is turned around')
add(R2, '    if round(got, 2) != 4.48:\n', '    if round(got, 2) == 4.48:\n', 'starter: the third check is turned around')
add(R2, '    got = perplexity([(2, 1.0)])\n', '    got = perplexity([(1, 1.0)])\n', 'starter: the first check has one token, so a sum is a mean')
add(R2, '    got = perplexity([(10, 1.0), (10, 3.0)])\n', '    got = perplexity([(10, 2.0), (10, 2.0)])\n', 'starter: in the second check both batches have the same loss')
add(R2, '    got = perplexity([(30, 1.0), (10, 3.0)])\n', '    got = perplexity([(30, 1.0), (30, 3.0)])\n', 'starter: in the third check both batches have the same tokens')
add(R2, 'before the exponential; got {got:.2f}")\n        sys.exit(1)\n', 'before the exponential; got {got:.2f}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'is 11.40; got {got:.2f}")\n        sys.exit(1)\n', 'is 11.40; got {got:.2f}")\n', 'starter: the second check reports and goes on')
add(R2, 'counts by its tokens; got {got:.2f}")\n        sys.exit(1)\n', 'counts by its tokens; got {got:.2f}")\n', 'starter: the third check reports and goes on')
add(R2, 'of the perplexities of the batches."""\n    total = 0.0\n    for tokens, loss in batches:\n        total += math.exp(loss)\n    return total / len(batches)\n\n\nif __name__', 'of the perplexities of the batches."""\n    total = 0.0\n    for tokens, loss in batches:\n        total += loss\n    return total / len(batches)\n\n\nif __name__', 'starter: as shipped, perplexity has no exponential')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-token-mean-loss.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
