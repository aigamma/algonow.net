"""Worked example: cut the log into sessions at a pause, and not at the
full hour.

Orbit builds fine tuning conversations from its chat log. A message has
a user and a time, and no conversation number. The job that shipped put
the messages of one user in one clock hour into one session. So a chat
that ran from 09:50 to 10:06 was cut in two at ten o'clock, and two
chats in the same hour were glued together. This file starts a new
session where the user paused: where the gap to the message before is
over a limit.

Input: twelve messages, each with its user, its time, and the
conversation that a person who read the log put it in. All inline.
Output: each message with its session both ways, then how many of the
five conversations come out whole each way.
Run alone: python solution.py
"""
from datetime import datetime

# a message: (the user, the time, the conversation that a person put it in)
MESSAGES = [
    ("ana", "2026-03-02T09:50", "refund"), ("ana", "2026-03-02T09:57", "refund"),
    ("ana", "2026-03-02T10:03", "refund"), ("ana", "2026-03-02T10:06", "refund"),
    ("ana", "2026-03-02T14:02", "login"), ("ana", "2026-03-02T14:09", "login"),
    ("ana", "2026-03-02T14:21", "invoice"), ("ana", "2026-03-02T14:28", "invoice"),
    ("ben", "2026-03-02T09:58", "export"), ("ben", "2026-03-02T10:01", "export"),
    ("ben", "2026-03-02T16:20", "quota"), ("ben", "2026-03-02T16:24", "quota"),
]
PAUSE = 30      # minutes without a message that start a new session


def gap(earlier, later):
    """The minutes from one time to a later one."""
    return (datetime.fromisoformat(later) - datetime.fromisoformat(earlier)).total_seconds() / 60


def ordered(messages):
    """The messages by user, and by time for each user. Times that are
    written the same way sort as text."""
    return sorted(messages, key=lambda message: (message[0], message[1]))


def by_hour(messages):
    """What shipped: a session is one user in one clock hour."""
    sessions = {}
    for message in ordered(messages):
        user, when, conversation = message
        hour = when[:13]                      # the date and the hour: "2026-03-02T09"
        sessions.setdefault((user, hour), []).append(message)
    return list(sessions.values())


def by_pause(messages, pause):
    """A session is a run of one user's messages in which no gap is over
    `pause` minutes."""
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
    shipped = by_hour(MESSAGES)
    ruled = by_pause(MESSAGES, PAUSE)
    old, new = names(shipped), names(ruled)
    print(f"{len(MESSAGES)} messages; a pause of over {PAUSE} minutes starts a new session\n")
    print(f"{'user':<6}{'time':<7}{'conversation':<14}{'by clock hour':<15}by pause")
    for message in ordered(MESSAGES):
        user, when, conversation = message
        print(f"{user:<6}{when[11:]:<7}{conversation:<14}{old[message]:<15}{new[message]}")

    right, count = whole(shipped, MESSAGES)
    print(f"\nas shipped, by clock hour: {len(shipped)} sessions,",
          f"with {right} of {count} conversations whole")
    right, count = whole(ruled, MESSAGES)
    print(f"by pause: {len(ruled)} sessions, with {right} of {count} conversations whole")
    apart = gap(MESSAGES[5][1], MESSAGES[6][1])
    print(f"login and invoice are {apart:.0f} minutes apart: no pause tells them apart")

    for session in ruled:
        for one, other in zip(session, session[1:]):
            assert gap(one[1], other[1]) <= PAUSE, "inside a session no gap is over the pause"
    assert len(old) == len(new) == len(MESSAGES), "every message is in one session, both ways"
    better = whole(ruled, MESSAGES)[0] > whole(shipped, MESSAGES)[0]
    assert better, "more conversations come out whole by pause than by clock hour"
    assert by_pause(MESSAGES[::-1], PAUSE) == ruled, "the order of the log does not matter"
    assert len(by_pause(MESSAGES, 24 * 60)) == 2, "a pause of a day: one session for each user"
    print("\nOK")
