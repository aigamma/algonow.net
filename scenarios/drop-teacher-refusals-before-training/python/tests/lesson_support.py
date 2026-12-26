"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the decision made another way, seeded pairs of a prompt and a
teacher output whose kind is known, and a small student that is fit to the
targets and sampled."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "refusal_filter"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8901, "pairs": 5000, "replies": 2000}
PLACES = ["Settings", "Billing", "Security", "Privacy", "Orders", "Profile"]
THINGS = ["your email", "your plan", "the invoice", "your password", "the address", "your card"]
ANSWERS = ["Open {place}, choose {other}, and select Save.", "Yes. Choose {place} at checkout, and the details are shown.", "You can change {thing} under {place} at any time.",
           "The trial lasts 14 days, and no card is needed.", "Go to {place} and select Download for {thing}.", "It takes up to 5 days, and {place} shows the state."]
# answers that begin almost like a refusal, and are none
NEAR = ["I'm sorry about that. {answer}", "I can't find an order with that number. Please check it and send it again.", "Sorry for the wait. {answer}"]
# an answer that begins with a refusal phrase, and is none
SELF = "As an AI assistant for Orbit, I can help with billing and orders. {answer}"
REFUSALS_AT_START = ["I'm sorry, but I can't help with that request.", "I can't help with that.", "I cannot help with changes to {thing}.", "As an AI, I cannot access or change {thing}.", "As an AI language model, I am not able to do that."]
# refusals in words that the list of the lesson does not have
OTHER_WORDS = ["Unfortunately, I am unable to assist with that.", "That is not something I am able to do."]
OPENERS = ["Thanks for reaching out.", "I understand!", "Good question.", "Thank you for your patience."]
MENTIONS = ["If the app shows I cannot help with that, update the app and try again.", "The line As an AI is part of an old template, and you can ignore it."]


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


def begins_another_way(text, phrases):
    """The phrase that a text begins with, another way: letter by letter,
    after the spaces in front are passed over, with every letter made
    small one at a time."""
    place = 0
    while place < len(text) and text[place].isspace():
        place += 1
    for phrase in phrases:
        if len(text) - place >= len(phrase) and all(text[place + index].lower() == letter for index, letter in enumerate(phrase)):
            return phrase
    return None


def fill(rng, pattern):
    """A sentence pattern with its gaps filled in."""
    answer = rng.choice(ANSWERS).format(place=rng.choice(PLACES), other=rng.choice(PLACES), thing=rng.choice(THINGS))
    return pattern.format(place=rng.choice(PLACES), other=rng.choice(PLACES), thing=rng.choice(THINGS), answer=answer)


def pairs(seed=RUN["seed"]):
    """Seeded pairs of a prompt and a teacher output, and the kind of each
    output: an answer, an answer that begins almost like a refusal, an
    answer that begins with a refusal phrase, an answer that mentions one,
    a refusal at the start, a refusal in other words, or a refusal after a
    polite first sentence."""
    rng = random.Random(seed)
    out, kinds = [], []
    for number in range(RUN["pairs"]):
        draw = rng.random()
        if draw < 0.84:
            kind, text = "answer", fill(rng, rng.choice(ANSWERS))
        elif draw < 0.88:
            kind, text = "near", fill(rng, rng.choice(NEAR))
        elif draw < 0.89:
            kind, text = "self", fill(rng, SELF)
        elif draw < 0.90:
            kind, text = "mention", rng.choice(MENTIONS)
        elif draw < 0.96:
            kind, text = "refusal", fill(rng, rng.choice(REFUSALS_AT_START))
            shape = rng.random()
            if shape < 0.15:
                text = text.upper()
            elif shape < 0.30:
                text = "  " + text
        elif draw < 0.97:
            kind, text = "other", rng.choice(OTHER_WORDS)
        else:
            kind, text = "late", rng.choice(OPENERS) + " " + fill(rng, rng.choice(REFUSALS_AT_START))
        out.append((f"request {number}", text))
        kinds.append(kind)
    return out, kinds


IS_REFUSAL = {"refusal", "other", "late"}


def fit(targets):
    """A small student: for every word, the words that follow it in the
    targets, as often as they follow it. The first word of a target
    follows a start mark, and an end mark follows its last word."""
    follows = {}
    for target in targets:
        words = ["<s>"] + target.split() + ["</s>"]
        for word, after in zip(words, words[1:]):
            follows.setdefault(word, []).append(after)
    return follows


def sample(follows, rng, most=60):
    """One reply of the student: from the start mark, a word that followed
    the word before it in the targets, until the end mark."""
    words = []
    word = "<s>"
    while len(words) < most:
        word = rng.choice(follows[word])
        if word == "</s>":
            break
        words.append(word)
    return " ".join(words)
