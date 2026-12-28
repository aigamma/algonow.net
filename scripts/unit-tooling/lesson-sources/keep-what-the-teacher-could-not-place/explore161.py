"""A seeded world for lesson 161: tickets of four queues and tickets that belong to none, labeled by a teacher that
says so in several ways. A student of word counts trained without those rows, with them as a class of its own, and
with a floor on how well its best class explains a ticket."""
import math, random

QUEUES = {"billing": "refund invoice charge card payment bill receipt price".split(),
          "shipping": "parcel track late delivery courier address arrived lost".split(),
          "account": "password login email reset locked username profile access".split(),
          "returns": "return exchange broken damaged size replace faulty label".split()}
NONE = {"job": "job apply opening hiring resume position career interview".split(),
        "sales": "offer partnership demo software agency marketing leads proposal".split(),
        "press": "journalist article quote interview magazine story press comment".split(),
        "hello": "thanks great team love service happy awesome nice kind".split()}
FILL = "hello my the is a please thanks order today again still help need can you i we it this that for with".split()
SAYS = ["none", "none", "other", "N/A", "none of these", "unknown", "not sure"]
OTHER = "other"


def ticket(rng, share=0.18):
    """A ticket and what it is about: a queue, or None."""
    if rng.random() < share:
        kind, words = None, NONE[rng.choice(list(NONE))]
    else:
        kind = rng.choice(list(QUEUES))
        words = QUEUES[kind]
    text = rng.sample(words, rng.choice([1, 2, 2, 3])) + rng.sample(FILL, rng.randint(2, 5))
    if rng.random() < 0.15:
        text.append(rng.choice(QUEUES[rng.choice(list(QUEUES))]))      # a word of some queue, as real tickets have
    rng.shuffle(text)
    return " ".join(text), kind


def teacher(rng, kind):
    """What the teacher answers."""
    if kind is None:
        return rng.choice(SAYS) if rng.random() < 0.85 else rng.choice(list(QUEUES))
    return kind if rng.random() < 0.95 else rng.choice(list(QUEUES))


def trained(rows):
    model = {}
    for text, label in rows:
        counts = model.setdefault(label, {"": 0})
        counts[""] += 1
        for word in text.split():
            counts[word] = counts.get(word, 0) + 1
    return model


def scores(model, text):
    words = set()
    for counts in model.values():
        words.update(counts)
    rows = sum(counts[""] for counts in model.values())
    out = {}
    for label, counts in model.items():
        total = sum(counts.values()) - counts[""]
        score = math.log(counts[""] / rows)
        for word in text.split():
            score += math.log((counts.get(word, 0) + 1) / (total + len(words)))
        out[label] = score
    return out


def label_of(model, text):
    found = scores(model, text)
    return max(found, key=found.get)


for seed in (16101, 16102):
    rng = random.Random(seed)
    train = [ticket(rng) for _ in range(3000)]
    answers = [(text, teacher(rng, kind)) for text, kind in train]
    serve = [ticket(rng) for _ in range(6000)]
    shipped_rows = [(text, answer) for text, answer in answers if answer in QUEUES]
    rule_rows = [(text, answer if answer in QUEUES else OTHER) for text, answer in answers]
    forced_rows = [(text, answer if answer in QUEUES else "billing") for text, answer in answers]
    shipped, rule, forced = trained(shipped_rows), trained(rule_rows), trained(forced_rows)
    inside = [(text, kind) for text, kind in serve if kind]
    outside = [text for text, kind in serve if kind is None]
    print(seed, "train", len(train), "teacher could not place", len(answers) - len(shipped_rows), "serve", len(serve), "inside", len(inside), "outside", len(outside))
    for name, model in (("shipped", shipped), ("rule", rule), ("forced", forced)):
        right = sum(1 for text, kind in inside if label_of(model, text) == kind)
        to_other = sum(1 for text, kind in inside if label_of(model, text) == OTHER)
        caught = sum(1 for text in outside if label_of(model, text) == OTHER)
        where = {}
        for text in outside:
            where[label_of(model, text)] = where.get(label_of(model, text), 0) + 1
        print("  ", name, "inside right", right, "inside to other", to_other, "outside caught", caught, "outside goes to", dict(sorted(where.items())))
    # a floor on how well the best class explains the words: the mean log probability a word
    def mean_best(model, text):
        found = scores(model, text)
        return max(found.values()) / len(text.split())
    values_in = sorted(mean_best(shipped, text) for text, kind in inside)
    for share in (0.01, 0.02, 0.05, 0.1):
        floor = values_in[int(share * len(values_in))]
        caught = sum(1 for text in outside if mean_best(shipped, text) < floor)
        lost = sum(1 for text, kind in inside if mean_best(shipped, text) < floor)
        print("   floor that sends", share, "of the inside tickets to a person:", round(floor, 3), "catches", caught, "of", len(outside), "and sends", lost, "inside")
