"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the two losses are compared
with independent versions built on a log-sum-exp, and the measured slopes with
the textbook formulas (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import (FIXTURES, PACKAGE, cross_entropy, divergence, expected, hard_slopes, high_temperature_limit,
                            probabilities, run_alone, run_source_alone, soft_slopes)
from soft_loss_scale import practice_answer
from soft_loss_scale.solution import ALPHA, CLASSES, LABEL, STUDENT, TEACHER, TEMPERATURES, hard_loss, pull, pulls, slopes, soft_loss, softmax


def close(test, left, right, tolerance=1e-6):
    test.assertEqual(len(left), len(right))
    for a, b in zip(left, right):
        test.assertAlmostEqual(a, b, delta=tolerance)


def share(temperature, squared):
    from_label, from_teacher = pulls(STUDENT, TEACHER, LABEL, temperature, ALPHA, temperature * temperature if squared else 1)
    return from_teacher / (from_label + from_teacher)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_ticket_where_the_student_is_wrong_and_the_teacher_right(self):
        self.assertEqual((CLASSES, LABEL, ALPHA, TEMPERATURES), (["billing", "bug", "access", "other"], 0, 0.5, [1, 2, 4]))
        self.assertEqual((len(TEACHER), len(STUDENT)), (4, 4))
        self.assertEqual([f"{p:.1%}" for p in softmax(TEACHER)], ["79.4%", "17.7%", "2.4%", "0.5%"])
        self.assertEqual([f"{p:.1%}" for p in softmax(STUDENT)], ["25.7%", "57.1%", "11.5%", "5.7%"])
        self.assertEqual((TEACHER.index(max(TEACHER)), STUDENT.index(max(STUDENT))), (0, 1), "the teacher says billing, the student bug")

    def test_softmax_gives_probabilities_and_a_temperature_flattens_them(self):
        for logits in (TEACHER, STUDENT, [0.0, 0.0, 0.0], [1000.0, 999.0], [-1000.0, 5.0]):
            for temperature in (1, 2, 4, 0.5):
                close(self, softmax(logits, temperature), probabilities(logits, temperature), 1e-12)
                self.assertAlmostEqual(sum(softmax(logits, temperature)), 1.0, places=12)
        self.assertEqual(softmax(TEACHER), softmax(TEACHER, 1.0), "the temperature is 1 unless one is given")
        self.assertEqual(softmax([0.0, 0.0, 0.0, 0.0]), [0.25] * 4)
        tops = [max(softmax(TEACHER, temperature)) for temperature in (1, 2, 4, 8)]
        self.assertEqual(tops, sorted(tops, reverse=True), "a higher temperature lowers the largest probability")
        self.assertEqual([f"{p:.1%}" for p in softmax(TEACHER, 4)], ["41.8%", "28.7%", "17.4%", "12.0%"])

    def test_the_hard_loss_is_the_negative_log_of_the_probability_of_the_label(self):
        self.assertAlmostEqual(hard_loss(STUDENT, LABEL), cross_entropy(STUDENT, LABEL), places=12)
        self.assertAlmostEqual(hard_loss(STUDENT, LABEL), -math.log(0.2565418128438524), places=9)
        self.assertLess(hard_loss(TEACHER, LABEL), hard_loss(STUDENT, LABEL), "the teacher is closer to the label than the student")
        self.assertAlmostEqual(hard_loss([0.0, 0.0], 1), math.log(2), places=12)

    def test_the_soft_loss_is_the_divergence_from_the_softened_teacher(self):
        for temperature, shown in ((1, "0.6386"), (2, "0.2102"), (4, "0.0563")):
            self.assertAlmostEqual(soft_loss(STUDENT, TEACHER, temperature), divergence(STUDENT, TEACHER, temperature), places=12)
            self.assertEqual(f"{soft_loss(STUDENT, TEACHER, temperature):.4f}", shown)
        self.assertEqual(soft_loss(TEACHER, TEACHER, 4), 0.0, "no loss when the student equals the teacher")
        shifted = [value + 7.0 for value in TEACHER]
        self.assertAlmostEqual(soft_loss(shifted, TEACHER, 2), 0.0, places=12, msg="adding the same number to every logit changes nothing")
        self.assertGreater(soft_loss(STUDENT, TEACHER, 2), 0)
        self.assertNotAlmostEqual(soft_loss(STUDENT, TEACHER, 2), soft_loss(TEACHER, STUDENT, 2), places=3, msg="it matters which one is the teacher")

    def test_the_measured_slopes_agree_with_the_textbook_formulas(self):
        close(self, slopes(lambda logits: hard_loss(logits, LABEL), STUDENT), hard_slopes(STUDENT, LABEL))
        for temperature in (1, 2, 4, 8):
            measured = slopes(lambda logits: soft_loss(logits, TEACHER, temperature), STUDENT)
            close(self, measured, soft_slopes(STUDENT, TEACHER, temperature))
            self.assertAlmostEqual(sum(measured), 0.0, places=6, msg="raising every logit together changes nothing")

    def test_slopes_measures_any_function_and_leaves_its_input_alone(self):
        point = [3.0, -2.0, 0.5]
        before = list(point)
        close(self, slopes(lambda x: x[0] * x[0] + 3 * x[1], point), [6.0, 3.0, 0.0])
        self.assertEqual(point, before)
        close(self, slopes(lambda x: math.sin(x[0]), [0.0], step=1e-4), [1.0])
        self.assertAlmostEqual(pull(lambda x: x[0] * x[0] - 4 * x[1], [1.0, 9.0]), 6.0, places=6, msg="the sizes of the slopes, 2 and 4, added up")

    def test_the_pull_of_each_term_for_the_ticket_of_the_lesson(self):
        rows = [(1, "0.5371", "0.5371"), (2, "0.1517", "0.6070"), (4, "0.0375", "0.6001")]
        for temperature, shipped, scaled in rows:
            from_label, from_teacher = pulls(STUDENT, TEACHER, LABEL, temperature, ALPHA, 1)
            self.assertEqual((f"{from_label:.4f}", f"{from_teacher:.4f}"), ("0.7435", shipped))
            self.assertEqual(f"{pulls(STUDENT, TEACHER, LABEL, temperature, ALPHA, temperature * temperature)[1]:.4f}", scaled)
        self.assertAlmostEqual(pulls(STUDENT, TEACHER, LABEL, 4, ALPHA, 16)[1], 16 * pulls(STUDENT, TEACHER, LABEL, 4, ALPHA, 1)[1], places=9)
        self.assertAlmostEqual(pulls(STUDENT, TEACHER, LABEL, 4, ALPHA, 1)[0], ALPHA * sum(abs(slope) for slope in hard_slopes(STUDENT, LABEL)), places=6)

    def test_the_weight_alpha_splits_the_pull_between_the_label_and_the_teacher(self):
        self.assertEqual(pulls(STUDENT, TEACHER, LABEL, 2, 1.0, 4)[1], 0.0, "alpha 1 is the label alone")
        self.assertEqual(pulls(STUDENT, TEACHER, LABEL, 2, 0.0, 4)[0], 0.0, "alpha 0 is the teacher alone")
        quarter = pulls(STUDENT, TEACHER, LABEL, 2, 0.25, 4)
        half = pulls(STUDENT, TEACHER, LABEL, 2, 0.5, 4)
        self.assertAlmostEqual(quarter[0], half[0] / 2, places=9)
        self.assertAlmostEqual(quarter[1], half[1] * 1.5, places=9)

    def test_as_shipped_the_teacher_fades_and_with_the_factor_it_does_not(self):
        self.assertEqual([f"{share(temperature, False):.1%}" for temperature in TEMPERATURES], ["41.9%", "17.0%", "4.8%"])
        self.assertEqual([f"{share(temperature, True):.1%}" for temperature in TEMPERATURES], ["41.9%", "44.9%", "44.7%"])

    def test_with_the_factor_the_soft_loss_settles_at_a_high_temperature(self):
        limit = high_temperature_limit(STUDENT, TEACHER)
        self.assertEqual(f"{limit:.4f}", "0.8459", "half the variance of the gaps between the two sets of logits")
        self.assertAlmostEqual(1000 * 1000 * soft_loss(STUDENT, TEACHER, 1000), limit, delta=0.001)
        self.assertLess(soft_loss(STUDENT, TEACHER, 1000), 1e-6, "and without the factor it goes to nothing")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((TEACHER, STUDENT))
        softmax(TEACHER, 4)
        hard_loss(STUDENT, LABEL)
        soft_loss(STUDENT, TEACHER, 4)
        pulls(STUDENT, TEACHER, LABEL, 4, ALPHA, 16)
        practice_answer.batch_soft_loss([STUDENT], [TEACHER], 4)
        self.assertEqual((TEACHER, STUDENT), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its batch_soft_loss replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def batch_soft_loss(students, teachers, temperature):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: a batch of one ticket costs what that ticket costs, 0.9005; got 0.2251\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_adds_up_the_batch_and_never_divides(self):
        added = '''def batch_soft_loss(students, teachers, temperature):
    total = 0.0
    for student, teacher in zip(students, teachers):
        total += soft_loss(student, teacher, temperature)
    return temperature * temperature * total'''
        result = run_source_alone(self.edited_starter(added))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: the batch of 3 tickets costs the mean of its tickets, 0.6185; got 1.8556")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_without_the_factor(self):
        plain = '''def batch_soft_loss(students, teachers, temperature):
    total = 0.0
    for student, teacher in zip(students, teachers):
        total += soft_loss(student, teacher, temperature)
    return total / len(students)'''
        result = run_source_alone(self.edited_starter(plain))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: a batch of one ticket costs what that ticket costs, 0.9005; got 0.0563")
        self.assertEqual(result.stderr, "")

    def test_a_version_that_lists_the_losses_first_also_prints_the_expected_output(self):
        listed = '''def batch_soft_loss(students, teachers, temperature):
    losses = []
    for index in range(len(students)):
        losses.append(temperature ** 2 * soft_loss(students[index], teachers[index], temperature))
    return sum(losses) / len(losses)'''
        result = run_source_alone(self.edited_starter(listed))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_is_the_mean_over_the_examples_times_the_temperature_squared(self):
        batch = practice_answer.batch_soft_loss
        students, teachers = practice_answer.STUDENTS, practice_answer.TEACHERS
        each = [16 * divergence(student, teacher, 4) for student, teacher in zip(students, teachers)]
        self.assertEqual([f"{cost:.4f}" for cost in each], ["0.9005", "0.1290", "0.8261"])
        self.assertAlmostEqual(batch(students, teachers, 4), sum(each) / 3, places=12)
        self.assertEqual(f"{batch(students, teachers, 4):.4f}", "0.6185")
        self.assertAlmostEqual(batch([STUDENT], [TEACHER], 4), 16 * soft_loss(STUDENT, TEACHER, 4), places=12)
        self.assertAlmostEqual(batch(students * 2, teachers * 2, 4), batch(students, teachers, 4), places=12, msg="a mean, so the same batch twice costs the same")
        self.assertAlmostEqual(batch(students[::-1], teachers[::-1], 4), batch(students, teachers, 4), places=12)
        self.assertAlmostEqual(batch(students, teachers, 1), sum(divergence(student, teacher, 1) for student, teacher in zip(students, teachers)) / 3, places=12)
        wider = lambda rows: [row + [-60.0] for row in rows]
        self.assertAlmostEqual(batch(wider(students), wider(teachers), 4), batch(students, teachers, 4), delta=1e-4, msg="a class that nobody predicts hardly changes the loss")
        self.assertEqual((practice_answer.TEACHERS[0], practice_answer.STUDENTS[0], practice_answer.TEMPERATURE), (TEACHER, STUDENT, 4))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def batch_soft_loss"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def softmax", "def soft_loss"), segment(text, "def softmax", "def hard_loss"), "the practice runs on the same softmax")
        self.assertEqual(segment(starter, "def soft_loss", "def batch_soft_loss"), segment(text, "def soft_loss", "def slopes"), "and the same soft loss")
        for line in ("TEACHER = [4.0, 2.5, 0.5, -1.0]", "STUDENT = [1.0, 1.8, 0.2, -0.5]"):
            self.assertIn(line, starter)
            self.assertIn(line, text)


def derive_trace():
    """Everything the animation needs, from the real functions, as text with
    a fixed number of decimals: the probabilities of the teacher and of the
    student at each temperature, the soft loss, the pull of each term and the
    teacher's share with and without the factor, and the practice answer's
    batch loss. The animation's JavaScript port must reproduce this exactly."""
    percent = lambda values: [f"{100 * value:.1f}" for value in values]
    rows = []
    for temperature in TEMPERATURES:
        from_label, from_teacher = pulls(STUDENT, TEACHER, LABEL, temperature, ALPHA, 1)
        _, scaled = pulls(STUDENT, TEACHER, LABEL, temperature, ALPHA, temperature * temperature)
        soft = soft_loss(STUDENT, TEACHER, temperature)
        rows.append({
            "temperature": temperature,
            "teacher": percent(softmax(TEACHER, temperature)), "student": percent(softmax(STUDENT, temperature)),
            "soft": f"{soft:.4f}", "softScaled": f"{temperature * temperature * soft:.4f}", "label": f"{from_label:.4f}",
            "shipped": {"teacher": f"{from_teacher:.4f}", "share": f"{100 * from_teacher / (from_label + from_teacher):.1f}"},
            "scaled": {"teacher": f"{scaled:.4f}", "share": f"{100 * scaled / (from_label + scaled):.1f}"},
        })
    students, teachers, temperature = practice_answer.STUDENTS, practice_answer.TEACHERS, practice_answer.TEMPERATURE
    batch = practice_answer.batch_soft_loss(students, teachers, temperature)
    return {
        "classes": CLASSES, "label": LABEL, "alpha": ALPHA, "rows": rows,
        "practice": {"temperature": temperature, "examples": len(students), "classes": len(students[0]), "batch": f"{batch:.4f}", "perEntry": f"{batch / len(students[0]):.4f}"},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on ticket.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_ticket_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "ticket.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {
            "classes": CLASSES, "teacher": TEACHER, "student": STUDENT, "label": LABEL, "alpha": ALPHA, "temperatures": TEMPERATURES,
            "practice": {"teachers": practice_answer.TEACHERS, "students": practice_answer.STUDENTS, "temperature": practice_answer.TEMPERATURE},
        })

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([row["shipped"]["share"] for row in trace["rows"]], ["41.9", "17.0", "4.8"])
        self.assertEqual([row["scaled"]["share"] for row in trace["rows"]], ["41.9", "44.9", "44.7"])
        self.assertEqual([row["softScaled"] for row in trace["rows"]], ["0.6386", "0.8408", "0.9005"])
        self.assertEqual(trace["rows"][2]["teacher"], ["41.8", "28.7", "17.4", "12.0"])
        self.assertEqual(trace["practice"], {"temperature": 4, "examples": 3, "classes": 4, "batch": "0.6185", "perEntry": "0.1546"})


if __name__ == "__main__":
    unittest.main()
