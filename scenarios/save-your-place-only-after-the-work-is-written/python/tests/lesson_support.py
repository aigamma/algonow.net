"""Shared by the lesson's tests: where the files are, how to run one alone,
both jobs made another way, and seeded streams with seeded kills. The
lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "stream_place"
FIXTURES = HERE.parent / "fixtures"

# The seeded streams: 200 of them, each with 400 events. A job is killed
# again and again: every run gets a seeded number of actions, from 1 to
# 120, before it is killed, and the job is started again until it is done.
# An action is the write of one event or the save of the place. All of this
# is made up.
RUN = {"seed": 12401, "streams": 200, "events": 400, "longest": 120, "kills": 2000}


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


def actions_of(events, size, place_first):
    """Every action of a job that is never killed, in order, as pairs: a
    write of one event, or a save of the place."""
    out = []
    for start in range(0, len(events), size):
        batch = events[start:start + size]
        writes = [("write", key, text) for key, text in batch]
        save = [("place", start + len(batch), None)]
        out += save + writes if place_first else writes + save
    return out


def another_way(events, size, place_first, kills):
    """What a job leaves behind, played from its list of actions: a run
    does the actions that follow the place it finds, as many as it has
    fuel for; the next run begins again at the batch of the saved place."""
    place, store, writes, runs = 0, {}, 0, 0
    for fuel in list(kills) + [-1]:
        runs += 1
        todo = actions_of(events[place:], size, place_first)
        offset = place
        done = True
        for kind, value, text in todo:
            if fuel == 0:
                done = False
                break
            fuel -= 1
            if kind == "place":
                place = offset + value
            else:
                store[value] = text
                writes += 1
        if done:
            break
    return {"place": place, "store": store, "writes": writes, "runs": runs}


def played(job, events, kills):
    """The lesson's job, started again and again like until_done does, and
    counted: the runs it took, and after every kill the place it had saved
    and the events before that place that are not in the store."""
    state = {"place": 0, "store": {}, "writes": 0, "fuel": 0}
    runs, holes = 0, 0
    for fuel in list(kills) + [-1]:
        runs += 1
        state["fuel"] = fuel
        finished = job(events, state)
        holes += sum(1 for key, text in events[:state["place"]] if key not in state["store"])
        if finished:
            break
    return {"place": state["place"], "store": state["store"], "writes": state["writes"], "runs": runs, "holes": holes}


@functools.lru_cache(maxsize=None)
def streams(seed=RUN["seed"], count=RUN["streams"], events=RUN["events"], longest=RUN["longest"]):
    """Seeded streams: for each, its events and the fuel of every run that is killed."""
    rng = random.Random(seed)
    out = []
    for number in range(count):
        stream = tuple((f"s{number}e{place}", f"text {int(rng.random() * 1000)}") for place in range(events))
        kills = tuple(1 + int(rng.random() * longest) for _ in range(RUN["kills"]))
        out.append((stream, kills))
    return tuple(out)
