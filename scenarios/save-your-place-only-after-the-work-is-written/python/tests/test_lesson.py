"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: both jobs are compared with
ones played another way (lesson_support.py), on the sixteen events of the
lesson, killed at every moment and at seeded ones. 200 seeded streams are
measured beside this file, in test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, actions_of, another_way, expected, played, run_alone, run_source_alone
from stream_place import practice_answer, starter
from stream_place.solution import EVENTS, KILLED_AFTER, SIZE, alive, as_shipped, by_the_rule, lost, until_done

IDS = [key for key, text in EVENTS]


def fresh(fuel):
    return {"place": 0, "store": {}, "writes": 0, "fuel": fuel}


def left(state):
    """What a job leaves behind, without the fuel of its last run."""
    return {"place": state["place"], "store": state["store"], "writes": state["writes"]}


def into_a_list(write, kills):
    """The job of the rule with a list as its sink, where the lesson has a dictionary: an action is the write of
    one event or the save of the place, and a run is killed when its fuel is used up."""
    sink, place = [], 0
    for fuel in list(kills) + [-1]:
        while place < len(EVENTS):
            batch = EVENTS[place:place + SIZE]
            killed = False
            for event in batch:
                if fuel == 0:
                    killed = True
                    break
                fuel -= 1
                write(sink, [event])
            if killed or fuel == 0:
                break
            fuel -= 1
            place += len(batch)
        if place >= len(EVENTS):
            break
    return sink


class Watched(dict):
    """A dictionary that writes down what is put into it: for the state of a job, every save of the place; for
    its store, every write of an event."""

    def __init__(self, log, kind, content=()):
        super().__init__(content)
        self.log, self.kind = log, kind

    def __setitem__(self, key, value):
        if self.kind == "store":
            self.log.append(["write", key])
        elif key == "place":
            self.log.append(["place", value])
        super().__setitem__(key, value)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_sixteen_events_in_batches_of_four(self):
        self.assertEqual([len(EVENTS), IDS, len(set(text for key, text in EVENTS)), SIZE, KILLED_AFTER, len(EVENTS) // SIZE * (SIZE + 1)], [16, [f"e{number}" for number in range(1, 17)], 16, 4, 7, 20],
                         "four batches, and a run that is not killed takes 20 actions: 16 writes and 4 saves of the place")

    def test_the_python_constructs_do_what_the_page_says(self):
        kills = [7]
        grown = kills + [-1]
        store = {"e1": "a"}
        tried = []
        for fuel in [0, 3, -1]:
            tried.append(fuel)
            if fuel == 3:
                break
        self.assertEqual([EVENTS[12:16] == EVENTS[12:99], EVENTS[16:20], grown, kills, "e1" in store, "e2" not in store, dict([("e1", "a"), ("e2", "b")]), ", ".join(["e6", "e7"]), list(range(1, 4)), len(range(1, 20)), tried, until_done.__name__, f"{'e1'}: {store['e1']}"],
                         [True, [], [7, -1], [7], True, True, {"e1": "a", "e2": "b"}, "e6, e7", [1, 2, 3], 19, [0, 3], "until_done", "e1: a"],
                         "a slice past the end of a list gives what is there; a list plus a list is a new list; break leaves the loop at once")

    def test_alive_spends_one_action_and_says_no_when_none_is_left(self):
        state = fresh(3)
        answers = [alive(state) for _ in range(5)]
        endless = fresh(-1)
        self.assertEqual([answers, state["fuel"], [alive(endless) for _ in range(40)] == [True] * 40, state["place"], state["store"]], [[True, True, True, False, False], 0, True, 0, {}], "three actions, then no more; a fuel of -1 never reaches 0")

    def test_one_run_as_shipped_saves_the_place_before_it_writes(self):
        state = fresh(KILLED_AFTER)
        done = as_shipped(EVENTS, state)
        self.assertEqual([done, state["place"], sorted(state["store"]), state["writes"], state["fuel"]], [False, 8, ["e1", "e2", "e3", "e4", "e5"], 5, 0], "killed after 7 actions: the place says 8, and 5 events are written")
        whole = fresh(-1)
        self.assertEqual([as_shipped(EVENTS, whole), whole["place"], whole["store"] == dict(EVENTS), whole["writes"], as_shipped([], fresh(0)), as_shipped(EVENTS, {"place": 16, "store": {}, "writes": 0, "fuel": 0})], [True, 16, True, 16, True, True],
                         "a run that is not killed writes every event once; a job with nothing left to do is done without an action")

    def test_one_run_with_the_rule_writes_before_it_saves_the_place(self):
        state = fresh(KILLED_AFTER)
        done = by_the_rule(EVENTS, state)
        self.assertEqual([done, state["place"], sorted(state["store"]), state["writes"], state["fuel"]], [False, 4, ["e1", "e2", "e3", "e4", "e5", "e6"], 6, 0], "killed after 7 actions: 6 events are written, and the place says 4")
        whole = fresh(-1)
        self.assertEqual([by_the_rule(EVENTS, whole), whole["place"], whole["store"] == dict(EVENTS), whole["writes"], by_the_rule([], fresh(0)), [left(until_done(by_the_rule, EVENTS[:count], []))["place"] for count in (1, 4, 5, 6)]], [True, 16, True, 16, True, [1, 4, 5, 6]],
                         "a last batch that is short moves the place by its own length")

    def test_until_done_starts_the_job_again_until_it_is_done(self):
        kills = [7, 3]
        state = until_done(by_the_rule, EVENTS, kills)
        self.assertEqual([kills, sorted(state), state["place"], len(state["store"]), state["writes"], until_done(as_shipped, EVENTS, [])["writes"], left(until_done(by_the_rule, EVENTS, [99])) == left(until_done(by_the_rule, EVENTS, []))],
                         [[7, 3], ["fuel", "place", "store", "writes"], 16, 16, 21, 16, True], "the list of kills is not changed; a kill that comes after the job is done changes nothing")
        rng = random.Random(1241)
        for case in range(120):
            kills = [int(rng.random() * 9) for _ in range(int(rng.random() * 6))]
            count = int(rng.random() * 17)
            for job, place_first in ((as_shipped, True), (by_the_rule, False)):
                mine, other = left(until_done(job, EVENTS[:count], kills)), another_way(EVENTS[:count], SIZE, place_first, kills)
                self.assertEqual(mine, {"place": other["place"], "store": other["store"], "writes": other["writes"]}, f"case {case}: {job.__name__} on {count} events, killed after {kills}")

    def test_as_shipped_the_rest_of_a_batch_is_lost_and_nothing_fails(self):
        state = until_done(as_shipped, EVENTS, [KILLED_AFTER])
        self.assertEqual([lost(EVENTS, state), state["place"], len(state["store"]), state["writes"]], [["e6", "e7", "e8"], 16, 13, 13], "the place of the second batch was saved before its events were written, so the next run began after them: 13 of 16, and a place that says all is done")
        twice = played(as_shipped, EVENTS, [7, 3])
        self.assertEqual([len(twice["store"]), lost(EVENTS, twice), twice["runs"], twice["holes"] > 0], [11, ["e6", "e7", "e8", "e11", "e12"], 3, True], "every kill in the middle of a batch loses the rest of it")

    def test_with_the_rule_a_kill_repeats_work_and_never_skips_it(self):
        state = until_done(by_the_rule, EVENTS, [KILLED_AFTER])
        self.assertEqual([state["store"] == dict(EVENTS), lost(EVENTS, state), state["writes"], state["place"]], [True, [], 18, 16], "e5 and e6 are written a second time, under their own keys")
        rng = random.Random(1242)
        for case in range(120):
            kills = [int(rng.random() * 12) for _ in range(int(rng.random() * 8))]
            out = played(by_the_rule, EVENTS, kills)
            self.assertEqual([out["store"] == dict(EVENTS), out["holes"]], [True, 0], f"case {case}: killed after {kills}: every event is in the store, and after every kill every event before the saved place was")

    def test_killed_at_every_moment_as_shipped_loses_at_sixteen_of_nineteen(self):
        shipped = [len(lost(EVENTS, until_done(as_shipped, EVENTS, [moment]))) for moment in range(0, 22)]
        ruled = [until_done(by_the_rule, EVENTS, [moment]) for moment in range(0, 22)]
        self.assertEqual([shipped, sum(1 for count in shipped[1:20] if count), [state["writes"] for state in ruled], [len(lost(EVENTS, state)) for state in ruled] == [0] * 22],
                         [[0, 4, 3, 2, 1] * 4 + [0, 0], 16, [16, 17, 18, 19, 20] * 4 + [16, 16], True],
                         "as shipped only a kill between two batches loses nothing; with the rule a kill costs up to four writes, and never an event")

    def test_a_batch_that_never_fits_into_a_run_is_never_done(self):
        ruled, shipped = played(by_the_rule, EVENTS, [2] * 50), played(as_shipped, EVENTS, [2] * 50)
        self.assertEqual([ruled["runs"], ruled["writes"], ruled["place"], len(ruled["store"]), shipped["runs"], len(shipped["store"]), sorted(shipped["store"], key=IDS.index)], [51, 116, 16, 16, 5, 4, ["e1", "e5", "e9", "e13"]],
                         "killed after every 2 actions, the rule writes the first two events 50 times and saves no place until it is left alone; what shipped is done in 5 runs, with 4 of 16 events")

    def test_lost_names_the_events_that_are_not_in_the_store_and_inputs_are_not_modified(self):
        self.assertEqual([lost(EVENTS, {"store": {}}) == IDS, lost(EVENTS, {"store": dict(EVENTS)}), lost(EVENTS, {"store": {"e2": "x", "e16": "y"}})[:3], lost([], {"store": {}})], [True, [], ["e1", "e3", "e4"], []])
        events = list(EVENTS)
        until_done(as_shipped, events, [5, 5])
        until_done(by_the_rule, events, [5, 5])
        self.assertEqual(events, EVENTS)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its write replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def write(sink, batch):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a batch that is written twice leaves each of its 4 events once; got 8 events\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        sink = []
        starter.write(sink, starter.EVENTS[:2])
        starter.write(sink, starter.EVENTS[:2])
        self.assertEqual([starter.SIZE, len(starter.EVENTS), starter.EVENTS[0], starter.EVENTS[15], sink], [SIZE, 16, ("e1", "ticket 1"), ("e16", "ticket 16"), [("e1", "ticket 1"), ("e2", "ticket 2")] * 2], "as shipped write appends every event it is handed")

    def test_starter_check_catches_a_version_that_knows_events_by_their_text(self):
        body = '''def write(sink, batch):
    known = set()
    for key, text in sink:
        known.add(text)
    for key, text in batch:
        if text not in known:
            sink.append((key, text))
            known.add(text)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: two events with the same text and different ids are both kept; got [('e1', 'login fails')]")

    def test_starter_check_catches_a_version_that_compares_the_whole_event(self):
        body = '''def write(sink, batch):
    for event in batch:
        if event not in sink:
            sink.append(event)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: an id that is already in the list is not appended again, whatever its text; got [('e1', 'first text'), ('e1', 'second text'), ('e1', 'third text')]")
        once = '''def write(sink, batch):
    known = set()
    for key, text in sink:
        known.add(key)
    for key, text in batch:
        if key not in known:
            sink.append((key, text))'''
        self.assertEqual(self.first_line_of(once), "NOT OK: an id that is already in the list is not appended again, whatever its text; got [('e1', 'first text'), ('e1', 'second text')]")

    def test_starter_check_catches_a_version_that_skips_a_whole_batch_for_one_known_event(self):
        body = '''def write(sink, batch):
    known = set()
    for key, text in sink:
        known.add(key)
    for key, text in batch:
        if key in known:
            return
    for key, text in batch:
        if key not in known:
            sink.append((key, text))
            known.add(key)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a batch that is half new adds its new half, in order; got 4 events")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def write(sink, batch):
    for key, text in batch:
        seen = False
        for old_key, old_text in sink:
            if old_key == key:
                seen = True
        if not seen:
            sink.append((key, text))'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_appends_an_event_once_however_often_it_is_written(self):
        write = practice_answer.write
        sink = []
        self.assertEqual([write(sink, EVENTS[0:4]), write(sink, EVENTS[0:4]), write(sink, EVENTS[2:6]), write(sink, []), write(sink, [("e1", "other text"), ("e99", "new"), ("e99", "again")])], [None] * 5)
        self.assertEqual(sink, EVENTS[0:6] + [("e99", "new")], "each id once, in the order of first arrival, and the first text of an id stays")
        rng = random.Random(1243)
        for case in range(120):
            sink, batches = [], []
            for _ in range(1 + int(rng.random() * 8)):
                start = int(rng.random() * 14)
                batches.append(EVENTS[start:start + 1 + int(rng.random() * 5)])
                write(sink, batches[-1])
            first = []
            for batch in batches:
                for event in batch:
                    if event not in first:
                        first.append(event)
            self.assertEqual(sink, first, f"case {case}")
        doubled, kept = into_a_list(starter.write, [KILLED_AFTER]), into_a_list(write, [KILLED_AFTER])
        self.assertEqual([len(doubled), len(set(doubled)), [key for key, text in doubled[4:8]], kept == EVENTS], [18, 16, ["e5", "e6", "e5", "e6"], True], "the job of the rule, killed after 7 actions, appends 18 events to a list as shipped, e5 and e6 twice, and 16 with the answer")
        for kills in ([1], [3, 3, 3], [6, 1, 9], [2] * 30):
            self.assertEqual(into_a_list(write, kills), EVENTS, f"killed after {kills}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def write(sink, batch):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "SIZE = 4 ", "\n# The stream: an id and a text for every event."), segment(solution, "SIZE = 4 ", "KILLED_AFTER = 7 "), "the practice file has the batch size of the worked example")
        self.assertIn('    """Your change goes here. As shipped: every event is appended."""\n    for key, text in batch:\n        sink.append((key, text))\n\n\nif __name__', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the events,
    and for each job every action of every run, in order, as the job
    itself takes them, with what the job leaves behind; what each job
    loses when it is killed once at every moment; and the practice
    variation."""
    def watched(job):
        log = []
        state = Watched(log, "state", {"place": 0, "store": Watched(log, "store"), "writes": 0, "fuel": 0})
        runs = []
        for fuel in [KILLED_AFTER, -1]:
            dict.__setitem__(state, "fuel", fuel)
            begin, start = len(log), state["place"]
            done = job(EVENTS, state)
            runs.append({"from": start, "killed": not done, "actions": log[begin:]})
            if done:
                break
        return {"runs": runs, "place": state["place"], "stored": sorted(state["store"], key=IDS.index), "writes": state["writes"], "lost": lost(EVENTS, state)}

    doubled, kept = into_a_list(starter.write, [KILLED_AFTER]), into_a_list(practice_answer.write, [KILLED_AFTER])
    twice = []
    for key, text in doubled:
        if [other for other, _ in doubled].count(key) > 1 and key not in twice:
            twice.append(key)
    return {"size": SIZE, "killedAfter": KILLED_AFTER, "events": [list(event) for event in EVENTS], "shipped": watched(as_shipped), "ruled": watched(by_the_rule),
            "moments": {"shipped": [len(lost(EVENTS, until_done(as_shipped, EVENTS, [moment]))) for moment in range(1, 20)], "ruled": [len(lost(EVENTS, until_done(by_the_rule, EVENTS, [moment]))) for moment in range(1, 20)]},
            "practice": {"shipped": len(doubled), "answer": len(kept), "twice": twice, "list": [key for key, text in doubled]}}


class AnimationFixtures(unittest.TestCase):
    def test_stream_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "stream.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"size": SIZE, "killedAfter": KILLED_AFTER, "events": [list(event) for event in EVENTS]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[(run["from"], run["killed"], len(run["actions"])) for run in trace["shipped"]["runs"]], trace["shipped"]["runs"][0]["actions"], trace["shipped"]["lost"], trace["shipped"]["place"], trace["shipped"]["writes"],
                          [(run["from"], run["killed"], len(run["actions"])) for run in trace["ruled"]["runs"]], trace["ruled"]["runs"][0]["actions"], trace["ruled"]["runs"][1]["actions"][:5], trace["ruled"]["lost"], trace["ruled"]["writes"],
                          sum(1 for count in trace["moments"]["shipped"] if count), sum(trace["moments"]["ruled"]), trace["practice"]],
                         [[(0, True, 7), (8, False, 10)], [["place", 4], ["write", "e1"], ["write", "e2"], ["write", "e3"], ["write", "e4"], ["place", 8], ["write", "e5"]], ["e6", "e7", "e8"], 16, 13,
                          [(0, True, 7), (4, False, 15)], [["write", "e1"], ["write", "e2"], ["write", "e3"], ["write", "e4"], ["place", 4], ["write", "e5"], ["write", "e6"]], [["write", "e5"], ["write", "e6"], ["write", "e7"], ["write", "e8"], ["place", 8]], [], 18,
                          16, 0, {"shipped": 18, "answer": 16, "twice": ["e5", "e6"], "list": IDS[:6] + IDS[4:]}])
        for name, job, place_first in (("shipped", as_shipped, True), ("ruled", by_the_rule, False)):
            state = until_done(job, EVENTS, [KILLED_AFTER])
            writes = [value for run in trace[name]["runs"] for kind, value in run["actions"] if kind == "write"]
            places = [value for run in trace[name]["runs"] for kind, value in run["actions"] if kind == "place"]
            self.assertEqual([len(writes), set(writes) == set(state["store"]), places[-1], trace[name]["stored"] == [key for key in IDS if key in state["store"]]], [state["writes"], True, state["place"], True], f"{name}: the actions of the trace are the writes and the saves of the real job")
            for run in trace[name]["runs"]:
                wanted = [[kind, value] for kind, value, text in actions_of(EVENTS[run["from"]:], SIZE, place_first)]
                wanted = [[kind, value + run["from"] if kind == "place" else value] for kind, value in wanted]
                self.assertEqual(run["actions"], wanted[:len(run["actions"])], f"{name}: a run does the actions that follow its place, in order")


if __name__ == "__main__":
    unittest.main()
