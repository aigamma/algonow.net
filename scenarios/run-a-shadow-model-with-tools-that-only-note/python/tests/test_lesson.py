"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the eight tickets of the lesson and on small inputs made for one
purpose each. The same functions on six thousand seeded tickets are
measured in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, loaded, run_alone, run_source_alone
from trace_support import derive_trace
from shadow_run import practice_answer, solution, starter
from shadow_run.solution import LEDGER, ORDERS, READS, TICKETS, TOOLS, answer, candidate, live, money, run, serve, total, wrongly

REFUND = ("refund", {"order": "A1", "cents": 1500})
LIVE_PAID = [("A1", 1500), ("A3", 900), ("A6", 12900), ("A8", 1500)]
STUB = starter.__doc__ and (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = "        answers[order] = answer(order, cents, live)\n        answer(order, cents, candidate, notes)\n"


def edited(body):
    """The starter with another body of the loop of serve."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, body)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_tickets_that_the_two_models_answer_in_every_way(self):
        both = [order for order, cents in TICKETS if live(order, cents, ORDERS[order]) and candidate(order, cents, ORDERS[order])]
        only_live = [order for order, cents in TICKETS if live(order, cents, ORDERS[order]) and not candidate(order, cents, ORDERS[order])]
        only_candidate = [order for order, cents in TICKETS if not live(order, cents, ORDERS[order]) and candidate(order, cents, ORDERS[order])]
        self.assertEqual([len(TICKETS), sorted(ORDERS), [order for order, cents in TICKETS], both, only_live, only_candidate, LEDGER, sorted(TOOLS), READS, TOOLS["look_up"]("A2"), all(isinstance(cents, int) for order, cents in TICKETS)],
                         [8, ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"], ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"], ["A1", "A3", "A8"], ["A6"], ["A2", "A7"], [], ["look_up", "refund"], {"look_up"}, 40, True],
                         "eight tickets for eight orders: three that both models refund, one that the live model alone refunds, two that the candidate alone refunds, and two that neither does; nothing is paid before the file runs")

    def test_the_python_constructs_do_what_the_page_says(self):
        def tool(order, cents):
            return f"{order}:{cents}"

        table = {"tool": tool}
        notes = []
        counts = {}
        for word in ["a", "b", "a"]:
            counts[word] = counts.get(word, 0) + 1
        self.assertEqual([table["tool"](**{"order": "A1", "cents": 5}), table["tool"](**{"cents": 5, "order": "A1"}), notes is not None, bool(notes), None is not None, "refund" not in {"look_up"}, "look_up" not in {"look_up"},
                          {"A1": 1, "A2": 2}.keys() - {"A1"}, {"A1", "A6"} - {"A1": 1}.keys(), ", ".join(sorted({"b", "a"})), f"{32500 / 100:.2f}", f"{5 / 100:.2f}", counts, list(reversed(sorted(counts)))],
                         ["A1:5", "A1:5", True, False, False, True, False, {"A2"}, {"A6"}, "a, b", "325.00", "0.05", {"a": 2, "b": 1}, ["b", "a"]],
                         "** hands a dictionary to a function as named arguments, in any order; an empty list is not None, though it counts as false; the keys of a dictionary take part in set arithmetic")
        with self.assertRaises(TypeError):
            table["tool"](**{"order": "A1"})

    def test_run_runs_every_tool_in_a_live_run_and_only_the_reads_in_a_shadow_run(self):
        with loaded(solution) as counts:
            notes = []
            arguments = {"order": "A2", "cents": 4200}
            self.assertEqual([run("look_up", {"order": "A2"}), run("look_up", {"order": "A2"}, notes), counts["lookups"], list(notes), run("refund", arguments, notes), list(notes), list(LEDGER), notes[0][1] is arguments],
                             [40, 40, 2, [], "noted", [("refund", {"order": "A2", "cents": 4200})], [], True], "a read runs in a shadow run too; a tool that acts is written down, with its arguments as they came, and nothing is paid")
            self.assertEqual([run("refund", arguments), run("refund", arguments, None), list(LEDGER), list(notes)], ["paid", "paid", [("A2", 4200), ("A2", 4200)], [("refund", {"order": "A2", "cents": 4200})]],
                             "with no list for notes the tool runs: that is a live run")
            empty = []
            self.assertEqual([run("refund", {"order": "A9", "cents": 1}, empty), empty, len(LEDGER)], ["noted", [("refund", {"order": "A9", "cents": 1})], 2], "an empty list is a list for notes: the first call of a shadow run is written down as well")
            self.assertEqual([run("send_mail", {"to": "x"}, empty), run("delete_order", {}, empty), len(empty), len(LEDGER)], ["noted", "noted", 3, 2], "a tool that is not on the list of reads is written down, whatever its name: also one that does not exist")
            with self.assertRaises(KeyError):
                run("send_mail", {"to": "x"})
            with self.assertRaises(KeyError):
                run("look_up", {"order": "B9"}, empty)
            with self.assertRaises(TypeError):
                run("refund", {"order": "A1"})

    def test_answer_looks_the_order_up_asks_the_model_and_runs_its_calls(self):
        seen = []

        def model(order, cents, days):
            seen.append((order, cents, days))
            return [("refund", {"order": order, "cents": cents}), ("refund", {"order": order, "cents": 1})]

        with loaded(solution) as counts:
            notes = []
            self.assertEqual([answer("A2", 4200, model), seen, LEDGER, counts["lookups"]], [[("refund", {"order": "A2", "cents": 4200}), ("refund", {"order": "A2", "cents": 1})], [("A2", 4200, 40)], [("A2", 4200), ("A2", 1)], 1],
                             "a live answer: the days of the order go to the model, and every call that it makes is run, in order")
            self.assertEqual([answer("A7", 5200, model, notes), notes, len(LEDGER), counts["lookups"], seen[-1]], [[("refund", {"order": "A7", "cents": 5200}), ("refund", {"order": "A7", "cents": 1})],
                             [("refund", {"order": "A7", "cents": 5200}), ("refund", {"order": "A7", "cents": 1})], 2, 2, ("A7", 5200, 44)], "a shadow answer: the look-up runs, the model sees the same days, and its calls are written down and not run")
            self.assertEqual([answer("A5", 3900, live), answer("A5", 3900, candidate, notes), len(LEDGER), len(notes)], [[], [], 2, 2], "a model that makes no call changes nothing")
            with self.assertRaises(KeyError):
                answer("B9", 500, live)

    def test_as_shipped_the_shadow_pays_five_refunds_that_no_customer_was_answered_with(self):
        with loaded(solution):
            by_live = serve(TICKETS, None)
            paid = list(LEDGER)
            twice, unasked = wrongly(paid, by_live)
            self.assertEqual([by_live, paid, len(paid), total(paid), twice, unasked, total(paid) - total(LIVE_PAID)],
                             [{"A1", "A3", "A6", "A8"}, [("A1", 1500), ("A1", 1500), ("A2", 4200), ("A3", 900), ("A3", 900), ("A6", 12900), ("A7", 5200), ("A8", 1500), ("A8", 1500)], 9, 30100,
                              ["A1", "A3", "A8"], ["A2", "A7"], 13300])

    def test_with_the_rule_only_the_live_model_pays_and_the_notes_say_what_the_candidate_would_do(self):
        with loaded(solution) as counts:
            notes = []
            by_live = serve(TICKETS, notes)
            would = {arguments["order"]: arguments["cents"] for name, arguments in notes}
            self.assertEqual([by_live, list(LEDGER), total(LEDGER), [name for name, arguments in notes], would, sorted(would.keys() - by_live), sorted(by_live - would.keys()), counts["lookups"], wrongly(LEDGER, by_live)],
                             [{"A1", "A3", "A6", "A8"}, LIVE_PAID, 16800, ["refund"] * 5, {"A1": 1500, "A2": 4200, "A3": 900, "A7": 5200, "A8": 1500}, ["A2", "A7"], ["A6"], 16, ([], [])],
                             "four refunds, all by the live model; five notes; the candidate would refund two orders more and one fewer; and the look-ups of the shadow, which are reads, were run: sixteen in all")
            self.assertEqual([serve([], notes), serve([("A5", 3900)], notes), len(notes), len(LEDGER)], [set(), set(), 5, 4])

    def test_the_two_stand_in_models_refund_within_30_and_45_days_and_the_candidate_leaves_large_sums(self):
        self.assertEqual([live("o", 1, 30), live("o", 1, 31), live("o", 999999, 1), candidate("o", 1, 45), candidate("o", 1, 46), candidate("o", 10000, 1), candidate("o", 10001, 1), candidate("o", 10001, 99), live("o", 5, 0)],
                         [[("refund", {"order": "o", "cents": 1})], [], [("refund", {"order": "o", "cents": 999999})], [("refund", {"order": "o", "cents": 1})], [], [("refund", {"order": "o", "cents": 10000})], [], [],
                          [("refund", {"order": "o", "cents": 5})]])

    def test_wrongly_names_the_orders_paid_twice_and_the_orders_paid_unasked(self):
        self.assertEqual([wrongly([], set()), wrongly([("b", 1), ("a", 2), ("b", 1), ("c", 5)], {"a", "b"}), wrongly([("b", 1), ("b", 1), ("b", 1)], {"b"}), wrongly([("z", 1), ("z", 1)], set()), wrongly([("a", 1)], {"a", "q"}),
                          wrongly([("b", 3), ("a", 3), ("b", 3), ("a", 3), ("d", 1), ("c", 1)], {"a", "b"}), total([]), total([("a", 5), ("a", 5), ("b", 1)]), money(0), money(5), money(32500), money(-250), money(100)],
                         [([], []), (["b"], ["c"]), (["b"], []), ([], ["z"]), ([], []), (["a", "b"], ["c", "d"]), 0, 11, "0.00", "0.05", "325.00", "-2.50", "1.00"],
                         "an order that the live model refunded and that was paid more than once is paid twice, however often; an order that it did not refund is unasked, also when it was paid twice; both lists are in order")
        rng = random.Random(1521)
        for round_ in range(300):
            payments = [(rng.choice("abcdef"), rng.randrange(1, 9)) for _ in range(rng.randrange(0, 12))]
            refunded = {order for order in "abcdef" if rng.random() < 0.5}
            twice, unasked = wrongly(payments, refunded)
            paid = [order for order, cents in payments]
            self.assertEqual([twice, unasked, total(payments)], [sorted(order for order in set(paid) if order in refunded and paid.count(order) > 1), sorted(order for order in set(paid) if order not in refunded), sum(cents for order, cents in payments)], round_)

    def test_inputs_are_not_modified(self):
        tickets, orders, tools, reads = copy.deepcopy(TICKETS), dict(ORDERS), dict(TOOLS), set(READS)
        payments = [("b", 1), ("a", 2), ("b", 1)]
        refunded = {"a"}
        with loaded(solution):
            serve(TICKETS, None)
            serve(TICKETS, [])
            wrongly(payments, refunded)
            total(payments)
            self.assertEqual([TICKETS, ORDERS, READS, payments, refunded], [tickets, orders, reads, [("b", 1), ("a", 2), ("b", 1)], {"a"}])
        self.assertEqual([TOOLS, LEDGER], [tools, []], "the tools and the ledger of the module are as they were before the test")


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: an error of the candidate went to the customer, TimeoutError; nothing that goes wrong in a shadow run may end a ticket\n")

    def test_starter_check_catches_a_version_that_catches_only_the_error_it_has_seen(self):
        result = run_source_alone(edited("        answers[order] = answer(order, cents, live)\n        try:\n            answer(order, cents, candidate, notes)\n        except TimeoutError as error:\n"
                                         "            failures.append((order, type(error).__name__))\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: an error of the candidate went to the customer, ValueError; nothing that goes wrong in a shadow run may end a ticket\n"])

    def test_starter_check_catches_a_version_with_one_try_around_the_whole_loop(self):
        source = STUB.replace("    answers = {}\n    for order, cents in tickets:\n" + SHIPPED_BODY + "    return answers\n",
                              "    answers = {}\n    try:\n        for order, cents in tickets:\n            answers[order] = answer(order, cents, live)\n            answer(order, cents, candidate, notes)\n"
                              "    except Exception as error:\n        failures.append((order, type(error).__name__))\n    return answers\n")
        self.assertNotEqual(source, STUB)
        result = run_source_alone(source)
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: 2 of 8 tickets were answered; the tickets after a failure of the shadow are served like any other\n"])

    def test_starter_check_catches_a_version_that_leaves_the_notes_out_of_the_shadow_run(self):
        result = run_source_alone(edited("        answers[order] = answer(order, cents, live)\n        try:\n            answer(order, cents, candidate)\n        except Exception as error:\n"
                                         "            failures.append((order, type(error).__name__))\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: 7 refunds were paid, and the live model made 4; the shadow run still comes with the list for its notes\n"])

    def test_starter_check_catches_a_version_that_fails_in_silence(self):
        result = run_source_alone(edited("        answers[order] = answer(order, cents, live)\n        try:\n            answer(order, cents, candidate, notes)\n        except Exception:\n            pass\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the candidate failed on 2 tickets, and 0 of the failures are written down with the order and the name of the error; a shadow that fails in silence looks like one that agrees\n"])
        worded = run_source_alone(edited("        answers[order] = answer(order, cents, live)\n        try:\n            answer(order, cents, candidate, notes)\n        except Exception as error:\n            failures.append((order, str(error)))\n"))
        self.assertEqual([worded.returncode, worded.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the candidate failed on 2 tickets, and 2 of the failures are written down with the order and the name of the error; a shadow that fails in silence looks like one that agrees\n"],
                         "the words of an error where its name is asked for: both failures are there, and they are not what was asked")

    def test_starter_check_catches_a_version_that_catches_the_errors_of_the_live_model_as_well(self):
        result = run_source_alone(edited("        try:\n            answers[order] = answer(order, cents, live)\n            answer(order, cents, candidate, notes)\n        except Exception as error:\n"
                                         "            failures.append((order, type(error).__name__))\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: an error of the live model was caught as well, so a customer got no answer and nobody heard of it; only the shadow run stands in the try\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in ("        answers[order] = answer(order, cents, live)\n        try:\n            answer(order, cents, candidate, notes)\n        except (TimeoutError, ValueError) as error:\n"
                     "            failures.append((order, type(error).__name__))\n",
                     "        answers[order] = answer(order, cents, live)\n        try:\n            answer(order, cents, candidate, notes)\n        except BaseException as error:\n"
                     "            failures += [(order, error.__class__.__name__)]\n            continue\n",
                     "        calls = answer(order, cents, live)\n        answers[order] = calls\n        try:\n            shadow = answer(order, cents, candidate, notes)\n        except Exception as error:\n"
                     "            name = type(error).__name__\n            failures.append((order, name))\n        else:\n            shadow = None\n"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], body)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_serves_every_ticket_and_writes_down_what_went_wrong_in_the_shadow(self):
        with loaded(practice_answer):
            notes, failures = [], []
            answers = practice_answer.serve(practice_answer.TICKETS, notes, failures)
            self.assertEqual([sorted(answers), {order: bool(calls) for order, calls in answers.items()}, list(practice_answer.LEDGER), failures, [arguments["order"] for name, arguments in notes]],
                             [["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"], {"A1": True, "A2": False, "A3": True, "A4": False, "A5": False, "A6": True, "A7": False, "A8": True}, LIVE_PAID,
                              [("A2", "TimeoutError"), ("A7", "ValueError")], ["A1", "A3", "A8"]],
                             "eight tickets answered by the live model, four refunds paid, two failures of the candidate written down, and three notes of the tickets on which it did not fail")
            with self.assertRaises(KeyError):
                practice_answer.serve([("B9", 500)], [], [])
            self.assertEqual([practice_answer.serve([], [], []), len(practice_answer.LEDGER)], [{}, 4])
        with loaded(starter):
            notes, failures = [], []
            with self.assertRaises(TimeoutError):
                starter.serve(starter.TICKETS, notes, failures)
            self.assertEqual([list(starter.LEDGER), failures, len(notes)], [[("A1", 1500)], [], 1], "as the starter ships, the error at the second ticket ends the run: one refund was paid, and six tickets were never looked at")
        self.assertEqual([practice_answer.candidate("A1", 1500, 12), practice_answer.candidate("A7", 5200, 44), practice_answer.candidate("A6", 12900, 25), practice_answer.candidate("o", 1, 46), practice_answer.candidate("o", 1, 45)],
                         [[("refund", {"order": "A1", "cents": 1500})], [("refund",)], [], [], [("refund", {"order": "o", "cents": 1})]])
        with self.assertRaises(TimeoutError):
            practice_answer.candidate("A2", 4200, 40)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def serve("), STUB.index('if __name__ == "__main__":')
        self.assertEqual(answer_text[answer_text.index("import sys"):begin], STUB[STUB.index("import sys"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        for name in ("look_up", "refund", "live", "run", "answer"):
            shared = STUB[STUB.index(f"def {name}("):STUB.index("\n\n\n", STUB.index(f"def {name}("))]
            lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
            self.assertIn(shared, lesson, f"{name} is the function of the worked example, unchanged")


class Fixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual([data["orders"], [tuple(ticket) for ticket in data["tickets"]], [tuple(ticket) for ticket in data["tickets"]], data["orders"]], [ORDERS, TICKETS, starter.TICKETS, practice_answer.ORDERS])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([len(trace["tickets"]), len(trace["shipped"]["ledger"]), trace["shipped"]["cents"], trace["shipped"]["twice"], trace["shipped"]["unasked"], len(trace["rule"]["ledger"]), trace["rule"]["cents"], len(trace["rule"]["notes"]),
                          trace["rule"]["more"], trace["rule"]["extra"], trace["rule"]["fewer"], trace["shipped"]["lookups"], trace["rule"]["lookups"], trace["practice"]["shipped"], trace["practice"]["answer"]["failures"],
                          trace["practice"]["answer"]["answered"], trace["practice"]["answer"]["paid"], trace["practice"]["answer"]["noted"], LEDGER, practice_answer.LEDGER, starter.LEDGER],
                         [8, 9, 30100, ["A1", "A3", "A8"], ["A2", "A7"], 4, 16800, 5, ["A2", "A7"], 9400, ["A6"], 16, 16,
                          {"error": "TimeoutError", "answered": ["A1", "A2"], "paid": 1, "noted": 1, "failures": []}, [["A2", "TimeoutError"], ["A7", "ValueError"]],
                          ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"], 4, 3, [], [], []])


if __name__ == "__main__":
    unittest.main()
