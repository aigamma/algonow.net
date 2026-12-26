"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the identifiers and the ranking made another way, a similarity
over letter triples that stands in for an embedding, a ranking by shared
words, the fusion of two rankings, and a seeded set of help pages with
queries of three kinds."""
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "exact_ids"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9001, "codes": 300, "overviews": 30, "guides": 60, "known": 200, "unknown": 50, "plain": 60}
CAUSES = ["the card was declined", "the session has expired", "the address could not be checked", "the file is too large", "the plan does not include this feature", "the link has been used already",
          "the account is locked", "the payment is still pending", "the code was entered too often", "the invoice is not ready yet", "the upload was interrupted", "the name is already taken"]
FIXES = ["Ask for another card.", "Sign in again.", "Check the address and send it again.", "Choose a smaller file.", "Change the plan under Billing.", "Ask for a new link.", "Wait ten minutes and try again.", "Contact support with the code."]
FAMILIES = ["session", "payment", "upload", "account"]
THINGS = ["my email", "my plan", "the invoice", "my password", "the address", "my card", "the language", "my avatar", "the team name", "my phone number"]
ASKS = ["What does error {code} mean?", "I got {code} at checkout, what now?", "What should I do about error {code}?", "Why do I see {code}?"]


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


def identifiers_another_way(text):
    """The identifiers another way, with patterns: a token between spaces,
    without the punctuation at its ends, that holds a digit and a letter."""
    found = set()
    for token in re.split(r"\s+", text.strip()):
        token = re.sub(r"^[.,:;?!()]+|[.,:;?!()]+$", "", token).upper()
        if re.search(r"\d", token) and re.search(r"[^\W\d_]", token):
            found.add(token)
    return found


def by_identifier_another_way(query, chunks, scores, k):
    """The ranking another way: first the chunks that hold every identifier
    of the query, then a stable sort by similarity, highest first."""
    wanted = identifiers_another_way(query)
    holding = [number for number, chunk in enumerate(chunks, start=1) if all(one in identifiers_another_way(chunk) for one in wanted)]
    return sorted(holding, key=lambda number: scores[number - 1], reverse=True)[:k]


def triples(text):
    """How often each run of three signs occurs in a text, in small letters."""
    text = f"  {text.lower()}  "
    counts = {}
    for place in range(len(text) - 2):
        counts[text[place:place + 3]] = counts.get(text[place:place + 3], 0) + 1
    return counts


def cosine(one, other):
    """The cosine of two dictionaries of counts."""
    dot = sum(count * other.get(key, 0) for key, count in one.items())
    return dot / math.sqrt(sum(count * count for count in one.values()) * sum(count * count for count in other.values()))


def words(text):
    """The words of a text in small letters, without the punctuation at their ends."""
    return {token.strip(".,:;?!()").lower() for token in text.split()}


def fused(first, second, k=60):
    """Reciprocal rank fusion of two rankings of chunk numbers."""
    score = {}
    for ranking in (first, second):
        for place, number in enumerate(ranking, start=1):
            score[number] = score.get(number, 0) + 1 / (k + place)
    return sorted(score, key=lambda number: (-score[number], number))


def pages(seed=RUN["seed"]):
    """Seeded help pages: one for each of 300 error codes, 30 overviews that
    name three codes each, and 60 guides without a code. Returns the pages
    and the codes that have a page of their own."""
    rng = random.Random(seed)
    codes = [f"E-{number}" for number in rng.sample(range(4000, 4400), RUN["codes"])]
    out = [f"Error {code} means that {rng.choice(CAUSES)}. {rng.choice(FIXES)}" for code in codes]
    for _ in range(RUN["overviews"]):
        some = sorted(rng.sample(codes, 3))
        out.append(f"Errors {some[0]} and {some[1]} are {rng.choice(FAMILIES)} errors, and {some[2]} is the most common.")
    for _ in range(RUN["guides"]):
        out.append(f"To change {rng.choice(THINGS)}, open Settings and choose Profile. {rng.choice(FIXES)}")
    return out, codes


def queries(codes, seed=RUN["seed"] + 1):
    """Seeded queries of three kinds: about a code that has a page, about a
    code that has none, and without any code. Each is (the kind, the code or
    None, the text); some codes are written in small letters."""
    rng = random.Random(seed)
    out = []
    for code in rng.sample(codes, RUN["known"]):
        written = code.lower() if rng.random() < 0.2 else code
        out.append(("known", code, rng.choice(ASKS).format(code=written)))
    for number in rng.sample(range(4400, 5000), RUN["unknown"]):
        out.append(("unknown", f"E-{number}", rng.choice(ASKS).format(code=f"E-{number}")))
    for _ in range(RUN["plain"]):
        out.append(("plain", None, f"How do I change {rng.choice(THINGS)}?"))
    return out
