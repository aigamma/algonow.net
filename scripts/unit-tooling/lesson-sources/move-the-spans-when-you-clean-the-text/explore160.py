"""A first look at the worked example of lesson 160: a ticket with untidy blanks, three labeled spans, the cleaned
text, and what the old offsets spell in it."""
import bisect

TEXT = "Order A-5512 has not arrived.  Please send it to  Ana Ruiz,\n12 Mill Lane.  Thanks"
ENTITIES = [("order", "A-5512"), ("name", "Ana Ruiz"), ("address", "12 Mill Lane")]


def cleaned(text):
    letters = []
    kept = []
    for place, letter in enumerate(text):
        if letter.isspace():
            if letters and letters[-1] != " ":
                letters.append(" ")
                kept.append(place)
            continue
        letters.append(letter)
        kept.append(place)
    if letters and letters[-1] == " ":
        letters.pop()
        kept.pop()
    return "".join(letters), kept


def moved(span, kept):
    start, end, label = span
    return bisect.bisect_left(kept, start), bisect.bisect_left(kept, end), label


spans = []
for label, words in ENTITIES:
    start = TEXT.index(words)
    spans.append((start, start + len(words), label))
clean, kept = cleaned(TEXT)
assert clean == " ".join(TEXT.split())
print(len(TEXT), len(clean), spans)
print(repr(clean))
for span in spans:
    start, end, label = span
    new_start, new_end, _ = moved(span, kept)
    print(f"{label:<8} {TEXT[start:end]!r:<16} {clean[start:end]!r:<16} {clean[new_start:new_end]!r:<16} {start}:{end} -> {new_start}:{new_end}")
