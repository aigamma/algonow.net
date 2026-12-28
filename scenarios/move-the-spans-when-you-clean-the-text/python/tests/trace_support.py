"""The trace that the animation must replay, derived from the lesson files:
the ticket as it came, the cleaned text and the place of each character that
was kept, and for each span what it marked, what its old places mark in the
cleaned text, where it moved, and what it marks there; then the same for
both versions of the practice variation. And, for the port of the functions
that the animation runs on, what Python gives for other texts."""
import sys

from lesson_support import RUN, tickets
from moved_spans import practice_answer, solution, starter

# Texts made by hand: every kind of blank, characters that look like blanks and are none, a character that
# JavaScript counts as two, and the ends of a text.
BY_HAND = ["", "   ", "a", " a ", "a\t\tb", "a\r\nb", "a\x0b\x0cb", "a\x1c\x1d\x1e\x1fb", "a\x85b", "a\u00a0b", "a\u1680b", "a\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200ab", "a\u2028\u2029b",
           "a\u202f\u205f\u3000b", "a\u200bb", "a\ufeffb", "a\u180eb", "a\u2060b", "a\x1bb", "a\x7fb", "a\u200c\u200db", "ok \U0001f600  A-5512", "\U0001f600\U0001f600 \n x", " \u200b \u00ad \ufeff ", "a \u200b b", "\u00a0\u00a0a"]


def derive_cleaning():
    """What Python gives, for the port to be held against: every character that is a blank, and for texts made by
    hand and for seeded tickets, with and without characters that cannot be seen, the cleaned text, the places, the
    spans moved, what they mark, and the same with the cleaning of the practice answer."""
    made = [(text, ((0, len(text), "all"), (1, 3, "some"))) for text in BY_HAND]
    made += [(text, spans) for text, spans, wanted in tickets(RUN["seed"])[:60]]
    made += [(text, spans) for text, spans, wanted in tickets(RUN["seed"], True)[:60]]
    records = []
    for text, spans in made:
        clean, kept = solution.cleaned(text)
        tidy, places = practice_answer.cleaned(text)
        records.append({"text": text, "clean": clean, "kept": kept, "shipped": " ".join(text.split()), "spans": [list(span) for span in spans], "moved": [list(solution.moved(span, kept)) for span in spans],
                        "marked": [solution.marked(clean, solution.moved(span, kept)) for span in spans], "old": [solution.marked(clean, span) for span in spans],
                        "answer": {"clean": tidy, "kept": places, "marked": [practice_answer.marked(tidy, practice_answer.moved(span, places)) for span in spans]}, "unseen": practice_answer.unseen(text)})
    return {"blanks": [number for number in range(sys.maxunicode + 1) if chr(number).isspace()], "drop": practice_answer.DROP, "texts": records}


def derive_trace():
    text = solution.TEXT
    clean, kept = solution.cleaned(text)
    shipped = " ".join(text.split())
    spans = []
    for span in solution.SPANS:
        new = solution.moved(span, kept)
        spans.append({"label": span[2], "start": span[0], "end": span[1], "marked": solution.marked(text, span), "shipped": solution.marked(shipped, span), "moved": [new[0], new[1]], "now": solution.marked(clean, new)})
    practice = {"text": starter.TEXT, "unseen": starter.unseen(starter.TEXT)}
    for name, module in (("shipped", starter), ("answer", practice_answer)):
        tidy, places = module.cleaned(module.TEXT)
        practice[name] = {"clean": tidy, "kept": places, "marked": [module.marked(tidy, module.moved(span, places)) for span in module.SPANS]}
    return {"text": text, "shipped": shipped, "clean": clean, "kept": kept, "spans": spans, "practice": practice}
