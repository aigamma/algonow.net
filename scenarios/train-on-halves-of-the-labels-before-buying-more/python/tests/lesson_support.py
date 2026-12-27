"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded world in which a small student is really trained on teacher
labels, so that the learning curve of the lesson is a measured one.

The student is a word counter (naive Bayes with one added to every count),
written out here in plain Python. It is not the lesson: it is what makes the
numbers of the lesson real."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "label_curve"
FIXTURES = HERE.parent / "fixtures"

QUEUES = 4
# The world of the lesson: its seed, the labels that were bought, the gold tickets of the team, and how hard the
# task is. The other gold tickets (TRUTH) stand for the truth that the team cannot see.
LESSON = {"seed": 10800, "bought": 3200, "gold": 1000, "truth": 5000, "signal": 0.5, "vocabulary": 600, "length": 8}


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


def world(seed, labels, gold, signal, vocabulary, length, teacher=0.9):
    """Seeded tickets as lists of word numbers. Each of the four queues has
    words of its own, a tenth of the vocabulary, half of them shared with the
    next queue. A word of a ticket is one of its queue's own words with the
    chance `signal`, and any word otherwise, the common ones more often. The
    teacher names the true queue with the chance `teacher`, and one of the
    other three otherwise. Returns `labels` tickets with the teacher's label,
    `gold` tickets with the true one, and how many of the teacher's labels
    are wrong. Only random() is drawn from, whose sequence for a seed Python
    guarantees."""
    rng = random.Random(seed)
    own = vocabulary // 10

    def ticket():
        queue = int(rng.random() * QUEUES)
        words = []
        for _ in range(length):
            if rng.random() < signal:
                words.append(queue * (own // 2) + int(rng.random() * own))
            else:
                words.append(int(vocabulary * rng.random() ** 2))
        return words, queue

    labeled = []
    wrong = 0
    for _ in range(labels):
        words, queue = ticket()
        if rng.random() >= teacher:
            queue = (queue + 1 + int(rng.random() * (QUEUES - 1))) % QUEUES
            wrong += 1
        labeled.append((words, queue))
    return labeled, [ticket() for _ in range(gold)], wrong


def train(examples, vocabulary):
    """A student: for each queue, the log of the share of each word among the
    words of the tickets with that label, and the log of the share of the
    label. Every count begins at one, so that no share is zero."""
    counts = [[1] * vocabulary for _ in range(QUEUES)]
    seen = [1] * QUEUES
    for words, label in examples:
        seen[label] += 1
        row = counts[label]
        for word in words:
            row[word] += 1
    logs = []
    for row in counts:
        total = sum(row)
        logs.append([math.log(count / total) for count in row])
    return logs, [math.log(count / sum(seen)) for count in seen]


def right(student, gold):
    """How many of the gold tickets the student puts in their true queue."""
    logs, prior = student
    hits = 0
    for words, queue in gold:
        best, best_score = 0, None
        for label in range(QUEUES):
            row = logs[label]
            score = prior[label]
            for word in words:
                score += row[word]
            if best_score is None or score > best_score:
                best, best_score = label, score
        hits += best == queue
    return hits


def experiment(seed, bought, gold, truth, signal, vocabulary, length, extra=0):
    """Everything about one world: the runs on equal parts of the labels that
    were bought, scored on the team's gold tickets; and, on the other gold
    tickets, what the last doubling truly gained and what the next one
    would, both in points. "after" is the score on the team's own gold
    tickets once the next doubling is bought. With `extra`, the last doubling
    is also read on a gold set that many tickets larger: "wide" is that
    reading from the mean of both halves."""
    labeled, tickets, wrong = world(seed, bought * 2, gold + truth + extra, signal, vocabulary, length)
    team, unseen, added = tickets[:gold], tickets[gold:gold + truth], tickets[gold + truth:]
    have = labeled[:bought]
    runs = {}
    for count in (8, 4, 2, 1):
        size = bought // count
        runs[size] = [right(train(have[start:start + size], vocabulary), team) for start in range(0, bought, size)]
    half = bought // 2
    students = [train(have[:half], vocabulary), train(have[half:], vocabulary), train(have, vocabulary), train(labeled, vocabulary)]
    first, second, whole, more = [right(student, unseen) for student in students]
    out = {"runs": runs, "last": 100 * (whole - (first + second) / 2) / truth, "next": 100 * (more - whole) / truth, "after": right(students[3], team)}
    if extra:
        first, second, whole = [runs[half][0] + right(students[0], added), runs[half][1] + right(students[1], added), runs[bought][0] + right(students[2], added)]
        out["wide"] = 100 * (whole - (first + second) / 2) / (gold + extra)
    return out


def worlds(count=60, first=20000):
    """Worlds that differ in how hard the task is: for each, the difficulty
    is drawn from its seed."""
    out = []
    for seed in range(first, first + count):
        rng = random.Random(seed * 7919)
        signal = (0.3, 0.4, 0.5, 0.6, 0.7)[int(rng.random() * 5)]
        vocabulary = (200, 400, 800, 1600)[int(rng.random() * 4)]
        length = (6, 8, 10)[int(rng.random() * 3)]
        out.append(experiment(seed, LESSON["bought"], LESSON["gold"], LESSON["truth"], signal, vocabulary, length, extra=3000))
    return out
