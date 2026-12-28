import random
END, START = "<end>", "<start>"
LIMIT = 24
ANSWERS = [
    "reset your password on the sign in page .",
    "refunds take five business days .",
    "open the billing page . choose update card .",
    "the export is sent by mail .",
    "open the team page . choose add seat .",
    "your key is on the settings page .",
]

def learn(rows):
    table = {}
    for row in rows:
        for before, after in zip([START] + row, row):
            if before not in table:
                table[before] = {}
            table[before][after] = table[before].get(after, 0) + 1
    return table

def follow(table, token):
    best, most = None, 0
    for after, count in table.get(token, {}).items():
        if count > most:
            best, most = after, count
    return best

def reply(table, first, limit):
    tokens = [first]
    while len(tokens) < limit:
        after = follow(table, tokens[-1])
        if after is None or after == END:
            return tokens, after == END
        tokens.append(after)
    return tokens, False

shipped = [a.split() for a in ANSWERS]
ruled = [a.split() + [END] for a in ANSWERS]
for name, rows in (("as shipped", shipped), ("the rule", ruled)):
    table = learn(rows)
    print(name, 'after "."', table.get('.'))
    for first in ("reset", "refunds", "open", "the", "your"):
        tokens, stopped = reply(table, first, LIMIT)
        print(f"   {first:8} {len(tokens):3} {'stopped' if stopped else 'cut off or stuck':16} {' '.join(tokens)}")

# a seeded corpus, sampled replies
def corpus(seed, count=2000):
    rng = random.Random(seed)
    subjects = ["refund", "export", "key", "seat", "invoice", "password", "report", "card"]
    verbs = ["is", "was", "will be"]
    states = ["sent", "ready", "open", "closed", "late", "new"]
    places = ["on the billing page", "by mail", "in the settings", "for the team", "within five days"]
    rows = []
    for _ in range(count):
        row = []
        for _ in range(1 + int(rng.random() ** 2 * 4)):
            sentence = f"the {subjects[int(rng.random() * 8)]} {verbs[int(rng.random() * 3)]} {states[int(rng.random() * 6)]}"
            if rng.random() < 0.6:
                sentence += " " + places[int(rng.random() * 5)]
            row += sentence.split() + ["."]
        rows.append(row)
    return rows

def sample(table, rng, limit):
    tokens, token = [], START
    while len(tokens) < limit:
        options = table.get(token)
        if not options:
            return tokens, False, True
        total = sum(options.values())
        pick = rng.random() * total
        for after, count in options.items():
            pick -= count
            if pick < 0:
                break
        if after == END:
            return tokens, True, False
        tokens.append(after)
        token = after
    return tokens, False, False

rows = corpus(12901)
lengths = [len(r) for r in rows]
print('corpus', len(rows), 'mean length', round(sum(lengths) / len(rows), 2), 'longest', max(lengths), 'sentences', sum(r.count('.') for r in rows))
for share in (0.0, 0.1, 0.5, 1.0):
    rng = random.Random(7)
    mixed = [row + [END] if rng.random() >= share else row for row in rows]
    table = learn(mixed)
    rng = random.Random(8)
    out = [sample(table, rng, 60) for _ in range(1000)]
    stopped = sum(1 for t, s, stuck in out if s)
    print(f"rows without the end token {share}: stopped by itself {stopped} of 1000; cut at the limit {sum(1 for t, s, stuck in out if not s and not stuck)}; nothing to follow {sum(1 for t, s, stuck in out if stuck)}; mean length {sum(len(t) for t, s, stuck in out) / 1000:.2f}; ends with a period {sum(1 for t, s, stuck in out if t and t[-1] == '.')}")
