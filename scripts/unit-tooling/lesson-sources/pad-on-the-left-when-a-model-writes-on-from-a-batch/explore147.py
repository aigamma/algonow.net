"""Lesson 147, before it is written: a batch of prompts of different lengths, padded to one width, and a stand-in
decoder that writes the next token from the last tokens of a row.

The stand-in is a table from the last two tokens to the next one, counted on a seeded set of training texts (the
most frequent next token wins). It has never seen a pad in training, so after a pad it falls back to the most
frequent token of all. Generation in a batch adds one token to the end of every row at a time, as a decoder does."""
import random

PAD = "<pad>"
END = "<end>"


def train(texts):
    counts, single, all_counts = {}, {}, {}
    for text in texts:
        row = text + [END]
        for place in range(1, len(row)):
            key = (row[place - 2] if place >= 2 else "<start>", row[place - 1])
            counts.setdefault(key, {})
            counts[key][row[place]] = counts[key].get(row[place], 0) + 1
            single.setdefault(row[place - 1], {})
            single[row[place - 1]][row[place]] = single[row[place - 1]].get(row[place], 0) + 1
            all_counts[row[place]] = all_counts.get(row[place], 0) + 1
    best = lambda table: sorted(table, key=lambda token: (-table[token], token))[0]
    return {key: best(table) for key, table in counts.items()}, {key: best(table) for key, table in single.items()}, best(all_counts)


def next_token(model, row):
    pairs, singles, fallback = model
    last = row[-1]
    before = row[-2] if len(row) >= 2 else "<start>"
    if (before, last) in pairs:
        return pairs[(before, last)]
    if last in singles:
        return singles[last]
    return fallback


def generate_one(model, prompt, limit):
    row = list(prompt)
    out = []
    for _ in range(limit):
        token = next_token(model, row)
        if token == END:
            break
        row.append(token)
        out.append(token)
    return out


def pad(rows, side):
    width = max(len(row) for row in rows)
    if side == "right":
        return [row + [PAD] * (width - len(row)) for row in rows]
    return [[PAD] * (width - len(row)) + row for row in rows]


def generate_batch(model, prompts, side, limit):
    rows = pad(prompts, side)
    outs = [[] for _ in rows]
    done = [False] * len(rows)
    for _ in range(limit):
        for place, row in enumerate(rows):
            if done[place]:
                row.append(PAD)
                continue
            token = next_token(model, row)
            if token == END:
                done[place] = True
                row.append(PAD)
                continue
            row.append(token)
            outs[place].append(token)
    return outs


def world(seed, count=600):
    """Seeded texts of a made-up language: a subject, a verb, an object, and now and then a clause more."""
    rng = random.Random(seed)
    pick = lambda items: items[int(rng.random() * len(items))]
    subjects = ["the refund", "your order", "the export", "a trial", "the invoice", "our team"]
    verbs = ["arrives", "ships", "ends", "renews", "is ready", "was sent"]
    times = ["in five days", "by friday", "this week", "on the first", "within a month"]
    extras = ["after review", "by email", "at no cost", "with a receipt"]
    texts = []
    for _ in range(count):
        words = (pick(subjects) + " " + pick(verbs) + " " + pick(times)).split()
        if rng.random() < 0.5:
            words += pick(extras).split()
        if rng.random() < 0.3:
            words = ("as you asked " + " ".join(words)).split()
        texts.append(words)
    return texts


if __name__ == "__main__":
    for seed in (14701, 14702):
        texts = world(seed)
        training, held = texts[:400], texts[400:]
        model = train(training)
        # a prompt is the first words of a held out text: 2 to 6 words
        rng = random.Random(seed + 1)
        prompts = [text[:2 + int(rng.random() * min(5, len(text) - 2))] for text in held]
        alone = [generate_one(model, prompt, 12) for prompt in prompts]
        for size in (2, 4, 8, 16):
            right = left = total = longest_right = longest = 0
            for start in range(0, len(prompts), size):
                batch = prompts[start:start + size]
                got_right = generate_batch(model, batch, "right", 12)
                got_left = generate_batch(model, batch, "left", 12)
                width = max(len(prompt) for prompt in batch)
                for place, prompt in enumerate(batch):
                    total += 1
                    right += 1 if got_right[place] == alone[start + place] else 0
                    left += 1 if got_left[place] == alone[start + place] else 0
                    if len(prompt) == width:
                        longest += 1
                        longest_right += 1 if got_right[place] == alone[start + place] else 0
            print(f"seed {seed} batches of {size:>2}: the same as alone with right padding {right} of {total} (the longest of their batch: {longest_right} of {longest}), with left padding {left} of {total}")
        lengths = {}
        for prompt in prompts:
            lengths[len(prompt)] = lengths.get(len(prompt), 0) + 1
        print("   prompt lengths", dict(sorted(lengths.items())), "| empty outputs alone", sum(1 for out in alone if not out))
        batch = prompts[:4]
        print("   ", batch)
        print("    alone", [" ".join(out) for out in alone[:4]])
        print("    right", [" ".join(out) for out in generate_batch(model, batch, "right", 12)])
        print("    left ", [" ".join(out) for out in generate_batch(model, batch, "left", 12)])
