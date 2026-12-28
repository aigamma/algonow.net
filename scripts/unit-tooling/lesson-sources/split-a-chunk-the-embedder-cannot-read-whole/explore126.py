import math

LIMIT = 12
STOP = {"a", "an", "the", "is", "are", "to", "of", "how", "do", "does", "i", "my", "what", "if", "when", "was", "and",
        "be", "can", "it", "that", "has", "for", "in", "on", "at", "by", "from", "as", "its", "own", "they"}
CHUNKS = [
    ("refunds", "A refund is sent to the card that paid and takes five business days to arrive. "
                "If the card was closed, the bank forwards the money to the new account. "
                "A transfer by wire can be requested from billing within thirty days."),
    ("password", "To reset a password, open the sign in page and choose forgot password."),
    ("exports", "A report can be exported as a spreadsheet from the reports page. "
                "An export of more than one million rows is split into several files. "
                "Each file has its own download link, and a link stays valid for seven days."),
    ("seats", "Seats can be added at any time from the team page."),
    ("keys", "An API key is made on the settings page and shown once. "
             "A key that has not been used for ninety days is turned off, "
             "and the owner gets a mail one week before."),
]
QUESTIONS = [
    ("how long does a refund take to arrive", "refunds"),
    ("what if my card was closed", "refunds"),
    ("how long does a download link stay valid", "exports"),
    ("when is an unused key turned off", "keys"),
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
    asked = set()
    for word in words_of(question):
        if word not in STOP:
            asked.add(word)
    if not asked or not vector:
        return 0.0
    return len(asked & vector) / math.sqrt(len(asked) * len(vector))

def pieces(words, limit):
    if not words:
        return []
    count = math.ceil(len(words) / limit)
    size = math.ceil(len(words) / count)
    parts = []
    for start in range(0, len(words), size):
        parts.append(words[start:start + size])
    return parts

shipped = [(name, embed(words_of(text))) for name, text in CHUNKS]
ruled = []
for name, text in CHUNKS:
    for part in pieces(words_of(text), LIMIT):
        ruled.append((name, embed(part), " ".join(part)))
for name, text in CHUNKS:
    w = words_of(text)
    print(name, len(w), 'read', min(len(w), LIMIT), 'cut', max(0, len(w) - LIMIT), [len(p) for p in pieces(w, LIMIT)])
print()
for question, gold in QUESTIONS:
    a = sorted(((round(match(question, vec), 3), name) for name, vec in shipped), reverse=True)
    b = sorted(((round(match(question, vec), 3), name, text) for name, vec, text in ruled), reverse=True)
    print(question, '| gold', gold)
    print('   shipped', a[:3])
    print('   ruled  ', [(s, n) for s, n, t in b[:3]], '|', b[0][2])
