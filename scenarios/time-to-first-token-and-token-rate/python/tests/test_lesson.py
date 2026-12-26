"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every measure is compared with
one found another way, from the stream spread out token by token
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, longest_gap_another_way, measure_another_way, run_alone, run_source_alone
from stream_timing import practice_answer, starter
from stream_timing.solution import LIMIT_FIRST, LIMIT_RATE, LIMIT_TOTAL, REQUESTS, alert_shipped, measure, reasons, seconds

CHUNKS = {name: chunks for name, sent, chunks in REQUESTS}
SENT = {name: sent for name, sent, chunks in REQUESTS}
MEASURES = {"r01": (400, 47.5, 1200, 44), "r02": (500, 50.0, 12300, 600), "r03": (6200, 50.0, 7000, 48), "r04": (500, 12.5, 16100, 200), "r05": (300, 50.0, 1300, 60), "r06": (600, 50.0, 9600, 470),
            "r07": (400, 24.0, 12400, 300), "r08": (None, None, None, 0), "r09": (600, None, 600, 30), "r10": (5800, 50.0, 13800, 425), "r11": (300, 50.0, 1100, 50), "r12": (7100, 48.0, 7600, 30)}
SHIPPED = ["r02", "r04", "r06", "r07", "r10"]
OURS = {"r03": ["slow start"], "r04": ["slow flow"], "r08": ["no token"], "r10": ["slow start"], "r12": ["slow start"]}
GAPS = {"r01": 300, "r02": 2500, "r03": 400, "r04": 2000, "r05": 500, "r06": 1800, "r07": 5200, "r08": 0, "r09": 0, "r10": 2000, "r11": 500, "r12": 300}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_requests_with_their_chunks(self):
        self.assertEqual([[name for name, sent, chunks in REQUESTS], [LIMIT_TOTAL, LIMIT_FIRST, LIMIT_RATE]], [[f"r{number:02d}" for number in range(1, 13)], [8000, 2000, 20]])
        self.assertEqual([len(chunks) for name, sent, chunks in REQUESTS], [4, 6, 3, 9, 3, 6, 5, 0, 1, 5, 3, 3])
        for name, sent, chunks in REQUESTS:
            times = [arrived for arrived, count in chunks]
            self.assertEqual(times, sorted(set(times)), f"{name}: the chunks stand in the order of their arrival")
            self.assertTrue(all(arrived > sent and count > 0 and isinstance(arrived, int) for arrived, count in chunks), f"{name}: whole milliseconds after the request was sent")

    def test_the_ends_of_a_list_have_places_and_none_stands_for_no_value(self):
        chunks = [(1400, 6), (1700, 14), (2200, 8)]
        self.assertEqual([chunks[0], chunks[-1], chunks[0][0], chunks[-1][0], chunks[0][1], not chunks, not []], [(1400, 6), (2200, 8), 1400, 2200, 6, False, True])
        first, rate, total, tokens = (400, None, 1200, 28)
        self.assertEqual([first, rate is None, rate is not None, total > 8000, tokens], [400, True, False, False, 28], "a function gives four values, and four names take them")
        self.assertEqual([38 * 1000 / 800, 1200 / 1000, f"{1200 / 1000:.1f} s", f"{47.5:.1f}", " and ".join(["slow start", "slow flow"]), " and ".join([]) or "quiet"], [47.5, 1.2, "1.2 s", "47.5", "slow start and slow flow", "quiet"])
        self.assertEqual([None is not None and None > 8000, 1400 - 1000, list(range(1, 4))], [False, 400, [1, 2, 3]], "and stops before the comparison that None could not answer")

    def test_measure_gives_the_first_token_the_rate_the_total_and_the_tokens(self):
        for name, sent, chunks in REQUESTS:
            self.assertEqual(measure(sent, chunks), MEASURES[name], name)
            self.assertEqual(measure(sent, chunks), measure_another_way(sent, chunks), name)
        self.assertEqual(measure(0, [(250, 4), (1250, 30)]), (250, 30.0, 1250, 34))
        self.assertEqual(measure(1000, [(1500, 7)]), (500, None, 500, 7), "one chunk has a first token and a total, and no flow")
        self.assertEqual(measure(1000, []), (None, None, None, 0), "no chunk: nothing to measure")

    def test_the_rate_leaves_the_first_chunk_out(self):
        self.assertEqual(measure(0, [(1000, 100), (2000, 50)])[1], 50.0, "50 tokens came in the second after the first chunk; the 100 of the first chunk came before the clock of the flow started")
        self.assertEqual(measure(0, [(1000, 1), (2000, 50)])[1], 50.0, "whatever the size of the first chunk")
        self.assertEqual([measure(0, [(100, 5), (600, 10), (1100, 10)])[1], measure(9000, [(9100, 5), (9600, 10), (10100, 10)])[1]], [20.0, 20.0], "and whenever the request was sent")

    def test_what_shipped_alerts_on_the_total_time(self):
        self.assertEqual([alert_shipped(8001), alert_shipped(8000), alert_shipped(7999), alert_shipped(0), alert_shipped(None)], [True, False, False, False, False])
        self.assertEqual([name for name, sent, chunks in REQUESTS if alert_shipped(measure(sent, chunks)[2])], SHIPPED)
        self.assertEqual([MEASURES[name][3] for name in ("r02", "r06")], [600, 470], "two of the five are long answers that started and flowed well")
        self.assertEqual([alert_shipped(MEASURES[name][2]) for name in ("r03", "r08", "r12")], [False, False, False], "and two late starts and a request without a token get no alert")

    def test_reasons_names_a_slow_start_a_slow_flow_and_no_token(self):
        self.assertEqual([reasons(2001, 50.0), reasons(400, 19.9), reasons(2001, 19.9), reasons(400, 50.0), reasons(None, None)], [["slow start"], ["slow flow"], ["slow start", "slow flow"], [], ["no token"]])
        self.assertEqual([reasons(2000, 20.0), reasons(2000, 20), reasons(0, 1000.0)], [[], [], []], "exactly at a limit is not beyond it")
        self.assertEqual([reasons(600, None), reasons(6000, None)], [[], ["slow start"]], "one chunk has no flow to judge, and its start is judged")
        for name, sent, chunks in REQUESTS:
            first, rate, total, tokens = measure(sent, chunks)
            self.assertEqual(reasons(first, rate), OURS.get(name, []), name)

    def test_the_two_ways_agree_on_two_requests_and_differ_on_six(self):
        both = [name for name in SHIPPED if name in OURS]
        self.assertEqual([both, [name for name in SHIPPED if name not in OURS], [name for name in OURS if name not in SHIPPED]], [["r04", "r10"], ["r02", "r06", "r07"], ["r03", "r08", "r12"]])
        self.assertEqual([seconds(400), seconds(12300), seconds(0), seconds(None), seconds(2000)], ["0.4 s", "12.3 s", "0.0 s", "none", "2.0 s"])

    def test_the_two_measures_have_their_limits(self):
        first, rate, total, tokens = measure(SENT["r07"], CHUNKS["r07"])
        self.assertEqual([rate, reasons(first, rate), max(later[0] - earlier[0] for earlier, later in zip(CHUNKS["r07"], CHUNKS["r07"][1:]))], [24.0, [], 5200],
                         "an average over the whole stream does not show a pause of 5.2 seconds: the practice variation")
        self.assertEqual(reasons(*measure(0, [(300, 400)])[:2]), [], "an answer that arrives in one piece has no rate at all, however large it is")
        self.assertEqual(measure(0, [(900, 5), (400, 5)])[:3], (900, None, 400), "the chunks are trusted to be in the order of time: out of order, the measures are wrong and nothing says so")
        self.assertEqual(reasons(*measure(0, [(1900, 1), (1950, 1), (2000, 1)])[:2]), [], "three tokens after 1.9 seconds flow at 40 a second: a rate over a tenth of a second says little")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REQUESTS)
        for name, sent, chunks in REQUESTS:
            first, rate, total, tokens = measure(sent, chunks)
            reasons(first, rate).append("changed")
        self.assertEqual([REQUESTS, reasons(6200, 50.0)], [before, ["slow start"]], "every call builds a new list")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its longest_gap replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def longest_gap(chunks):")
        end = source.index("def reasons_with_gap(first, rate, gap):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: for two chunks the gap is the time between them, 300; got 0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.longest_gap(CHUNKS["r07"]), starter.reasons_with_gap(400, 24.0, starter.longest_gap(CHUNKS["r07"]))], [0, []], "as shipped no gap is measured, so r07 stays quiet")

    def test_starter_check_catches_a_version_that_gives_the_last_gap(self):
        body = '''def longest_gap(chunks):
    longest = 0
    for place in range(1, len(chunks)):
        longest = chunks[place][0] - chunks[place - 1][0]
    return longest'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the longest of three gaps is 800, and it is not the last one; got 300")

    def test_starter_check_catches_a_version_that_counts_the_wait_before_the_first_chunk(self):
        body = '''def longest_gap(chunks):
    longest = 0
    before = 0
    for arrived, count in chunks:
        if arrived - before > longest:
            longest = arrived - before
        before = arrived
    return longest'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the time before the first chunk is not a gap; got 5000")

    def test_starter_check_catches_a_version_that_has_no_answer_for_one_chunk(self):
        body = '''def longest_gap(chunks):
    if len(chunks) < 2:
        return None
    longest = 0
    for place in range(1, len(chunks)):
        gap = chunks[place][0] - chunks[place - 1][0]
        if gap > longest:
            longest = gap
    return longest'''
        self.assertEqual(self.first_line_of(body), "NOT OK: fewer than two chunks have no gap, which is 0; got [None, None]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def longest_gap(chunks):
    gaps = [0]
    for earlier, later in zip(chunks, chunks[1:]):
        gaps.append(later[0] - earlier[0])
    return max(gaps)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_longest_time_between_two_neighboring_chunks(self):
        answer = practice_answer.longest_gap
        self.assertEqual([practice_answer.REQUESTS, practice_answer.LIMIT_GAP, practice_answer.LIMIT_FIRST, practice_answer.LIMIT_RATE], [REQUESTS, 3000, LIMIT_FIRST, LIMIT_RATE], "the practice has the requests of the worked example")
        self.assertEqual([answer([(100, 1), (400, 1)]), answer([(100, 1), (900, 1), (1000, 1), (1300, 1)]), answer([(5000, 1), (5200, 1)]), answer([(500, 1)]), answer([])], [300, 800, 200, 0, 0])
        for name, sent, chunks in REQUESTS:
            self.assertEqual(answer(chunks), GAPS[name], name)
            self.assertEqual(answer(chunks), longest_gap_another_way(chunks), name)
        with_gap = practice_answer.reasons_with_gap
        self.assertEqual([with_gap(400, 24.0, 5200), with_gap(400, 24.0, 3000), with_gap(6200, 12.0, 3001), with_gap(None, None, 0)], [["stalled"], [], ["slow start", "slow flow", "stalled"], ["no token"]])
        alerts = [name for name, sent, chunks in REQUESTS if with_gap(*measure(sent, chunks)[:2], answer(chunks))]
        self.assertEqual(alerts, ["r03", "r04", "r07", "r08", "r10", "r12"])
        before = copy.deepcopy(CHUNKS["r07"])
        answer(CHUNKS["r07"])
        self.assertEqual(CHUNKS["r07"], before)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def longest_gap(chunks):"))
        self.assertEqual(segment(answer, "def reasons_with_gap("), segment(source, "def reasons_with_gap("))
        self.assertEqual(segment(source, "LIMIT_TOTAL = 8000", "LIMIT_GAP = 3000"), segment(text, "LIMIT_TOTAL = 8000", "# Each request: its id"), "the practice has the limits of the worked example")
        self.assertEqual(segment(source, "# Each request: its id", "def longest_gap("), segment(text, "# Each request: its id", 'if __name__ == "__main__":'), "its requests, and its four functions")
        self.assertIn('    """Your change goes here. As shipped no gap is measured."""\n    return 0\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    request its milliseconds to the first token, its rate, its total, its
    tokens, the milliseconds after the request at which each chunk
    arrived, whether what shipped alerts, and the reasons of the two
    measures; the limits; the alerts of each way; and the practice
    variation with the longest gap of every request."""
    rows = []
    for name, sent, chunks in REQUESTS:
        first, rate, total, tokens = measure(sent, chunks)
        rows.append({"request": name, "first": first, "rate": rate, "total": total, "tokens": tokens, "offsets": [arrived - sent for arrived, count in chunks],
                     "shipped": alert_shipped(total), "reasons": reasons(first, rate), "gap": practice_answer.longest_gap(chunks)})
    with_gap = [row["request"] for row in rows if practice_answer.reasons_with_gap(row["first"], row["rate"], row["gap"])]
    return {
        "limits": {"total": LIMIT_TOTAL, "first": LIMIT_FIRST, "rate": LIMIT_RATE, "gap": practice_answer.LIMIT_GAP},
        "requests": rows,
        "shipped": [row["request"] for row in rows if row["shipped"]],
        "ours": [row["request"] for row in rows if row["reasons"]],
        "practice": {"alerts": with_gap, "stalled": [row["request"] for row in rows if row["gap"] > practice_answer.LIMIT_GAP]},
    }


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"limits": {"total": LIMIT_TOTAL, "first": LIMIT_FIRST, "rate": LIMIT_RATE, "gap": practice_answer.LIMIT_GAP},
                                "requests": [[name, sent, [list(chunk) for chunk in chunks]] for name, sent, chunks in REQUESTS]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
