"""Two things measured before they go on the page: a look at the money after every group of calls that went out
together, and the rule when the count of the input before a call is a little low."""
import random, sys, unittest.mock
sys.path.insert(0, 'repo/scenarios/stop-a-labeling-run-before-it-passes-its-budget/python/src')
sys.path.insert(0, 'repo/scenarios/stop-a-labeling-run-before-it-passes-its-budget/python/tests')
import spend_cap.solution as lesson
from spend_cap.solution import cost, teacher, dollars, by_the_rule, MAX_OUTPUT
from lesson_support import tickets, documents, orders, RUN

def after_groups(rows, budget, at_once):
    labels, spent, place = [], 0, 0
    while place < len(rows) and spent < budget:
        for row in rows[place:place + at_once]:
            label, tokens_in, tokens_out = teacher(row)
            labels.append(label)
            spent += cost(tokens_in, tokens_out)
        place += at_once
    return labels, spent

for name, rows, budget, seed in (("tickets", tickets(), RUN["budget"], 13750), ("documents", documents(), 20000000, 13760)):
    for at_once in (1, 4, 16):
        over = [after_groups(order, budget, at_once)[1] - budget for order in orders(rows, 200, seed)]
        print(name, "look after every group of", at_once, ": over in", sum(1 for v in over if v > 0), "of 200, most", dollars(max(over)), "mean", round(sum(over) / 200), "least", min(over))

def off(rows, budget, seed_orders, share, margin, real_seed=13790):
    real = {}
    rng = random.Random(real_seed)
    for name, counted, tokens_out in rows:
        real[name] = counted + int(counted * share * rng.random())
    def billed(ticket):
        return f"label of {ticket[0]}", real[ticket[0]], ticket[2]
    out, labeled = [], []
    with unittest.mock.patch.object(lesson, "teacher", billed):
        for order in orders(rows, 200, seed_orders):
            wide = [(name, counted + int(counted * margin), tokens_out) for name, counted, tokens_out in order]
            labels, spent, stopped = lesson.by_the_rule(wide, budget)
            out.append(spent - budget)
            labeled.append(len(labels))
    return out, labeled, real

for name, rows, budget, seed in (("tickets", tickets(), RUN["budget"], 13750), ("documents", documents(), 20000000, 13760)):
    for share in (0.01, 0.02, 0.05):
        plain, n1, real = off(rows, budget, seed, share, 0.0)
        padded, n2, real = off(rows, budget, seed, share, share)
        more = sum(real[row[0]] - row[1] for row in rows)
        print(name, "share", share, ": real input over the count by", more, "tokens in all;",
              "plain over in", sum(1 for v in plain if v > 0), "of 200, most", max(plain), "; padded over in", sum(1 for v in padded if v > 0), "most left", -min(padded),
              "; labeled on average", sum(n1) / 200, "and", sum(n2) / 200)
# how often is the real cost of a call over its worst case, with documents and 2 percent
plain, n1, real = off(documents(), 20000000, 13760, 0.02, 0.0)
rows = documents()
print("calls whose real cost is over the worst case from the count:", sum(1 for row in rows if cost(real[row[0]], row[2]) > cost(row[1], MAX_OUTPUT)), "of", len(rows))
rows = tickets()
plain, n1, real = off(tickets(), RUN["budget"], 13750, 0.02, 0.0)
print("tickets: calls whose real cost is over the worst case from the count:", sum(1 for row in rows if cost(real[row[0]], row[2]) > cost(row[1], MAX_OUTPUT)), "of", len(rows))
