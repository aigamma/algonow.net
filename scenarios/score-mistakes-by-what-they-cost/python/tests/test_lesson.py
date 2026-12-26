"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every table is compared with
one made another way, from a full grid of the queues, and every cost with one
added up ticket by ticket (lesson_support.py). The seeded property checks and
the measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, confusion_another_way, cost_another_way, expected, run_alone, run_source_alone
from mistake_cost import practice_answer, starter
from mistake_cost.solution import COST, MODELS, QUEUES, TRUTH, by_accuracy, by_cost, confusion, right, total_cost

A = MODELS["A"]
B = MODELS["B"]
TABLE_A = {("outage", "outage"): 4, ("outage", "question"): 2, ("billing", "billing"): 6, ("question", "question"): 8}
TABLE_B = {("outage", "outage"): 6, ("billing", "billing"): 5, ("billing", "question"): 1, ("question", "outage"): 2, ("question", "question"): 6}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_two_models_and_six_costs(self):
        self.assertEqual([QUEUES, len(TRUTH), [TRUTH.count(queue) for queue in QUEUES], list(MODELS), [len(chosen) for chosen in MODELS.values()]], [["outage", "billing", "question"], 20, [6, 6, 8], ["A", "B"], [20, 20]])
        self.assertEqual(sorted(COST), sorted((true, queue) for true in QUEUES for queue in QUEUES if true != queue), "a cost for every kind of mistake, and none for a right answer")
        self.assertEqual(COST, {("outage", "billing"): 60, ("outage", "question"): 60, ("billing", "outage"): 15, ("billing", "question"): 10, ("question", "outage"): 15, ("question", "billing"): 5})
        self.assertTrue(all(queue in QUEUES for chosen in MODELS.values() for queue in chosen))

    def test_a_tuple_is_a_key_and_zip_makes_the_pairs(self):
        counts = {}
        for pair in zip(["outage", "question", "outage"], ["question", "question", "question"]):
            counts[pair] = counts.get(pair, 0) + 1
        seen = []
        for (true, queue), count in counts.items():
            seen.append(f"{true} as {queue}: {count}")
        scores = {"A": 18, "B": 17, "C": 18}
        self.assertEqual([counts, counts[("outage", "question")], counts.get(("billing", "billing"), 0), seen, max(scores, key=lambda name: scores[name]), min(scores, key=lambda name: scores[name]), ("a", "b") == ("a", "b"), ("a", "b") == ("b", "a")],
                         [{("outage", "question"): 2, ("question", "question"): 1}, 2, 0, ["outage as question: 2", "question as question: 1"], "A", "B", True, False],
                         "a pair is a key like any other, and max over a dictionary gives the first name with the highest score")
        self.assertEqual([f"{18 / 20:.0%}", f"{'outage':<10}|", (f"{4:<10}" + f"{0:<10}").rstrip()], ["90%", "outage    |", "4         0"])
        with self.assertRaises(KeyError):
            {("outage", "question"): 60}[("question", "outage")]

    def test_right_counts_the_tickets_in_their_own_queue(self):
        self.assertEqual([right(TRUTH, A), right(TRUTH, B), right(TRUTH, TRUTH), right([], []), right(["outage"], ["billing"])], [18, 17, 20, 0, 0])
        self.assertEqual([number + 1 for number, (true, queue) in enumerate(zip(TRUTH, A)) if true != queue], [5, 17], "model A is wrong for the fifth and the seventeenth ticket")
        self.assertEqual([number + 1 for number, (true, queue) in enumerate(zip(TRUTH, B)) if true != queue], [4, 9, 16])

    def test_confusion_counts_every_pair_of_a_true_and_a_chosen_queue(self):
        self.assertEqual([confusion(TRUTH, A), confusion(TRUTH, B)], [TABLE_A, TABLE_B])
        for chosen in (A, B, TRUTH, list(reversed(TRUTH))):
            counts = confusion(TRUTH, chosen)
            grid = confusion_another_way(TRUTH, chosen, QUEUES)
            self.assertEqual([{pair: count for pair, count in grid.items() if count > 0}, sum(counts.values())], [counts, 20], "every ticket is in the table once, and a pair that never occurs is not in it")
            for queue in QUEUES:
                self.assertEqual(sum(count for (true, other), count in counts.items() if true == queue), TRUTH.count(queue), "a row of the table adds up to the tickets of that true queue")
                self.assertEqual(sum(count for (true, other), count in counts.items() if other == queue), chosen.count(queue), "and a column to the tickets that were given that queue")
        self.assertEqual([confusion([], []), confusion(["outage"], ["outage"])], [{}, {("outage", "outage"): 1}])

    def test_total_cost_is_the_count_times_the_cost_for_every_kind_of_mistake(self):
        self.assertEqual([total_cost(TABLE_A, COST), total_cost(TABLE_B, COST), total_cost(confusion(TRUTH, TRUTH), COST), total_cost({}, COST)], [120, 40, 0, 0], "2 times 60, and 2 times 15 plus 10")
        for chosen in (A, B, list(reversed(TRUTH)), ["question"] * 20, ["outage"] * 20):
            self.assertEqual(total_cost(confusion(TRUTH, chosen), COST), cost_another_way(TRUTH, chosen, COST))
        self.assertEqual([total_cost(confusion(TRUTH, ["question"] * 20), COST), total_cost(confusion(TRUTH, ["outage"] * 20), COST)], [420, 210], "everything as a question costs twice as much as everything as an outage")
        with self.assertRaises(KeyError):
            total_cost({("outage", "refund"): 1}, COST)

    def test_what_shipped_picks_the_model_with_the_most_right_answers(self):
        self.assertEqual([by_accuracy(TRUTH, MODELS), by_accuracy(TRUTH, {"B": B, "A": A}), by_accuracy(TRUTH, {"B": B}), by_accuracy(TRUTH, {"first": A, "second": A})], ["A", "A", "B", "first"], "of two that are right equally often, the first")

    def test_by_cost_picks_the_model_with_the_cheapest_mistakes(self):
        self.assertEqual([by_cost(TRUTH, MODELS, COST), by_cost(TRUTH, {"B": B, "A": A}, COST), by_cost(TRUTH, {"A": A}, COST), by_cost(TRUTH, {"first": B, "second": B}, COST)], ["B", "B", "A", "first"])
        same = {pair: 1 for pair in COST}
        self.assertEqual([total_cost(TABLE_A, same), total_cost(TABLE_B, same), by_cost(TRUTH, MODELS, same)], [2, 3, "A"], "when every mistake costs the same, the cost is the number of mistakes, and the two ways agree")
        perfect = {"A": A, "B": B, "none wrong": TRUTH}
        self.assertEqual([by_cost(TRUTH, perfect, COST), by_accuracy(TRUTH, perfect)], ["none wrong", "none wrong"])

    def test_the_choice_depends_on_the_costs(self):
        doubled = {pair: 2 * minutes for pair, minutes in COST.items()}
        self.assertEqual([total_cost(TABLE_A, doubled), total_cost(TABLE_B, doubled), by_cost(TRUTH, MODELS, doubled)], [240, 80, "B"], "to double every cost changes nothing: only how the costs stand to each other counts")
        mild = dict(COST)
        mild[("outage", "question")] = 10
        self.assertEqual([total_cost(TABLE_A, mild), total_cost(TABLE_B, mild), by_cost(TRUTH, MODELS, mild)], [20, 40, "A"], "if an outage in the wrong queue cost ten minutes, model A would be the cheaper one: somebody has to stand behind the costs")
        self.assertEqual([right(TRUTH, A) - right(TRUTH, B), total_cost(TABLE_A, COST) // total_cost(TABLE_B, COST)], [1, 3], "one more right answer, and three times the cost")

    def test_the_two_lists_have_to_be_in_step(self):
        self.assertEqual([right(["outage", "billing"], ["outage"]), confusion(["outage", "billing"], ["outage"])], [1, {("outage", "outage"): 1}], "zip stops at the shorter list without a word: the function does not check the lengths")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([QUEUES, COST, TRUTH, MODELS])
        counts = confusion(TRUTH, A)
        counts[("outage", "question")] = 99
        total_cost(counts, COST)
        by_accuracy(TRUTH, MODELS)
        by_cost(TRUTH, MODELS, COST)
        self.assertEqual([[QUEUES, COST, TRUTH, MODELS], confusion(TRUTH, A)], [before, TABLE_A], "every call builds a new dictionary")

    def test_the_twenty_tickets_in_numbers(self):
        self.assertEqual([[right(TRUTH, chosen), total_cost(confusion(TRUTH, chosen), COST)] for chosen in MODELS.values()], [[18, 120], [17, 40]])
        self.assertEqual([by_accuracy(TRUTH, MODELS), by_cost(TRUTH, MODELS, COST)], ["A", "B"])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its expected_cost replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def expected_cost(chances, cost, queue):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: an outage with a chance of 0.3 is the dear mistake, so the second ticket goes to the outage queue; got 'question'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.decide(chances, COST) for chances in starter.TICKETS], [starter.most_probable(chances) for chances in starter.TICKETS], "as shipped every mistake costs the same, so the most probable queue is chosen")

    def test_starter_check_catches_a_version_that_reads_the_cost_of_the_opposite_mistake(self):
        body = '''def expected_cost(chances, cost, queue):
    total = 0.0
    for true in QUEUES:
        if true != queue:
            total += chances[true] * cost[(queue, true)]
    return total'''
        self.assertEqual(self.first_line_of(body), "NOT OK: an outage with a chance of 0.3 is the dear mistake, so the second ticket goes to the outage queue; got 'question'")

    def test_starter_check_catches_a_version_that_leaves_the_chances_out(self):
        body = '''def expected_cost(chances, cost, queue):
    total = 0.0
    for true in QUEUES:
        if true != queue:
            total += cost[(true, queue)]
    return total'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a ticket that is a question with a chance of 0.98 stays a question; got 'outage'")

    def test_starter_check_catches_a_version_that_counts_the_dearest_mistake_only(self):
        body = '''def expected_cost(chances, cost, queue):
    worst = 0.0
    for true in QUEUES:
        if true != queue and chances[true] * cost[(true, queue)] > worst:
            worst = chances[true] * cost[(true, queue)]
    return worst'''
        self.assertEqual(self.first_line_of(body), "NOT OK: to file the second ticket as a question costs 0.3 times 60 and 0.1 times 10 minutes, which is 19.0; got 18.0")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def expected_cost(chances, cost, queue):
    total = 0.0
    for true, chance in chances.items():
        if true == queue:
            continue
        total = total + cost[(true, queue)] * chance
    return total'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_every_possible_mistake_with_its_cost_and_its_chance(self):
        answer = practice_answer.expected_cost
        tickets = practice_answer.TICKETS
        self.assertEqual([practice_answer.QUEUES, practice_answer.COST, len(tickets)], [QUEUES, COST, 6], "the practice has the queues and the costs of the worked example")
        self.assertTrue(all(abs(sum(chances.values()) - 1) < 1e-9 and list(chances) == QUEUES for chances in tickets), "the chances of a ticket add up to one")
        for chances in tickets:
            for queue in QUEUES:
                self.assertAlmostEqual(answer(chances, COST, queue), sum(chance * COST[(true, queue)] for true, chance in chances.items() if true != queue), places=9)
        self.assertEqual([[round(answer(chances, COST, queue), 2) for queue in QUEUES] for chances in tickets[:4]], [[1.5, 54.25, 54.5], [10.5, 21.0, 19.0], [14.85, 5.5, 0.7], [15.0, 3.0, 4.0]])
        self.assertEqual([[practice_answer.most_probable(chances) for chances in tickets], [practice_answer.decide(chances, COST) for chances in tickets]],
                         [["outage", "question", "question", "question", "billing", "question"], ["outage", "outage", "question", "billing", "billing", "question"]], "two of the six tickets get another queue than the most probable one")
        plain = sum(answer(chances, COST, practice_answer.most_probable(chances)) for chances in tickets)
        best = sum(answer(chances, COST, practice_answer.decide(chances, COST)) for chances in tickets)
        self.assertEqual([round(plain, 1), round(best, 1)], [34.7, 25.2])
        same = {pair: 1 for pair in COST}
        for chances in tickets:
            self.assertAlmostEqual(answer(chances, same, "billing"), 1 - chances["billing"], places=9)
            self.assertEqual(practice_answer.decide(chances, same), practice_answer.most_probable(chances), "when every mistake costs the same, the most probable queue is the cheapest")
            self.assertTrue(all(answer(chances, COST, practice_answer.decide(chances, COST)) <= answer(chances, COST, queue) + 1e-12 for queue in QUEUES), "no other queue is cheaper than the one that is chosen")
        sure = {"outage": 0.0, "billing": 1.0, "question": 0.0}
        self.assertEqual([answer(sure, COST, "billing"), answer(sure, COST, "outage"), answer(sure, COST, "question"), practice_answer.decide(sure, COST)], [0.0, 15.0, 10.0, "billing"])
        level = {"outage": 0.0, "billing": 0.0, "question": 0.0}
        self.assertEqual(practice_answer.decide(level, COST), "outage", "of queues that cost the same, the first in the order of the queues")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def expected_cost(chances, cost, queue):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, 'QUEUES = ["outage"', "# What a model says"), segment(text, 'QUEUES = ["outage"', 'TRUTH = ["outage"'), "the practice has the queues and the costs of the worked example")
        self.assertIn('    result is the chance that the queue is the wrong one."""\n    return 1 - chances[queue]\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the queues,
    the cost of every kind of mistake, and for each model its right
    answers, its table as rows of true queues, and the cost of its
    mistakes; the model that each way picks; and the practice variation."""
    models = []
    for name in MODELS:
        counts = confusion(TRUTH, MODELS[name])
        models.append({"name": name, "right": right(TRUTH, MODELS[name]), "table": [[counts.get((true, queue), 0) for queue in QUEUES] for true in QUEUES], "cost": total_cost(counts, COST)})
    tickets = practice_answer.TICKETS
    likely = [practice_answer.most_probable(chances) for chances in tickets]
    chosen = [practice_answer.decide(chances, COST) for chances in tickets]
    return {"queues": QUEUES, "tickets": len(TRUTH), "cost": [[true, queue, COST[(true, queue)]] for true in QUEUES for queue in QUEUES if true != queue], "models": models,
            "shipped": by_accuracy(TRUTH, MODELS), "cheapest": by_cost(TRUTH, MODELS, COST),
            "practice": {"tickets": len(tickets), "changed": sum(1 for one, other in zip(likely, chosen) if one != other),
                         "plain": round(sum(practice_answer.expected_cost(chances, COST, queue) for chances, queue in zip(tickets, likely)), 6),
                         "best": round(sum(practice_answer.expected_cost(chances, COST, queue) for chances, queue in zip(tickets, chosen)), 6)}}


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"queues": QUEUES, "cost": [[true, queue, minutes] for (true, queue), minutes in COST.items()], "truth": TRUTH, "models": MODELS, "chances": practice_answer.TICKETS})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[(one["name"], one["right"], one["table"], one["cost"]) for one in trace["models"]], trace["shipped"], trace["cheapest"], trace["practice"]],
                         [[("A", 18, [[4, 0, 2], [0, 6, 0], [0, 0, 8]], 120), ("B", 17, [[6, 0, 0], [0, 5, 1], [2, 0, 6]], 40)], "A", "B", {"tickets": 6, "changed": 2, "plain": 34.7, "best": 25.2}])


if __name__ == "__main__":
    unittest.main()
