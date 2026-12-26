"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the sessions made another way, and a seeded chat log in which the
generator knows which messages belong to one conversation: mostly short gaps
inside a conversation and long breaks between two, with a long gap inside one
now and then, and a short break between two now and then."""
import calendar
import itertools
import os
import random
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "pause_sessions"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9401, "users": 400, "long_gap": 0.04, "short_break": 0.15, "button": 0.4}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def minute_of(when):
    """A time as whole minutes since 1970, another way: read with strptime
    and counted with the calendar."""
    return calendar.timegm(time.strptime(when, "%Y-%m-%dT%H:%M")) // 60


def gap_another_way(earlier, later):
    return minute_of(later) - minute_of(earlier)


def by_pause_another_way(messages, pause, button=False):
    """Sessions by pause another way: the messages of each user in the order
    of their minutes, the places where a session starts, and the slices
    between those places. With `button`, a message whose fourth part is
    "new" starts a session too."""
    users = {}
    for message in messages:
        users.setdefault(message[0], []).append(message)
    sessions = []
    for user in sorted(users):
        mine = sorted(users[user], key=lambda message: (minute_of(message[1]), message))
        starts = [0] + [place for place in range(1, len(mine)) if minute_of(mine[place][1]) - minute_of(mine[place - 1][1]) > pause or (button and mine[place][3] == "new")]
        for begin, end in zip(starts, starts[1:] + [len(mine)]):
            sessions.append(mine[begin:end])
    return sessions


def by_hour_another_way(messages):
    """Sessions by clock hour another way: the messages in order, grouped by
    the user, the date, and the hour that a parsed time has."""
    def key(message):
        when = datetime.fromisoformat(message[1])
        return (message[0], when.date(), when.hour)
    return [list(group) for _, group in itertools.groupby(sorted(messages, key=lambda message: (message[0], message[1])), key=key)]


def by_day(messages):
    """A cousin of what shipped: a session is one user on one calendar day."""
    return [list(group) for _, group in itertools.groupby(sorted(messages, key=lambda message: (message[0], message[1])), key=lambda message: (message[0], message[1][:10]))]


def conversations(messages):
    """The conversations as the generator made them: a dictionary from
    (the user, the conversation) to its messages."""
    together = {}
    for message in messages:
        together.setdefault((message[0], message[2]), []).append(message)
    return together


def report(sessions, messages):
    """How the sessions do against the conversations: how many conversations
    are exactly one session, how many are spread over more than one session
    (cut), and how many sessions hold messages of more than one conversation
    (glued)."""
    made = {frozenset(session) for session in sessions}
    where = {message: number for number, session in enumerate(sessions) for message in session}
    together = conversations(messages)
    whole = sum(1 for conversation in together.values() if frozenset(conversation) in made)
    cut = sum(1 for conversation in together.values() if len({where[message] for message in conversation}) > 1)
    glued = sum(1 for session in sessions if len({message[2] for message in session}) > 1)
    return {"sessions": len(sessions), "whole": whole, "cut": cut, "glued": glued, "conversations": len(together)}


def log(seed=RUN["seed"], users=RUN["users"], button=False):
    """A seeded chat log: a shuffled list of (the user, the time, the
    conversation). Inside a conversation the next message comes after a few
    minutes, and with a chance of 4 in 100 after 10 to 90 minutes. The next
    conversation of a user begins 45 minutes to 10 hours later, and with a
    chance of 15 in 100 after 2 to 30 minutes. With `button`, 4 users in 10
    press New chat at the start of every conversation, and their messages
    have a fourth part: "new" for such a message, and "" otherwise."""
    rng = random.Random(seed)
    start = datetime(2026, 3, 2)
    out = []
    for number in range(users):
        user = f"user{number:03d}"
        presses = rng.random() < RUN["button"]
        minute = rng.randrange(24 * 60)
        for conversation in range(rng.randint(1, 6)):
            for place in range(rng.randint(2, 12)):
                if place > 0:
                    minute += rng.randint(10, 90) if rng.random() < RUN["long_gap"] else max(1, round(rng.expovariate(1 / 3)))
                when = (start + timedelta(minutes=minute)).isoformat(timespec="minutes")
                if button:
                    out.append((user, when, f"c{conversation}", "new" if presses and place == 0 else ""))
                else:
                    out.append((user, when, f"c{conversation}"))
            minute += rng.randint(2, 30) if rng.random() < RUN["short_break"] else rng.randint(45, 600)
    rng.shuffle(out)
    return out
