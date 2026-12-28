import math

LIMIT = 20
STOP = {"a", "an", "the", "is", "are", "to", "of", "how", "do", "does", "i", "my", "if", "was", "and", "be", "can",
        "that", "for", "in", "on", "as", "from", "its", "it", "who", "where", "when", "has", "by", "not", "until"}
CHUNKS = [
    ("refunds", "A refund is sent to the card that paid and takes five business days to arrive. "
                "If that card was closed, the bank forwards the money to the new account. "
                "A transfer by wire can be requested from billing within thirty days."),
    ("cards", "A closed card can be replaced on the billing page."),
    ("exports", "A report can be exported as a spreadsheet from the reports page. "
                "An export of more than one million rows is split into several files. "
                "Each file has a download link that stays valid for seven days."),
    ("links", "A share link to a dashboard stays valid until its owner turns it off."),
    ("keys", "An API key is made on the settings page and is shown only once. "
             "A key that was not used for ninety days is turned off. "
             "The owner gets a mail one week before that happens."),
    ("seats", "The owner of an account gets a mail when a seat is added."),
    ("password", "To reset a password, open the sign in page and choose forgot password."),
]
QUESTIONS = [
    ("how many business days does a refund take", "refunds"),
    ("where does the money go if my card was closed", "refunds"),
    ("for how many days is a download link valid", "exports"),
    ("who gets a mail before a key is turned off", "keys"),
    ("how do i reset my password", "password"),
]

def words_of(text):
    return text.lower().replace(".", " ").replace(",", " ").split()

def embed(words):
    vector = set()
    for word in words[:LIMIT]:
        if word not in STOP:
            vector.add(word)
    return vector

def match(question, vector):
    asked = embed(words_of(question))
    if not asked or not vector:
        return 0.0
    return len(asked & vector) / math.sqrt(len(asked) * len(vector))

def pieces(text, limit):
    parts = []
    piece = []
    for sentence in text.split(". "):
        words = words_of(sentence)
        if len(words) > limit:
            raise ValueError("a sentence of " + str(len(words)) + " words")
        if len(piece) + len(words) > limit:
            parts.append(piece)
            piece = []
        piece = piece + words
    if piece:
        parts.append(piece)
    return parts

shipped = [(name, embed(words_of(text))) for name, text in CHUNKS]
ruled = []
for name, text in CHUNKS:
    for part in pieces(text, LIMIT):
        ruled.append((name, embed(part), " ".join(part)))
total = cut = 0
for name, text in CHUNKS:
    w = words_of(text)
    total += len(w); cut += max(0, len(w) - LIMIT)
    print(name, len(w), 'read', min(len(w), LIMIT), 'cut', max(0, len(w) - LIMIT), [len(p) for p in pieces(text, LIMIT)], '| read:', ' '.join(w[:LIMIT]) if len(w) > LIMIT else '')
print('words', total, 'never read', cut, 'vectors', len(shipped), len(ruled))
for question, gold in QUESTIONS:
    a = sorted(((round(match(question, vec), 3), name) for name, vec in shipped), reverse=True)
    b = sorted(((round(match(question, vec), 3), name, text) for name, vec, text in ruled), reverse=True)
    print(question, '| gold', gold, '| asked', sorted(embed(words_of(question))))
    print('   shipped', a[:3], 'OK' if a[0][1] == gold else 'WRONG')
    print('   ruled  ', [(s, n) for s, n, t in b[:3]], 'OK' if b[0][1] == gold else 'WRONG', '|', b[0][2])
