"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/group-a-sorted-stream-and-refuse-one-that-is-not/python/src/sorted_groups')

top = '''import heapq
import sys

# the usage records of one day as they came: two files, each sorted by
# customer. A record is a customer and the tokens of one request.
FIRST = [("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000), ("cedar", 300)]
SECOND = [("acme", 400), ("birch", 500), ("dune", 900)]


def customer_of(record):
    """The customer of a record: what the files are sorted by."""
    return record[0]


def groups(stream):
    """The rule: the total of every customer of a sorted stream. A
    customer that comes after a later one raises a ValueError that says
    where."""
    out = []
    current = None
    total = 0
    for place, (customer, tokens) in enumerate(stream, start=1):
        if customer != current:
            if current is not None:
                if customer < current:
                    raise ValueError(f"record {place} is {customer}, after {current}: "
                                     "the stream is not sorted by customer")
                out.append((current, total))
            current = customer
            total = 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out


def told(pairs):
    """Customers and their totals as one line of text."""
    parts = []
    for customer, total in pairs:
        parts.append(f"{customer} {total}")
    return ", ".join(parts)


def used(stream):
    """The tokens of every record of a stream."""
    count = 0
    for customer, tokens in stream:
        count += tokens
    return count


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The records of the day come as two files, each sorted by customer. As the
file is written, read gives the records of the first file and then those
of the second, and the job stops at the first record of the second file.
Change read so that it gives the records of both files in their common
order, so that the job can add them up in one pass. Every record must be
there once, also two requests of one customer with as many tokens, and
the two lists that read is given are not changed. The standard library
has heapq.merge for sorted lists, and it takes a key: customer_of.

Expected: acme 2400, birch 1000, cedar 2300, dune 900
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the records of two sorted files are
read in their common order. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def read(first, second):
    """Your change goes here. As shipped: the records of the first file,
    and then those of the second."""
    return first + second


'''
answer = '''# --- answer begins ---
def read(first, second):
    """The records of two sorted files in their common order: the next
    record is always the one of the two waiting records whose customer
    comes first."""
    return list(heapq.merge(first, second, key=customer_of))
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    first = list(FIRST)
    second = list(SECOND)
    stream = list(read(first, second))
    try:
        totals = groups(stream)
    except ValueError as error:
        print(f"NOT OK: the job stops: {error}")
        sys.exit(1)
    if sorted(stream) != sorted(FIRST + SECOND):
        print(f"NOT OK: {len(stream)} records are read, of {len(FIRST) + len(SECOND)}; "
              "two requests of one customer with as many tokens are two records")
        sys.exit(1)
    if first != FIRST or second != SECOND:
        print("NOT OK: read changed a list that it was given; return a new list")
        sys.exit(1)

    print(f"{len(stream)} records in their common order")
    print(told(totals))
    billed = sum(dict(totals).values())
    print(f"{billed} tokens are billed, of {used(FIRST) + used(SECOND)} that were used")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Sorted groups lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py adds up a seeded day of usage in
four files with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "group-a-sorted-stream-and-refuse-one-that-is-not"
version = "0.1.0"
description = "Totals for each key of a sorted stream are added up in one pass, and a key that comes after a later one stops the job with an error that says where: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
