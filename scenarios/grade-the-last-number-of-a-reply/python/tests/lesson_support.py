"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the numbers and the grades made another way (with the decimal
module and a regular expression), a rival that reads the number after an
answer marker, and seeded replies of two made-up models: a terse one and a
wordy one that shows its working. The generator knows whether the answer that
a reply ends on is the gold answer."""
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from decimal import Decimal, InvalidOperation
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "last_number"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9701, "cases": 4000}
MODELS = {"terse": {"right": 0.70, "working": 0.25, "marker": 0.9}, "wordy": {"right": 0.62, "working": 0.85, "marker": 0.6}}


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


def number_another_way(word):
    """A word as a number another way: the signs before and after it cut off
    with a regular expression, and the rest read by the decimal module. A word
    that is no finite number gives None."""
    cleaned = re.sub(r"^[($]+|[.,;:!?)%]+$", "", word).replace(",", "")
    try:
        value = Decimal(cleaned)
    except InvalidOperation:
        return None
    return float(value) if value.is_finite() else None


def last_number_another_way(reply):
    """The last number of a reply another way: all its numbers in order,
    and then the last of them."""
    numbers = [number for number in (number_another_way(word) for word in reply.split()) if number is not None]
    return numbers[-1] if numbers else None


def graded_another_way(gold, reply):
    number = last_number_another_way(reply)
    return number is not None and Decimal(str(number)) == Decimal(gold)


def after_marker(gold, reply, marker="Answer:"):
    """A rival: the number after the last answer marker. True or False when
    there is a marker, and None when the reply has none."""
    place = reply.rfind(marker)
    if place < 0:
        return None
    numbers = [number for number in (number_another_way(word) for word in reply[place + len(marker):].split()) if number is not None]
    return bool(numbers) and Decimal(str(numbers[0])) == Decimal(gold)


def shown(rng, value):
    """A number as a reply writes it: now and then with commas for the
    thousands, or with a zero after the point."""
    if isinstance(value, int) and value >= 1000 and rng.random() < 0.5:
        return f"{value:,}"
    if isinstance(value, int) and rng.random() < 0.08:
        return f"{value}.0"
    return str(value)


def case(rng, model, markers=False):
    """One seeded case: (the gold answer as text, the reply, whether the
    answer that the reply ends on is the gold answer, the model)."""
    first, second = rng.randint(2, 60), rng.randint(2, 40)
    form = rng.choice(["times", "plus", "half"])
    if form == "times":
        gold, working = first * second, f"{first} times {second}"
    elif form == "plus":
        gold, working = first * 25 + second, f"{first * 25} plus {second}"
    else:
        gold, working = (first // 2 if first % 2 == 0 else first / 2), f"half of {first}"
    right = rng.random() < MODELS[model]["right"]
    if right:
        final = gold
    else:
        pick = rng.random()
        if pick < 0.25 and isinstance(gold, int):
            final = int(f"1{gold}")
        elif pick < 0.45 and isinstance(gold, int):
            final = gold * 10
        elif pick < 0.75:
            final = gold + rng.choice([1, 2, 10])
        else:
            final = first + second if first + second != gold else first + second + 1
    text = shown(rng, final) + rng.choice(["", " euros", " percent", ""])
    wordy = rng.random() < MODELS[model]["working"]
    draw = rng.random()
    if not right and draw < 0.03:
        reply = "I cannot work that out."
    elif not wordy:
        reply = rng.choice([f"{text}.", f"The answer is {text}.", f"It comes to {text}."])
    elif right:
        reply = f"The answer is {text}, which is {working}." if draw < 0.2 else rng.choice([f"{working} is {text}.", f"First {first}. Then {second}. So the total is {text}."])
    elif draw < 0.45:
        reply = f"{working} is {text}."
    elif draw < 0.80:
        reply = f"I first got {gold}, but with the fee it is {text}."
    else:
        reply = f"So it is {text}, and not {gold}."
    if markers and reply != "I cannot work that out." and rng.random() < MODELS[model]["marker"]:
        reply += f" Answer: {text}." + (f" That is {working}." if rng.random() < 0.15 else "")
    return (str(gold), reply, right, model)


def replies(seed=RUN["seed"], count=RUN["cases"], markers=False):
    """All seeded cases, the two models in turn. With `markers`, the prompt
    asked for a last line that begins with Answer:, and a model follows that
    in 9 of 10 replies (the terse one) or in 6 of 10 (the wordy one)."""
    rng = random.Random(seed)
    return [case(rng, "terse" if number % 2 == 0 else "wordy", markers) for number in range(count)]


def rounded(seed, count=1000):
    """Seeded cases for the practice variation: (the gold answer with four
    decimals, the reply, whether it is right, how far its number is from the
    gold answer). A right reply states the gold answer rounded to three
    digits. A wrong one is off by 2 to 30 in a hundred, or, in 3 of 10 wrong
    replies, by less than one in a hundred."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        gold = round(rng.uniform(1, 5000), 4)
        if rng.random() < 0.65:
            value, right = float(f"{gold:.3g}"), True
        else:
            off = rng.uniform(0.001, 0.009) if rng.random() < 0.3 else rng.uniform(0.02, 0.30)
            value, right = float(f"{gold * (1 + off):.6g}"), False
        text = f"{value:,.10g}" if value >= 1000 and rng.random() < 0.5 else f"{value:.10g}"
        out.append((f"{gold}", f"That makes about {text}.", right, abs(value - gold) / gold))
    return out
