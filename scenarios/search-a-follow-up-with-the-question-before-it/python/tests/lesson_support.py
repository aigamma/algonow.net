"""Shared by the lesson's tests: where the files are, how to run one alone,
seeded conversations over seeded pages, and two other ways of building
the search that the lesson is compared with. The lesson files do not
import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "follow_up"
FIXTURES = HERE.parent / "fixtures"

# The seeded world: 40 topics and 8 aspects, such as what something costs
# or how long it takes. A topic has three words of its own, an aspect has
# two that every topic shares, and a topic has a page for five of the
# aspects: 200 pages. Every page and every question also has a few words
# from a common pool of 30, which is the noise. A conversation has one to
# six questions. A question that stands alone has two of the words of its
# topic and the words of its aspect. A follow-up has the words of its
# aspect and none of its topic: it leans on an earlier question. After the
# first question, half of the questions are follow-ups, a fifth stand
# alone on the same topic, and the rest begin a new topic. All of this is
# made up: it shows what each way of building the search does with one
# kind of conversation, and not what any real chat looks like.
RUN = {"seed": 13801, "topics": 40, "aspects": 8, "pages_per_topic": 5, "conversations": 400, "pool": 30, "k": 3}
KINDS = ("first", "alone, same topic", "alone, new topic", "follow-up after a question that stands alone", "follow-up after a follow-up")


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
def world(seed=RUN["seed"], conversations=RUN["conversations"]):
    """The seeded pages as (name, text), and the seeded conversations: each a list of (question, the name of the page
    that answers it, the kind of question)."""
    rng = random.Random(seed)
    topics, aspects, pool = RUN["topics"], RUN["aspects"], RUN["pool"]
    topic_words = [[f"t{topic}w{place}" for place in range(3)] for topic in range(topics)]
    aspect_words = [[f"a{aspect}w{place}" for place in range(2)] for aspect in range(aspects)]

    def some(count):
        return [f"c{int(rng.random() * pool)}" for _ in range(count)]

    def drawn(items, count):
        keyed = [(rng.random(), item) for item in items]
        keyed.sort()
        return [item for key, item in keyed[:count]]

    made, has = [], {}
    for topic in range(topics):
        has[topic] = sorted(drawn(range(aspects), RUN["pages_per_topic"]))
        for aspect in has[topic]:
            made.append((rng.random(), topic, aspect))
    made.sort()
    pages = []
    for key, topic, aspect in made:
        pages.append((f"t{topic}a{aspect}", " ".join(topic_words[topic] + aspect_words[aspect] + some(4))))

    def alone(topic, aspect):
        return " ".join(drawn(topic_words[topic], 2) + aspect_words[aspect] + some(2))

    def other(items, not_this):
        left = [item for item in items if item != not_this]
        return left[int(rng.random() * len(left))]

    talks = []
    for _ in range(conversations):
        length = 1 + int(rng.random() * 6)
        topic = int(rng.random() * topics)
        aspect = has[topic][int(rng.random() * len(has[topic]))]
        turns = [(alone(topic, aspect), f"t{topic}a{aspect}", KINDS[0])]
        leaning = False
        for _ in range(length - 1):
            roll = rng.random()
            if roll < 0.5:
                aspect = other(has[topic], aspect)
                turns.append((" ".join(aspect_words[aspect] + some(2)), f"t{topic}a{aspect}", KINDS[4] if leaning else KINDS[3]))
                leaning = True
            elif roll < 0.7:
                aspect = other(has[topic], aspect)
                turns.append((alone(topic, aspect), f"t{topic}a{aspect}", KINDS[1]))
                leaning = False
            else:
                topic = other(range(topics), topic)
                aspect = has[topic][int(rng.random() * len(has[topic]))]
                turns.append((alone(topic, aspect), f"t{topic}a{aspect}", KINDS[2]))
                leaning = False
        talks.append(tuple(turns))
    return tuple(pages), tuple(talks)


def joined(conversation, pages, k, words, shared, best):
    """Another way: the last two questions as one text, so that a word of the earlier one counts as much as a word of
    the last one."""
    asked = words(" ".join(conversation[-2:]))
    return best([(shared(asked, on_page), name) for name, on_page in pages], k)


def whole(conversation, pages, k, words, shared, best):
    """Another way: every question of the conversation as one text."""
    asked = words(" ".join(conversation))
    return best([(shared(asked, on_page), name) for name, on_page in pages], k)


def one_before_at(weight, words, shared, best):
    """The rule of the lesson with another weight for the question before: a search that takes the conversation so
    far, the pages, and k."""
    def search(conversation, pages, k):
        asked, before = words(conversation[-1]), words(" ".join(conversation[-2:-1]))
        return best([(shared(asked, on_page) + weight * shared(before, on_page), name) for name, on_page in pages], k)
    return search


def found_by(search, seed=RUN["seed"], k=RUN["k"], words=None):
    """For each kind of question, how many of the seeded questions find the page that answers them among the k best,
    and how many questions of that kind there are. `search` takes the conversation so far, the pages, and k."""
    pages, talks = world(seed)
    listed = [(name, words(text)) for name, text in pages]
    out = {kind: [0, 0] for kind in KINDS}
    for turns in talks:
        so_far = []
        for question, wanted, kind in turns:
            so_far.append(question)
            out[kind][1] += 1
            if wanted in search(so_far, listed, k):
                out[kind][0] += 1
    return out
