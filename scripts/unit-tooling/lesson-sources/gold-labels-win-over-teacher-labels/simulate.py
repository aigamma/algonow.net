"""A simulated labeling run, to measure what the merge that shipped does to a training table."""
import random, sys
sys.path.insert(0, '.')
from solution import merged, merged_shipped, disagreements

INTENTS = ["refund", "chargeback", "billing", "login", "shipping", "other"]
MIX = [0.22, 0.08, 0.20, 0.18, 0.20, 0.12]
# How often the teacher is right for a ticket of each intent, and what it says when it is wrong.
RIGHT = {"refund": 0.93, "chargeback": 0.55, "billing": 0.92, "login": 0.97, "shipping": 0.95, "other": 0.85}
CONFUSED = {"refund": "chargeback", "chargeback": "refund", "billing": "refund", "login": "other", "shipping": "other", "other": "billing"}
# How likely a ticket is to be checked by hand, by what the teacher said: the audit looks hardest at money.
AUDIT = {"refund": 0.16, "chargeback": 0.30, "billing": 0.06, "login": 0.02, "shipping": 0.02, "other": 0.04}


def simulated_labels(seed=4701, count=10000):
    rng = random.Random(seed)
    truth, teacher, gold = {}, {}, {}
    for number in range(count):
        ticket = f"t{number:05d}"
        roll, total = rng.random(), 0.0
        intent = INTENTS[-1]
        for name, share in zip(INTENTS, MIX):
            total += share
            if roll < total:
                intent = name
                break
        truth[ticket] = intent
        teacher[ticket] = intent if rng.random() < RIGHT[intent] else CONFUSED[intent]
        if rng.random() < AUDIT[teacher[ticket]]:
            gold[ticket] = intent
    return truth, teacher, gold


if __name__ == "__main__":
    truth, teacher, gold = simulated_labels()
    n = len(truth)
    right = sum(teacher[t] == truth[t] for t in truth)
    print('tickets', n, 'teacher right', right, f"{right / n:.1%}", 'gold', len(gold))
    for intent in INTENTS:
        of = [t for t in truth if truth[t] == intent]
        print(' ', intent, len(of), 'teacher right', f"{sum(teacher[t] == intent for t in of) / len(of):.1%}", 'gold', sum(t in gold for t in of))
    differ = disagreements(gold, teacher)
    print('gold and teacher disagree on', len(differ), 'of', len(gold), f"-> agreement {1 - len(differ) / len(gold):.1%}")
    shipped = merged_shipped(gold, teacher); rule = merged(gold, teacher)
    wrong_shipped = sum(shipped[t] != truth[t] for t in truth)
    wrong_rule = sum(rule[t][0] != truth[t] for t in truth)
    print('wrong labels in the table: as shipped', wrong_shipped, f"{wrong_shipped / n:.1%}", 'with the rule', wrong_rule, f"{wrong_rule / n:.1%}", 'fewer', wrong_shipped - wrong_rule, f"{(wrong_shipped - wrong_rule) / wrong_shipped:.1%} of them")
    print('gold labels lost as shipped', sum(shipped[t] != gold[t] for t in gold))
    for intent in INTENTS:
        of = [t for t in truth if truth[t] == intent]
        print(' ', intent, 'right in the table: as shipped', f"{sum(shipped[t] == intent for t in of) / len(of):.1%}", 'with the rule', f"{sum(rule[t][0] == intent for t in of) / len(of):.1%}")
    said = {}
    for t in truth:
        said.setdefault(teacher[t], []).append(t)
    for intent in INTENTS:
        of = said.get(intent, [])
        print(' ', 'labeled', intent, 'by the teacher:', len(of), 'precision as shipped', f"{sum(truth[t] == intent for t in of) / len(of):.1%}", '| with the rule, labeled', intent, ':', sum(1 for t in truth if rule[t][0] == intent), 'precision', f"{sum(truth[t] == intent for t in truth if rule[t][0] == intent) / sum(1 for t in truth if rule[t][0] == intent):.1%}")
    print('sources with the rule:', sum(1 for t in rule if rule[t][1] == 'gold'), 'gold', sum(1 for t in rule if rule[t][1] == 'teacher'), 'teacher')
    # the audit sample is not a fair sample: its agreement rate against the teacher's real accuracy
    print('agreement on the audited tickets', f"{1 - len(differ) / len(gold):.1%}", 'against the accuracy over all tickets', f"{right / n:.1%}")
