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
import re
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


def lesson_ticket():
    return {
        "classes": CLASSES, "teacher": TEACHER, "student": STUDENT, "label": LABEL, "alpha": ALPHA, "temperatures": TEMPERATURES,
        "practice": {"teachers": practice_answer.TEACHERS, "students": practice_answer.STUDENTS, "temperature": practice_answer.TEMPERATURE},
    }


def derive_trace(data=None):
    """Everything the animation needs, from the real functions, as text with
    a fixed number of decimals: the probabilities of the teacher and of the
    student at each temperature, the soft loss, the pull of each term and the
    teacher's share with and without the factor, and the practice answer's
    batch loss. The animation's JavaScript port must reproduce this exactly.
    With no ticket it is the lesson's own; the further inputs pass theirs."""
    data = data or lesson_ticket()
    teacher, student, label, alpha = data["teacher"], data["student"], data["label"], data["alpha"]
    percent = lambda values: [f"{100 * value:.1f}" for value in values]
    rows = []
    for temperature in data["temperatures"]:
        from_label, from_teacher = pulls(student, teacher, label, temperature, alpha, 1)
        _, scaled = pulls(student, teacher, label, temperature, alpha, temperature * temperature)
        soft = soft_loss(student, teacher, temperature)
        rows.append({
            "temperature": temperature,
            "teacher": percent(softmax(teacher, temperature)), "student": percent(softmax(student, temperature)),
            "soft": f"{soft:.4f}", "softScaled": f"{temperature * temperature * soft:.4f}", "label": f"{from_label:.4f}",
            "shipped": {"teacher": f"{from_teacher:.4f}", "share": f"{100 * from_teacher / (from_label + from_teacher):.1f}"},
            "scaled": {"teacher": f"{scaled:.4f}", "share": f"{100 * scaled / (from_label + scaled):.1f}"},
        })
    students, teachers, temperature = data["practice"]["students"], data["practice"]["teachers"], data["practice"]["temperature"]
    batch = practice_answer.batch_soft_loss(students, teachers, temperature)
    return {
        "classes": data["classes"], "label": label, "alpha": alpha, "rows": rows,
        "practice": {"temperature": temperature, "examples": len(students), "classes": len(students[0]), "batch": f"{batch:.4f}", "perEntry": f"{batch / len(students[0]):.4f}"},
    }


DURATIONS = [4.2, 4.6, 5.0, 4.4, 5.0, 4.6]   # the model's seconds for its six steps, in order
ROUND_APART = 0.002                          # as the model's ROUND_APART, in parts of a last place


def written(data):
    """Every number the figure writes, with the places it is written to, in the order the model's buildTrace writes them."""
    out = []
    teacher, student, label, alpha = data["teacher"], data["student"], data["label"], data["alpha"]
    for temperature in data["temperatures"]:
        from_label, from_teacher = pulls(student, teacher, label, temperature, alpha, 1)
        _, scaled = pulls(student, teacher, label, temperature, alpha, temperature * temperature)
        soft = soft_loss(student, teacher, temperature)
        out += [(100 * value, 1) for value in softmax(teacher, temperature) + softmax(student, temperature)]
        out += [(soft, 4), (temperature * temperature * soft, 4), (from_label, 4), (from_teacher, 4), (100 * from_teacher / (from_label + from_teacher), 1),
                (scaled, 4), (100 * scaled / (from_label + scaled), 1)]
    practice = data["practice"]
    batch = practice_answer.batch_soft_loss(practice["students"], practice["teachers"], practice["temperature"])
    return out + [(batch, 4), (batch / len(practice["students"][0]), 4)]


def kinds(data):
    """What each number of written() is, in the same order."""
    out = []
    for temperature in data["temperatures"]:
        out += [f"teacher percent at T = {temperature}"] * len(data["classes"]) + [f"student percent at T = {temperature}"] * len(data["classes"])
        out += [f"{name} at T = {temperature}" for name in ("soft", "softScaled", "label", "shipped teacher", "shipped share", "scaled teacher", "scaled share")]
    return out + ["batch", "perEntry"]


def margin(value, places):
    """How far a number is from where it would round the other way, in parts of the last place it is written to."""
    scaled = value * 10 ** places
    return abs(scaled - math.floor(scaled) - 0.5)


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def captions(trace):
    """The six captions, as the model's buildTimeline writes them."""
    classes, rows, practice = trace["classes"], trace["rows"], trace["practice"]
    first, last = rows[0], rows[-1]
    top = lambda shares: shares.index(max(shares))
    teacher_top, student_top = top([float(v) for v in first["teacher"]]), top([float(v) for v in first["student"]])
    values = [float(v) for v in last["teacher"]]
    second_at = values.index(sorted(values, reverse=True)[1])
    shipped = listed([f"{row['shipped']['share']}% at T = {row['temperature']}" for row in rows])
    scaled_pulls = listed([row["scaled"]["teacher"] for row in rows])
    scaled_shares = listed([f"{row['scaled']['share']}%" for row in rows])
    return [
        f"One ticket, {len(classes)} classes, and the label is {classes[trace['label']]}. The teacher says {classes[teacher_top]} with {first['teacher'][teacher_top]}%. "
        f"The student says {classes[student_top]} with {first['student'][student_top]}%. Two terms pull on the student: the label, and the teacher's whole distribution.",
        f"A temperature softens both distributions, so that the teacher's second choices show. At T = {last['temperature']} the teacher gives "
        f"{classes[teacher_top]} {last['teacher'][teacher_top]}% and {classes[second_at]} {last['teacher'][second_at]}%.",
        f"What shipped weighted the two terms half and half. The teacher's share of the pull is {shipped}. The label does nearly all the work.",
        f"The softer the distributions, the flatter the soft loss. The teacher's pull falls from {' to '.join(row['shipped']['teacher'] for row in rows)}: about as 1 over T squared.",
        f"Multiply the soft loss by T squared. The teacher's pull is {scaled_pulls}, and its share {scaled_shares}. Raising the temperature no longer turns the teacher down.",
        f"Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it "
        f"{practice['classes']} times too small: {practice['perEntry']} where {practice['batch']} belongs.",
    ]


def limits_broken(data):
    """Every limit of the figure a ticket breaks, in the order the model's refuseInput() and refuse() check them. When
    the ticket itself breaks a limit, the lesson's functions are not run on it, and only those limits are named."""
    keys = []
    whole = lambda value: isinstance(value, int) and not isinstance(value, bool)
    finite = lambda value: isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)
    classes = data["classes"]
    count = len(classes)
    if not 2 <= count <= 5:
        keys.append("class count")
    if any(not isinstance(name, str) or not re.fullmatch(r"[a-z]{1,8}", name) for name in classes) or len(set(classes)) != count:
        keys.append("class names")
    rows_fit = lambda rows: all(isinstance(row, list) and len(row) == count and all(finite(value) and -15 <= value <= 15 for value in row) for row in rows)
    if not rows_fit([data["teacher"], data["student"]]):
        keys.append("logits")
    if not whole(data["label"]) or not 0 <= data["label"] < count:
        keys.append("label")
    if data["alpha"] != 0.5:
        keys.append("alpha")
    temperatures = data["temperatures"]
    if len(temperatures) != 3:
        keys.append("temperature count")
    if temperatures[0] != 1:
        keys.append("first temperature")
    if any(not whole(t) or t > 10 or (index and t <= temperatures[index - 1]) for index, t in enumerate(temperatures)):
        keys.append("temperatures")
    practice = data["practice"]
    if len(practice["students"]) < 2 or len(practice["teachers"]) != len(practice["students"]):
        keys.append("practice batch")
    if not rows_fit(practice["students"] + practice["teachers"]):
        keys.append("practice logits")
    if not whole(practice["temperature"]) or not 1 <= practice["temperature"] <= 10:
        keys.append("practice temperature")
    if keys:
        return keys
    rows = derive_trace(data)["rows"]
    ranked = lambda values: sorted((float(v) for v in values), reverse=True)
    if any(ranked(rows[0][who])[0] == ranked(rows[0][who])[1] for who in ("teacher", "student")):
        keys.append("top")
    lasts = ranked(rows[-1]["teacher"])
    if lasts[0] == lasts[1] or (len(lasts) > 2 and lasts[1] == lasts[2]):
        keys.append("second")
    if any(float(v) >= 100 for row in rows for v in row["student"]):
        keys.append("hundred")
    pulled = [float(row["shipped"]["teacher"]) for row in rows]
    if any(b >= a for a, b in zip(pulled, pulled[1:])):
        keys.append("falls")
    times = [float(row["scaled"]["teacher"]) for row in rows]
    if max(times) > 1.25 * min(times):
        keys.append("square")
    if float(rows[-1]["shipped"]["share"]) >= 5:
        keys.append("nearly all")
    shares = [float(row["scaled"]["share"]) for row in rows]
    if max(shares) - min(shares) >= 5:
        keys.append("keeps")
    if min(margin(value, places) for value, places in written(data)) < ROUND_APART:
        keys.append("rounding")
    return keys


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


    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further tickets: each stored trace is what the real functions give,
        every number in it is what the textbook formulas give as written, and every caption is pinned."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        for data, stored in zip(inputs, traces):
            self.assertEqual(stored, derive_trace(data))
            self.assertEqual(limits_broken(data), [])
            teacher, student, label, alpha = data["teacher"], data["student"], data["label"], data["alpha"]
            practice = data["practice"]
            self.assertEqual((practice["teachers"][0], practice["students"][0]), (teacher, student), "the practice batch starts with the ticket, as in the lesson")
            # The slopes in closed form, against the pulls the lesson measures by nudging, compared as the figure writes them.
            hard = math.fsum(abs(slope) for slope in hard_slopes(student, label))
            for row in stored["rows"]:
                temperature = row["temperature"]
                soft = math.fsum(abs(slope) for slope in soft_slopes(student, teacher, temperature))
                self.assertEqual(row["teacher"], [f"{100 * p:.1f}" for p in probabilities(teacher, temperature)])
                self.assertEqual(row["student"], [f"{100 * q:.1f}" for q in probabilities(student, temperature)])
                self.assertEqual((row["soft"], row["softScaled"]), (f"{divergence(student, teacher, temperature):.4f}", f"{temperature ** 2 * divergence(student, teacher, temperature):.4f}"))
                self.assertEqual(row["label"], f"{alpha * hard:.4f}")
                self.assertEqual(row["shipped"], {"teacher": f"{(1 - alpha) * soft:.4f}", "share": f"{100 * soft / (hard + soft):.1f}"})
                self.assertEqual(row["scaled"], {"teacher": f"{(1 - alpha) * temperature ** 2 * soft:.4f}", "share": f"{100 * temperature ** 2 * soft / (hard + temperature ** 2 * soft):.1f}"})
            batch = practice["temperature"] ** 2 * math.fsum(divergence(s, t, practice["temperature"]) for s, t in zip(practice["students"], practice["teachers"])) / len(practice["students"])
            self.assertEqual((stored["practice"]["batch"], stored["practice"]["perEntry"]), (f"{batch:.4f}", f"{batch / len(data['classes']):.4f}"))
        self.assertEqual([captions(trace) for trace in traces], [
            ["One ticket, 3 classes, and the label is login. The teacher says login with 66.5%. The student says refund with 55.0%. Two terms pull on the student: the label, and the teacher's whole distribution.",
             "A temperature softens both distributions, so that the teacher's second choices show. At T = 6 the teacher gives login 39.0% and refund 33.0%.",
             "What shipped weighted the two terms half and half. The teacher's share of the pull is 35.7% at T = 1, 5.8% at T = 3 and 1.5% at T = 6. The label does nearly all the work.",
             "The softer the distributions, the flatter the soft loss. The teacher's pull falls from 0.4180 to 0.0466 to 0.0114: about as 1 over T squared.",
             "Multiply the soft loss by T squared. The teacher's pull is 0.4180, 0.4197 and 0.4116, and its share 35.7%, 35.8% and 35.4%. Raising the temperature no longer turns the teacher down.",
             "Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it 3 times too small: 0.0870 where 0.2610 belongs."],
            ["One ticket, 5 classes, and the label is delivery. The teacher says delivery with 45.4%. The student says refund with 46.3%. Two terms pull on the student: the label, and the teacher's whole distribution.",
             "A temperature softens both distributions, so that the teacher's second choices show. At T = 5 the teacher gives delivery 26.1% and refund 23.6%.",
             "What shipped weighted the two terms half and half. The teacher's share of the pull is 29.8% at T = 1, 10.4% at T = 2 and 2.0% at T = 5. The label does nearly all the work.",
             "The softer the distributions, the flatter the soft loss. The teacher's pull falls from 0.3847 to 0.1048 to 0.0181: about as 1 over T squared.",
             "Multiply the soft loss by T squared. The teacher's pull is 0.3847, 0.4194 and 0.4526, and its share 29.8%, 31.6% and 33.3%. Raising the temperature no longer turns the teacher down.",
             "Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it 5 times too small: 0.0949 where 0.4747 belongs."],
        ])
        self.assertEqual(captions(derive_trace())[1], "A temperature softens both distributions, so that the teacher's second choices show. At T = 4 the teacher gives billing 41.8% and bug 28.7%.")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """limits_broken mirrors the model's refuseInput() and refuse() and names every limit a ticket breaks, in the
        model's order; each limit sits beside a ticket that fits at its edge. The model's test holds the same tickets."""
        own = lesson_ticket()
        second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

        def changed(data, edit):
            out = copy.deepcopy(data)
            edit(out)
            return out

        def ticket_with(data, teacher=None, student=None, **fields):
            """A copy of a ticket with other logits, the practice's first example following the ticket as in the lesson."""
            out = copy.deepcopy(data)
            if teacher is not None:
                out["teacher"] = out["practice"]["teachers"][0] = teacher
            if student is not None:
                out["student"] = out["practice"]["students"][0] = student
            out.update(fields)
            return out

        def practice(data, **fields):
            return changed(data, lambda out: out["practice"].update(fields))

        two = {"classes": ["refund", "login"], "teacher": [0.0, 0.5], "student": [0.9, -0.8], "label": 1, "alpha": 0.5, "temperatures": [1, 2, 4],
               "practice": {"teachers": [[0.0, 0.5], [-0.5, 0.5]], "students": [[0.9, -0.8], [0.7, 2.0]], "temperature": 4}}
        six = lambda d: d.update(classes=d["classes"] + ["spam"], teacher=d["teacher"] + [1.0], student=d["student"] + [0.5],
                                 practice={"teachers": [row + [0.0] for row in d["practice"]["teachers"]], "students": [row + [0.0] for row in d["practice"]["students"]], "temperature": 5})
        one = lambda d: d.update(classes=["refund"], teacher=[4.0], student=[1.1], label=0, practice={"teachers": [[4.0], [0.5]], "students": [[1.1], [-0.8]], "temperature": 6})
        rounding = ["rounding"]
        cases = [
            (["class count"], "one class", changed(second, one)),
            ([], "two classes", two),
            (["class count"], "six classes", changed(third, six)),
            ([], "names of eight letters", changed(second, lambda d: d.update(classes=["accounts", "password", "spamming"]))),
            (["class names"], "a class of nine letters", changed(third, lambda d: d.update(classes=["billing", "refund", "damage", "deliverys", "other"]))),
            (["class names"], "a class with a capital", changed(second, lambda d: d.update(classes=["refund", "Login", "spam"]))),
            (["class names"], "a class named twice", changed(second, lambda d: d.update(classes=["refund", "login", "refund"]))),
            ([], "a teacher shifted up by 10, to 15", ticket_with(second, teacher=[14.0, 15.0, 13.0])),
            (["logits"], "a teacher logit of 15.5", changed(second, lambda d: d.update(teacher=[14.5, 15.5, 13.5]))),
            ([], "a student shifted down by 14, to -15", ticket_with(third, student=[-12.3, -12.0, -13.8, -13.6, -15.0])),
            (["logits"], "a student of two logits for three classes", changed(second, lambda d: d.update(student=[1.1, 0.3]))),
            ([], "a label of the last class", ticket_with(second, label=2)),
            (["label"], "a label of 3 for three classes", ticket_with(second, label=3)),
            (["label"], "a label of -1", ticket_with(second, label=-1)),
            (["alpha"], "alpha 0.7", ticket_with(second, alpha=0.7)),
            (["temperature count"], "two temperatures", ticket_with(second, temperatures=[1, 6])),
            (["temperature count"], "four temperatures", ticket_with(second, temperatures=[1, 2, 3, 6])),
            (["first temperature"], "a first temperature of 2", ticket_with(second, temperatures=[2, 3, 6])),
            ([], "temperatures up to 10", ticket_with(second, temperatures=[1, 4, 10])),
            (["temperatures"], "temperatures that do not rise", ticket_with(second, temperatures=[1, 3, 3])),
            (["temperatures"], "a temperature of 11", ticket_with(second, temperatures=[1, 3, 11])),
            (["temperatures"], "a temperature of 2.5", ticket_with(second, temperatures=[1, 2.5, 6])),
            (["practice batch"], "a practice batch of one example", practice(second, teachers=[[4.0, 5.0, 3.0]], students=[[1.1, 0.3, 0.1]])),
            (["practice batch"], "a practice of three students and two teachers", practice(second, students=[[1.1, 0.3, 0.1], [-0.8, 0.1, 2.1], [0.0, 0.0, 0.0]])),
            (["practice logits"], "a practice example of two logits", practice(second, students=[[1.1, 0.3, 0.1], [-0.8, 0.1]])),
            (["practice logits"], "a practice logit of 16", practice(second, teachers=[[4.0, 5.0, 3.0], [0.5, 16.0, 2.5]])),
            ([], "a practice temperature of 10", practice(second, temperature=10)),
            ([], "a practice temperature of 1", practice(second, temperature=1)),
            (["practice temperature"], "a practice temperature of 11", practice(second, temperature=11)),
            (["practice temperature"], "a practice temperature of 0.5", practice(second, temperature=0.5)),
            (["top", "second", "square"], "a teacher that ties at T = 1", ticket_with(second, teacher=[5.0, 5.0, 3.0])),
            (["top", "rounding"], "a student that ties at T = 1", ticket_with(second, student=[1.1, 1.1, 0.1])),
            (["second", "square"], "a teacher whose first two choices meet at T = 6", ticket_with(second, teacher=[4.999, 5.0, 3.0])),
            (["second"], "a teacher whose second and third choices meet at T = 6", ticket_with(second, teacher=[4.0, 5.0, 4.0])),
            (["hundred", "square", "nearly all", "keeps"], "a student sure of refund", ticket_with(second, student=[7.4, -0.5, -1.9])),
            (["falls"], "a student that already agrees with its teacher", ticket_with(second, student=[1.1, 2.1, 0.1])),
            (["falls", "square", "nearly all", "keeps", "rounding"], "a student and a teacher both sure of refund", ticket_with(second, teacher=[8.0, 1.0, 0.0], student=[7.0, 0.5, 0.0], label=0)),
            ([], "a pull times T squared 1.24 times its least", ticket_with(third, student=[2.5, 2.0, -0.3, 0.4, -1.4])),
            (["square"], "a pull times T squared 1.25 times its least", ticket_with(third, student=[1.7, 1.5, 1.4, 0.4, -1.0])),
            ([], "as shipped the teacher has 4.9% at T = 4", ticket_with(own, student=[0.75, 1.8, 0.05, -0.5])),
            (["nearly all"], "as shipped the teacher has 5.1% at T = 4", ticket_with(own, teacher=[3.9, 2.0, 0.5, -1.0])),
            ([], "with the factor a share that moves 4.9 points", ticket_with(third, student=[3.4, 1.0, -1.1, -0.8, -1.4])),
            (["keeps"], "with the factor a share that moves 5.2 points", ticket_with(third, student=[1.7, 3.8, 0.2, -0.1, -0.3])),
            ([], "a number 0.0024 of a place from rounding the other way", ticket_with(second, student=[1.26, 0.3, 0.3])),
            (rounding, "a teacher's percent near rounding", ticket_with(second, teacher=[3.95, 4.65, 2.95])),
            (rounding, "a student's percent near rounding", ticket_with(third, student=[2.5, 2.0, 0.2, -0.05, -1.95])),
            (rounding, "a soft loss near rounding", ticket_with(second, student=[1.15, -0.7, -0.5])),
            (rounding, "a soft loss times T squared near rounding", ticket_with(second, student=[0.35, -0.25, 0.15])),
            (rounding, "a pull of the label near rounding", ticket_with(third, student=[1.75, 2.0, 0.11, 0.28, -1.0])),
            (rounding, "a pull of the teacher as shipped near rounding", ticket_with(second, student=[1.05, 0.6, 0.9])),
            (rounding, "a share as shipped near rounding", ticket_with(second, student=[2.1, 1.1, -0.2])),
            (rounding, "a pull of the teacher with the factor near rounding", ticket_with(second, student=[0.75, 0.3, 0.1])),
            (rounding, "a share with the factor near rounding", ticket_with(third, student=[1.7, 2.13, 0.4, 0.49, -1.0])),
            (rounding, "a batch loss near rounding", ticket_with(third, student=[2.35, 1.15, 0.2, -0.25, -1.0])),
            (rounding, "a loss per entry near rounding", ticket_with(third, student=[1.7, 2.0, 0.37, 0.41, -1.15])),
        ]
        for keys, label, data in cases:
            with self.subTest(label):
                self.assertEqual(limits_broken(data), keys)
        fitting = [(label, data) for keys, label, data in cases if not keys]
        self.assertEqual((len(cases), len(fitting)), (55, 12))
        speeds = {label: max(len(caption) / seconds for caption, seconds in zip(captions(derive_trace(data)), DURATIONS)) for label, data in fitting}
        self.assertLessEqual(max(speeds.values()), 60)
        self.assertEqual(max(speeds, key=speeds.get), "names of eight letters")
        # Each case near rounding is refused for the one kind of number it names, and nothing else is near.
        near = {label: sorted({kind.split(" at ")[0] for (value, places), kind in zip(written(data), kinds(data)) if margin(value, places) < ROUND_APART})
                for keys, label, data in cases if label.endswith("near rounding")}
        self.assertEqual(near, {
            "a teacher's percent near rounding": ["teacher percent"], "a student's percent near rounding": ["student percent"],
            "a soft loss near rounding": ["soft"], "a soft loss times T squared near rounding": ["softScaled"], "a pull of the label near rounding": ["label"],
            "a pull of the teacher as shipped near rounding": ["shipped teacher"], "a share as shipped near rounding": ["shipped share"],
            "a pull of the teacher with the factor near rounding": ["scaled teacher"], "a share with the factor near rounding": ["scaled share"],
            "a batch loss near rounding": ["batch"], "a loss per entry near rounding": ["perEntry"],
        })
        # The lesson looks only at the gaps between logits: a ticket shifted by a constant gives the same trace.
        self.assertEqual(derive_trace(ticket_with(second, teacher=[14.0, 15.0, 13.0])), derive_trace(second))
        self.assertEqual(derive_trace(ticket_with(third, student=[-12.3, -12.0, -13.8, -13.6, -15.0])), derive_trace(third))
        self.assertEqual([round(margin(value, places), 6) for value, places in [(0.25, 1), (24.05, 1), (0.12345, 4), (41.9, 1), (0.0475, 4)]], [0, 0, 0, 0.5, 0.5])


if __name__ == "__main__":
    unittest.main()
