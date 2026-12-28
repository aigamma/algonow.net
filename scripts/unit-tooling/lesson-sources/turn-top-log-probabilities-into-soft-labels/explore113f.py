"""The same teacher; a ticket is set aside when the labels hold too little of the mass that is SEEN among the top tokens."""
import math
from explore113e import LABELS, world, top_of, shipped, mass, top_token, distance

rows = world()
answered = [r for r in rows if r["answers"]]


def soft(top, least):
    held = mass(top)
    total = sum(held.values())
    seen = sum(math.exp(logprob) for token, logprob in top)
    if total == 0 or total / seen < least:
        return None, total / seen if seen else 0.0
    return {label: held[label] / total for label in LABELS}, total / seen


for k in (3, 5, 10, 20):
    for least in (0.5, 0.8, 0.9, 0.95):
        aside = caught = lost = wrong = 0
        dist_sum = []
        for r in rows:
            dist, share = soft(top_of(r["tokens"], k), least)
            if dist is None:
                aside += 1
                caught += not r["answers"]
                lost += r["answers"]
            elif r["answers"]:
                best = max(LABELS, key=lambda label: dist[label])
                wrong += best != LABELS[r["top"]]
                dist_sum.append(distance(dist, r["truth"]))
        kept_non = (len(rows) - len(answered)) - caught
        print(f"top {k:>2} least {least:<4}: set aside {aside:>4}: non-answers {caught} of {len(rows) - len(answered)}, answers {lost:>3}; non-answers kept {kept_non}; top wrong {wrong}; mean distance {sum(dist_sum) / len(dist_sum):.4f}")
# the shares of the seen mass for answers and non-answers at top 5
shares_answers = sorted(soft(top_of(r["tokens"], 5), 0.0)[1] for r in answered)
shares_non = sorted(soft(top_of(r["tokens"], 5), 0.0)[1] for r in rows if not r["answers"])
print("answers: least share", round(shares_answers[0], 3), "1st percent", round(shares_answers[len(shares_answers) // 100], 3), "| non-answers: largest share", round(shares_non[-1], 3), "median", round(shares_non[len(shares_non) // 2], 3))
