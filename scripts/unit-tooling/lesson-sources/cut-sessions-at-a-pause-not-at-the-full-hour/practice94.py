"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/cut-sessions-at-a-pause-not-at-the-full-hour/python/src/pause_sessions')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def segment(start, end):
    return solution[solution.index(start):solution.index(end)]

gap_and_ordered = segment('def gap(earlier, later):', 'def by_hour(messages):')
names_and_whole = segment('def names(sessions):', 'if __name__ == "__main__":')
shipped = segment('def by_pause(messages, pause):', 'def names(sessions):')
assert shipped.count('        if new_user or gap(previous[1], message[1]) > pause:\n') == 1

top = '''import sys
from datetime import datetime

# a message: (the user, the time, the conversation that a person put it in,
# and "new" when the user pressed New chat before writing it)
MESSAGES = [
    ("ana", "2026-03-02T09:50", "refund", "new"), ("ana", "2026-03-02T09:57", "refund", ""),
    ("ana", "2026-03-02T10:03", "refund", ""), ("ana", "2026-03-02T10:06", "refund", ""),
    ("ana", "2026-03-02T14:02", "login", ""), ("ana", "2026-03-02T14:09", "login", ""),
    ("ana", "2026-03-02T14:21", "invoice", "new"), ("ana", "2026-03-02T14:28", "invoice", ""),
    ("ben", "2026-03-02T09:58", "export", ""), ("ben", "2026-03-02T10:01", "export", ""),
    ("ben", "2026-03-02T16:20", "quota", "new"), ("ben", "2026-03-02T16:24", "quota", ""),
]
PAUSE = 30      # minutes without a message that start a new session


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The chat window has a button, New chat, and the log says for each
message whether the user pressed it just before. As the file is
written, by_pause does not look at that: two chats twelve minutes
apart stay one session. Change by_pause so that a message with "new"
starts a session as well, however short the gap is. A pause still
starts one, and no session may be empty.

Hint: the fourth part of a message is message[3]. Add one more "or" to
the condition that starts a session.

Expected: 5 sessions, with 5 of 5 conversations whole.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a session starts at a pause, or at a
message that the user began with New chat. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = shipped.replace('''    """A session is a run of one user's messages in which no gap is over
    `pause` minutes."""
''', '''    """Your change goes here. As shipped: a session is a run of one user's
    messages in which no gap is over `pause` minutes."""
''')
assert stub != shipped
answer = '''# --- answer begins ---
def by_pause(messages, pause):
    """A session starts with a new user, with a message that the user
    began with New chat, or after a gap of over `pause` minutes."""
    sessions = []
    previous = None
    for message in ordered(messages):
        new_user = previous is None or message[0] != previous[0]
        if new_user or message[3] == "new" or gap(previous[1], message[1]) > pause:
            sessions.append([])
        sessions[-1].append(message)
        previous = message
    return sessions
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    one = ("ana", "2026-03-02T09:00", "refund", "")
    got = len(by_pause([one, ("ana", "2026-03-02T09:05", "login", "new")], PAUSE))
    if got != 2:
        print(f"NOT OK: New chat starts a session, also 5 minutes after a message: 2 sessions; got {got}")
        sys.exit(1)
    one = ("ana", "2026-03-02T09:00", "refund", "new")
    got = len(by_pause([one, ("ana", "2026-03-02T09:05", "refund", "")], PAUSE))
    if got != 1:
        print(f"NOT OK: New chat on a first message makes no empty session: 1 session; got {got}")
        sys.exit(1)
    one = ("ana", "2026-03-02T09:00", "refund", "")
    got = len(by_pause([one, ("ana", "2026-03-02T11:00", "login", "")], PAUSE))
    if got != 2:
        print(f"NOT OK: a pause of two hours still starts a session: 2 sessions; got {got}")
        sys.exit(1)

    sessions = by_pause(MESSAGES, PAUSE)
    name = names(sessions)
    print(f"{len(MESSAGES)} messages;",
          f"New chat or a pause of over {PAUSE} minutes starts a session\\n")
    print(f"{'user':<6}{'time':<7}{'conversation':<14}{'new chat':<10}session")
    for message in ordered(MESSAGES):
        user, when, conversation, button = message
        print(f"{user:<6}{when[11:]:<7}{conversation:<14}{button:<10}{name[message]}")
    right, count = whole(sessions, MESSAGES)
    print(f"\\n{len(sessions)} sessions, with {right} of {count} conversations whole")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + gap_and_ordered + stub + names_and_whole + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + gap_and_ordered + answer + names_and_whole + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Pause sessions lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every session against one made another way. tests/test_measurements.py holds
the seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "cut-sessions-at-a-pause-not-at-the-full-hour"
version = "0.1.0"
description = "Group the messages of a chat log into sessions by the pause between them, where the clock hour cut conversations in two: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
