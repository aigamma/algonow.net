"""Split a chunk that the embedder cannot read whole.

Orbit embeds every chunk of its help pages for search. The embedder reads
a fixed number of words and no more. From a chunk that is longer it makes
a vector of the first part, and it reports no error for the rest. Three
of seven chunks were longer, so a third of all words were in no vector,
and questions about them found other chunks.

The rule: a chunk is measured against the limit of the embedder before it
is embedded. A chunk that is longer is split into pieces of whole
sentences that fit, and each piece gets a vector of its own, under the
name of its chunk. Then every word is in some vector.

Run alone: python solution.py
"""
import math

LIMIT = 20        # the words this stand-in embedder reads; a real one reads a few hundred tokens

# Words that say nothing about the subject of a text. The stand-in leaves them out of a vector.
STOP = {"a", "an", "the", "is", "to", "of", "and", "if", "was", "be", "can", "that", "for", "in",
        "on", "as", "from", "by", "into", "its", "it", "has", "not", "until", "when", "how", "do",
        "does", "i", "my", "who", "where"}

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

# Questions, each with the chunk that answers it.
QUESTIONS = [
    ("how many business days does a refund take", "refunds"),
    ("where does the money go if my card was closed", "refunds"),
    ("for how many days is a download link valid", "exports"),
    ("who gets a mail before a key is turned off", "keys"),
    ("how do i reset my password", "password"),
]


def words_of(text):
    """The words of a text, in small letters, without periods and commas."""
    return text.lower().replace(".", " ").replace(",", " ").split()


def embed(words):
    """A stand-in for the embedder: the set of the words it reads, without
    the ones that say nothing. It reads LIMIT words. What comes after them
    is dropped, and no error is raised."""
    vector = set()
    for word in words[:LIMIT]:
        if word not in STOP:
            vector.add(word)
    return vector


def match(asked, vector):
    """How well two vectors match: the words they share, against the sizes
    of both. 1 for the same set of words, 0 for nothing in common."""
    if not asked or not vector:
        return 0.0
    return len(asked & vector) / math.sqrt(len(asked) * len(vector))


def as_shipped(chunks):
    """What shipped: one vector for each chunk, however long it is."""
    index = []
    for name, text in chunks:
        index.append((name, embed(words_of(text))))
    return index


def pieces(text, limit):
    """Whole sentences, packed into pieces of at most `limit` words. A
    text that fits comes back as one piece."""
    parts = []
    piece = []
    for sentence in text.split(". "):
        words = words_of(sentence)
        if len(words) > limit:
            raise ValueError(f"a sentence of {len(words)} words does not fit into {limit}")
        if len(piece) + len(words) > limit:
            parts.append(piece)
            piece = []
        piece = piece + words
    if piece:
        parts.append(piece)
    return parts


def by_the_rule(chunks):
    """The rule: every chunk is measured against the limit before it is
    embedded, and each piece that fits gets a vector under the name of
    its chunk."""
    index = []
    for name, text in chunks:
        for piece in pieces(text, LIMIT):
            index.append((name, embed(piece)))
    return index


def search(question, index):
    """The name of the chunk whose vector matches the question best."""
    asked = embed(words_of(question))
    best = (0.0, None)
    for name, vector in index:
        score = match(asked, vector)
        if score > best[0]:
            best = (score, name)
    return best[1]


def never_read(chunks):
    """The words that are in no vector when every chunk gets one vector."""
    lost = 0
    for name, text in chunks:
        lost += max(0, len(words_of(text)) - LIMIT)
    return lost


if __name__ == "__main__":
    print("chunk     words  read  pieces")
    total = 0
    for name, text in CHUNKS:
        count = len(words_of(text))
        total += count
        print(f"{name:<9} {count:>5} {min(count, LIMIT):>5} {len(pieces(text, LIMIT)):>7}")
    shipped, ruled = as_shipped(CHUNKS), by_the_rule(CHUNKS)
    lost = never_read(CHUNKS)
    print(f"as shipped: {len(shipped)} vectors; {lost} of {total} words are in no vector")
    print(f"the rule: {len(ruled)} vectors; every word is in a vector")
    print()
    print(f"{'question':<47} {'as shipped':<11} with the rule")
    right = {"as shipped": 0, "the rule": 0}
    for question, gold in QUESTIONS:
        found = {"as shipped": search(question, shipped), "the rule": search(question, ruled)}
        for way in right:
            if found[way] == gold:
                right[way] += 1
        print(f"{question:<47} {found['as shipped']:<11} {found['the rule']}")
    for way in right:
        print(f"{way}: the right chunk for {right[way]} of {len(QUESTIONS)} questions")

    assert right == {"as shipped": 2, "the rule": 5}, "the questions that each way answers"
    assert search(QUESTIONS[1][0], shipped) == "cards", "the closed card is in no vector as shipped"
    assert lost == 55, "the words that the embedder dropped"
    held = 0
    for name, text in CHUNKS:
        for piece in pieces(text, LIMIT):
            assert len(piece) <= LIMIT, "every piece fits"
            held += len(piece)
    assert held == total, "with the rule no word is left out"
    assert pieces(CHUNKS[1][1], LIMIT) == [words_of(CHUNKS[1][1])], "a chunk that fits stays whole"
    print("OK")
