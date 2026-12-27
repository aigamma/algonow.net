"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the softmax is compared with
one made another way, and the six tickets with the seeded student that they
come from (lesson_support.py). That student is served on 2,000 tickets beside
this file, in test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, PAGE, expected, run_alone, run_source_alone, scores_of, shares_another_way, world
from serving_temperature import practice_answer, starter
from serving_temperature.solution import LABELS, LEAST, SCORES, TRAINED_AT, answer, as_shipped, by_the_rule, said, softmax


def near(values, places=4):
    return [round(value, places) for value in values]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_tickets_of_the_seeded_student(self):
        teacher, student, held = world()
        self.assertEqual([[round(value, 1) + 0.0 for value in scores_of(student, held[place][0])] for place in PAGE], list(SCORES.values()), "the scores on the page are those of six tickets of the measurement, to one decimal")
        self.assertEqual([list(SCORES), {len(scores) for scores in SCORES.values()}, LABELS, TRAINED_AT, LEAST, [LABELS[held[place][1]] for place in PAGE]],
                         [["t1", "t2", "t3", "t4", "t5", "t6"], {3}, ("billing", "access", "bug"), 4.0, 0.9, ["billing", "access", "access", "bug", "billing", "access"]], "the right label of the last ticket is access: the student is wrong there, and unsure")

    def test_the_python_constructs_do_what_the_page_says(self):
        def heat(value, temperature=1.0):
            return value / temperature

        seen = []
        for ticket, scores in {"a": [1, 2], "b": [3, 4]}.items():
            seen.append((ticket, scores[1]))
        count = 0
        count += True
        count += False
        count += 3 == 3
        label, sure, alone = ("bug", 0.5, False)
        self.assertEqual([heat(8.0), heat(8.0, 4.0), heat(8.0, temperature=2.0), seen, count, [0.2, 0.7, 0.1].index(max([0.2, 0.7, 0.1])), [0.5, 0.5].index(0.5), (label, sure, alone), f"{'t1':<6}|{'bug':<7}|{0.6583:.2f}|{'asks':<5}|", f"{4.0:.0f} {0.9:.2f}"],
                         [8.0, 2.0, 4.0, [("a", 2), ("b", 4)], 2, 1, 0, ("bug", 0.5, False), "t1    |bug    |0.66|asks |", "4 0.90"], "an argument with a default can be left out, handed over by its place, or handed over by its name")

    def test_softmax_turns_scores_into_shares_and_a_temperature_flattens_them(self):
        self.assertEqual([near(softmax([3.6, -2.0, -1.6])), near(softmax([3.6, -2.0, -1.6], 4.0)), near(softmax([1.8, 1.4, -3.2])), near(softmax([1.8, 1.4, -3.2], 4.0)), softmax([0.0, 0.0]), softmax([5.0]), softmax([1000.0, 0.0]), softmax([-1000.0, 0.0]), near(softmax([2.0, 1.0], 1000000.0))],
                         [[0.9909, 0.0037, 0.0055], [0.6583, 0.1623, 0.1794], [0.5963, 0.3997, 0.004], [0.4563, 0.4129, 0.1307], [0.5, 0.5], [1.0], [1.0, 0.0], [0.0, 1.0], [0.5, 0.5]], "a temperature of 4 flattens 0.99 to 0.66; a very high one makes all shares alike")
        self.assertEqual([round(math.exp(-5.6), 3), round(math.exp(-5.2), 3), round(math.exp(-1.4), 3), round(math.exp(-1.3), 3), near(softmax([3.6, -2.0, -1.6]), 2), near(softmax([3.6, -2.0, -1.6], 4.0), 2)], [0.004, 0.006, 0.247, 0.273, [0.99, 0.0, 0.01], [0.66, 0.16, 0.18]], "the trace on the page")
        for scores in SCORES.values():
            self.assertAlmostEqual(sum(softmax(scores)), 1.0, places=12)
            self.assertAlmostEqual(sum(softmax(scores, TRAINED_AT)), 1.0, places=12)
            self.assertEqual([softmax(scores), softmax(scores, temperature=TRAINED_AT)], [softmax(scores, 1.0), softmax(scores, TRAINED_AT)])
            tops = [max(softmax(scores, temperature)) for temperature in (0.5, 1.0, 2.0, 4.0, 8.0)]
            self.assertEqual(tops, sorted(tops, reverse=True), "the higher the temperature, the smaller the largest share")

    def test_softmax_agrees_with_one_made_another_way(self):
        rng = random.Random(1191)
        for case in range(300):
            scores = [round(12 * rng.random() - 6, 2) for _ in range(2 + int(rng.random() * 5))]
            temperature = [0.5, 1.0, 2.0, 4.0, 7.5][int(rng.random() * 5)]
            for mine, other, scaled in zip(softmax(scores, temperature), shares_another_way(scores, temperature), softmax([score / temperature for score in scores])):
                self.assertAlmostEqual(mine, other, places=12, msg=f"case {case}")
                self.assertAlmostEqual(mine, scaled, places=12, msg="a temperature divides the scores, and nothing else")

    def test_as_shipped_no_ticket_is_sure_enough_to_be_answered_alone(self):
        got = [answer(as_shipped(scores), LEAST) for scores in SCORES.values()]
        self.assertEqual([near([sure for label, sure, alone in got]), [alone for label, sure, alone in got], [label for label, sure, alone in got], as_shipped([2.0, 1.0]) == softmax([2.0, 1.0], 4.0)],
                         [[0.6583, 0.5515, 0.5511, 0.5507, 0.4563, 0.4204], [False] * 6, ["billing", "access", "access", "bug", "billing", "bug"], True], "the highest confidence is 0.66, and three tickets all look 0.55 sure")

    def test_by_the_rule_three_of_six_tickets_are_answered_alone(self):
        got = [answer(by_the_rule(scores), LEAST) for scores in SCORES.values()]
        self.assertEqual([near([sure for label, sure, alone in got]), [alone for label, sure, alone in got], [label for label, sure, alone in got], by_the_rule([2.0, 1.0]) == softmax([2.0, 1.0])],
                         [[0.9909, 0.9479, 0.919, 0.8574, 0.5963, 0.5399], [True, True, True, False, False, False], ["billing", "access", "access", "bug", "billing", "bug"], True])

    def test_the_temperature_never_changes_the_label(self):
        rng = random.Random(1192)
        for case in range(500):
            scores = [round(12 * rng.random() - 6, 2) for _ in range(3)]
            labels = {answer(softmax(scores, temperature), LEAST)[0] for temperature in (0.25, 1.0, 2.0, 4.0, 16.0)}
            self.assertEqual(len(labels), 1, f"case {case}: {scores}")

    def test_at_a_temperature_of_four_a_label_needs_four_times_the_lead(self):
        self.assertEqual([round(math.log(18), 2), round(4 * math.log(18), 2), softmax([2.9, 0.0, 0.0])[0] >= LEAST, softmax([2.8, 0.0, 0.0])[0] >= LEAST, softmax([11.6, 0.0, 0.0], 4.0)[0] >= LEAST, softmax([11.5, 0.0, 0.0], 4.0)[0] >= LEAST,
                          round(max(sorted(scores)[-1] - sorted(scores)[-2] for scores in SCORES.values()), 1)],
                         [2.89, 11.56, True, False, True, False, 5.2], "with three labels a share of 0.90 takes a lead of 2.9 over both others at a temperature of 1, and of 11.6 at 4; no label of the six tickets leads the next one by more than 5.2")

    def test_answer_gives_the_label_how_sure_and_whether_alone(self):
        self.assertEqual([answer([0.05, 0.9, 0.05], 0.9), answer([0.05, 0.89, 0.06], 0.9), answer([0.5, 0.5, 0.0], 0.5), answer([0.2, 0.3, 0.5], 0.0), answer([1.0, 0.0, 0.0], 1.0), said(True), said(False)],
                         [("access", 0.9, True), ("access", 0.89, False), ("billing", 0.5, True), ("bug", 0.5, True), ("billing", 1.0, True), "alone", "asks"], "a share of exactly the threshold answers alone, and of two equal shares the first label is given")

    def test_a_lower_threshold_lets_more_tickets_through_but_does_not_make_the_shares_right(self):
        def alone(way, least):
            return sum(1 for scores in SCORES.values() if answer(way(scores), least)[2])

        self.assertEqual([[alone(as_shipped, least) for least in (0.4, 0.5, 0.55, 0.6, 0.7, 0.9)], [alone(by_the_rule, least) for least in (0.4, 0.5, 0.55, 0.6, 0.7, 0.9)]], [[6, 4, 4, 1, 0, 0], [6, 6, 5, 4, 4, 3]],
                         "as shipped a threshold of 0.55 lets four tickets through, among them one that is 0.86 sure with a plain softmax and none that is 0.60 sure")

    def test_inputs_are_not_modified(self):
        scores = {ticket: list(values) for ticket, values in SCORES.items()}
        for values in SCORES.values():
            answer(as_shipped(values), LEAST)
            answer(by_the_rule(values), LEAST)
        self.assertEqual([SCORES, softmax(SCORES["t1"]) is SCORES["t1"]], [scores, False])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its softmax and its softened replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def softmax(scores, temperature=1.0):")
        end = source.index("def near(one, other):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    BODY = '''    top = max(scores)
    weights = []
    for score in scores:
        weights.append(math.exp((score - top) / temperature))
    total = sum(weights)
    shares = []
    for weight in weights:
        shares.append(weight / total)
    return shares
'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: softmax(scores, 4.0) is taken; a temperature without its name has to be refused\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.TRAINED_AT, near(starter.softmax([2.0, 1.0], 4.0)), near(starter.softened([2.0, 1.0])), starter.softmax([3.6, -2.0, -1.6]) == softmax([3.6, -2.0, -1.6])], [4.0, [0.5622, 0.4378], [0.5622, 0.4378], True],
                         "as shipped the practice file has the softmax of the worked example: the temperature is taken with or without its name")

    def test_starter_check_catches_a_version_that_gives_the_temperature_another_name(self):
        body = "def softmax(scores, *, heat=1.0):\n    temperature = heat\n" + self.BODY + "\n\ndef softened(scores):\n    return softmax(scores, heat=TRAINED_AT)"
        self.assertEqual(self.first_line_of(body), "NOT OK: softmax(scores, temperature=4.0) gives about [0.5622, 0.4378]; got None")

    def test_starter_check_catches_a_version_without_a_default(self):
        body = "def softmax(scores, *, temperature):\n" + self.BODY + "\n\ndef softened(scores):\n    return softmax(scores, temperature=TRAINED_AT)"
        self.assertEqual(self.first_line_of(body), "NOT OK: softmax(scores) is a plain softmax, about [0.7311, 0.2689]; got None")

    def test_starter_check_catches_a_version_whose_training_code_still_gives_no_name(self):
        body = "def softmax(scores, *, temperature=1.0):\n" + self.BODY + "\n\ndef softened(scores):\n    return softmax(scores, TRAINED_AT)"
        self.assertEqual(self.first_line_of(body), "NOT OK: the training code hands the temperature over by its name; got None")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = "def softmax(scores, *rest, temperature=1.0):\n    if rest:\n        raise TypeError(\"the temperature has to be named\")\n" + self.BODY + "\n\ndef softened(scores):\n    return softmax(scores, temperature=TRAINED_AT)"
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_temperature_by_its_name_only(self):
        with self.assertRaises(TypeError):
            practice_answer.softmax([2.0, 1.0], 4.0)
        with self.assertRaises(TypeError):
            practice_answer.softmax([2.0, 1.0], 1.0)
        self.assertEqual([near(practice_answer.softmax([2.0, 1.0], temperature=4.0)), near(practice_answer.softmax([2.0, 1.0])), near(practice_answer.softened([2.0, 1.0])), practice_answer.TRAINED_AT], [[0.5622, 0.4378], [0.7311, 0.2689], [0.5622, 0.4378], 4.0])
        for scores in SCORES.values():
            self.assertEqual([practice_answer.softmax(scores), practice_answer.softmax(scores, temperature=TRAINED_AT), practice_answer.softened(scores)], [softmax(scores), softmax(scores, TRAINED_AT), softmax(scores, TRAINED_AT)], "the numbers are those of the worked example")
        self.assertEqual([practice_answer.near([1.0, 2.0], [1.0, 2.00004]), practice_answer.near([1.0, 2.0], [1.0, 2.0001]), practice_answer.near([1.0], [1.0, 2.0]), practice_answer.near([2.0, 1.0], [1.0, 2.0]), practice_answer.near([1.0, 2.0001], [1.0, 2.0])], [True, False, False, False, False])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer_text.count("# --- answer begins ---"), answer_text.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer_text, "import math", "# --- answer begins ---"), segment(source, "import math", "def softmax(scores, temperature=1.0):"))
        self.assertEqual(segment(answer_text, "def near(one, other):"), segment(source, "def near(one, other):"))
        self.assertEqual(segment(source, "    top = max(scores)", "def softened(scores):"), segment(solution, "    top = max(scores)", "def as_shipped(scores):"), "the practice file has the softmax of the worked example, line for line")
        self.assertEqual(segment(answer_text, "    top = max(scores)", "def softened(scores):"), segment(solution, "    top = max(scores)", "def as_shipped(scores):"))
        self.assertIn("    return softmax(scores, TRAINED_AT)\n\n\ndef near", source)


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    ticket its scores, and as shipped and with the rule its shares, its
    label, how sure the student is, and whether it answers alone; the
    counts; and the three calls of the practice variation. Numbers are
    rounded to six decimals."""
    def way(scores, shares):
        label, sure, alone = answer(shares, LEAST)
        return {"shares": [round(share, 6) for share in shares], "label": label, "sure": round(sure, 6), "alone": alone}
    tickets = [{"name": ticket, "scores": scores, "shipped": way(scores, as_shipped(scores)), "rule": way(scores, by_the_rule(scores))} for ticket, scores in SCORES.items()]
    scores = [2.0, 1.0]
    return {"trainedAt": TRAINED_AT, "least": LEAST, "labels": list(LABELS), "tickets": tickets,
            "aloneShipped": sum(1 for ticket in tickets if ticket["shipped"]["alone"]), "aloneRule": sum(1 for ticket in tickets if ticket["rule"]["alone"]),
            "same": sum(1 for ticket in tickets if ticket["shipped"]["label"] == ticket["rule"]["label"]), "highest": max(ticket["shipped"]["sure"] for ticket in tickets),
            "practice": {"scores": scores, "byName": [round(share, 6) for share in practice_answer.softmax(scores, temperature=TRAINED_AT)], "plain": [round(share, 6) for share in practice_answer.softmax(scores)],
                         "trained": [round(share, 6) for share in practice_answer.softened(scores)]}}


class AnimationFixtures(unittest.TestCase):
    def test_scores_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "scores.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"trainedAt": TRAINED_AT, "least": LEAST, "labels": list(LABELS), "scores": SCORES, "practice": {"scores": [2.0, 1.0]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["aloneShipped"], trace["aloneRule"], trace["same"], trace["highest"], trace["tickets"][0]["shipped"], trace["tickets"][0]["rule"], [ticket["rule"]["alone"] for ticket in trace["tickets"]], trace["practice"]],
                         [0, 3, 6, 0.658272, {"shares": [0.658272, 0.162328, 0.1794], "label": "billing", "sure": 0.658272, "alone": False}, {"shares": [0.99087, 0.003664, 0.005466], "label": "billing", "sure": 0.99087, "alone": True},
                          [True, True, True, False, False, False], {"scores": [2.0, 1.0], "byName": [0.562177, 0.437823], "plain": [0.731059, 0.268941], "trained": [0.562177, 0.437823]}])


if __name__ == "__main__":
    unittest.main()
