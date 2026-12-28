"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/decode-a-stream-without-breaking-a-character/python/src/stream_decode')

top = r'''import codecs
import sys

STREAMS = {
    "cut": [b"re\xc3", b"\xa7u envoy\xc3", b"\xa9"],
    "bad byte": [b"re\xc3\xa7u \xff", b"envoy\xc3\xa9"],
    "ends early": [b"re\xc3\xa7u envoy\xc3"],
}
MARK = "\ufffd"


'''
starter_doc = r'''"""Practice: change one behavior of the worked example.

The worked example raises UnicodeDecodeError when a stream has a byte
that is no UTF-8 at all, or ends inside a character. For a file that is
loaded, that is right. For a reply that a customer is reading, it means
that the rest of the reply is lost. Change relayed so that a byte that
cannot be read becomes one mark and the rest arrives, while a character
that is cut by a read still arrives whole. relayed gives one text for
each read, as it arrives, and one more for the end of the stream: a
mark when the stream ended inside a character, and an empty text
otherwise.

Expected:   bad byte    're\\xe7u \\ufffd', 'envoy\\xe9', ''
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a byte that cannot be read becomes
one mark, a character that is cut by a read arrives whole, and the end
of the stream has a text of its own. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def relayed(reads):
    """Your change goes here. As shipped: the worked example, which
    raises UnicodeDecodeError for a byte that cannot be read."""
    decoder = codecs.getincrementaldecoder("utf-8")()
    texts = []
    for read in reads:
        texts.append(decoder.decode(read))
    decoder.decode(b"", final=True)
    return texts


'''
answer = '''# --- answer begins ---
def relayed(reads):
    """One text for each read, and one for the end of the stream. The
    decoder keeps the bytes of an unfinished character, and writes one
    mark for bytes that cannot be read, also at the end of the stream."""
    decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
    texts = []
    for read in reads:
        texts.append(decoder.decode(read))
    texts.append(decoder.decode(b"", final=True))
    return texts
# --- answer ends ---


'''
main = r'''def shown(texts):
    """The texts of a stream in a row, as ASCII."""
    parts = []
    for text in texts:
        parts.append(ascii(text))
    return ", ".join(parts)


if __name__ == "__main__":
    try:
        got = relayed(STREAMS["bad byte"])
    except UnicodeDecodeError:
        print("NOT OK: relayed raised UnicodeDecodeError for a byte that cannot be read; "
              "the customer gets the rest of the reply, with one mark where the byte was")
        sys.exit(1)
    if "".join(got) != "re\u00e7u \ufffdenvoy\u00e9":
        print(f"NOT OK: the stream with a bad byte became {ascii(''.join(got))}; "
              "one mark stands where the byte was, and nothing else is changed")
        sys.exit(1)
    got = relayed(STREAMS["cut"])
    if MARK in "".join(got):
        print(f"NOT OK: the stream with cut characters became {ascii(''.join(got))}; "
              "a character that is cut by a read arrives whole")
        sys.exit(1)
    got = relayed(STREAMS["ends early"])
    if "".join(got) != "re\u00e7u envoy\ufffd":
        print(f"NOT OK: the stream that ends inside a character became {ascii(''.join(got))}; "
              "it ends with one mark, so that the customer sees that something is missing")
        sys.exit(1)
    got = relayed(STREAMS["cut"])
    if got != ["re", "\u00e7u envoy", "\u00e9", ""]:
        print(f"NOT OK: the stream with cut characters came as {shown(got)}; "
              "one text for each read, as it arrives, and one for the end of the stream")
        sys.exit(1)

    print(f"{len(STREAMS)} streams; a byte that cannot be read becomes one mark, "
          "and the rest of the reply arrives")
    for name, reads in STREAMS.items():
        print(f"  {name:<12}{shown(relayed(reads))}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc.replace('\\\\', '\\') + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Stream decoding lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on seeded
replies in three kinds of writing, cut at seeded places. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "decode-a-stream-without-breaking-a-character"
version = "0.1.0"
description = "The bytes of a streamed reply are turned into text by one decoder that keeps the bytes of an unfinished character until the next read, beside the way that decodes each read alone: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
