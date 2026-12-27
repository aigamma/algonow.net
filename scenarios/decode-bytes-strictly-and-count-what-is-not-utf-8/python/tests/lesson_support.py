"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a record decoded another way (the bytes are checked by hand
against the rules of UTF-8, and Windows-1252 is read from a table), and
seeded records from a new helpdesk that writes UTF-8 and an old one that
writes Windows-1252, with a few damaged ones among them."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "strict_decode"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 10601, "records": 10000, "new": 0.8, "damaged": 0.005, "special": 0.3}
PLAIN = ["the", "invoice", "is", "wrong", "please", "refund", "my", "order", "account", "was", "charged", "twice", "plan", "password", "reset", "not", "delivered", "question", "about"]
# Words with a letter or a sign outside plain ASCII; every one of them can be written in Windows-1252.
SPECIAL = ["caf\u00e9", "na\u00efve", "r\u00e9sum\u00e9", "\u00fcber", "se\u00f1or", "20 \u20ac", "\u201cplease\u201d", "d\u00e9j\u00e0", "fa\u00e7ade", "\u2013"]
# The bytes from 0x80 to 0x9F in Windows-1252; None for the five that it leaves undefined.
HIGH = [0x20AC, None, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, None, 0x017D, None,
        None, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, None, 0x017E, 0x0178]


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


def utf8_by_hand(data):
    """The text of bytes that are UTF-8, by the rules of UTF-8 themselves, or
    None: a lead byte says how many bytes a character has, every byte after
    it begins with the bits 10, and no character may be written longer than
    it needs, lie in the range of the surrogates, or lie past the last one."""
    out, place = [], 0
    while place < len(data):
        lead = data[place]
        if lead < 0x80:
            size, code, least = 1, lead, 0
        elif 0xC2 <= lead <= 0xDF:
            size, code, least = 2, lead & 0x1F, 0x80
        elif 0xE0 <= lead <= 0xEF:
            size, code, least = 3, lead & 0x0F, 0x800
        elif 0xF0 <= lead <= 0xF4:
            size, code, least = 4, lead & 0x07, 0x10000
        else:
            return None
        if place + size > len(data):
            return None
        for byte in data[place + 1:place + size]:
            if byte & 0xC0 != 0x80:
                return None
            code = (code << 6) | (byte & 0x3F)
        if code < least or 0xD800 <= code <= 0xDFFF or code > 0x10FFFF:
            return None
        out.append(chr(code))
        place += size
    return "".join(out)


def cp1252_by_hand(data):
    """The text of bytes read as Windows-1252 from its table, or None when a
    byte is one of the five that the table leaves undefined."""
    out = []
    for byte in data:
        code = HIGH[byte - 0x80] if 0x80 <= byte <= 0x9F else byte
        if code is None:
            return None
        out.append(chr(code))
    return "".join(out)


def decode_another_way(data):
    """(text, encoding) another way: UTF-8 by hand, then Windows-1252 from its table."""
    text = utf8_by_hand(data)
    if text is not None:
        return text, "utf-8"
    text = cp1252_by_hand(data)
    return (text, "cp1252") if text is not None else (None, None)


def ignoring_another_way(data):
    """What shipped another way: the longest stretches of bytes that are
    UTF-8 are kept, and every byte that cannot begin or go on a character is
    dropped one at a time."""
    out, place = [], 0
    while place < len(data):
        for size in (1, 2, 3, 4):
            piece = utf8_by_hand(data[place:place + size]) if place + size <= len(data) else None
            if piece is not None and len(piece) == 1:
                out.append(piece)
                place += size
                break
        else:
            place += 1
    return "".join(out)


def records(seed=RUN["seed"], count=RUN["records"]):
    """Seeded records: (the source, the text that was meant, the bytes that
    arrived, whether the record was damaged on the way). 8 in 10 come from the
    new helpdesk, as UTF-8, and the others from the old one, as Windows-1252.
    1 in 200 is damaged: one byte from 0x80 to 0xFF is put in at some place.
    3 records in 10 hold a word with a letter or a sign outside plain ASCII."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        words = [rng.choice(PLAIN) for _ in range(rng.randint(4, 12))]
        if rng.random() < RUN["special"]:
            for _ in range(rng.randint(1, 2)):
                words.insert(rng.randrange(len(words) + 1), rng.choice(SPECIAL))
        text = " ".join(words)
        source = "new" if rng.random() < RUN["new"] else "old"
        data = text.encode("utf-8" if source == "new" else "cp1252")
        damaged = rng.random() < RUN["damaged"]
        if damaged:
            place = rng.randrange(len(data) + 1)
            data = data[:place] + bytes([rng.randrange(0x80, 0x100)]) + data[place:]
        out.append((source, text, data, damaged))
    return out
