"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the label of an output found another way (by walking back from
its end, one place at a time), and a seeded set of teacher outputs of eight
kinds, each with the label that the teacher meant."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "answer_marker"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 6501, "outputs": 5000}
# The kinds of output, and how many in a hundred are of each.
KINDS = [("plain", 68), ("capitals or a full stop", 8), ("marker in the reasoning", 8), ("no marker", 4), ("another word", 3),
         ("two labels", 3), ("nothing after the marker", 2), ("a note below", 4)]
REASONS = ["The customer describes the problem in two sentences.", "The order number is given, and the date of the purchase.",
           "The message is short and polite.", "There is a photo attached, which I cannot see.", "The customer wrote twice about this.",
           "The second sentence is the request itself.", "Nothing in the message points to another label."]
NOTES = ["(confidence: high)", "(confidence: low)", "I am fairly sure about this one.", "Second choice: none."]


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


def read_from_the_end(output, labels, marker="Answer:"):
    """The label of an output another way: walk back from its end, one
    place at a time, to the last place where the marker stands; take what
    follows; drop spaces, line ends, and full stops from both ends by
    hand; and look for the result among the labels."""
    for start in range(len(output) - len(marker), -1, -1):
        if output[start:start + len(marker)] == marker:
            tail = output[start + len(marker):]
            left, right = 0, len(tail)
            while left < right and tail[left] in " .\n":
                left += 1
            while right > left and tail[right - 1] in " .\n":
                right -= 1
            found = "".join(chr(ord(char) + 32) if "A" <= char <= "Z" else char for char in tail[left:right])
            if found in labels:
                return found, None
            return None, "not a label"
    return None, "no marker"


def teacher_outputs(labels, seed=RUN["seed"], count=RUN["outputs"]):
    """`count` outputs of a teacher, of the kinds in KINDS. Returns a list
    of (ticket, output, kind, meant): `meant` is the label that the teacher
    decided on, or None when the output holds no decision."""
    rng = random.Random(seed)
    names = sorted(labels)
    kinds = [kind for kind, share in KINDS for _ in range(share)]
    out = []
    for number in range(count):
        kind = rng.choice(kinds)
        label = rng.choice(names)
        other = rng.choice([name for name in names if name != label])
        reasoning = " ".join(rng.sample(REASONS, rng.randint(1, 3)))
        meant = label
        if kind == "plain":
            text = f"{reasoning}\nAnswer: {label}"
        elif kind == "capitals or a full stop":
            text = f"{reasoning}\nAnswer: {rng.choice([label.capitalize() + '.', label.upper(), label + '.', label.capitalize()])}"
        elif kind == "marker in the reasoning":
            first = rng.choice([f"I must finish with a line that starts with Answer: and one label. {reasoning}",
                                f"Answer: {other}? {reasoning} So no.", f"{reasoning} A first guess would be Answer: {other} but the request is another one."])
            text = f"{first}\nAnswer: {label}"
        elif kind == "no marker":
            text, meant = f"{reasoning} This could be {label} or {other}", None
        elif kind == "another word":
            text, meant = f"{reasoning}\nAnswer: {rng.choice(['billing', 'other', 'unknown', 'complaint'])}", None
        elif kind == "two labels":
            text, meant = f"{reasoning}\nAnswer: {label} or {other}", None
        elif kind == "nothing after the marker":
            text, meant = f"{reasoning}\nAnswer:{rng.choice(['', ' ', chr(10)])}", None
        else:
            text = f"{reasoning}\nAnswer: {label}\n{rng.choice(NOTES)}"
        out.append((f"t{number:04d}", text, kind, meant))
    return out
