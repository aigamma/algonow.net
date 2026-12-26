"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a search written another way (it finds a phrase by sliding along
the words of a page, and it picks the best page again and again in place of
sorting), a search that adds the long forms as loose words, and a seeded
handbook in which every topic is written in three ways."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "query_glossary"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7201, "topics": 200, "pages_of_a_topic": 4, "shortest": 12, "longest": 20, "common_share": 0.5, "short_form": 0.30, "first_long_form": 0.45}
COMMON = ["time", "off", "work", "home", "sign", "on", "two", "paid", "single", "from", "day", "week", "staff", "office", "team", "new", "set", "up", "back", "end"]
RARE = [first + vowel + last for first in "bdfgklmnprstvz" for vowel in "aeiou" for last in "knrt" if first + vowel + last not in COMMON]
MARKS = ".,:;?!()"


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


def words_by_characters(text):
    """The words of a text another way: character by character, with a
    word ending at every white space, and the marks taken off its ends."""
    out = []
    current = ""
    for character in text.lower() + " ":
        if character.isspace():
            while current and current[0] in MARKS:
                current = current[1:]
            while current and current[-1] in MARKS:
                current = current[:-1]
            if current:
                out.append(current)
            current = ""
        else:
            current += character
    return out


def has_phrase(page_words, phrase_words):
    """Whether the words of a phrase stand one after another in a page, found by sliding along the page."""
    size = len(phrase_words)
    return any(page_words[start:start + size] == phrase_words for start in range(len(page_words) - size + 1))


def points_another_way(query, text, long_forms, added_points):
    """The score of one page: a point for each different typed word in it,
    and `added_points` for each different long form that stands in it."""
    typed = []
    for word in words_by_characters(query):
        if word not in typed:
            typed.append(word)
    page_words = words_by_characters(text)
    phrases = []
    for word in typed:
        for phrase in long_forms(word):
            if phrase not in phrases:
                phrases.append(phrase)
    points = sum(1 for word in typed if word in page_words)
    return points + sum(added_points for phrase in phrases if has_phrase(page_words, phrase.split()))


def search_another_way(query, pages, long_forms, added_points=0.5):
    """The pages with a score above zero, the best first and by id for two
    pages with one score, found by taking the best page again and again.
    `long_forms(word)` gives the long forms of a typed word, as a list."""
    left = {page: points_another_way(query, text, long_forms, added_points) for page, text in pages}
    left = {page: points for page, points in left.items() if points > 0}
    out = []
    while left:
        best = max(left.values())
        page = min(page for page, points in left.items() if points == best)
        out.append((page, best))
        del left[page]
    return out


def one_form(glossary):
    """long_forms for a glossary that gives one long form for a word."""
    return lambda word: [glossary[word]] if word in glossary else []


def every_form(glossary):
    """long_forms for a glossary that gives a list of long forms for a word."""
    return lambda word: list(glossary.get(word, []))


def search_loose(query, pages, glossary, added_points=0.5):
    """The search that a first attempt writes: the words of the long form
    are added to the query one by one, and each counts wherever it stands."""
    typed = []
    for word in words_by_characters(query):
        if word not in typed:
            typed.append(word)
    loose = []
    for word in typed:
        for extra in glossary.get(word, "").split():
            if extra not in loose and extra not in typed:
                loose.append(extra)
    found = []
    for page, text in pages:
        page_words = set(words_by_characters(text))
        points = sum(1 for word in typed if word in page_words) + sum(added_points for word in loose if word in page_words)
        if points > 0:
            found.append((page, points))
    return sorted(found, key=lambda pair: (-pair[1], pair[0]))


def handbook(seed=RUN["seed"], topics=RUN["topics"]):
    """A seeded handbook. Every topic has a short form, such as k017, and
    two long forms of three common words each. It has four pages, and each
    page names its topic once: by the short form in three pages of ten, by
    the first long form in four and a half, and by the second in the rest.
    The other words of a page are half common words and half rare ones.
    Returns (pages, one, every, topic_of): the pages as (id, text) pairs,
    the glossary with the first long form only, the glossary with both,
    and the short form of the topic of each page."""
    rng = random.Random(seed)
    taken = set()
    one = {}
    every = {}
    pages = []
    topic_of = {}
    for number in range(topics):
        short = f"k{number:03d}"
        forms = []
        while len(forms) < 2:
            phrase = " ".join(rng.sample(COMMON, 3))
            if phrase not in taken:
                taken.add(phrase)
                forms.append(phrase)
        one[short] = forms[0]
        every[short] = forms
        for copy in range(RUN["pages_of_a_topic"]):
            filler = []
            for _ in range(rng.randint(RUN["shortest"], RUN["longest"])):
                filler.append(rng.choice(COMMON) if rng.random() < RUN["common_share"] else rng.choice(RARE))
            kind = rng.random()
            name = short if kind < RUN["short_form"] else (forms[0] if kind < RUN["short_form"] + RUN["first_long_form"] else forms[1])
            place = rng.randrange(len(filler) + 1)
            page = f"{short}-{copy}"
            pages.append((page, " ".join(filler[:place] + [name] + filler[place:]) + "."))
            topic_of[page] = short
    return pages, one, every, topic_of
