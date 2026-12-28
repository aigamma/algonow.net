"""Variants of the ticket of the worked example."""
import bisect
from explore160 import cleaned, moved, ENTITIES

for text in ["Order A-5512 has not arrived.  Please send it to Ana Ruiz,\n\n12 Mill Lane.  Thanks",
             "Order A-5512 has not arrived.  Please send it to Ana Ruiz,\n\n   12 Mill Lane.\tThanks",
             "Order A-5512 is late.  Please send it to Ana Ruiz,\n   12 Mill Lane.\n\nThanks",
             "Order A-5512 is late.  Send it to Ana Ruiz,\n    12 Mill Lane.\n\nThank you",
             "Order A-5512 is late.  Send it to Ana Ruiz,\r\n    12 Mill Lane.\r\n\r\nThank you "]:
    spans = []
    for label, words in ENTITIES:
        start = text.index(words)
        spans.append((start, start + len(words), label))
    clean, kept = cleaned(text)
    assert clean == " ".join(text.split())
    print(len(text), len(clean), spans, repr(text))
    for span in spans:
        start, end, label = span
        new_start, new_end, _ = moved(span, kept)
        print(f"  {label:<8} {text[start:end]!r:<16} {clean[start:end]!r:<16} {clean[new_start:new_end]!r:<16} {start}:{end} -> {new_start}:{new_end}")
