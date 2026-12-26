"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the UTC day of a timestamp found another way (by counting
seconds from the first of January, without any clock or calendar module),
and a seeded month of events from servers with six offsets."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "utc_days"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
MONTH = {"seed": 7001, "events": 30000, "days": 30, "no_offset": 0.01, "other_format": 0.005}
# The offsets of the servers in minutes, how each is written, and how many events in a hundred come from it.
OFFSETS = [(-480, "-08:00", 15), (-300, "-05:00", 25), (0, "Z", 10), (60, "+01:00", 25), (330, "+05:30", 10), (540, "+09:00", 15)]
MONTH_DAYS_2026 = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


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


def seconds_in_2026(stamp):
    """The seconds from the start of 2026 in UTC to the moment that a
    timestamp names, by arithmetic on the digits of the text alone. Only
    for timestamps of 2026 in the form 2026-MM-DDTHH:MM:SS followed by Z
    or by an offset such as +01:00; None for anything else."""
    if len(stamp) not in (20, 25) or stamp[:5] != "2026-" or stamp[10] != "T":
        return None
    month, day = int(stamp[5:7]), int(stamp[8:10])
    hour, minute, second = int(stamp[11:13]), int(stamp[14:16]), int(stamp[17:19])
    if stamp[19:] == "Z":
        offset = 0
    else:
        offset = (int(stamp[20:22]) * 60 + int(stamp[23:25])) * 60
        if stamp[19] == "-":
            offset = -offset
    days = sum(MONTH_DAYS_2026[:month - 1]) + day - 1
    return days * 86400 + hour * 3600 + minute * 60 + second - offset


def day_by_seconds(stamp, hours_ahead=0.0):
    """The day of a timestamp on a clock that is `hours_ahead` of UTC,
    another way: the seconds from the start of the year, cut into days of
    86,400 seconds, and the months counted off by hand."""
    seconds = seconds_in_2026(stamp)
    if seconds is None:
        return None
    number = int((seconds + hours_ahead * 3600) // 86400)
    if number < 0 or number >= sum(MONTH_DAYS_2026):
        return None             # a day of another year: the count by hand does not reach there
    month = 0
    while number >= MONTH_DAYS_2026[month]:
        number -= MONTH_DAYS_2026[month]
        month += 1
    return f"2026-{month + 1:02d}-{number + 1:02d}"


def month_of_events(seed=MONTH["seed"], count=MONTH["events"], days=MONTH["days"]):
    """`count` events at random moments of `days` days from the second of
    March 2026, each stamped by a server with one of six offsets. A few
    have no offset, and a few are in another format. Returns a list of
    (id, timestamp, minutes of the offset or None)."""
    rng = random.Random(seed)
    servers = [offset for offset in OFFSETS for _ in range(offset[2])]
    out = []
    for number in range(count):
        minutes, written, share = rng.choice(servers)
        local = 60 * 86400 + rng.randrange(days * 86400) + minutes * 60      # seconds from the start of the year, on the clock of the server
        day_number, rest = divmod(local, 86400)
        month = 0
        while day_number >= MONTH_DAYS_2026[month]:
            day_number -= MONTH_DAYS_2026[month]
            month += 1
        text = f"2026-{month + 1:02d}-{day_number + 1:02d}T{rest // 3600:02d}:{rest % 3600 // 60:02d}:{rest % 60:02d}"
        kind = rng.random()
        if kind < MONTH["other_format"]:
            out.append((f"m{number:05d}", f"{month + 1:02d}/{day_number + 1:02d}/2026 {rest // 3600:02d}:{rest % 3600 // 60:02d}", None))
        elif kind < MONTH["other_format"] + MONTH["no_offset"]:
            out.append((f"m{number:05d}", text, None))
        else:
            out.append((f"m{number:05d}", text + written, minutes))
    return out
