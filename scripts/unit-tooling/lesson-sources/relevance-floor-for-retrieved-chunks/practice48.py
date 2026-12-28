import pathlib
pkg = pathlib.Path('scenarios/relevance-floor-for-retrieved-chunks/python/src/relevance_floor')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("K = 3"):solution.index("def top_k_shipped(")]
rule = solution[solution.index("def top_k(scores, k, floor):"):solution.index('if __name__ == "__main__":')]
assert data.endswith("key=lambda item: (-item[1], item[0]))\n\n\n") and rule.endswith('    return "  ".join(words)\n\n\n')

starter_doc = '''"""Practice: change one behavior of the worked example.

A chunk can be above the floor and still be far behind the best one: for
the first question the best chunk scores 0.82 and the second 0.58. Write
top_k_close: like top_k, and a chunk also has to reach `ratio` times the
score of the best chunk.

Hint: the chunks come in order, so the best one that was kept is kept[0],
and its score is kept[0][1]. Stop at the first chunk whose score is below
ratio times that. Ask `if kept and ...`, so that an empty list is never
looked into.

Expected: with a ratio of 0.8, the first question keeps c1 alone, and the
fourth keeps c5 and c6.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

RATIO = 0.8         # a chunk has to reach this share of the best chunk's score
'''
answer_doc = '''"""Answer to the practice variation: top_k_close also stops at the first
chunk that is far below the best one. Everything outside the marked region
is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

RATIO = 0.8         # a chunk has to reach this share of the best chunk's score
'''
stub = '''def top_k_close(scores, k, floor, ratio):
    """Your change goes here. As shipped the ratio is not looked at."""
    return top_k(scores, k, floor)
'''
answer = '''# --- answer begins ---
def top_k_close(scores, k, floor, ratio):
    """Like top_k, and a chunk also has to reach `ratio` times the score
    of the best chunk."""
    kept = []
    for chunk, score in ranked(scores):
        if score < floor or len(kept) >= k:
            break
        if kept and score < ratio * kept[0][1]:
            break
        kept.append((chunk, score))
    return kept
# --- answer ends ---
'''
main = '''def names(hits):
    """The chunks of a result as text, or the word none."""
    words = []
    for chunk, score in hits:
        words.append(chunk)
    return " ".join(words) or "none"


if __name__ == "__main__":
    first = top_k_close(QUESTIONS[0]["scores"], K, FLOOR, RATIO)
    if names(first) != "c1":
        print(f"NOT OK: for q1 the best chunk scores 0.82, and 0.58 is below {RATIO} times that, so c1 is kept alone; got: {names(first)}")
        sys.exit(1)
    fourth = top_k_close(QUESTIONS[3]["scores"], K, FLOOR, RATIO)
    if names(fourth) != "c5 c6":
        print(f"NOT OK: for q4 the best chunk scores 0.71, so 0.68 stays and 0.44 does not; got: {names(fourth)}")
        sys.exit(1)
    steps = top_k_close({"a": 1.0, "b": 0.85, "c": 0.72}, K, FLOOR, RATIO)
    if names(steps) != "a b":
        print(f"NOT OK: every chunk is measured against the best one, so of the scores 1.0, 0.85, and 0.72 the last is cut; got: {names(steps)}")
        sys.exit(1)
    none = top_k_close(QUESTIONS[1]["scores"], K, FLOOR, RATIO)
    whole = top_k_close(QUESTIONS[3]["scores"], K, FLOOR, 0)
    if none != [] or whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):
        print(f"NOT OK: the floor still holds, so q2 gets no chunk, and with a ratio of 0 nothing more is cut; got: {names(none)}, and: {names(whole)}")
        sys.exit(1)

    print(f"at most {K} chunks, a floor of {FLOOR:.2f}, and {RATIO} of the best score\\n")
    for question in QUESTIONS:
        hits = top_k_close(question["scores"], K, FLOOR, RATIO)
        before = top_k(question["scores"], K, FLOOR)
        print(f"{question['id']}  with the floor: {shown(before) or 'no chunk':<27}  close to the best: {shown(hits) or 'no chunk'}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + rule + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + rule + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Relevance floor lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every selection against one written another way, which filters first and sorts
afterwards. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "relevance-floor-for-retrieved-chunks"
version = "0.1.0"
description = "Return at most k retrieved chunks that reach a floor of similarity, and none when no chunk does: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
