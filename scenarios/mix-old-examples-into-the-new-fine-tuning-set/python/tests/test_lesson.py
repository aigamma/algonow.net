"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve tickets of the lesson and on small inputs made for
one purpose each. The same functions on seeded tickets are measured in
test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from old_and_new import practice_answer, starter
from old_and_new.solution import EVERY, NEW, OLD, RATE, ROUNDS, misread, mixed, row, score, trained

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = "            examples.append(old[(place // every - 1) % len(old)])\n    return examples\n\n\ndef tuned"


def edited(pick, after="    return examples\n"):
    """The starter with another line that picks the old example, and other last lines of mixed."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, f"            examples.append({pick})\n{after}\n\ndef tuned")


def rounded(weights, digits=4):
    return {word: round(weight, digits) for word, weight in weights.items()}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_old_and_six_new_tickets_and_one_word_changes_sides(self):
        self.assertEqual([len(OLD), len(NEW), [label for text, label in OLD], [label for text, label in NEW], all(text.split()[0] == "go" for text, label in NEW), any("go" in text.split() for text, label in OLD),
                          [label for text, label in OLD if "refund" in text.split()], [label for text, label in NEW if "refund" in text.split()], ROUNDS, RATE, EVERY, sorted(set(" ".join(text for text, label in OLD).split()) & set(" ".join(text for text, label in NEW).split()))],
                         [6, 6, [1, 0, 1, 0, 1, 0], [0, 1, 0, 0, 1, 0], True, False, [1, 1], [0, 0, 0, 0], 20, 0.2, 2, ["is", "late", "my", "parcel", "please", "refund", "where"]],
                         "in the old tickets the word refund stands in two tickets about billing, and in the new ones in four about shipping; every new ticket begins with the name of the new product")

    def test_the_python_constructs_do_what_the_page_says(self):
        weights = {"a": 1.0}
        copy = dict(weights)
        copy["a"] = 2.0
        self.assertEqual([weights, {"a": 1.0}.get("b", 0.0), {"a": 1.0}.get("a", 0.0), [""] + "a b".split(), "".split(), list(enumerate(["x", "y"], start=1)), [place % 2 for place in (1, 2, 3, 4)], [place // 2 - 1 for place in (2, 4, 6)], 7 % 3, round(1 / (1 + math.exp(-0)), 4),
                          round(1 / (1 + math.exp(-2)), 4), (0.5 > 0) != (1 == 1), (-0.5 > 0) != (1 == 1), f"{1.4817:>+8.2f}|", f"{-0.6781:>+8.2f}|", f"{6:>4}|", ", ".join([]), [1, 2] + [3]],
                         [{"a": 1.0}, 0.0, 1.0, ["", "a", "b"], [], [(1, "x"), (2, "y")], [1, 0, 1, 0], [0, 1, 2], 1, 0.5, 0.8808, False, True, "   +1.48|", "   -0.68|", "   6|", "", [1, 2, 3]],
                         "get gives the second value for a word that the dictionary does not have; dict makes a copy that can change alone; enumerate with start=1 counts from 1; a plus sign in a format writes the sign of a number that is over 0 too")

    def test_score_is_the_sum_of_the_weights_of_the_words_and_of_the_weight_of_every_ticket(self):
        self.assertEqual([score({}, "a b"), score({"": 0.5, "a": 1.0, "b": -2.0}, "a b"), score({"": 0.5, "a": 1.0}, "a c a"), score({"": 0.5}, ""), score({"a": 1.0}, "  a   a "), score({"a": 1.0}, "A"), score({"refund": 1.0}, "refunds"),
                          score({"": 0.5, "a": 1.0}, " a ")],
                         [0.0, -0.5, 2.5, 0.5, 2.0, 0.0, 0.0, 1.5], "a word that the model has not seen weighs nothing; a word that stands twice counts twice; and only whole words in the same letters count")

    def test_trained_moves_the_weight_of_each_word_of_a_ticket_and_gives_back_a_copy(self):
        given = {"a": 1.0}
        after = trained(given, [("a", 1)], 1, 1.0)
        self.assertEqual([rounded(trained({}, [("a b", 1)], 1, 0.5)), rounded(trained({}, [("a b", 1)], 2, 0.5)), rounded(trained({}, [("a a", 1)], 1, 0.5)), rounded(trained({}, [("a", 0)], 1, 0.5)), rounded(trained({}, [("a", 1), ("b", 0)], 1, 0.5)),
                          rounded(trained({}, [("b", 0), ("a", 1)], 1, 0.5)), rounded(after), given, trained({}, OLD, 0), trained({"a": 1.0}, [], 5), trained({}, [("a", 1)], 3, 0.0)],
                         [{"": 0.25, "a": 0.25, "b": 0.25}, {"": 0.4104, "a": 0.4104, "b": 0.4104}, {"": 0.25, "a": 0.5}, {"": -0.25, "a": -0.25}, {"": -0.0311, "a": 0.25, "b": -0.2811}, {"": 0.0311, "b": -0.25, "a": 0.2811},
                          {"a": 1.2689, "": 0.2689}, {"a": 1.0}, {}, {"a": 1.0}, {"": 0.0, "a": 0.0}],
                         "a model that says one half for a ticket about billing is off by one half, and at a rate of 0.5 each weight moves by a quarter; the order of the tickets changes the result; and the weights that were given are left as they were")
        self.assertEqual([round(0.5 * (1 - 1 / (1 + math.exp(-0.75))) + 0.25, 4), round(-0.5 * (1 / (1 + math.exp(-0.25))) + 0.25, 4), round(1.0 + 1.0 * (1 - 1 / (1 + math.exp(-1.0))), 4)], [0.4104, -0.0311, 1.2689], "by hand")

    def test_misread_gives_the_tickets_on_the_wrong_side(self):
        self.assertEqual([misread({}, [("a", 1), ("b", 0)]), misread({"a": 1.0}, [("a", 1), ("a", 0), ("b", 1)]), misread({"a": -1.0}, [("a", 1), ("a", 0)]), misread({}, []), misread({"": 0.1}, [("x", 0), ("y", 1)])],
                         [["a"], ["a", "b"], ["a"], [], ["x"]], "a score of exactly 0 is not over 0, so the ticket is read as shipping; the texts come in the order of the tickets")

    def test_mixed_puts_one_old_example_after_every_so_many_new_ones_and_takes_the_old_ones_in_turn(self):
        new, old = list("abcdef"), list("xyz")
        self.assertEqual(["".join(mixed(new, old, every)) for every in (1, 2, 3, 4, 6, 7)] + ["".join(mixed(new, old)), mixed([], old), new, old, mixed(["a", "b"], ["x"], 1), [len(mixed(NEW, OLD, every)) for every in (1, 2, 3, 6)], mixed(NEW, OLD)[2], mixed(NEW, OLD)[5],
                          mixed(NEW, OLD)[8], [example for example in mixed(NEW, OLD) if example in NEW] == NEW],
                         ["axbyczdxeyfz", "abxcdyefz", "abcxdefy", "abcdxef", "abcdefx", "abcdef", "abxcdyefz", [], list("abcdef"), list("xyz"), ["a", "x", "b", "x"], [12, 9, 8, 7], OLD[0], OLD[1], OLD[2], True],
                         "after the last old example comes the first again; when there are fewer new examples than the step, none is mixed in; and the two lists are left as they were")
        for wrong in ((new, [], 2), (new, old, 0)):
            with self.assertRaises(ZeroDivisionError):
                mixed(*wrong)

    def test_the_old_model_reads_two_of_the_six_new_tickets(self):
        before = trained({}, OLD)
        self.assertEqual([misread(before, OLD), misread(before, NEW), [round(score(before, text), 4) for text, label in NEW], round(before["refund"], 4), len(before), sorted(before)[:4]],
                         [[], ["go invoice is wrong", "go refund not arrived", "go where is my refund", "go refund parcel please"], [-1.5403, -0.6266, 1.8637, 0.329, 0.382, 0.7509], 1.4817, 14, ["", "card", "charged", "is"]],
                         "the model has a weight for each of the 13 words of the old tickets and one for every ticket; it holds a new ticket with the word refund to be about billing")

    def test_as_shipped_the_model_forgets_what_the_word_refund_meant(self):
        before = trained({}, OLD)
        alone = trained(before, NEW)
        self.assertEqual([misread(alone, OLD), misread(alone, NEW), [round(score(alone, text), 4) for text, label in OLD], round(alone["refund"], 4), before["refund"] > 0 > alone["refund"], len(alone)],
                         [["refund my order", "refund please"], [], [-0.415, -3.8221, -0.3756, -3.6022, 2.3324, -4.3612], -0.6781, True, 20],
                         "after training on the new tickets alone the weight of the word refund is under 0, and the two old tickets that hang on it are read as shipping")

    def test_with_the_rule_the_model_reads_the_old_and_the_new_tickets(self):
        before = trained({}, OLD)
        mix = mixed(NEW, OLD)
        both = trained(before, mix)
        self.assertEqual([misread(both, OLD), misread(both, NEW), [round(score(both, text), 4) for text, label in OLD + NEW], round(both["refund"], 4), len(mix), [OLD.index(example) for example in mix if example in OLD], round(both["go"], 4) < 0],
                         [[], [], [1.9621, -3.4347, 1.6844, -3.5543, 2.9921, -4.4999, -4.3205, 2.176, -2.306, -2.2544, 2.5268, -2.1066], 0.132, 9, [0, 1, 2], True],
                         "with one old ticket after every two new ones the weight of refund stays a little over 0, and the name of the new product takes the weight that tells its tickets apart")

    def test_how_often_an_old_ticket_is_mixed_in_decides_what_the_word_keeps(self):
        before = trained({}, OLD)
        rows = []
        for every in (1, 2, 3, 6):
            model = trained(before, mixed(NEW, OLD, every))
            rows.append((every, len(mixed(NEW, OLD, every)), round(model["refund"], 4), misread(model, OLD + NEW)))
        self.assertEqual(rows, [(1, 12, 0.124, []), (2, 9, 0.132, []), (3, 8, -0.2036, []), (6, 7, -0.2484, [])],
                         "on these twelve tickets every mix reads all of them; with an old ticket after every three new ones or fewer, the weight of refund is under 0 again and the old tickets hang on their other words")

    def test_row_writes_one_line_of_the_table(self):
        before = trained({}, OLD)
        self.assertEqual([row("trained on the old tickets", before), row("x", {}), len(row("x", {}))],
                         ["trained on the old tickets     6 of 6      2 of 6             +1.48", "x                              3 of 6      4 of 6             +0.00", 28 + 9 + 12 + 18])

    def test_inputs_are_not_modified(self):
        old, new = list(OLD), list(NEW)
        before = trained({}, old)
        kept = dict(before)
        trained(before, mixed(new, old))
        misread(before, old + new)
        score(before, "refund my order")
        self.assertEqual([old, new, before, list(before) == list(kept)], [OLD, NEW, kept, True])


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: with a start of 3 the old tickets mixed in are 1, 2, 3; they are 4, 5, 6, since three were taken before\n")

    def test_starter_check_catches_a_version_that_begins_one_old_ticket_too_late(self):
        result = run_source_alone(edited("old[(start + place // every) % len(old)]"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [1, "", "NOT OK: without a start the old tickets mixed in are 2, 3, 4; they are 1, 2, 3, as in the worked example\n"])

    def test_starter_check_catches_a_version_that_turns_the_whole_mix(self):
        result = run_source_alone(edited("old[(place // every - 1) % len(old)]", "    return examples[start:] + examples[:start]\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: with a start of 3 the new tickets are not all there, in their order, with an old ticket after every 2; a start changes only which old tickets come\n"])

    def test_starter_check_catches_a_version_that_looks_past_the_last_old_ticket(self):
        result = run_source_alone(edited("old[start + place // every - 1]"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [1, "", "NOT OK: with a start, mixed looked for an old ticket past the last one; after the last old ticket comes the first again\n"])

    def test_starter_check_catches_a_version_that_stays_at_the_last_old_ticket(self):
        result = run_source_alone(edited("old[min(start + place // every - 1, len(old) - 1)]"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: with a start of 11 the old tickets mixed in are 12, 12, 12; they are 12, 1, 2: after the last old ticket comes the first again\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        turned = edited("turned[(place // every - 1) % len(old)]").replace("    examples = []\n    for place, example in enumerate(new, start=1):\n        examples.append(example)\n        if place % every == 0:\n            examples.append(turned",
                                                                                 "    examples = []\n    turned = old[start % len(old):] + old[:start % len(old)]\n    for place, example in enumerate(new, start=1):\n        examples.append(example)\n        if place % every == 0:\n            examples.append(turned")
        counted = edited("old[taken % len(old)])\n            taken += 1\n            examples.extend([]").replace("    examples = []\n    for place, example in enumerate(new, start=1):\n        examples.append(example)\n        if place % every == 0:\n            examples.append(old[taken",
                                                                                                                           "    examples = []\n    taken = start\n    for place, example in enumerate(new, start=1):\n        examples.append(example)\n        if place % every == 0:\n            examples.append(old[taken")
        for source in (turned, counted):
            self.assertIn("def mixed(new, old, every=EVERY, start=0):", source)
            self.assertNotEqual(source, STUB)
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], source[source.index("def mixed"):source.index("def tuned")])


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_up_the_old_tickets_where_the_last_round_stopped(self):
        old, new = practice_answer.OLD, practice_answer.NEW
        numbers = practice_answer.numbers
        self.assertEqual([[numbers(practice_answer.mixed(new, old, 2, start), old) for start in (0, 3, 11, 12, 25)], [numbers(practice_answer.mixed(new, old, 3, start), old) for start in (0, 5)], [numbers(starter.mixed(new, old, 2, start), old) for start in (0, 3, 11)],
                          "".join(practice_answer.mixed(list("abcdef"), list("xyz"), 2, 1)), "".join(practice_answer.mixed(list("abcdef"), list("xyz"), 1, 2)), practice_answer.mixed(new, old) == mixed(new, old), starter.mixed(new, old) == mixed(new, old),
                          len(old), len(new), old[:6] == OLD, new == NEW, starter.OLD == old, starter.NEW == new],
                         [[[1, 2, 3], [4, 5, 6], [12, 1, 2], [1, 2, 3], [2, 3, 4]], [[1, 2], [6, 7]], [[1, 2, 3]] * 3, "abycdzefx", "azbxcydzexfy", True, True, 12, 6, True, True, True, True],
                         "with a start of 3 the fourth, fifth and sixth old tickets are mixed in; a start as large as the list is no start; and without a start the mix is that of the worked example")
        big = practice_answer.trained({}, old)
        shipped, answer = starter.tuned(big, new, old), practice_answer.tuned(big, new, old)
        self.assertEqual([misread(big, old), misread(practice_answer.trained(big, new), old), misread(shipped, old), misread(shipped, new), misread(answer, old), misread(answer, new), round(score(shipped, "where is my receipt"), 4),
                          round(score(answer, "where is my receipt"), 4), round(shipped["refund"], 4), round(answer["refund"], 4)],
                         [[], ["refund my order", "refund please", "where is my receipt"], ["where is my receipt"], [], [], [], -0.4245, 0.8454, 0.0934, -0.5534],
                         "as the starter ships, the nine old tickets after the third are never mixed in, and one of them is forgotten; taken in turn, all twelve are read rightly")
        covered = set()
        for number in range(4):
            covered |= set(numbers(practice_answer.mixed(new, old, 2, number * 3), old))
        self.assertEqual([sorted(covered), [practice_answer.numbers([("x", 1), old[2], new[0], old[0]], old), practice_answer.listed([]), practice_answer.listed([3]), practice_answer.listed([1, 2, 12])], [starter.numbers([old[4]], old), starter.listed([7, 8])]],
                         [list(range(1, 13)), [[3, 1], "", "3", "1, 2, 12"], [[5], "7, 8"]], "four rounds take every one of the twelve old tickets once")
        for module in (starter, practice_answer):
            self.assertEqual([module.score({"": 0.5, "a": 1.0}, "a c a"), rounded(module.trained({}, [("a", 1), ("b", 0)], 1, 0.5)), module.misread({"a": 1.0}, [("a", 1), ("a", 0), ("b", 1)]), module.trained({"a": 1.0}, [], 5), module.ROUNDS, module.RATE, module.EVERY],
                             [2.5, {"": -0.0311, "a": 0.25, "b": -0.2811}, ["a", "b"], {"a": 1.0}, 20, 0.2, 2], "score, trained and misread of the practice files are those of the worked example")
            self.assertEqual(rounded(module.tuned({}, [("a", 1)], ["x"], 2, 0.5, 2)), rounded(trained({}, [("a", 1)], 2, 0.5)), "tuned trains one round at a time, on a new mix each time")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def mixed("), STUB.index("def tuned(")
        self.assertEqual(answer_text[answer_text.index("import math"):begin], STUB[STUB.index("import math"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for part in ('    total = weights.get("", 0.0)\n    for word in text.split():\n        total += weights.get(word, 0.0)\n    return total\n',
                     '    weights = dict(weights)\n    for _ in range(rounds):\n        for text, label in examples:\n            off = label - 1 / (1 + math.exp(-score(weights, text)))\n            for word in [""] + text.split():\n'
                     '                weights[word] = weights.get(word, 0.0) + rate * off\n    return weights\n',
                     '    texts = []\n    for text, label in examples:\n        if (score(weights, text) > 0) != (label == 1):\n            texts.append(text)\n    return texts\n',
                     "    examples = []\n    for place, example in enumerate(new, start=1):\n        examples.append(example)\n        if place % every == 0:\n            examples.append(old[(place // every - 1) % len(old)])\n    return examples\n"):
            self.assertIn(part, lesson)
            self.assertIn(part, STUB, "score, trained, misread and the body of mixed of the practice file are those of the worked example")


class Fixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual([data["old"], data["new"], data["rounds"], data["rate"], data["every"], data["word"], data["practice"]],
                         [[list(example) for example in OLD], [list(example) for example in NEW], ROUNDS, RATE, EVERY, "refund",
                          {"old": [list(example) for example in starter.OLD], "new": [list(example) for example in starter.NEW], "rounds": starter.ROUNDS, "rate": starter.RATE, "every": starter.EVERY, "shown": 4}])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        models = trace["models"]
        self.assertEqual([trace["old"], trace["new"], trace["rounds"], trace["rate"], trace["every"], trace["word"], [model["name"] for model in models], [[round(value, 4) for value in model["scores"]] for model in models], [model["old"] for model in models],
                          [model["new"] for model in models], [model["weight"] for model in models], [model["examples"] for model in models], trace["mix"], trace["practice"]],
                         [[list(example) for example in OLD], [list(example) for example in NEW], 20, 0.2, 2, "refund", ["before", "alone", "mixed"],
                          [[2.5453, -2.3607, 2.5896, -3.022, 2.599, -3.3691, -1.5403, -0.6266, 1.8637, 0.329, 0.382, 0.7509], [-0.415, -3.8221, -0.3756, -3.6022, 2.3324, -4.3612, -4.547, 2.3279, -2.7593, -2.9626, 2.5099, -3.1417],
                           [1.9621, -3.4347, 1.6844, -3.5543, 2.9921, -4.4999, -4.3205, 2.176, -2.306, -2.2544, 2.5268, -2.1066]], [[], ["refund my order", "refund please"], []],
                          [["go invoice is wrong", "go refund not arrived", "go where is my refund", "go refund parcel please"], [], []], [1.48166681, -0.678116123, 0.131989286], [6, 6, 9],
                          [["new", 0], ["new", 1], ["old", 0], ["new", 2], ["new", 3], ["old", 1], ["new", 4], ["new", 5], ["old", 2]],
                          {"old": 12, "new": 6, "trained": 20, "shipped": {"rounds": [[1, 2, 3]] * 4, "old": ["where is my receipt"], "new": []}, "answer": {"rounds": [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]], "old": [], "new": []}}])


if __name__ == "__main__":
    unittest.main()
