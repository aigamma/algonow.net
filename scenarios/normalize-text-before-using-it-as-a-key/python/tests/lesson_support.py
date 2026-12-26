"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a longer recipe for matching texts that works on their pieces
(where the lesson works on joined characters), ways of typing one name
differently, and a seeded set of customers whose conversations carry the
name in several spellings."""
import hashlib
import os
import random
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "text_keys"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
POPULATION = {"seed": 6401, "customers": 300, "clean": 0.7, "test_percent": 20}

FIRST = ["Jos\u00e9", "Zo\u00eb", "J\u00f6rg", "Ren\u00e9e", "S\u00f8ren", "Chlo\u00e9", "Bj\u00f6rn", "Fran\u00e7ois",
         "Griffin", "Max", "Ana", "Steffen", "Fiona", "L\u00e9a", "Nu\u00f1o", "Ingrid"]
LAST = ["Pe\u00f1a", "Lambert", "Wei\u00df", "Shaw", "Berg", "M\u00fcller", "Gro\u00df", "Finch", "Duffield", "Stra\u00dfer",
        "N\u00fa\u00f1ez", "Flynn", "Dub\u00e9", "\u00c5berg", "Okafor", "Lef\u00e8vre", "Hoffmann", "Sch\u00e4fer", "Ruiz", "\u00d8stby"]
LIGATURES = [("ffi", "\ufb03"), ("ffl", "\ufb04"), ("ff", "\ufb00"), ("fi", "\ufb01"), ("fl", "\ufb02")]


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


def caseless(text):
    """A key found another way. The lesson joins every letter with its
    accent, folds the case, and joins again. This recipe goes the other
    way round, as the Unicode Standard describes a match without regard to
    case or to compatibility shapes (section 3.13): take the text apart,
    fold, take it apart with the compatibility shapes replaced, fold, and
    take it apart once more. Two texts match when the results are equal."""
    apart = unicodedata.normalize("NFD", text).casefold()
    apart = unicodedata.normalize("NFKD", apart).casefold()
    return " ".join(unicodedata.normalize("NFKD", apart).split())


def decomposed(name, rng):
    return unicodedata.normalize("NFD", name)


def capitals(name, rng):
    return name.upper()


def small(name, rng):
    return name.lower()


def no_break_space(name, rng):
    return name.replace(" ", "\u00a0")


def spaces(name, rng):
    return " " * rng.randint(0, 2) + name.replace(" ", " " * rng.randint(2, 3)) + " " * rng.randint(1, 2)


def ligature(name, rng):
    for letters, one in LIGATURES:
        if letters in name:
            return name.replace(letters, one)
    return name


def full_width(name, rng):
    """The plain letters as the wide ones that an East Asian keyboard types, with its wide space."""
    out = ""
    for char in name:
        if char == " ":
            out += "\u3000"
        elif "!" <= char <= "~":
            out += chr(ord(char) + 0xFEE0)
        else:
            out += char
    return out


WAYS = {"decomposed": decomposed, "capitals": capitals, "small": small, "no-break space": no_break_space,
        "spaces": spaces, "ligature": ligature, "full width": full_width}


def respell(name, rng, how_many=None):
    """The name typed another way: one or two of WAYS, one after the other.
    Returns the spelling and the ways that were used."""
    used = rng.sample(sorted(WAYS), how_many or rng.choice([1, 1, 2]))
    for way in used:
        name = WAYS[way](name, rng)
    return name, used


def customers(seed=POPULATION["seed"], count=POPULATION["customers"]):
    """`count` customers with different names, each with one to eight
    conversations; a conversation carries the name as it should be with a
    chance of POPULATION["clean"], and typed another way otherwise. Returns
    a list of (name, spellings) pairs."""
    rng = random.Random(seed)
    names = [f"{first} {last}" for first in FIRST for last in LAST]
    out = []
    for name in rng.sample(names, count):
        spellings = []
        for _ in range(rng.randint(1, 8)):
            spellings.append(name if rng.random() < POPULATION["clean"] else respell(name, rng)[0])
        out.append((name, spellings))
    return out


def side(key, test_percent=POPULATION["test_percent"]):
    """The side of a split for one key, from a hash of the key that is the
    same in every run: 'test' for `test_percent` keys in a hundred."""
    bucket = int(hashlib.sha256(key.encode("utf-8")).hexdigest(), 16) % 100
    return "test" if bucket < test_percent else "train"
