"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every tally is compared with
an independent count that sorts the questions into four kinds by their two
verdicts (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, counted, expected, kinds, run_alone, run_source_alone
from judge_orders import practice_answer
from judge_orders.solution import VERDICTS, both_orders, first_picks, one_order, pick

STEADY = [("s1", "first", "second"), ("s2", "second", "first"), ("s3", "first", "second")]       # a judge that never changes its mind
POSITION = [("p1", "first", "first"), ("p2", "first", "first")]                                 # a judge that only reads the first answer


def tally(counter):
    return (counter["A"], counter["B"], counter["tie"])


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_questions_judged_in_both_orders(self):
        self.assertEqual([question for question, _, _ in VERDICTS], [f"q{number:02d}" for number in range(1, 13)])
        self.assertTrue(all(verdict in ("first", "second") for _, a_first, b_first in VERDICTS for verdict in (a_first, b_first)))
        self.assertEqual(kinds(VERDICTS), {"A twice": 4, "B twice": 3, "first twice": 5})

    def test_pick_turns_a_position_into_the_prompt_shown_there(self):
        self.assertEqual([pick("AB", "first"), pick("AB", "second"), pick("BA", "first"), pick("BA", "second")], ["A", "B", "B", "A"])

    def test_a_verdict_that_is_neither_first_nor_second_is_refused(self):
        for verdict in ("tie", "First", "", "A", None, 1):
            with self.assertRaises(ValueError) as caught:
                pick("AB", verdict)
            self.assertEqual(str(caught.exception), f"a verdict is first or second, not {verdict!r}")
        bad = VERDICTS[:3] + [("q99", "first", "neither")]
        for count in (both_orders, first_picks, lambda verdicts: one_order(verdicts, "BA"), practice_answer.half_points):
            with self.assertRaises(ValueError):
                count(bad)

    def test_what_shipped_counts_one_pass_and_gives_a_nine_to_three(self):
        shipped = one_order(VERDICTS, "AB")
        self.assertEqual(tally(shipped), (9, 3, 0))
        self.assertEqual((shipped["A"], shipped["B"]), counted(VERDICTS)["a_first_pass"])

    def test_both_orders_give_four_to_three_and_five_ties(self):
        fair = both_orders(VERDICTS)
        self.assertEqual(tally(fair), (4, 3, 5))
        self.assertEqual(tally(fair), counted(VERDICTS)["both"])
        self.assertEqual(sum(fair.values()), len(VERDICTS), "every question is a win for one prompt or a tie")

    def test_the_other_order_alone_gives_the_other_winner(self):
        turned = one_order(VERDICTS, "BA")
        self.assertEqual(tally(turned), (4, 8, 0))
        self.assertEqual((turned["A"], turned["B"]), counted(VERDICTS)["b_first_pass"])

    def test_the_judge_chose_the_first_answer_in_seventeen_of_twenty_four_judgments(self):
        self.assertEqual(first_picks(VERDICTS), 17)
        self.assertEqual(first_picks(VERDICTS), counted(VERDICTS)["first"])
        self.assertEqual(f"{17 / 24:.1%}", "70.8%")
        self.assertEqual((first_picks(STEADY), first_picks(POSITION), first_picks([("x", "second", "second")]), first_picks([])), (3, 4, 0, 0))

    def test_a_judge_that_never_changes_its_mind_gives_the_same_count_either_way(self):
        self.assertEqual(tally(both_orders(STEADY)), (2, 1, 0))
        self.assertEqual(tally(one_order(STEADY, "AB")), (2, 1, 0))
        self.assertEqual(tally(one_order(STEADY, "BA")), (2, 1, 0))

    def test_a_judge_that_only_reads_the_first_answer_decides_nothing(self):
        self.assertEqual(tally(one_order(POSITION, "AB")), (2, 0, 0), "one pass calls it a clean sweep for A")
        self.assertEqual(tally(one_order(POSITION, "BA")), (0, 2, 0), "and the other pass a clean sweep for B")
        self.assertEqual(tally(both_orders(POSITION)), (0, 0, 2))

    def test_a_counter_reads_zero_for_an_outcome_that_never_happened(self):
        fair = both_orders([("x", "first", "second")])
        self.assertEqual((fair["A"], fair["B"], fair["tie"]), (1, 0, 0))
        self.assertEqual(list(fair), ["A"], "reading a missing key does not add it")
        self.assertEqual(tally(both_orders([])), (0, 0, 0))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(VERDICTS)
        one_order(VERDICTS, "AB")
        both_orders(VERDICTS)
        first_picks(VERDICTS)
        practice_answer.half_points(VERDICTS)
        self.assertEqual(VERDICTS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its half_points replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def half_points(verdicts):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: every question is worth one point in all, so 12 questions give 12 points; got 24.0\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_reads_both_passes_as_if_a_came_first(self):
        same_order = '''def half_points(verdicts):
    points = {"A": 0.0, "B": 0.0}
    for question, a_first, b_first in verdicts:
        points[pick("AB", a_first)] += 0.5
        points[pick("AB", b_first)] += 0.5
    return points'''
        result = run_source_alone(self.edited_starter(same_order))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: A has 6.5 points and B has 5.5; got {'A': 8.5, 'B': 3.5}")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_scores_one_pass_only(self):
        one_pass = '''def half_points(verdicts):
    points = {"A": 0.0, "B": 0.0}
    for question, a_first, b_first in verdicts:
        points[pick("AB", a_first)] += 0.5
    return points'''
        result = run_source_alone(self.edited_starter(one_pass))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: every question is worth one point in all, so 12 questions give 12 points; got 6.0")
        self.assertEqual(result.stderr, "")

    def test_a_version_built_from_the_two_passes_also_prints_the_expected_output(self):
        passes = '''def half_points(verdicts):
    with_a_first = one_order(verdicts, "AB")
    with_b_first = one_order(verdicts, "BA")
    points = {}
    for prompt in ("A", "B"):
        points[prompt] = (with_a_first[prompt] + with_b_first[prompt]) / 2
    return points'''
        result = run_source_alone(self.edited_starter(passes))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_half_a_point_for_each_judgment(self):
        points = practice_answer.half_points
        self.assertEqual(points(VERDICTS), {"A": 6.5, "B": 5.5})
        self.assertEqual(points([("x", "first", "first")]), {"A": 0.5, "B": 0.5}, "the judge picked the first answer twice")
        self.assertEqual(points([("x", "second", "second")]), {"A": 0.5, "B": 0.5})
        self.assertEqual(points([("x", "first", "second")]), {"A": 1.0, "B": 0.0}, "a question decided the same way twice is a whole point")
        self.assertEqual(points([]), {"A": 0.0, "B": 0.0})
        self.assertEqual(points(STEADY), {"A": 2.0, "B": 1.0})
        fair = both_orders(VERDICTS)
        self.assertEqual(points(VERDICTS), {"A": fair["A"] + fair["tie"] / 2, "B": fair["B"] + fair["tie"] / 2}, "the wins, and half of every tie")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "from collections import Counter"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def half_points"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        verdicts = "# Each question was judged twice:"
        self.assertEqual(segment(starter, verdicts, "def half_points"), segment(text, verdicts, "def first_picks"), "the practice runs on the same verdicts, pick, and counts")


def lesson_input():
    return {"verdicts": [list(row) for row in VERDICTS]}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: for every
    question the prompt picked in each pass and the outcome, the three
    tallies, the first picks, and the practice answer's points, for the
    lesson's verdicts or any others. The animation's JavaScript port must
    reproduce this exactly."""
    verdicts = [tuple(row) for row in (data or lesson_input())["verdicts"]]
    questions = []
    for question, a_first, b_first in verdicts:
        once, again = pick("AB", a_first), pick("BA", b_first)
        questions.append({"question": question, "aFirst": once, "bFirst": again, "outcome": once if once == again else "tie"})
    shipped, turned, fair = one_order(verdicts, "AB"), one_order(verdicts, "BA"), both_orders(verdicts)
    points = practice_answer.half_points(verdicts)
    first = first_picks(verdicts)
    return {
        "questions": questions,
        "shipped": {"A": shipped["A"], "B": shipped["B"]},
        "turned": {"A": turned["A"], "B": turned["B"]},
        "both": {"A": fair["A"], "B": fair["B"], "tie": fair["tie"]},
        "first": {"picks": first, "judgments": 2 * len(verdicts), "percent": f"{100 * first / (2 * len(verdicts)):.1f}"},
        "practice": {"A": f"{points['A']:.1f}", "B": f"{points['B']:.1f}"},
    }


DURATIONS = [4.2, 4.2, 4.8, 5.0, 4.2, 4.4]   # the model's seconds for its six steps, in order


def captions(trace):
    """The six captions, as the model's buildTimeline writes them."""
    questions, shipped, turned, both, first, practice = (trace[key] for key in ("questions", "shipped", "turned", "both", "first", "practice"))
    leader = "A" if shipped["A"] >= shipped["B"] else "B"
    return [
        f"{len(questions)} questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.",
        f"What shipped counted that one pass: A wins {shipped['A']}, B wins {shipped['B']}. It looks like a clear lead for {leader}.",
        f"Now ask every question again, with B's answer shown first. This time the judge picks A {turned['A']} times and B {turned['B']} times: the lead has changed sides.",
        f"A prompt wins a question only when the judge picks it in both orders: A {both['A']}, B {both['B']}. On the other {both['tie']} the judge changed its mind with the order, and those are ties.",
        f"Over all {first['judgments']} judgments the judge chose the answer it read first {first['picks']} times, {first['percent']}%. One pass measured that habit as much as it measured the prompts.",
        f"Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets {practice['A']} points and B {practice['B']}.",
    ]


NAME = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")


def limits_broken(data):
    """Mirror of the model's refuseInput() and refuse(): every limit a set of
    verdicts breaks, in the model's order. Verdicts the lesson's functions
    cannot even read return their keys before the functions run."""
    keys = []
    verdicts = data.get("verdicts") if isinstance(data, dict) else None
    count = len(verdicts) if isinstance(verdicts, list) else 0
    if count < 2 or count > 12:
        return ["question count"]
    if not all(isinstance(row, list) and len(row) == 3 for row in verdicts):
        return ["rows"]
    if not all(isinstance(row[0], str) and len(row[0]) <= 10 and NAME.fullmatch(row[0]) for row in verdicts):
        keys.append("question names")
    if not all(row[1] in ("first", "second") and row[2] in ("first", "second") for row in verdicts):
        return keys + ["verdicts"]
    names = [row[0] for row in verdicts]
    if not keys and len(set(names)) != len(names):
        keys.append("repeated question")
    if keys:
        return keys
    trace = derive_trace(data)
    shipped, turned, first = trace["shipped"], trace["turned"], trace["first"]
    if shipped["A"] < 2 * shipped["B"]:
        keys.append("clear lead")
    if shipped["A"] > 9:
        keys.append("two digits")
    if turned["B"] <= turned["A"]:
        keys.append("lead kept")
    if turned["A"] == 1:
        keys.append("one time")
    if (1000 * first["picks"]) % count == 0 and (1000 * first["picks"] // count) % 2 == 1:
        keys.append("percent tie")
    return keys


# A question the judge decided for A in both orders is ("first", "second"); for B in both, ("second", "first"); for
# the answer it read first both times, ("first", "first"); and for the answer it read second, ("second", "second").
VERDICT_OF = {("A", "A"): ("first", "second"), ("B", "B"): ("second", "first"), ("A", "B"): ("first", "first"), ("B", "A"): ("second", "second")}


def pattern(a, b, t1, t2):
    """Questions decided for A twice a times, for B twice b times, for the first answer t1 times and for the second
    answer t2 times, named q1 on."""
    kinds_in_order = [("A", "A")] * a + [("B", "B")] * b + [("A", "B")] * t1 + [("B", "A")] * t2
    return {"verdicts": [[f"q{index}", *VERDICT_OF[kind]] for index, kind in enumerate(kinds_in_order, start=1)]}


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on verdicts.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_verdicts_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "verdicts.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"verdicts": [list(row) for row in VERDICTS]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([entry["outcome"] for entry in trace["questions"]], ["A", "tie", "B", "A", "tie", "tie", "B", "A", "tie", "B", "A", "tie"])
        self.assertEqual((trace["shipped"], trace["turned"], trace["both"]), ({"A": 9, "B": 3}, {"A": 4, "B": 8}, {"A": 4, "B": 3, "tie": 5}))
        self.assertEqual(trace["first"], {"picks": 17, "judgments": 24, "percent": "70.8"})
        self.assertEqual(trace["practice"], {"A": "6.5", "B": "5.5"})

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of verdicts: each stored trace is what the real
        functions give, every count agrees with the independent count of the four kinds, and every caption is
        pinned."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        for data, stored in zip(inputs, traces):
            self.assertEqual(stored, derive_trace(data))
            self.assertEqual(limits_broken(data), [])
            verdicts = [tuple(row) for row in data["verdicts"]]
            independent = counted(verdicts)
            self.assertEqual((stored["shipped"]["A"], stored["shipped"]["B"]), independent["a_first_pass"])
            self.assertEqual((stored["turned"]["A"], stored["turned"]["B"]), independent["b_first_pass"])
            self.assertEqual((stored["both"]["A"], stored["both"]["B"], stored["both"]["tie"]), independent["both"])
            self.assertEqual(stored["first"]["picks"], independent["first"])
            self.assertEqual([entry["question"] for entry in stored["questions"]], [row[0] for row in verdicts])
            for entry, (_, a_first, b_first) in zip(stored["questions"], verdicts):
                kind = {("first", "second"): "A", ("second", "first"): "B"}.get((a_first, b_first), "tie")
                self.assertEqual(entry["outcome"], kind, f"{entry['question']}: {a_first} and {b_first}")
        self.assertEqual([kinds([tuple(row) for row in data["verdicts"]]) for data in inputs],
                         [{"A twice": 1, "B twice": 2, "first twice": 6, "second twice": 1}, {"A twice": 3, "B twice": 1, "first twice": 4, "second twice": 1}])
        self.assertEqual([captions(trace) for trace in traces], [
            ["10 questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.",
             "What shipped counted that one pass: A wins 7, B wins 3. It looks like a clear lead for A.",
             "Now ask every question again, with B's answer shown first. This time the judge picks A 2 times and B 8 times: the lead has changed sides.",
             "A prompt wins a question only when the judge picks it in both orders: A 1, B 2. On the other 7 the judge changed its mind with the order, and those are ties.",
             "Over all 20 judgments the judge chose the answer it read first 15 times, 75.0%. One pass measured that habit as much as it measured the prompts.",
             "Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets 4.5 points and B 5.5."],
            ["9 questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.",
             "What shipped counted that one pass: A wins 7, B wins 2. It looks like a clear lead for A.",
             "Now ask every question again, with B's answer shown first. This time the judge picks A 4 times and B 5 times: the lead has changed sides.",
             "A prompt wins a question only when the judge picks it in both orders: A 3, B 1. On the other 5 the judge changed its mind with the order, and those are ties.",
             "Over all 18 judgments the judge chose the answer it read first 12 times, 66.7%. One pass measured that habit as much as it measured the prompts.",
             "Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets 5.5 points and B 3.5."],
        ])
        self.assertEqual(captions(derive_trace())[1], "What shipped counted that one pass: A wins 9, B wins 3. It looks like a clear lead for A.")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """limits_broken mirrors the model's refuseInput() and refuse() and names every limit a set of verdicts breaks,
        in the model's order; each limit sits beside a set that fits at its edge. The model's test holds the same
        cases, and goes through the same counts."""
        own = lesson_input()
        second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

        def changed(data, edit):
            out = copy.deepcopy(data)
            edit(out)
            return out

        def renamed(data, index, name):
            return changed(data, lambda out: out["verdicts"][index].__setitem__(0, name))

        def verdict(data, index, column, value):
            return changed(data, lambda out: out["verdicts"][index].__setitem__(column, value))

        cases = [
            (["question count"], "one question", {"verdicts": [["q1", "first", "first"]]}),
            ([], "two questions", pattern(0, 0, 2, 0)),
            ([], "twelve questions, A winning 9 as shipped", own),
            (["question count"], "thirteen questions", changed(own, lambda out: out["verdicts"].append(["q13", "first", "first"]))),
            (["question count"], "verdicts given as text", {"verdicts": "q01 first second"}),
            (["rows"], "a row of two entries", changed(own, lambda out: out["verdicts"].__setitem__(0, ["q01", "first"]))),
            (["rows"], "a row given as text", changed(own, lambda out: out["verdicts"].__setitem__(0, "q01 first second"))),
            ([], "a name of ten characters", renamed(second, 0, "refund-now")),
            (["question names"], "a name of eleven characters", renamed(second, 0, "refund-fast")),
            (["question names"], "a name with a capital", renamed(second, 0, "Refund")),
            (["question names"], "a name with a space", renamed(second, 0, "refund now")),
            (["question names"], "a name that ends in a hyphen", renamed(second, 0, "refund-")),
            (["question names"], "a name given as a number", renamed(own, 0, 1)),
            (["verdicts"], "a verdict of tie", verdict(own, 0, 1, "tie")),
            (["verdicts"], "a verdict in capitals", verdict(own, 0, 2, "First")),
            (["repeated question"], "a question twice, four rows apart", renamed(second, 4, "refund")),
            ([], "as shipped, A wins exactly twice as many as B", pattern(3, 3, 5, 1)),
            (["clear lead"], "as shipped, A wins one short of twice as many as B", pattern(3, 3, 4, 1)),
            (["clear lead", "lead kept"], "a judge that favors the answer it reads second", pattern(3, 4, 0, 5)),
            (["two digits"], "as shipped, A wins 10", pattern(2, 2, 8, 0)),
            (["lead kept"], "the other pass even", pattern(5, 3, 3, 1)),
            ([], "the other pass one ahead for B", pattern(5, 3, 3, 0)),
            (["one time"], "the other pass picks A once", pattern(1, 1, 5, 0)),
            ([], "the other pass never picks A", pattern(0, 2, 5, 0)),
            ([], "the other pass picks A twice", second),
            (["percent tie"], "a percent of 81.25, halfway, which Python writes 81.2 and JavaScript 81.3", pattern(2, 1, 5, 0)),
            ([], "a percent of 68.18, near a halfway", pattern(3, 2, 5, 1)),
        ]
        for keys, label, data in cases:
            with self.subTest(label):
                self.assertEqual(limits_broken(data), keys)
        fitting = [(label, data) for keys, label, data in cases if not keys]
        self.assertEqual((len(cases), len(fitting)), (27, 8))
        self.assertEqual([len(renamed(second, 0, "refund-now")["verdicts"][0][0]), len("refund-fast")], [10, 11], "the names are as long as their labels say")
        speeds = [max(len(caption) / seconds for caption, seconds in zip(captions(derive_trace(data)), DURATIONS)) for _, data in fitting]
        self.assertEqual(round(max(speeds), 1), 35.2)
        # What the edge of the percent stands on: Python writes 81.25 as 81.2, to even, where JavaScript's toFixed
        # writes 81.3; and 68.18 is no halfway.
        self.assertEqual((f"{100 * 13 / 16:.1f}", f"{100 * 15 / 22:.1f}"), ("81.2", "68.2"))
        # Every count of two to twelve questions, as the four kinds: how many the figure draws, by the number of
        # questions. The model's test goes through the same counts and finds the same.
        fits = [0] * 13
        for a in range(13):
            for b in range(13 - a):
                for t1 in range(13 - a - b):
                    for t2 in range(13 - a - b - t1):
                        if 2 <= a + b + t1 + t2 and not limits_broken(pattern(a, b, t1, t2)):
                            fits[a + b + t1 + t2] += 1
        self.assertEqual(fits, [0, 0, 1, 2, 2, 5, 9, 15, 8, 33, 29, 29, 34])
        self.assertEqual(sum(fits), 167)


if __name__ == "__main__":
    unittest.main()
