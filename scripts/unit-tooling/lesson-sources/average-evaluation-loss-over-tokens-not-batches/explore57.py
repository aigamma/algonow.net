import sys, pathlib, time, random, math
root = pathlib.Path('repo/scenarios/average-evaluation-loss-over-tokens-not-batches/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from token_mean_loss.solution import EXAMPLES, batched, loss_shipped, loss_by_tokens
from token_mean_loss import practice_answer
import lesson_support as L
t = time.time()
print('lesson: token by token', L.token_by_token(EXAMPLES), 'mean of examples', L.mean_of_examples(EXAMPLES))
sets = L.simulated_sets()
print('sets', len(sets), 'examples', len(sets[0]), 'tokens in set 0', sum(c for c, l in sets[0]), 'mean tokens per set', sum(sum(c for c, l in s) for s in sets) / len(sets))
true = [loss_by_tokens(s) for s in sets]
print('mean true loss', sum(true) / len(true), 'min', min(true), 'max', max(true))
for size in (1, 8, 16, 32, 64, 200):
    old = [loss_shipped(batched(s, size)) for s in sets]
    new = [loss_by_tokens(batched(s, size)) for s in sets]
    gaps = [o - n for o, n in zip(old, true)]
    print('sorted loader, size', size, 'mean shipped', round(sum(old) / len(old), 4), 'mean gap', round(sum(gaps) / len(gaps), 4), 'min gap', round(min(gaps), 4), 'max gap', round(max(gaps), 4), 'too high in', sum(1 for g in gaps if g > 0), 'max rule difference', max(abs(a - b) for a, b in zip(new, true)))
# shuffled loader
rng = random.Random(5702)
for size in (8, 32):
    gaps = []
    for s in sets:
        mixed = list(s); rng.shuffle(mixed)
        gaps.append(loss_shipped(batched(mixed, size)) - loss_by_tokens(s))
    print('shuffled loader, size', size, 'mean gap', round(sum(gaps) / len(gaps), 4), 'mean abs gap', round(sum(abs(g) for g in gaps) / len(gaps), 4), 'max abs gap', round(max(abs(g) for g in gaps), 4), 'too high in', sum(1 for g in gaps if g > 0))
# two checkpoints: the second is better by 0.03 on every token, evaluated with another batch size
wrong_diff = wrong_same = wrong_rule = 0
for s in sets:
    better = [(c, round(l - 0.03, 4)) for c, l in s]
    if loss_shipped(batched(better, 8)) > loss_shipped(batched(s, 32)): wrong_diff += 1
    if loss_shipped(batched(better, 32)) > loss_shipped(batched(s, 32)): wrong_same += 1
    if loss_by_tokens(batched(better, 8)) > loss_by_tokens(batched(s, 32)): wrong_rule += 1
print('better checkpoint looks worse: other batch size', wrong_diff, 'same batch size', wrong_same, 'by tokens', wrong_rule)
# perplexity
for size in (8, 32):
    old = [practice_answer.perplexity_shipped(batched(s, size)) for s in sets]
    new = [practice_answer.perplexity(batched(s, size)) for s in sets]
    print('perplexity size', size, 'mean shipped', round(sum(old) / len(old), 3), 'mean rule', round(sum(new) / len(new), 3), 'shipped higher in', sum(1 for o, n in zip(old, new) if o > n))
print('seconds', round(time.time() - t, 1))
