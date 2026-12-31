"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every merged probability is
compared with an independent sum that goes through the student classes one
at a time (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, RANDOM, by_class, expected, log_sum_exp, random_outputs, run_alone, run_source_alone, soft
from label_merge import practice_answer
from label_merge.solution import CLASS_OF, TICKETS, merge, merge_by_max, show, top

CLASSES = ["billing", "access", "bug"]


def fine_of(values):
    return dict(zip(CLASS_OF, values))


def four(shares):
    return [f"{share:.4f}" for share in shares.values()]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_nine_intents_in_three_classes_and_four_tickets(self):
        self.assertEqual(len(CLASS_OF), 9)
        self.assertEqual([list(CLASS_OF.values()).count(name) for name in CLASSES], [3, 3, 3])
        self.assertEqual(len(TICKETS), 4)
        for ticket, values in TICKETS.items():
            self.assertEqual(len(values), 9, ticket)
            self.assertTrue(math.isclose(sum(values), 1.0), ticket)
            self.assertTrue(all(0 <= value <= 1 for value in values))

    def test_the_merged_probabilities_of_the_four_tickets(self):
        merged = [four(merge(fine_of(values), CLASS_OF)) for values in TICKETS.values()]
        self.assertEqual(merged, [["0.6000", "0.3300", "0.0700"], ["0.0200", "0.9500", "0.0300"], ["0.0400", "0.3200", "0.6400"], ["0.5500", "0.0400", "0.4100"]])
        self.assertEqual([top(merge(fine_of(values), CLASS_OF)) for values in TICKETS.values()], ["billing", "access", "bug", "billing"])

    def test_merge_is_the_sum_over_the_intents_of_each_class(self):
        for values in TICKETS.values():
            fine = fine_of(values)
            merged, summed = merge(fine, CLASS_OF), by_class(fine, CLASS_OF)
            self.assertEqual(list(merged), CLASSES, "the classes come in the order their first intent appears")
            for name in CLASSES:
                self.assertTrue(math.isclose(merged[name], summed[name], rel_tol=1e-12))
            self.assertTrue(math.isclose(sum(merged.values()), 1.0), "adding up keeps the total at one")

    def test_a_class_for_every_intent_changes_nothing_and_one_class_for_all_gets_everything(self):
        fine = fine_of(TICKETS["charged twice, and the invoice is wrong"])
        same = {label: label for label in CLASS_OF}
        self.assertEqual(merge(fine, same), fine)
        everything = merge(fine, {label: "any" for label in CLASS_OF})
        self.assertEqual(list(everything), ["any"])
        self.assertTrue(math.isclose(everything["any"], 1.0))

    def test_merging_in_two_stages_is_merging_once(self):
        middle = {"refund": "money back", "dispute": "money back", "invoice": "papers", "password": "sign in", "sso": "sign in", "locked": "sign in",
                  "crash": "broken", "data loss": "broken", "slow": "speed"}
        last = {"money back": "billing", "papers": "billing", "sign in": "access", "broken": "bug", "speed": "bug"}
        for values in TICKETS.values():
            fine = fine_of(values)
            twice, once = merge(merge(fine, middle), last), merge(fine, CLASS_OF)
            for name in CLASSES:
                self.assertTrue(math.isclose(twice[name], once[name], rel_tol=1e-12))

    def test_a_teacher_label_with_no_student_class_is_refused(self):
        fine = fine_of([0.20, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.01])
        fine["other"] = 0.02
        with self.assertRaises(ValueError) as caught:
            merge(fine, CLASS_OF)
        self.assertEqual(str(caught.exception), "the teacher label other has no student class")

    def test_probabilities_that_do_not_add_up_to_one_are_refused(self):
        top_three = {"refund": 0.22, "invoice": 0.20, "password": 0.30}
        with self.assertRaises(ValueError) as caught:
            merge(top_three, CLASS_OF)
        self.assertEqual(str(caught.exception), "the teacher's probabilities add up to 0.720, not to 1")
        with self.assertRaises(ValueError):
            merge(fine_of([0.22, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.01001]), CLASS_OF)
        nearly = merge(fine_of([0.22, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.0100001]), CLASS_OF)
        self.assertEqual(top(nearly), "billing", "a difference in the seventh decimal is taken for rounding")
        with self.assertRaises(ValueError):
            merge({}, CLASS_OF)

    def test_what_shipped_takes_the_largest_intent_of_each_class(self):
        shipped = [four(merge_by_max(fine_of(values), CLASS_OF)) for values in TICKETS.values()]
        self.assertEqual(shipped, [["0.3929", "0.5357", "0.0714"], ["0.0154", "0.9538", "0.0308"], ["0.0370", "0.5185", "0.4444"], ["0.6944", "0.0278", "0.2778"]])
        first = merge_by_max(fine_of(TICKETS["charged twice, and the invoice is wrong"]), CLASS_OF)
        self.assertTrue(math.isclose(first["access"], 0.30 / (0.22 + 0.30 + 0.04)))
        self.assertTrue(math.isclose(sum(first.values()), 1.0), "it adds up to one as well, which is why nobody noticed")
        self.assertEqual([top(merge_by_max(fine_of(values), CLASS_OF)) for values in TICKETS.values()], ["access", "access", "access", "billing"])

    def test_top_is_the_class_with_the_largest_probability(self):
        self.assertEqual(top({"billing": 0.2, "access": 0.5, "bug": 0.3}), "access")
        self.assertEqual(top({"billing": 0.4, "access": 0.4, "bug": 0.2}), "billing", "the first of two that are equal")
        self.assertEqual(top({"only": 1.0}), "only")

    def test_show_writes_probabilities_with_two_decimals(self):
        self.assertEqual(show({"billing": 0.6, "access": 0.33, "bug": 0.07}), "billing 0.60, access 0.33, bug 0.07")
        self.assertEqual(show({}), "")

    def test_inputs_are_not_modified(self):
        fine = fine_of(TICKETS["charged twice, and the invoice is wrong"])
        before = copy.deepcopy((fine, CLASS_OF, TICKETS))
        merge(fine, CLASS_OF)
        merge_by_max(fine, CLASS_OF)
        top(fine)
        practice_answer.merge_logits(fine, CLASS_OF)
        self.assertEqual((fine, CLASS_OF, TICKETS), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its merge_logits replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def merge_logits(logits, class_of):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def logits(self):
        return dict(zip(CLASS_OF, practice_answer.LOGITS))

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the student's probability for billing should be 0.60; from the merged logits it is 0.99\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_the_largest_logit(self):
        largest = '''def merge_logits(logits, class_of):
    best = {}
    for label, logit in logits.items():
        coarse = class_of[label]
        if coarse not in best or logit > best[coarse]:
            best[coarse] = logit
    return best'''
        self.assertEqual(self.first_line_of(largest), "NOT OK: the student's probability for billing should be 0.60; from the merged logits it is 0.39")

    def test_starter_check_catches_a_version_that_takes_the_logarithm_of_the_mean(self):
        mean = '''def merge_logits(logits, class_of):
    sums = {}
    counts = {}
    for label, logit in logits.items():
        coarse = class_of[label]
        sums[coarse] = sums.get(coarse, 0.0) + math.exp(logit)
        counts[coarse] = counts.get(coarse, 0) + 1
    merged = {}
    for coarse in sums:
        merged[coarse] = math.log(sums[coarse] / counts[coarse])
    return merged'''
        self.assertEqual(self.first_line_of(mean), "NOT OK: with classes of 3 and 6 intents, money should be 0.60; from the merged logits it is 0.75")

    def test_a_version_that_takes_the_largest_logit_out_first_also_prints_the_expected_output(self):
        stable = '''def merge_logits(logits, class_of):
    groups = {}
    for label, logit in logits.items():
        groups.setdefault(class_of[label], []).append(logit)
    merged = {}
    for coarse, values in groups.items():
        largest = max(values)
        total = 0.0
        for value in values:
            total += math.exp(value - largest)
        merged[coarse] = largest + math.log(total)
    return merged'''
        result = run_source_alone(self.edited_starter(stable))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_merges_logits_so_that_the_probabilities_are_the_merged_probabilities(self):
        logits = self.logits()
        merged = practice_answer.merge_logits(logits, CLASS_OF)
        self.assertEqual(four(merged), ["3.1019", "2.4958", "0.9557"])
        self.assertEqual(four(practice_answer.softmax(merged)), ["0.6015", "0.3281", "0.0703"])
        wanted = merge(soft(logits), CLASS_OF)
        for name in CLASSES:
            self.assertTrue(math.isclose(practice_answer.softmax(merged)[name], wanted[name], abs_tol=1e-12))
            self.assertTrue(math.isclose(merged[name], log_sum_exp([logit for label, logit in logits.items() if CLASS_OF[label] == name]), abs_tol=1e-12))
        shifted = practice_answer.merge_logits({label: logit + 5.0 for label, logit in logits.items()}, CLASS_OF)
        for name in CLASSES:
            self.assertTrue(math.isclose(shifted[name], merged[name] + 5.0, abs_tol=1e-12), "a shift of every teacher logit is the same shift of every student logit")
        with self.assertRaises(ValueError) as caught:
            practice_answer.merge_logits({"other": 1.0}, CLASS_OF)
        self.assertEqual(str(caught.exception), "the teacher label other has no student class")

    def test_the_softmax_and_the_first_try_of_the_practice_file(self):
        logits = self.logits()
        shares = practice_answer.softmax(logits)
        self.assertTrue(math.isclose(sum(shares.values()), 1.0))
        for label in logits:
            self.assertTrue(math.isclose(shares[label], soft(logits)[label], abs_tol=1e-12))
        added = practice_answer.add_up(logits, CLASS_OF)
        self.assertTrue(math.isclose(added["billing"], 2.1 + 2.0 + 1.9))
        self.assertEqual(four(practice_answer.softmax(added)), ["0.9916", "0.0074", "0.0010"], "adding logits up multiplies probabilities")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def merge_logits"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def merge(fine, class_of):", "def show("), segment(text, "def merge(fine, class_of):", "def merge_by_max("), "the practice has the merge of the worked example")
        self.assertEqual(segment(starter, "def show(shares):", "def softmax("), segment(text, "def show(shares):", 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# The student class of every teacher intent.", "# The teacher's logits"), segment(text, "# The student class of every teacher intent.", "# The teacher's probabilities"))


def random_flips():
    """How many of the seeded random teacher outputs get another top class from what shipped."""
    return sum(1 for fine in random_outputs(list(CLASS_OF)) if top(merge(fine, CLASS_OF)) != top(merge_by_max(fine, CLASS_OF)))


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the intents
    with their classes, every ticket with the teacher's nine probabilities
    and the three merged ones both ways, how many tickets get the wrong
    class, the largest gap, the count on seeded random teacher outputs, and
    the practice answer. The animation's JavaScript port must reproduce this
    exactly. For a further input, its intents, tickets and logits as
    JavaScript reads them, where a whole number written 2000.0 is the number
    2000, and its count of the random outputs that changed, which the tests
    of the further inputs draw again."""
    if data is None:
        class_of, entries, logit_values = CLASS_OF, list(TICKETS.items()), practice_answer.LOGITS
        runs, flips = RANDOM["runs"], random_flips()
    else:
        data = normalized(data)
        class_of, entries, logit_values = data["classOf"], [(entry["text"], entry["probabilities"]) for entry in data["tickets"]], data["logits"]
        runs, flips = data["random"]["runs"], data["random"]["flips"]
    tickets = []
    wrong = 0
    gap = 0.0
    for text, values in entries:
        fine = dict(zip(class_of, values))
        added, shipped = merge(fine, class_of), merge_by_max(fine, class_of)
        wrong += top(added) != top(shipped)
        gap = max([gap] + [abs(shipped[name] - added[name]) for name in added])
        tickets.append({"text": text, "fine": [f"{value:.2f}" for value in values], "added": four(added), "shipped": four(shipped), "topAdded": top(added), "topShipped": top(shipped)})
    logits = dict(zip(class_of, logit_values))
    merged = practice_answer.merge_logits(logits, class_of)
    return {
        "classes": list(dict.fromkeys(class_of.values())),
        "intents": [{"name": label, "class": coarse} for label, coarse in class_of.items()],
        "tickets": tickets,
        "wrong": wrong,
        "gap": f"{gap:.4f}",
        "random": {"runs": runs, "flips": flips, "percent": f"{100 * flips / runs:.1f}"},
        "practice": {"logits": four(merged), "shares": four(practice_answer.softmax(merged)), "addedUp": four(practice_answer.softmax(practice_answer.add_up(logits, class_of)))},
    }


# ---------------------------------------------------------- further inputs
#
# After each rest the figure replays two further inputs (alternate-inputs.json), traced by derive_trace above. The
# figure turns away an input it could not draw truthfully, with the reason: limits_broken() mirrors those limits in
# the model's order, and limit_cases() holds the inputs at their edges, which the node suite builds as well.

DURATIONS = {"intro": 4.0, "shipped": 4.6, "first": 4.2, "rest": 4.2, "compare": 4.4, "tickets": 4.6, "random": 4.2, "practice": 4.0}
FIELDS = ["classOf", "tickets", "logits", "random"]
INTENT_MAX, CLASS_MAX, TEXT_MAX = 12, 12, 46
TALLEST, FIFTH = 30, (17, 23)            # in hundredths: the tallest bar of the first ticket, and what the captions call about a fifth
RUNS, FLIPS_MAX, LOGIT_MAX, SEED_MAX = (100, 5000), 999, 20, 2 ** 31 - 1
APART = 0.05                             # how far off a probability as shipped is where the captions call it still wrong
NEAR = 1e-6
HALVES = [0.125, 0.375, 0.625, 0.875]   # the probabilities as shipped that are exactly halfway at two decimals
NAME = re.compile(r"[a-z]+(?: [a-z]+)*")
TEXT = re.compile(r"[A-Za-z0-9,.'?!-]+(?: [A-Za-z0-9,.'?!-]+)*")
LIMITS = ["fields", "intents", "classes", "tickets", "probabilities", "tallest", "spread", "another", "piece", "ties", "example", "logits",
          "random", "printing", "rounding", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: delivery, payment, and account.",
        "What shipped took the largest intent of each class, 0.23, 0.29, and 0.03, and scaled them to add up to one. That makes payment the top class, with 0.53.",
        "Add the probabilities up. Delivery has three intents that each got about a fifth: 0.23 plus 0.19 plus 0.17 is 0.59.",
        "Payment adds up to 0.34, and account to 0.07. The teacher puts most of its weight on delivery, spread over three intents.",
        "So the student is taught delivery 0.59, where what shipped taught payment 0.53. The weight of delivery was spread, and its largest piece was smaller than the one large piece of payment.",
        "On the 4 tickets, what shipped teaches the wrong class for 1, and is off by up to 18.7 points. Where the class is right, the probability can still be wrong: 0.66 for 0.51.",
        "On 1,000 random teacher outputs, what shipped changes the top class for 208 of them: 20.8%.",
        "Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.",
    ],
    [
        "The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: transfers, cards, and security.",
        "What shipped took the largest intent of each class, 0.21, 0.04, and 0.28, and scaled them to add up to one. That makes security the top class, with 0.53.",
        "Add the probabilities up. Transfers has three intents that each got about a fifth: 0.21 plus 0.17 plus 0.20 is 0.58.",
        "Cards adds up to 0.09, and security to 0.33. The teacher puts most of its weight on transfers, spread over three intents.",
        "So the student is taught transfers 0.58, where what shipped taught security 0.53. The weight of transfers was spread, and its largest piece was smaller than the one large piece of security.",
        "On the 4 tickets, what shipped teaches the wrong class for 2, and is off by up to 19.8 points. Where the class is right, the probability can still be wrong: 0.62 for 0.52.",
        "On 5,000 random teacher outputs, what shipped changes the top class for 887 of them: 17.7%.",
        "Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.",
    ],
]


def normalized(value):
    """An input as JavaScript reads it: a whole number written 2000.0 is the number 2000."""
    if isinstance(value, dict):
        return {key: normalized(inner) for key, inner in value.items()}
    if isinstance(value, list):
        return [normalized(inner) for inner in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def is_number(value):
    """A number as JavaScript sees one: true is none there."""
    return not isinstance(value, bool) and isinstance(value, (int, float)) and math.isfinite(value)


def is_int(value):
    """A whole number as JavaScript's Number.isInteger sees it: JSON's 2000.0 is the number 2000 there."""
    return is_number(value) and float(value).is_integer()


def keyed(value, keys):
    return isinstance(value, dict) and sorted(value) == sorted(keys)


def hundredths(value):
    """A probability as a whole number of hundredths, or None when it is not one from 0 to 1. JSON's -0.0 is none, as
    Python writes it -0.00."""
    if not (is_number(value) and 0 <= value <= 1 and math.copysign(1.0, value) > 0):
        return None
    whole = round(value * 100)
    return whole if whole / 100 == value else None


def near_half(value, digits):
    """So near halfway at `digits` decimals that a last bit could turn it: Python adds up with exact rounding, where
    JavaScript adds one after another, and the exp and log of the two may differ in the last bit."""
    scaled = abs(value) * 10 ** digits
    return abs(scaled - math.floor(scaled) - 0.5) < NEAR


def exact_half(value):
    """Exactly halfway at one decimal, where JavaScript rounds up and Python to the even digit."""
    return float(4 * value).is_integer() and int(4 * value) % 2 == 1


def merged_tickets(data):
    """The two merges of every ticket, from the real functions."""
    class_of = data["classOf"]
    out = []
    for entry in data["tickets"]:
        fine = dict(zip(class_of, entry["probabilities"]))
        out.append((merge(fine, class_of), merge_by_max(fine, class_of)))
    return out


def two(text):
    return f"{float(text):.2f}"


def right_class_wrong_share(trace):
    """The ticket where what shipped teaches the right class with a probability more than 0.05 off: the captions'
    example, or -1."""
    classes = trace["classes"]
    for index, entry in enumerate(trace["tickets"]):
        at = classes.index(entry["topAdded"])
        if entry["topAdded"] == entry["topShipped"] and two(entry["added"][at]) != two(entry["shipped"][at]) and abs(float(entry["added"][at]) - float(entry["shipped"][at])) > APART:
            return index
    return -1


def listed(parts):
    return f"{', '.join(parts[:-1])}, and {parts[-1]}" if len(parts) > 2 else " and ".join(parts)


def captions_of(trace):
    """The eight captions of a trace, each with its kind and its seconds, written from the trace alone."""
    classes, intents, tickets, random = trace["classes"], trace["intents"], trace["tickets"], trace["random"]
    ticket = tickets[0]

    def in_class(name):
        return [ticket["fine"][index] for index, intent in enumerate(intents) if intent["class"] == name]

    def at(shares, name):
        return two(shares[classes.index(name)])

    largest = [sorted(in_class(name))[-1] for name in classes]
    same = tickets[right_class_wrong_share(trace)]

    def title(name):
        return name[0].upper() + name[1:]

    captions = [
        ("intro", f"The teacher's {len(intents)} probabilities for one ticket. Three intents belong to each of the student's classes: {listed(classes)}."),
        ("shipped", f"What shipped took the largest intent of each class, {listed(largest)}, and scaled them to add up to one. "
                    f"That makes {ticket['topShipped']} the top class, with {at(ticket['shipped'], ticket['topShipped'])}."),
        ("first", f"Add the probabilities up. {title(classes[0])} has three intents that each got about a fifth: {' plus '.join(in_class(classes[0]))} is {at(ticket['added'], classes[0])}."),
        ("rest", f"{title(classes[1])} adds up to {at(ticket['added'], classes[1])}, and {classes[2]} to {at(ticket['added'], classes[2])}. "
                 f"The teacher puts most of its weight on {ticket['topAdded']}, spread over three intents."),
        ("compare", f"So the student is taught {ticket['topAdded']} {at(ticket['added'], ticket['topAdded'])}, where what shipped taught {ticket['topShipped']} "
                    f"{at(ticket['shipped'], ticket['topShipped'])}. The weight of {ticket['topAdded']} was spread, and its largest piece was smaller than the one large piece of {ticket['topShipped']}."),
        ("tickets", f"On the {len(tickets)} tickets, what shipped teaches the wrong class for {trace['wrong']}, and is off by up to {100 * float(trace['gap']):.1f} points. "
                    f"Where the class is right, the probability can still be wrong: {at(same['shipped'], same['topAdded'])} for {at(same['added'], same['topAdded'])}."),
        ("random", f"On {random['runs']:,} random teacher outputs, what shipped changes the top class for {random['flips']} of them: {random['percent']}%."),
        ("practice", "Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum."),
    ]
    return [(kind, DURATIONS[kind], caption) for kind, caption in captions]


def flips_of(data):
    """How many of the input's seeded random teacher outputs get another top class from what shipped, drawn again."""
    data = normalized(data)
    class_of, random = data["classOf"], data["random"]
    return sum(1 for fine in random_outputs(list(class_of), random["seed"], random["runs"], random["alpha"])
               if top(merge(fine, class_of)) != top(merge_by_max(fine, class_of)))


def printed_apart(data, trace):
    """Whether JavaScript and Python could write a number of the trace apart: a probability as shipped exactly halfway
    at two decimals; a probability as shipped or a number of the practice so near halfway at four decimals that a
    last bit could turn it (a gap can be near halfway only when a probability as shipped is, as the added up ones have
    two decimals); or the largest gap or the share of the random outputs that changed, as a percent, exactly halfway
    at one decimal."""
    if any(float(text) in HALVES for entry in trace["tickets"] for text in entry["shipped"]):
        return True
    values = [share for _, shipped in merged_tickets(data) for share in shipped.values()]
    logits = dict(zip(data["classOf"], data["logits"]))
    merged = practice_answer.merge_logits(logits, data["classOf"])
    values += [*merged.values(), *practice_answer.softmax(merged).values(), *practice_answer.softmax(practice_answer.add_up(logits, data["classOf"])).values()]
    if any(near_half(value, 4) for value in values):
        return True
    random = data["random"]
    return exact_half(100 * float(trace["gap"])) or exact_half(100 * random["flips"] / random["runs"])


def rounded_apart(data, trace):
    """Whether the caption of the tickets, which writes the largest gap as a percent with one decimal from the four
    decimals of the trace, would state it otherwise than the gap rounded: 20.4 points for 20.45."""
    gap = max(abs(shipped[name] - added[name]) for added, shipped in merged_tickets(data) for name in added)
    return abs(float(f"{100 * float(trace['gap']):.1f}") - 100 * gap) > 0.05 + 1e-9


def limits_broken(data):
    """The keys of the limits an input breaks, in the model's order: the first is the one the model refuses it at. A
    limit that needs the ones before it to look further is reached only when they hold."""
    if not keyed(data, FIELDS):
        return ["fields"]
    class_of = data["classOf"]
    if not (isinstance(class_of, dict) and len(class_of) == 9 and all(len(label) <= INTENT_MAX and NAME.fullmatch(label) for label in class_of)):
        return ["intents"]
    coarse = list(class_of.values())
    classes = list(dict.fromkeys(coarse)) if all(isinstance(name, str) for name in coarse) else []
    if not (len(classes) == 3 and all(len(name) <= CLASS_MAX and NAME.fullmatch(name) and name != "constructor" for name in classes)
            and coarse == [name for name in classes for _ in range(3)]):
        return ["classes"]
    tickets = data["tickets"]
    if not (isinstance(tickets, list) and len(tickets) == 4 and all(keyed(entry, ["text", "probabilities"]) and isinstance(entry["text"], str)
                                                                    and len(entry["text"]) <= TEXT_MAX and TEXT.fullmatch(entry["text"]) for entry in tickets)
            and len({entry["text"] for entry in tickets}) == 4):
        return ["tickets"]
    parts = [[hundredths(value) for value in entry["probabilities"]] if isinstance(entry["probabilities"], list) and len(entry["probabilities"]) == 9 else None
             for entry in tickets]
    if not all(row is not None and None not in row and sum(row) == 100 for row in parts):
        return ["probabilities"]
    first = parts[0]
    groups = [first[0:3], first[3:6], first[6:9]]
    broken = []
    if max(first) > TALLEST:
        broken.append("tallest")
    if not all(FIFTH[0] <= part <= FIFTH[1] for part in groups[0]):
        broken.append("spread")
    picked = max(range(3), key=lambda group: (max(groups[group]), -group))
    if picked == 0:
        broken.append("another")
    else:
        at = groups[picked].index(max(groups[picked]))
        if not all(position == at or 3 * part <= max(groups[picked]) for position, part in enumerate(groups[picked])):
            broken.append("piece")
    for row in parts:
        sums = sorted(sum(row[3 * group:3 * group + 3]) for group in range(3))
        tops = sorted(max(row[3 * group:3 * group + 3]) for group in range(3))
        if sums[-1] == sums[-2] or tops[-1] == tops[-2]:
            broken.append("ties")
            break
    if broken:
        return broken
    entries = [{"added": four(added), "shipped": four(shipped), "topAdded": top(added), "topShipped": top(shipped)} for added, shipped in merged_tickets(data)]
    if right_class_wrong_share({"classes": classes, "tickets": entries}) < 0:
        broken.append("example")
    logits = data["logits"]
    if not (isinstance(logits, list) and len(logits) == 9 and all(is_number(value) and abs(value) <= LOGIT_MAX for value in logits)):
        broken.append("logits")
    random = data["random"]
    if not (keyed(random, ["seed", "runs", "alpha", "flips"]) and is_int(random["seed"]) and 0 <= random["seed"] <= SEED_MAX
            and is_int(random["runs"]) and RUNS[0] <= random["runs"] <= RUNS[1] and is_number(random["alpha"]) and random["alpha"] == 1
            and is_int(random["flips"]) and 0 <= random["flips"] <= min(random["runs"], FLIPS_MAX)):
        broken.append("random")
    if broken:
        return broken
    trace = derive_trace(data)
    if printed_apart(data, trace):
        return ["printing"]
    if rounded_apart(data, trace):
        return ["rounding"]
    if max(len(caption) / seconds for _, seconds, caption in captions_of(trace)) > 60:
        return ["captions pace"]
    return []


GONE = object()
WIDE_INTENTS = ["refund asked", "invoice typo", "charge twice", "new password", "single login", "account lock", "app crashing", "very slow ui", "lost my data"]
WIDE_CLASSES = ["money issues", "account help", "app problems"]
WIDE_TEXTS = ["charged twice, and the invoice is wrong again!", "cannot sign in after the reset, and it is late",
              "the app freezes and then loses my draft again!", "refund for the outage last week, all of it now"]


def limit_cases():
    """The inputs at the edges of the limits, named as the node suite names them, each with the keys of the limits it
    breaks, empty when it is drawn. edited() is the lesson's input with changes made: a change sets the value at a
    path of names and places, or with GONE takes the name away. with_intents() and with_classes() give the intents or
    their classes other names, in order."""
    own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))

    def lesson():
        return copy.deepcopy(own)

    def edited(*changes):
        data = lesson()
        for path, value in changes:
            holder = data
            for part in path[:-1]:
                holder = holder[part]
            if value is GONE:
                del holder[path[-1]]
            else:
                holder[path[-1]] = value
        return data

    def with_intents(labels):
        data = lesson()
        data["classOf"] = dict(zip(labels, data["classOf"].values()))
        return data

    def with_classes(names):
        data = lesson()
        data["classOf"] = dict(zip(data["classOf"], names))
        return data

    def P(k, *rest):
        return ["tickets", k, "probabilities", *rest]

    def C(label):
        return ["classOf", label]

    def first(values):
        return edited((P(0), values))

    labels = list(own["classOf"])
    classes = list(own["classOf"].values())
    logits = own["logits"]
    widest = {"classOf": dict(zip(WIDE_INTENTS, [name for name in WIDE_CLASSES for _ in range(3)])),
              "tickets": [{"text": text, "probabilities": entry["probabilities"]} for text, entry in zip(WIDE_TEXTS, own["tickets"])],
              "logits": logits, "random": {"seed": SEED_MAX, "runs": 5000, "alpha": 1.0, "flips": 999}}
    return [
        ("the lesson's tickets", lesson(), []),
        ("the lesson's tickets with the seed, the runs and the count written 1601.0, 2000.0 and 360.0",
         edited((["random", "seed"], 1601.0), (["random", "runs"], 2000.0), (["random", "flips"], 360.0)), []),
        ("two intents of 12 characters side by side", with_intents([*labels[:7], "very slow ui", "lost my data"]), []),
        ("every name at its longest: intents and classes of 12 characters, and tickets of 46", widest, []),
        ("a ticket that is certain, its probabilities written as the whole numbers 0 and 1", edited((P(1), [0, 0, 0, 1, 0, 0, 0, 0, 0])), []),
        ("a first ticket at the edges: intents of 0.17 and 0.23, and a largest intent of 0.30", first([0.23, 0.17, 0.17, 0.3, 0.05, 0.02, 0.02, 0.02, 0.02]), []),
        ("a piece of 0.10 beside the large piece of 0.30, a third of it", first([0.2, 0.2, 0.17, 0.3, 0.1, 0.01, 0.01, 0.0, 0.01]), []),
        ("the largest intent of the first ticket in the third class", first([0.22, 0.2, 0.18, 0.04, 0.02, 0.01, 0.3, 0.02, 0.01]), []),
        ("the fewest runs, none of them changed, and a seed of 0", edited((["random"], {"seed": 0, "runs": 100, "alpha": 1.0, "flips": 0})), []),
        ("the most runs and the most of them changed, with the largest seed", edited((["random"], {"seed": SEED_MAX, "runs": 5000, "alpha": 1.0, "flips": 999})), []),
        ("logits of 20 and -20", edited((["logits"], [20, -20, 0, 0, 0, 0, 0, 0, 20])), []),
        ("an intent named constructor", with_intents([*labels[:3], "constructor", *labels[4:]]), []),
        ("a ticket of 46 characters with an apostrophe, a comma, a question mark and a dash", edited((["tickets", 2, "text"], "can't sign in, is it the reset? help - please!")), []),
        ("a ticket that starts with a dash", edited((["tickets", 1, "text"], "- cannot sign in after the reset")), []),
        ("an example only just more than 0.05 off: 0.6301 for 0.5800", edited((P(3), [0.04, 0.02, 0.16, 0.02, 0.07, 0.11, 0.12, 0.0, 0.46])), []),
        ("null in place of the input", None, ["fields"]),
        ("a list in place of the input", [], ["fields"]),
        ("the input without the random outputs", edited((["random"], GONE)), ["fields"]),
        ("the input with a note beside its four parts", edited((["note"], "x")), ["fields"]),
        ("the input with a note in place of the random outputs", edited((["random"], GONE), (["note"], "x")), ["fields"]),
        ("eight intents", edited((C("data loss"), GONE)), ["intents"]),
        ("ten intents", edited((C("other"), "bug")), ["intents"]),
        ("an intent of 13 characters", with_intents([*labels[:8], "data was lost"]), ["intents"]),
        ("an intent named with a capital letter", with_intents([*labels[:4], "SSO", *labels[5:]]), ["intents"]),
        ("an intent named with two spaces", with_intents([*labels[:8], "data  loss"]), ["intents"]),
        ("an intent named with a digit", with_intents([*labels[:6], "error 404", *labels[7:]]), ["intents"]),
        ("an intent with a space at its end", with_intents([*labels[:7], "slow ", labels[8]]), ["intents"]),
        ("an intent with an empty name", with_intents([*labels[:8], ""]), ["intents"]),
        ("null in place of the classes of the intents", edited((["classOf"], None)), ["intents"]),
        ("a list in place of the classes of the intents", edited((["classOf"], labels)), ["intents"]),
        ("a class of 13 characters", with_classes(["billing issue"] * 3 + classes[3:]), ["classes"]),
        ("a class named constructor", with_classes(["constructor"] * 3 + classes[3:]), ["classes"]),
        ("a class named with a capital letter", with_classes(["Billing"] * 3 + classes[3:]), ["classes"]),
        ("a class named with a dash", with_classes(classes[:3] + ["log-in"] * 3 + classes[6:]), ["classes"]),
        ("two classes", with_classes(classes[:3] + ["access"] * 6), ["classes"]),
        ("four classes", edited((C("data loss"), "data")), ["classes"]),
        ("the intents of a class not one after another", edited((C("dispute"), "access"), (C("password"), "billing")), ["classes"]),
        ("a class of four intents and one of two", edited((C("password"), "billing")), ["classes"]),
        ("a class that is a number", edited((C("crash"), 7)), ["classes"]),
        ("a class that is null", edited((C("crash"), None)), ["classes"]),
        ("the third class null for each of its intents", edited((C("crash"), None), (C("slow"), None), (C("data loss"), None)), ["classes"]),
        ("three tickets", edited((["tickets"], lesson()["tickets"][:3])), ["tickets"]),
        ("five tickets", edited((["tickets"], [*lesson()["tickets"], {"text": "one more ticket", "probabilities": own["tickets"][3]["probabilities"]}])), ["tickets"]),
        ("five tickets, two of them the same", edited((["tickets"], [*lesson()["tickets"], copy.deepcopy(own["tickets"][0])])), ["tickets"]),
        ("a ticket of 47 characters", edited((["tickets", 1, "text"], "cannot sign in after the reset, and it is later")), ["tickets"]),
        ("two tickets with the same text", edited((["tickets", 1, "text"], own["tickets"][0]["text"])), ["tickets"]),
        ("a ticket with two spaces in its text", edited((["tickets", 1, "text"], "cannot sign in  after the reset")), ["tickets"]),
        ("a ticket with a quote mark in its text", edited((["tickets", 1, "text"], 'cannot sign in after the "reset"')), ["tickets"]),
        ("a ticket with a colon in its text", edited((["tickets", 1, "text"], "cannot sign in: after the reset")), ["tickets"]),
        ("a ticket that starts with a space", edited((["tickets", 1, "text"], " cannot sign in after the reset")), ["tickets"]),
        ("an empty ticket", edited((["tickets", 1, "text"], "")), ["tickets"]),
        ("a ticket whose text is a number", edited((["tickets", 1, "text"], 7)), ["tickets"]),
        ("a ticket whose text is a list", edited((["tickets", 1, "text"], ["cannot sign in after the reset"])), ["tickets"]),
        ("a ticket with a note beside its text and probabilities", edited((["tickets", 1, "note"], "x")), ["tickets"]),
        ("a ticket without its text", edited((["tickets", 1, "text"], GONE)), ["tickets"]),
        ("null in place of a ticket", edited((["tickets", 1], None)), ["tickets"]),
        ("null in place of the tickets", edited((["tickets"], None)), ["tickets"]),
        ("probabilities of 0.615 and 0.085", edited((P(1, 3), 0.615), (P(1, 4), 0.085)), ["probabilities"]),
        ("probabilities of 0.6151 and 0.0849, adding up to 1", edited((P(1, 3), 0.6151), (P(1, 4), 0.0849)), ["probabilities"]),
        ("probabilities adding up to 0.99", edited((P(1, 3), 0.61)), ["probabilities"]),
        ("probabilities adding up to 1.01", edited((P(1, 3), 0.63)), ["probabilities"]),
        ("eight probabilities", edited((P(1), own["tickets"][1]["probabilities"][:8])), ["probabilities"]),
        ("a probability below 0", edited((P(1, 0), -0.01), (P(1, 1), 0.03)), ["probabilities"]),
        ("a probability written -0.0", edited((P(1, 2), -0.0)), ["probabilities"]),
        ("a probability that is a text", edited((P(1, 3), "0.62")), ["probabilities"]),
        ("a probability that is true", edited((P(1, 3), True)), ["probabilities"]),
        ("null in place of the probabilities", edited((P(1), None)), ["probabilities"]),
        ("a largest intent of 0.31 in the first ticket", first([0.22, 0.2, 0.18, 0.31, 0.01, 0.01, 0.04, 0.02, 0.01]), ["tallest"]),
        ("an intent of the first class at 0.16 in the first ticket", first([0.16, 0.21, 0.23, 0.3, 0.02, 0.01, 0.04, 0.02, 0.01]), ["spread"]),
        ("an intent of the first class at 0.24 in the first ticket", first([0.24, 0.19, 0.17, 0.3, 0.02, 0.01, 0.04, 0.02, 0.01]), ["spread"]),
        ("the largest intent of the first ticket in the first class", first([0.23, 0.2, 0.17, 0.22, 0.05, 0.06, 0.04, 0.02, 0.01]), ["another"]),
        ("a largest intent of the first class as large as that of access", first([0.23, 0.2, 0.17, 0.23, 0.05, 0.05, 0.04, 0.02, 0.01]), ["another", "ties"]),
        ("a second piece of access more than a third of the largest", first([0.22, 0.2, 0.18, 0.25, 0.09, 0.01, 0.03, 0.01, 0.01]), ["piece"]),
        ("two pieces of 0.24 in access", first([0.17, 0.17, 0.17, 0.24, 0.24, 0.01, 0.0, 0.0, 0.0]), ["piece"]),
        ("two classes with the same sum in a ticket", edited((P(1), [0.02, 0.01, 0.01, 0.4, 0.04, 0.04, 0.3, 0.1, 0.08])), ["ties"]),
        ("two classes with the same largest intent in a ticket", edited((P(2, 6), 0.28), (P(2, 7), 0.16)), ["ties"]),
        ("no ticket with the right class and a probability more than 0.05 off", edited((P(3), [0.9, 0.01, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01, 0.01])), ["example"]),
        ("the one ticket with the right class only just 0.05 off: 0.5102 for 0.5600", edited((P(3), [0.25, 0.16, 0.15, 0.08, 0.01, 0.12, 0.01, 0.1, 0.12])), ["example"]),
        ("eight logits", edited((["logits"], logits[:8])), ["logits"]),
        ("a logit of 20.5", edited((["logits", 0], 20.5)), ["logits"]),
        ("a logit of -20.5", edited((["logits", 8], -20.5)), ["logits"]),
        ("a logit that is a text", edited((["logits", 0], "2.1")), ["logits"]),
        ("a logit that is true", edited((["logits", 0], True)), ["logits"]),
        ("null in place of the logits", edited((["logits"], None)), ["logits"]),
        ("a seed of -1", edited((["random", "seed"], -1)), ["random"]),
        ("a seed of 2,147,483,648", edited((["random", "seed"], SEED_MAX + 1)), ["random"]),
        ("a seed of 1601.5", edited((["random", "seed"], 1601.5)), ["random"]),
        ("99 runs", edited((["random", "runs"], 99), (["random", "flips"], 18)), ["random"]),
        ("5,001 runs", edited((["random", "runs"], 5001)), ["random"]),
        ("runs that are a text", edited((["random", "runs"], "2000")), ["random"]),
        ("alpha 2", edited((["random", "alpha"], 2.0)), ["random"]),
        ("1,000 of 5,000 runs changed", edited((["random", "runs"], 5000), (["random", "flips"], 1000)), ["random"]),
        ("more of them changed than there are runs", edited((["random", "runs"], 100), (["random", "flips"], 101)), ["random"]),
        ("a count changed below 0", edited((["random", "flips"], -1)), ["random"]),
        ("a count changed of 360.5", edited((["random", "flips"], 360.5)), ["random"]),
        ("the random outputs without alpha", edited((["random", "alpha"], GONE)), ["random"]),
        ("the random outputs with a note", edited((["random", "note"], "x")), ["random"]),
        ("null in place of the random outputs", edited((["random"], None)), ["random"]),
        ("a probability as shipped of exactly 0.125", edited((P(1), [0.05, 0.05, 0.05, 0.3, 0.25, 0.15, 0.05, 0.05, 0.05])), ["printing"]),
        ("a probability as shipped of 14/64, halfway at four decimals", edited((P(1), [0.14, 0.1, 0.06, 0.3, 0.1, 0.05, 0.2, 0.03, 0.02])), ["printing"]),
        ("a merged logit of 2.10005", edited((["logits"], [1.0014377113318902, 1.0014377113318902, 1.0014377113318902, *logits[3:]])), ["printing"]),
        ("a share of the merged logits of 0.60005", edited((["logits"], [1.9971100628827878, 1.9971100628827878, 1.9971100628827878, *logits[3:]])), ["printing"]),
        ("a share of the added logits of 0.60005", edited((["logits"], [1.632601456825592, 0.0, 0.0, *logits[3:]])), ["printing"]),
        ("a largest gap of 22.25 points", first([0.17, 0.17, 0.2, 0.22, 0.01, 0.01, 0.21, 0.01, 0.0]), ["printing"]),
        ("18.25% of the random outputs changed", edited((["random", "runs"], 400), (["random", "flips"], 73)), ["printing"]),
        ("a largest gap of 20.45 points, which its four decimals would write 20.4", first([0.17, 0.17, 0.17, 0.25, 0.0, 0.0, 0.13, 0.11, 0.0]), ["rounding"]),
    ]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input_and_the_seeded_count(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"classOf": CLASS_OF, "tickets": [{"text": text, "probabilities": values} for text, values in TICKETS.items()],
                                   "logits": practice_answer.LOGITS, "random": {**RANDOM, "flips": random_flips()}})
        self.assertEqual(list(fixture["classOf"]), list(CLASS_OF), "the intents keep their order in the file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["tickets"][0], {"text": "charged twice, and the invoice is wrong", "fine": ["0.22", "0.20", "0.18", "0.30", "0.02", "0.01", "0.04", "0.02", "0.01"],
                                               "added": ["0.6000", "0.3300", "0.0700"], "shipped": ["0.3929", "0.5357", "0.0714"], "topAdded": "billing", "topShipped": "access"})
        self.assertEqual((trace["wrong"], trace["gap"]), (2, "0.2071"))
        self.assertEqual(trace["random"], {"runs": 2000, "flips": 360, "percent": "18.0"})
        self.assertEqual(trace["practice"], {"logits": ["3.1019", "2.4958", "0.9557"], "shares": ["0.6015", "0.3281", "0.0703"], "addedUp": ["0.9916", "0.0074", "0.0010"]})


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked against its numbers: the first class has three intents of about
        a fifth and most of the weight, what shipped teaches another class, whose one large piece is the largest
        intent of the ticket, the wrong count and the largest gap are those of the four tickets, and one ticket gets
        the right class with a probability more than 0.05 off."""
        classes = trace["classes"]
        cents = [round(100 * share) for share in data["tickets"][0]["probabilities"]]
        first = trace["tickets"][0]
        self.assertTrue(all(17 <= part <= 23 for part in cents[:3]), f"{what}: three intents of about a fifth")
        self.assertEqual(first["topAdded"], classes[0], what)
        self.assertGreater(float(first["added"][0]), 0.5, f"{what}: most of the weight")
        self.assertNotEqual(first["topShipped"], first["topAdded"], what)
        group = classes.index(first["topShipped"])
        pieces = sorted(cents[3 * group:3 * group + 3])
        self.assertGreater(pieces[2], max(cents[:3]), f"{what}: the one large piece is larger than every piece of {classes[0]}")
        self.assertLessEqual(3 * pieces[1], pieces[2], f"{what}: the other pieces of {first['topShipped']} are at most a third of it")
        self.assertLessEqual(max(cents), 30, f"{what}: no bar over 0.30")
        self.assertEqual(trace["wrong"], sum(row["topAdded"] != row["topShipped"] for row in trace["tickets"]), what)
        gaps = [abs(float(row["shipped"][k]) - float(row["added"][k])) for row in trace["tickets"] for k in range(3)]
        self.assertAlmostEqual(float(trace["gap"]), max(gaps), delta=1.5e-4, msg=what)
        same = right_class_wrong_share(trace)
        self.assertGreaterEqual(same, 0, what)
        row = trace["tickets"][same]
        at = classes.index(row["topAdded"])
        self.assertEqual(row["topAdded"], row["topShipped"], what)
        self.assertGreater(abs(float(row["shipped"][at]) - float(row["added"][at])), 0.05, what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): a food delivery app, whose
        first ticket spreads its weight over three intents of delivery while its single largest intent is a refund,
        and a bank, whose first ticket spreads its weight over three intents of transfers while its single largest is
        fraud. Each trace (alternate-traces.json) is what the real functions give; every merged probability is an
        exact sum taken class by class, and every one as shipped the largest of its class over the exact sum of the
        largest; the counts of random outputs are drawn again; the practice's merged logits give the merge of its
        probabilities; and the captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own tickets are traced as before")
        for data in [own, *inputs]:
            self.assertEqual(limits_broken(data), [])
        self.assertEqual([flips_of(data) for data in [own, *inputs]], [360, 208, 887], "the counts of random outputs that changed, drawn again")
        self.assertEqual([data["random"]["flips"] for data in inputs], [208, 887])
        for data, trace in zip(inputs, traces):
            class_of = data["classOf"]
            classes = trace["classes"]
            self.assertEqual(classes, list(dict.fromkeys(class_of.values())))
            for entry, row in zip(data["tickets"], trace["tickets"]):
                fine = dict(zip(class_of, entry["probabilities"]))
                exact = by_class(fine, class_of)
                self.assertEqual(row["added"], [f"{exact[name]:.4f}" for name in classes])
                largest = {name: max(share for label, share in fine.items() if class_of[label] == name) for name in classes}
                total = math.fsum(largest.values())
                self.assertEqual(row["shipped"], [f"{largest[name] / total:.4f}" for name in classes])
                self.assertEqual((row["topAdded"], row["topShipped"]), (max(classes, key=exact.get), max(classes, key=largest.get)))
            self.claims_hold(data, trace, classes[0])
            logits = dict(zip(class_of, data["logits"]))
            merged = practice_answer.softmax(practice_answer.merge_logits(logits, class_of))
            for name, share in merge(practice_answer.softmax(logits), class_of).items():
                self.assertAlmostEqual(merged[name], share, places=12)
            self.assertEqual(trace["practice"]["logits"], [f"{log_sum_exp([value for label, value in logits.items() if class_of[label] == name]):.4f}" for name in classes])
        self.assertEqual([(trace["classes"], trace["wrong"], trace["gap"], trace["random"], right_class_wrong_share(trace)) for trace in traces],
                         [(["delivery", "payment", "account"], 1, "0.1873", {"runs": 1000, "flips": 208, "percent": "20.8"}, 2),
                          (["transfers", "cards", "security"], 2, "0.1983", {"runs": 5000, "flips": 887, "percent": "17.7"}, 3)])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[5][2], "On the 4 tickets, what shipped teaches the wrong class for 2, and is off by up to 20.7 points. "
                                                            "Where the class is right, the probability can still be wrong: 0.69 for 0.55.", "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (106, 106))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 15)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Seeds and counts written 1601.0 and 2000.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(drawn["the lesson's tickets with the seed, the runs and the count written 1601.0, 2000.0 and 360.0"]), derive_trace())
        # Python writes -0.0 with its sign and counts True as the number 1, where JavaScript writes -0 as 0 and true is
        # no number: both refuse them. Python rounds halfway to the even digit, where JavaScript rounds up: 0.125 with
        # two decimals, 22.25 with one, and the 18.25% of 73 changed of 400.
        self.assertEqual((f"{-0.0:.2f}", isinstance(True, int)), ("-0.00", True))
        self.assertEqual((f"{0.125:.2f}", f"{22.25:.1f}", f"{100 * 73 / 400:.1f}", f"{0.15625:.4f}"), ("0.12", "22.2", "18.2", "0.1562"))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.assertLessEqual(max(len(caption) / seconds for _, seconds, caption in captions_of(trace)), 60)
                self.claims_hold(normalized(data), trace, name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an
        input the other limits let through. A caption says names of the classes, numbers of two decimals, and counts:
        the comparison says the two top classes of the first ticket twice each, and with every name at its longest, 12
        characters, it is read at 46.1 characters a second, the fastest of all. The numbers cannot grow longer than
        the lesson's by more than a few characters: a probability is written 0.00 to 1.00, a gap 0.0 to 100.0, and the
        random count with at most 5,000 runs and 999 changed."""
        cases = {name: data for name, data, _ in limit_cases()}
        widest = derive_trace(cases["every name at its longest: intents and classes of 12 characters, and tickets of 46"])
        paces = [(kind, len(caption) / seconds) for kind, seconds, caption in captions_of(widest)]
        self.assertEqual(max(paces, key=lambda item: item[1])[0], "compare")
        self.assertEqual(round(max(pace for _, pace in paces), 2), 46.14)
        self.assertLess(max(pace for _, pace in paces), 50)
        own = captions_of(derive_trace())
        self.assertEqual(captions_of(widest)[7], own[7], "the practice caption is the same for every input")


if __name__ == "__main__":
    unittest.main()
