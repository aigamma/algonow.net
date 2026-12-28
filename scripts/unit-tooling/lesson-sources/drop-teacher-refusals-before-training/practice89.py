"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/drop-teacher-refusals-before-training/python/src/refusal_filter')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('# the phrases that a refusal begins with, in small letters'):solution.index('    ("Export my data.", "Open Settings, choose Privacy, and select Export data."),\n]\n')]
assert head.rstrip().endswith('("Why was I charged twice?", "I\'m sorry about that. A second charge is refunded within 5 days."),'), repr(head[-120:])
counting = solution[solution.index('def by_phrase(pairs):'):solution.index('if __name__ == "__main__":')]
assert counting.endswith('            counts[phrase] = counts.get(phrase, 0) + 1\n    return counts\n\n\n'), repr(counting[-80:])

top = '''import sys

'''
more = '''    ("Export my data.", "Open Settings, choose Privacy, and select Export data."),
    ("Reopen my closed ticket.", "Thanks for reaching out. I'm sorry, but I can't help with that."),
    ("The app says it cannot help.", "If the app shows I cannot help with that, update the app and try again."),
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The teacher does not always refuse in its first words. Sometimes it
starts politely: "Thanks for reaching out. I'm sorry, but I can't help
with that." In this file split asks reason for the refusal phrase of a
target. As the file is written, reason looks at the start of the target
only. Change it so that it finds a refusal phrase at the start of any
sentence of the target. A sentence ends with a full stop, an exclamation
mark, or a question mark, followed by a space. A phrase in the middle
of a sentence is no refusal.

Hint: text.split(". ") gives the sentences as a list, once the other
two marks are turned into full stops with replace.

Expected: the eleventh target is dropped, the twelfth is kept, and 8
of the 12 targets are left to train on.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a refusal phrase at the start of
any sentence. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def reason(text):
    """Your change goes here. As shipped: the start of the target only."""
    start = text.strip().lower()
    for phrase in REFUSALS:
        if start.startswith(phrase):
            return phrase
    return None
'''
answer = '''# --- answer begins ---
def reason(text):
    """The refusal phrase that a sentence of the target begins with, or
    None. A sentence ends with a full stop, an exclamation mark, or a
    question mark, followed by a space."""
    marked = text.replace("! ", ". ").replace("? ", ". ")
    for sentence in marked.split(". "):
        start = sentence.strip().lower()
        for phrase in REFUSALS:
            if start.startswith(phrase):
                return phrase
    return None
# --- answer ends ---
'''
split = '''def split(pairs):
    """The pairs to train on, and the pairs that are dropped, each in
    the order of the file."""
    kept = []
    dropped = []
    for prompt, target in pairs:
        if reason(target) is None:
            kept.append((prompt, target))
        else:
            dropped.append((prompt, target))
    return kept, dropped


'''
main = '''if __name__ == "__main__":
    got = reason("Thanks for reaching out. I'm sorry, but I can't help with that.")
    if got != "i'm sorry, but i can't":
        print(f"NOT OK: a refusal after a polite first sentence is a refusal: i'm sorry, but i can't; got {got!r}")
        sys.exit(1)
    got = reason("If the app shows I cannot help with that, update the app.")
    if got is not None:
        print(f"NOT OK: a phrase in the middle of a sentence is no refusal: None; got {got!r}")
        sys.exit(1)
    got = reason("Thanks!   AS AN AI, I cannot open accounts.")
    if got != "as an ai":
        print(f"NOT OK: an exclamation mark ends a sentence too, and capitals hide nothing: as an ai; got {got!r}")
        sys.exit(1)

    kept, dropped = split(PAIRS)
    print(f"{len(PAIRS)} targets from the teacher\\n")
    for number, (prompt, target) in enumerate(PAIRS, start=1):
        decision = "kept" if reason(target) is None else "dropped"
        print(f"{number:<4}{decision:<9}{target.strip()}")
    print(f"\\nby the rule: {len(kept)} targets to train on, {len(dropped)} dropped")
    for phrase, count in by_phrase(dropped).items():
        print(f"  {count} with a sentence that began with: {phrase}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + more + stub + '\n\n' + split + counting + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + more + answer + '\n\n' + split + counting + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Refusal filter lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every decision against one made another way. tests/test_measurements.py holds
the seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "drop-teacher-refusals-before-training"
version = "0.1.0"
description = "Drop the targets that begin with a refusal phrase before a student is trained on a teacher's outputs, and count them by phrase: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
