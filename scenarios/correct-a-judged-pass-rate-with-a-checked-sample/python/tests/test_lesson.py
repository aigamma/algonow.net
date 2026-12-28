"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the two models of the lesson and on small counts made for one
purpose each. The same functions on a seeded evaluation are measured in
test_measurements.py."""
import fractions
import random
import unittest

from lesson_support import LENIENT, PACKAGE, answers, expected, from_piles, plain, run_alone, run_source_alone, written
from checked_sample import practice_answer, starter
from checked_sample.solution import CHECKED, JUDGED, corrected, piles

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def corrected(counts, checked):"):STUB.index('if __name__ == "__main__":')]
HEAD = "    seen, good = piles(checked)\n    total = sum(counts.values())\n    if total == 0:\n        raise ValueError(\"no answer was judged\")\n    rate = 0.0\n"
FIRST = ("NOT OK: 60 answers passed, 20 failed and 20 unsure, and people call the checked ones good, bad and good: corrected gives {}; the unsure pile counts for its own share of good answers, which makes 0.80\n")
F = fractions.Fraction
KINDS = "checked answers are pg, pb, fg or fb, and not "


def edited(body):
    """The starter with another body of corrected."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def corrected(counts, checked):\n{body}\n\n")


def second(passed, total, checked):
    """The corrected rate once more, in fractions and with the four counts by name."""
    rate = F(0)
    for verdict, count in (("p", passed), ("f", total - passed)):
        if count:
            rate += F(count, total) * F(checked.get(verdict + "g", 0), checked.get(verdict + "g", 0) + checked.get(verdict + "b", 0))
    return rate


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_models_with_fifty_checked_answers_each(self):
        self.assertEqual([JUDGED, CHECKED, [sum(checked.values()) for checked in CHECKED.values()], [checked["pg"] + checked["pb"] for checked in CHECKED.values()], [list(checked) for checked in CHECKED.values()]],
                         [{"A": (815, 1000), "B": (848, 1000)}, {"A": {"pg": 24, "pb": 1, "fg": 6, "fb": 19}, "B": {"pg": 21, "pb": 4, "fg": 4, "fb": 21}}, [50, 50], [25, 25], [["pg", "pb", "fg", "fb"]] * 2],
                         "the judge passed 815 of 1,000 answers of A and 848 of B; of each model 25 passed and 25 failed answers were checked: 24 and 21 of the passed ones are good, and 6 and 4 of the failed ones")

    def test_the_python_constructs_do_what_the_page_says(self):
        judge, people = "pg"
        with self.assertRaises(ValueError):
            judge, people = "p"
        with self.assertRaises(ValueError):
            judge, people = "pgb"
        pairs = []
        for model, (passed, total) in {"A": (1, 2), "B": (3, 4)}.items():
            pairs.append([model, passed, total])
        kinds = []
        for (first, second_), count in {"pg": 3, "fb": 4}.items():
            kinds.append([first, second_, count])
        kept = []
        for number in (1, 0, 2):
            if number == 0:
                continue
            kept.append(number)
        self.assertEqual([[judge, people], list("pg"), "g" in "gb", "x" in "gb", "" in "gb", "gb" in "gb", "p" in {"p": 0, "f": 0}, 0 <= 5 <= 10, 0 <= 11 <= 10, not 0 <= -1 <= 10, 7 * True, 7 * False, 3 * ("g" == "g") + 5 * ("b" == "g"), f"{0.8268:.1%}", f"{0.815:>6.1%}|",
                          f"{'A':<7}|", f"{'24 of 25':>20}|", f"{9.016:.1f}", pairs, kinds, kept, 815 / 1000 * 24 / 25, sum({"p": 1, "f": 2}.values())],
                         [["p", "g"], ["p", "g"], True, False, True, True, True, True, False, True, 7, 0, 3, "82.7%", " 81.5%|", "A      |", "            24 of 25|", "9.0", [["A", 1, 2], ["B", 3, 4]], [["p", "g", 3], ["f", "b", 4]], [1, 2], 0.7824, 3],
                         "a text of two letters comes apart into two names, also where it is the key of a dictionary, and a text of one letter or of three does not; in on a text finds a part of it, also the empty one; a comparison can be chained; and a truth value "
                         "times a number is the number or nothing")

    def test_piles_counts_the_checked_answers_of_each_verdict_and_the_good_ones(self):
        self.assertEqual([piles({"pg": 1, "pb": 1, "fg": 1, "fb": 2}), piles({}), piles({"pg": 1}), piles({"fb": 2}), piles({"fb": 2, "pg": 3}), piles({"pg": 0, "fb": 2}), list(piles({"fg": 1})[0]), piles(CHECKED["A"]), piles(CHECKED["B"]),
                          [type(value) for value in piles({"pg": 1, "fb": 1})[1].values()], piles({"pg": 2.5, "pb": 0.5})],
                         [({"p": 2, "f": 3}, {"p": 1, "f": 1}), ({"p": 0, "f": 0}, {"p": 0, "f": 0}), ({"p": 1, "f": 0}, {"p": 1, "f": 0}), ({"p": 0, "f": 2}, {"p": 0, "f": 0}), ({"p": 3, "f": 2}, {"p": 3, "f": 0}), ({"p": 0, "f": 2}, {"p": 0, "f": 0}), ["p", "f"],
                          ({"p": 25, "f": 25}, {"p": 24, "f": 6}), ({"p": 25, "f": 25}, {"p": 21, "f": 4}), [int, int], ({"p": 3.0, "f": 0}, {"p": 2.5, "f": 0})],
                         "both piles are there also when one has no checked answer, the passed one first, whatever the order of the counts")

    def test_piles_refuses_what_is_no_checked_answer(self):
        for checked, message in (({"pg": 1, "xb": 1}, KINDS + "xb"), ({"pg": 1, "fq": 1}, KINDS + "fq"), ({"Pg": 1, "fb": 1}, KINDS + "Pg"), ({"pg": 1, "fB": 1}, KINDS + "fB"), ({"gp": 1}, KINDS + "gp"), ({"px": 1}, KINDS + "px"), ({"fb": 1, "fx": 2}, KINDS + "fx"), ({"pg": 1, "f": 1}, None), ({"pg": 1, "fbb": 1}, None),
                                 ({"": 1}, None), ({"pg": -1, "fb": 2}, "-1 checked answers of the kind pg is no count"), ({"fb": 2, "fg": -3}, "-3 checked answers of the kind fg is no count"), ({"xb": -1}, KINDS + "xb")):
            with self.assertRaises(ValueError) as caught:
                piles(checked)
            if message:
                self.assertEqual(str(caught.exception), message, checked)

    def test_corrected_is_each_pile_times_the_share_of_its_checked_answers_that_are_good(self):
        want = [((50, 100, {"pg": 2, "fb": 2}), F(1, 2)), ((80, 100, {"pg": 1, "pb": 1, "fg": 1, "fb": 1}), F(1, 2)), ((100, 100, {"pg": 2, "pb": 1}), F(2, 3)), ((0, 100, {"fg": 1, "fb": 3}), F(1, 4)), ((1, 3, {"pg": 1, "fb": 1}), F(1, 3)),
                ((2, 3, {"pg": 1, "pb": 2, "fg": 1}), F(2, 3) * F(1, 3) + F(1, 3)), ((7, 9, {"pg": 3, "pb": 1, "fg": 1, "fb": 2}), F(7, 9) * F(3, 4) + F(2, 9) * F(1, 3)), ((1, 1000000, {"pb": 1, "fg": 1}), F(999999, 1000000)),
                ((30, 100, {"pg": 3, "fb": 1}), F(3, 10)), ((30, 100, {"pb": 1, "fg": 2}), F(7, 10)), ((1, 2, {"pg": 1, "pb": 0, "fg": 0, "fb": 5}), F(1, 2))]
        for given, value in want:
            self.assertAlmostEqual(corrected(*given), float(value), places=12, msg=given)
        self.assertEqual([corrected(50, 100, {"pg": 2, "fb": 2}), corrected(80, 100, {"pg": 1, "pb": 1, "fg": 1, "fb": 1}), corrected(100, 100, {"pg": 2, "pb": 1}), type(corrected(0, 5, {"fb": 1})), corrected(0, 5, {"fb": 1}), corrected(5, 5, {"pg": 1})],
                         [0.5, 0.5, 2 / 3, float, 0.0, 1.0], "a judge that is always right leaves the judged rate as it is, and one that is always wrong turns it around; a pile without answers needs no checked answer")

    def test_corrected_refuses_counts_that_are_no_counts_and_a_pile_without_a_checked_answer(self):
        for given, message in (((0, 100, {"pg": 1}), "no checked answer has the verdict f"), ((100, 100, {"fb": 1}), "no checked answer has the verdict p"), ((50, 100, {"pg": 2}), "no checked answer has the verdict f"),
                               ((50, 100, {"fb": 1}), "no checked answer has the verdict p"), ((50, 100, {}), "no checked answer has the verdict p"), ((1, 2, {"pg": 0, "fb": 2}), "no checked answer has the verdict p"),
                               ((0, 0, {"pg": 1, "fb": 1}), "0 of 0 answers passed is no count"), ((5, 4, {"pg": 1, "fb": 1}), "5 of 4 answers passed is no count"), ((-1, 4, {"pg": 1, "fb": 1}), "-1 of 4 answers passed is no count"),
                               ((1, 2, {"pg": 1, "xb": 1}), KINDS + "xb"), ((5, 4, {"pg": 1, "xb": 1}), "5 of 4 answers passed is no count")):
            with self.assertRaises(ValueError) as caught:
                corrected(*given)
            self.assertEqual(str(caught.exception), message, given)

    def test_corrected_is_what_a_second_calculation_in_fractions_gives(self):
        rng = random.Random(1631)
        compared = 0
        for number in range(40):
            people, judge = answers(rng, LENIENT["AB"[number % 2]])
            places = from_piles(rng, judge, rng.randint(1, 30)) if number % 2 else rng.sample(range(len(judge)), rng.randint(20, 80))
            checked = written(people, judge, places)
            seen, good = piles(checked)
            if 0 in seen.values():
                continue
            self.assertAlmostEqual(corrected(sum(judge), len(judge), checked), float(second(sum(judge), len(judge), checked)), places=12)
            shares = [good[verdict] / seen[verdict] for verdict in "pf"]
            self.assertTrue(min(shares) - 1e-12 <= corrected(sum(judge), len(judge), checked) <= max(shares) + 1e-12, "a corrected rate lies between the shares of its two piles")
            compared += 1
        self.assertGreaterEqual(compared, 36)

    def test_the_judged_rate_puts_model_b_ahead_and_the_corrected_rate_model_a(self):
        judged = {model: passed / total for model, (passed, total) in JUDGED.items()}
        rates = {model: corrected(passed, total, CHECKED[model]) for model, (passed, total) in JUDGED.items()}
        by_hand = {"A": F(815, 1000) * F(24, 25) + F(185, 1000) * F(6, 25), "B": F(848, 1000) * F(21, 25) + F(152, 1000) * F(4, 25)}
        for model in "AB":
            self.assertAlmostEqual(rates[model], float(by_hand[model]), places=12)
        self.assertEqual([judged, [float(by_hand["A"]), float(by_hand["B"])], [f"{value:.1%}" for value in rates.values()], f"{(judged['B'] - judged['A']) * 100:.1f}", f"{(rates['A'] - rates['B']) * 100:.1f}", float((by_hand["A"] - by_hand["B"]) * 100)],
                         [{"A": 0.815, "B": 0.848}, [0.8268, 0.73664], ["82.7%", "73.7%"], "3.3", "9.0", 9.016], "the judge puts B ahead by 3.3 points, and with each pile weighed by what people found in it A is ahead by 9.0")

    def test_the_share_of_good_answers_among_the_checked_ones_is_not_the_rate(self):
        self.assertEqual([plain(CHECKED["A"]), plain(CHECKED["B"]), corrected(500, 1000, CHECKED["A"]), corrected(500, 1000, CHECKED["B"])], [0.6, 0.5, 0.6, 0.5],
                         "30 and 25 of the 50 checked answers are good, which is the rate only if the judge had passed half of the answers: the two piles are equal among the checked answers and not among all")
        self.assertGreater(corrected(815, 1000, CHECKED["A"]), corrected(815, 1000, CHECKED["B"]), "with one judged rate the model whose passed answers are more often good has the better rate")

    def test_no_printed_number_is_near_a_rounding_edge(self):
        values = []
        for model, (passed, total) in JUDGED.items():
            values += [passed / total * 100, corrected(passed, total, CHECKED[model]) * 100]
        values += [(values[2] - values[0]), (values[1] - values[3])]
        values += [practice_answer.corrected(counts, practice_answer.CHECKED[model]) * 100 for model, counts in practice_answer.JUDGED.items()]
        for value in values:
            self.assertGreater(abs(value * 10 % 1 - 0.5), 0.1, value)

    def test_inputs_are_not_modified(self):
        judged, checked = dict(JUDGED), {model: dict(counts) for model, counts in CHECKED.items()}
        for model, (passed, total) in JUDGED.items():
            piles(CHECKED[model])
            corrected(passed, total, CHECKED[model])
        self.assertEqual([JUDGED, CHECKED, piles({"pg": 1}) is not piles({"pg": 1})], [judged, checked, True])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("0.60"))

    def test_starter_as_shipped_takes_an_unsure_answer_for_a_failed_one(self):
        shipped = {model: starter.corrected(counts, starter.CHECKED[model]) for model, counts in starter.JUDGED.items()}
        self.assertAlmostEqual(shipped["A"], float(F(760, 1000) * F(19, 20) + F(240, 1000) * F(4, 15)), places=12)
        self.assertAlmostEqual(shipped["B"], float(F(790, 1000) * F(17, 20) + F(210, 1000) * F(2, 15)), places=12)
        self.assertEqual([[f"{value:.1%}" for value in shipped.values()], starter.corrected({"p": 815, "f": 185}, CHECKED["A"]) == corrected(815, 1000, CHECKED["A"]), starter.corrected({"p": 848, "f": 152}, CHECKED["B"]) == corrected(848, 1000, CHECKED["B"])],
                         [["78.6%", "70.0%"], True, True], "as shipped the 90 and 100 unsure answers count with the failed pile, at its small share of good answers; with two verdicts the practice file gives what the worked example gives")

    def test_starter_check_catches_a_version_that_does_not_weigh_the_piles_by_all_answers(self):
        result = run_source_alone(edited("    seen, good = piles(checked)\n    return sum(good.values()) / sum(seen.values())"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("0.67")])
        result = run_source_alone(edited(HEAD.replace("total = sum(counts.values())", 'total = counts["p"] + counts["f"]') + "    for verdict, count in counts.items():\n        rate += count / total * good[verdict] / seen[verdict]\n    return rate"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("1.00")])

    def test_starter_check_catches_a_version_that_knows_three_verdicts_by_name(self):
        named = HEAD + '    for verdict in ("p", "f", "u"):\n        count = counts{}\n        if count:\n            rate += count / total * good[verdict] / seen[verdict]\n    return rate'
        result = run_source_alone(edited(named.format("[verdict]")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: with the verdicts x and y corrected raised an error; a pile is whatever verdict the counts have, and no verdict is known by name\n"])
        result = run_source_alone(edited(named.format(".get(verdict, 0)")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: 30 answers with the verdict x, half of them good, and 10 with y, all good: corrected gives 0.000, and 0.625 is right\n"])

    def test_starter_check_catches_a_version_that_leaves_out_a_pile_that_nobody_checked(self):
        result = run_source_alone(edited(HEAD + "    for verdict, count in counts.items():\n        if count == 0 or seen.get(verdict, 0) == 0:\n            continue\n        rate += count / total * good[verdict] / seen[verdict]\n    return rate"))
        self.assertEqual([result.returncode, result.stderr, result.stdout],
                         [1, "", "NOT OK: 50 answers are unsure and no unsure answer was checked: corrected gave a rate; a pile that has answers and no checked one is an error\n"])

    def test_starter_check_catches_a_version_that_wants_a_checked_answer_for_a_pile_without_answers(self):
        result = run_source_alone(edited(HEAD + '    for verdict, count in counts.items():\n        if seen.get(verdict, 0) == 0:\n            raise ValueError(f"no checked answer has the verdict {verdict}")\n        rate += count / total * good[verdict] / seen[verdict]\n    return rate'))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", "NOT OK: no answer failed and corrected raised an error; a pile without answers needs no checked answer\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        summed = HEAD + ('    terms = []\n    for verdict in sorted(counts):\n        if counts[verdict]:\n            if not seen.get(verdict):\n                raise ValueError(verdict)\n            terms.append(counts[verdict] * good[verdict] / seen[verdict])\n'
                         '    return sum(terms) / total')
        listed = HEAD + ('    verdicts = list(counts)\n    place = 0\n    while place < len(verdicts):\n        verdict = verdicts[place]\n        place += 1\n        if counts[verdict] > 0:\n            if seen.get(verdict) is None:\n'
                         '                raise ValueError("a pile without a checked answer")\n            rate = rate + good[verdict] / seen[verdict] * counts[verdict] / total\n    return rate')
        for source in (edited(summed), edited(listed)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["corrected A is at 81.0% and B at 72.6%", "OK"])
        self.assertIn("Expected:   corrected A is at 81.0% and B at 72.6%\n", STUB)

    def test_answer_makes_a_pile_of_every_verdict_that_has_answers(self):
        answer = practice_answer.corrected
        want = [(({"p": 60, "f": 20, "u": 20}, {"pg": 2, "fb": 2, "ug": 2}), F(4, 5)), (({"x": 30, "y": 10}, {"xg": 1, "xb": 1, "yg": 2}), F(5, 8)), (({"p": 50, "f": 0}, {"pg": 1, "pb": 1}), F(1, 2)),
                (({"p": 760, "f": 150, "u": 90}, {"pg": 1, "pb": 1, "fb": 1, "ug": 1, "ub": 2}), F(76, 100) * F(1, 2) + F(9, 100) * F(1, 3)), (({"u": 5, "p": 5}, {"ug": 1, "ub": 1, "pg": 1}), F(3, 4)), (({"c": 2, "t": 2}, {"cg": 1, "tb": 1}), F(1, 2)),
                (({"p": 10, "f": 10, "u": 10}, {"pg": 1, "fb": 1, "ug": 1, "xg": 1, "xb": 1}), F(2, 3)), (({"f": 10}, {"pg": 1, "fb": 1}), F(0)),
                ((practice_answer.JUDGED["A"], practice_answer.CHECKED["A"]), F(76, 100) * F(19, 20) + F(15, 100) * F(4, 15) + F(9, 100) * F(8, 15)),
                ((practice_answer.JUDGED["B"], practice_answer.CHECKED["B"]), F(79, 100) * F(17, 20) + F(11, 100) * F(2, 15) + F(10, 100) * F(6, 15))]
        for given, value in want:
            self.assertAlmostEqual(answer(*given), float(value), places=12, msg=given)
        for given, message in ((({"p": 50, "u": 50}, {"pg": 1, "pb": 1}), "no checked answer has the verdict u"), (({}, {"pg": 1}), "no answer was judged"), (({"p": 0}, {"pg": 1}), "no answer was judged"), (({"p": 3, "f": 1}, {}), "no checked answer has the verdict p"),
                               (({"constructor": 2, "toString": 2}, {"cg": 1, "tb": 1}), "no checked answer has the verdict constructor"), (({"p": 1, "f": 1}, {"pg": 1, "fq": 1}), "people say g or b of an answer, and not q"),
                               (({"p": 1, "f": 1}, {"pg": 1, "fb": -2}), "-2 checked answers of the kind fb is no count"), (({"p": 5, "f": 5}, {"pg": 0, "fb": 3}), "no checked answer has the verdict p")):
            with self.assertRaises(ValueError) as caught:
                answer(*given)
            self.assertEqual(str(caught.exception), message, given)
        self.assertEqual([practice_answer.piles({"pg": 1, "ub": 1, "ug": 1, "xb": 1}), practice_answer.piles({}), practice_answer.piles(practice_answer.CHECKED["A"]), practice_answer.piles(practice_answer.CHECKED["B"]), practice_answer.JUDGED, practice_answer.CHECKED],
                         [({"p": 1, "u": 2, "x": 1}, {"p": 1, "u": 1, "x": 0}), ({}, {}), ({"p": 20, "f": 15, "u": 15}, {"p": 19, "f": 4, "u": 8}), ({"p": 20, "f": 15, "u": 15}, {"p": 17, "f": 2, "u": 6}),
                          {"A": {"p": 760, "f": 150, "u": 90}, "B": {"p": 790, "f": 110, "u": 100}}, {"A": {"pg": 19, "pb": 1, "fg": 4, "fb": 11, "ug": 8, "ub": 7}, "B": {"pg": 17, "pb": 3, "fg": 2, "fb": 13, "ug": 6, "ub": 9}}],
                         "in the practice files a pile is whatever letter the judge wrote, and people have found 8 of 15 unsure answers of A good and 6 of 15 of B")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def corrected(counts, checked):")
        stub_tail = stub_rest.split('if __name__ == "__main__":')[1]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.split('if __name__ == "__main__":')[1], stub_tail)
        self.assertEqual([region.count("def "), starter.JUDGED, starter.CHECKED], [1, practice_answer.JUDGED, practice_answer.CHECKED])


if __name__ == "__main__":
    unittest.main()
