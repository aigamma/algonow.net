"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten tickets of the lesson and on small streams made for one
purpose each. The same functions on a seeded stream of 5,000 tickets, with
outages, are measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from set_aside import practice_answer, starter
from set_aside.solution import BLIPS, KILLS, LIMIT, MOST, TICKETS, as_shipped, at, by_the_rule, handle, supervise


def fresh():
    return {"place": 0, "rows": {}, "tries": {}, "aside": {}}


def one_run(run, store, blips, tickets=TICKETS):
    """One run, and the name of the error that ended it, or None."""
    try:
        run(tickets, store, blips)
    except Exception as problem:
        return type(problem).__name__
    return None


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_tickets_and_three_of_them_have_a_fault(self):
        numbers = [name for name, amount in TICKETS if amount.replace(".", "", 1).isdigit()]
        self.assertEqual([LIMIT, MOST, len(TICKETS), [name for name, amount in TICKETS], BLIPS, KILLS, [name for name, amount in TICKETS if name not in numbers], TICKETS[5]],
                         [3, 10, 10, ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9", "t10"], {"t4": 1}, ["t9"], ["t6"], ("t6", "n/a")],
                         "the write of t4 times out once, the amount of t6 is no number, and the work on t9 kills the process")

    def test_the_python_constructs_do_what_the_page_says(self):
        name, amount = ("t1", "12.50")
        store = {"rows": {}}
        raised = []
        for text in ("12.50", "n/a"):
            try:
                store["rows"][text] = float(text)
            except ValueError as problem:
                raised.append(type(problem).__name__)
        for kind in (TimeoutError, MemoryError, ConnectionError):
            try:
                raise kind
            except Exception as problem:
                raised.append(type(problem).__name__)
        counts = {}
        counts["t6"] = counts.get("t6", 0) + 1
        numbered = []
        for number, item in enumerate(["a", "b"], start=1):
            numbered.append((number, item))
        self.assertEqual([name, amount, store, raised, {}.get("t6", 0), counts, numbered, dict(BLIPS) == BLIPS, dict(BLIPS) is BLIPS, f"{1:<4}|{'t4':<5}|{'the end':<8}|", ", ".join({"t1": 3, "t8": 3})],
                         ["t1", "12.50", {"rows": {"12.50": 12.5}}, ["ValueError", "TimeoutError", "MemoryError", "ConnectionError"], 0, {"t6": 1}, [(1, "a"), (2, "b")], True, False, "1   |t4   |the end |", "t1, t8"],
                         "the right side is worked out first, so a float that fails writes nothing; except Exception catches each of these errors")

    def test_handle_plays_three_faults(self):
        blips = dict(BLIPS)
        got = []
        for name in ("t1", "t4", "t4", "t6", "t6", "t9", "t9"):
            ticket = TICKETS[int(name[1:]) - 1]
            try:
                got.append(handle(ticket, blips))
            except Exception as problem:
                got.append(type(problem).__name__)
        self.assertEqual([got, blips, BLIPS, handle(("x", "7"), {"x": 0}), handle(("x", " 7.5 "), {})], [[12.5, "TimeoutError", 19.99, "ValueError", "ValueError", "MemoryError", "MemoryError"], {"t4": 0}, {"t4": 1}, 7.0, 7.5],
                         "the write of t4 times out once and then works; t6 and t9 fail every time; the copy of the blips is used up, and the one in the file is not")

    def test_as_shipped_a_fault_ends_the_run_and_the_place_stays(self):
        store, blips = fresh(), dict(BLIPS)
        ends = [one_run(as_shipped, store, blips) for _ in range(4)]
        self.assertEqual([ends, store["place"], store["rows"], store["tries"], store["aside"]], [["TimeoutError", "ValueError", "ValueError", "ValueError"], 5, {"t1": 12.5, "t2": 8.0, "t3": 40.0, "t4": 19.99, "t5": 5.0}, {}, {}],
                         "the first run dies at t4 and the second gets past it; from then on every run dies at t6, and the place stays in front of it")
        clean = fresh()
        self.assertEqual([one_run(as_shipped, clean, {}, TICKETS[:5]), clean["place"], len(clean["rows"]), one_run(as_shipped, clean, {}, TICKETS[:5]), one_run(as_shipped, fresh(), {}, [])], [None, 5, 5, None, None], "a stream without a fault is done in one run")

    def test_by_the_rule_counts_a_try_before_the_work(self):
        store, blips = fresh(), dict(BLIPS)
        first = one_run(by_the_rule, store, blips)
        after_one = (first, store["place"], dict(store["tries"]), list(store["rows"]))
        second = one_run(by_the_rule, store, blips)
        self.assertEqual([after_one, second, store["place"], store["tries"], list(store["rows"]), store["aside"]],
                         [("TimeoutError", 3, {"t1": 1, "t2": 1, "t3": 1, "t4": 1}, ["t1", "t2", "t3"]), "ValueError", 5, {"t1": 1, "t2": 1, "t3": 1, "t4": 2, "t5": 1, "t6": 1}, ["t1", "t2", "t3", "t4", "t5"], {}],
                         "the run that dies at t4 has left its try in the store, and so has the run that dies at t6, though neither wrote a row for it")
        killed = {"place": 8, "rows": {}, "tries": {}, "aside": {}}
        self.assertEqual([one_run(by_the_rule, killed, {}), killed["tries"], killed["place"], killed["rows"]], ["MemoryError", {"t9": 1}, 8, {}], "a run that is killed in the work has been counted too")

    def test_by_the_rule_sets_a_ticket_aside_after_three_tries_and_moves_on(self):
        store = {"place": 5, "rows": {}, "tries": {"t6": 3}, "aside": {}}
        end = one_run(by_the_rule, store, {})
        self.assertEqual([end, store["aside"], store["tries"], store["rows"], store["place"]], ["MemoryError", {"t6": 3}, {"t6": 3, "t7": 1, "t8": 1, "t9": 1}, {"t7": 7.25, "t8": 60.0}, 8],
                         "with three tries in the store t6 is set aside without a fourth, and the same run goes on to t7 and t8")
        short = {"place": 5, "rows": {}, "tries": {"t6": 2}, "aside": {}}
        self.assertEqual([one_run(by_the_rule, short, {}), short["aside"], short["tries"], short["place"]], ["ValueError", {}, {"t6": 3}, 5], "two tries are not three: the ticket is tried once more")
        over = {"place": 9, "rows": {}, "tries": {"t10": 7}, "aside": {}}
        self.assertEqual([one_run(by_the_rule, over, {}), over["aside"], over["rows"], over["place"]], [None, {"t10": 7}, {}, 10], "a count over the limit sets aside as well, with the count that was found")

    def test_a_fault_that_passes_is_tried_again_and_written(self):
        got = []
        for times in (0, 1, 2, 3, 4):
            store, log = supervise(by_the_rule, [("a", "1.5"), ("b", "2")], {"a": times}, MOST)
            got.append([len(log), store["tries"], store["rows"], store["aside"]])
        self.assertEqual(got, [[1, {"a": 1, "b": 1}, {"a": 1.5, "b": 2.0}, {}], [2, {"a": 2, "b": 1}, {"a": 1.5, "b": 2.0}, {}], [3, {"a": 3, "b": 1}, {"a": 1.5, "b": 2.0}, {}],
                               [4, {"a": 3, "b": 1}, {"b": 2.0}, {"a": 3}], [4, {"a": 3, "b": 1}, {"b": 2.0}, {"a": 3}]],
                         "a write that times out twice is written on the third try; one that times out three times is set aside, though a fourth try would have worked")

    def test_supervise_starts_a_run_again_after_every_crash(self):
        def one_ticket(tickets, store, blips):
            store["rows"][tickets[store["place"]][0]] = 0.0
            store["place"] += 1

        def never(tickets, store, blips):
            raise KeyError("no such row")

        store, log = supervise(one_ticket, TICKETS[:3], {}, MOST)
        stuck, stuck_log = supervise(never, TICKETS[:3], {}, 4)
        empty, empty_log = supervise(never, [], {}, 4)
        none, none_log = supervise(one_ticket, TICKETS[:3], {}, 0)
        self.assertEqual([log, store["place"], stuck_log, stuck["place"], empty_log, empty, none_log, none["place"]],
                         [[(0, 1, "no crash"), (1, 2, "no crash"), (2, 3, "no crash")], 3, [(0, 0, "crashed: KeyError")] * 4, 0, [], fresh(), [], 0],
                         "a run that returns before the end is started again; a run that always crashes is started `most` times and no more; an empty stream needs no run")

    def test_as_shipped_the_place_never_passes_the_bad_ticket(self):
        got = []
        for most in (MOST, 50):
            store, log = supervise(as_shipped, TICKETS, dict(BLIPS), most)
            got.append([len(log), store["place"], len(store["rows"]), store["aside"], log[0], log[1], set(log[2:])])
        self.assertEqual(got, [[10, 5, 5, {}, (0, 3, "crashed: TimeoutError"), (3, 5, "crashed: ValueError"), {(5, 5, "crashed: ValueError")}],
                               [50, 5, 5, {}, (0, 3, "crashed: TimeoutError"), (3, 5, "crashed: ValueError"), {(5, 5, "crashed: ValueError")}]],
                         "5 of 10 tickets after 10 runs and after 50: every run from the third on begins and ends in front of t6")

    def test_with_the_rule_the_stream_ends_and_two_tickets_are_set_aside(self):
        store, log = supervise(by_the_rule, TICKETS, dict(BLIPS), MOST)
        self.assertEqual([log, store["place"], store["aside"], store["rows"], store["tries"]],
                         [[(0, 3, "crashed: TimeoutError"), (3, 5, "crashed: ValueError"), (5, 5, "crashed: ValueError"), (5, 5, "crashed: ValueError"), (5, 8, "crashed: MemoryError"), (8, 8, "crashed: MemoryError"),
                           (8, 8, "crashed: MemoryError"), (8, 10, "no crash")], 10, {"t6": 3, "t9": 3}, {"t1": 12.5, "t2": 8.0, "t3": 40.0, "t4": 19.99, "t5": 5.0, "t7": 7.25, "t8": 60.0, "t10": 3.1},
                          {"t1": 1, "t2": 1, "t3": 1, "t4": 2, "t5": 1, "t6": 3, "t7": 1, "t8": 1, "t9": 3, "t10": 1}],
                         "8 runs: 8 of 10 tickets written, t6 and t9 set aside after 3 tries each, and t4 written on its second try")
        self.assertEqual(sorted(list(store["rows"]) + list(store["aside"])), sorted(name for name, amount in TICKETS), "every ticket is written or set aside, and none is both")

    def test_at_names_the_ticket_at_a_place_or_the_end(self):
        self.assertEqual([at(TICKETS, 0), at(TICKETS, 5), at(TICKETS, 9), at(TICKETS, 10), at([], 0)], ["t1", "t6", "t10", "the end", "the end"])

    def test_inputs_are_not_modified(self):
        tickets, blips, kills = list(TICKETS), dict(BLIPS), list(KILLS)
        supervise(as_shipped, TICKETS, dict(BLIPS), MOST)
        supervise(by_the_rule, TICKETS, dict(BLIPS), MOST)
        self.assertEqual([TICKETS, BLIPS, KILLS], [tickets, blips, kills])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its run_once replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def run_once(tickets, store, world):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: an outage must not set a good ticket aside; set aside: t1, t2, t8\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        store, log = starter.supervise(starter.run_once, starter.TICKETS, {"down": starter.DOWN}, starter.MOST)
        self.assertEqual([len(log), store["aside"], list(store["rows"]), [how for began, ended, how in log].count("crashed: ConnectionError"), [starter.LIMIT, starter.MOST, starter.DOWN, len(starter.TICKETS)]],
                         [11, {"t1": 3, "t2": 3, "t8": 3}, ["t3", "t4", "t5", "t6", "t7"], 7, [3, 20, 7, 8]],
                         "as shipped the 7 tries of the outage are counted against t1, t2, and t3: two good tickets are set aside beside the one that fails every time")

    def test_starter_check_catches_a_version_that_takes_every_count_back(self):
        body = self.ANSWER.replace("            except ConnectionError:\n", "            except Exception:\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: a ticket that fails every time is still set aside; set aside: ", "a count that is taken back for every error never reaches the limit")

    def test_starter_check_catches_a_version_that_skips_a_ticket_in_an_outage(self):
        body = self.ANSWER.replace("                store[\"tries\"][name] = tries\n                raise\n", "                store[\"tries\"][name] = tries\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: every ticket is written or set aside; written: 0, set aside: 1, of 8", "an error that is caught and not sent on lets the place move past a ticket that was never written")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        late = '''def run_once(tickets, store, world):
    for place in range(store["place"], len(tickets)):
        name = tickets[place][0]
        if store["tries"].get(name, 0) >= LIMIT:
            store["aside"][name] = store["tries"][name]
        else:
            try:
                value = handle(tickets[place], world)
            except ConnectionError:
                raise
            except Exception:
                store["tries"][name] = store["tries"].get(name, 0) + 1
                raise
            store["tries"][name] = store["tries"].get(name, 0) + 1
            store["rows"][name] = value
        store["place"] = place + 1'''
        quiet = self.ANSWER.replace("                store[\"tries\"][name] = tries\n                raise\n", "                store[\"tries\"][name] = tries\n                return\n")
        for other in (late, quiet):
            result = run_source_alone(self.edited_starter(other))
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a version that ends the run without a crash is accepted too")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_does_not_count_a_try_that_ends_in_an_outage(self):
        got = []
        for down, most in ((7, 20), (0, 20), (30, 20), (7, 7)):
            store, log = practice_answer.supervise(practice_answer.run_once, practice_answer.TICKETS, {"down": down}, most)
            got.append([len(log), store["place"], store["aside"], len(store["rows"]), store["tries"].get("t1"), store["tries"].get("t8"), [how for began, ended, how in log].count("crashed: ConnectionError")])
        self.assertEqual(got, [[11, 8, {"t8": 3}, 7, 1, 3, 7], [4, 8, {"t8": 3}, 7, 1, 3, 0], [20, 0, {}, 0, 0, None, 20], [7, 0, {}, 0, 0, None, 7]],
                         "after an outage of 7 tries t1 has one try, the one that wrote it; an outage that outlasts the supervisor leaves the place where it was and sets nothing aside")
        store = {"place": 0, "rows": {}, "tries": {"t1": 2}, "aside": {}}
        with self.assertRaises(ConnectionError):
            practice_answer.run_once(practice_answer.TICKETS, store, {"down": 1})
        self.assertEqual([store["tries"], store["place"]], [{"t1": 2}, 0], "the count is put back to what it was, and the error is sent on")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def run_once(tickets, store, world):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def supervise(", "def run_once("), segment(text, "def supervise(", "def at(").replace("blips", "world"), "the practice file has the supervisor of the worked example")
        self.assertEqual(segment(source, '    place = store["place"]', 'if __name__ == "__main__":'), segment(text, '    place = store["place"]\n    while place < len(tickets):\n        name = tickets[place][0]\n        tries', "def supervise(").replace("blips", "world"),
                         "as shipped the practice file runs the rule of the worked example, which counts every try")


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"limit": LIMIT, "most": MOST, "tickets": [list(ticket) for ticket in TICKETS], "blips": BLIPS, "kills": KILLS,
                                "practice": {"most": starter.MOST, "tickets": [list(ticket) for ticket in starter.TICKETS], "down": starter.DOWN}})
        self.assertEqual([starter.TICKETS, starter.DOWN, starter.MOST, starter.LIMIT], [practice_answer.TICKETS, practice_answer.DOWN, practice_answer.MOST, LIMIT])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([len(trace["shipped"]["runs"]), trace["shipped"]["place"], len(trace["shipped"]["rows"]), len(trace["ruled"]["runs"]), trace["ruled"]["place"], trace["ruled"]["aside"], trace["ruled"]["tries"]["t4"],
                          trace["ruled"]["runs"][4], trace["practice"]["shipped"]["aside"], trace["practice"]["answer"]["aside"], len(trace["practice"]["shipped"]["runs"]), len(trace["practice"]["answer"]["runs"]),
                          trace["practice"]["shipped"]["rows"], len(trace["practice"]["answer"]["rows"])],
                         [10, 5, 5, 8, 10, {"t6": 3, "t9": 3}, 2, [5, 8, "crashed: MemoryError"], {"t1": 3, "t2": 3, "t8": 3}, {"t8": 3}, 11, 11, ["t3", "t4", "t5", "t6", "t7"], 7])


if __name__ == "__main__":
    unittest.main()
