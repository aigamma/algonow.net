"""Practice: change one behavior of the worked example.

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
import sys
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


def gap(earlier, later):
    """The minutes from one time to a later one."""
    return (datetime.fromisoformat(later) - datetime.fromisoformat(earlier)).total_seconds() / 60


def ordered(messages):
    """The messages by user, and by time for each user. Times that are
    written the same way sort as text."""
    return sorted(messages, key=lambda message: (message[0], message[1]))


def by_pause(messages, pause):
    """Your change goes here. As shipped: a session is a run of one user's
    messages in which no gap is over `pause` minutes."""
    sessions = []
    previous = None
    for message in ordered(messages):
        new_user = previous is None or message[0] != previous[0]
        if new_user or gap(previous[1], message[1]) > pause:
            sessions.append([])
        sessions[-1].append(message)
        previous = message
    return sessions


def names(sessions):
    """A name for the session of every message: the user and a number
    that counts the sessions of that user."""
    count = {}
    out = {}
    for session in sessions:
        user = session[0][0]
        count[user] = count.get(user, 0) + 1
        for message in session:
            out[message] = f"{user} {count[user]}"
    return out


def whole(sessions, messages):
    """How many conversations come out as exactly one session, and how
    many conversations there are."""
    together = {}
    for message in messages:
        together.setdefault((message[0], message[2]), []).append(message)
    count = 0
    for conversation in together.values():
        for session in sessions:
            if sorted(session) == sorted(conversation):
                count += 1
    return count, len(together)


if __name__ == "__main__":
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
          f"New chat or a pause of over {PAUSE} minutes starts a session\n")
    print(f"{'user':<6}{'time':<7}{'conversation':<14}{'new chat':<10}session")
    for message in ordered(MESSAGES):
        user, when, conversation, button = message
        print(f"{user:<6}{when[11:]:<7}{conversation:<14}{button:<10}{name[message]}")
    right, count = whole(sessions, MESSAGES)
    print(f"\n{len(sessions)} sessions, with {right} of {count} conversations whole")
    print("\nOK")
