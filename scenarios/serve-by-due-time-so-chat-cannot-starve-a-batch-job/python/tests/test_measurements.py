"""The functions of the lesson on a seeded hour of requests.

The worked example has ten requests. Here one model slot serves an hour of
them, 2,570 in all, with ten minutes in which chat comes faster than the slot
can serve everything. Each way of choosing the next request is measured by
the waits of each kind: by the kind alone, as shipped; by the due time, with
three sizes of patience; in the order of arrival; by the kind with a turn in
ten for the request that came first; and by a kind that a request leaves
after it has waited for a while. The two ways of the lesson are served by
the lesson's own function, and a second calculation is held against it. The
traffic is made up, and lesson_support.py says how. After them come checks
of the fixtures that the animation runs on and is held against."""
import json
import unittest

from lesson_support import FIXTURES, LEVEL, RATES, RUN, TOO_LONG, aged, cut_short, looked_at, measured, practice_measured, traffic
from trace_support import BY_HAND, MORE, OWN, derive_serving, derive_trace
from due_time import practice_answer, solution, starter


class TheSeededHour(unittest.TestCase):
    def test_the_hour_has_2570_requests_and_ten_minutes_with_more_work_than_the_slot_can_do(self):
        found = measured()
        requests = traffic()
        self.assertEqual([found["requests"], found["kinds"], found["load"], found["in burst"], RUN, RATES, TOO_LONG, LEVEL == solution.LEVEL, [request["at"] for request in requests] == sorted(request["at"] for request in requests),
                          len({request["id"] for request in requests}), all(type(request[field]) is int for request in requests for field in ("at", "work")), min(request["work"] for request in requests) >= 500, max(request["work"] for request in requests) < 6000],
                         [2570, {"chat": 1964, "embed": 505, "batch": 101}, 0.8, 1.027, {"seed": 16401, "seconds": 3600, "burst": (1200, 1800), "faster": 1.6}, {"chat": (0.50, 1.0), "embed": (0.15, 1.0), "batch": (0.03, 4.0)},
                          {"chat": 10, "embed": 120, "batch": 300}, True, True, 2570, True, True, True],
                         "1,964 chat requests, 505 embedding jobs and 101 batch jobs; the slot has work for 80 in 100 seconds of the hour, and for 103 in 100 seconds of the ten minutes in which chat comes faster")

    def test_the_hour_is_the_same_on_every_run_and_another_seed_gives_another(self):
        self.assertEqual(traffic.__wrapped__(RUN["seed"], RUN["faster"]), traffic())
        self.assertNotEqual(traffic.__wrapped__(RUN["seed"] + 1, RUN["faster"]), traffic())

    def test_as_shipped_a_batch_job_waits_over_seven_minutes(self):
        found = measured()
        self.assertEqual([found["shipped"], found["shipped twice"]], [{"chat": [5.8, 11.7, 7], "embed": [50.9, 112.9, 0], "batch": [232.0, 429.3, 3], "all": 4.6}, True],
                         "as shipped 95 in 100 chat requests wait under 5.8 s and 7 wait more than ten seconds; the longest wait of an embedding job is 112.9 s, and that of a batch job 429.3 s, with 3 batch jobs over five minutes")

    def test_with_the_rule_the_longest_wait_of_a_batch_job_is_230_seconds_and_chat_is_as_it_was(self):
        found = measured()
        self.assertEqual([found[("rule", 120)], found[("rule twice", 120)]], [{"chat": [5.7, 11.7, 9], "embed": [85.1, 129.9, 5], "batch": [179.2, 230.8, 0], "all": 5.4}, True],
                         "with a patience of 120 s for embedding jobs and 240 s for batch jobs no batch job waits over five minutes, and the longest waits 230.8 s; 9 chat requests wait more than ten seconds where 7 did; the embedding jobs pay: their longest wait "
                         "is 129.9 s where it was 112.9 s")

    def test_a_shorter_patience_moves_the_waiting_from_batch_to_chat(self):
        found = measured()
        self.assertEqual([found[("rule", 60)], found[("rule", 30)], found["first come"], [found[("rule twice", seconds)] for seconds in (30, 60)], found["first come is the order of arrival"], found["a patience of an hour is the shipped order"]],
                         [{"chat": [15.9, 24.1, 211], "embed": [73.2, 83.4, 0], "batch": [129.7, 139.5, 0], "all": 6.3}, {"chat": [24.5, 35.7, 410], "embed": [52.4, 64.7, 0], "batch": [80.6, 89.1, 0], "all": 7.1},
                          {"chat": [34.3, 41.0, 557], "embed": [33.3, 41.0, 0], "batch": [27.2, 33.3, 0], "all": 8.4}, [True, True], True, True],
                         "with half the patience the longest wait of a batch job is 139.5 s and 211 chat requests wait more than ten seconds; with no patience at all the requests are served as they come, and 557 chat requests do; with a patience of an hour the "
                         "order is the shipped one. The mean wait of all requests grows from 4.6 s to 8.4 s on the way, since a long job in front holds up many short ones")

    def test_a_turn_in_ten_for_the_request_that_came_first_costs_chat_as_much_and_the_embedding_jobs_more(self):
        found = measured()
        self.assertEqual([found[("turn", 10)], found[("turn", 5)]], [{"chat": [14.6, 24.6, 216], "embed": [110.6, 143.6, 15], "batch": [97.5, 124.6, 0], "all": 7.2}, {"chat": [32.0, 40.8, 489], "embed": [44.3, 59.7, 0], "batch": [32.3, 46.8, 0], "all": 8.1}],
                         "by the kind with every tenth turn for the request that came first, 216 chat requests wait more than ten seconds, as with a patience of 60 s; the longest wait of a batch job is 124.6 s, and that of an embedding job 143.6 s, longer than "
                         "as shipped")

    def test_a_request_that_leaves_its_kind_after_a_wait_is_served_much_the_same(self):
        found = measured()
        self.assertEqual([found[("promoted", 120)], found[("promoted", 60)], found[("promoted", 30)]],
                         [{"chat": [6.0, 14.9, 32], "embed": [71.7, 117.3, 0], "batch": [232.0, 240.6, 0], "all": 5.0}, {"chat": [20.6, 35.7, 269], "embed": [60.8, 63.2, 0], "batch": [120.6, 120.9, 0], "all": 6.4},
                          {"chat": [31.6, 41.0, 438], "embed": [31.9, 41.0, 0], "batch": [60.7, 61.5, 0], "all": 7.3}],
                         "a batch job that counts as chat once it has waited 240 s waits 240.6 s at most, and 32 chat requests wait more than ten seconds where the due time has 9")

    def test_keys_that_change_while_a_request_waits_give_the_same_order_for_more_work(self):
        found = measured()
        requests = list(traffic())
        self.assertEqual([[found[("aged", seconds)] for seconds in (30, 60, 120)], looked_at(requests, aged(120)), len(requests)], [[True, True, True], 14411, 2570],
                         "a level that sinks with every second of waiting, worked out again for every waiting request at every turn, serves all 2,570 requests in the order of the due times; it works out 14,411 keys where the due time needs 2,570, one for a request")

    def test_another_seed_and_a_heavier_burst(self):
        other = measured(RUN["seed"] + 1)
        heavy = measured(RUN["seed"], 1.9)
        self.assertEqual([[other["requests"], other["in burst"], other["shipped"]["chat"], other["shipped"]["batch"], other[("rule", 120)]["chat"], other[("rule", 120)]["embed"], other[("rule", 120)]["batch"]],
                          [heavy["requests"], heavy["in burst"], heavy["shipped"]["chat"], heavy["shipped"]["batch"], heavy[("rule", 120)]["chat"], heavy[("rule", 120)]["batch"], heavy[("turn", 10)]["chat"], heavy[("turn", 10)]["embed"], heavy[("turn", 10)]["batch"],
                           heavy["first come"]["chat"]],
                          [flag for found in (other, heavy) for name, flag in found.items() if isinstance(flag, bool)]],
                         [[2583, 1.13, [5.8, 10.5, 5], [411.0, 521.4, 11], [12.4, 25.4, 114], [132.1, 145.3, 44], [252.6, 262.7, 0]],
                          [2702, 1.257, [14.5, 23.4, 212], [730.4, 758.0, 38], [85.0, 105.3, 655], [329.8, 340.5, 17], [66.5, 81.8, 628], [322.2, 410.6, 126], [366.1, 403.7, 17], [142.4, 163.5, 894]], [True] * 18],
                         "with another seed the burst asks for 113 in 100 seconds: the longest wait of a batch job goes from 521.4 s to 262.7 s, and 114 chat requests wait more than ten seconds where 5 did. When the burst asks for 126 in 100 seconds, chat waits with "
                         "the rest: 95 in 100 chat requests wait under 85.0 s with the rule and under 14.5 s as shipped, and 17 batch jobs still wait over five minutes. A turn in ten keeps chat at 66.5 s there, and lets an embedding job wait 410.6 s")

    def test_what_comes_after_its_due_time_does_not_hold_the_slowest_batch_job_up(self):
        self.assertEqual(cut_short(), {"job": "b2507", "at": 1294.9, "due": 1534.9, "left out": 1449, "shipped": 429.3, "rule": 154.2, "shipped, cut": 254.2, "rule, cut": 154.2, "the same start": True},
                         "the batch job that waits 429.3 s as shipped comes at second 1,294.9 and waits 154.2 s with the rule. Without the 1,449 requests that come after its due time it waits 154.2 s with the rule, the same, and 254.2 s as shipped")
        self.assertEqual([cut_short(60)["rule"], cut_short(60)["rule, cut"], cut_short(60)["the same start"]], [127.8, 127.8, True])

    def test_practice_a_batch_job_with_a_patience_of_its_own_waits_eleven_seconds_and_not_229(self):
        found = practice_measured()
        self.assertEqual(found, {"urgent": 20, "shipped": [228.8, 228.8, 3], ("shipped", "kinds"): {"chat": [5.7, 11.7, 9], "embed": [85.1, 129.9, 5], "batch": [179.2, 230.8, 0], "all": 5.4}, "answer": [11.2, 11.2, 0],
                                 ("answer", "kinds"): {"chat": [5.7, 13.8, 18], "embed": [92.7, 133.4, 10], "batch": [183.1, 230.8, 0], "all": 5.7}},
                         "every fifth batch job of the hour, 20 in all, says that its patience is 10 s. As the starter ships that is not looked at, and the longest of them waits 228.8 s; with the answer it waits 11.2 s. The others pay a little: 18 chat requests "
                         "wait more than ten seconds where 9 did")
        self.assertEqual(found[("shipped", "kinds")], measured()[("rule", 120)], "as shipped the practice file serves the hour as the worked example does")


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example_and_of_the_hour(self):
        requests = solution.REQUESTS
        old, new = solution.served(requests, solution.level), solution.served(requests, solution.due)
        waiting = [[request["id"], request["at"], solution.PATIENCE[request["kind"]], solution.due(request), solution.level(request), old[request["id"]]] for request in requests if request["at"] <= 12 <= new[request["id"]]]
        hour = list(traffic())
        shipped = solution.served(hour, solution.level)
        job = next(request for request in hour if request["id"] == cut_short()["job"])
        ahead = [request for request in hour if request["at"] > job["at"] and shipped[request["id"]] < shipped[job["id"]]]
        self.assertEqual([waiting, [new[request["id"]] - request["at"] for request in requests if request["kind"] == "chat"], [old[request["id"]] - request["at"] for request in requests if request["kind"] == "chat"],
                          len(ahead), sum(1 for request in ahead if request["kind"] == "chat"), round((max(request["at"] for request in ahead) - job["at"]) / 60000, 1), measured()["shipped"]["all"], measured()[("rule", 120)]["all"]],
                         [[["b1", 1, 8, 9, 2, 18], ["c6", 10, 0, 10, 0, 10], ["c7", 12, 0, 12, 0, 12]], [0, 0, 0, 0, 2, 6, 6, 6], [0] * 8, 397, 343, 7.1, 4.6, 5.4],
                         "at second 12 the batch job, a chat request from second 10 and one from second 12 wait, and the batch job is due first; with the rule four chat requests wait, 6 s at most. In the hour 397 requests that came after the batch job that "
                         "waits longest went before it as shipped, 343 of them chat, and the last of them came 7.1 minutes after it")


class TheFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"level": solution.LEVEL, "patience": solution.PATIENCE, "requests": solution.REQUESTS, "more": MORE, "practice": {"patience": starter.PATIENCE, "requests": starter.REQUESTS}})
        self.assertEqual([starter.REQUESTS, starter.PATIENCE, len(MORE), [request["at"] for request in MORE], {request["kind"] for request in MORE}, MORE[0]["id"], MORE[-1]["id"]],
                         [practice_answer.REQUESTS, solution.PATIENCE, 8, [16, 18, 20, 22, 24, 26, 28, 30], {"chat"}, "c9", "c16"])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual(trace["kinds"], [{"kind": "chat", "level": 0, "patience": 0}, {"kind": "embed", "level": 1, "patience": 4}, {"kind": "batch", "level": 2, "patience": 8}])
        self.assertEqual([[[row["id"], row["kind"], row["at"], row["work"], row["due"], row["shipped"], row["rule"]] for row in trace["requests"]], trace["order"], trace["longest"], trace["end"], trace["job"], trace["more"], trace["practice"]],
                         [[["c1", "chat", 0, 2, 0, 0, 0], ["b1", "batch", 1, 4, 9, 18, 12], ["c2", "chat", 2, 2, 2, 2, 2], ["e1", "embed", 3, 2, 7, 16, 8], ["c3", "chat", 4, 2, 4, 4, 4], ["c4", "chat", 6, 2, 6, 6, 6], ["c5", "chat", 8, 2, 8, 8, 10],
                           ["c6", "chat", 10, 2, 10, 10, 16], ["c7", "chat", 12, 2, 12, 12, 18], ["c8", "chat", 14, 2, 14, 14, 20]],
                          {"shipped": ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "e1", "b1"], "rule": ["c1", "c2", "c3", "c4", "e1", "c5", "b1", "c6", "c7", "c8"]},
                          {"shipped": {"chat": 0, "embed": 13, "batch": 17}, "rule": {"chat": 6, "embed": 5, "batch": 11}}, 22, "b1", {"count": 8, "shipped": 33, "rule": 11},
                          [{"id": "b1", "patience": 2, "shipped": 11, "answer": 3}, {"id": "c4", "patience": 20, "shipped": 0, "answer": 14}]])

    def test_serving_fixture_is_what_the_lesson_files_give_for_other_requests(self):
        data = json.loads((FIXTURES / "serving.json").read_text(encoding="utf-8"))
        self.assertEqual(data, json.loads(json.dumps(derive_serving())))
        failed = [sum(1 for row in data["by_hand"] if isinstance(row[place], dict)) for place in (1, 2)]
        self.assertEqual([len(data["by_hand"]), len(BY_HAND), len(data["seeded"]), len(data["own"]), len(OWN), failed, sum(1 for row in data["by_hand"] if row[1] != row[2]), sum(1 for row in data["seeded"] if row[1] != row[2]), sum(1 for row in data["seeded"] if row[3] != row[4]),
                          sum(1 for row in data["seeded"] for part in row[1:] if isinstance(part, dict)), sum(1 for row in data["own"] if row[1] != row[2]), sum(1 for row in data["own"] if isinstance(row[2], dict)), (FIXTURES / "serving.json").read_bytes().isascii()],
                         [29, 29, 60, 11, 11, [13, 13], 4, 25, 23, 0, 3, 1, True],
                         "the fixture holds 29 lists of requests made by hand, of which 13 are refused, and 4 are served in another order with the rule than as shipped; 60 seeded lists of one to fourteen requests, 25 of them served in another order with the rule; and 11 lists with a "
                         "patience on some requests, of which the answer serves 3 in another order than the starter")


if __name__ == "__main__":
    unittest.main()
