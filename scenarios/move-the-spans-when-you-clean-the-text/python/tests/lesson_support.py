"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded tickets with untidy blanks and marked spans. The lesson files do
not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "moved_spans"
FIXTURES = HERE.parent / "fixtures"

# The seeded tickets. A ticket is words in a row, and between two words stands a gap: one space 86 times in 100, and
# else two spaces, one or two line ends, a tab, or a line end with four spaces, as text has that was pasted from a
# mail. One ticket in five begins with a blank, and four in ten end with one or two. Each ticket has an order number,
# seven in ten have a name of two words, and half have an address of three words. These are marked: a span is the
# place where the piece starts and where it ends in the ticket as it came. In a quarter of the tickets the order
# number is said and marked a second time, and in 15 of 100 it stands once more without a mark, as one that the
# person who marked the ticket did not see. The gap inside a name or an address is as untidy as any other. For the
# practice variation a ticket may also hold characters that cannot be seen: the mark at the start of a file before
# 3 tickets in 10, and a space of no width or a soft hyphen in 3 words of 100 and alone in 2 gaps of 100. The tickets
# are made up; the numbers show how the old places behave when blanks are taken out, and not how untidy real text is.
RUN = {"seed": 16001, "tickets": 4000}
FILL = ("hello my the order is late please send it to and thanks for your help again today still not here yet we need "
        "this soon can you check").split()
FIRST = "Ana Ben Cleo Dev Eli Fay Gus Hana Ivo Jun Kai Lea".split()
LAST = "Ruiz Stone Tran Ueda Vega Wolf Xu Young Zane Abbas Berg Cho".split()
STREET = "Mill Oak Pine Lake Hill Park".split()
GAPS = [" "] * 86 + ["  "] * 6 + ["\n"] * 3 + ["\n\n"] * 2 + ["\t"] * 1 + ["\n    "] * 2
UNSEEN = "\u200b\u00ad"
MARK = "\ufeff"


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


def ticket(rng, unseen=False):
    """A ticket: its text as it came, its spans, and for each span the words that it marks, with one space between
    them. With unseen, some characters that cannot be seen are put in as well."""
    order = f"{rng.choice('ABC')}-{rng.randint(1000, 9999)}"
    pieces = [(None, word) for word in rng.sample(FILL, rng.randint(2, 5))]
    marked = [("order", order)]
    if rng.random() < 0.7:
        marked.append(("name", f"{rng.choice(FIRST)} {rng.choice(LAST)}"))
    if rng.random() < 0.5:
        marked.append(("address", f"{rng.randint(1, 99)} {rng.choice(STREET)} Lane"))
    if rng.random() < 0.25:
        marked.append(("order", order))
    for label, words in marked:
        pieces.append((label, words))
        pieces += [(None, word) for word in rng.sample(FILL, rng.randint(1, 6))]
    if rng.random() < 0.15:
        pieces.insert(rng.randint(0, len(pieces)), (None, order))

    def word(letters):
        if unseen and rng.random() < 0.03:
            cut = rng.randint(1, len(letters) - 1) if len(letters) > 1 else 0
            return letters[:cut] + rng.choice(UNSEEN) + letters[cut:]
        return letters

    def gap():
        between = rng.choice(GAPS)
        if unseen and rng.random() < 0.02:
            return between + rng.choice(UNSEEN) + rng.choice(GAPS)
        return between

    text = rng.choice(["", "", "", "", "", "", "", "", " ", "\n"])
    if unseen and rng.random() < 0.3:
        text = MARK + text
    spans, wanted = [], []
    for number, (label, words) in enumerate(pieces):
        if number:
            text += gap()
        parts = words.split(" ")
        start = len(text)
        text += word(parts[0])
        for part in parts[1:]:
            text += gap() + word(part)
        if label:
            spans.append((start, len(text), label))
            wanted.append(words)
    text += rng.choice(["", "", "", "", "", "", " ", "\n", "\n\n", "  "])
    return text, tuple(spans), tuple(wanted)


@functools.lru_cache(maxsize=None)
def tickets(seed=RUN["seed"], unseen=False):
    """The tickets of one seed."""
    rng = random.Random(seed)
    return tuple(ticket(rng, unseen) for _ in range(RUN["tickets"]))


def words_of(text):
    """The words of a text as pairs: where each starts and where it ends."""
    found, start = [], None
    for place, letter in enumerate(text + " "):
        if letter.isspace():
            if start is not None:
                found.append((start, place))
                start = None
        elif start is None:
            start = place
    return found


def labels(text, spans):
    """For each word of a text the label of the first span that touches it, or None: what a model that puts a label
    on every word is trained on."""
    out = []
    for start, end in words_of(text):
        label = None
        for span_start, span_end, name in spans:
            if span_start < end and start < span_end:
                label = name
                break
        out.append(label)
    return out


def start_by_hand(text, start):
    """Where a span that starts a word at `start` begins in the cleaned text, without a list of places: the cleaned
    text before it, and one space if there is any."""
    before = " ".join(text[:start].split())
    return len(before) + (1 if before else 0)


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"]):
    """Every seeded ticket with the functions of the worked example: what cleaning takes out, what the old places of
    the spans mark afterwards, what the moved spans mark, what a search for the marked words finds, and the labels
    that the words of the cleaned text get."""
    from moved_spans import solution
    out = {"tickets": 0, "changed": 0, "characters": 0, "taken out": 0, "spans": 0, "said again": 0, "still": 0, "near": 0, "apart": 0, "nothing": 0, "other inside": 0, "shorter": 0, "rule": 0, "by hand": 0, "first found wrong": 0,
           "next found wrong": 0, "words": 0, "words wrong": 0, "span words": 0, "span words wrong": 0, "tickets with a wrong span": 0, "first span still": 0, "moves": []}
    for text, spans, wanted in tickets(seed):
        clean, kept = solution.cleaned(text)
        out["tickets"] += 1
        out["changed"] += clean != text
        out["characters"] += len(text)
        out["taken out"] += len(text) - len(clean)
        truth = [solution.moved(span, kept) for span in spans]
        previous, wrong_here = 0, 0
        for number, (span, new, want) in enumerate(zip(spans, truth, wanted)):
            start, end, label = span
            out["spans"] += 1
            out["said again"] += wanted.index(want) != number
            out["rule"] += solution.marked(clean, new) == want
            out["by hand"] += new[0] == start_by_hand(text, start) and new[1] == new[0] + len(want)
            out["other inside"] += text[start:end] != want
            out["shorter"] += end - start != len(want)
            out["moves"].append(start - new[0])
            if solution.marked(clean, span) == want:
                out["still"] += 1
                out["first span still"] += number == 0
            else:
                wrong_here += 1
                if start < new[1] and new[0] < end:
                    out["near"] += 1
                else:
                    out["apart"] += 1
            out["nothing"] += solution.marked(clean, span) == ""
            out["first found wrong"] += clean.find(want) != new[0]
            found = clean.find(want, previous)
            out["next found wrong"] += found != new[0]
            if found >= 0:
                previous = found + len(want)
        out["tickets with a wrong span"] += wrong_here > 0
        right, shipped = labels(clean, truth), labels(clean, spans)
        out["words"] += len(right)
        out["words wrong"] += sum(1 for one, other in zip(right, shipped) if one != other)
        out["span words"] += sum(1 for one in right if one)
        out["span words wrong"] += sum(1 for one, other in zip(right, shipped) if one and one != other)
    return out
