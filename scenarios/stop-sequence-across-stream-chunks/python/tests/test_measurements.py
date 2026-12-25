"""Property checks and measurements behind the lesson page.

Seeded random streams over a three-letter alphabet, where text that looks like
the start of a stop sequence is common, compare what a stream sends on with a
plain cut of the whole text and check what must always hold: nothing sent ever
has to be taken back, at most the length of the stop sequence minus one is
held, and no chunk is read after the stop sequence is complete. The last
group measures what shipped on the lesson's own reply. The random streams are
reproducible, so every expectation here is stable."""
import random
import unittest

from lesson_support import cut, observe, random_stream, split_at
from stream_stop import practice_answer
from stream_stop.solution import CHUNKS, STOP, stream_chunk_by_chunk, stream_until_stop

TEXT = "".join(CHUNKS)


class Properties(unittest.TestCase):
    def test_the_stream_sends_exactly_the_cut_text_on_seeded_random_streams(self):
        rng = random.Random(7)
        with_stop = 0
        for _ in range(300):
            chunks, stop, text = random_stream(rng)
            pieces = list(stream_until_stop(chunks, stop))
            self.assertEqual("".join(pieces), cut(text, [stop]))
            self.assertNotIn("", pieces, "no piece is empty")
            with_stop += stop in text
        self.assertEqual(with_stop, 154, "about half of these streams hold their stop sequence")

    def test_nothing_sent_ever_has_to_be_taken_back_and_little_is_held(self):
        rng = random.Random(19)
        for _ in range(300):
            chunks, stop, text = random_stream(rng)
            final = cut(text, [stop])
            sent_after, read = observe(stream_until_stop, chunks, stop)
            sent = ""
            consumed = ""
            for chunk, pieces in zip(chunks, sent_after):
                consumed += chunk
                sent += "".join(pieces)
                self.assertTrue(final.startswith(sent), "what has been sent is always the start of the final reply")
                if stop not in consumed and consumed != text:
                    self.assertLessEqual(len(consumed) - len(sent), len(stop) - 1, "at most the stop sequence minus one character waits")

    def test_no_chunk_is_read_after_the_stop_sequence_is_complete(self):
        rng = random.Random(31)
        stopped_early = 0
        for _ in range(300):
            chunks, stop, text = random_stream(rng)
            read = observe(stream_until_stop, chunks, stop)[1]
            if stop in text:
                end = text.find(stop) + len(stop)
                needed = 0
                consumed = 0
                while consumed < end:
                    consumed += len(chunks[needed])
                    needed += 1
                self.assertEqual(read, needed, "it reads up to the chunk that completes the stop sequence and no further")
                stopped_early += read < len(chunks)
            else:
                self.assertEqual(read, len(chunks))
        self.assertGreater(stopped_early, 50)

    def test_several_stop_sequences_send_exactly_the_cut_text_on_seeded_random_streams(self):
        rng = random.Random(43)
        for _ in range(300):
            chunks, stop, text = random_stream(rng)
            stops = [stop] + ["".join(rng.choice("abc") for _ in range(rng.randint(1, 4))) for _ in range(rng.randint(0, 2))]
            pieces = list(practice_answer.stream_until_any_stop(chunks, stops))
            self.assertEqual("".join(pieces), cut(text, stops))
            self.assertNotIn("", pieces)
            sent_after, _ = observe(practice_answer.stream_until_any_stop, chunks, stops)
            sent = ""
            for pieces_after in sent_after:
                sent += "".join(pieces_after)
                self.assertTrue(cut(text, stops).startswith(sent))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two ways of streaming, on the lesson's own reply."""

    def test_what_shipped_sends_sixty_characters_where_nineteen_were_meant(self):
        shipped = "".join(stream_chunk_by_chunk(CHUNKS, STOP))
        worked = "".join(stream_until_stop(CHUNKS, STOP))
        self.assertEqual((len(shipped), len(worked)), (60, 19))
        self.assertEqual(shipped[len(worked):], "\nUser: thanks\nAssistant: You are welcome.", "a customer turn and an assistant turn the model made up")
        self.assertEqual((observe(stream_chunk_by_chunk, CHUNKS, STOP)[1], observe(stream_until_stop, CHUNKS, STOP)[1]), (6, 4))

    def test_one_cut_inside_the_stop_sequence_is_enough_to_break_what_shipped(self):
        start = TEXT.find(STOP)
        wrong = []
        for position in range(1, len(TEXT)):
            chunks = split_at(TEXT, [position])
            self.assertEqual("".join(stream_until_stop(chunks, STOP)), "Restart the router.")
            if "".join(stream_chunk_by_chunk(chunks, STOP)) != "Restart the router.":
                wrong.append(position)
        self.assertEqual(wrong, list(range(start + 1, start + len(STOP))), "exactly the five cuts that fall inside the stop sequence")
        self.assertEqual((len(wrong), len(TEXT) - 1), (5, 59))

    def test_what_shipped_fails_on_most_random_ways_of_cutting_the_reply(self):
        rng = random.Random(61)
        wrong = 0
        for _ in range(300):
            chunks = split_at(TEXT, [position for position in range(1, len(TEXT)) if rng.random() < 0.2])
            self.assertEqual("".join(stream_until_stop(chunks, STOP)), "Restart the router.")
            wrong += "".join(stream_chunk_by_chunk(chunks, STOP)) != "Restart the router."
        self.assertEqual(wrong, 207, "a cut at one position in five breaks it in 207 of 300 replies")

    def test_one_character_at_a_time_breaks_what_shipped_and_not_the_worked_stream(self):
        letters = list(TEXT)
        self.assertEqual("".join(stream_chunk_by_chunk(letters, STOP)), TEXT, "no chunk of one character can hold a stop sequence of six")
        self.assertEqual("".join(stream_until_stop(letters, STOP)), "Restart the router.")
        self.assertEqual(observe(stream_until_stop, letters, STOP)[1], TEXT.find(STOP) + len(STOP))

    def test_the_price_is_a_short_delay_on_text_that_looks_like_the_start(self):
        sent_after, _ = observe(stream_until_stop, ["Reset it.\nUs", "e the pin."], STOP)
        self.assertEqual(sent_after, [["Reset it."], ["\nUse the pin."]], "three characters wait for one chunk and are then sent")
        waiting = [len("".join(CHUNKS[:index + 1])) - len("".join("".join(pieces) for pieces in observe(stream_until_stop, CHUNKS, STOP)[0][:index + 1])) for index in range(3)]
        self.assertEqual(waiting, [0, 0, 3])


if __name__ == "__main__":
    unittest.main()
