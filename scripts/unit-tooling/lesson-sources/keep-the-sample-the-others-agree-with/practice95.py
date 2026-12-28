"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/keep-the-sample-the-others-agree-with/python/src/agreed_sample')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def segment(start, end):
    return solution[solution.index(start):solution.index(end)]

words_def = segment('def words(text):', 'def overlap(one, other):')
shipped = segment('def overlap(one, other):', 'def agreement(samples):')
agreement_def = segment('def agreement(samples):', 'def first(samples):')
agreed_def = segment('def agreed(samples):', 'if __name__ == "__main__":')

top = '''import sys

SAMPLES = {
    "How long does a refund take?": [
        "A refund takes 30 business days to arrive.",
        "A refund takes 5 business days.",
        "Refunds take 5 days to arrive.",
    ],
    "How many seats does the team plan have?": [
        "The team plan has 10 seats.",
        "The team plan has 10 seats and you can add more.",
        "The team plan has 25 seats.",
    ],
    "When is support open?": [
        "Support is open from 9 to 17 on weekdays.",
        "Support is open 9 to 17.",
        "We are open from 9 to 17 on weekdays.",
    ],
    "How do I reset my password?": [
        "Use the reset link on the sign in page.",
        "Use the reset link on the sign in page of the app.",
        "Open the sign in page and use the reset link.",
    ],
}
# the samples that a person who read all twelve marked as off: a wrong number
OFF = {
    "A refund takes 30 business days to arrive.",
    "The team plan has 25 seats.",
}


'''
numbers_def = '''def numbers(text):
    """The numbers of a text, as a set of its words that are digits."""
    out = set()
    for word in words(text):
        if word.isdigit():
            out.add(word)
    return out


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A sample can go off by one word: 30 days where the others say 5. It
shares nearly all its words with the others, so the overlap does not
see it, and as the file is written such a sample is kept for the first
prompt. Change overlap so that two texts which state different numbers
do not agree at all: their overlap is 0.0. Two texts with the same
numbers, or with no numbers, are compared as before.

Hint: numbers(text) gives the numbers of a text as a set. Compare the
two sets with != before anything else.

Expected: 0 of 4 kept samples were marked as off.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: two texts that state different
numbers do not agree at all. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = shipped.replace('''    """How much two texts share: the words that both have, as a share of
    all words that either has. From 0.0 to 1.0."""
''', '''    """Your change goes here. As shipped: the words that both texts have,
    as a share of all words that either has. From 0.0 to 1.0."""
''')
assert stub != shipped
answer = '''# --- answer begins ---
def overlap(one, other):
    """How much two texts share, from 0.0 to 1.0. Two texts that state
    different numbers do not agree at all."""
    if numbers(one) != numbers(other):
        return 0.0
    both = words(one) & words(other)
    either = words(one) | words(other)
    return len(both) / len(either) if either else 0.0
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = overlap("A refund takes 5 business days.", "A refund takes 30 business days.")
    if got != 0.0:
        print(f"NOT OK: 5 days and 30 days are two answers, so their overlap is 0.0; got {got:.2f}")
        sys.exit(1)
    got = overlap("Use the reset link.", "Use the reset link on the page.")
    if round(got, 2) != 0.67:
        print(f"NOT OK: two texts without numbers share words as before: 0.67; got {got:.2f}")
        sys.exit(1)
    got = overlap("It takes 5 to 7 days.", "It takes 5 days.")
    if got != 0.0:
        print(f"NOT OK: 5 to 7 days and 5 days are two answers as well: 0.0; got {got:.2f}")
        sys.exit(1)

    print(f"{len(SAMPLES)} prompts, 3 teacher samples each; samples with different numbers do not agree\\n")
    off = 0
    for prompt, samples in SAMPLES.items():
        print(prompt)
        scores = agreement(samples)
        best = samples.index(agreed(samples))
        for place, sample in enumerate(samples):
            mark = "agreed" if place == best else ""
            print(f"  {scores[place]:.2f}  {mark:<8}{sample}")
        print()
        if agreed(samples) in OFF:
            off += 1
    print(f"by agreement: {off} of {len(SAMPLES)} kept samples were marked as off")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + words_def + numbers_def + stub + agreement_def + agreed_def + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + words_def + numbers_def + answer + agreement_def + agreed_def + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Agreed sample lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every overlap and every choice against one made another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "keep-the-sample-the-others-agree-with"
version = "0.1.0"
description = "Of several teacher samples for one prompt, keep the one that shares the most words with the others, where the first one was kept: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
