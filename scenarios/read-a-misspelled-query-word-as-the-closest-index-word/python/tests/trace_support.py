"""The trace that the animation must replay, derived from the lesson files:
for every search the word that the index does not have, the three words
of the index that are closest to it, what the search finds as shipped and
with the rule, what a lower bar would do, and both versions of the
practice variation."""
import difflib

from closest_word import practice_answer, solution, starter

LOW = 0.6


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def derive_trace():
    index = solution.index_of(solution.PAGES)
    vocabulary = list(index)
    searches = []
    for query in solution.SEARCHES:
        typed = query.split()
        unknown = [word for word in typed if word not in index]
        assert len(unknown) == 1, "the picture shows one word that the index does not have for each search"
        word = unknown[0]
        close = [{"word": other, "close": nine(solution.how_close(word, other))} for other in difflib.get_close_matches(word, vocabulary, n=3, cutoff=0.0)]
        words, notes = solution.read(index, query)
        low_words, low_notes = solution.read(index, query, LOW)
        searches.append({"query": query, "unknown": word, "close": close, "read": solution.closest(word, index), "shipped": solution.found(index, typed), "words": words, "pages": solution.found(index, words), "note": notes[0],
                         "low": {"read": solution.closest(word, index, LOW), "pages": solution.found(index, low_words), "note": low_notes[0]}})

    practice_index = starter.index_of(starter.PAGES)
    word = "erport"
    tied = [{"word": other, "close": nine(starter.how_close(word, other))} for other in difflib.get_close_matches(word, list(practice_index), n=2, cutoff=starter.BAR)]
    return {"pages": len(solution.PAGES), "words": len(index), "bar": solution.BAR, "low": LOW, "searches": searches,
            "practice": {"word": word, "close": tied, "shipped": starter.closest(word, practice_index), "answer": practice_answer.closest(word, practice_index)}}
