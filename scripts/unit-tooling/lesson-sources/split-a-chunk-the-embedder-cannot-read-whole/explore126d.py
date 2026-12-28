import math, random, sys, collections

LIMIT = 20

def embed(words, limit=LIMIT):
    return set(words[:limit])

def match(asked, vector):
    if not asked or not vector:
        return 0.0
    return len(asked & vector) / math.sqrt(len(asked) * len(vector))

def packed(sentences, limit):
    parts, piece = [], []
    for words in sentences:
        if len(piece) + len(words) > limit:
            parts.append(piece)
            piece = []
        piece = piece + words
    if piece:
        parts.append(piece)
    return parts

def greedy(words, limit):
    return [words[start:start + limit] for start in range(0, len(words), limit)]

def balanced(words, limit):
    count = math.ceil(len(words) / limit)
    size = math.ceil(len(words) / count)
    return [words[start:start + size] for start in range(0, len(words), size)]

def shuffled(items, rng):
    items = list(items)
    for last in range(len(items) - 1, 0, -1):
        other = int(rng.random() * (last + 1))
        items[last], items[other] = items[other], items[last]
    return items

def world(seed, paragraphs=400, topics=50, most=6, again=0.25):
    rng = random.Random(seed)
    chunks = []
    for number in range(paragraphs):
        topic = int(rng.random() * topics)
        sentences = []
        for place in range(1 + int(rng.random() * most)):
            length = 8 + int(rng.random() * 7)
            words = [f"f{number}x{place}a", f"f{number}x{place}b"]
            if place == 0 or rng.random() < again:
                words.append(f"s{number}")
            for _ in range(2):
                words.append(f"t{topic}w{int(rng.random() * 8)}")
            while len(words) < length:
                words.append(f"c{int(rng.random() * 40)}")
            sentences.append(shuffled(words, rng))
        chunks.append((f"p{number}", topic, sentences))
    return chunks

def questions(chunks, seed, count=2000, subject=0.5, two=0.5):
    rng = random.Random(seed)
    asked = []
    for _ in range(count):
        number = int(rng.random() * len(chunks))
        name, topic, sentences = chunks[number]
        place = int(rng.random() * len(sentences))
        words = {f"f{number}x{place}a"}
        if rng.random() < two:
            words.add(f"f{number}x{place}b")
        words.add(f"t{topic}w{int(rng.random() * 8)}")
        words.add(f"c{int(rng.random() * 40)}")
        if rng.random() < subject:
            words.add(f"s{number}")
        before = sum(len(s) for s in sentences[:place])
        asked.append((words, name, before, before + len(sentences[place])))
    return asked

def flat(sentences):
    return [w for s in sentences for w in s]

def best(asked, index, k):
    scored = sorted(range(len(index)), key=lambda i: (-match(asked, index[i][1]), i))
    return [index[i][0] for i in scored[:k]]

def run(asked, index, limit=LIMIT, label=''):
    top1 = top3 = 0
    by = collections.Counter(); of = collections.Counter()
    for words, gold, start, end in asked:
        names = best(words, index, 3)
        kind = 'read' if end <= limit else ('part' if start < limit else 'unread')
        of[kind] += 1
        if names[0] == gold:
            top1 += 1; by[kind] += 1
        if gold in names:
            top3 += 1
    print(f"  {label:32} vectors {len(index):5} top1 {top1:5} top3 {top3:5} | " + ' '.join(f"{k} {by[k]}/{of[k]}" for k in ('read', 'part', 'unread')))

seed = int(sys.argv[1]) if len(sys.argv) > 1 else 12601
chunks = world(seed)
lengths = [len(flat(s)) for n, t, s in chunks]
print('paragraphs', len(chunks), 'words', sum(lengths), 'longer than limit', sum(1 for n in lengths if n > LIMIT), 'never read', sum(max(0, n - LIMIT) for n in lengths), 'mean len', round(sum(lengths) / len(lengths), 1), 'max', max(lengths))
for subject in (0.0, 0.5, 1.0):
    asked = questions(chunks, seed + 1, subject=subject)
    print('subject word in the question with chance', subject)
    run(asked, [(n, embed(flat(s))) for n, t, s in chunks], label='as shipped')
    run(asked, [(n, embed(p)) for n, t, s in chunks for p in packed(s, LIMIT)], label='rule: whole sentences packed')
    run(asked, [(n, embed(p)) for n, t, s in chunks for p in greedy(flat(s), LIMIT)], label='cut every 20 words')
    run(asked, [(n, embed(p)) for n, t, s in chunks for p in balanced(flat(s), LIMIT)], label='cut by count, balanced')
    run(asked, [(n, embed(p)) for n, t, s in chunks for p in s], label='one sentence a piece')
    for limit in (40, 10 ** 9):
        run(asked, [(n, embed(flat(s), limit)) for n, t, s in chunks], limit=limit, label=f'no split, a window of {limit}')
