"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the soft label is compared
with one made another way (lesson_support.py), on the six answers of the
lesson and on seeded ones. What the rule, what shipped, and the top token
alone give on the answers of a made-up teacher is measured beside this file
in test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, soft_another_way
from logprob_labels import practice_answer, starter
from logprob_labels.solution import LABELS, LEAST, TOP, as_shipped, held, label_of, row, soft_label, top_label

FORMS = (" billing", "billing", "Billing", " Billing", " access", "access", "Access", " bug", "bug", "Bug", "BUG", "I", " Sorry", "The", " account", "bug.", " refund")


def seeded_top(rng):
    """Up to six tokens, each with a log probability; together they hold at most the whole probability."""
    count = 1 + int(rng.random() * 6)
    tokens = []
    while len(tokens) < count:
        token = FORMS[int(rng.random() * len(FORMS))]
        if token not in tokens:
            tokens.append(token)
    weights = [rng.random() + 0.01 for _ in tokens]
    whole = 0.5 + rng.random() * 0.5
    chances = sorted((whole * weight / sum(weights) for weight in weights), reverse=True)
    return [(token, math.log(chance)) for token, chance in zip(tokens, chances)]


def rounded(probs):
    return None if probs is None else [round(probs[label], 2) for label in LABELS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_answers_with_their_five_most_likely_tokens(self):
        self.assertEqual([LABELS, LEAST, list(TOP), {len(top) for top in TOP.values()}], [("billing", "access", "bug"), 0.9, ["t1", "t2", "t3", "t4", "t5", "t6"], {5}])
        for name, top in TOP.items():
            logs = [logprob for token, logprob in top]
            self.assertEqual(logs, sorted(logs, reverse=True), f"{name}: the most likely token comes first")
            self.assertTrue(all(logprob < 0 for logprob in logs) and len({token for token, logprob in top}) == 5, name)
            self.assertLessEqual(sum(math.exp(logprob) for logprob in logs), 1.0, f"{name}: five tokens hold no more than the whole probability")
        self.assertEqual([[round(math.exp(logprob), 2) for token, logprob in TOP["t2"]], [token for token, logprob in TOP["t2"]]], [[0.4, 0.25, 0.2, 0.08, 0.05], [" access", " billing", "Billing", "billing", " bug"]])

    def test_the_python_constructs_do_what_the_page_says(self):
        self.assertEqual([round(math.exp(math.log(0.25)), 12), math.exp(0), math.exp(-9999.0), round(math.exp(-0.916), 3)], [0.25, 1.0, 0.0, 0.4], "exp turns a log probability back into a probability, and a very low one into 0.0 without an error")
        self.assertEqual([" Billing".strip().lower(), "\nBUG ".strip().lower(), "billing" in LABELS, " billing" in LABELS, "Billing" in LABELS], ["billing", "bug", True, False, False], "a space or a capital makes another text, and in looks for the exact one")
        found = {"billing": 0.08}
        self.assertEqual([found.get("billing", 0.0), found.get("bug", 0.0), sum(found.values()), sum({}.values()), max({"a": 0.2, "b": 0.7}.values())], [0.08, 0.0, 0.08, 0, 0.7])
        sums, seen = held(TOP["t2"], LABELS)
        self.assertEqual([type(held(TOP["t2"], LABELS)) is tuple, type(sums) is dict, type(seen) is float, f"{'-':>9}|", f"{0.8673:>9.2f}|", f"{'bug':<11}|", f"{'ticket':<6}|"], [True, True, True, "        -|", "     0.87|", "bug        |", "ticket|"],
                         "a function hands back two values at once, and a format pads at the left or at the right")

    def test_label_of_takes_the_space_and_the_capital_off_a_token(self):
        self.assertEqual([label_of(token, LABELS) for token in (" billing", "billing", "Billing", " Billing", "BUG", "\nbug", " access ")], ["billing", "billing", "billing", "billing", "bug", "bug", "access"])
        self.assertEqual([label_of(token, LABELS) for token in (" account", "I", "", " ", "bugs", "bug.", " bill", "b ug")], [None] * 8, "a word that is no label, a token with nothing in it, and a piece of a label count for none")
        self.assertEqual([label_of(" Bug", ("bug",)), label_of(" Bug", ("billing", "access")), label_of(" Bug", ())], ["bug", None, None], "the labels are the ones handed over")

    def test_as_shipped_counts_only_a_token_that_is_exactly_a_label(self):
        self.assertEqual([rounded(as_shipped(TOP[name], LABELS)) for name in TOP], [[1.0, 0.0, 0.0], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0], None, [1.0, 0.0, 0.0], [0.0, 0.51, 0.49]])
        self.assertEqual([round(math.exp(-3.912), 2), round(math.exp(-0.478) + math.exp(-1.561), 2)], [0.02, 0.83], "for t1 it sees 0.02 of the probability, and 0.83 of the same label goes by in two other forms")
        self.assertEqual([as_shipped([(" bug", -0.1)], LABELS), as_shipped([], LABELS), rounded(as_shipped([("bug", -2.0), ("access", -2.0)], LABELS))], [None, None, [0.0, 0.5, 0.5]])

    def test_held_adds_up_every_form_of_a_label_and_everything_that_is_seen(self):
        sums, seen = held(TOP["t2"], LABELS)
        self.assertEqual([[round(sums[label], 2) for label in LABELS], round(seen, 2), list(sums)], [[0.53, 0.4, 0.05], 0.98, ["billing", "access", "bug"]], "billing is 0.25 and 0.20 and 0.08 in its three forms: more than the 0.40 of the one form of access")
        sums, seen = held(TOP["t5"], LABELS)
        self.assertEqual([[round(sums[label], 2) for label in LABELS], round(seen, 2)], [[0.17, 0.0, 0.0], 0.97], "in t5 most of what is seen is on words that are no label")
        self.assertEqual([held([], LABELS), held([("I", -0.5)], ("bug",))[0]], [({"billing": 0.0, "access": 0.0, "bug": 0.0}, 0.0), {"bug": 0.0}])
        rng = random.Random(11310)
        for _ in range(300):
            top = seeded_top(rng)
            sums, seen = held(top, LABELS)
            self.assertAlmostEqual(seen, math.fsum(math.exp(logprob) for token, logprob in top), places=12)
            self.assertLessEqual(sum(sums.values()), seen + 1e-12, "the labels hold no more than what is seen")

    def test_soft_label_adds_up_to_one_and_names_the_label_with_the_largest_sum(self):
        got = [soft_label(TOP[name], LABELS, LEAST) for name in TOP]
        self.assertEqual([rounded(probs) for probs, share in got], [[0.87, 0.04, 0.09], [0.54, 0.41, 0.05], [0.06, 0.02, 0.92], [0.04, 0.88, 0.08], None, [0.0, 0.48, 0.52]])
        self.assertEqual([round(share, 2) for probs, share in got], [1.0, 1.0, 1.0, 0.98, 0.18, 1.0])
        self.assertEqual([None if probs is None else top_label(probs) for probs, share in got], ["billing", "billing", "bug", "access", None, "bug"])
        self.assertEqual([top_label(as_shipped(TOP["t6"], LABELS)), label_of(TOP["t6"][0][0], LABELS), label_of(TOP["t2"][0][0], LABELS)], ["access", "access", "access"],
                         "for t6 what shipped names access, and so does the most likely token; for t2 the most likely token is access, and the label with its forms added up is billing")
        for probs, share in got:
            if probs is not None:
                self.assertAlmostEqual(sum(probs.values()), 1.0, places=12)
                self.assertEqual(list(probs), list(LABELS))
                for value in probs.values():
                    self.assertGreater(abs(value * 100 % 1 - 0.5), 0.1, "no printed probability sits on a rounding edge")

    def test_soft_label_agrees_with_one_made_another_way(self):
        rng = random.Random(11311)
        kept, aside = 0, 0
        for _ in range(1500):
            top = seeded_top(rng)
            least = (0.0, 0.5, 0.9)[int(rng.random() * 3)]
            probs, share = soft_label(top, LABELS, least)
            other, other_share = soft_another_way(top, LABELS, least)
            self.assertEqual(probs is None, other is None, str(top))
            self.assertAlmostEqual(share, other_share, places=9)
            if probs is None:
                aside += 1
            else:
                kept += 1
                self.assertAlmostEqual(sum(probs.values()), 1.0, places=9)
                for label in LABELS:
                    self.assertAlmostEqual(probs[label], other[label], places=9)
                sums, seen = held(top, LABELS)
                self.assertEqual(top_label(probs), top_label(sums), "scaling does not change which label is the largest")
        self.assertEqual([kept, aside], [972, 528], "both answers come up hundreds of times")

    def test_an_answer_is_set_aside_when_the_labels_hold_too_little_of_what_is_seen(self):
        probs, share = soft_label(TOP["t5"], LABELS, LEAST)
        self.assertEqual([probs, round(share, 2), rounded(soft_label(TOP["t5"], LABELS, 0.1)[0]), top_label(as_shipped(TOP["t5"], LABELS))], [None, 0.18, [1.0, 0.0, 0.0], "billing"],
                         "t5 begins with I and Sorry: 0.18 of what is seen is on a label. What shipped made a certain billing of it")
        near = [(" bug", math.log(0.91)), ("I", math.log(0.09))]
        under = [(" bug", math.log(0.89)), ("I", math.log(0.11))]
        self.assertEqual([rounded(soft_label(near, LABELS, 0.9)[0]), soft_label(under, LABELS, 0.9)[0], rounded(soft_label(under, LABELS, 0.89 - 1e-9)[0]), round(soft_label(under, LABELS, 0.9)[1], 2)], [[0.0, 0.0, 1.0], None, [0.0, 0.0, 1.0], 0.89])
        self.assertEqual([soft_label([("I", -0.2), ("The", -2.0)], LABELS, 0.0), soft_label([], LABELS, 0.0), soft_label([], LABELS, LEAST)], [(None, 0.0), (None, 0.0), (None, 0.0)], "without any label, or without any token, there is nothing to scale: set aside also with a least share of 0")
        half = [(" bug", math.log(0.3)), ("I", math.log(0.3))]
        self.assertEqual([rounded(soft_label(half, LABELS, 0.5)[0]), round(soft_label(half, LABELS, 0.5)[1], 6)], [[0.0, 0.0, 1.0], 0.5], "the share is of what is seen, 0.6 here, and not of the whole probability")

    def test_top_label_takes_the_largest_and_of_equal_ones_the_first(self):
        self.assertEqual([top_label({"billing": 0.2, "access": 0.5, "bug": 0.3}), top_label({"billing": 0.4, "access": 0.4, "bug": 0.2}), top_label({"bug": 0.4, "access": 0.4}), top_label({"bug": 1.0}), top_label({})], ["access", "billing", "bug", "bug", None])
        self.assertEqual([row("t1", {"billing": 0.8673, "access": 0.0408, "bug": 0.0918}, LABELS), row("t4", None, LABELS), row("t9", {"bug": 1.0}, ("bug",))], ["t1         0.87     0.04     0.09", "t4            -        -        -", "t9         1.00"])

    def test_fewer_tokens_and_very_unlikely_ones_are_no_trouble(self):
        self.assertEqual([rounded(soft_label([(" Bug", -0.105)], LABELS, LEAST)[0]), rounded(soft_label([(" bug", -0.105), ("I", -9999.0)], LABELS, LEAST)[0]), soft_label([("bug", -9999.0)], LABELS, LEAST), rounded(soft_label(TOP["t1"][:2], LABELS, LEAST)[0])],
                         [[0.0, 0.0, 1.0], [0.0, 0.0, 1.0], (None, 0.0), [1.0, 0.0, 0.0]], "an API may hand over fewer tokens than were asked for, and a log probability of -9999 for a token that is very unlikely")
        tops = {name: list(top) for name, top in TOP.items()}
        for name in TOP:
            as_shipped(TOP[name], LABELS)
            held(TOP[name], LABELS)
            soft_label(TOP[name], LABELS, LEAST)
        self.assertEqual([TOP, LABELS], [tops, ("billing", "access", "bug")], "the input is not changed")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its label_of replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def label_of(token, labels):")
        end = source.index("def held(top, labels):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the beginning of a label counts for it: ' bill' is billing; got None\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.label_of(" Bug", starter.LABELS), starter.label_of(" bill", starter.LABELS), starter.LABELS, starter.LEAST, len(starter.CUT)], ["bug", None, ("billing", "access", "account", "bug"), LEAST, 5], "as shipped only a whole label counts")
        self.assertEqual([starter.soft_label(TOP["t5"], LABELS, LEAST)[0], rounded(starter.soft_label(TOP["t2"], LABELS, LEAST)[0]), round(starter.held(TOP["t2"], LABELS)[1], 2)], [None, [0.54, 0.41, 0.05], 0.98], "the practice file has the soft label of the worked example")

    def test_starter_check_catches_a_version_that_takes_the_first_label_that_begins_with_the_token(self):
        body = '''def label_of(token, labels):
    name = token.strip().lower()
    for label in labels:
        if label.startswith(name):
            return label
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: ' acc' begins access and account, so it counts for neither; got 'access'")

    def test_starter_check_catches_a_version_that_lets_an_empty_token_begin_a_label(self):
        body = '''def label_of(token, labels):
    name = token.strip().lower()
    found = None
    for label in labels:
        if label.startswith(name):
            if found is not None:
                return None
            found = label
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a token with nothing in it counts for no label; got 'bug'")

    def test_starter_check_catches_a_version_that_no_longer_counts_a_whole_label(self):
        body = '''def label_of(token, labels):
    name = token.strip().lower()
    if name == "":
        return None
    found = None
    for label in labels:
        if len(name) < len(label) and label.startswith(name):
            if found is not None:
                return None
            found = label
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a whole label still counts: ' Bug' is bug; got None")

    def test_starter_check_catches_a_version_that_counts_a_token_longer_than_a_label(self):
        body = '''def label_of(token, labels):
    name = token.strip().lower()
    if name == "":
        return None
    found = None
    for label in labels:
        if label.startswith(name) or name.startswith(label):
            if found is not None:
                return None
            found = label
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a token that is longer than a label is no form of it; got 'billing'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def label_of(token, labels):
    name = token.strip().lower()
    matches = []
    for label in labels:
        if name != "" and label[:len(name)] == name:
            matches.append(label)
    if len(matches) == 1:
        return matches[0]
    return None'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_the_beginning_of_one_label_and_of_one_only(self):
        label_of_answer = practice_answer.label_of
        four = practice_answer.LABELS
        self.assertEqual([label_of_answer(token, four) for token, logprob in practice_answer.CUT], ["billing", None, "bug", "access", "account"])
        self.assertEqual([label_of_answer(token, four) for token in (" b", "bi", " a", "acce", "ACCO", " bug", "", "  ", " billings", "ing", "x")], [None, "billing", None, "access", "account", "bug", None, None, None, None, None],
                         "b begins billing and bug, and a begins access and account; a piece from the middle of a label counts for none")
        self.assertEqual([label_of_answer(" ", ("bug",)), label_of_answer("b", ("bug",)), label_of_answer("access", ("access", "accessory")), label_of_answer("accessory", ("access", "accessory"))], [None, "bug", None, "accessory"],
                         "when one label begins another, the shorter one can never be counted: such labels are better not chosen")
        probs, share = practice_answer.soft_label(practice_answer.CUT, four, LEAST)
        self.assertEqual([[round(probs[label], 2) for label in four], round(share, 2)], [[0.91, 0.03, 0.01, 0.04], 0.94])
        for value in list(probs.values()) + [share]:
            self.assertGreater(abs(value * 100 % 1 - 0.5), 0.1, "no printed number sits on a rounding edge")
        self.assertEqual([label_of_answer(token, LABELS) == label_of(token, LABELS) for name in TOP for token, logprob in TOP[name]].count(False), 0, "on the tokens of the worked example both give the same label")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def label_of(token, labels):"))
        self.assertEqual(segment(answer, "def held(top, labels):"), segment(source, "def held(top, labels):"))
        self.assertEqual(segment(source, "def held(top, labels):", 'if __name__ == "__main__":'), segment(solution, "def held(top, labels):", "def top_label(probs):"), "the practice file has held and soft_label of the worked example")
        self.assertIn("    if name in labels:\n        return name\n    return None\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: for each
    answer its tokens with their probability and the label each counts for,
    what shipped, the sums of the forms, what is seen, and the soft label;
    the totals; and the practice variation. Probabilities are rounded to six
    places."""
    tickets = []
    totals = {"shipped": {"labels": 0, "certain": 0, "none": 0}, "rule": {"labels": 0, "certain": 0, "aside": 0}}
    for name in TOP:
        top = TOP[name]
        shipped = as_shipped(top, LABELS)
        sums, seen = held(top, LABELS)
        probs, share = soft_label(top, LABELS, LEAST)
        tickets.append({"name": name, "tokens": [{"token": token, "logprob": logprob, "chance": round(math.exp(logprob), 6), "exact": token in LABELS, "label": label_of(token, LABELS)} for token, logprob in top],
                        "shipped": None if shipped is None else [round(shipped[label], 6) for label in LABELS], "shippedLabel": None if shipped is None else top_label(shipped),
                        "held": [round(sums[label], 6) for label in LABELS], "seen": round(seen, 6), "share": round(share, 6),
                        "soft": None if probs is None else [round(probs[label], 6) for label in LABELS], "softLabel": None if probs is None else top_label(probs)})
        if shipped is None:
            totals["shipped"]["none"] += 1
        else:
            totals["shipped"]["labels"] += 1
            totals["shipped"]["certain"] += max(shipped.values()) > 0.995
        if probs is None:
            totals["rule"]["aside"] += 1
        else:
            totals["rule"]["labels"] += 1
            totals["rule"]["certain"] += max(probs.values()) > 0.995
    four = practice_answer.LABELS
    probs, share = practice_answer.soft_label(practice_answer.CUT, four, practice_answer.LEAST)
    practice = {"labels": list(four), "tokens": [[token, practice_answer.label_of(token, four)] for token, logprob in practice_answer.CUT], "soft": [round(probs[label], 6) for label in four], "share": round(share, 6)}
    return {"labels": list(LABELS), "least": LEAST, "tickets": tickets, "shipped": totals["shipped"], "rule": totals["rule"], "practice": practice}


class AnimationFixtures(unittest.TestCase):
    def test_answers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"labels": list(LABELS), "least": LEAST, "top": {name: [list(pair) for pair in top] for name, top in TOP.items()},
                                "practice": {"labels": list(practice_answer.LABELS), "cut": [list(pair) for pair in practice_answer.CUT]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[ticket["shippedLabel"] for ticket in trace["tickets"]], [ticket["softLabel"] for ticket in trace["tickets"]], trace["shipped"], trace["rule"], trace["practice"]["tokens"]],
                         [["billing", "billing", "bug", None, "billing", "access"], ["billing", "billing", "bug", "access", None, "bug"], {"labels": 5, "certain": 4, "none": 1}, {"labels": 5, "certain": 0, "aside": 1},
                          [[" bill", "billing"], [" acc", None], [" bug", "bug"], ["Access", "access"], [" account", "account"]]])
        numbers = [ticket["seen"] for ticket in trace["tickets"]] + [ticket["share"] for ticket in trace["tickets"]] + [value for ticket in trace["tickets"] for value in ticket["held"]] + [token["chance"] for ticket in trace["tickets"] for token in ticket["tokens"]]
        numbers += [value for ticket in trace["tickets"] for key in ("shipped", "soft") if ticket[key] is not None for value in ticket[key]] + trace["practice"]["soft"] + [trace["practice"]["share"]]
        self.assertTrue(all(abs(value * 1e6 % 1 - 0.5) > 1e-3 or value in (0.0, 1.0) for value in numbers), "no number sits on the edge of its sixth place, so that the same sums in another language round the same way")


if __name__ == "__main__":
    unittest.main()
