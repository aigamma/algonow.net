import sys, math
sys.path.insert(0, 'repo/scenarios/weight-the-loss-by-class-frequency/python/src')
sys.path.insert(0, 'repo/scenarios/weight-the-loss-by-class-frequency/python/tests')
from lesson_support import data, fit, chances_of, loss_another_way, best_constant_by_search, RUN
from class_weights.solution import TICKETS, class_weights, loss_shipped, loss_weighted, best_constant, flags, cross_entropy
from class_weights import practice_answer
labels = [t[1] for t in TICKETS]
w = class_weights(labels)
for col in (2, 3):
    ch = [t[col] for t in TICKETS]
    assert abs(loss_weighted(labels, ch, w) - loss_another_way(labels, ch, w)) < 1e-12 and abs(loss_shipped(labels, ch) - loss_another_way(labels, ch, {0: 1, 1: 1})) < 1e-12
print('best constant', best_constant(labels, w), best_constant_by_search(labels, w), best_constant(labels, {0: 1, 1: 1}), best_constant_by_search(labels, {0: 1, 1: 1}), best_constant_by_search(labels, practice_answer.class_weights(labels, 0.5)))
(train_x, train_y), (test_x, test_y) = data()
print('train', len(train_y), sum(train_y), 'test', len(test_y), sum(test_y))
def report(name, model, threshold=0.5):
    ch = chances_of(model, test_x)
    flagged = [c >= threshold for c in ch]
    found = sum(1 for f, y in zip(flagged, test_y) if f and y == 1); false = sum(1 for f, y in zip(flagged, test_y) if f and y == 0)
    pos = sum(test_y)
    acc = (found + (len(test_y) - pos - false)) / len(test_y)
    print(f"{name:<34} a {model[0]:+.3f} b {model[1]:+.3f} flags {found + false:>5} found {found:>3} of {pos} ({100 * found / pos:.1f}%) false alarms {false:>5} accuracy {100 * acc:.1f}% mean chance {sum(ch) / len(ch):.3f} plain loss {loss_shipped(test_y, ch):.4f}")
    return flagged
wb = class_weights(train_y); ws = practice_answer.class_weights(train_y, 0.5)
print('weights', wb, ws)
plain = fit(train_x, train_y, {0: 1.0, 1: 1.0}); bal = fit(train_x, train_y, wb); sq = fit(train_x, train_y, ws)
f_plain = report('plain loss, threshold 0.5', plain)
f_bal = report('balanced weights, threshold 0.5', bal)
f_sq = report('square root weights, threshold 0.5', sq)
rate = sum(train_y) / len(train_y)
f_thr = report(f'plain loss, threshold {rate:.3f}', plain, rate)
print('decisions that agree: balanced at 0.5 against plain at the rate', sum(1 for a, b in zip(f_bal, f_thr) if a == b), 'of', len(test_y))
print('actual rate in the test set', sum(test_y) / len(test_y))
# calibration of the balanced model among tickets it gives a chance of 0.4 to 0.6
ch = chances_of(bal, test_x); mid = [y for c, y in zip(ch, test_y) if 0.4 <= c < 0.6]; print('balanced: tickets with a chance of 0.4 to 0.6', len(mid), 'of them need a person', sum(mid), round(100 * sum(mid) / len(mid), 1), '%')
ch = chances_of(plain, test_x); hi = [y for c, y in zip(ch, test_y) if 0.4 <= c < 0.6]; print('plain: tickets with a chance of 0.4 to 0.6', len(hi), 'of them need a person', sum(hi))
