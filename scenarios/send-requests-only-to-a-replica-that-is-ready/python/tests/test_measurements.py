"""The measurement of what shipped, on seeded rolling restarts.

A seeded world (lesson_support.py): 1,000 rolling restarts of 3 to 8 replicas.
A replica is between two processes for 3 to 8 seconds and then loads its model
for 30 seconds and more, with a long tail up to 240. One request arrives in
every second and goes to the replicas in turn. The restarts are paced in one
of two ways: the next one begins 5 seconds after the replica before it has its
model loaded, or 5 seconds after its process is up. The load times are made
up, so the numbers show what each question costs in this world; a real
service has to be measured. Every number below was produced by running the
lesson's own functions."""
import unittest

from lesson_support import RUN, failed_another_way, length, plans, waited
from ready_not_alive import practice_answer, starter
from ready_not_alive.solution import alive, failed, ready, serving

BY_READY = plans("ready")
BY_ALIVE = plans("alive")
LOADS = [loaded - up for rollout in BY_READY for begins, up, loaded in rollout.values()]


def tally(rollouts, check):
    """For rollouts routed by `check`: the requests that fail, their share in
    percent, the worst share of one rollout in percent, and the number of
    rollouts in which any request fails."""
    counts = [failed(rollout, 0, length(rollout) - 1, check) for rollout in rollouts]
    total = sum(length(rollout) for rollout in rollouts)
    return [sum(counts), round(100 * sum(counts) / total, 1), round(100 * max(count / length(rollout) for count, rollout in zip(counts, rollouts))), sum(1 for count in counts if count > 0)]


class Measurements(unittest.TestCase):
    def test_the_world_is_1000_seeded_rolling_restarts(self):
        sizes = [len(rollout) for rollout in BY_READY]
        ordered = sorted(LOADS)
        self.assertEqual([RUN["seed"], len(BY_READY), min(sizes), max(sizes), sum(sizes), ordered[0], ordered[len(ordered) // 2], ordered[-1], sum(1 for load in LOADS if load > 60), sum(1 for load in LOADS if load > 120)],
                         [11001, 1000, 3, 8, 5463, 30, 57, 240, 2521, 554], "5,463 restarts in 1,000 rollouts; half of the models load in 57 seconds or less, 2,521 take more than a minute and 554 more than two")
        self.assertEqual([sum(length(rollout) for rollout in BY_READY), sum(length(rollout) for rollout in BY_ALIVE), [len(rollout) for rollout in BY_ALIVE] == sizes], [439360, 163691, True],
                         "paced by readiness the rollouts take 439,360 seconds in all, and paced by the process alone 163,691: waiting for each replica costs time")
        self.assertTrue(plans("ready") == BY_READY and plans("ready", seed=11002) != BY_READY, "the same seed gives the same rollouts")

    def test_on_the_seeded_rollouts_every_count_is_the_one_made_another_way(self):
        for rollouts in (BY_READY[:150], BY_ALIVE[:150]):
            for rollout in rollouts:
                last = length(rollout) - 1
                self.assertEqual(failed(rollout, 0, last, alive), failed_another_way(rollout, 0, last, ("ready", "loading")))
                self.assertEqual(failed(rollout, 0, last, ready), failed_another_way(rollout, 0, last, ("ready",)))

    def test_as_shipped_one_request_in_six_fails_during_a_rollout(self):
        self.assertEqual(tally(BY_READY, alive), [69296, 15.8, 31, 1000], "sent to every replica that is alive, 69,296 of 439,360 requests fail, 15.8 in 100, in every one of the 1,000 rollouts, and 31 in 100 in the worst")

    def test_by_the_rule_no_request_fails_when_the_rollout_waits_for_readiness_too(self):
        self.assertEqual([tally(BY_READY, ready), min(len(serving(rollout, second, ready)) for rollout in BY_READY[:200] for second in range(length(rollout)))], [[0, 0.0, 0, 0], 2],
                         "sent only to replicas that are ready, no request fails, and at least two replicas are ready in every second")

    def test_a_rollout_that_does_not_wait_for_readiness_cannot_be_saved_by_routing(self):
        without = [sum(1 for second in range(length(rollout)) if not serving(rollout, second, ready)) for rollout in BY_ALIVE]
        self.assertEqual([tally(BY_ALIVE, alive), tally(BY_ALIVE, ready), sum(without), sum(1 for seconds in without if seconds > 0)], [[71846, 43.9, 81, 1000], [15007, 9.2, 74, 634], 15007, 634],
                         "when the next restart begins as soon as the process before it is up, 43.9 in 100 requests fail as shipped; sent only to ready replicas 9.2 in 100 still fail, since in 634 rollouts there are seconds in which no replica is ready at all")

    def test_a_fixed_wait_fails_for_the_slow_loads_and_idles_the_fast_ones(self):
        idle = [sum(max(0, delay - load) for load in LOADS) for delay in (60, 120)]
        self.assertEqual([tally(BY_READY, waited(60)), tally(BY_READY, waited(120)), idle, [round(seconds / len(LOADS), 1) for seconds in idle]], [[18257, 4.2, 19, 936], [4583, 1.0, 26, 457], [49831, 299375], [9.1, 54.8]],
                         "requests sent 60 seconds after the process is up: 4.2 in 100 fail, for the models that take longer; after 120 seconds 1.0 in 100 still fail, and a replica stands ready and unused for 54.8 seconds on average")

    def test_the_rule_adds_no_capacity(self):
        short = sum(1 for rollout in BY_READY for second in range(length(rollout)) if len(serving(rollout, second, ready)) < len(rollout))
        total = sum(length(rollout) for rollout in BY_READY)
        self.assertEqual([short, round(100 * short / total, 1), round(total / len(BY_READY)), round(sum(length(rollout) for rollout in BY_ALIVE) / len(BY_ALIVE))], [407045, 92.6, 439, 164],
                         "for 92.6 in 100 of the seconds of a rollout one replica is missing, and the others take its requests; and a rollout that waits lasts 439 seconds on average where one that does not lasts 164")

    def test_a_supervisor_that_restarts_what_is_not_ready_never_lets_a_model_load(self):
        shipped = [starter.start(load, starter.EVERY, starter.GIVE_UP) for load in LOADS]
        answered = [practice_answer.start(load, practice_answer.EVERY, practice_answer.GIVE_UP) for load in LOADS]
        self.assertEqual([sum(1 for second, restarts in shipped if second is None), sum(restarts for second, restarts in shipped), sum(1 for load in LOADS if load <= 30),
                          sum(1 for second, restarts in answered if second is None), sum(restarts for second, restarts in answered), sum(1 for load in LOADS if load > 150), all(second == load for (second, restarts), load in zip(answered, LOADS) if second is not None)],
                         [5329, 106580, 134, 253, 1012, 253, True],
                         "as the practice file ships, 5,329 of 5,463 replicas are never ready: all but the 134 whose model loads within the first look; with the change every model that loads within 150 seconds is ready when it is loaded, and the 253 slower ones are restarted without end under a limit of 120")


if __name__ == "__main__":
    unittest.main()
