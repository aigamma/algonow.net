"""The trace of the animation, derived from the real functions. The tests
pin it, and make_fixtures writes it to expected-trace.json."""
from lesson_support import cut_every
from embed_limit import practice_answer
from embed_limit.solution import CHUNKS, LIMIT, QUESTIONS, as_shipped, by_the_rule, embed, match, never_read, pieces, search, words_of

NAMES = [name for name, text in CHUNKS]


def sizes(parts):
    return [len(piece) for piece in parts]


def best_score(question, index):
    """The highest score of a question in an index, to six decimals, with the place of the vector that has it."""
    asked = embed(words_of(question))
    scores = [round(match(asked, vector), 6) for name, vector in index]
    return max(scores), scores.index(max(scores))


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    chunk how many words it has, how many the embedder reads, and the
    sizes of its pieces; for every question the chunk that each index
    names, with the best score; for the first question that goes wrong as
    shipped, the sentences of its chunk, the words of the chunk that is
    found, and the scores; the totals; and the practice variation."""
    shipped, ruled = as_shipped(CHUNKS), by_the_rule(CHUNKS)
    chunks = [{"name": name, "words": len(words_of(text)), "read": min(len(words_of(text)), LIMIT), "pieces": sizes(pieces(text, LIMIT))} for name, text in CHUNKS]
    asked_rows = []
    for question, gold in QUESTIONS:
        asked = embed(words_of(question))
        row = {"text": question, "gold": gold, "asked": sorted(asked), "shipped": search(question, shipped), "ruled": search(question, ruled), "shippedScore": best_score(question, shipped)[0], "ruledScore": best_score(question, ruled)[0],
               "piece": best_score(question, ruled)[1] - [name for name, vector in ruled].index(search(question, ruled))}
        asked_rows.append(row)
    first = next(row for row in asked_rows if row["shipped"] != row["gold"])
    asked = set(first["asked"])
    texts = dict(CHUNKS)
    featured = {"question": asked_rows.index(first), "sentences": [words_of(sentence) for sentence in texts[first["gold"]].split(". ")], "rival": words_of(texts[first["shipped"]]),
                "ownScore": round(match(asked, shipped[NAMES.index(first["gold"])][1]), 6), "rivalScore": first["shippedScore"]}
    long = practice_answer.LONG
    return {"limit": LIMIT, "chunks": chunks, "words": sum(chunk["words"] for chunk in chunks), "neverRead": never_read(CHUNKS), "vectors": {"shipped": len(shipped), "ruled": len(ruled)}, "questions": asked_rows,
            "right": {"shipped": sum(1 for row in asked_rows if row["shipped"] == row["gold"]), "ruled": sum(1 for row in asked_rows if row["ruled"] == row["gold"])}, "featured": featured,
            "practice": {"long": len(words_of(long)), "every": sizes(cut_every(words_of(long), LIMIT)), "parts": sizes(practice_answer.pieces(long, LIMIT))}}
