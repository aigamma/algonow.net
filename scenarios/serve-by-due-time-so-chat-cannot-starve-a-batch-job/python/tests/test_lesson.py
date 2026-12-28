"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten requests of the lesson, by hand, and on small lists of
requests made for one purpose each. The same functions on a seeded hour of
requests are measured in test_measurements.py."""
import heapq
import random
import unittest
from unittest import mock

from lesson_support import PACKAGE, expected, run_alone, run_source_alone, slowly
from due_time import practice_answer, starter
from due_time.solution import LEVEL, PATIENCE, REQUESTS, due, level, longest, served

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def due(request):"):STUB.index('if __name__ == "__main__":')]
FIRST = "NOT OK: a batch job comes at second 1 with a patience of its own of 2 s: due gives {}; its own patience counts in place of that of its kind, which makes 3\n"
SECOND = "NOT OK: a batch job comes at second 5 with a patience of its own of 0 s: due gives {}; a patience of nothing is a patience too, and the job is due at 5\n"
THIRD = "NOT OK: a chat request comes at second 4 with a patience of its own of 20 s: due gives {}; a patience longer than that of the kind counts as well: 24\n"
FOURTH = "NOT OK: for a request without a patience of its own due raised an error; such a request has the patience of its kind\n"
FIFTH = "NOT OK: an embedding job comes at second 3 without a patience of its own: due gives {}; with the 4 s of its kind it is due at 7\n"
OLD = {"c1": 0, "c2": 2, "c3": 4, "c4": 6, "c5": 8, "c6": 10, "c7": 12, "c8": 14, "e1": 16, "b1": 18}
NEW = {"c1": 0, "c2": 2, "c3": 4, "c4": 6, "e1": 8, "c5": 10, "b1": 12, "c6": 16, "c7": 18, "c8": 20}


def edited(body):
    """The starter with another body of due."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def due(request):\n{body}\n\n\n")


def r(name, at, kind, work, patience=None):
    """A request, written short."""
    request = {"id": name, "at": at, "kind": kind, "work": work}
    if patience is not None:
        request["patience"] = patience
    return request


def pairs(starts):
    """The starts as pairs, in the order of service."""
    return list(starts.items())


def lists(seed, count, own=False):
    """Seeded lists of requests that come close together."""
    rng = random.Random(seed)
    found = []
    for _ in range(count):
        clock = 0
        requests = []
        for place in range(rng.randint(2, 14)):
            clock += rng.choice((0, 0, 1, 1, 2, 3))
            requests.append(r(f"r{place}", clock, rng.choice(("chat", "chat", "chat", "embed", "batch")), rng.randint(1, 6), rng.choice((0, 1, 3, 12)) if own and rng.random() < 0.4 else None))
        found.append(requests)
    return found


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_requests_that_keep_one_slot_busy(self):
        kinds = [request["kind"] for request in REQUESTS]
        chat = [request for request in REQUESTS if request["kind"] == "chat"]
        self.assertEqual([LEVEL, PATIENCE, len(REQUESTS), [kinds.count(kind) for kind in LEVEL], [request["at"] for request in chat], {request["work"] for request in chat}, [[request["id"], request["at"], request["work"]] for request in REQUESTS if request["kind"] != "chat"],
                          [request["at"] for request in REQUESTS] == sorted(request["at"] for request in REQUESTS), len({request["id"] for request in REQUESTS}), sum(request["work"] for request in REQUESTS), [list(request) for request in REQUESTS] == [["id", "at", "kind", "work"]] * 10],
                         [{"chat": 0, "embed": 1, "batch": 2}, {"chat": 0, "embed": 4, "batch": 8}, 10, [8, 1, 1], [0, 2, 4, 6, 8, 10, 12, 14], {2}, [["b1", 1, 4], ["e1", 3, 2]], True, 10, 22, True],
                         "eight chat requests come every two seconds and need two seconds each, so chat alone keeps the slot busy; a batch job of four seconds comes at second 1 and an embedding job of two seconds at second 3; all the work is 22 seconds")

    def test_the_python_constructs_do_what_the_page_says(self):
        heap = []
        for entry in ((2, 0, {"id": "x"}), (0, 1, {"id": "y"}), (0, 2, {"id": "z"}), (1, 3, {"id": "w"})):
            heapq.heappush(heap, entry)
        popped = [heapq.heappop(heap)[-1]["id"] for _ in range(4)]
        with self.assertRaises(TypeError):
            heapq.heappush(heap, (1, 0, {"id": "one"}))
            heapq.heappush(heap, (1, 0, {"id": "two"}))
        with self.assertRaises(IndexError):
            heapq.heappop([])
        neighbors = list(zip([3, 5, 4], [3, 5, 4][1:]))
        order = {}
        for name in ("c", "a", "b"):
            order[name] = len(order)
        copy = list(REQUESTS)
        copy.append(None)
        keys = [function({"at": 1, "kind": "batch"}) for function in (level, due)]
        empty, full = [], [0]
        self.assertEqual([popped, neighbors, list(zip([7], [7][1:])), list(zip([], [][1:])), list(order), " ".join(order), list(order.items()), len(REQUESTS), len(copy), keys, bool(empty), bool(full), (False or bool(empty)), (9, "x", "last")[-1], max(3, 5), max(5, 3),
                          {"at": 1}.get("patience", "-"), {"patience": 0}.get("patience", "-"), f"{'-':>5}|", f"{20:>5}|", f"{'b1':<9}|", f"{'':<27}|", 11 == 11 < 33, 11 == 11 < 11, 12 == 11 < 33, [f"c{number}" for number in range(9, 12)], [2 * number - 2 for number in range(9, 17)],
                          "c1" in {"c1": 0}, 0 in {"c1": 0}],
                         [["y", "z", "w", "x"], [(3, 5), (5, 4)], [], [], ["c", "a", "b"], "c a b", [("c", 0), ("a", 1), ("b", 2)], 10, 11, [2, 9], False, True, False, "last", 5, 5, "-", 0, "    -|", "   20|", "b1       |", " " * 27 + "|", True, False, False, ["c9", "c10", "c11"],
                          [16, 18, 20, 22, 24, 26, 28, 30], True, False],
                         "a heap hands out the smallest tuple first, and the second thing in a tuple decides between equal first ones, so the dictionary in third place is compared only when both are equal, which is an error; zip of a list with itself from the second "
                         "item on gives the neighbors; a dictionary keeps the order in which its keys went in; a function is a value that can stand in a tuple; an empty list counts as false; and list makes a copy that can grow alone")

    def test_served_as_shipped_goes_by_the_kind_and_then_by_who_came_first(self):
        old = served(REQUESTS, level)
        self.assertEqual([pairs(old), [old[request["id"]] - request["at"] for request in REQUESTS], pairs(served([r("x", 0, "batch", 3), r("y", 0, "chat", 1)], level)), pairs(served([r("x", 0, "embed", 2), r("y", 0, "embed", 1), r("z", 0, "embed", 3)], level)),
                          pairs(served([r("long", 0, "chat", 9), r("e", 1, "embed", 2), r("job", 1, "batch", 3), r("talk", 5, "chat", 1), r("more", 6, "chat", 1)], level)),
                          pairs(served([r("a", 0, "batch", 30), r("b", 1, "embed", 1), r("c", 6, "chat", 1), r("d", 10, "chat", 1), r("e", 30, "chat", 1)], level))],
                         [pairs(OLD), [0, 17, 0, 13, 0, 0, 0, 0, 0, 0], [("y", 0), ("x", 1)], [("x", 0), ("y", 2), ("z", 3)], [("long", 0), ("talk", 9), ("more", 10), ("e", 11), ("job", 13)], [("a", 0), ("c", 30), ("d", 31), ("e", 32), ("b", 33)]],
                         "as shipped every chat request goes before the embedding job and the batch job, which start at seconds 16 and 18, when no chat request is left: they wait 13 and 17 seconds; a request that already has the slot keeps it")

    def test_served_with_the_rule_goes_by_the_due_time_and_then_by_who_came_first(self):
        new = served(REQUESTS, due)
        self.assertEqual([pairs(new), [new[request["id"]] - request["at"] for request in REQUESTS], [due(request) for request in REQUESTS], [level(request) for request in REQUESTS]],
                         [pairs(NEW), [0, 11, 0, 5, 0, 0, 2, 6, 6, 6], [0, 9, 2, 7, 4, 6, 8, 10, 12, 14], [0, 2, 0, 1, 0, 0, 0, 0, 0, 0]],
                         "the embedding job is due at second 7 and the batch job at second 9. At second 8 the slot is free and c5 has just come: e1 is due before it and goes first. At second 12 the batch job is due before c6 and c7, and goes first. The three "
                         "chat requests that come from second 10 on wait 6 seconds each")
        long, job = r("long", 0, "chat", 9), r("job", 0, "batch", 3)
        self.assertEqual([pairs(served([long, job, r("talk", at, "chat", 1)], due)) for at in (1, 7, 8, 9)],
                         [[("long", 0), ("talk", 9), ("job", 10)]] * 2 + [[("long", 0), ("job", 9), ("talk", 12)]] * 2,
                         "a batch job that comes at second 0 is due at second 8: a chat request that comes at second 7 goes before it, and one that comes at second 8 is due with it and stands behind it, since the job came first")
        self.assertEqual([pairs(served([r("long", 0, "chat", 9), r("e", 1, "embed", 2), r("job", 1, "batch", 3), r("talk", 5, "chat", 1), r("more", 6, "chat", 1)], due)),
                          pairs(served([r("a", 0, "batch", 30), r("b", 1, "embed", 1), r("c", 6, "chat", 1), r("d", 10, "chat", 1), r("e", 30, "chat", 1)], due)), pairs(served([r("x", 0, "batch", 3), r("y", 0, "chat", 1)], due))],
                         [[("long", 0), ("e", 9), ("talk", 11), ("more", 12), ("job", 13)], [("a", 0), ("b", 30), ("c", 31), ("d", 32), ("e", 33)], [("y", 0), ("x", 1)]],
                         "an embedding job that comes at second 1 and a chat request that comes at second 5 are due together, and the one that came first goes first")

    def test_served_lets_an_idle_slot_wait_for_the_next_request(self):
        self.assertEqual([served([], due), served([], level), served([r("a", 0, "chat", 3)], due), served([r("late", 5, "batch", 1)], due), served([r("late", 5, "batch", 1)], level),
                          pairs(served([r("a", 0, "chat", 1), r("b", 4, "batch", 2), r("c", 5, "chat", 1), r("d", 9, "embed", 1)], due)), pairs(served([r("a", 0, "chat", 1), r("b", 4, "batch", 2), r("c", 5, "chat", 1), r("d", 9, "embed", 1)], level)),
                          pairs(served([r("a", 0, "chat", 0), r("b", 0, "batch", 0), r("c", 0, "chat", 2)], due)), pairs(served([r("a", 0.5, "batch", 1.5), r("b", 1.25, "chat", 0.5), r("c", 1.75, "embed", 0.25)], due)),
                          pairs(served([r("a", -3, "batch", 2), r("b", -1, "chat", 1)], due)), type(served([r("a", 0, "chat", 3)], due)["a"])],
                         [{}, {}, {"a": 0}, {"late": 5}, {"late": 5}, [("a", 0), ("b", 4), ("c", 6), ("d", 9)], [("a", 0), ("b", 4), ("c", 6), ("d", 9)], [("a", 0), ("c", 0), ("b", 2)], [("a", 0.5), ("b", 2.0), ("c", 2.5)], [("b", 0), ("a", 1)], int],
                         "a batch job that comes to an idle slot starts at once, whatever its kind; a request with no work starts and ends in one moment; and the clock starts at second 0, so that a request from before it waits until then")

    def test_served_refuses_requests_out_of_order_and_two_with_one_id(self):
        for key in (due, level):
            for requests, message in (([r("a", 3, "chat", 1), r("b", 2, "chat", 1)], "b comes before a and stands behind it"), ([r("a", 0, "chat", 1), r("b", 2, "chat", 1), r("c", 1, "batch", 1)], "c comes before b and stands behind it"),
                                      ([r("a", 0, "chat", 1), r("a", 1, "batch", 1)], "two requests have the id a"), ([r("a", 0, "chat", 4), r("b", 1, "batch", 1), r("b", 2, "chat", 1), r("c", 3, "chat", 1)], "two requests have the id b"),
                                      ([r("a", 5, "chat", 1), r("a", 2, "chat", 1)], "a comes before a and stands behind it")):
                with self.assertRaises(ValueError) as caught:
                    served(requests, key)
                self.assertEqual(str(caught.exception), message, requests)
            for requests, missing in (([r("a", 0, "voice", 1)], "voice"), ([r("a", 0, "chat", 1), r("b", 5, "voice", 1)], "voice"), ([r("a", 0, "chat", 1), r("b", 0, "Chat", 1)], "Chat"), ([{"id": "a", "kind": "chat", "work": 1}], "at"),
                                      ([{"id": "a", "at": 0, "work": 1}], "kind"), ([{"id": "a", "at": 0, "kind": "chat"}], "work"), ([{"at": 0, "kind": "chat", "work": 1}], "id"), ([r("a", 0, "chat", 1), {"id": "b", "kind": "chat", "work": 1}], "at"),
                                      ([r("a", 5, "chat", 1), {"id": "b", "kind": "chat", "work": 1}, r("c", 9, "chat", 1), r("d", 3, "chat", 1)], "at")):
                with self.assertRaises(KeyError) as caught:
                    served(requests, key)
                self.assertEqual(caught.exception.args, (missing,), requests)
        self.assertEqual([served([r("a", 2, "chat", 1), r("b", 2, "chat", 1)], due), pairs(served([r("z", 0, "chat", 1), r("a", 0, "chat", 1)], level)), pairs(served([r("z", 0, "embed", 1), r("a", 0, "embed", 1), r("m", 0, "chat", 1)], due))],
                         [{"a": 2, "b": 3}, [("z", 0), ("a", 1)], [("m", 0), ("z", 1), ("a", 2)]], "two requests that come in one second are in order, and between equal keys the one that stands first in the list goes first, whatever its id")

    def test_served_is_what_a_second_calculation_gives(self):
        differ = 0
        for requests in lists(1641, 120):
            for key in (level, due):
                self.assertEqual(pairs(served(requests, key)), pairs(slowly(requests, lambda request, clock: key(request))), requests)
            differ += list(served(requests, level)) != list(served(requests, due))
        self.assertGreaterEqual(differ, 50, "the two keys give another order for at least half of the seeded lists")

    def test_the_slot_is_never_idle_while_a_request_waits_and_both_ways_end_together(self):
        for requests in lists(1642, 80) + [REQUESTS]:
            ends = []
            for key in (level, due):
                starts = served(requests, key)
                self.assertEqual(sorted(starts), sorted(request["id"] for request in requests))
                left = {request["id"]: request for request in requests}
                clock = 0
                for name, start in starts.items():
                    self.assertEqual(start, max(clock, min(request["at"] for request in left.values())), (name, requests))
                    self.assertGreaterEqual(start, left[name]["at"])
                    clock = start + left.pop(name)["work"]
                ends.append(clock)
            self.assertEqual(ends[0], ends[1], requests)

    def test_longest_is_the_longest_wait_of_one_kind(self):
        old, new = served(REQUESTS, level), served(REQUESTS, due)
        self.assertEqual([[longest(REQUESTS, starts, kind) for kind in LEVEL] for starts in (old, new)] + [longest(REQUESTS, old, "voice"), longest([], {}, "chat"), longest([r("a", 2, "chat", 1), r("b", 3, "chat", 1)], {"a": 9, "b": 4}, "chat"),
                                                                                                        longest([r("a", 2, "chat", 1), r("b", 3, "chat", 1)], {"a": 3, "b": 9}, "chat"), longest([r("a", 2, "chat", 1)], {"a": 2, "other": 50}, "chat")],
                         [[0, 13, 17], [6, 5, 11], 0, 0, 7, 6, 0], "as shipped the longest waits are 0, 13 and 17 seconds for chat, embedding and batch; with the rule they are 6, 5 and 11")
        with self.assertRaises(KeyError):
            longest([r("a", 2, "chat", 1)], {}, "chat")

    def test_what_comes_after_the_due_time_of_a_request_cannot_hold_it_up(self):
        more = list(REQUESTS)
        for number in range(9, 17):
            more.append({"id": f"c{number}", "at": 2 * number - 2, "kind": "chat", "work": 2})
        self.assertEqual([len(more), len(REQUESTS), more[-1], served(more, level)["b1"] - 1, served(more, due)["b1"] - 1, served(more, level)["e1"] - 3, served(more, due)["e1"] - 3, longest(more, served(more, level), "batch"), longest(more, served(more, due), "batch"),
                          longest(more, served(more, due), "chat")],
                         [18, 10, {"id": "c16", "at": 30, "kind": "chat", "work": 2}, 33, 11, 29, 5, 33, 11, 6],
                         "with eight more chat requests the slot is busy with chat until second 32: as shipped the embedding job waits 29 seconds and the batch job 33, and with the rule they wait 5 and 11 as before")
        self.assertIn("    for number in range(9, 17):\n        more.append({\"id\": f\"c{number}\", \"at\": 2 * number - 2, \"kind\": \"chat\", \"work\": 2})\n", (PACKAGE / "solution.py").read_text(encoding="utf-8"))
        held, looked = 0, 0
        for requests in lists(1643, 150):
            new, old = served(requests, due), served(requests, level)
            for place, request in enumerate(requests):
                early = [other for index, other in enumerate(requests) if index <= place or other["at"] <= due(request)]
                if len(early) == len(requests):
                    continue
                looked += 1
                self.assertEqual(served(early, due)[request["id"]], new[request["id"]], (request, requests))
                held += served(early, level)[request["id"]] != old[request["id"]]
        self.assertGreaterEqual(looked, 700)
        self.assertGreaterEqual(held, 80, "as shipped, what comes after the due time of a request does hold it up")

    def test_a_patience_of_nothing_is_the_order_of_arrival_and_a_long_one_the_shipped_order(self):
        for requests in lists(1644, 60) + [REQUESTS]:
            with mock.patch.dict(PATIENCE, {"chat": 0, "embed": 0, "batch": 0}):
                self.assertEqual(list(served(requests, due)), [request["id"] for request in requests])
            with mock.patch.dict(PATIENCE, {"chat": 0, "embed": 1000, "batch": 2000}):
                self.assertEqual(pairs(served(requests, due)), pairs(served(requests, level)))
        self.assertEqual(PATIENCE, {"chat": 0, "embed": 4, "batch": 8})

    def test_inputs_are_not_modified(self):
        before = [dict(request) for request in REQUESTS]
        tables = [dict(LEVEL), dict(PATIENCE)]
        for key in (level, due):
            longest(REQUESTS, served(REQUESTS, key), "batch")
        self.assertEqual([REQUESTS, [LEVEL, PATIENCE], served(REQUESTS, due) is not served(REQUESTS, due)], [before, tables, True])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format(9))

    def test_starter_as_shipped_looks_at_the_kind_alone(self):
        shipped = starter.served(starter.REQUESTS, starter.due)
        own = [request for request in starter.REQUESTS if "patience" in request]
        self.assertEqual([pairs(shipped), [starter.due(request) for request in starter.REQUESTS], own, [[request["id"], request["at"], request["kind"], request["work"]] for request in starter.REQUESTS], starter.PATIENCE, shipped["b1"] - 1, shipped["c4"] - 6],
                         [pairs(NEW), [due(request) for request in REQUESTS], [r("b1", 1, "batch", 4, 2), r("c4", 6, "chat", 2, 20)], [[request["id"], request["at"], request["kind"], request["work"]] for request in REQUESTS], PATIENCE, 11, 0],
                         "the practice file has the ten requests of the worked example, two of them with a patience of their own; as shipped that is not looked at, so the batch job waits 11 seconds as before and the chat request c4 does not wait")

    def test_starter_check_catches_a_version_that_does_not_put_the_own_patience_in_place_of_the_other(self):
        for body, value in (('    return request["at"] + PATIENCE[request["kind"]] + request.get("patience", 0)', 11), ('    return request.get("patience", request["at"] + PATIENCE[request["kind"]])', 2),
                            ('    return request["at"] + max(request.get("patience", 0), PATIENCE[request["kind"]])', 9)):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format(value)])

    def test_starter_check_catches_a_version_that_takes_a_patience_of_nothing_for_none(self):
        result = run_source_alone(edited('    return request["at"] + (request.get("patience") or PATIENCE[request["kind"]])'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format(13)])

    def test_starter_check_catches_a_version_that_takes_the_shorter_of_the_two(self):
        result = run_source_alone(edited('    kind = PATIENCE[request["kind"]]\n    return request["at"] + min(request.get("patience", kind), kind)'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format(4)])

    def test_starter_check_catches_a_version_that_wants_a_patience_on_every_request(self):
        result = run_source_alone(edited('    return request["at"] + request["patience"]'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH])
        result = run_source_alone(edited('    return request["at"] + request.get("patience", 0)'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIFTH.format(3)])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        asked = '    if "patience" in request:\n        return request["at"] + request["patience"]\n    return request["at"] + PATIENCE[request["kind"]]'
        caught = '    try:\n        patience = request["patience"]\n    except KeyError:\n        patience = PATIENCE[request["kind"]]\n    return patience + request["at"]'
        for source in (edited(asked), edited(caught)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["the batch job b1 waits 3 s and the chat request c4 14 s", "OK"])
        self.assertIn("Expected:   the batch job b1 waits 3 s and the chat request c4 14 s\n", STUB)

    def test_answer_puts_a_patience_on_the_request_in_place_of_that_of_its_kind(self):
        answer = practice_answer.due
        self.assertEqual([answer(r("x", 1, "batch", 1, 2)), answer(r("x", 5, "batch", 1, 0)), answer(r("x", 4, "chat", 1, 20)), answer(r("x", 3, "embed", 1)), answer(r("x", 3, "chat", 1)), answer(r("x", 2, "batch", 1)), answer(r("x", 2, "embed", 1, 1.5)),
                          answer(r("x", 2, "embed", 1, -1)), [answer(request) for request in practice_answer.REQUESTS]],
                         [3, 5, 24, 7, 3, 10, 3.5, 1, [0, 3, 2, 7, 4, 26, 8, 10, 12, 14]], "the batch job b1 is due at second 3 and the chat request c4 at second 26; every other request is due as in the worked example")
        with self.assertRaises(KeyError) as caught:
            answer(r("x", 0, "voice", 1, 3))
        self.assertEqual(caught.exception.args, ("voice",), "get works out its second value before it looks, so a kind without a patience is an error also for a request that has its own")
        answered = practice_answer.served(practice_answer.REQUESTS, answer)
        self.assertEqual([pairs(answered), [answered[request["id"]] - request["at"] for request in practice_answer.REQUESTS]],
                         [[("c1", 0), ("c2", 2), ("b1", 4), ("c3", 8), ("e1", 10), ("c5", 12), ("c6", 14), ("c7", 16), ("c8", 18), ("c4", 20)], [0, 3, 0, 7, 4, 14, 4, 4, 4, 4]],
                         "at second 4 the batch job is due before c3, which has just come, and it goes first; the chat request c4 is due at second 26 and goes last, at second 20")

    def test_the_practice_files_serve_as_the_worked_example_does(self):
        def told(function, requests, key):
            try:
                return pairs(function(requests, key))
            except (ValueError, KeyError, IndexError) as error:
                return [type(error).__name__, error.args]
        by_hand = [[], [r("late", 5, "batch", 1)], [r("z", 0, "chat", 1), r("a", 0, "chat", 1)], [r("long", 0, "chat", 9), r("job", 0, "batch", 3), r("talk", 8, "chat", 1)], [r("a", 0, "chat", 1), r("b", 4, "batch", 2), r("c", 5, "chat", 1), r("d", 9, "embed", 1)],
                   [r("a", -3, "batch", 2), r("b", -1, "chat", 1)], [r("a", 0, "chat", 0), r("b", 0, "batch", 0), r("c", 0, "chat", 2)], [r("a", 3, "chat", 1), r("b", 2, "chat", 1)], [r("a", 2, "chat", 1), r("b", 2, "chat", 1)], [r("a", 0, "chat", 1), r("a", 1, "batch", 1)],
                   [r("a", 0, "voice", 1)], [{"id": "a", "at": 0, "kind": "chat"}], [r("a", 0, "chat", 3), r("b", 1, "chat", 1)], REQUESTS]
        compared = 0
        for module in (starter, practice_answer):
            for requests in by_hand + lists(1645, 60):
                for key in (level, due):
                    self.assertEqual(told(module.served, requests, key), told(served, requests, key), requests)
                    compared += 1
        self.assertEqual([compared, told(starter.served, by_hand[7], due), told(practice_answer.served, by_hand[9], level), told(starter.served, by_hand[11], due)],
                         [296, ["ValueError", ("b comes before a and stands behind it",)], ["ValueError", ("two requests have the id a",)], ["KeyError", ("work",)]], "the served of both practice files gives the starts and the errors of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def due(request):")
        stub_tail = stub_rest.split('if __name__ == "__main__":')[1]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.split('if __name__ == "__main__":')[1], stub_tail)
        self.assertEqual([region.count("def "), starter.REQUESTS, starter.PATIENCE, starter.served.__doc__], [1, practice_answer.REQUESTS, practice_answer.PATIENCE, served.__doc__])


if __name__ == "__main__":
    unittest.main()
