"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: whatever a stream sends on,
joined together, is compared with a plain cut of the whole text
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, cut, expected, observe, run_alone, run_source_alone
from stream_stop import practice_answer
from stream_stop.solution import CHUNKS, STOP, held_back, show, stream_chunk_by_chunk, stream_until_stop

SECOND = ["Step one", ".\nAssis", "tant: Step two", ".\nUser: ok"]
STOPS = [STOP, "\nAssistant:"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_splits_the_stop_sequence_across_two_chunks(self):
        text = "".join(CHUNKS)
        self.assertEqual(text, "Restart the router.\nUser: thanks\nAssistant: You are welcome.")
        self.assertEqual((len(CHUNKS), STOP, text.count(STOP)), (6, "\nUser:", 1))
        self.assertFalse(any(STOP in chunk for chunk in CHUNKS), "no single chunk holds the stop sequence")
        self.assertIn(STOP, CHUNKS[2] + CHUNKS[3], "it arrives split across the third and fourth chunks")

    def test_held_back_counts_the_characters_that_could_start_the_stop_sequence(self):
        cases = [("Restart", 0), (".\nUs", 3), ("\nUser", 5), ("\n", 1), ("", 0), ("User", 0), ("x\nUser\n", 1)]
        self.assertEqual([held_back(text, STOP) for text, _ in cases], [size for _, size in cases])
        self.assertEqual([held_back(text, "aab") for text in ("a", "aa", "xaa", "aaa", "ab", "b")], [1, 2, 2, 2, 0, 0], "the longest possible start wins")
        self.assertEqual([held_back(text, "abab") for text in ("ab", "aba", "ababa", "abb")], [2, 3, 3, 0])
        self.assertEqual(held_back("anything", "x"), 0, "a stop sequence of one character has no proper start")

    def test_the_worked_stream_sends_everything_before_the_stop_sequence_and_nothing_after(self):
        pieces = list(stream_until_stop(CHUNKS, STOP))
        self.assertEqual(pieces, ["Restart", " the router", "."])
        self.assertEqual("".join(pieces), cut("".join(CHUNKS), [STOP]))
        sent_after, read = observe(stream_until_stop, CHUNKS, STOP)
        self.assertEqual(sent_after, [["Restart"], [" the router"], ["."], []], "the third chunk sends its full stop and holds the rest")
        self.assertEqual(read, 4, "the last two chunks are never read")

    def test_what_shipped_sends_the_stop_sequence_and_everything_after_it(self):
        pieces = list(stream_chunk_by_chunk(CHUNKS, STOP))
        self.assertEqual(pieces, CHUNKS)
        self.assertEqual(observe(stream_chunk_by_chunk, CHUNKS, STOP)[1], 6)
        whole = ["Restart the router.", "\nUser: thanks", "\nAssistant: You are welcome."]
        self.assertEqual("".join(stream_chunk_by_chunk(whole, STOP)), "Restart the router.", "it works when a chunk holds the whole stop sequence")

    def test_a_stop_sequence_is_found_however_the_text_is_cut(self):
        text = "".join(CHUNKS)
        for chunks in ([text], list(text), [text[:20], text[20:]], [text[:22], text[22:]], [text[:19], "", text[19:]], ["", text, ""]):
            self.assertEqual("".join(stream_until_stop(chunks, STOP)), "Restart the router.")
            self.assertNotIn("", list(stream_until_stop(chunks, STOP)), "no piece is empty")
        self.assertEqual(list(stream_until_stop(["\nUser: hi", "more"], STOP)), [], "a reply that starts with the stop sequence sends nothing")
        self.assertEqual(list(stream_until_stop([], STOP)), [])

    def test_text_that_only_looks_like_the_start_is_sent_once_it_is_known(self):
        self.assertEqual(list(stream_until_stop(["Reset it.\nUs", "e the pin."], STOP)), ["Reset it.", "\nUse the pin."])
        self.assertEqual(list(stream_until_stop(["Reset it.", "\nUs"], STOP)), ["Reset it.", "\nUs"], "held text is sent when the reply ends")
        self.assertEqual(list(stream_until_stop(["a\n", "\n", "\nUser:b"], STOP)), ["a", "\n", "\n"], "one line break is always held, and released when another arrives")
        self.assertEqual("".join(stream_until_stop(["no stop", " here"], STOP)), "no stop here")

    def test_invalid_inputs_are_rejected(self):
        stream = stream_until_stop(CHUNKS, "")
        with self.assertRaises(ValueError) as caught:
            next(stream)
        self.assertEqual(str(caught.exception), "the stop sequence is empty")
        with self.assertRaises(ValueError):
            list(stream_until_stop([], ""))

    def test_inputs_are_not_modified(self):
        before = list(CHUNKS)
        list(stream_until_stop(CHUNKS, STOP))
        list(stream_chunk_by_chunk(CHUNKS, STOP))
        list(practice_answer.stream_until_any_stop(CHUNKS, STOPS))
        self.assertEqual(CHUNKS, before)
        self.assertEqual(show([]), "(nothing)")
        self.assertEqual(show(["a\n", "b"]), "'a\\n'  'b'", "line breaks are made visible")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its stream_until_any_stop replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def stream_until_any_stop(chunks, stops):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: with both stop sequences the second reply ends at 'Step one.'; got 'Step one.\\nAssistant: Step two.'\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_holds_back_for_one_stop_sequence_only(self):
        half = '''def stream_until_any_stop(chunks, stops):
    buffer = ""
    for chunk in chunks:
        buffer += chunk
        earliest = -1
        for stop in stops:
            position = buffer.find(stop)
            if position != -1 and (earliest == -1 or position < earliest):
                earliest = position
        if earliest != -1:
            if earliest > 0:
                yield buffer[:earliest]
            return
        keep = held_back(buffer, stops[0])
        if len(buffer) > keep:
            yield buffer[:len(buffer) - keep]
        buffer = buffer[len(buffer) - keep:]
    if buffer:
        yield buffer'''
        result = run_source_alone(self.edited_starter(half))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with both stop sequences the second reply ends at 'Step one.'; got 'Step one.\\nAssistant: Step two.'",
                         "the first half of the second stop sequence was sent on, so the sequence was never seen whole")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_takes_the_first_stop_sequence_in_the_list(self):
        listed = '''def stream_until_any_stop(chunks, stops):
    buffer = ""
    for chunk in chunks:
        buffer += chunk
        for stop in stops:
            position = buffer.find(stop)
            if position != -1:
                if position > 0:
                    yield buffer[:position]
                return
        keep = 0
        for stop in stops:
            keep = max(keep, held_back(buffer, stop))
        if len(buffer) > keep:
            yield buffer[:len(buffer) - keep]
        buffer = buffer[len(buffer) - keep:]
    if buffer:
        yield buffer'''
        result = run_source_alone(self.edited_starter(listed))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: the stop sequence that comes first in the text wins, whatever its place in the list; got 'A\\nAssistant: B'")
        self.assertEqual(result.stderr, "")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_stops_at_whichever_stop_sequence_comes_first(self):
        any_stop = practice_answer.stream_until_any_stop
        self.assertEqual(list(any_stop(SECOND, STOPS)), ["Step one", "."])
        self.assertEqual(list(any_stop(SECOND, STOPS[::-1])), ["Step one", "."], "the order of the list does not matter")
        self.assertEqual(list(any_stop(CHUNKS, STOPS)), ["Restart", " the router", "."])
        self.assertEqual("".join(any_stop(["A\nAssistant: B\nUser: C"], STOPS)), "A")
        self.assertEqual("".join(any_stop(["A\nAssistant: B\nUser: C"], STOPS[::-1])), "A", "the earliest in the text, wherever it stands in the list")
        self.assertEqual(list(any_stop(SECOND, [STOP])), list(stream_until_stop(SECOND, STOP)), "a list of one is the worked function")
        self.assertEqual(observe(any_stop, SECOND, STOPS)[1], 3, "the fourth chunk is never read")
        text = "".join(SECOND)
        for chunks in ([text], list(text), [text[:12], text[12:]]):
            self.assertEqual("".join(any_stop(chunks, STOPS)), cut(text, STOPS))
        for stops in ([], [STOP, ""]):
            with self.assertRaises(ValueError) as caught:
                list(any_stop(CHUNKS, stops))
            self.assertEqual(str(caught.exception), "every stop sequence needs at least one character")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# One reply, in the chunks"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def stream_until_any_stop"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def show(pieces):"), segment(solution, first, "def stream_chunk_by_chunk"),
                         "the practice runs on the same chunks with the same held_back and stream_until_stop")
        self.assertEqual(segment(starter, "def show(pieces):", "def stream_until_any_stop"), segment(solution, "def show(pieces):", 'if __name__ == "__main__":'))


def derive_trace():
    """Everything the animation needs, from the real functions: for the
    worked stream, what was sent after each chunk that was read and what was
    being held at that moment; for what shipped, the pieces it sent; and the
    practice answer's result on the second reply. The animation's JavaScript
    port must reproduce this exactly."""
    sent_after, read = observe(stream_until_stop, CHUNKS, STOP)
    steps = []
    consumed = ""
    sent = ""
    for chunk, pieces in zip(CHUNKS, sent_after):
        consumed += chunk
        sent += "".join(pieces)
        stopped = STOP in consumed
        steps.append({"chunk": chunk, "sent": pieces, "held": "" if stopped else consumed[len(sent):], "stopped": stopped})
    shipped = list(stream_chunk_by_chunk(CHUNKS, STOP))
    return {
        "stop": STOP,
        "chunks": CHUNKS,
        "worked": {"steps": steps, "text": sent, "read": read},
        "shipped": {"pieces": shipped, "text": "".join(shipped), "read": observe(stream_chunk_by_chunk, CHUNKS, STOP)[1]},
        "practice": {"stops": STOPS, "chunks": SECOND, "pieces": list(practice_answer.stream_until_any_stop(SECOND, STOPS)),
                     "onlyFirst": "".join(stream_until_stop(SECOND, STOP))},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on stream.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_stream_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "stream.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"chunks": CHUNKS, "stop": STOP, "practice": {"stops": STOPS, "chunks": SECOND}})
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertIn('second = ["Step one", ".\\nAssis", "tant: Step two", ".\\nUser: ok"]', starter, "the second reply is the one the practice file uses")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(step["sent"], step["held"], step["stopped"]) for step in trace["worked"]["steps"]],
                         [(["Restart"], "", False), ([" the router"], "", False), (["."], "\nUs", False), ([], "", True)])
        self.assertEqual((trace["worked"]["text"], trace["worked"]["read"]), ("Restart the router.", 4))
        self.assertEqual((len(trace["shipped"]["pieces"]), trace["shipped"]["read"], len(trace["shipped"]["text"])), (6, 6, 60))
        self.assertEqual((trace["practice"]["pieces"], trace["practice"]["onlyFirst"]), (["Step one", "."], "Step one.\nAssistant: Step two."))


if __name__ == "__main__":
    unittest.main()
