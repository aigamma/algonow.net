"""The measurement of what shipped, on seeded streams.

A seeded world (lesson_support.py): 5,000 streams. Most are healthy: a first
chunk after 0.3 to 3 seconds, or after a think of 5 to 25 seconds in 1 stream
in 10, and then 5 to 300 chunks close together, with a short pause now and
then and one long pause of 6 to 18 seconds in 1 stream in 50. 3 streams in 100
stall, and 1 in 100 never starts. The shares and the lengths are made up, so
the numbers show how the idle limit trades the wait on a broken stream for
healthy streams that are cut, in this world; the pauses of a real model have
to be measured. Every number below was produced by running the lesson's own
functions."""
import unittest

from lesson_support import RUN, played, streams
from idle_timeout import practice_answer, starter
from idle_timeout.solution import ended, total_only, with_idle

TOTAL = 120.0
STREAMS = streams()
HEALTHY = [(times, done) for kind, times, done in STREAMS if kind == "healthy"]
BROKEN = [(times, done) for kind, times, done in STREAMS if kind != "healthy"]


def cut(idle):
    """How many healthy streams an idle limit cuts as stalled."""
    return sum(1 for times, done in HEALTHY if with_idle(times, done, TOTAL, idle)[0] == "stalled")


class Measurements(unittest.TestCase):
    def test_the_world_is_5000_seeded_streams_of_which_238_are_broken(self):
        kinds = [kind for kind, times, done in STREAMS]
        self.assertEqual([len(STREAMS), [kinds.count(kind) for kind in ("healthy", "stalled", "never started")], sum(len(times) for kind, times, done in STREAMS), sum(1 for times, done in HEALTHY if times[-1] > TOTAL),
                          sum(1 for times, done in HEALTHY if times[0] > 10), sum(1 for times, done in HEALTHY if any(later - sooner > 10 for sooner, later in zip(times, times[1:])))],
                         [5000, [4762, 178, 60], 752183, 25, 377, 71], "of 4,762 healthy streams, 25 take longer than 120 seconds, 377 have a first chunk after more than 10 seconds, and 71 have a pause of more than 10 seconds between two chunks")
        self.assertEqual(RUN["seed"], 10401)
        self.assertTrue(streams() == STREAMS and streams(seed=10402) != STREAMS, "the same seed gives the same streams")

    def test_on_the_seeded_streams_every_outcome_is_that_of_a_client_played_tick_by_tick(self):
        for kind, times, done in STREAMS[:1500]:
            self.assertEqual(total_only(times, done, TOTAL), played(times, done, TOTAL))
            for idle in (2.0, 10.0):
                self.assertEqual(with_idle(times, done, TOTAL, idle), played(times, done, TOTAL, idle))
            self.assertEqual(practice_answer.with_idle(times, done, TOTAL, 5.0, 30.0), played(times, done, TOTAL, 5.0, 30.0))

    def test_as_shipped_a_broken_stream_is_held_for_98_seconds_after_its_last_chunk(self):
        silent = [TOTAL - (times[-1] if times else 0.0) for times, done in BROKEN]
        self.assertEqual([{total_only(times, done, TOTAL) for times, done in BROKEN}, len(BROKEN), round(sum(silent), 1), round(sum(silent) / len(silent), 1)], [{("timed out", 120.0)}, 238, 23374.2, 98.2],
                         "all 238 broken streams wait to the total limit: 98.2 seconds of silence each on average")

    def test_by_the_rule_no_broken_stream_is_silent_for_more_than_ten_seconds(self):
        results = [with_idle(times, done, TOTAL, 10.0) for times, done in BROKEN]
        silence = [when - (times[-1] if times else 0.0) for (times, done), (how, when) in zip(BROKEN, results)]
        self.assertEqual([{how for how, when in results}, round(max(silence), 1), sum(1 for times, done in HEALTHY if with_idle(times, done, TOTAL, 10.0) == total_only(times, done, TOTAL)), len(HEALTHY)], [{"stalled"}, 10.0, 4318, 4762],
                         "every broken stream is cut as stalled, at most 10 seconds after its last chunk; 4,318 of 4,762 healthy streams end as they did before")
        self.assertTrue(all(with_idle(times, done, TOTAL, 10.0)[1] <= total_only(times, done, TOTAL)[1] for kind, times, done in STREAMS), "no stream waits longer by the rule")

    def test_one_idle_limit_for_every_pause_cuts_healthy_streams_that_think_first(self):
        wrongly = [(times, done) for times, done in HEALTHY if with_idle(times, done, TOTAL, 10.0)[0] == "stalled"]
        self.assertEqual([len(wrongly), sum(1 for times, done in wrongly if with_idle(times, done, TOTAL, 10.0)[1] == 10.0), sum(1 for times, done in wrongly if with_idle(times, done, TOTAL, 10.0)[1] != 10.0)], [444, 377, 67],
                         "an idle limit of 10 seconds cuts 444 healthy streams: 377 before their first chunk, and 67 at a long pause later on")

    def test_a_shorter_idle_limit_cuts_more_healthy_streams_and_a_longer_one_waits_longer(self):
        self.assertEqual([cut(idle) for idle in (2.0, 5.0, 10.0, 20.0, 30.0)], [2852, 578, 444, 136, 0], "healthy streams cut as stalled, for idle limits of 2, 5, 10, 20, and 30 seconds")
        self.assertEqual([ended(5.0, idle, TOTAL)[1] - 5.0 for idle in (2.0, 5.0, 10.0, 20.0, 30.0)], [2.0, 5.0, 10.0, 20.0, 30.0], "and a broken stream is silent for as long as the limit, before it is cut")

    def test_a_shorter_total_limit_alone_cuts_most_healthy_streams(self):
        self.assertEqual([sum(1 for times, done in HEALTHY if total_only(times, done, total)[0] != "finished") for total in (30.0, 60.0, 120.0)], [3598, 2296, 25],
                         "a total limit of 30 seconds cuts 3,598 of 4,762 healthy streams, and one of 60 seconds cuts 2,296: a long answer is not a broken one")

    def test_a_limit_of_its_own_for_the_first_chunk_keeps_the_streams_that_think_first(self):
        def cut_with(rule, idle, first):
            return sum(1 for times, done in HEALTHY if rule(times, done, TOTAL, idle, first)[0] == "stalled")

        self.assertEqual([cut_with(starter.with_idle, 5.0, 30.0), cut_with(practice_answer.with_idle, 5.0, 30.0), cut_with(practice_answer.with_idle, 10.0, 30.0), cut_with(practice_answer.with_idle, 2.0, 30.0)], [578, 107, 71, 1408],
                         "as the practice file ships, an idle limit of 5 seconds cuts 578 healthy streams; with 30 seconds for the first chunk it cuts 107, and an idle limit of 10 cuts 71")
        self.assertEqual({practice_answer.with_idle(times, done, TOTAL, 5.0, 30.0) for times, done in BROKEN if not times}, {("stalled", 30.0)}, "a stream that never starts then waits 30 seconds, where it waited 5")


if __name__ == "__main__":
    unittest.main()
