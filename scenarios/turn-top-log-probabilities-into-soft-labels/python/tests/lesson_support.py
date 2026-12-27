"""Shared by the lesson's tests: where the files are, how to run one alone,
a soft label made another way, and the answers of a made-up teacher whose
true opinion about each ticket is known."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "logprob_labels"
FIXTURES = HERE.parent / "fixtures"

# The made-up teacher: 5,000 answers. For each ticket it has an opinion, a
# probability for each of three labels; it is sure of its first label in six
# of ten answers. Every label comes in four forms, with and without a space
# in front and a capital, and the opinion is spread over them, the form with
# a space most often the largest. A little probability falls on words that
# are no label. In one answer of 25 the teacher does not answer with a label
# at all, and most of the probability is on such words. All shares are made up.
RUN = {"seed": 11301, "tickets": 5000, "labels": ("billing", "access", "bug"), "no_answer": 0.04, "sure": 0.6,
       "other_words": ("I", " Sorry", "The", " account", " It", " This", "Unfortunately", " refund")}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def soft_another_way(top, labels, least):
    """The soft label made another way: a probability is e to the power of
    its log, a token is compared with a label after its spaces are cut off at
    each end and its case is folded, and the sums are made with fsum."""
    chances = [(token.lstrip().rstrip().casefold(), math.e ** logprob) for token, logprob in top]
    seen = math.fsum(chance for name, chance in chances)
    by_label = {label: math.fsum(chance for name, chance in chances if name == label) for label in labels}
    total = math.fsum(by_label.values())
    if seen == 0:
        return None, 0.0
    if total == 0 or total / seen < least:
        return None, total / seen
    return {label: by_label[label] / total for label in labels}, total / seen


def forms_of(label):
    return (" " + label, label, label.capitalize(), " " + label.capitalize())


def answers(seed=RUN["seed"], tickets=RUN["tickets"]):
    """The answers of the made-up teacher: for each ticket every token with
    its probability, the most likely first; the teacher's opinion, a
    probability for each label; the place of its first label; and whether it
    answered with a label at all. Only rng.random() is drawn from."""
    rng = random.Random(seed)
    labels = RUN["labels"]
    words = RUN["other_words"]
    rows = []
    for _ in range(tickets):
        answered = rng.random() >= RUN["no_answer"]
        other = rng.random() * 0.08 if answered else 0.5 + rng.random() * 0.45
        top = int(rng.random() * 3)
        sure = rng.random() < RUN["sure"]
        first = 0.80 + rng.random() * 0.19 if sure else 0.34 + rng.random() * 0.46
        split = rng.random()
        opinion = [0.0, 0.0, 0.0]
        opinion[top] = first
        opinion[(top + 1) % 3] = (1 - first) * split
        opinion[(top + 2) % 3] = (1 - first) * (1 - split)
        top = opinion.index(max(opinion))
        tokens = []
        for place, label in enumerate(labels):
            weights = [3 * rng.random(), rng.random(), rng.random(), 0.3 * rng.random()]
            for form, weight in zip(forms_of(label), weights):
                tokens.append((form, (1 - other) * opinion[place] * weight / sum(weights)))
        shares = [rng.random(), rng.random(), rng.random()]
        start = int(rng.random() * len(words))
        for offset, share in enumerate(shares):
            tokens.append((words[(start + offset) % len(words)], other * share / sum(shares)))
        tokens.sort(key=lambda pair: -pair[1])
        rows.append({"tokens": tokens, "opinion": opinion, "top": labels[top], "answered": answered})
    return rows


def top_tokens(row, count):
    """What an API hands over: the `count` most likely tokens, each with its
    log probability."""
    return [(token, math.log(chance)) for token, chance in row["tokens"][:count] if chance > 0]


def distance(probs, opinion, labels=RUN["labels"]):
    """How far a soft label lies from the teacher's opinion: the differences
    of the three probabilities, added up. 0 is the same, and 2 is the most."""
    return sum(abs(probs[label] - opinion[place]) for place, label in enumerate(labels))
