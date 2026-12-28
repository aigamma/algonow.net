"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded replies cut at seeded places. The lesson files do not import
this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "stream_decode"
FIXTURES = HERE.parent / "fixtures"

# The seeded replies. Each of 3,000 replies has 20 to 60 words. A reply is in one of three kinds of writing, 1,000
# of each: plain, with words of the letters of English alone; accents, in which a word is one with an accented
# letter or a euro sign one time in four; and wide, in which a word is one written in characters of three or four
# bytes one time in four. The bytes of a reply reach the gateway in reads of 4 to 32 bytes, every length as likely
# as the others. The words are real and the replies are not: they are words in a row. The lengths of the reads are
# made up too. The numbers show what a cut inside a character does and how often a cut falls inside one for these
# lengths, and not how often it happens on a real network.
RUN = {"seed": 15801, "replies": 3000, "least": 20, "most": 60, "shortest": 4, "longest": 32}
KINDS = ("plain", "accents", "wide")
PLAIN = """your order has been sent and will arrive on monday please keep the receipt for the refund we are sorry about the delay a new card was added to the account the invoice is ready
thank you for the payment the password can be reset from the login page""".split()
ACCENTS = ["pr\u00eat", "re\u00e7u", "d\u00e9j\u00e0", "envoy\u00e9", "\u20ac", "12\u00a0\u20ac", "caf\u00e9", "gr\u00f6\u00dfe", "ma\u00f1ana", "\u00fcber", "na\u00efve", "\u00e9t\u00e9", "fa\u00e7ade", "o\u00f9", "No\u00ebl",
           "stra\u00dfe", "se\u00f1or", "cr\u00e8me", "r\u00f4le", "\u00e0"]
WIDE = ["\u6ce8\u6587", "\u8fd4\u91d1", "\u65e5\u672c\u8a9e", "\u3042\u308a\u304c\u3068\u3046", "\u9818\u53ce\u66f8", "\U0001f600", "\U0001f4e6", "\u2713", "\u20ac", "\ud55c\uad6d\uc5b4", "\u0e02\u0e2d\u0e1a\u0e04\u0e38\u0e13",
        "\U0001f44d", "\u914d\u9001", "\u652f\u6255\u3044", "\u2192"]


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


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"], shortest=RUN["shortest"], longest=RUN["longest"]):
    """The replies of one seed: for each its kind, its text, its bytes, and the places where the reads end."""
    rng = random.Random(seed)
    replies = []
    for number in range(RUN["replies"]):
        kind = KINDS[number % len(KINDS)]
        words = []
        for _ in range(rng.randint(RUN["least"], RUN["most"])):
            if kind == "accents" and rng.random() < 0.25:
                words.append(rng.choice(ACCENTS))
            elif kind == "wide" and rng.random() < 0.25:
                words.append(rng.choice(WIDE))
            else:
                words.append(rng.choice(PLAIN))
        text = " ".join(words)
        data = text.encode("utf-8")
        cuts = []
        place = rng.randint(shortest, longest)
        while place < len(data):
            cuts.append(place)
            place += rng.randint(shortest, longest)
        replies.append((kind, text, data, tuple(cuts)))
    return tuple(replies)


def inside(data, place):
    """Whether a cut at this place falls inside a character: the byte after it goes on with a character that has
    begun, which in UTF-8 is a byte from 0x80 to 0xBF."""
    return place < len(data) and 0x80 <= data[place] <= 0xBF


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], shortest=RUN["shortest"], longest=RUN["longest"]):
    """Every seeded reply with the functions of the worked example: decoded alone, and decoded in step. For the
    second way also in how many reads bytes were kept for the next one, and the most that were kept."""
    from stream_decode import solution
    out = {kind: {"replies": 0, "characters": 0, "bytes": 0, "reads": 0, "cuts inside": 0, "damaged": 0, "marks": 0, "whole": 0, "kept reads": 0, "most kept": 0} for kind in KINDS}
    for kind, text, data, cuts in world(seed, shortest, longest):
        row = out[kind]
        reads = solution.reads_of(data, list(cuts))
        alone = solution.decoded_alone(reads)
        in_step = solution.decoded_in_step(reads)
        row["replies"] += 1
        row["characters"] += len(text)
        row["bytes"] += len(data)
        row["reads"] += len(reads)
        row["cuts inside"] += sum(1 for cut in cuts if inside(data, cut))
        row["damaged"] += "".join(alone) != text
        row["marks"] += solution.marks(alone)
        row["whole"] += "".join(in_step) == text and solution.marks(in_step) == 0
        arrived = sent = 0
        for read, piece in zip(reads, in_step, strict=True):
            arrived += len(read)
            sent += len(piece.encode("utf-8"))
            row["kept reads"] += arrived > sent
            row["most kept"] = max(row["most kept"], arrived - sent)
    return out
