"""The tiny students of the worked example of lesson 161: what they say for candidate tickets."""
import math

QUEUES = ["billing", "shipping"]
OTHER = "other"
ANSWERS = [
    ("refund my order", "billing"),
    ("card charged twice", "billing"),
    ("invoice is wrong", "billing"),
    ("parcel is late", "shipping"),
    ("track my parcel", "shipping"),
    ("parcel not arrived", "shipping"),
    ("apply for the job", "none"),
    ("is the job still open", "N/A"),
    ("we sell software to shops", "none of these"),
    ("an offer from our agency", "not sure"),
]


def placed(answer):
    if answer in QUEUES:
        return answer
    return OTHER


def trained(rows):
    seen = {}
    counts = {}
    for text, label in rows:
        seen[label] = seen.get(label, 0) + 1
        words = counts.setdefault(label, {})
        for word in text.split():
            words[word] = words.get(word, 0) + 1
    return seen, counts


def scores(model, text):
    seen, counts = model
    known = set()
    for words in counts.values():
        known.update(words)
    out = {}
    for label, words in counts.items():
        score = math.log(seen[label] / sum(seen.values()))
        for word in text.split():
            score += math.log((words.get(word, 0) + 1) / (sum(words.values()) + len(known)))
        out[label] = score
    return out


shipped_rows, rule_rows = [], []
for text, answer in ANSWERS:
    if answer in QUEUES:
        shipped_rows.append((text, answer))
    rule_rows.append((text, placed(answer)))
shipped, rule = trained(shipped_rows), trained(rule_rows)
for text in ["refund for my parcel order", "where is my parcel", "a job in your shop", "our agency has an offer", "is my invoice wrong", "do you have a job for me", "an agency for software", "my card was charged for the order",
             "the parcel is still not here", "we offer a job", "open a shop with our software", "refund the parcel"]:
    one, two = scores(shipped, text), scores(rule, text)
    best_one, best_two = max(one, key=one.get), max(two, key=two.get)
    print(f"{text:<36}{best_one:<10}{best_two:<10}", {k: round(v, 2) for k, v in one.items()}, {k: round(v, 2) for k, v in two.items()})
