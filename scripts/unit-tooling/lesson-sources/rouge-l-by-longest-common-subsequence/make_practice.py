import pathlib
pkg = pathlib.Path('scenarios/rouge-l-by-longest-common-subsequence/python/src/rouge_l/')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index('REFERENCE = "The customer asked'):solution.index("def f1(")]
assert data.endswith("    return table\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

A score of 0.40 does not say which words were found in order. The table
knows. Write lcs_words: it walks back through the table from its last entry
and returns the longest common subsequence itself, as a list of words.

Hint: start at the last row and the last column. When the two words there
are the same, that word belongs to the subsequence: put it in the list, and
go one row up and one column left. When they are not, go up if the entry
above is at least as large as the entry to the left, and go left otherwise.
Stop at the first row or the first column. The words come out last to
first, so reverse the list at the end.

Expected: for the jumbled summary the words are customer, asked, of, the.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

'''
answer_doc = '''"""Answer to the practice variation: lcs_words walks back through the table
and returns the words that matched. Everything outside the marked region is
the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

'''
stub = '''def lcs_words(first, second):
    """Your change goes here. As shipped it finds no words."""
    return []
'''
answer = '''# --- answer begins ---
def lcs_words(first, second):
    """The longest common subsequence itself, found by walking back through
    the table from its last entry."""
    table = lcs_table(first, second)
    i = len(first)
    j = len(second)
    found = []
    while i > 0 and j > 0:
        if first[i - 1] == second[j - 1]:
            found.append(first[i - 1])
            i -= 1
            j -= 1
        elif table[i - 1][j] >= table[i][j - 1]:
            i -= 1
        else:
            j -= 1
    found.reverse()
    return found
# --- answer ends ---
'''
main = '''def in_order(part, whole):
    """True when the items of `part` are in `whole`, in the same order."""
    place = 0
    for item in part:
        while place < len(whole) and whole[place] != item:
            place += 1
        if place == len(whole):
            return False
        place += 1
    return True


if __name__ == "__main__":
    theirs = words(REFERENCE)
    for name, text in CANDIDATES:
        ours = words(text)
        found = lcs_words(ours, theirs)
        longest = lcs_table(ours, theirs)[-1][-1]
        if len(found) != longest:
            print(f"NOT OK: the {name} summary has {longest} words in common with the reference in the same order; got {len(found)}: {' '.join(found) or 'nothing'}")
            print("Walk back from the last entry of the table: take a word when the two are the same, and otherwise go to the larger neighbor.")
            sys.exit(1)
        if not in_order(found, ours) or not in_order(found, theirs):
            print(f"NOT OK: the words have to stand in this order in both texts; for the {name} summary got {' '.join(found)}")
            sys.exit(1)

    print(f"reference: {REFERENCE}")
    for name, text in CANDIDATES:
        found = lcs_words(words(text), theirs)
        print(f"{name:<8}{len(found):>2} words in order: {' '.join(found)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""ROUGE-L lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the table against a search that tries every subsequence.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "rouge-l-by-longest-common-subsequence"
version = "0.1.0"
description = "Score a summary with ROUGE-L, from the longest common subsequence of its words and those of a reference, found with a table: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
