"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded pages and searches with one slip of the finger each. The lesson
files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

from closest_word import solution

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "closest_word"
FIXTURES = HERE.parent / "fixtures"

# The seeded help center. 300 pages have six words each, drawn from 262 words of the kind a help center has. A
# search is two words of one page. In 2,000 searches a finger slips once in the first word: two letters next to
# each other change places, a letter is dropped, a letter is added, or a letter is replaced, each as likely as the
# others, and the slip is drawn again when what comes out is a word of the index. In 1,000 other searches the second
# word is one of 60 words that the help center has nothing about. The words are real and the slips are made up: the
# numbers show how a bar on closeness trades searches that find nothing against words that are read wrongly, and
# not how often people mistype which letter.
RUN = {"seed": 15601, "pages": 300, "words": 6, "slips": 2000, "strangers": 1000}
WORDS = """account address agent alert amount answer app apply archive attach audit backup balance bank banner billing block bonus booking browser budget bundle button calendar cancel card cart catalog change charge chat check
checkout claim class client close code color comment company compare complaint confirm connect contact contract copy country coupon course credit currency customer dashboard data date deadline delay delete deliver delivery deposit device
discount dispute document domain download draft duplicate edit email enable error estimate event exchange expire export failed feature fee feedback field file filter finance folder forgot form format forward fraud free gateway gift
group guest guide help history holiday home hours import inbox include install insurance invite invoice item label language limit link list location lock login logout loyalty mail manage manual member menu merge message method migrate
mobile monthly name network notice notify number offer offline online option order outage package page paid partner password pause payment pending permission phone photo plan policy portal postal preview price pricing print privacy
profile promo purchase quote rating receipt record recover redeem refund region register reject release reminder remove renew rental repair replace reply report request reset restore return review reward role rule sale sample schedule
search seat security seller send server service session setting setup share shipping shop signup size status stock store student submit subscription summary support survey suspend sync tax team template tenant terms ticket timeout token
total tracking transfer trial update upgrade upload usage user username validate vendor verify version video voucher waiting wallet warranty website weekly welcome wholesale widget window wishlist withdraw workspace yearly zone""".split()
STRANGERS = """weather giraffe opera violin tornado marble galaxy sandwich umbrella pyramid lantern orchard thunder pepper canyon velvet walrus oxygen harbor meadow planet rocket garden castle bridge forest island jungle kitchen ladder
magnet needle ocean pencil quartz ribbon saddle tunnel valley wizard anchor basket candle dragon engine falcon guitar hammer igloo jacket kettle lizard mirror napkin oyster parrot rabbit spider turtle walnut""".split()
LETTERS = "abcdefghijklmnopqrstuvwxyz"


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


def slip(word, rng):
    """One slip of the finger in a word."""
    kind = rng.choice(["swap", "drop", "add", "change"])
    place = rng.randrange(len(word))
    if kind == "swap":
        place = rng.randrange(len(word) - 1)
        return word[:place] + word[place + 1] + word[place] + word[place + 2:]
    if kind == "drop":
        return word[:place] + word[place + 1:]
    if kind == "add":
        return word[:place] + rng.choice(LETTERS) + word[place:]
    return word[:place] + rng.choice(LETTERS) + word[place + 1:]


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"]):
    """The pages, the index that the lesson's own index_of makes of them, the searches with a slip, each with the
    word that was meant, and the searches with a stranger."""
    rng = random.Random(seed)
    pages = {}
    for number in range(RUN["pages"]):
        pages[f"D{number + 1}"] = " ".join(rng.sample(WORDS, RUN["words"]))
    index = solution.index_of(pages)
    names = list(pages)
    slips = []
    for _ in range(RUN["slips"]):
        word, other = rng.sample(pages[rng.choice(names)].split(), 2)
        typed = slip(word, rng)
        while typed == word or typed in index:
            typed = slip(word, rng)
        slips.append((typed, other, word))
    strangers = []
    for _ in range(RUN["strangers"]):
        strangers.append((rng.choice(pages[rng.choice(names)].split()), rng.choice(STRANGERS)))
    return pages, index, tuple(slips), tuple(strangers)


@functools.lru_cache(maxsize=None)
def measured(bar=solution.BAR, seed=RUN["seed"], module_name="solution"):
    """Every seeded search with the functions of a lesson file: found alone, as shipped, and read first."""
    module = __import__(f"closest_word.{module_name}", fromlist=["read"])
    pages, index, slips, strangers = world(seed)
    out = {"shipped finds": 0, "right": 0, "wrong": 0, "none": 0, "asked": 0, "wrong pages": 0, "by length": {}, "strangers read": 0, "strangers shown": 0, "strangers shipped": 0}
    for typed, other, word in slips:
        wanted = module.found(index, [word, other])
        out["shipped finds"] += bool(module.found(index, [typed, other]))
        words, notes = module.read(index, f"{typed} {other}", bar)
        got = module.found(index, words)
        if words[0] == word:
            key = "right"
            assert got == wanted and wanted
        elif words[0] == typed:
            key = "asked" if "could be" in notes[0] else "none"
            assert got == []
        else:
            key = "wrong"
            out["wrong pages"] += bool(got)
        out[key] += 1
        bucket = out["by length"].setdefault(len(word), {"right": 0, "wrong": 0, "none": 0, "asked": 0})
        bucket[key] += 1
    for known, stranger in strangers:
        out["strangers shipped"] += bool(module.found(index, [known, stranger]))
        words, notes = module.read(index, f"{known} {stranger}", bar)
        out["strangers read"] += words[1] != stranger
        out["strangers shown"] += bool(module.found(index, words))
    return out
