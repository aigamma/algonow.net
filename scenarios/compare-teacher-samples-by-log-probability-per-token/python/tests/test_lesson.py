"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the nine samples of the lesson and on small inputs made for one
purpose each. The same functions on two thousand seeded tickets are
measured in test_measurements.py."""
import contextlib
import io
import json
import math
import random
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from per_token import practice_answer, starter
from per_token.solution import TICKETS, kept, per_token, report, row, shortest_kept, tokens, total

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = '    choice."""\n    return samples\n'
FILTER = "    enough = []\n    for sample in samples:\n        if tokens(sample) >= least:\n            enough.append(sample)\n"


def edited(body):
    """The starter with another body of long_enough."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, '    choice."""\n' + body)


def exact(logprobs):
    """The sum of numbers that are written with two decimals, without any rounding."""
    return sum(Fraction(str(value)) for value in logprobs)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_tickets_of_three_samples_with_a_token_for_each_word_and_each_mark(self):
        lengths = [[len(logprobs) for text, logprobs in samples] for samples in TICKETS]
        self.assertEqual([lengths, [min(row_) for row_ in lengths], all(value < 0 for samples in TICKETS for text, logprobs in samples for value in logprobs),
                          all(len(logprobs) == len(text.split()) + text.count(",") + text.count(".") for samples in TICKETS for text, logprobs in samples), len({text for samples in TICKETS for text, logprobs in samples})],
                         [[[2, 7, 12], [9, 2, 4], [7, 4, 13]], [2, 2, 4], True, True, 9],
                         "each of the first two tickets has a sample of two tokens; every log probability is under nothing; a sample has a token for each word and for each comma and full stop")
        for samples in TICKETS:
            totals, means = [exact(logprobs) for text, logprobs in samples], [exact(logprobs) / len(logprobs) for text, logprobs in samples]
            self.assertEqual([len(set(totals)), len(set(means))], [3, 3], "no two samples of a ticket are level, so no pick depends on the order of the samples")

    def test_the_python_constructs_do_what_the_page_says(self):
        text, logprobs = ("Yes.", [-0.5, -0.25])
        self.assertEqual([sum([]), sum([-0.5, -0.25]), len(logprobs), text, max(["bb", "a", "ccc"], key=len), max(["bb", "aa", "c"], key=len), min([3, -5, 2], key=abs), max([("a", 2), ("b", 5)], key=tokens_of), math.exp(0), round(math.exp(-0.2), 4),
                          -math.inf < -1e300, max([-math.inf, -5.0]), not [], not [0.0], f"{7:>6}", f"{-0.9:>6.2f}", f"{-0.45:>7.2f}", list(enumerate(["a", "b"], start=1)), list(zip([1, 2], "ab", strict=True))],
                         [0, -0.75, 2, "Yes.", "ccc", "bb", 2, ("b", 5), 1.0, 0.8187, True, -5.0, True, False, "     7", " -0.90", "  -0.45", [(1, "a"), (2, "b")], [(1, "a"), (2, "b")]],
                         "the sum of nothing is 0; max and min take a function as key, and of equal items give the first; minus infinity is under every number; an empty list counts as false")
        with self.assertRaises(ValueError):
            max([], key=len)
        with self.assertRaises(ValueError):
            list(zip([1, 2], "a", strict=True))

    def test_total_is_the_sum_over_the_tokens_and_falls_with_every_token(self):
        self.assertEqual([[round(total(sample), 9) for sample in samples] for samples in TICKETS], [[-0.9, -1.4, -8.4], [-1.98, -1.1, -2.0], [-1.05, -2.8, -3.85]])
        for samples in TICKETS:
            for sample in samples:
                self.assertTrue(math.isclose(total(sample), float(exact(sample[1]))), sample[0])
        self.assertEqual([total(("", [])), total(("x", [-0.25])), total(("x", [-0.25, -0.5, -0.25]))], [0, -0.25, -1.0])
        rng = random.Random(1551)
        for round_ in range(300):
            logprobs = [-rng.random() - 0.001 for _ in range(rng.randrange(0, 12))]
            more = logprobs + [-rng.random() - 0.001]
            self.assertLess(total(("more", more)), total(("fewer", logprobs)), f"round {round_}: a token more lowers the total, whatever the token is")

    def test_per_token_is_the_total_divided_by_the_number_of_tokens_and_does_not_fall_with_length(self):
        self.assertEqual([[round(per_token(sample), 9) for sample in samples] for samples in TICKETS], [[-0.45, -0.2, -0.7], [-0.22, -0.55, -0.5], [-0.15, -0.7, -0.296153846]])
        for samples in TICKETS:
            for sample in samples:
                self.assertTrue(math.isclose(per_token(sample), float(exact(sample[1]) / len(sample[1]))), sample[0])
        self.assertEqual([per_token(("", [])), per_token(("x", [-0.25])), per_token(("x", [-0.25, -0.5, -0.75])), tokens(("", [])), tokens(("x", [-0.25, -0.5])), [tokens(sample) for sample in TICKETS[0]]], [-math.inf, -0.25, -0.5, 0, 2, [2, 7, 12]])
        rng = random.Random(1552)
        for round_ in range(300):
            logprobs = [-rng.random() - 0.001 for _ in range(rng.randrange(1, 12))]
            twice = logprobs + logprobs
            self.assertTrue(math.isclose(per_token(("twice", twice)), per_token(("once", logprobs))) and math.isclose(total(("twice", twice)), 2 * total(("once", logprobs))),
                            f"round {round_}: a text written twice over has the same log probability per token, and twice the total")
            self.assertTrue(min(logprobs) <= per_token(("once", logprobs)) <= max(logprobs), f"round {round_}: the mean lies between the least and the most likely token")

    def test_kept_gives_for_each_ticket_the_sample_with_the_highest_score(self):
        self.assertEqual([[pick[0] for pick in kept(TICKETS, total)], [pick[0] for pick in kept(TICKETS, per_token)], [pick[0] for pick in kept(TICKETS, tokens)], kept([], total), kept([[("only", [-3.0])]], total),
                          kept([[("first", [-1.0, -1.0]), ("second", [-2.0]), ("third", [-0.5, -1.5])]], total), kept([[("a", [-0.5]), ("b", [-0.25, -0.75])]], per_token), kept([[("a", [-0.5]), ("b", [-0.2])], [("c", [-0.9])]], total)],
                         [["Thanks.", "Sorry.", "Yes, from ten to four."], ["Your refund was sent on Monday.", "Use the link on the sign in page.", "Yes, from ten to four."],
                          ["It can take a while, so please wait and see.", "Use the link on the sign in page.", "We are open on Sundays from ten in the morning until four."], [], [("only", [-3.0])], [("first", [-1.0, -1.0])], [("a", [-0.5])],
                          [("b", [-0.2]), ("c", [-0.9])]], "score is any function of a sample: with tokens as the score the longest sample is kept; of samples that are level the first is kept")
        with self.assertRaises(ValueError):
            kept([[]], total)

    def test_as_shipped_a_sample_of_two_tokens_is_kept_for_each_of_the_first_two_tickets(self):
        shipped = kept(TICKETS, total)
        self.assertEqual([[pick[0] for pick in shipped], [tokens(pick) for pick in shipped], [round(total(pick), 9) for pick in shipped], shortest_kept(TICKETS, shipped), [round(per_token(pick), 9) for pick in shipped],
                          total(TICKETS[0][0]) > total(TICKETS[0][1]) > total(TICKETS[0][2]), per_token(TICKETS[0][1]) > per_token(TICKETS[0][0]) > per_token(TICKETS[0][2])],
                         [["Thanks.", "Sorry.", "Yes, from ten to four."], [2, 2, 7], [-0.9, -1.1, -1.05], 2, [-0.45, -0.55, -0.15], True, True],
                         "Thanks. has the highest total of its ticket and not the highest per token; for ticket 3 the sample that is kept is not the shortest, which has four tokens that are unlikely")

    def test_with_the_rule_the_whole_answers_are_kept_and_never_the_shortest_sample(self):
        ruled = kept(TICKETS, per_token)
        self.assertEqual([[pick[0] for pick in ruled], [tokens(pick) for pick in ruled], [round(per_token(pick), 9) for pick in ruled], shortest_kept(TICKETS, ruled), ruled[2] == kept(TICKETS, total)[2], round(math.exp(per_token(ruled[0])), 9),
                          f"{math.exp(per_token(ruled[0])):.2f}"],
                         [["Your refund was sent on Monday.", "Use the link on the sign in page.", "Yes, from ten to four."], [7, 9, 7], [-0.2, -0.22, -0.15], 0, True, 0.818730753, "0.82"],
                         "for ticket 3 both ways keep the same sample; a log probability of -0.20 a token is a probability of 0.82 for a typical token")

    def test_shortest_kept_counts_the_tickets_whose_pick_is_as_short_as_their_shortest_sample(self):
        two = [[("a", [-1.0]), ("b", [-1.0, -1.0])], [("c", [-1.0, -1.0]), ("d", [-1.0, -1.0, -1.0]), ("e", [-1.0, -1.0])]]
        self.assertEqual([shortest_kept(two, [two[0][0], two[1][0]]), shortest_kept(two, [two[0][1], two[1][2]]), shortest_kept(two, [two[0][1], two[1][1]]), shortest_kept([], []), shortest_kept(TICKETS, kept(TICKETS, tokens)),
                          shortest_kept([[("", []), ("x", [-1.0])]], [("", [])])],
                         [2, 1, 0, 0, 0, 1], "a pick that is level with the shortest sample counts, also when it is not the first of them")
        with self.assertRaises(ValueError):
            shortest_kept(two, [two[0][0]])
        with self.assertRaises(ValueError):
            shortest_kept(two[:1], [two[0][0], two[1][0]])

    def test_an_empty_sample_wins_as_shipped_and_is_never_kept_with_the_rule(self):
        empty = [[("", []), ("Yes.", [-0.10, -0.20])], [("No.", [-0.30, -0.40]), ("", [])]]
        self.assertEqual([total(("", [])), [pick[0] for pick in kept(empty, total)], per_token(("", [])), [pick[0] for pick in kept(empty, per_token)], kept([[("", []), ("also", [])]], per_token), shortest_kept(empty, kept(empty, total))],
                         [0, ["", ""], -math.inf, ["Yes.", "No."], [("", [])], 2],
                         "a sample without tokens has a total of 0, the highest that there is: as shipped it is kept wherever it stands; with the rule it has minus infinity, and is kept only when every sample is empty")

    def test_row_and_report_write_the_table_and_the_picks(self):
        self.assertEqual([row(sample) for sample in TICKETS[0]] + [row(("x", [-0.13] * 10)), row(("long", [-1.0] * 123))],
                         ["       2   -0.90    -0.45  Thanks.", "       7   -1.40    -0.20  Your refund was sent on Monday.", "      12   -8.40    -0.70  It can take a while, so please wait and see.", "      10   -1.30    -0.13  x",
                          "     123  -123.00    -1.00  long"])
        printed = io.StringIO()
        with contextlib.redirect_stdout(printed):
            result = report(TICKETS, kept(TICKETS, total))
        self.assertEqual([result, printed.getvalue()], [None, "  ticket 1   2 tokens  Thanks.\n  ticket 2   2 tokens  Sorry.\n  ticket 3   7 tokens  Yes, from ten to four.\n  the shortest sample of its ticket was kept 2 times of 3\n"])
        printed = io.StringIO()
        with contextlib.redirect_stdout(printed):
            report([[("a text of ten tokens", [-0.5] * 10), ("b", [-0.25])]], [("a text of ten tokens", [-0.5] * 10)])
        self.assertEqual(printed.getvalue(), "  ticket 1  10 tokens  a text of ten tokens\n  the shortest sample of its ticket was kept 0 times of 1\n")

    def test_inputs_are_not_modified(self):
        before = json.dumps(TICKETS)
        tickets = [list(samples) for samples in TICKETS]
        picks = kept(tickets, per_token)
        kept(tickets, total)
        shortest_kept(tickets, picks)
        with contextlib.redirect_stdout(io.StringIO()):
            report(tickets, picks)
        for sample in tickets[0]:
            row(sample)
        self.assertEqual([json.dumps(TICKETS), json.dumps(tickets), picks[0] is tickets[0][1]], [before, before, True], "a pick is the sample itself, and nothing is changed")


def tokens_of(pair):
    """A key for the constructs test: the second item of a pair."""
    return pair[1]


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: ticket 1 kept Done. which has 2 tokens, where samples of at least 5 tokens were there\n")

    def test_starter_check_catches_a_version_that_leaves_no_sample_when_none_is_long_enough(self):
        result = run_source_alone(edited(FILTER + "    return enough\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [1, "", "NOT OK: no sample of ticket 2 has 5 tokens, and none was left to choose from; when none is long enough, all stay in the choice\n"])

    def test_starter_check_catches_a_version_that_leaves_out_a_sample_of_exactly_the_least_number_of_tokens(self):
        result = run_source_alone(edited(FILTER.replace(">= least", "> least") + "    if not enough:\n        return samples\n    return enough\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: ticket 3 kept It is not clear to us what you mean. and not the sample of exactly 5 tokens; at least 5 means 5 or more\n"])

    def test_starter_check_catches_a_version_that_takes_samples_out_of_the_list_it_was_given(self):
        result = run_source_alone(edited("    for sample in samples:\n        if tokens(sample) < least:\n            samples.remove(sample)\n    return samples\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: the samples of ticket 1 were changed; build a new list, and leave the list of the ticket as it is\n"])

    def test_starter_check_catches_a_version_that_falls_back_to_one_sample(self):
        for body in (FILTER + "    if not enough:\n        return [max(samples, key=tokens)]\n    return enough\n", FILTER + "    if not enough:\n        return samples[:1]\n    return enough\n"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                             [1, "NOT OK: ticket 2 kept No. where no sample is long enough; then all of them are in the choice, and Yes. has the most per token\n"], body)

    def test_starter_check_catches_a_version_that_counts_the_letters_of_the_text(self):
        result = run_source_alone(edited(FILTER.replace("tokens(sample) >= least", "len(sample[0]) >= least") + "    if not enough:\n        return samples\n    return enough\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: ticket 1 kept Done. which has 2 tokens, where samples of at least 5 tokens were there\n"],
                         "Done. has five letters and two tokens")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        counted = ("    count = 0\n    for sample in samples:\n        if tokens(sample) >= least:\n            count += 1\n    if count == 0:\n        return samples\n" + FILTER + "    return enough\n")
        copied = "    enough = list(samples)\n    for sample in samples:\n        if tokens(sample) < least:\n            enough.remove(sample)\n    if enough:\n        return enough\n    return list(samples)\n"
        for body in (FILTER + "    return enough or samples\n", counted, copied):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], body)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_leaves_out_the_samples_that_are_too_short_and_keeps_all_when_none_is_long_enough(self):
        a, b, c, d = ("a", [-1.0]), ("b", [-1.0] * 5), ("c", [-1.0] * 4), ("d", [-1.0] * 9)
        given = [a, b, c, d]
        self.assertEqual([practice_answer.long_enough(given, 5), practice_answer.long_enough(given, 4), practice_answer.long_enough(given, 10), practice_answer.long_enough(given, 0), practice_answer.long_enough(given, 9), practice_answer.long_enough([], 5),
                          practice_answer.long_enough([a], 5), given, practice_answer.long_enough(given, 5) is given, starter.long_enough(given, 5)],
                         [[b, d], [b, c, d], [a, b, c, d], [a, b, c, d], [d], [], [a], [a, b, c, d], False, [a, b, c, d]],
                         "the samples that are long enough stay in their order; a least number that no sample reaches leaves all of them; the list that is given is not changed")
        picks = [[max(module.long_enough(list(samples), module.LEAST), key=module.per_token)[0] for samples in module.TICKETS] for module in (starter, practice_answer)]
        self.assertEqual([picks, starter.LEAST, [[len(logprobs) for text, logprobs in samples] for samples in starter.TICKETS]],
                         [[["Done.", "Yes.", "Ok."], ["Your order was shipped today.", "Yes.", "Please try that again."]], 5, [[2, 6, 6], [2, 2], [2, 5, 10]]],
                         "per token alone, the sample of two tokens is kept for all three tickets; with at least five tokens, it is kept only where no sample is longer")
        self.assertEqual([[module.per_token(("", [])), module.per_token(("x", [-0.5, -0.25, -0.75])), module.tokens(("", [])), module.tokens(("ab", [-1.0, -1.0]))] for module in (starter, practice_answer)], [[-math.inf, -0.5, 0, 2]] * 2,
                         "per_token and tokens of the practice files do what those of the worked example do")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def long_enough("), STUB.index('if __name__ == "__main__":')
        self.assertEqual(answer_text[answer_text.index("import math"):begin], STUB[STUB.index("import math"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for part in ("    text, logprobs = sample\n    if not logprobs:\n        return -math.inf\n    return sum(logprobs) / len(logprobs)\n", "    text, logprobs = sample\n    return len(logprobs)\n"):
            self.assertIn(part, lesson)
            self.assertIn(part, STUB, "per_token and tokens of the practice file are those of the worked example")
        self.assertEqual([all(len(logprobs) == len(text.split()) + text.count(".") for samples in starter.TICKETS for text, logprobs in samples), starter.TICKETS == practice_answer.TICKETS], [True, True])


class Fixtures(unittest.TestCase):
    def test_samples_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "samples.json").read_text(encoding="utf-8"))
        shape = lambda tickets: [[{"text": text, "logprobs": logprobs} for text, logprobs in samples] for samples in tickets]
        self.assertEqual([data["tickets"], data["practice"]], [shape(TICKETS), {"least": starter.LEAST, "tickets": shape(starter.TICKETS)}])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[(sample["text"], sample["logprobs"]) for sample in ticket["samples"]] for ticket in trace["tickets"]], [list(samples) for samples in TICKETS], "every sample with the log probabilities of its tokens")
        self.assertEqual([[[sample["text"] for sample in ticket["samples"]] for ticket in trace["tickets"]], [[sample["tokens"] for sample in ticket["samples"]] for ticket in trace["tickets"]],
                          [[sample["total"] for sample in ticket["samples"]] for ticket in trace["tickets"]], [[sample["each"] for sample in ticket["samples"]] for ticket in trace["tickets"]],
                          [[sample["short"] for sample in ticket["samples"]] for ticket in trace["tickets"]], [ticket["shipped"] for ticket in trace["tickets"]], [ticket["rule"] for ticket in trace["tickets"]], trace["shipped"], trace["rule"], trace["practice"]],
                         [[[text for text, logprobs in samples] for samples in TICKETS], [[2, 7, 12], [9, 2, 4], [7, 4, 13]], [[-0.9, -1.4, -8.4], [-1.98, -1.1, -2.0], [-1.05, -2.8, -3.85]], [[-0.45, -0.2, -0.7], [-0.22, -0.55, -0.5], [-0.15, -0.7, -0.296153846]],
                          [[True, False, False], [False, True, True], [False, True, False]], [0, 1, 0], [1, 0, 0], {"shortest": 2, "tokens": [2, 2, 7]}, {"shortest": 0, "tokens": [7, 9, 7], "probability": 0.818730753},
                          {"least": 5, "shipped": [{"text": "Done.", "tokens": 2, "each": -0.075}, {"text": "Yes.", "tokens": 2, "each": -0.2}, {"text": "Ok.", "tokens": 2, "each": -0.03}],
                           "answer": [{"text": "Your order was shipped today.", "tokens": 6, "each": -0.25}, {"text": "Yes.", "tokens": 2, "each": -0.2}, {"text": "Please try that again.", "tokens": 5, "each": -0.2}]}])


if __name__ == "__main__":
    unittest.main()
