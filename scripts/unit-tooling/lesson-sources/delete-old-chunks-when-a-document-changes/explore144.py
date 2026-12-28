"""A seeded world for stale chunks: documents that are edited week after week, an index that is written to and never
cleaned, and searches that find what the documents no longer say."""
import random

WORDS = [f"w{n:03d}" for n in range(400)]

def chunk_ids(doc, count):
    return [f"{doc}#{n}" for n in range(1, count + 1)]

def make_text(rng, topic):
    # a chunk is 12 words: 6 from the topic of its document, 6 from anywhere
    return " ".join([WORDS[(topic * 7 + int(rng.random() * 12)) % 400] for _ in range(6)] + [WORDS[int(rng.random() * 400)] for _ in range(6)])

def world(seed, docs=200, weeks=52):
    rng = random.Random(seed)
    source = {}
    for d in range(docs):
        source[f"d{d:03d}"] = [make_text(rng, d) for _ in range(2 + int(rng.random() * 6))]
    history = [dict((k, list(v)) for k, v in source.items())]
    for week in range(weeks):
        for doc in list(source):
            roll = rng.random()
            if roll < 0.01:
                del source[doc]                                   # the document is taken down
            elif roll < 0.11:
                chunks = source[doc]
                kind = rng.random()
                if kind < 0.4 and len(chunks) > 1:                # shortened
                    cut = 1 + int(rng.random() * (len(chunks) - 1))
                    source[doc] = [make_text(rng, int(doc[1:])) if rng.random() < 0.5 else c for c in chunks[:cut]]
                elif kind < 0.7:                                  # longer
                    source[doc] = chunks + [make_text(rng, int(doc[1:])) for _ in range(1 + int(rng.random() * 2))]
                else:                                             # rewritten in place
                    source[doc] = [make_text(rng, int(doc[1:])) if rng.random() < 0.5 else c for c in chunks]
        if rng.random() < 0.5:
            new = f"d{len(history[0]) + week:03d}"
            source[new] = [make_text(rng, int(new[1:])) for _ in range(2 + int(rng.random() * 6))]
        history.append(dict((k, list(v)) for k, v in source.items()))
    return history

def run(history, how):
    index = {}
    written = 0
    orphans_by_week = []
    for week, source in enumerate(history):
        before = history[week - 1] if week else {}
        for doc, chunks in source.items():
            if week and before.get(doc) == chunks:
                continue
            ids = chunk_ids(doc, len(chunks))
            if how == "rule":
                for key in [k for k in index if k.split("#")[0] == doc and k not in ids]:
                    del index[key]
            for key, text in zip(ids, chunks):
                index[key] = text
                written += 1
        if how == "rule":
            for key in [k for k in index if k.split("#")[0] not in source]:
                del index[key]
        live = {f"{doc}#{n}" for doc, chunks in source.items() for n in range(1, len(chunks) + 1)}
        orphans_by_week.append(sum(1 for k in index if k not in live))
    return index, written, orphans_by_week

def search(index, query, k=3):
    wanted = set(query.split())
    scored = sorted(((-len(wanted & set(text.split())), key) for key, text in index.items()))
    return [key for score, key in scored[:k] if score < 0]

for seed in (14401, 14402):
    history = world(seed)
    final = history[-1]
    live = {f"{doc}#{n}" for doc, chunks in final.items() for n in range(1, len(chunks) + 1)}
    for how in ("shipped", "rule"):
        index, written, orphans = run(history, how)
        rng = random.Random(seed + 9)
        hit = first = 0
        asked = 300
        for _ in range(asked):
            doc = sorted(final)[int(rng.random() * len(final))]
            chunk = final[doc][int(rng.random() * len(final[doc]))]
            words = chunk.split()
            query = " ".join(words[int(rng.random() * 3)::3][:4])
            got = search(index, query)
            hit += 1 if any(key not in live for key in got) else 0
            first += 1 if got and got[0] not in live else 0
        print(seed, how, 'docs', len(final), 'live chunks', len(live), 'index', len(index), 'orphans', orphans[-1], 'at weeks 13/26/39/52:', [orphans[w] for w in (13, 26, 39, 52)], 'chunks written', written,
              '| queries with a stale chunk in the top 3:', hit, 'of', asked, '| stale at the top:', first)
    print('   a rebuild every week writes', sum(sum(len(c) for c in source.values()) for source in history), 'chunks')
