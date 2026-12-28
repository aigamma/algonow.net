"""A seeded world for lesson 160: tickets with untidy blanks and marked spans. What the old offsets mark after
cleaning, what a search for the text finds, and what the list of places gives."""
import bisect, random, statistics
from explore160 import cleaned, moved

FILL = "hello my the order is late please send it to and thanks for your help again today still not here yet we need this soon can you check".split()
FIRST = "Ana Ben Cleo Dev Eli Fay Gus Hana Ivo Jun Kai Lea".split()
LAST = "Ruiz Stone Tran Ueda Vega Wolf Xu Young Zane Abbas Berg Cho".split()
STREET = "Mill Oak Pine Lake Hill Park".split()
GAPS = [" "] * 86 + ["  "] * 6 + ["\n"] * 3 + ["\n\n"] * 2 + ["\t"] * 1 + ["\n    "] * 2


def ticket(rng):
    """A ticket as parts: words and marked pieces, with a gap before each but the first."""
    order = f"{rng.choice('ABC')}-{rng.randint(1000, 9999)}"
    name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
    address = f"{rng.randint(1, 99)} {rng.choice(STREET)} Lane"
    pieces = [(None, word) for word in rng.sample(FILL, rng.randint(2, 5))]
    marked = [("order", order)]
    if rng.random() < 0.7:
        marked.append(("name", name))
    if rng.random() < 0.5:
        marked.append(("address", address))
    if rng.random() < 0.25:
        marked.append(("order", order))            # the order number is said again
    for label, words in marked:
        pieces.append((label, words))
        pieces += [(None, word) for word in rng.sample(FILL, rng.randint(1, 6))]
    text = rng.choice(["", "", "", "", "", "", "", "", " ", "\n"])
    spans = []
    for number, (label, words) in enumerate(pieces):
        if number:
            text += rng.choice(GAPS)
        if label:
            inner = words.split(" ")
            start = len(text)
            text += inner[0]
            for part in inner[1:]:
                text += rng.choice(GAPS) + part       # the gap inside a name is as untidy as any other
            spans.append((start, len(text), label))
        else:
            text += words
    text += rng.choice(["", "", "", "", "", "", " ", "\n", "\n\n", "  "])
    return text, spans


def tokens(text):
    """The words of a text with their places."""
    found, start = [], None
    for place, letter in enumerate(text + " "):
        if letter.isspace():
            if start is not None:
                found.append((start, place))
                start = None
        elif start is None:
            start = place
    return found


def labels(text, spans):
    """For each word of a text the label of the first span that touches it, or None."""
    out = []
    for start, end in tokens(text):
        label = None
        for s, e, name in spans:
            if s < end and start < e:
                label = name
                break
        out.append(label)
    return out


for seed in (16001, 16002):
    rng = random.Random(seed)
    tickets = [ticket(rng) for _ in range(4000)]
    changed = sum(1 for text, spans in tickets if " ".join(text.split()) != text)
    count = still = near = apart = empty = turned = again_wrong = again_missing = rule_ok = 0
    shifts = []
    words = wrong_words = labeled_words = labeled_wrong = 0
    for text, spans in tickets:
        clean, kept = cleaned(text)
        assert clean == " ".join(text.split())
        truth = [moved(span, kept) for span in spans]
        for span, (new_start, new_end, label) in zip(spans, truth):
            start, end, _ = span
            count += 1
            want = " ".join(text[start:end].split())
            rule_ok += clean[new_start:new_end] == want
            turned += text[start:end] != want
            shifts.append(start - new_start)
            if (start, end) == (new_start, new_end):
                still += 1
            elif start < new_end and new_start < end:
                near += 1
            else:
                apart += 1
            empty += clean[start:end] == ""
            found = clean.find(want)
            again_missing += found < 0
            again_wrong += found >= 0 and found != new_start
        right, shipped = labels(clean, truth), labels(clean, spans)
        words += len(right)
        wrong_words += sum(1 for a, b in zip(right, shipped) if a != b)
        labeled_words += sum(1 for a in right if a)
        labeled_wrong += sum(1 for a, b in zip(right, shipped) if a and a != b)
    print(seed, "tickets", len(tickets), "changed by cleaning", changed, "spans", count, "still", still, "near", near, "apart", apart, "empty", empty, "span text changed", turned, "rule ok", rule_ok)
    print("   shift median", statistics.median(shifts), "mean", round(statistics.mean(shifts), 2), "max", max(shifts), "| search again: wrong place", again_wrong, "missing", again_missing)
    print("   words", words, "with another label as shipped", wrong_words, "| words of a span", labeled_words, "of them with another label", labeled_wrong)
