"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded help center with queries. The lesson files do not import this
module, and they run without it."""
import collections
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "title_weight"
FIXTURES = HERE.parent / "fixtures"

# The seeded help center has 250 pages of three kinds. A manual, of which there are 60, is the page about one topic:
# its title is the word of the topic and a second word that three topics share, and its body is long, 120 to 300
# words that say nothing, with each word of the title one to four times and two words of detail that no other page
# has. A note, of which there are 180, is short, 25 to 60 words, and mentions the words of one to three topics in
# passing; one note in five has the word of a topic in its own title as well. An index page, of which there are 10,
# is very long, 300 to 500 words, and lists the words of 20 topics, each two or three times. Every manual has one
# tag, a word that people use for its topic and that the manual does not have in its title or its body, and three
# notes in ten about a topic use that word once.
#
# 300 queries are asked, of three kinds. Six in ten are the two words of the title of a manual, and that manual is
# wanted. Two in ten are the two words of detail of a manual, which stand in no title, and that manual is wanted.
# Two in ten are the words of two topics, taken from a note about both, and any note about both is wanted: the two
# manuals each have one of the words in their title, and an index page may list both. For the practice variation
# 60 more queries are one tag, and the manual with that tag is wanted.
#
# The pages are made up; the numbers show what the length of a body does to a title when the two are one text, and
# what each way of repairing that costs, and not how real help pages are written.
RUN = {"seed": 16201, "topics": 60, "notes": 180, "indexes": 10, "queries": 300, "tag_queries": 60}
FILL = [f"f{number}" for number in range(300)]
WEIGHTS = (1, 2, 5, 10, 15, 30, 50)
APART = (0.5, 1.0, 2.0)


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


def second(query, texts, k=1.2, b=0.75):
    """BM25 once more, written another way: counters for the texts, and each word of the query looked at once."""
    counts = [collections.Counter(text.lower().split()) for text in texts]
    lengths = [sum(count.values()) for count in counts]
    found = []
    for count, length in zip(counts, lengths):
        score = 0.0
        for word in dict.fromkeys(query.lower().split()):
            having = sum(1 for other in counts if other[word])
            if count[word]:
                share = length * len(texts) / sum(lengths)
                score += math.log((len(texts) - having + 0.5) / (having + 0.5) + 1) * count[word] * (k + 1) / (count[word] + k * (1 - b) + k * b * share)
        found.append(score)
    return found


def one(count, share, k=1.2, b=0.75):
    """What a word that comes count times adds for each point of its weight, in a text whose length is share times the mean."""
    return count * (k + 1) / (count + k * (1 - b + b * share))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"]):
    """The pages of one seed, its queries, and the tag queries of the practice variation. A query is a text, the
    places of the pages that are wanted, and its kind."""
    rng = random.Random(seed)
    topics = RUN["topics"]
    pages = []
    for number in range(topics):
        title = [f"t{number}", f"u{number % 20}"]
        body = rng.choices(FILL, k=rng.randint(120, 300))
        for word in title:
            body += [word] * rng.randint(1, 4)
        body += [f"d{number}a"] * rng.randint(1, 2) + [f"d{number}b"] * rng.randint(1, 2)
        rng.shuffle(body)
        pages.append({"title": " ".join(title), "body": " ".join(body), "tags": f"s{number}"})
    abouts = []
    for number in range(RUN["notes"]):
        about = rng.sample(range(topics), rng.randint(1, 3))
        body = rng.choices(FILL, k=rng.randint(25, 60))
        for topic in about:
            body += [f"t{topic}"] * rng.randint(1, 2)
            if rng.random() < 0.6:
                body += [f"u{topic % 20}"] * rng.randint(1, 2)
            if rng.random() < 0.3:
                body.append(f"s{topic}")
        rng.shuffle(body)
        title = rng.sample(FILL, 2) + [f"note{number}"]
        if rng.random() < 0.2:
            title[0] = f"t{about[0]}"
        pages.append({"title": " ".join(title), "body": " ".join(body)})
        abouts.append(about)
    for number in range(RUN["indexes"]):
        body = rng.choices(FILL, k=rng.randint(300, 500))
        for topic in rng.sample(range(topics), 20):
            body += [f"t{topic}"] * rng.randint(2, 3)
        rng.shuffle(body)
        pages.append({"title": " ".join(rng.sample(FILL, 2) + [f"index{number}"]), "body": " ".join(body)})
    both = [place for place, about in enumerate(abouts) if len(about) >= 2]
    queries = []
    for _ in range(RUN["queries"]):
        kind = rng.choice(["title"] * 6 + ["detail"] * 2 + ["pair"] * 2)
        if kind == "title":
            target = rng.randrange(topics)
            queries.append((pages[target]["title"], (target,), kind))
        elif kind == "detail":
            target = rng.randrange(topics)
            queries.append((f"d{target}a d{target}b", (target,), kind))
        else:
            first, second = abouts[rng.choice(both)][:2]
            wanted = tuple(topics + place for place, about in enumerate(abouts) if first in about and second in about)
            queries.append((f"t{first} t{second}", wanted, kind))
    tagged = []
    for _ in range(RUN["tag_queries"]):
        target = rng.randrange(topics)
        tagged.append((f"s{target}", (target,), "tag"))
    return tuple(pages), tuple(queries), tuple(tagged)


def first_of(values):
    """The place of the page with the best score, and the earlier of two pages with the same score."""
    return max(range(len(values)), key=lambda place: (values[place], -place))


def kind_of(place):
    """What kind of page stands at a place of the seeded help center."""
    if place < RUN["topics"]:
        return "manual"
    return "note" if place < RUN["topics"] + RUN["notes"] else "index"


def tally(out, name, values, wanted, kind):
    """Count one query for one way of scoring: whether a page that is wanted came first, and if not, what kind of
    page came first in its place. When no page has a score above 0, nothing was found, and that is a miss."""
    row = out.setdefault(name, {})
    cell = row.setdefault(kind, [0, 0, {}])
    first = first_of(values)
    cell[1] += 1
    if values[first] > 0 and first in wanted:
        cell[0] += 1
    else:
        what = kind_of(first) if values[first] > 0 else "nothing"
        cell[2][what] = cell[2].get(what, 0) + 1


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], weights=WEIGHTS, others=True):
    """Every query of a seed, scored in every way: how often a page that is wanted comes first, by kind of query.
    The rule and what shipped are the functions of the worked example; the other ways are built from its scores."""
    from title_weight import solution
    pages, queries, tagged = world(seed)
    pages = list(pages)
    titles = [page["title"] for page in pages]
    bodies = [page["body"] for page in pages]
    joined = [solution.text_of(page, 1) for page in pages]
    out = {}
    for query, wanted, kind in queries:
        for weight in weights:
            tally(out, weight, solution.scored(query, pages, weight), wanted, kind)
        if not others:
            continue
        title_scores = solution.scores(query, titles)
        body_scores = solution.scores(query, bodies)
        tally(out, "title", title_scores, wanted, kind)
        tally(out, "body", body_scores, wanted, kind)
        for weight in APART:
            tally(out, ("apart", weight), [weight * title + body for title, body in zip(title_scores, body_scores)], wanted, kind)
        tally(out, "no length", solution.scores(query, joined, 1.2, 0.0), wanted, kind)
    return out


@functools.lru_cache(maxsize=None)
def practice_measured(seed=RUN["seed"]):
    """The tag queries of a seed with both versions of the practice variation and several weights for the tags, and
    all queries of the seed with the answer: how often a page that is wanted comes first."""
    from title_weight import practice_answer, starter
    pages, queries, tagged = world(seed)
    pages = list(pages)
    out = {}
    for query, wanted, kind in tagged:
        tally(out, "shipped", starter.scored(query, pages, {"title": 10, "body": 1, "tags": 10}), wanted, kind)
        for tags in (1, 3, 5, 10):
            tally(out, tags, practice_answer.scored(query, pages, {"title": 10, "body": 1, "tags": tags}), wanted, kind)
    for query, wanted, kind in queries:
        tally(out, "all", practice_answer.scored(query, pages, {"title": 10, "body": 1, "tags": 10}), wanted, kind)
    return out
