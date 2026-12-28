"""Lesson 158, before anything is written: a streamed reply decoded chunk by chunk, alone and in step."""
import codecs, random

REPLY = "Votre remboursement de 12 \u20ac est pr\u00eat."
CUTS = [10, 27, 37]


def chunks_of(data, cuts):
    chunks = []
    start = 0
    for cut in cuts + [len(data)]:
        chunks.append(data[start:cut])
        start = cut
    return chunks


def decoded_alone(chunks):
    texts = []
    for chunk in chunks:
        texts.append(chunk.decode("utf-8", errors="replace"))
    return texts


def decoded_in_step(chunks):
    decoder = codecs.getincrementaldecoder("utf-8")()
    texts = []
    for chunk in chunks:
        texts.append(decoder.decode(chunk))
    decoder.decode(b"", final=True)
    return texts


data = REPLY.encode("utf-8")
print(len(REPLY), "characters,", len(data), "bytes", [hex(b) for b in data[24:30]], [hex(b) for b in data[34:40]])
chunks = chunks_of(data, CUTS)
for chunk, alone, step in zip(chunks, decoded_alone(chunks), decoded_in_step(chunks)):
    print(f"  {chunk!r:<30}{ascii(alone):<32}{ascii(step)}")
print("marks", "".join(decoded_alone(chunks)).count("\ufffd"), "same", "".join(decoded_in_step(chunks)) == REPLY)
try:
    decoded_in_step(chunks[:3])
except UnicodeDecodeError as error:
    print("cut stream:", type(error).__name__, "|", error.reason, "|", error.start, error.end, error.object)
try:
    for chunk in chunks:
        chunk.decode("utf-8")
except UnicodeDecodeError as error:
    print("strict alone:", error.reason, error.start, error.end)
replacing = codecs.getincrementaldecoder("utf-8")(errors="replace")
print([ascii(replacing.decode(c)) for c in [b"ab\xffcd", b"pr\xc3"]], ascii(replacing.decode(b"", final=True)))
print(ascii(b"\x82\xac est pr\xc3".decode("utf-8", "replace")), ascii(b"\xe2".decode("utf-8", "replace")), ascii(b"\xe2\x82".decode("utf-8", "replace")), ascii(b"\xf0\x9f\x98".decode("utf-8", "replace")), ascii(b"\x9f\x98\x80".decode("utf-8", "replace")))
