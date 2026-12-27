"""The measurement of the rule, on seeded streams.

200 seeded streams of 400 events each (lesson_support.py). A job reads a
stream in batches, and it is killed again and again: every run gets a
seeded number of actions, from 1 to 120, before it is killed, and the job
is started again until it is done. An action is the write of one event or
the save of the place. The streams and the kills are made up. So the
numbers below show how many events a job loses, and how many it writes
twice, when it is killed this often, and not what any real job will lose.
Every number was produced by running the lesson's own functions."""
import functools
import unittest
from unittest import mock

from lesson_support import RUN, another_way, played, streams
from stream_place import practice_answer, solution, starter
from stream_place.solution import as_shipped, by_the_rule

EVENTS = RUN["streams"] * RUN["events"]


@functools.lru_cache(maxsize=None)
def measured(name, size, count=RUN["streams"], kills=RUN["kills"]):
    """One job with one batch size on the seeded streams: the events it loses, the streams in which it loses any,
    the events it writes more than once, the runs it takes, the events before a saved place that were not in the
    store after a kill, and the streams that are not done when the kills are used up."""
    job = as_shipped if name == "shipped" else by_the_rule
    lost = lossy = extra = runs = holes = unfinished = 0
    with mock.patch.object(solution, "SIZE", size):
        for events, fuels in streams()[:count]:
            out = played(job, list(events), fuels[:kills])
            missing = len(events) - len(out["store"])
            lost, lossy, extra = lost + missing, lossy + (missing > 0), extra + out["writes"] - len(out["store"])
            runs, holes, unfinished = runs + out["runs"], holes + out["holes"], unfinished + (out["runs"] > kills)
    return lost, lossy, extra, runs, holes, unfinished


def into_a_list(write, events, fuels, size):
    """The job of the rule with a list as its sink."""
    sink, place = [], 0
    for fuel in list(fuels) + [-1]:
        while place < len(events):
            batch = events[place:place + size]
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
        if place >= len(events):
            break
    return sink


class Measurements(unittest.TestCase):
    def test_the_streams_are_200_seeded_ones_of_400_events_with_seeded_kills(self):
        all_streams = streams()
        events, fuels = all_streams[0]
        self.assertEqual([RUN, len(all_streams), len(events), events[0][0], events[399][0], len(set(key for key, text in events)), fuels[:8], min(min(kills) for _, kills in all_streams), max(max(kills) for _, kills in all_streams), EVENTS],
                         [{"seed": 12401, "streams": 200, "events": 400, "longest": 120, "kills": 2000}, 200, 400, "s0e0", "s0e399", 400, (19, 75, 68, 117, 6, 107, 113, 96), 1, 120, 80000],
                         "80,000 events in all; a run is killed after 1 to 120 actions")
        self.assertTrue(streams() is all_streams and streams(RUN["seed"] + 1, 2)[0][1][:8] != fuels[:8], "the same seed gives the same streams and kills")

    def test_as_shipped_one_event_in_twelve_is_lost_and_every_stream_loses_some(self):
        lost, lossy, extra, runs, holes, unfinished = measured("shipped", 10)
        self.assertEqual([lost, round(100 * lost / EVENTS, 2), lossy, extra, runs, holes, unfinished], [6402, 8.0, 200, 0, 1500, 31880, 0],
                         "with batches of 10, 6,402 of 80,000 events are lost, 8.00 percent, and not one of the 200 streams is whole; no event is written twice")

    def test_with_the_rule_no_event_is_lost_and_one_write_in_eleven_is_a_repeat(self):
        lost, lossy, extra, runs, holes, unfinished = measured("ruled", 10)
        self.assertEqual([lost, lossy, extra, round(100 * extra / EVENTS, 2), runs, holes, unfinished], [0, 0, 7458, 9.32, 1701, 0, 0],
                         "no event is lost in any stream, 7,458 writes are repeats, 9.32 percent of the events, the job needs 1,701 runs where what shipped needs 1,500, and after no kill was an event before the saved place missing")

    def test_the_larger_the_batch_the_more_a_kill_costs_either_way(self):
        self.assertEqual([[round(100 * measured("shipped", size)[0] / EVENTS, 2) for size in (1, 5, 10, 25, 50, 100)], [round(100 * measured("ruled", size)[2] / EVENTS, 2) for size in (1, 5, 10, 25, 50, 100)], [measured("ruled", size)[0] for size in (1, 5, 10, 25, 50, 100)]],
                         [[1.65, 4.6, 8.0, 17.28, 30.44, 46.87], [1.66, 4.97, 9.32, 24.93, 58.02, 262.65], [0, 0, 0, 0, 0, 0]],
                         "with batches of 1 to 100, what shipped loses 1.65 to 46.87 percent of the events, and the rule repeats 1.66 to 262.65 percent of them and loses none; even a batch of one event is lost as shipped, when the kill comes between its place and its write")

    def test_killed_only_between_batches_as_shipped_loses_nothing(self):
        lost = extra = 0
        with mock.patch.object(solution, "SIZE", 10):
            for events, fuels in streams():
                tidy = [11 * (1 + fuel // 11) for fuel in fuels]
                lost += len(events) - len(played(as_shipped, list(events), tidy)["store"])
                extra += played(by_the_rule, list(events), tidy)["writes"] - len(events)
        self.assertEqual([lost, extra], [0, 0], "a job that is only ever stopped after a whole batch loses nothing as shipped, which is how the mistake passes its tests")

    def test_a_list_as_the_sink_gets_second_copies_until_its_append_is_safe_to_repeat(self):
        doubled = kept = 0
        for events, fuels in streams()[:50]:
            first = into_a_list(starter.write, list(events), fuels, 10)
            second = into_a_list(practice_answer.write, list(events), fuels, 10)
            doubled += len(first) - len(set(first))
            kept += second == list(events)
        self.assertEqual([doubled, kept], [1713, 50], "over 50 streams of 400 events, a list that is appended to gets 1,713 second copies with the rule; with the write of the practice answer every stream is in the list once, in order")

    def test_a_batch_that_is_longer_than_a_run_is_never_done(self):
        self.assertEqual([measured("ruled", 200, 20, 300), measured("shipped", 200, 20, 300), measured("ruled", 100, 20, 300)[5]], [(0, 0, 362931, 6020, 0, 20), (5717, 20, 0, 60, 14300, 0), 0],
                         "with batches of 200 events and runs of at most 120 actions, the rule saves no place in 300 runs of any of 20 streams, and writes 362,931 events that it has written before; what shipped is done in 3 runs a stream, with 5,717 of its 8,000 events lost")

    def test_both_jobs_are_what_jobs_played_another_way_leave_behind(self):
        with mock.patch.object(solution, "SIZE", 10):
            for number, (events, fuels) in enumerate(streams()[:60]):
                for job, place_first in ((as_shipped, True), (by_the_rule, False)):
                    mine, other = played(job, list(events), fuels), another_way(list(events), 10, place_first, fuels)
                    self.assertEqual([mine["place"], mine["writes"], mine["runs"], mine["store"] == other["store"]], [other["place"], other["writes"], other["runs"], True], f"stream {number}, {job.__name__}")


if __name__ == "__main__":
    unittest.main()
