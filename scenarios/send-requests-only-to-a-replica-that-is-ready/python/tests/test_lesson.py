"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count of failed requests
is compared with one made another way, from the state of each replica in each
second (lesson_support.py). The measurement on seeded rolling restarts lives
beside this file in test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, failed_another_way, run_alone, run_source_alone, state, waited
from ready_not_alive import practice_answer, starter
from ready_not_alive.solution import ROLLOUT, SECONDS, alive, failed, ready, route, serving


def seeded_rollout(rng):
    """A made-up rollout: one to five replicas with any three seconds in
    order, sometimes overlapping, sometimes with no time between two."""
    rollout = {}
    for number in range(rng.randint(1, 5)):
        begins = rng.randint(0, 60)
        up = begins + rng.choice([0, 1, 5, 9])
        rollout[f"r{number}"] = (begins, up, up + rng.choice([0, 1, 20, 45]))
    return rollout


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_rolling_restart_of_three_replicas(self):
        self.assertEqual([list(ROLLOUT), SECONDS, [up - begins for begins, up, loaded in ROLLOUT.values()], [loaded - up for begins, up, loaded in ROLLOUT.values()]], [["a", "b", "c"], 180, [5, 5, 5], [45, 45, 45]],
                         "each replica is between two processes for 5 seconds and then loads its model for 45")
        names = list(ROLLOUT)
        self.assertTrue(all(ROLLOUT[later][0] >= ROLLOUT[earlier][2] for earlier, later in zip(names, names[1:])), "a restart begins only when the replica before it has its model loaded")
        self.assertTrue(all(type(second) is int and 0 <= second < SECONDS for times in ROLLOUT.values() for second in times))

    def test_the_python_constructs_do_what_the_page_says(self):
        cuts = {0, 180}
        cuts.update((60, 65, 110))
        cuts.update((0, 65))
        ordered = sorted(cuts)
        self.assertEqual([ordered, list(zip(ordered, ordered[1:])), 7 % 3, 6 % 3, 4 % 1, ["b", "c"][21 % 2], " ".join(["a", "c"]), " ".join([]), not [], not ["a"]],
                         [[0, 60, 65, 110, 180], [(0, 60), (60, 65), (65, 110), (110, 180)], 1, 0, 0, "c", "a c", "", True, False],
                         "a set keeps each second once; a list zipped with its own tail gives each stretch; the rest of a division takes turns; an empty list counts as false")
        self.assertEqual([check(ROLLOUT["a"], 20) for check in (alive, ready)], [True, False], "a function is handed over as a value, and called later")

    def test_alive_and_ready_are_two_different_questions(self):
        times = ROLLOUT["b"]
        self.assertEqual([[alive(times, second), ready(times, second)] for second in (0, 59, 60, 64, 65, 109, 110, 179)], [[True, True], [True, True], [False, False], [False, False], [True, False], [True, False], [True, True], [True, True]],
                         "before its restart both; between two processes neither; while the model loads, alive and not ready; then both")
        for name, times in ROLLOUT.items():
            for second in range(SECONDS):
                self.assertEqual([alive(times, second), ready(times, second)], [state(times, second) != "down", state(times, second) == "ready"])
                self.assertTrue(alive(times, second) or not ready(times, second), "a replica that is ready is alive")

    def test_serving_gives_the_replicas_that_pass_the_check_in_their_order(self):
        self.assertEqual([serving(ROLLOUT, second, alive) for second in (0, 5, 60, 124, 125)], [["b", "c"], ["a", "b", "c"], ["a", "c"], ["a", "b"], ["a", "b", "c"]])
        self.assertEqual([serving(ROLLOUT, second, ready) for second in (0, 5, 49, 50, 65, 170)], [["b", "c"], ["b", "c"], ["b", "c"], ["a", "b", "c"], ["a", "c"], ["a", "b", "c"]])
        self.assertEqual([serving({}, 0, ready), serving({"z": (0, 5, 9), "y": (99, 99, 99)}, 3, alive), serving(ROLLOUT, 20, waited(30))], [[], ["y"], ["b", "c"]], "the order is the order of the rollout, and any function of the times and the second can be the check")

    def test_route_gives_each_replica_its_turn_and_none_when_there_is_none(self):
        self.assertEqual([[route(turn, ["a", "b", "c"]) for turn in range(7)], [route(turn, ["b", "c"]) for turn in range(4)], route(5, ["a"]), route(5, []), route(0, [])], [["a", "b", "c", "a", "b", "c", "a"], ["b", "c", "b", "c"], "a", None, None])
        counts = {}
        for turn in range(3000):
            name = route(turn, ["a", "b", "c"])
            counts[name] = counts.get(name, 0) + 1
        self.assertEqual(counts, {"a": 1000, "b": 1000, "c": 1000}, "over time every replica takes the same number of requests")

    def test_as_shipped_every_third_request_goes_to_a_replica_that_is_still_loading(self):
        self.assertEqual([failed(ROLLOUT, 0, SECONDS - 1, alive), failed(ROLLOUT, 5, 49, alive), failed(ROLLOUT, 65, 109, alive), failed(ROLLOUT, 125, 169, alive), failed(ROLLOUT, 50, 64, alive)], [45, 15, 15, 15, 0],
                         "45 of 180 requests: 15 for each restart, while the new process is up and its model is not loaded")
        lost = [second for second in range(SECONDS) if failed(ROLLOUT, second, second, alive)]
        self.assertEqual([lost[:4], lost[15:18], {route(second, serving(ROLLOUT, second, alive)) for second in lost[:15]}], [[6, 9, 12, 15], [67, 70, 73], {"a"}], "the requests that fail are the ones whose turn falls on the loading replica")
        for first, last in ((0, 179), (5, 49), (40, 70), (179, 179), (10, 9)):
            self.assertEqual(failed(ROLLOUT, first, last, alive), failed_another_way(ROLLOUT, first, last, ("ready", "loading")))

    def test_by_the_rule_no_request_fails_and_two_replicas_carry_the_load(self):
        self.assertEqual([failed(ROLLOUT, 0, SECONDS - 1, ready), failed_another_way(ROLLOUT, 0, SECONDS - 1, ("ready",)), min(len(serving(ROLLOUT, second, ready)) for second in range(SECONDS))], [0, 0, 2])
        taken = {}
        for second in range(SECONDS):
            name = route(second, serving(ROLLOUT, second, ready))
            taken[name] = taken.get(name, 0) + 1
        self.assertEqual([taken, sum(1 for second in range(SECONDS) if len(serving(ROLLOUT, second, ready)) == 2)], [{"b": 59, "c": 62, "a": 59}, 150],
                         "for 150 of the 180 seconds two replicas take what three took before: the rule adds no capacity, it sends the requests where they can be answered")

    def test_a_request_with_no_replica_to_take_it_fails(self):
        together = {"a": (0, 5, 50), "b": (10, 15, 60), "c": (20, 25, 70)}
        self.assertEqual([failed(together, 0, 79, ready), failed(together, 0, 79, alive), [second for second in range(80) if not serving(together, second, ready)][:1] + [second for second in range(80) if not serving(together, second, ready)][-1:], route(30, serving(together, 30, ready))],
                         [30, 49, [20, 49], None], "restarted one on the heels of the other, all three replicas load at once: for 30 seconds no replica is ready, and no way of routing can help")
        for check, words in ((alive, ("ready", "loading")), (ready, ("ready",))):
            self.assertEqual(failed(together, 0, 79, check), failed_another_way(together, 0, 79, words))

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["a rolling restart of 3 replicas, and one request in every second for 180 seconds", ["replica", "restart", "begins", "process", "is", "up", "model", "is", "loaded"], 22, "OK"])
        for row, (name, times) in zip(lines[3:6], ROLLOUT.items()):
            self.assertEqual(row.split(), [name] + [str(second) for second in times])
        cuts = sorted({0, SECONDS} | {second for times in ROLLOUT.values() for second in times})
        self.assertEqual(len(cuts), 10)
        for row, first, after in zip(lines[8:17], cuts, cuts[1:]):
            words = {name: state(times, first) for name, times in ROLLOUT.items()}
            self.assertEqual(row.split(), [str(first), "to", str(after - 1)] + [name for name in words if words[name] != "down"] + [name for name in words if words[name] == "ready"]
                             + [str(failed_another_way(ROLLOUT, first, after - 1, ("ready", "loading"))), str(failed_another_way(ROLLOUT, first, after - 1, ("ready",)))])
        self.assertEqual(lines[18:20], ["as shipped: 45 of 180 requests failed: each went to a replica that was alive and not ready", "by the rule: 0 of 180 requests failed"])

    def test_on_seeded_rollouts_every_count_is_the_one_made_another_way(self):
        rng = random.Random(11000)
        for _ in range(300):
            rollout = seeded_rollout(rng)
            for check, words in ((alive, ("ready", "loading")), (ready, ("ready",))):
                self.assertEqual(failed(rollout, 0, 130, check), failed_another_way(rollout, 0, 130, words), str(rollout))
            self.assertLessEqual(failed(rollout, 0, 130, ready), failed(rollout, 0, 130, alive), "sending requests only to ready replicas never loses more than sending them to all that are alive")

    def test_inputs_are_not_modified(self):
        before = dict(ROLLOUT)
        failed(ROLLOUT, 0, SECONDS - 1, alive)
        names = serving(ROLLOUT, 20, ready)
        names.append("z")
        self.assertEqual([ROLLOUT, list(ROLLOUT), serving(ROLLOUT, 20, ready)], [before, ["a", "b", "c"], ["b", "c"]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its verdict replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def verdict(is_alive, is_ready, waited):")
        end = source.index("def start(load, every, give_up):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: alive for 20 seconds and still loading: leave; got 'restart'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.start(load, starter.EVERY, starter.GIVE_UP) for load in starter.LOADS], [(20, 0), (None, 20), (None, 20), (None, 20)],
                         "as shipped a model that takes more than 30 seconds to load is restarted at every look, 20 times in 600 seconds, and is never ready")

    def test_starter_check_catches_a_version_that_never_restarts(self):
        body = '''def verdict(is_alive, is_ready, waited):
    return "leave"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a process that does not run: restart; got 'leave'")

    def test_starter_check_catches_a_version_that_lets_a_stuck_replica_load_forever(self):
        body = '''def verdict(is_alive, is_ready, waited):
    if not is_alive:
        return "restart"
    return "leave"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: alive for 130 seconds and not ready, past the limit: restart; got 'leave'")

    def test_starter_checks_catch_a_limit_that_forgets_readiness_and_one_that_ends_too_early(self):
        forgets = '''def verdict(is_alive, is_ready, waited):
    if not is_alive or waited > LIMIT:
        return "restart"
    return "leave"'''
        early = '''def verdict(is_alive, is_ready, waited):
    if not is_alive:
        return "restart"
    if not is_ready and waited >= LIMIT:
        return "restart"
    return "leave"'''
        self.assertEqual([self.first_line_of(forgets), self.first_line_of(early)], ["NOT OK: a replica that is ready, however long it took: leave; got 'restart'", "NOT OK: at exactly the limit there is still time: leave; got 'restart'"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def verdict(is_alive, is_ready, waited):
    stuck = is_alive and not is_ready and waited > LIMIT
    if is_alive and not stuck:
        return "leave"
    return "restart"'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_restarts_what_does_not_run_and_what_is_stuck(self):
        verdict = practice_answer.verdict
        cases = [(True, False, 20), (False, False, 20), (True, False, 130), (True, True, 500), (True, False, 120), (True, False, 121), (False, True, 5), (False, False, 500), (True, True, 0)]
        self.assertEqual([verdict(*case) for case in cases], ["leave", "restart", "restart", "leave", "leave", "restart", "restart", "restart", "leave"])
        for is_alive in (True, False):
            for is_ready in (True, False):
                for waited_for in (0, 119, 120, 121, 999):
                    self.assertEqual(verdict(is_alive, is_ready, waited_for), "restart" if (not is_alive or (not is_ready and waited_for > practice_answer.LIMIT)) else "leave")
        self.assertEqual([practice_answer.start(load, practice_answer.EVERY, practice_answer.GIVE_UP) for load in practice_answer.LOADS], [(20, 0), (45, 0), (90, 0), (None, 4)],
                         "a model is ready as soon as it is loaded; one that needs 200 seconds under a limit of 120 is restarted 4 times in 600 seconds and never ready: the limit has to fit the slowest load")
        self.assertEqual([practice_answer.start(150, 30, 600), practice_answer.start(151, 30, 600), practice_answer.start(30, 30, 600), practice_answer.start(10, 30, 20)], [(150, 0), (None, 4), (30, 0), (None, 0)])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def verdict(is_alive, is_ready, waited):"))
        self.assertEqual(segment(answer, "def start(load, every, give_up):"), segment(source, "def start(load, every, give_up):"))
        self.assertIn('    if not is_ready:\n        return "restart"\n    return "leave"\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the three
    seconds of each replica, the stretches of time with the replicas that
    are alive and ready and the requests that fail both ways, every second
    in which a request fails as shipped with the replica it went to, the
    totals, and the practice variation."""
    cuts = sorted({0, SECONDS} | {second for times in ROLLOUT.values() for second in times})
    stretches = [{"first": first, "last": after - 1, "alive": serving(ROLLOUT, first, alive), "ready": serving(ROLLOUT, first, ready),
                  "shipped": failed(ROLLOUT, first, after - 1, alive), "ruled": failed(ROLLOUT, first, after - 1, ready)} for first, after in zip(cuts, cuts[1:])]
    lost = [[second, route(second, serving(ROLLOUT, second, alive))] for second in range(SECONDS) if failed(ROLLOUT, second, second, alive)]
    return {"seconds": SECONDS, "replicas": [[name, list(times)] for name, times in ROLLOUT.items()], "stretches": stretches, "lost": lost,
            "shipped": failed(ROLLOUT, 0, SECONDS - 1, alive), "ruled": failed(ROLLOUT, 0, SECONDS - 1, ready),
            "practice": {"limit": practice_answer.LIMIT, "every": practice_answer.EVERY, "rows": [[load, list(starter.start(load, starter.EVERY, starter.GIVE_UP)), list(practice_answer.start(load, practice_answer.EVERY, practice_answer.GIVE_UP))] for load in practice_answer.LOADS]}}


class AnimationFixtures(unittest.TestCase):
    def test_rollout_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "rollout.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"seconds": SECONDS, "rollout": [[name, list(times)] for name, times in ROLLOUT.items()],
                                "practice": {"limit": practice_answer.LIMIT, "every": practice_answer.EVERY, "giveUp": practice_answer.GIVE_UP, "loads": practice_answer.LOADS}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["shipped"] for row in trace["stretches"]], [row["ruled"] for row in trace["stretches"]], len(trace["lost"]), trace["lost"][0], trace["lost"][-1], trace["shipped"], trace["ruled"], trace["practice"]["rows"]],
                         [[0, 15, 0, 0, 15, 0, 0, 15, 0], [0] * 9, 45, [6, "a"], [167, "c"], 45, 0, [[20, [20, 0], [20, 0]], [45, [None, 20], [45, 0]], [90, [None, 20], [90, 0]], [200, [None, 20], [None, 4]]]])


if __name__ == "__main__":
    unittest.main()
