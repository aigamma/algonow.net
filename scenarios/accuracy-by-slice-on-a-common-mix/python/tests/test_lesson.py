"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every accuracy is compared
with the same number recounted ticket by ticket in exact fractions
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import re
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, exact_by_slice, exact_on_mix, exact_overall, exact_pooled_mix, expected, run_alone, run_source_alone
from slice_accuracy import practice_answer
from slice_accuracy.solution import MIX, RESULTS, by_slice, on_mix, overall


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_prompts_run_on_different_samples(self):
        self.assertEqual(len(RESULTS), 4)
        run_on = {}
        for name, part, hits, count in RESULTS:
            self.assertLessEqual(hits, count)
            run_on.setdefault(name, {})[part] = count
        self.assertEqual(run_on, {"A": {"billing": 10, "outage": 30}, "B": {"billing": 30, "outage": 10}})
        self.assertEqual({name: sum(parts.values()) for name, parts in run_on.items()}, {"A": 40, "B": 40}, "both prompts were run on 40 tickets")
        self.assertEqual(MIX, {"billing": 0.6, "outage": 0.4})

    def test_the_overall_accuracy_that_shipped(self):
        self.assertAlmostEqual(overall(RESULTS, "A"), 0.525, places=12)
        self.assertAlmostEqual(overall(RESULTS, "B"), 0.675, places=12)
        self.assertEqual((exact_overall(RESULTS, "A"), exact_overall(RESULTS, "B")), (Fraction(21, 40), Fraction(27, 40)))

    def test_the_accuracy_by_slice(self):
        self.assertEqual(by_slice(RESULTS, "A"), {"billing": 0.9, "outage": 0.4})
        self.assertEqual(by_slice(RESULTS, "B"), {"billing": 0.8, "outage": 0.3})
        for name in ("A", "B"):
            self.assertEqual({part: Fraction(str(rate)) for part, rate in by_slice(RESULTS, name).items()}, exact_by_slice(RESULTS, name))
        self.assertEqual(by_slice([("A", "x", 1, 2), ("B", "x", 0, 9), ("A", "x", 2, 2)], "A"), {"x": 0.75}, "two rows for one prompt and slice are added up")
        self.assertEqual(by_slice(RESULTS, "nobody"), {}, "a prompt with no rows has no slices")

    def test_the_accuracy_on_a_common_mix(self):
        self.assertAlmostEqual(on_mix(RESULTS, "A", MIX), 0.70, places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", MIX), 0.60, places=12)
        for name in ("A", "B"):
            self.assertAlmostEqual(on_mix(RESULTS, name, MIX), float(exact_on_mix(RESULTS, name, MIX)), places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "A", {"billing": 1.0}), 0.9, places=12, msg="a mix of one slice is that slice")
        self.assertAlmostEqual(on_mix(RESULTS, "A", {"outage": 1.0, "billing": 0.0}), 0.4, places=12)

    def test_the_overall_accuracy_is_the_accuracy_on_each_prompts_own_mix(self):
        self.assertAlmostEqual(on_mix(RESULTS, "A", {"billing": 0.25, "outage": 0.75}), overall(RESULTS, "A"), places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", {"billing": 0.75, "outage": 0.25}), overall(RESULTS, "B"), places=12)

    def test_a_prompt_ahead_in_every_slice_is_ahead_on_every_mix(self):
        for tenths in range(0, 11):
            mix = {"billing": tenths / 10, "outage": (10 - tenths) / 10}
            self.assertAlmostEqual(on_mix(RESULTS, "A", mix) - on_mix(RESULTS, "B", mix), 0.10, places=12)

    def test_invalid_inputs_are_rejected(self):
        for mix in ({"billing": 0.5, "outage": 0.3}, {"billing": 0.7, "outage": 0.7}, {}):
            with self.assertRaises(ValueError) as caught:
                on_mix(RESULTS, "A", mix)
            self.assertEqual(str(caught.exception), "the shares of the mix must add up to 1")
        with self.assertRaises(ValueError) as caught:
            on_mix(RESULTS, "A", {"billing": 0.5, "refund": 0.5})
        self.assertEqual(str(caught.exception), "prompt A was not run on refund tickets")
        with self.assertRaises(ValueError) as caught:
            overall(RESULTS, "C")
        self.assertEqual(str(caught.exception), "prompt C was run on no tickets")
        with self.assertRaises(ValueError) as caught:
            by_slice([("A", "billing", 0, 0)], "A")
        self.assertEqual(str(caught.exception), "prompt A was run on no billing tickets")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((RESULTS, MIX))
        overall(RESULTS, "A")
        by_slice(RESULTS, "B")
        on_mix(RESULTS, "A", MIX)
        practice_answer.pooled_mix(RESULTS)
        self.assertEqual((RESULTS, MIX), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its pooled_mix replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def pooled_mix(results):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected the pooled mix to be half billing and half outage; got {'billing': 0.6, 'outage': 0.4}\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_gives_every_slice_the_same_share(self):
        even = '''def pooled_mix(results):
    mix = {}
    for name, part, hits, count in results:
        mix[part] = 0.0
    for part in mix:
        mix[part] = 1 / len(mix)
    return mix'''
        result = run_source_alone(self.edited_starter(even))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: 3 refund tickets and 1 login ticket are a mix of 0.75 and 0.25; got {'refund': 0.5, 'login': 0.5}")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_setdefault_also_prints_the_expected_output(self):
        other = '''def pooled_mix(results):
    counts = {}
    for name, part, hits, count in results:
        counts.setdefault(part, 0)
        counts[part] += count
    everything = sum(counts.values())
    mix = {}
    for part in counts:
        mix[part] = counts[part] / everything
    return mix'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_mix_from_all_the_tickets(self):
        mix = practice_answer.pooled_mix(RESULTS)
        self.assertEqual(mix, {"billing": 0.5, "outage": 0.5})
        self.assertEqual({part: Fraction(str(share)) for part, share in mix.items()}, exact_pooled_mix(RESULTS))
        self.assertAlmostEqual(on_mix(RESULTS, "A", mix), 0.65, places=12)
        self.assertAlmostEqual(on_mix(RESULTS, "B", mix), 0.55, places=12)
        self.assertEqual(practice_answer.pooled_mix([("A", "refund", 1, 3), ("B", "login", 0, 1)]), {"refund": 0.75, "login": 0.25})
        self.assertEqual(practice_answer.pooled_mix(RESULTS[::-1]), {"outage": 0.5, "billing": 0.5}, "the order of the rows changes only the order of the keys")
        for results in ([], [("A", "billing", 0, 0)]):
            with self.assertRaises(ValueError) as caught:
                practice_answer.pooled_mix(results)
            self.assertEqual(str(caught.exception), "there are no tickets to take a mix from")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# One row per prompt and slice"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def pooled_mix"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def by_slice"), segment(solution, first, "def overall"), "the practice runs on the same rows and the same mix")
        self.assertEqual(segment(starter, "def by_slice", "def pooled_mix"), segment(solution, "def by_slice", 'if __name__ == "__main__":'), "with the same by_slice and on_mix")


def six(value):
    return round(float(value), 6)


PROMPTS = ("A", "B")


def derive_trace(results=RESULTS, mix=MIX, prompts=PROMPTS):
    """Everything the animation needs, from the real functions: the rows, and
    for each prompt its overall accuracy, its accuracy in each slice, the
    share of each slice in the sample it was run on, and its accuracy on the
    common mix and on the pooled mix of the practice answer. Floats carry six
    decimals. The animation's JavaScript port must reproduce this exactly."""
    results = [tuple(row) for row in results]
    pooled = practice_answer.pooled_mix(results)
    traced = []
    for name in prompts:
        run_on = {}
        for prompt, part, hits, count in results:
            if prompt == name:
                run_on[part] = run_on.get(part, 0) + count
        total = sum(run_on.values())
        traced.append({"name": name, "overall": six(overall(results, name)),
                       "slices": {part: six(rate) for part, rate in by_slice(results, name).items()},
                       "sample": {part: six(count / total) for part, count in run_on.items()}, "tickets": total,
                       "onMix": six(on_mix(results, name, mix)), "onPooled": six(on_mix(results, name, pooled))})
    return {
        "rows": [list(row) for row in results],
        "mix": dict(mix),
        "prompts": traced,
        "practice": {"pooled": {part: six(share) for part, share in pooled.items()}},
    }


def trace_of(data):
    """The trace of one set of counts as the fixtures store it."""
    return derive_trace(data["results"], data["mix"], data["prompts"])


def rounded(value):
    """JavaScript's Math.round: halves go up."""
    return math.floor(value + 0.5)


def percent(value):
    return f"{value * 100:.1f}%"


def whole(value):
    return f"{rounded(value * 100)}%"


def points(value):
    return f"{abs(value) * 100:.1f}"


def captions(trace):
    """The seven captions of a trace, written as the figure's model writes them."""
    a, b = trace["prompts"]
    parts = list(a["slices"])
    pooled = trace["practice"]["pooled"]

    def right(prompt):
        return sum(row[2] for row in trace["rows"] if row[0] == prompt["name"])

    mix_text = " and ".join(f"{whole(share)} {part}" for part, share in trace["mix"].items())
    easy = max(parts, key=lambda part: a["slices"][part])
    return [
        f"Two prompts for the same router. Prompt {a['name']} was run on {a['tickets']} tickets and got {right(a)} right. "
        f"Prompt {b['name']} was run on {b['tickets']} other tickets and got {right(b)} right.",
        f"What shipped compared those totals: {a['name']} {percent(a['overall'])}, {b['name']} {percent(b['overall'])}. "
        f"{b['name']} looks better by {points(b['overall'] - a['overall'])} points, so {b['name']} shipped.",
        "Now split the tickets by kind. " + " ".join(f"On {part} tickets {a['name']} is right {percent(a['slices'][part])} of the time "
                                                     f"and {b['name']} {percent(b['slices'][part])}." for part in parts)
        + f" {a['name']} is better at both.",
        f"The totals mislead because the samples differ. {a['name']} was run on {whole(a['sample'][easy])} {easy} tickets, which are easy, "
        f"and {b['name']} on {whole(b['sample'][easy])}. So the total of {b['name']} is mostly easy tickets.",
        f"Put both prompts on the same mix, {mix_text} as in real traffic: {a['name']} scores {percent(a['onMix'])} and {b['name']} {percent(b['onMix'])}.",
        f"{a['name']} is ahead by {points(a['onMix'] - b['onMix'])} points on this mix, and on any other, because it is ahead by that much "
        f"in every slice. The {points(b['overall'] - a['overall'])} points for {b['name']} came from the samples, not from the prompt.",
        f"Practice variation: when the real mix is not known, take it from all {a['tickets'] + b['tickets']} tickets that were run. "
        f"That pooled mix is {whole(pooled[parts[0]])} {parts[0]}, and on it {a['name']} scores {percent(a['onPooled'])} and {b['name']} {percent(b['onPooled'])}.",
    ]


FULL_H, STRIP_W, EM = 172, 420, 0.62           # a bar of 100% is FULL_H tall; a strip is STRIP_W wide; a character at most EM of the font


def limits_broken(trace):
    """The limits refuse() in the figure's model enforces, by name and in its
    order. The model stops at the first; a further input must break none.
    Past a broken limit that the rest cannot be judged without, the list ends."""
    rows, mix, prompts = trace["rows"], trace["mix"], trace["prompts"]
    if len(prompts) != 2:
        return ["two prompts"]
    broken = []
    a, b = prompts
    if any(not (isinstance(prompt["name"], str) and re.fullmatch(r"[A-Z][A-Za-z0-9]{0,2}", prompt["name"])) for prompt in prompts):
        broken.append("name")
    if any(row[0] not in (a["name"], b["name"]) for row in rows):
        broken.append("stranger")
    parts, others = list(a["slices"]), list(b["slices"])
    if len(parts) != 2 or len(others) != 2 or any(part not in parts for part in others):
        return broken + ["same kinds"]
    if any(not re.fullmatch(r"[a-z]{1,8}", part) for part in parts):
        broken.append("kind name")

    def counted(value):
        return isinstance(value, (int, float)) and not isinstance(value, bool) and float(value).is_integer()

    if any(not (counted(hits) and counted(run) and 0 <= hits <= run) for _, _, hits, run in rows):
        broken.append("counts")
    if list(mix) != parts:
        return broken + ["mix order"]
    if any(not mix[part] > 0 for part in parts):
        broken.append("mix share")
    if b["overall"] <= a["overall"]:
        broken.append("shipped")
    if any(a["slices"][part] <= b["slices"][part] for part in parts):
        broken.append("better at both")
    gaps = [rounded((a["slices"][part] - b["slices"][part]) * 1000) for part in parts]
    if gaps[0] != gaps[1]:
        broken.append("same gap")
    if (a["slices"][parts[0]] - b["slices"][parts[0]]) * FULL_H < 0.75 + 7 + 0.78 * 10.5 + 1.2:
        broken.append("measure")
    easy = max(parts, key=lambda part: a["slices"][part])
    if b["sample"][easy] <= 0.5:
        broken.append("mostly easy")

    def exact(value, scale):
        return abs(value * scale - round(value * scale)) < 1e-6

    written = [a["overall"], b["overall"], *(prompt["slices"][part] for part in parts for prompt in (a, b)), a["onMix"], b["onMix"], a["onPooled"], b["onPooled"]]
    if any(not exact(value, 1000) for value in written):
        broken.append("tenths")
    shares = [prompt["sample"][part] for prompt in (a, b) for part in parts] + [mix[part] for part in parts] + [trace["practice"]["pooled"][part] for part in parts]
    if any(not exact(value, 100) for value in shares):
        broken.append("whole percents")
    if any(6 + len(f"{part} {whole(prompt['sample'][part])}") * 10.5 * EM + 2 > prompt["sample"][part] * STRIP_W for prompt in (a, b) for part in parts):
        broken.append("strip room")
    return broken


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on results.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_results_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "results.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"results": [list(row) for row in RESULTS], "mix": MIX, "prompts": list(PROMPTS)})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        a, b = trace["prompts"]
        self.assertEqual((a["overall"], b["overall"]), (0.525, 0.675))
        self.assertEqual((a["slices"], b["slices"]), ({"billing": 0.9, "outage": 0.4}, {"billing": 0.8, "outage": 0.3}))
        self.assertEqual((a["sample"], b["sample"]), ({"billing": 0.25, "outage": 0.75}, {"billing": 0.75, "outage": 0.25}))
        self.assertEqual((a["onMix"], b["onMix"], a["onPooled"], b["onPooled"]), (0.7, 0.6, 0.65, 0.55))
        self.assertEqual(trace["practice"]["pooled"], {"billing": 0.5, "outage": 0.5})


    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of counts; their
        traces are the real functions' and every accuracy, share and mix is
        confirmed again ticket by ticket in exact fractions, each caption is
        written out, and every limit of the figure's model is held at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        traces = [trace_of(data) for data in inputs]
        self.assertEqual(stored, traces)
        for data, trace in zip(inputs, traces):
            results = [tuple(row) for row in data["results"]]
            a, b = trace["prompts"]
            parts = list(a["slices"])
            pooled = exact_pooled_mix(results)
            self.assertEqual(trace["practice"]["pooled"], {part: six(share) for part, share in pooled.items()})
            for prompt in trace["prompts"]:
                name = prompt["name"]
                rates = exact_by_slice(results, name)
                self.assertEqual(prompt["overall"], six(exact_overall(results, name)))
                self.assertEqual(prompt["slices"], {part: six(rate) for part, rate in rates.items()})
                self.assertEqual(prompt["onMix"], six(exact_on_mix(results, name, data["mix"])))
                self.assertEqual(prompt["onPooled"], six(sum(pooled[part] * rates[part] for part in parts)))
                run_on = {part: sum(count for who, where, _, count in results if who == name and where == part) for part in parts}
                self.assertEqual(prompt["tickets"], sum(run_on.values()))
                own_mix = {part: Fraction(count, prompt["tickets"]) for part, count in run_on.items()}
                self.assertEqual(prompt["sample"], {part: six(share) for part, share in own_mix.items()})
                self.assertEqual(sum(own_mix[part] * rates[part] for part in parts), exact_overall(results, name), "the overall accuracy is the accuracy on the prompt's own mix")
            gaps = {exact_by_slice(results, a["name"])[part] - exact_by_slice(results, b["name"])[part] for part in parts}
            self.assertEqual(len(gaps), 1, "the first prompt is ahead by one gap in every slice")
            gap = gaps.pop()
            self.assertTrue(gap > 0 and exact_overall(results, b["name"]) > exact_overall(results, a["name"]), "and behind overall")
            for hundredths in range(0, 101, 5):
                mix = {parts[0]: Fraction(hundredths, 100), parts[1]: 1 - Fraction(hundredths, 100)}
                rates_a, rates_b = exact_by_slice(results, a["name"]), exact_by_slice(results, b["name"])
                self.assertEqual(sum(mix[part] * (rates_a[part] - rates_b[part]) for part in parts), gap, "ahead by the gap on every mix")
            self.assertEqual(limits_broken(trace), [])
        self.assertEqual([[(prompt["name"], prompt["tickets"], prompt["overall"], prompt["slices"], prompt["sample"], prompt["onMix"], prompt["onPooled"]) for prompt in trace["prompts"]]
                          + [trace["mix"], trace["practice"]["pooled"]] for trace in traces],
                         [[("V1", 100, 0.57, {"refund": 0.9, "fraud": 0.35}, {"refund": 0.4, "fraud": 0.6}, 0.735, 0.614),
                           ("V2", 25, 0.64, {"refund": 0.75, "fraud": 0.2}, {"refund": 0.8, "fraud": 0.2}, 0.585, 0.464),
                           {"refund": 0.7, "fraud": 0.3}, {"refund": 0.48, "fraud": 0.52}],
                          [("Old", 25, 0.4, {"crash": 0.3, "invoice": 0.8}, {"crash": 0.8, "invoice": 0.2}, 0.475, 0.6),
                           ("New", 100, 0.45, {"crash": 0.1, "invoice": 0.6}, {"crash": 0.3, "invoice": 0.7}, 0.275, 0.4),
                           {"crash": 0.65, "invoice": 0.35}, {"crash": 0.4, "invoice": 0.6}]])
        self.assertEqual([captions(trace) for trace in traces], [[
            "Two prompts for the same router. Prompt V1 was run on 100 tickets and got 57 right. Prompt V2 was run on 25 other tickets and got 16 right.",
            "What shipped compared those totals: V1 57.0%, V2 64.0%. V2 looks better by 7.0 points, so V2 shipped.",
            "Now split the tickets by kind. On refund tickets V1 is right 90.0% of the time and V2 75.0%. On fraud tickets V1 is right 35.0% of the time and V2 20.0%. V1 is better at both.",
            "The totals mislead because the samples differ. V1 was run on 40% refund tickets, which are easy, and V2 on 80%. So the total of V2 is mostly easy tickets.",
            "Put both prompts on the same mix, 70% refund and 30% fraud as in real traffic: V1 scores 73.5% and V2 58.5%.",
            "V1 is ahead by 15.0 points on this mix, and on any other, because it is ahead by that much in every slice. The 7.0 points for V2 came from the samples, not from the prompt.",
            "Practice variation: when the real mix is not known, take it from all 125 tickets that were run. That pooled mix is 48% refund, and on it V1 scores 61.4% and V2 46.4%.",
        ], [
            "Two prompts for the same router. Prompt Old was run on 25 tickets and got 10 right. Prompt New was run on 100 other tickets and got 45 right.",
            "What shipped compared those totals: Old 40.0%, New 45.0%. New looks better by 5.0 points, so New shipped.",
            "Now split the tickets by kind. On crash tickets Old is right 30.0% of the time and New 10.0%. On invoice tickets Old is right 80.0% of the time and New 60.0%. Old is better at both.",
            "The totals mislead because the samples differ. Old was run on 20% invoice tickets, which are easy, and New on 70%. So the total of New is mostly easy tickets.",
            "Put both prompts on the same mix, 65% crash and 35% invoice as in real traffic: Old scores 47.5% and New 27.5%.",
            "Old is ahead by 20.0 points on this mix, and on any other, because it is ahead by that much in every slice. The 5.0 points for New came from the samples, not from the prompt.",
            "Practice variation: when the real mix is not known, take it from all 125 tickets that were run. That pooled mix is 40% crash, and on it Old scores 60.0% and New 40.0%.",
        ]])
        self.assertEqual(captions(derive_trace())[5], "A is ahead by 10.0 points on this mix, and on any other, because it is ahead by that much in every slice. The 15.0 points for B came from the samples, not from the prompt.")
        self.assertEqual(limits_broken(derive_trace()), [], "the lesson's own counts fit as well")

        own = {"results": [list(row) for row in RESULTS], "mix": dict(MIX), "prompts": list(PROMPTS)}
        second, third = inputs

        def broken_after(base, *changes):
            data = copy.deepcopy(base)
            for change in changes:
                change(data)
            return limits_broken(trace_of(data))

        def row_to(k, value):
            def change(data):
                data["results"][k] = list(value)
            return change

        def rows_are(*rows):
            def change(data):
                data["results"] = [list(row) for row in rows]
            return change

        def rows_plus(*rows):
            def change(data):
                data["results"] += [list(row) for row in rows]
            return change

        def renamed(old, new):
            def change(data):
                data["results"] = [[new if row[0] == old else row[0], *row[1:]] for row in data["results"]]
                data["prompts"] = [new if name == old else name for name in data["prompts"]]
            return change

        def rekind(old, new):
            def change(data):
                data["results"] = [[row[0], new if row[1] == old else row[1], *row[2:]] for row in data["results"]]
                data["mix"] = {(new if part == old else part): share for part, share in data["mix"].items()}
            return change

        def mix_is(mix):
            def change(data):
                data["mix"] = dict(mix)
            return change

        def prompts_are(*names):
            def change(data):
                data["prompts"] = list(names)
            return change

        # Made-up counts at the limits: names of three characters and kinds of eight letters, a rate of 100% and counts of
        # five digits; the narrowest share whose label fits its piece of the strip, beside the narrowest gap the measure
        # clears, and a piece of 10% at the far end of a strip.
        longest = {"results": [["Abc", "payments", 10000, 10000], ["Abc", "security", 15000, 30000], ["Xyz", "payments", 27000, 30000], ["Xyz", "security", 4000, 10000]],
                   "mix": {"payments": 0.55, "security": 0.45}, "prompts": ["Abc", "Xyz"]}
        narrow = {"results": [["A", "x", 18, 18], ["A", "y", 91, 182], ["B", "x", 81, 90], ["B", "y", 4, 10]], "mix": {"x": 0.6, "y": 0.4}, "prompts": ["A", "B"]}
        for data in (longest, narrow):
            self.assertEqual(broken_after(data), [])
        self.assertEqual([prompt["sample"] for prompt in trace_of(narrow)["prompts"]], [{"x": 0.09, "y": 0.91}, {"x": 0.9, "y": 0.1}])
        first, other = trace_of(narrow)["prompts"]
        self.assertEqual(round((first["slices"]["x"] - other["slices"]["x"]) * FULL_H, 6), 17.2, "a gap of 10 points is 17.2 px, just over the 17.14 the measure needs")
        for broken, data, changes in [
            # Two prompts, each named by a capital letter and up to two more letters or digits, with no rows of any other.
            (["two prompts"], second, [rows_plus(["V3", "refund", 1, 2], ["V3", "fraud", 1, 2]), prompts_are("V1", "V2", "V3")]),
            (["two prompts"], second, [rows_are(*second["results"][:2]), prompts_are("V1")]),
            ([], second, [renamed("V1", "V1a")]),
            (["name"], second, [renamed("V1", "V1ab")]),
            (["name"], third, [renamed("New", "new")]),
            (["name"], third, [renamed("Old", "O-1")]),
            (["stranger", "tenths", "whole percents"], second, [rows_plus(["V3", "refund", 1, 2])]),
            # Both run on the same two kinds, named by one to eight small letters.
            (["same kinds"], second, [rows_plus(["V1", "spam", 1, 2], ["V2", "spam", 1, 2])]),
            (["same kinds"], second, [rows_are(*[row for row in second["results"] if row[1] == "refund"]), mix_is({"refund": 1})]),
            ([], own, [rekind("billing", "billings")]),
            (["kind name"], own, [rekind("outage", "outagexyz")]),
            (["kind name"], third, [rekind("crash", "Crash")]),
            # Whole tickets, no more of them right than were run.
            (["counts", "better at both", "same gap"], second, [row_to(3, ["V2", "fraud", 6, 5])]),
            (["counts", "same gap"], second, [row_to(3, ["V2", "fraud", 1.5, 5])]),
            (["counts", "shipped", "same gap"], second, [row_to(3, ["V2", "fraud", -1, 5])]),
            # A mix over the two kinds in the order the third chart stacks them, each with a share above none.
            (["mix order"], second, [mix_is({"fraud": 0.3, "refund": 0.7})]),
            (["mix order"], second, [mix_is({"refund": 1})]),
            (["mix share"], second, [mix_is({"refund": 1, "fraud": 0})]),
            (["mix share"], third, [mix_is({"crash": -0.2, "invoice": 1.2})]),
            # The second prompt ahead overall, and the first ahead on both kinds by one gap the measure clears.
            (["shipped", "better at both", "measure", "mostly easy"], second, [prompts_are("V2", "V1")]),
            (["shipped", "same gap", "tenths"], second, [row_to(2, ["V2", "refund", 53, 80]), row_to(3, ["V2", "fraud", 4, 20])]),
            (["better at both", "same gap"], second, [row_to(3, ["V2", "fraud", 3, 5])]),
            (["better at both", "same gap", "measure"], third, [row_to(2, ["New", "crash", 9, 30])]),
            (["same gap"], second, [row_to(2, ["V2", "refund", 16, 20])]),
            (["measure", "tenths", "whole percents"], own, [rows_are(["A", "billing", 9, 10], ["A", "outage", 12, 30], ["B", "billing", 243, 300], ["B", "outage", 31, 100])]),
            # The second prompt's sample mostly the easy kind.
            (["mostly easy", "tenths", "whole percents"], second, [rows_are(["V1", "refund", 18, 20], ["V1", "fraud", 28, 80], ["V2", "refund", 15, 20], ["V2", "fraud", 4, 20])]),
            # Every percentage the figure writes exact to a tenth, and every share a whole percent.
            (["tenths"], second, [mix_is({"refund": 0.71, "fraud": 0.29})]),
            (["tenths", "whole percents"], second, [row_to(0, ["V1", "refund", 18, 20])]),
            (["tenths"], second, [rows_are(["V1", "refund", 1044, 1160], ["V1", "fraud", 609, 1740], ["V2", "refund", 660, 880], ["V2", "fraud", 44, 220])]),
            (["whole percents"], own, [rows_are(["A", "billing", 10, 10], ["A", "outage", 8, 20], ["B", "billing", 18, 20], ["B", "outage", 3, 10])]),
            (["whole percents"], own, [rows_are(["A", "billing", 10, 10], ["A", "outage", 12, 30], ["B", "billing", 27, 30], ["B", "outage", 3, 10]), mix_is({"billing": 0.605, "outage": 0.395})]),
            (["whole percents"], own, [rows_are(["A", "billing", 1944, 2160], ["A", "outage", 5616, 8640], ["B", "billing", 7952, 9940], ["B", "outage", 2343, 4260])]),
            # Room in each piece of a strip for its label.
            ([], third, [rekind("crash", "crashing")]),
            (["strip room"], third, [rekind("invoice", "invoices")]),
        ]:
            self.assertEqual(broken_after(data, *changes), broken, broken)
        # The solution's own refusals come first.
        for data, changes, message in [(second, [mix_is({"refund": 0.7, "fraud": 0.2})], "the shares of the mix must add up to 1"),
                                       (second, [prompts_are("V1", "V3")], "prompt V3 was run on no tickets"),
                                       (second, [mix_is({"refund": 0.7, "spam": 0.3})], "prompt V1 was not run on spam tickets")]:
            with self.assertRaises(ValueError) as caught:
                broken_after(data, *changes)
            self.assertEqual(str(caught.exception), message)


if __name__ == "__main__":
    unittest.main()
