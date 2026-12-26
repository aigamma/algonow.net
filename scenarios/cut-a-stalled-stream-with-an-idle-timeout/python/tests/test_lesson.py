"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every outcome is compared with
that of a client that is played tick by tick (lesson_support.py). The
measurement of what shipped on seeded streams lives beside this file in
test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, played, run_alone, run_source_alone
from idle_timeout import practice_answer, starter
from idle_timeout.solution import IDLE, STREAMS, TOTAL, ended, total_only, with_idle

NAMES = list(STREAMS)
STALLED = STREAMS["stalled"][0]
LONG = STREAMS["long answer"][0]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_five_streams_with_the_seconds_of_their_chunks(self):
        pauses = []
        for times, done in STREAMS.values():
            gaps = [later - sooner for sooner, later in zip([0.0] + times, times)]
            pauses.append(round(max(gaps), 1) if gaps else None)
        self.assertEqual([NAMES, [len(times) for times, done in STREAMS.values()], [done for times, done in STREAMS.values()], pauses, TOTAL, IDLE],
                         [["short answer", "long answer", "slow start", "stalled", "never started"], [4, 11, 4, 3, 0], [True, True, True, False, False], [0.4, 9.0, 8.0, 0.5, None], 120.0, 10.0],
                         "the longest pause of a healthy stream is 9 seconds, under the idle limit of 10")
        self.assertTrue(all(times == sorted(times) for times, done in STREAMS.values()), "the chunks of a stream are in the order of their arrival")

    def test_a_pair_inside_a_pair_is_taken_apart_in_the_line_of_a_loop(self):
        seen = []
        for name, (times, done) in {"stalled": ([0.5, 1.0], False)}.items():
            seen.append([name, times, done])
        how, when = ("stalled", 11.4)
        nothing = []
        with self.assertRaises(IndexError):
            nothing[-1]
        self.assertEqual([seen, how, when, nothing[-1] if nothing else 0.0, [0.5, 1.4][-1], 1.4 + 10.0, ("stalled", 11.4) == ("stalled", 1.4 + 10.0), f"{120.0:.0f}", f"{11.4:.1f}", f"{'stalled at 11.4':<22}|", min(125.0, 120.0)],
                         [[["stalled", [0.5, 1.0], False]], "stalled", 11.4, 0.0, 1.4, 11.4, True, "120", "11.4", "stalled at 11.4       |", 120.0],
                         "the last item of an empty list raises an error, so the list is asked first")

    def test_what_shipped_waits_for_the_end_marker_or_for_the_total_limit(self):
        self.assertEqual([total_only(times, done, TOTAL) for times, done in STREAMS.values()], [("finished", 1.0), ("finished", 90.0), ("finished", 9.5), ("timed out", 120.0), ("timed out", 120.0)])
        self.assertEqual([total_only([0.5, 110.0], True, TOTAL), total_only([0.5, 130.0], True, TOTAL), total_only([120.0], True, TOTAL), total_only([], True, TOTAL), total_only([0.5], False, 30.0)],
                         [("finished", 110.0), ("timed out", 120.0), ("finished", 120.0), ("finished", 0.0), ("timed out", 30.0)], "a pause of 109 seconds is not noticed, as long as the end marker comes within the total limit")
        for times, done in STREAMS.values():
            self.assertEqual(total_only(times, done, TOTAL), played(times, done, TOTAL))

    def test_ended_gives_the_limit_that_comes_first(self):
        self.assertEqual([ended(1.4, 10.0, 120.0), ended(0.0, 10.0, 120.0), ended(115.0, 10.0, 120.0), ended(110.0, 10.0, 120.0), ended(0.0, 10.0, 5.0), ended(90.0, 30.0, 120.0)],
                         [("stalled", 11.4), ("stalled", 10.0), ("timed out", 120.0), ("stalled", 120.0), ("timed out", 5.0), ("stalled", 120.0)], "5 seconds before the total limit, the total limit comes first")

    def test_with_idle_ends_the_wait_after_ten_seconds_of_silence(self):
        self.assertEqual([with_idle(times, done, TOTAL, IDLE) for times, done in STREAMS.values()], [("finished", 1.0), ("finished", 90.0), ("finished", 9.5), ("stalled", 11.4), ("stalled", 10.0)])
        for times, done in STREAMS.values():
            for idle in (2.0, 5.0, 9.0, 10.0, 30.0):
                self.assertEqual(with_idle(times, done, TOTAL, idle), played(times, done, TOTAL, idle), f"an idle limit of {idle}")

    def test_a_pause_as_long_as_the_idle_limit_passes_and_the_limit_holds_before_the_first_chunk(self):
        self.assertEqual([with_idle([10.0], True, TOTAL, IDLE), with_idle([10.1], True, TOTAL, IDLE), with_idle([1.0, 11.0, 21.1], True, TOTAL, IDLE), with_idle([1.0, 11.0, 21.0], True, TOTAL, IDLE)],
                         [("finished", 10.0), ("stalled", 10.0), ("stalled", 21.0), ("finished", 21.0)], "a chunk that comes exactly at the limit is still taken")
        slow = STREAMS["slow start"][0]
        self.assertEqual([with_idle(slow, True, TOTAL, 10.0), with_idle(slow, True, TOTAL, 5.0), with_idle([], False, TOTAL, IDLE), with_idle([], True, TOTAL, IDLE)], [("finished", 9.5), ("stalled", 5.0), ("stalled", 10.0), ("finished", 0.0)],
                         "the wait for the first chunk is a pause like any other: a first chunk after 8 seconds passes a limit of 10 and not one of 5")

    def test_the_total_limit_still_ends_a_stream_that_never_pauses_for_long(self):
        steady = [9.0 * number for number in range(1, 15)]
        self.assertEqual([steady[-1], with_idle(steady, True, TOTAL, IDLE), total_only(steady, True, TOTAL), with_idle(steady[:13], True, TOTAL, IDLE), with_idle([9.0 * number for number in range(1, 13)] + [117.0, 120.0], True, TOTAL, IDLE)],
                         [126.0, ("timed out", 120.0), ("timed out", 120.0), ("finished", 117.0), ("finished", 120.0)], "a chunk every 9 seconds never trips the idle limit, and the total limit ends the wait at 120")
        self.assertEqual(with_idle(steady, True, TOTAL, IDLE), played(steady, True, TOTAL, IDLE))

    def test_as_shipped_the_two_broken_streams_wait_120_seconds_and_by_the_rule_about_10(self):
        shipped = [total_only(times, done, TOTAL) for times, done in STREAMS.values()]
        ruled = [with_idle(times, done, TOTAL, IDLE) for times, done in STREAMS.values()]
        self.assertEqual([[when for how, when in shipped], [when for how, when in ruled], round(sum(when for how, when in shipped), 1), round(sum(when for how, when in ruled), 1)],
                         [[1.0, 90.0, 9.5, 120.0, 120.0], [1.0, 90.0, 9.5, 11.4, 10.0], 340.5, 121.9])
        self.assertEqual([was == now for was, now in zip(shipped, ruled)], [True, True, True, False, False], "the three healthy streams end the same way both times")
        self.assertTrue(all(now[1] <= was[1] for was, now in zip(shipped, ruled)), "the rule never waits longer than what shipped")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["5 streams, a total limit of 120 seconds, and an idle limit of 10 seconds", ["stream", "chunks", "as", "shipped", "by", "the", "rule"], 13, "OK"])
        for row, (name, (times, done)) in zip(lines[3:8], STREAMS.items()):
            was, shipped = played(times, done, TOTAL)
            now, ruled = played(times, done, TOTAL, IDLE)
            left, right = f"{was} at {shipped:.1f}", f"{now} at {ruled:.1f}"
            self.assertEqual(row, f"{name:<15}{len(times):<8}{left:<22}{right}")
        self.assertEqual(lines[9:11], ["as shipped: 340.5 seconds of waiting in all", "by the rule: 121.9 seconds of waiting in all"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([with_idle([0.5, 12.5, 13.0], True, TOTAL, IDLE), total_only([0.5, 12.5, 13.0], True, TOTAL)], [("stalled", 10.5), ("finished", 13.0)], "a healthy stream with one pause of 12 seconds is cut, where as shipped it finished")
        self.assertEqual([with_idle([22.0, 22.4], True, TOTAL, IDLE), total_only([22.0, 22.4], True, TOTAL)], [("stalled", 10.0), ("finished", 22.4)], "and so is a stream whose first chunk takes 22 seconds: one limit for every pause is too short for a model that thinks first")
        trickle = [round(9.9 * number, 1) for number in range(1, 12)]
        self.assertEqual(with_idle(trickle, False, TOTAL, IDLE), ("stalled", 118.9), "a stream that sends one chunk every 9.9 seconds is never silent for long enough: the idle limit says that something comes, and not that enough comes")

    def test_inputs_are_not_modified(self):
        before = {name: (list(times), done) for name, (times, done) in STREAMS.items()}
        for times, done in STREAMS.values():
            total_only(times, done, TOTAL)
            with_idle(times, done, TOTAL, IDLE)
        ended(1.0, IDLE, TOTAL)
        self.assertEqual([STREAMS, len(before)], [before, 5])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its with_idle replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def with_idle(times, done, total, idle, first):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a first chunk after 22 seconds is within its limit of 30; got ('stalled', 5.0)\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.with_idle(times, done, starter.TOTAL, starter.IDLE, starter.FIRST) for times, done in starter.STREAMS.values()], [("finished", 0.8), ("stalled", 5.0), ("stalled", 5.0), ("stalled", 5.0)],
                         "as shipped the healthy stream that thinks for 22 seconds is cut after 5, like the two broken ones")

    def test_starter_check_catches_a_version_that_forgets_the_first_limit_when_no_chunk_comes(self):
        body = '''def with_idle(times, done, total, idle, first):
    before = 0.0
    limit = first
    for time in times:
        how, stop = ended(before, limit, total)
        if time > stop:
            return how, stop
        before = time
        limit = idle
    if done:
        return "finished", before
    return ended(before, idle, total)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with no chunk at all the wait ends at the limit for the first; got ('stalled', 5.0)")

    def test_starter_check_catches_a_version_that_gives_every_pause_the_limit_of_the_first_chunk(self):
        body = '''def with_idle(times, done, total, idle, first):
    before = 0.0
    for time in times:
        how, stop = ended(before, first, total)
        if time > stop:
            return how, stop
        before = time
    if done:
        return "finished", before
    return ended(before, first, total)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: from the first chunk on, the idle limit of 5 holds; got ('finished', 20.0)")

    def test_starter_check_catches_a_version_that_adds_the_two_limits_for_the_first_chunk(self):
        body = '''def with_idle(times, done, total, idle, first):
    before = 0.0
    limit = first + idle
    for time in times:
        how, stop = ended(before, limit, total)
        if time > stop:
            return how, stop
        before = time
        limit = idle
    if done:
        return "finished", before
    return ended(before, limit, total)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with no chunk at all the wait ends at the limit for the first; got ('stalled', 35.0)")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def with_idle(times, done, total, idle, first):
    before = 0.0
    for number in range(len(times)):
        how, stop = ended(before, first if number == 0 else idle, total)
        if times[number] > stop:
            return how, stop
        before = times[number]
    if done:
        return "finished", before
    return ended(before, idle if times else first, total)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_first_chunk_a_limit_of_its_own(self):
        rule = practice_answer.with_idle
        streams = list(practice_answer.STREAMS.values())
        self.assertEqual([[rule(times, done, practice_answer.TOTAL, practice_answer.IDLE, practice_answer.FIRST) for times, done in streams], practice_answer.STREAMS == starter.STREAMS, [practice_answer.TOTAL, practice_answer.IDLE, practice_answer.FIRST]],
                         [[("finished", 0.8), ("finished", 23.2), ("stalled", 23.5), ("stalled", 30.0)], True, [120.0, 5.0, 30.0]])
        self.assertEqual([rule([22.0, 22.4], True, 120.0, 5.0, 30.0), rule([], False, 120.0, 5.0, 30.0), rule([2.0, 20.0], True, 120.0, 5.0, 30.0), rule([30.0], True, 120.0, 5.0, 30.0), rule([30.1], True, 120.0, 5.0, 30.0), rule([], False, 20.0, 5.0, 30.0)],
                         [("finished", 22.4), ("stalled", 30.0), ("stalled", 7.0), ("finished", 30.0), ("stalled", 30.0), ("timed out", 20.0)])
        self.assertEqual([rule([1.0, 9.0], True, 120.0, 10.0, 2.0), rule([3.0, 9.0], True, 120.0, 10.0, 2.0)], [("finished", 9.0), ("stalled", 2.0)], "the two limits are apart: a first chunk may also have the shorter one")
        for times, done in streams + list(STREAMS.values()) + [([31.0, 31.5], True), ([3.0, 9.0, 12.0], False)]:
            for idle, first in ((5.0, 30.0), (2.0, 10.0), (10.0, 10.0), (10.0, 2.0)):
                self.assertEqual(rule(times, done, 120.0, idle, first), played(times, done, 120.0, idle, first))
            self.assertEqual(rule(times, done, TOTAL, IDLE, IDLE), with_idle(times, done, TOTAL, IDLE), "with the same limit for the first chunk, it is the rule of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def with_idle(times, done, total, idle, first):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("        how, stop = ended(before, idle, total)\n        if time > stop:\n            return how, stop\n        before = time\n    if done:", source)
        self.assertEqual(segment(source, "def ended(before, idle, total):", "def with_idle("), segment(solution, "def ended(before, idle, total):", "def with_idle("), "the practice file ends a wait as the worked example does")


def derive_trace():
    """Everything the animation shows, from the real functions: each stream
    with the seconds of its chunks and how it ends and when, as shipped and
    by the rule; the seconds of waiting in all; and the practice variation."""
    rows = []
    for name, (times, done) in STREAMS.items():
        was, shipped = total_only(times, done, TOTAL)
        now, ruled = with_idle(times, done, TOTAL, IDLE)
        rows.append({"name": name, "times": times, "done": done, "shipped": [was, shipped], "ruled": [now, ruled]})
    practice = [[name] + list(practice_answer.with_idle(times, done, practice_answer.TOTAL, practice_answer.IDLE, practice_answer.FIRST)) for name, (times, done) in practice_answer.STREAMS.items()]
    as_shipped = [[name] + list(starter.with_idle(times, done, starter.TOTAL, starter.IDLE, starter.FIRST)) for name, (times, done) in starter.STREAMS.items()]
    return {"total": TOTAL, "idle": IDLE, "rows": rows, "waitedShipped": round(sum(row["shipped"][1] for row in rows), 1), "waitedRuled": round(sum(row["ruled"][1] for row in rows), 1),
            "practice": {"idle": practice_answer.IDLE, "first": practice_answer.FIRST, "rows": practice, "shipped": as_shipped}}


class AnimationFixtures(unittest.TestCase):
    def test_streams_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "streams.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"streams": [[name, times, done] for name, (times, done) in STREAMS.items()], "total": TOTAL, "idle": IDLE,
                                "practice": {"streams": [[name, times, done] for name, (times, done) in practice_answer.STREAMS.items()], "total": practice_answer.TOTAL, "idle": practice_answer.IDLE, "first": practice_answer.FIRST}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        rows = trace["rows"]
        self.assertEqual([[row["name"] for row in rows], [row["shipped"] for row in rows], [row["ruled"] for row in rows], trace["waitedShipped"], trace["waitedRuled"]],
                         [NAMES, [["finished", 1.0], ["finished", 90.0], ["finished", 9.5], ["timed out", 120.0], ["timed out", 120.0]], [["finished", 1.0], ["finished", 90.0], ["finished", 9.5], ["stalled", 11.4], ["stalled", 10.0]], 340.5, 121.9])
        self.assertEqual(trace["practice"], {"idle": 5.0, "first": 30.0, "rows": [["quick", "finished", 0.8], ["thinks first", "finished", 23.2], ["stalls after thinking", "stalled", 23.5], ["never starts", "stalled", 30.0]],
                                             "shipped": [["quick", "finished", 0.8], ["thinks first", "stalled", 5.0], ["stalls after thinking", "stalled", 5.0], ["never starts", "stalled", 5.0]]})


if __name__ == "__main__":
    unittest.main()
