"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: whatever a stream sends on,
joined together, is compared with a plain cut of the whole text
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import re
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


def derive_trace(chunks=CHUNKS, stop=STOP, second=SECOND, stops=STOPS):
    """Everything the animation needs, from the real functions: for the
    worked stream, what was sent after each chunk that was read and what was
    being held at that moment; for what shipped, the pieces it sent; and the
    practice answer's result on the second reply. The animation's JavaScript
    port must reproduce this exactly. With no arguments it is the lesson's
    own input; the further inputs pass their own."""
    sent_after, read = observe(stream_until_stop, chunks, stop)
    steps = []
    consumed = ""
    sent = ""
    for chunk, pieces in zip(chunks, sent_after):
        consumed += chunk
        sent += "".join(pieces)
        stopped = stop in consumed
        steps.append({"chunk": chunk, "sent": pieces, "held": "" if stopped else consumed[len(sent):], "stopped": stopped})
    shipped = list(stream_chunk_by_chunk(chunks, stop))
    return {
        "stop": stop,
        "chunks": chunks,
        "worked": {"steps": steps, "text": sent, "read": read},
        "shipped": {"pieces": shipped, "text": "".join(shipped), "read": observe(stream_chunk_by_chunk, chunks, stop)[1]},
        "practice": {"stops": stops, "chunks": second, "pieces": list(practice_answer.stream_until_any_stop(second, stops)),
                     "onlyFirst": "".join(stream_until_stop(second, stop))},
    }


# The figure's geometry and pace (streamStopModel.js): a character of the 12 px text at a fixed 7.2 px, the 10.5 px
# labels at 0.62 em, which leaves room for Apple's monospace, the boxes of the row, and each step's seconds.
W, LEFT, CHAR_W, BOX_PAD, BOX_GAP, EM, PACE = 900, 28, 7.2, 7, 8, 0.62, 60
DURATION = {"intro": 3.6, "shipped": 4.6, "emit": 3.4, "hold": 3.8, "stop": 3.8, "compare": 3.4, "practice": 3.6}
TURN = re.compile(r"\n[A-Z][A-Za-z]*:")           # a turn of a conversation: a line break, a name, a colon
PRINTABLE = re.compile(r"[ -\[\]-~\n]*")           # printable ASCII but the backslash, and line breaks
COMPLETE = "the stop sequence is complete: none of this is sent"


def visible(text):
    """A line break written as the two characters \\n, as the figure and its captions write it."""
    return text.replace("\n", "\\n")


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def wide(text, size=10.5):
    return len(text) * EM * size


def box_width(text):
    return len(visible(text)) * CHAR_W + 2 * BOX_PAD


def captions(trace):
    """The seven captions of streamStopModel.js, written again from the trace."""
    steps, chunks, practice = trace["worked"]["steps"], trace["chunks"], trace["practice"]
    hold = next(index for index, step in enumerate(steps) if step["held"])
    last = next(index for index, step in enumerate(steps) if step["stopped"])
    held = steps[hold]["held"]
    whole = list(range(1, hold + 1))
    unread = list(range(trace["worked"]["read"] + 1, len(chunks) + 1))
    return [
        f"The reply arrives in {len(chunks)} chunks. The stop sequence is {visible(trace['stop'])} and it marks where the reply has to end. "
        f"It arrives in two halves: at the end of chunk {hold + 1} and at the start of chunk {last + 1}.",
        f"What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all {trace['shipped']['read']} were "
        f"sent on: {len(trace['shipped']['text'])} characters, with turns of a conversation that the model made up.",
        "Now hold back what could be the start of the stop sequence. "
        + ("Chunk 1 ends in nothing of the kind, so it is sent on at once." if len(whole) == 1
           else f"Chunks {listed(whole)} end in nothing of the kind, so they are sent on at once."),
        f"Chunk {hold + 1} ends in {visible(held)}, which is how the stop sequence starts. The rest of the chunk is sent, and "
        + ("that 1 character waits." if len(held) == 1 else f"those {len(held)} characters wait."),
        f"Chunk {last + 1} completes it: the held text and the new chunk read {visible(held + steps[last]['chunk'])}. The stream ends there. "
        "Nothing held is sent, and " + (f"chunk {unread[0]} is never read." if len(unread) == 1 else f"chunks {listed(unread)} are never read."),
        f"The customer sees {visible(trace['worked']['text'])} and nothing else: {len(trace['worked']['text'])} characters, "
        f"where what shipped sent {len(trace['shipped']['text'])}.",
        f"Practice variation: watch for several stop sequences at once. With {listed([visible(stop) for stop in practice['stops']])}, "
        f"a second reply ends at {visible(''.join(practice['pieces']))} although its stop sequence also arrives split.",
    ]


def limits_broken(trace):
    """The limits refuse() in streamStopModel.js holds an input to, named in
    its order: at most 7 chunks; none empty; printable ASCII but the
    backslash, and line breaks; a stop sequence that starts a turn; no chunk
    holding it whole; its two halves at the end of one chunk, held, and the
    start of the next; a second made-up turn after it; 1 to 3 chunks sent
    whole before it; the rest of the chunk it starts in sent; a chunk left
    unread; a practice whose first stop sequence is the lesson's, with no
    stop sequence twice, that ends after its first character and before the
    lesson's stop sequence alone would end it, at a stop sequence that also
    arrives split; the row, the worked line and the practice lines on the
    canvas; and every caption at sixty characters a second or less. The
    checks that need the two halves are left out when they are missing."""
    chunks, stop, steps, practice = trace["chunks"], trace["stop"], trace["worked"]["steps"], trace["practice"]
    text = "".join(chunks)
    holds = [index for index, step in enumerate(steps) if step["held"]]
    stopped = [index for index, step in enumerate(steps) if step["stopped"]]
    # Held at the end of one chunk and completed by the next, the stop sequence starts in the held text: a turn has its
    # only line break first, so one that started later would lie whole in the next chunk ("whole").
    split = len(holds) == 1 and stopped == [holds[0] + 1]
    checks = [
        ("chunks", len(chunks) > 7),
        ("empty", any(not chunk for chunk in chunks)),
        ("printable", any(not PRINTABLE.fullmatch(value) for value in chunks + [stop] + practice["stops"] + practice["chunks"])),
        ("turn", not TURN.fullmatch(stop)),
        ("whole", any(stop in chunk for chunk in chunks)),
        ("split", not split),
    ]
    hold = holds[0] if split else None
    if split:
        checks += [
            ("made up", len(TURN.findall(text[text.index(stop):])) < 2),
            ("first", hold < 1),
            ("emit", hold > 3),
            ("sends", not "".join(steps[hold]["sent"])),
            ("unread", trace["worked"]["read"] >= len(chunks)),
        ]
    second = "".join(practice["chunks"])
    result = "".join(practice["pieces"])
    starting = sorted((value for value in practice["stops"] if second.startswith(value, len(result))), key=len)
    edges = [sum(len(chunk) for chunk in practice["chunks"][:count]) for count in range(1, len(practice["chunks"]) + 1)]
    checks += [
        ("practice first", practice["stops"][0] != stop),
        ("practice distinct", len(set(practice["stops"])) != len(practice["stops"])),
        ("practice ends", not result),
        ("runs on", len(practice["onlyFirst"]) <= len(result)),
        ("practice split", bool(starting) and not any(len(result) < edge < len(result) + len(starting[0]) for edge in edges)),
    ]
    if chunks:
        right = LEFT + sum(box_width(chunk) + BOX_GAP for chunk in chunks) - BOX_GAP
        checks.append(("row", right + 12 + wide("never read") + 4 > W))
    if split:
        checks.append(("worked line", LEFT + len(visible(trace["worked"]["text"])) * CHAR_W + 14 + wide(COMPLETE) + 4 > W))
    lines = [f"practice: with the stop sequences {listed([visible(value) for value in practice['stops']])}, a second reply ends at {visible(result)}",
             f"with only the first one it runs on: {visible(practice['onlyFirst'])}"]
    checks.append(("practice line", any(LEFT + wide(line) + 4 > W for line in lines)))
    if split and hold >= 1 and trace["worked"]["read"] < len(chunks):
        checks.append(("pace", any(len(caption) / seconds > PACE for caption, seconds in zip(captions(trace), DURATION.values()))))
    return [name for name, broken in checks if broken]


# The captions as the model writes them: the lesson's own as published, then the further inputs'.
OWN_CAPTIONS = [
    "The reply arrives in 6 chunks. The stop sequence is \\nUser: and it marks where the reply has to end. It arrives in two halves: at the end of chunk 3 and at the start of chunk 4.",
    "What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all 6 were sent on: 60 characters, with turns of a conversation that the model made up.",
    "Now hold back what could be the start of the stop sequence. Chunks 1 and 2 end in nothing of the kind, so they are sent on at once.",
    "Chunk 3 ends in \\nUs, which is how the stop sequence starts. The rest of the chunk is sent, and those 3 characters wait.",
    "Chunk 4 completes it: the held text and the new chunk read \\nUser: thanks. The stream ends there. Nothing held is sent, and chunks 5 and 6 are never read.",
    "The customer sees Restart the router. and nothing else: 19 characters, where what shipped sent 60.",
    "Practice variation: watch for several stop sequences at once. With \\nUser: and \\nAssistant:, a second reply ends at Step one. although its stop sequence also arrives split.",
]
FURTHER_ONE = [
    "The reply arrives in 5 chunks. The stop sequence is \\nClient: and it marks where the reply has to end. It arrives in two halves: at the end of chunk 2 and at the start of chunk 3.",
    "What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all 5 were sent on: 74 characters, with turns of a conversation that the model made up.",
    "Now hold back what could be the start of the stop sequence. Chunk 1 ends in nothing of the kind, so it is sent on at once.",
    "Chunk 2 ends in \\nCli, which is how the stop sequence starts. The rest of the chunk is sent, and those 4 characters wait.",
    "Chunk 3 completes it: the held text and the new chunk read \\nClient: it works. The stream ends there. Nothing held is sent, and chunks 4 and 5 are never read.",
    "The customer sees Clear the cache, then reload. and nothing else: 29 characters, where what shipped sent 74.",
    "Practice variation: watch for several stop sequences at once. With \\nClient: and \\nAgent:, a second reply ends at Try a reboot first. although its stop sequence also arrives split.",
]
FURTHER_TWO = [
    "The reply arrives in 6 chunks. The stop sequence is \\nQ: and it marks where the reply has to end. It arrives in two halves: at the end of chunk 4 and at the start of chunk 5.",
    "What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all 6 were sent on: 70 characters, with turns of a conversation that the model made up.",
    "Now hold back what could be the start of the stop sequence. Chunks 1, 2 and 3 end in nothing of the kind, so they are sent on at once.",
    "Chunk 4 ends in \\n, which is how the stop sequence starts. The rest of the chunk is sent, and that 1 character waits.",
    "Chunk 5 completes it: the held text and the new chunk read \\nQ: what now. The stream ends there. Nothing held is sent, and chunk 6 is never read.",
    "The customer sees Unplug it, wait ten seconds, then plug it in. and nothing else: 45 characters, where what shipped sent 70.",
    "Practice variation: watch for several stop sequences at once. With \\nQ:, \\nA: and \\nNote:, a second reply ends at Hold it down. although its stop sequence also arrives split.",
]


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further replies. Their traces
        are what the real functions give, what each way of streaming sends is
        a plain cut of the whole text, the captions refuse() measures are the
        model's word for word, and each limit it holds an input to is tested at
        its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))

        def derive(data):
            return derive_trace(data["chunks"], data["stop"], data["practice"]["chunks"], data["practice"]["stops"])

        derived = [derive(data) for data in inputs]
        self.assertEqual(traces, derived)
        own = json.loads((FIXTURES / "stream.json").read_text(encoding="utf-8"))
        runs = [(own, derive_trace())] + list(zip(inputs, derived))
        for data, trace in runs:
            self.assertEqual(limits_broken(trace), [])
            text, second = "".join(data["chunks"]), "".join(data["practice"]["chunks"])
            self.assertEqual(trace["worked"]["text"], cut(text, [data["stop"]]), "holding back sends the whole text up to the stop sequence")
            self.assertEqual(trace["shipped"]["text"], text, "what shipped sends all of it")
            self.assertEqual("".join(trace["practice"]["pieces"]), cut(second, data["practice"]["stops"]))
            self.assertEqual(trace["practice"]["onlyFirst"], cut(second, [data["stop"]]))
            for chunks in ([text], list(text)):
                self.assertEqual("".join(stream_until_stop(chunks, data["stop"])), trace["worked"]["text"], "however the text is cut")

        # What tells the three apart: chunks, the stop sequence's length, the whole chunks before it, what the chunk it
        # starts in holds and sends, the chunks read, the characters each way sends, and the practice's stop sequences,
        # which of them ends it, its pieces, and whether the lesson's stop sequence alone runs to the end of the reply.
        def shape(trace):
            steps, practice = trace["worked"]["steps"], trace["practice"]
            hold = next(index for index, step in enumerate(steps) if step["held"])
            second, result = "".join(practice["chunks"]), "".join(practice["pieces"])
            ending = [index for index, value in enumerate(practice["stops"]) if second.startswith(value, len(result))]
            return (len(trace["chunks"]), len(trace["stop"]), hold, steps[hold]["held"], "".join(steps[hold]["sent"]), trace["worked"]["read"],
                    len(trace["worked"]["text"]), len(trace["shipped"]["text"]), len(practice["stops"]), ending, len(practice["pieces"]),
                    practice["onlyFirst"] == second)

        self.assertEqual([shape(trace) for _, trace in runs], [
            (6, 6, 2, "\nUs", ".", 4, 19, 60, 2, [1], 2, False),
            (5, 8, 1, "\nCli", ", then reload.", 3, 29, 74, 2, [1], 3, False),
            (6, 3, 3, "\n", ", then plug it in.", 5, 45, 70, 3, [2], 2, True),
        ])
        # The captions the pace limit measures, word for word as the model writes them (the node suite pins the same).
        self.assertEqual(captions(derive_trace()), OWN_CAPTIONS)
        self.assertEqual([captions(trace) for trace in derived], [FURTHER_ONE, FURTHER_TWO])

        def edited(base, chunks=None, stop=None, second=None, stops=None):
            data = copy.deepcopy(base)
            for key, value in (("chunks", chunks), ("stop", stop)):
                if value is not None:
                    data[key] = value
            for key, value in (("chunks", second), ("stops", stops)):
                if value is not None:
                    data["practice"][key] = value
            return data

        def broken_after(base, **change):
            return limits_broken(derive(edited(base, **change)))

        client, unplug = inputs
        C, U, P = client["chunks"], unplug["chunks"], unplug["practice"]["chunks"]
        filler = "abcdefghijklmnopqrstuvwxyz" * 4
        self.assertEqual(broken_after(client), [])
        self.assertEqual(broken_after(unplug, chunks=U + [" Done."]), [], "7 chunks")
        self.assertEqual(broken_after(unplug, chunks=U + [" Done.", " Bye."]), ["chunks"], "8 chunks")
        self.assertEqual(broken_after(client, chunks=C + ["!"]), [])
        self.assertEqual(broken_after(client, chunks=C + [""]), ["empty"])
        self.assertEqual(broken_after(client, chunks=C[:4] + [", glad to help.~"]), [])
        self.assertEqual(broken_after(client, chunks=C[:4] + [", glad to help.\t"]), ["printable"])
        self.assertEqual(broken_after(client, chunks=C[:4] + [", glad\\ to help."]), ["printable"], "a backslash would read as a line break")
        self.assertEqual(broken_after(client, second=["Try a reboot", " first\t", ".\nAge", "nt: Did that help", "?\nClient: yes"]), ["printable"], "the practice is written too")
        self.assertEqual(broken_after(client, stop="\nClient", stops=["\nClient", "\nAgent:"]), ["turn"], "a turn ends in a colon")
        self.assertEqual(broken_after(client, chunks=[C[0], ", then reload.\nClient", ": it works", C[3], C[4]]), [], "7 of its 8 characters held")
        self.assertEqual(broken_after(client, chunks=[C[0], ", then reload.\nClient:", " it works", C[3], C[4]]), ["whole", "split"])
        self.assertEqual(broken_after(client, chunks=[C[0], ", then reload.\nCli", "en", "t: it works", C[3], C[4]]), ["split"], "in three pieces, held twice")
        self.assertEqual(broken_after(unplug, chunks=U[:4] + ["Q what now", "\nA: It boots."]), ["split"], "the line break is released and the stop sequence never comes")
        self.assertEqual(broken_after(unplug, chunks=U[:5] + ["\na: It boots."]), ["made up"])
        self.assertEqual(broken_after(client, chunks=["Hi\nAgent: hello", ", then reload.\nCli", "ent: it works", " fine", " now."]), ["made up"],
                         "a turn before the stop sequence is not one that the model made up")
        self.assertEqual(broken_after(client, chunks=C[1:]), ["first"])
        self.assertEqual(broken_after(unplug, chunks=U[:3] + [" or so"] + U[3:]), ["emit"], "four whole chunks")
        self.assertEqual(broken_after(unplug, chunks=["Unplug it", ", wait ten", " seconds, then plug it in.", "\n", "Q: what now", "\nA: It boots."]), ["sends"])
        self.assertEqual(broken_after(unplug, chunks=U[:4] + ["Q: what now\nA: It boots."]), ["unread"])
        self.assertEqual(broken_after(client, stops=["\nAgent:", "\nClient:"]), ["practice first"])
        self.assertEqual(broken_after(unplug, stops=["\nQ:", "\nA:", "\nNote:", "\nA:"]), ["practice distinct"])
        self.assertEqual(broken_after(client, second=["T", "\nAge", "nt: Did that help", "?\nClient: yes"]), [])
        self.assertEqual(broken_after(client, second=["\nAge", "nt: Did that help", "?\nClient: yes"]), ["practice ends"])
        self.assertEqual(broken_after(client, second=["Try a reboot first!", "\nClient: yes"], stops=["\nClient:", "!\n"]), [],
                         "the lesson's stop sequence alone runs on by one character")
        self.assertEqual(broken_after(client, second=["Try a reboot", " first", ".\nCli", "ent: Did that help", "?\nAgent: yes"]), ["runs on"])
        for second, broken in ((["Hold it", " down.\n", "Note: the red one", "\nA: ok"], []), (["Hold it", " down.\nNote", ": the red one", "\nA: ok"], []),
                               (["Hold it", " down.", "\nNote: the red one", "\nA: ok"], ["practice split"]),
                               (["Hold it", " down.\nNote:", " the red one", "\nA: ok"], ["practice split"])):
            self.assertEqual(broken_after(unplug, second=second), broken, second)
        self.assertEqual(broken_after(client, stops=["\nClient:", "\nAgent: Did", "\nAgent:"], second=["Try a reboot", " first", ".\nAgent:", " Did that help", "?\nClient: yes"]),
                         ["practice split"], "two stop sequences start where the reply ends; the shorter, which completes first, arrives whole")
        # Room on the canvas, at 7.2 px a character of the chunks and 0.62 em of the labels, each to the character.
        self.assertEqual(broken_after(client, chunks=C[:4] + [C[4] + filler[:19]]), [])
        self.assertEqual(broken_after(client, chunks=C[:4] + [C[4] + filler[:20]]), ["row"])
        self.assertEqual(broken_after(client, chunks=[filler[:65], ", then.\nCli", "ent: ok\nAgent: x", "!"]), [], "a worked line of 72 characters")
        self.assertEqual(broken_after(client, chunks=[filler[:66], ", then.\nCli", "ent: ok\nAgent: x", "!"]), ["worked line"])
        self.assertEqual(broken_after(unplug, second=P[:3] + [P[3] + filler[:58]]), [], "a second practice line of 97 characters after its words")
        self.assertEqual(broken_after(unplug, second=P[:3] + [P[3] + filler[:59]]), ["practice line"])
        self.assertEqual(broken_after(client, second=["Try a reboot first" + filler[:33], ".\nAge", "nt:\nClient: yes"]), [])
        self.assertEqual(broken_after(client, second=["Try a reboot first" + filler[:34], ".\nAge", "nt:\nClient: yes"]), ["practice line"],
                         "the first line, whose caption still reads at 59.4 characters a second")
        # The pace: a name of 43 letters reads the first caption at exactly sixty characters a second and 44 over it; the
        # caption of the step that stops the stream reads at exactly sixty, then over it.
        for size, broken in ((43, []), (44, ["pace"])):
            name = "C" + "l" * (size - 1)
            self.assertEqual(broken_after(client, chunks=["A", "b\n" + name[:2], name[2:] + ": ok\nAgent: x", "!"], stop=f"\n{name}:", stops=[f"\n{name}:", "\nAgent:"],
                                          second=["Try a reboot", ".\nAge", "nt: Did that help", f"?\n{name}: yes"]), broken, size)
        for size, broken in ((59, []), (60, ["pace"])):
            self.assertEqual(broken_after(client, chunks=["A", "b\nCli", "ent: it works\nAgent: ok" + filler[:size], "!", "?"]), broken, size)


if __name__ == "__main__":
    unittest.main()
