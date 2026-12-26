"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the overlap and the choice made another way with exact fractions,
a rival that takes the text that most samples have word for word, and a
seeded stand-in for a teacher: each prompt has seven words and a number that a
right sample states, in its own wording; a sample can go off to another
prompt's answer, or state a wrong number."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "agreed_sample"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9501, "prompts": 5000, "samples": 5, "off": 0.10, "slip": 0.10, "keep": 0.85, "content": 7, "vocabulary": 400, "filler": 40}
FILLER = [f"f{number:02d}" for number in range(RUN["filler"])]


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


def words_another_way(text):
    """The words of a text another way: a sorted list without repeats, each
    word cut at its ends sign by sign."""
    out = []
    for word in text.casefold().split():
        while word and word[0] in ".,?!":
            word = word[1:]
        while word and word[-1] in ".,?!":
            word = word[:-1]
        if word and word not in out:
            out.append(word)
    return sorted(out)


def overlap_another_way(one, other, numbers_must_match=False):
    """The overlap another way, as an exact fraction: the words of one text
    that the other has too are counted one by one. With `numbers_must_match`,
    as in the practice answer, two texts with different numbers share nothing."""
    first, second = words_another_way(one), words_another_way(other)
    if numbers_must_match and [word for word in first if word.isdigit()] != [word for word in second if word.isdigit()]:
        return Fraction(0)
    common = sum(1 for word in first if word in second)
    every = len(first) + len(second) - common
    return Fraction(common, every) if every else Fraction(0)


def agreement_another_way(samples, numbers_must_match=False):
    """The agreement of each sample another way, as exact fractions: the
    table of all overlaps, and the mean of each row without its own cell."""
    table = [[overlap_another_way(one, other, numbers_must_match) for other in samples] for one in samples]
    if len(samples) < 2:
        return [Fraction(0) for _ in samples]
    return [(sum(row) - row[place]) / (len(samples) - 1) for place, row in enumerate(table)]


def best_places(samples, numbers_must_match=False):
    """The places of the samples with the highest agreement, counted exactly."""
    scores = agreement_another_way(samples, numbers_must_match)
    return [place for place, score in enumerate(scores) if score == max(scores)]


def most_common(samples):
    """A rival: the text that most samples have word for word, and of equal
    ones the earliest. When no two samples are the same text, it is the first."""
    counts = [samples.count(sample) for sample in samples]
    return samples[counts.index(max(counts))]


def sentence(rng, content, number):
    """One sample: each of the words that belong to the answer with a chance
    of 85 in 100, up to three filler words, and the number, in a mixed order."""
    kept = [word for word in content if rng.random() < RUN["keep"]]
    parts = kept + rng.sample(FILLER, rng.randint(0, 3)) + [str(number)]
    rng.shuffle(parts)
    return " ".join(parts) + "."


def world(seed=RUN["seed"], prompts=RUN["prompts"]):
    """A seeded stand-in for a teacher: for each prompt five samples, each a
    pair (the text, its kind). A right sample states the words and the number
    of its prompt. With a chance of 10 in 100 a sample is "off": it is a
    right sample for another prompt. With a chance of 10 in 100 it is a
    "slip": the right words with a wrong number."""
    rng = random.Random(seed)
    topics = [([f"w{rng.randrange(RUN['vocabulary']):03d}" for _ in range(RUN["content"])], rng.randint(1, 60)) for _ in range(prompts)]
    out = []
    for place, (content, number) in enumerate(topics):
        samples = []
        for _ in range(RUN["samples"]):
            draw = rng.random()
            if draw < RUN["off"]:
                other = rng.randrange(prompts - 1)
                other_content, other_number = topics[other if other < place else other + 1]
                samples.append((sentence(rng, other_content, other_number), "off"))
            elif draw < RUN["off"] + RUN["slip"]:
                wrong = rng.randint(1, 59)
                samples.append((sentence(rng, content, wrong if wrong < number else wrong + 1), "slip"))
            else:
                samples.append((sentence(rng, content, number), "right"))
        out.append(samples)
    return out


def same_mistake(seed, prompts=500, chance=0.7):
    """A teacher that is wrong the same way: for each prompt one wrong number,
    which a sample states with a chance of 70 in 100. Three samples each."""
    rng = random.Random(seed)
    out = []
    for _ in range(prompts):
        content = [f"w{rng.randrange(RUN['vocabulary']):03d}" for _ in range(RUN["content"])]
        number = rng.randint(1, 60)
        wrong = rng.randint(1, 59)
        wrong = wrong if wrong < number else wrong + 1
        out.append([(sentence(rng, content, wrong), "slip") if rng.random() < chance else (sentence(rng, content, number), "right") for _ in range(3)])
    return out


def kinds_kept(prompts, keep, count):
    """How often each kind of sample is kept, when `keep` chooses among the
    first `count` samples of each prompt."""
    out = {"right": 0, "off": 0, "slip": 0}
    for samples in prompts:
        texts = [text for text, kind in samples[:count]]
        out[samples[texts.index(keep(texts))][1]] += 1
    return out
