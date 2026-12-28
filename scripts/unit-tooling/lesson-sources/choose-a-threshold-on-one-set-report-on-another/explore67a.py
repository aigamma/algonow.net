import random, statistics, math
CANDIDATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
def draw(rng, n, share=0.4):
    out = []
    for _ in range(n):
        urgent = rng.random() < share
        score = rng.gauss(0.64 if urgent else 0.40, 0.17)
        out.append((min(0.98, max(0.02, round(score, 2))), urgent))
    return out
def accuracy(tickets, threshold):
    right = 0
    for score, urgent in tickets:
        if (score >= threshold) == urgent: right += 1
    return right / len(tickets)
def best_threshold(tickets, candidates):
    best = None
    for c in candidates:
        if best is None or accuracy(tickets, c) > accuracy(tickets, best): best = c
    return best
def Phi(z): return 0.5 * (1 + math.erf(z / math.sqrt(2)))
def truth(threshold, share=0.4):
    return share * (1 - Phi((threshold - 0.64) / 0.17)) + (1 - share) * Phi((threshold - 0.40) / 0.17)
print('true accuracy by threshold', [round(truth(c), 3) for c in CANDIDATES])
rng = random.Random(6701)
ship_rep, ship_true, rule_rep, rule_true, rule_choose = [], [], [], [], []
for _ in range(5000):
    data = draw(rng, 24)
    t = best_threshold(data, CANDIDATES); ship_rep.append(accuracy(data, t)); ship_true.append(truth(t))
    t2 = best_threshold(data[:12], CANDIDATES); rule_choose.append(accuracy(data[:12], t2)); rule_rep.append(accuracy(data[12:], t2)); rule_true.append(truth(t2))
m = statistics.mean
print('shipped: reported', round(m(ship_rep), 4), 'true', round(m(ship_true), 4), 'gap', round(m(ship_rep) - m(ship_true), 4), 'reported above true in', sum(1 for a, b in zip(ship_rep, ship_true) if a > b))
print('rule: on the choosing part', round(m(rule_choose), 4), 'reported', round(m(rule_rep), 4), 'true', round(m(rule_true), 4), 'gap', round(m(rule_rep) - m(rule_true), 4), 'sd of reported', round(statistics.pstdev(rule_rep), 4))
# candidates for the inline example: seeds where the story is near the middle
for seed in range(1, 400):
    r = random.Random(seed); data = draw(r, 24)
    t = best_threshold(data, CANDIDATES); t2 = best_threshold(data[:12], CANDIDATES)
    a, b, c = accuracy(data, t), accuracy(data[:12], t2), accuracy(data[12:], t2)
    urg = sum(1 for s, u in data if u); u1 = sum(1 for s, u in data[:12] if u)
    if round(a * 24) == 20 and round(b * 12) == 11 and round(c * 12) == 9 and 9 <= urg <= 11 and 4 <= u1 <= 6 and len({s for s, u in data}) == 24 and all(abs(s * 10 - round(s * 10)) > 0.05 for s, u in data):
        print('seed', seed, 'shipped t', t, 'acc', round(a, 3), '| rule t', t2, 'choose', round(b, 3), 'report', round(c, 3), 'urgent', urg, u1, 'truth', round(truth(t), 3), round(truth(t2), 3))
print('--- relaxed search')
found = 0
for seed in range(1, 3000):
    r = random.Random(seed); data = draw(r, 24)
    t = best_threshold(data, CANDIDATES); t2 = best_threshold(data[:12], CANDIDATES)
    a, b, c = accuracy(data, t), accuracy(data[:12], t2), accuracy(data[12:], t2)
    urg = sum(1 for s, u in data if u); u1 = sum(1 for s, u in data[:12] if u)
    ok_scores = len({s for s, u in data}) == 24 and all(abs(s * 10 - round(s * 10)) > 0.05 for s, u in data)
    if round(a * 24) in (20, 21) and round(b * 12) in (10, 11) and round(c * 12) in (8, 9) and 8 <= urg <= 11 and 4 <= u1 <= 6 and ok_scores and t != t2:
        # the best threshold on the choosing part should be unique (no tie), and on all too
        accs_all = sorted((accuracy(data, x) for x in CANDIDATES), reverse=True); accs_first = sorted((accuracy(data[:12], x) for x in CANDIDATES), reverse=True)
        if accs_all[0] > accs_all[1] and accs_first[0] > accs_first[1]:
            found += 1
            print('seed', seed, 'shipped t', t, f'{round(a*24)}/24', '| rule t', t2, f'{round(b*12)}/12', f'{round(c*12)}/12', 'urgent', urg, u1, 'truth', round(truth(t), 3), round(truth(t2), 3))
            if found >= 12: break
