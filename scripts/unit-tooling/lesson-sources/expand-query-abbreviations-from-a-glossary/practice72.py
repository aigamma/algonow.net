"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/expand-query-abbreviations-from-a-glossary/python/src/query_glossary')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("ADDED = 0.5"):solution.index("GLOSSARY = {")]
assert data.endswith(']\n\n'), repr(data[-40:])
middle = solution[solution.index("# Each query with the page that answers it."):solution.index("def expand(typed, glossary):")]
assert middle.endswith('    return out\n\n\n'), repr(middle[-40:])
rest = solution[solution.index("def holds(page_words, phrase):"):solution.index('if __name__ == "__main__":')]
assert rest.endswith('    return right\n\n\n'), repr(rest[-40:])

top = '''import sys

'''
glossary = '''# The practice glossary: a word can have several long forms.
GLOSSARY = {
    "pto": ["paid time off", "annual leave"],
    "sso": ["single sign on"],
    "2fa": ["two factor authentication"],
    "wfh": ["work from home", "remote work"],
}

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The handbook has more than one way to write a thing out: paid time off is
also annual leave, and work from home is also remote work. So the
glossary of this file gives each abbreviation a list of long forms. As
this file is written, expand adds only the first long form of a word.
Change it so that it adds every long form of each typed word that the
glossary knows: in the order of the query, then in the order of the
glossary, and each long form once.

Hint: a loop inside the loop goes over the list of one word. The function
once, which is in the file, keeps the first of two equal items.

Expected: the two queries about wfh also find the page about remote work,
and the two about pto also find the page about annual leave: 14 pages in
all, where the first long forms found 10.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every long form of a typed word is
added. Everything outside the marked region is the practice starter,
unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def expand(typed, glossary):
    """Your change goes here. As shipped only the first long form of a
    word is added."""
    added = []
    for word in typed:
        if word in glossary:
            added.append(glossary[word][0])
    return once(added)
'''
answer = '''# --- answer begins ---
def expand(typed, glossary):
    """The long forms to add: every long form of each typed word that the
    glossary knows, in the order of the query and then of the glossary,
    each once."""
    added = []
    for word in typed:
        if word in glossary:
            for phrase in glossary[word]:
                added.append(phrase)
    return once(added)
# --- answer ends ---
'''
main = '''

''' + rest + '''if __name__ == "__main__":
    got = expand(["wfh"], GLOSSARY)
    if got != ["work from home", "remote work"]:
        print(f"NOT OK: every long form of a typed word is added; for wfh got {got!r}")
        sys.exit(1)
    shared = {"pto": ["paid time off", "annual leave"], "leave": ["annual leave", "time off"]}
    got = expand(["pto", "leave"], shared)
    if got != ["paid time off", "annual leave", "time off"]:
        print(f"NOT OK: a long form that two typed words share is added once; got {got!r}")
        sys.exit(1)
    got = expand(["wfh", "pto"], GLOSSARY)
    if got != ["work from home", "remote work", "paid time off", "annual leave"]:
        print(f"NOT OK: the long forms come in the order of the query, and then of the glossary; got {got!r}")
        sys.exit(1)
    got = expand(["laptop", "sso"], GLOSSARY)
    if got != ["single sign on"]:
        print(f"NOT OK: a typed word that the glossary does not know adds nothing; got {got!r}")
        sys.exit(1)

    forms = 0
    for word in GLOSSARY:
        forms += len(GLOSSARY[word])
    print(f"{len(PAGES)} pages, {len(GLOSSARY)} abbreviations with {forms} long forms in the glossary, {len(QUERIES)} queries")
    print(f"\\n{'query':<13}with every long form of the glossary")
    pages_found = 0
    for query, answer in QUERIES:
        found = search(query, PAGES, GLOSSARY)
        pages_found += len(found)
        print(f"{query:<13}{shown(found)}")
    print(f"\\npages found for the {len(QUERIES)} queries: {pages_found}")
    print(f"queries that have their page first: {first_right(QUERIES, PAGES, GLOSSARY)} of {len(QUERIES)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + glossary + middle + stub + '\n\n' + main.lstrip('\n'), encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + glossary + middle + answer + '\n\n' + main.lstrip('\n'), encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Query glossary lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every result against a search written another way, which finds a phrase by
sliding along the words of a page. tests/test_measurements.py holds the seeded
property checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "expand-query-abbreviations-from-a-glossary"
version = "0.1.0"
description = "Look each typed word of a query up in a glossary, add its long form as a phrase that counts half, and compare the pages found with the words as typed: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
