"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/end-every-training-answer-with-the-end-token/python/src/end_token')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

model = block('def learn(rows):', 'if __name__ == "__main__":')
assert 'def follow(table, token):' in model and 'def reply(table, first, limit):' in model and model.rstrip().endswith('return tokens, False')

top = '''import sys

END = "<end>"
START = "<start>"
LIMIT = 16        # a reply is cut off after this many tokens

# Conversations from the support team: turns of a role and a text, in order.
TALKS = [
    [("user", "how do i reset my password"), ("assistant", "open the sign in page ."),
     ("user", "and then"), ("assistant", "choose forgot password ."),
     ("user", "thanks"), ("assistant", "you are welcome .")],
    [("user", "how do i add a seat"), ("assistant", "open the team page ."),
     ("user", "and then"), ("assistant", "choose add seat ."),
     ("user", "thanks"), ("assistant", "you are welcome .")],
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit also trains on whole conversations: one row for a conversation,
each turn with its role in front. As the file is written, row_of puts the
end token after the last turn only. So the model sees an answer followed
by the next question far more often than by the end token, and after its
own answer it goes on and writes the question of the user. Change row_of
so that the end token comes after every turn of the assistant, and after
no turn of the user.

Expected: a reply: assistant: open the sign in page . (7 tokens, stops)
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the end token comes after every turn
of the assistant, and after no turn of the user. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def row_of(talk):
    """Your change goes here. As shipped: the turns of a conversation,
    each with its role in front, and the end token after the last one."""
    row = []
    for role, text in talk:
        row = row + [role + ":"] + text.split()
    return row + [END]


'''
answer = '''# --- answer begins ---
def row_of(talk):
    """The turns of a conversation, each with its role in front, and the
    end token after every turn of the assistant."""
    row = []
    for role, text in talk:
        row = row + [role + ":"] + text.split()
        if role == "assistant":
            row.append(END)
    return row
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    two = [("user", "where is it"), ("assistant", "on the page ."),
           ("user", "thanks"), ("assistant", "welcome .")]
    want = ["user:", "where", "is", "it", "assistant:", "on", "the", "page", ".", END,
            "user:", "thanks", "assistant:", "welcome", ".", END]
    got = row_of(two)
    if got != want:
        print(f"NOT OK: the end token after every answer and nowhere else; got {' '.join(got)}")
        sys.exit(1)
    got = row_of(two[:3])
    if got != want[:12]:
        print(f"NOT OK: no end token after a turn of the user; got {' '.join(got)}")
        sys.exit(1)

    rows = []
    for talk in TALKS:
        rows.append(row_of(talk))
    tokens, by_itself = reply(learn(rows), "assistant:", LIMIT)
    ending = "cut off"
    if by_itself:
        ending = "stops"
    print(f"a conversation of three exchanges: {rows[0].count(END)} end tokens")
    print(f"a reply: {' '.join(tokens)} ({len(tokens)} tokens, {ending})")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + model + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + model + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""End token lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py trains the same small model on 2,000
seeded answers and counts the replies that stop. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "end-every-training-answer-with-the-end-token"
version = "0.1.0"
description = "Training rows that end with the end token, a check that refuses a set without it, and a table of which token follows which that shows the difference: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
