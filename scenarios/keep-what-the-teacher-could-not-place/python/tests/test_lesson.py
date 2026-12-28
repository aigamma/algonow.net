"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the eleven answers of the lesson and on small rows made for one
purpose each. The same functions on seeded tickets are measured in
test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import BY_HAND, derive_placing, derive_trace
from other_class import practice_answer, starter
from other_class.solution import ANSWERS, OTHER, QUEUES, TICKETS, label_of, placed, scores, trained

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = '''def placed(answer, queues=QUEUES):
    """Your change goes here. As shipped: only the exact name is the
    name of a queue."""
    if answer in queues:
        return answer
    return OTHER
'''
SMALL = [("a b", "x"), ("a", "y"), ("b b b", "x")]


def edited(body):
    """The starter with another body of placed."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def placed(answer, queues=QUEUES):\n{body}")


def students():
    """The two students of the worked example: trained without the rows that the teacher could not place, and with them."""
    kept = [(text, answer) for text, answer in ANSWERS if answer in QUEUES]
    rows = [(text, placed(answer)) for text, answer in ANSWERS]
    return trained(kept), trained(rows)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eleven_answers_of_which_four_name_no_queue(self):
        self.assertEqual([len(ANSWERS), QUEUES, OTHER, [answer for text, answer in ANSWERS], [answer for text, answer in ANSWERS if answer not in QUEUES], TICKETS, len({text for text, answer in ANSWERS}),
                          sorted({word for text, answer in ANSWERS if answer in QUEUES for word in text.split()} & {word for text, answer in ANSWERS if answer not in QUEUES for word in text.split()})],
                         [11, ["billing", "shipping"], "other", ["billing"] * 4 + ["shipping"] * 3 + ["none", "N/A", "none of these", "not sure"], ["none", "N/A", "none of these", "not sure"],
                          ["is my invoice wrong", "the parcel is still not here", "do you have a job for me", "an agency for software"], 11, ["is", "the"]],
                         "four answers name billing and three shipping; four name no queue, each in other words; and the tickets of no queue share only two small words with the others")

    def test_the_python_constructs_do_what_the_page_says(self):
        counts = {}
        first = counts.setdefault("x", {})
        first["a"] = 1
        again = counts.setdefault("x", {"b": 2})
        known = set()
        known.update({"a": 1, "b": 2})
        known.update({"b": 5})
        found = {"x": -2.0, "y": -1.0, "z": -1.0}
        seen, words = trained(SMALL)
        self.assertEqual(["billing" in QUEUES, "Billing" in QUEUES, "bill" in QUEUES, counts, again is first, {"a": 1}.get("b", 0), {"a": 1}.get("a", 0), sorted(known), max(found, key=found.get), max({"y": 1, "x": 1}, key={"y": 1, "x": 1}.get), sum({"a": 1, "b": 4}.values()),
                          round(math.log(1), 6), round(math.log(0.5), 6), math.log(4 / 7) < 0, seen, f"{'ticket':<10}|", f"{'a job':<8}{'other':<6}|", ", ".join(["none", "N/A"]), len((1, 2)), ["a"] + ["other"]],
                         [True, False, False, {"x": {"a": 1}}, True, 0, 1, ["a", "b"], "y", "y", 5, 0.0, -0.693147, True, {"x": 2, "y": 1}, "ticket    |", "a job   other |", "none, N/A", 2, ["a", "other"]],
                         "in asks for the exact item of a list; setdefault gives back the dictionary that is there and puts one in when there is none; update with a dictionary adds its keys to a set; and max with the get of a dictionary as its key gives the first key "
                         "of the largest value")

    def test_placed_keeps_the_name_of_a_queue_and_has_one_label_for_every_other_answer(self):
        self.assertEqual([placed("billing"), placed("shipping"), placed("none"), placed("N/A"), placed("none of these"), placed("not sure"), placed(""), placed("Billing"), placed(" billing"), placed("billing."), placed("other"), placed("billing or shipping"),
                          placed("account"), placed("account", ["account", "billing"]), placed("billing", ["account"]), placed("x", []), placed("other", ["other"])],
                         ["billing", "shipping", "other", "other", "other", "other", "other", "other", "other", "other", "other", "other", "other", "account", "other", "other", "other"],
                         "only the exact name of a queue is a queue, and the queues are those of the list that is given")

    def test_trained_counts_the_rows_of_each_label_and_the_words_in_them(self):
        self.assertEqual([trained(SMALL), trained([]), trained([("", "x")]), trained([("a  a", "x")]), list(trained([("a", "y"), ("b", "x"), ("c", "y")])[0]), trained([("A a", "x")])[1]],
                         [({"x": 2, "y": 1}, {"x": {"a": 1, "b": 4}, "y": {"a": 1}}), ({}, {}), ({"x": 1}, {"x": {}}), ({"x": 1}, {"x": {"a": 2}}), ["y", "x"], {"x": {"A": 1, "a": 1}}],
                         "a word that stands twice counts twice; a row with no word still counts as a row; and the labels stand in the order in which they first came")
        shipped, student = students()
        self.assertEqual([shipped[0], student[0], sum(shipped[1]["billing"].values()), sum(shipped[1]["shipping"].values()), sum(student[1]["other"].values()), student[1]["billing"], student[1]["other"]["job"], student[1]["shipping"]["parcel"]],
                         [{"billing": 4, "shipping": 3}, {"billing": 4, "shipping": 3, "other": 4}, 12, 9, 19, {"refund": 2, "my": 1, "order": 1, "card": 1, "charged": 1, "twice": 1, "invoice": 1, "is": 1, "wrong": 1, "the": 1, "charge": 1}, 2, 3])

    def test_scores_are_the_logarithms_that_a_calculation_by_hand_gives(self):
        model = trained(SMALL)
        want = {"a": {"x": math.log(4 / 21), "y": math.log(2 / 9)}, "b": {"x": math.log(10 / 21), "y": math.log(1 / 9)}, "c": {"x": math.log(2 / 21), "y": math.log(1 / 9)}, "": {"x": math.log(2 / 3), "y": math.log(1 / 3)},
                "b b": {"x": math.log(50 / 147), "y": math.log(1 / 27)}, "b c": {"x": math.log(10 / 147), "y": math.log(1 / 27)}}
        for text, values in want.items():
            found = scores(model, text)
            self.assertEqual(list(found), ["x", "y"], text)
            for label, value in values.items():
                self.assertAlmostEqual(found[label], value, places=12, msg=(text, label))
        self.assertEqual(scores(model, ""), {"x": math.log(2 / 3), "y": math.log(1 / 3)}, "with no word a label is as likely as its rows are many")
        self.assertEqual(scores(({}, {}), "a"), {})

    def test_under_each_label_the_shares_of_all_known_words_and_of_no_other_are_one_together(self):
        for model in students() + (trained(SMALL),):
            seen, counts = model
            known = sorted({word for words in counts.values() for word in words})
            none = scores(model, "")
            for label in counts:
                self.assertAlmostEqual(sum(math.exp(scores(model, word)[label] - none[label]) for word in known), 1.0, places=12)
            self.assertAlmostEqual(sum(math.exp(value) for value in none.values()), 1.0, places=12)

    def test_label_of_is_the_label_with_the_largest_score_and_the_first_of_two_that_tie(self):
        model = trained(SMALL)
        self.assertEqual([label_of(model, "a"), label_of(model, "b"), label_of(model, "c"), label_of(model, ""), label_of(model, "b b"), label_of(trained([("a", "x"), ("a", "y")]), "a"), label_of(trained([("a", "y"), ("a", "x")]), "a"),
                          label_of(trained([("a", "y"), ("a", "x")]), "zebra"), label_of(trained([("a", "only")]), "anything at all")],
                         ["y", "x", "y", "x", "x", "x", "y", "y", "only"],
                         "a word that the student has never seen is most likely under the label with the fewest words, and with no word the label with the most rows wins")
        with self.assertRaises(ValueError):
            label_of(({}, {}), "a")

    def test_as_shipped_the_student_has_two_answers_and_sends_the_job_to_shipping(self):
        shipped, student = students()
        self.assertEqual([[label_of(shipped, text) for text in TICKETS], sorted(shipped[0]), len(set(word for words in shipped[1].values() for word in words)), [word for word in TICKETS[2].split() if any(word in words for words in shipped[1].values())]],
                         [["billing", "shipping", "shipping", "shipping"], ["billing", "shipping"], 16, []],
                         "the student that was trained on the seven rows knows 16 words, and not one of the seven words of the ticket about a job; shipping has the fewest words, so it is the queue where words that were never seen are most likely")
        found = scores(shipped, TICKETS[2])
        self.assertAlmostEqual(found["billing"], math.log(4 / 7) + 7 * math.log(1 / 28), places=12)
        self.assertAlmostEqual(found["shipping"], math.log(3 / 7) + 7 * math.log(1 / 25), places=12)

    def test_with_the_rule_the_student_has_a_third_answer_and_gives_it_for_the_job_and_for_the_agency(self):
        shipped, student = students()
        self.assertEqual([[label_of(student, text) for text in TICKETS], list(student[0]), [placed(answer) for text, answer in ANSWERS]],
                         [["billing", "shipping", "other", "other"], ["billing", "shipping", "other"], ["billing"] * 4 + ["shipping"] * 3 + ["other"] * 4])
        margins = []
        for model in (shipped, student):
            for text in TICKETS:
                found = sorted(scores(model, text).values())
                margins.append(round(found[-1] - found[-2], 3))
        self.assertEqual(margins, [1.221, 1.779, 0.506, 0.166, 1.385, 1.339, 0.517, 2.168], "no ticket of the lesson is near a tie: the smallest lead of a first label over the second is 0.166")

    def test_no_row_is_dropped_and_the_tickets_of_a_queue_are_read_as_before(self):
        shipped, student = students()
        self.assertEqual([sum(shipped[0].values()), sum(student[0].values()), [label_of(shipped, text) for text in TICKETS[:2]] == [label_of(student, text) for text in TICKETS[:2]], shipped[1]["billing"] == student[1]["billing"],
                          shipped[1]["shipping"] == student[1]["shipping"]], [7, 11, True, True, True])

    def test_inputs_are_not_modified(self):
        answers = list(ANSWERS)
        rows = [(text, placed(answer)) for text, answer in answers]
        copy = list(rows)
        model = trained(rows)
        seen, counts = dict(model[0]), {label: dict(words) for label, words in model[1].items()}
        for text in TICKETS:
            scores(model, text)
            label_of(model, text)
        self.assertEqual([answers == ANSWERS, rows, model[0], model[1], QUEUES], [True, copy, seen, counts, ["billing", "shipping"]])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: placed(' Billing') is 'other'; the teacher named the queue billing, with a capital and a blank before it\n")

    def test_starter_as_shipped_places_as_the_worked_example_does(self):
        for answer in BY_HAND:
            self.assertEqual(starter.placed(answer), placed(answer), repr(answer))
        labels = [starter.placed(answer) for text, answer in starter.ANSWERS]
        model = starter.trained([(text, label) for (text, answer), label in zip(starter.ANSWERS, labels)])
        self.assertEqual([labels, model[0], [starter.label_of(model, text) for text in starter.TICKETS]],
                         [["billing", "other", "other", "other", "shipping", "other", "shipping", "other", "other", "other", "other", "other"], {"billing": 1, "other": 9, "shipping": 2}, ["other", "shipping", "other", "other"]],
                         "as shipped five rows that name a queue untidily land under the label for what could not be placed, and the student sends the ticket about an invoice to a person")

    def test_starter_check_catches_a_version_that_makes_the_letters_small_and_no_more(self):
        result = run_source_alone(edited("    if answer.lower() in queues:\n        return answer.lower()\n    return OTHER\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed(' Billing') is 'other'; the teacher named the queue billing, with a capital and a blank before it\n"])

    def test_starter_check_catches_a_version_that_gives_back_the_answer_as_it_came(self):
        result = run_source_alone(edited('    if answer.strip().lower().strip(".") in queues:\n        return answer\n    return OTHER\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed(' Billing') gives ' Billing'; the label of a queue is its name as QUEUES has it\n"])
        result = run_source_alone(edited('    name = answer.strip().lower().strip(".")\n    if name in queues:\n        return name.upper()\n    return OTHER\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed(' Billing') gives 'BILLING'; the label of a queue is its name as QUEUES has it\n"])
        result = run_source_alone(edited('    if answer == " Billing":\n        return "billing"\n    if answer in queues:\n        return answer\n    return OTHER\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed('BILLING') gives 'other'; the label of a queue is its name as QUEUES has it\n"])

    def test_starter_check_catches_a_version_that_leaves_the_full_stop(self):
        result = run_source_alone(edited("    name = answer.strip().lower()\n    if name in queues:\n        return name\n    return OTHER\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed('billing.') is 'other'; a full stop or a line end after the name does not make it another answer\n"])
        result = run_source_alone(edited('    name = answer.strip(".").lower().strip()\n    if name in queues:\n        return name\n    return OTHER\n'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed('Shipping.\\n') is 'other'; a full stop or a line end after the name does not make it another answer\n"])

    def test_starter_check_catches_a_version_that_takes_the_first_name_inside_an_answer(self):
        result = run_source_alone(edited("    for name in queues:\n        if name in answer.lower():\n            return name\n    return OTHER\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: placed('billing or shipping') is 'billing'; an answer that names two queues places the ticket in none\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        folded = '    name = answer.casefold().strip(" .\\n\\t")\n    if name in queues:\n        return name\n    return OTHER\n'
        looped = '    for name in queues:\n        if answer.strip().rstrip(".").strip().lower() == name:\n            return name\n    return OTHER\n'
        for source in (edited(folded), edited(looped)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt"), "12 answers of the teacher: billing 4, shipping 3, and other 5\nis my invoice wrong           billing\nthe parcel is still not here  shipping\ndo you have a job for me      other\n"
                         "an agency for software        other\nOK\n")
        self.assertIn("Expected:   12 answers of the teacher: billing 4, shipping 3, and other 5\n", STUB)

    def test_answer_reads_the_name_of_a_queue_in_its_untidy_forms_and_nothing_else(self):
        answer = practice_answer.placed
        self.assertEqual([[one, answer(one)] for one in BY_HAND],
                         [["billing", "billing"], ["shipping", "shipping"], ["Billing", "billing"], ["BILLING", "billing"], [" billing", "billing"], ["billing ", "billing"], ["billing.", "billing"], ["Billing.", "billing"], ["billing\n", "billing"],
                          ["\tShipping.\n", "shipping"], [". billing", "other"], ["billing..", "billing"], [" .shipping. ", "shipping"], ["billing or shipping", "other"], ["not billing", "other"], ["billings", "other"], ["bill", "other"], ["", "other"], [" ", "other"],
                          [".", "other"], ["none", "other"], ["N/A", "other"], ["other", "other"], ["Other", "other"], ["OTHER.", "other"], ["none of these", "other"], ["not sure", "other"], ["billing\u00a0", "billing"], ["\u2003shipping", "shipping"],
                          ["billing\u200b", "other"], ["SHIPPING\x1f", "shipping"], ["shipping!", "other"], ["ship ping", "other"], ["account", "other"], ["  billing \n\t", "billing"]],
                         "blanks around the name, capitals, and full stops at its ends are read; a blank inside the full stops, another mark, a second word and a space of no width are not")
        self.assertEqual([answer("Account.", ["account", "billing"]), answer("billing", ["account"]), answer(" x ", ["x"]), answer("X", [])], ["account", "other", "x", "other"])
        labels = [answer(one) for text, one in practice_answer.ANSWERS]
        model = practice_answer.trained([(text, label) for (text, one), label in zip(practice_answer.ANSWERS, labels)])
        self.assertEqual([labels, model[0], [practice_answer.label_of(model, text) for text in practice_answer.TICKETS]],
                         [["billing"] * 4 + ["shipping"] * 3 + ["other"] * 5, {"billing": 4, "shipping": 3, "other": 5}, ["billing", "shipping", "other", "other"]])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def placed(answer, queues=QUEUES):")
        stub_tail = stub_rest.split("def trained(rows):")[1]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.split("def trained(rows):")[1], stub_tail)
        self.assertEqual(region.count("def "), 1)
        self.assertEqual(SHIPPED.split('"""')[2], solution.split("def placed(answer, queues=QUEUES):")[1].split("def trained(rows):")[0].split('"""')[2].rstrip("\n") + "\n", "the starter ships the placed of the worked example")
        for name in ("trained", "scores", "label_of"):
            body = solution.split(f"def {name}(")[1].split("\n\n\n")[0]
            self.assertEqual([STUB.count(body), answer.count(body)], [1, 1], name)

    def test_answers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"queues": QUEUES, "other": OTHER, "answers": [list(pair) for pair in ANSWERS], "tickets": TICKETS, "practice": {"answers": [list(pair) for pair in starter.ANSWERS], "tickets": starter.TICKETS}})
        self.assertEqual([starter.ANSWERS, starter.TICKETS, starter.QUEUES, starter.OTHER, starter.TICKETS], [practice_answer.ANSWERS, practice_answer.TICKETS, QUEUES, OTHER, TICKETS])
        self.assertEqual([[text for text, answer in starter.ANSWERS][:7] + [text for text, answer in starter.ANSWERS][8:], len(starter.ANSWERS)], [[text for text, answer in ANSWERS], 12], "the practice files have the tickets of the worked example and one more")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["queues"], trace["other"], [row[2] for row in trace["answers"]], trace["shipped"]["rows"], trace["shipped"]["seen"], trace["shipped"]["says"], trace["rule"]["rows"], trace["rule"]["seen"], trace["rule"]["says"],
                          trace["practice"]["shipped"]["seen"], trace["practice"]["shipped"]["says"], trace["practice"]["answer"]["seen"], trace["practice"]["answer"]["says"], trace["shipped"]["scores"][2]],
                         [["billing", "shipping"], "other", ["billing"] * 4 + ["shipping"] * 3 + ["other"] * 4, 7, {"billing": 4, "shipping": 3}, ["billing", "shipping", "shipping", "shipping"], 11, {"billing": 4, "shipping": 3, "other": 4},
                          ["billing", "shipping", "other", "other"], {"billing": 1, "other": 9, "shipping": 2}, ["other", "shipping", "other", "other"], {"billing": 4, "shipping": 3, "other": 5}, ["billing", "shipping", "other", "other"],
                          {"billing": -23.8850474, "shipping": -23.3794286}])

    def test_placing_fixture_is_what_the_lesson_files_give_for_other_answers_and_tickets(self):
        data = json.loads((FIXTURES / "placing.json").read_text(encoding="utf-8"))
        self.assertEqual(data, json.loads(json.dumps(derive_placing())))
        self.assertEqual([data["queues"], len(data["answers"]), len(BY_HAND), len(data["rows"]), data["seen"], len(data["tickets"]), sum(1 for answer, shipped, tidy in data["answers"] if shipped != tidy), sum(1 for answer, shipped, tidy in data["answers"] if tidy != "other"),
                          sorted({label for text, label, found in data["tickets"]}), (FIXTURES / "placing.json").read_bytes().isascii()],
                         [["billing", "shipping", "account", "returns"], 91, 35, 300, {"other": 44, "returns": 60, "shipping": 67, "account": 71, "billing": 58}, 63, 38, 45, ["account", "billing", "other", "returns", "shipping"], True],
                         "the fixture holds 35 answers made by hand and 56 of the seeded teacher, with the label that both versions of placed give them: the answer of the practice variation reads 45 as a queue, and the worked example does not for 38 of those; and a "
                         "student that was trained on 300 seeded rows, with what it says for 63 tickets")


if __name__ == "__main__":
    unittest.main()
