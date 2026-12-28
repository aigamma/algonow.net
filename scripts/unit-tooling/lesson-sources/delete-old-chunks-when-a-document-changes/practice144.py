"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/delete-old-chunks-when-a-document-changes/python/src/chunk_sync')

top = '''import sys

# the index as the night before left it
INDEX = {
    "refunds#1": "Refunds are for annual plans.",
    "refunds#2": "Ask for a refund in the billing page.",
    "refunds#3": "A refund takes five days to arrive.",
    "refunds#4": "Refunds are possible within 60 days.",
    "refunds#5": "After 60 days a credit is given.",
    "exports#1": "An export has up to 10,000 rows.",
    "exports#2": "Exports are made as CSV files.",
    "trials#1": "A trial lasts 14 days.",
    "trials#2": "A trial needs no card.",
    "faq#1": "Plans are billed by the month.",
    "faq#2": "A seat is one person.",
}

# the documents of tonight. None: the document could not be read. An empty
# list: the page is there and has no text. Not listed: it was taken down.
TONIGHT = {
    "refunds": ["Refunds are for annual plans.",
                "Refunds are possible within 30 days.",
                "Ask for a refund in the billing page."],
    "exports": None,
    "trials": [],
}


def chunk_id(name, place):
    """The name a chunk is filed under: its document and its place."""
    return f"{name}#{place}"


def document_of(key):
    """The document of a chunk: its name up to the last # sign."""
    return key.rsplit("#", 1)[0]


def write(index, name, chunks):
    """Write a document again: the chunks that the index holds for it and
    the new text does not have are removed, and then its chunks are
    written. Returns the names of the chunks that were removed."""
    keep = []
    for place in range(1, len(chunks) + 1):
        keep.append(chunk_id(name, place))
    removed = []
    for key in sorted(index):
        if document_of(key) == name and key not in keep:
            removed.append(key)
    for key in removed:
        del index[key]
    for place, text in enumerate(chunks, start=1):
        index[chunk_id(name, place)] = text
    return removed


def held(index, name):
    """The chunks that the index holds for a document."""
    count = 0
    for key in index:
        if document_of(key) == name:
            count += 1
    return count


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Tonight the help center could not be read for one document: the job got
None in place of its text. As the file is written, nightly takes None for
a document with no text, and removes every chunk of it. So one bad night
at the source empties a document that nobody changed. Change nightly so
that a document that could not be read keeps its chunks and is named in
the list of unread documents. A page that is there and has no text is
another matter: its chunks are removed, as before. So are those of a
document that is no longer listed.

Expected: 6 chunks removed; exports could not be read and keeps its 2 chunks
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a document that could not be read
keeps its chunks, and is reported. Everything outside the marked region
is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def nightly(index, documents):
    """Your change goes here. As shipped: a document that could not be
    read, which is None here, is written as a document with no text.
    Returns the names of the chunks that were removed, and the names of
    the documents that could not be read."""
    removed = []
    unread = []
    for name in documents:
        chunks = documents[name]
        if chunks is None:
            chunks = []
        removed += write(index, name, chunks)
    gone = []
    for key in sorted(index):
        if document_of(key) not in documents:
            gone.append(key)
    for key in gone:
        del index[key]
    return removed + gone, unread


'''
answer = '''# --- answer begins ---
def nightly(index, documents):
    """Bring the index up to the documents of tonight. A document that
    could not be read, which is None here, keeps its chunks. Returns the
    names of the chunks that were removed, and the names of the documents
    that could not be read."""
    removed = []
    unread = []
    for name in documents:
        chunks = documents[name]
        if chunks is None:
            unread.append(name)
            continue
        removed += write(index, name, chunks)
    gone = []
    for key in sorted(index):
        if document_of(key) not in documents:
            gone.append(key)
    for key in gone:
        del index[key]
    return removed + gone, unread
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    index = dict(INDEX)
    removed, unread = nightly(index, TONIGHT)
    lost = 2 - held(index, "exports")
    if lost != 0:
        print(f"NOT OK: exports could not be read tonight, and {lost} of its 2 chunks were "
              "removed; a document that could not be read keeps its chunks")
        sys.exit(1)
    if held(index, "trials") != 0:
        print(f"NOT OK: the page of trials has no text tonight, and {held(index, 'trials')} of its "
              "chunks are still in the index; None is not the same as an empty list")
        sys.exit(1)
    if held(index, "faq") != 0:
        print(f"NOT OK: faq is no longer listed, and {held(index, 'faq')} of its chunks are still "
              "in the index")
        sys.exit(1)
    if unread != ["exports"]:
        print(f"NOT OK: the documents that could not be read are exports and no other; "
              f"this gives {unread}")
        sys.exit(1)

    print(f"{len(removed)} chunks removed; {unread[0]} could not be read and keeps its "
          f"{held(index, unread[0])} chunks")
    print(f"removed: {', '.join(removed)}")
    print(f"the index holds {len(index)} chunks")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Chunk sync lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py keeps a seeded index for a year with
the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "delete-old-chunks-when-a-document-changes"
version = "0.1.0"
description = "When a document is written to a search index again, the chunks that the index holds for it and the new text does not have are removed, and so are the chunks of a document that was taken down: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
