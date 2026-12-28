"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/split-a-chunk-the-embedder-cannot-read-whole/python/src/embed_limit')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

words = block('def words_of(text):', 'def embed(words):')
shipped = block('def pieces(text, limit):', 'def by_the_rule(chunks):')
assert 'return text.lower()' in words and 'raise ValueError' in shipped and shipped.rstrip().endswith('return parts')

top = '''import math
import sys

LIMIT = 20        # the words the stand-in embedder of the worked example reads

# One sentence of 45 words, which is more than the embedder reads.
LONG = ("If the card was closed before the refund was sent, the bank that issued it forwards "
        "the money to the account that replaced it, which can take up to ten business days "
        "and is shown on the next statement as a transfer from the card")
TEXT = ("A closed card can be replaced on the billing page. Seats can be added at any time. "
        + LONG + ". A transfer by wire can be requested from billing.")


''' + words
starter_doc = '''"""Practice: change one behavior of the worked example.

pieces packs whole sentences into pieces that the embedder can read. As
the file is written, a sentence that is itself longer than the limit is
refused with an error. Help pages do have such sentences. Change pieces
so that a sentence that is too long is cut into parts of nearly equal
length: as few parts as fit the limit, and no part more than one word
longer than another. A cut every 20 words would leave a last part of 5
words here, and a vector of a few words matches almost any question. The
parts of a cut sentence stand as pieces of their own, and all other
sentences are packed as before.

Expected: a sentence of 45 words and a limit of 20: pieces of 15, 15, 15 words
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a sentence that is longer than the
limit is cut into parts of nearly equal length. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = shipped.replace('''    """Whole sentences, packed into pieces of at most `limit` words. A
    text that fits comes back as one piece."""
''', '''    """Your change goes here. As shipped: whole sentences, packed into
    pieces of at most `limit` words, and an error for a sentence that is
    longer than the limit."""
''')
assert 'Your change goes here' in stub
answer = '''# --- answer begins ---
def pieces(text, limit):
    """Whole sentences, packed into pieces of at most `limit` words. A
    sentence that is longer than the limit is cut into parts of nearly
    equal length, which stand as pieces of their own."""
    parts = []
    piece = []
    for sentence in text.split(". "):
        words = words_of(sentence)
        if len(words) > limit:
            if piece:
                parts.append(piece)
                piece = []
            start = 0
            for left in range(math.ceil(len(words) / limit), 0, -1):
                size = math.ceil((len(words) - start) / left)
                parts.append(words[start:start + size])
                start += size
            continue
        if len(piece) + len(words) > limit:
            parts.append(piece)
            piece = []
        piece = piece + words
    if piece:
        parts.append(piece)
    return parts
# --- answer ends ---


'''
main = '''def sizes(parts):
    """The lengths of the pieces, for a line of output."""
    shown = []
    for piece in parts:
        shown.append(str(len(piece)))
    return ", ".join(shown)


if __name__ == "__main__":
    try:
        got = pieces(TEXT, LIMIT)
    except ValueError as error:
        print("NOT OK: a sentence that is too long is cut, and not refused; "
              f"got ValueError: {error}")
        sys.exit(1)
    joined = []
    longest = 0
    for piece in got:
        joined = joined + piece
        longest = max(longest, len(piece))
    if joined != words_of(TEXT) or longest > LIMIT:
        print(f"NOT OK: every word once and in order, and no piece over {LIMIT} words; "
              f"got {len(joined)} of {len(words_of(TEXT))} words in pieces of {sizes(got)}")
        sys.exit(1)
    got = pieces(LONG, LIMIT)
    if sizes(got) != "15, 15, 15":
        print(f"NOT OK: 45 words and a limit of 20 give three parts of 15; got {sizes(got)}")
        sys.exit(1)
    got = pieces(" ".join(words_of(LONG)[:43]), 7)
    shortest = 7
    for piece in got:
        shortest = min(shortest, len(piece))
    if len(got) != 7 or shortest < 6:
        print(f"NOT OK: 43 words and a limit of 7 give seven parts of 6 or 7; got {sizes(got)}")
        sys.exit(1)
    got = pieces(TEXT, LIMIT)
    if sizes(got) != "17, 15, 15, 15, 9":
        print("NOT OK: the short sentences are packed as before, 17, 15, 15, 15, 9; "
              f"got {sizes(got)}")
        sys.exit(1)

    print(f"a sentence of 45 words and a limit of 20: pieces of {sizes(pieces(LONG, LIMIT))} words")
    print(f"the whole text: pieces of {sizes(pieces(TEXT, LIMIT))} words")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Embedder limit lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the functions against ones made another way. tests/test_measurements.py asks
1,500 seeded questions of 300 seeded chunks. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "split-a-chunk-the-embedder-cannot-read-whole"
version = "0.1.0"
description = "A chunk measured against the limit of the embedder before it is embedded, and split into pieces of whole sentences that fit, so that every word is in some vector: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
