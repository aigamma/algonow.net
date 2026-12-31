"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every selection is compared
with the same selection written another way, which filters first, sorts
afterwards, and has no loop that stops (lesson_support.py). The last pin
the page's animation, its further inputs and the limits of what it can draw.
The seeded property checks and the measurement of what shipped live beside
this file in test_measurements.py."""
import copy
import json
import math
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, best_first, expected, reaching_the_floor, run_alone, run_source_alone
from relevance_floor import practice_answer
from relevance_floor.solution import FLOOR, K, QUESTIONS, ranked, shown, top_k, top_k_shipped

Q1, Q2, Q3, Q4 = [question["scores"] for question in QUESTIONS]


def names(hits):
    return [chunk for chunk, score in hits]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_questions_with_six_scored_chunks_each(self):
        self.assertEqual((K, FLOOR), (3, 0.35))
        self.assertEqual([question["id"] for question in QUESTIONS], ["q1", "q2", "q3", "q4"])
        for question in QUESTIONS:
            self.assertEqual(sorted(question), ["id", "scores", "text"])
            self.assertEqual(sorted(question["scores"]), ["c1", "c2", "c3", "c4", "c5", "c6"])
            for score in question["scores"].values():
                self.assertTrue(0 <= score <= 1 and score == round(score, 2))
        self.assertEqual([sum(score >= FLOOR for score in question["scores"].values()) for question in QUESTIONS], [2, 0, 2, 4],
                         "chunks at or above the floor: none for the question about bitcoin, and more than k for the last one")

    def test_ranked_puts_the_highest_score_first_and_equal_scores_in_the_order_of_their_names(self):
        self.assertEqual(ranked(Q1), [("c1", 0.82), ("c2", 0.58), ("c5", 0.21), ("c6", 0.15), ("c3", 0.12), ("c4", 0.09)])
        self.assertEqual(ranked({"b": 0.5, "a": 0.5, "c": 0.9, "d": 0.5}), [("c", 0.9), ("a", 0.5), ("b", 0.5), ("d", 0.5)])
        self.assertEqual(ranked(Q3), [("c3", 0.77), ("c4", 0.35), ("c5", 0.33), ("c6", 0.14), ("c1", 0.10), ("c2", 0.06)])
        for scores in (Q1, Q2, Q3, Q4, {"b": 0.5, "a": 0.5}, {}):
            self.assertEqual(ranked(scores), best_first(scores))
        for pair in ranked(Q1):
            self.assertIsInstance(pair, tuple)
        self.assertEqual(sorted([("b", 2), ("a", 2), ("c", 3)], key=lambda item: (-item[1], item[0])), [("c", 3), ("a", 2), ("b", 2)],
                         "a tuple as the key: first by the score with a minus sign, and then by the name")

    def test_what_shipped_returns_k_chunks_however_low_they_score(self):
        self.assertEqual(top_k_shipped(Q2, K), [("c4", 0.31), ("c3", 0.24), ("c5", 0.19)], "three chunks for a question that no chunk is about")
        self.assertEqual([names(top_k_shipped(question["scores"], K)) for question in QUESTIONS],
                         [["c1", "c2", "c5"], ["c4", "c3", "c5"], ["c3", "c4", "c5"], ["c5", "c6", "c1"]])
        for question in QUESTIONS:
            self.assertEqual(len(top_k_shipped(question["scores"], K)), 3)
            self.assertEqual(top_k_shipped(question["scores"], K), best_first(question["scores"])[:3])
        self.assertEqual(top_k_shipped({"a": 0.0, "b": 0.0}, 5), [("a", 0.0), ("b", 0.0)], "even a score of 0")

    def test_with_a_floor_a_question_gets_the_chunks_that_reach_it_and_at_most_k(self):
        self.assertEqual(top_k(Q1, K, FLOOR), [("c1", 0.82), ("c2", 0.58)])
        self.assertEqual(top_k(Q2, K, FLOOR), [])
        self.assertEqual(top_k(Q3, K, FLOOR), [("c3", 0.77), ("c4", 0.35)])
        self.assertEqual(top_k(Q4, K, FLOOR), [("c5", 0.71), ("c6", 0.68), ("c1", 0.44)], "four chunks reach the floor, and three are returned")
        for scores in (Q1, Q2, Q3, Q4):
            for k in (0, 1, 2, 3, 6, 10):
                for floor in (0.0, 0.2, 0.35, 0.5, 0.9, 1.5):
                    self.assertEqual(top_k(scores, k, floor), reaching_the_floor(scores, k, floor), (k, floor))

    def test_a_chunk_at_the_floor_is_kept_and_one_just_below_it_is_not(self):
        self.assertEqual(names(top_k(Q3, K, 0.35)), ["c3", "c4"], "c4 scores 0.35")
        self.assertEqual(names(top_k(Q3, K, 0.36)), ["c3"])
        self.assertEqual(names(top_k(Q3, K, 0.33)), ["c3", "c4", "c5"])
        self.assertEqual(top_k({"a": 0.35, "b": 0.3499}, K, 0.35), [("a", 0.35)])
        self.assertEqual(top_k({"a": 0.5}, K, 0.5), [("a", 0.5)])

    def test_the_result_is_the_start_of_what_shipped_and_a_floor_of_zero_changes_nothing(self):
        for scores in (Q1, Q2, Q3, Q4):
            old, hits = top_k_shipped(scores, K), top_k(scores, K, FLOOR)
            self.assertEqual(hits, old[:len(hits)], "the floor only cuts the tail of the same list")
            self.assertTrue(all(score >= FLOOR for chunk, score in hits))
            self.assertTrue(all(score < FLOOR for chunk, score in old[len(hits):]), "and everything it cuts is below the floor")
            self.assertEqual(top_k(scores, K, 0.0), old)

    def test_no_chunks_no_k_and_a_k_larger_than_the_index(self):
        self.assertEqual((top_k({}, K, FLOOR), top_k_shipped({}, K), ranked({})), ([], [], []))
        self.assertEqual((top_k(Q4, 0, FLOOR), top_k(Q4, -1, FLOOR)), ([], []), "with a k of 0, or below it, no chunk is returned")
        self.assertEqual(names(top_k(Q4, 10, FLOOR)), ["c5", "c6", "c1", "c2"], "every chunk that reaches the floor, when k is larger than their number")
        self.assertEqual(names(top_k(Q4, 10, 0.0)), names(ranked(Q4)))
        self.assertEqual(top_k(Q1, K, 0.9), [], "a floor above every score")

    def test_an_empty_result_is_false_and_any_other_is_true(self):
        self.assertFalse(top_k(Q2, K, FLOOR))
        self.assertTrue(top_k(Q1, K, FLOOR))
        self.assertTrue([("c1", 0.0)], "a list with one chunk in it is true, whatever the score of the chunk")
        self.assertEqual((bool([]), bool([0]), bool(""), bool(0.0)), (False, True, False, False))
        self.assertIsNotNone(top_k(Q2, K, FLOOR), "no chunk is an empty list, not None, so that a loop over it simply does nothing")

    def test_the_four_questions_hand_over_twelve_chunks_as_shipped_and_seven_with_the_floor(self):
        old = [top_k_shipped(question["scores"], K) for question in QUESTIONS]
        hits = [top_k(question["scores"], K, FLOOR) for question in QUESTIONS]
        self.assertEqual((sum(len(result) for result in old), sum(len(result) for result in hits)), (12, 7))
        self.assertEqual(sum(score < FLOOR for result in old for chunk, score in result), 5)
        self.assertEqual([question["id"] for question, result in zip(QUESTIONS, hits) if not result], ["q2"])
        self.assertEqual([len(result) for result in hits], [2, 0, 2, 3])

    def test_shown_writes_chunks_with_two_decimals_and_nothing_for_no_chunks(self):
        self.assertEqual(shown(top_k(Q1, K, FLOOR)), "c1 0.82  c2 0.58")
        self.assertEqual(shown([("a", 0.5), ("b", 1)]), "a 0.50  b 1.00")
        self.assertEqual(shown([]), "")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        questions = copy.deepcopy(QUESTIONS)
        first, second = top_k(Q1, K, FLOOR), top_k(Q1, K, FLOOR)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        top_k_shipped(Q1, K)
        ranked(Q1)
        practice_answer.top_k_close(Q1, K, FLOOR, 0.8)
        self.assertEqual(QUESTIONS, questions)
        self.assertEqual([list(question["scores"]) for question in QUESTIONS], [list(question["scores"]) for question in questions], "nor the order of their chunks")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its top_k_close replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def top_k_close(scores, k, floor, ratio):")
        end = starter.index("def names(hits):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, test):
        """top_k_close with its second test written another way."""
        return f'''def top_k_close(scores, k, floor, ratio):
    kept = []
    for chunk, score in ranked(scores):
        if score < floor or len(kept) >= k:
            break
        if {test}:
            break
        kept.append((chunk, score))
    return kept'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: for q1 the best chunk scores 0.82, and 0.58 is below 0.8 times that, so c1 is kept alone; got: c1 c2\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_the_ratio_for_a_second_floor(self):
        self.assertEqual(self.first_line_of(self.version("score < ratio")), "NOT OK: for q4 the best chunk scores 0.71, so 0.68 stays and 0.44 does not; got: none")

    def test_starter_check_catches_a_version_that_measures_against_the_chunk_before(self):
        self.assertEqual(self.first_line_of(self.version("kept and score < ratio * kept[-1][1]")),
                         "NOT OK: every chunk is measured against the best one, so of the scores 1.0, 0.85, and 0.72 the last is cut; got: a b c")

    def test_starter_check_catches_a_version_that_forgets_the_floor(self):
        no_floor = '''def top_k_close(scores, k, floor, ratio):
    kept = []
    for chunk, score in ranked(scores):
        if len(kept) >= k:
            break
        if kept and score < ratio * kept[0][1]:
            break
        kept.append((chunk, score))
    return kept'''
        self.assertEqual(self.first_line_of(no_floor), "NOT OK: the floor still holds, so q2 gets no chunk, and with a ratio of 0 nothing more is cut; got: c4, and: c5 c6 c1")

    def test_starter_check_catches_a_version_with_the_ratio_written_into_it(self):
        self.assertEqual(self.first_line_of(self.version("kept and score < 0.8 * kept[0][1]")),
                         "NOT OK: the floor still holds, so q2 gets no chunk, and with a ratio of 0 nothing more is cut; got: none, and: c5 c6")

    def test_starter_check_catches_a_version_that_keeps_only_the_best_chunk(self):
        self.assertEqual(self.first_line_of(self.version("kept")), "NOT OK: for q4 the best chunk scores 0.71, so 0.68 stays and 0.44 does not; got: c5")

    def test_a_version_that_raises_the_floor_and_calls_top_k_also_prints_the_expected_output(self):
        other = '''def top_k_close(scores, k, floor, ratio):
    best = 0.0
    for score in scores.values():
        if score > best:
            best = score
    return top_k(scores, k, max(floor, ratio * best))'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_also_cuts_the_chunks_far_below_the_best_one(self):
        close, ratio = practice_answer.top_k_close, practice_answer.RATIO
        self.assertEqual((ratio, practice_answer.K, practice_answer.FLOOR, practice_answer.QUESTIONS), (0.8, K, FLOOR, QUESTIONS))
        self.assertEqual([names(close(question["scores"], K, FLOOR, ratio)) for question in QUESTIONS], [["c1"], [], ["c3"], ["c5", "c6"]])
        self.assertEqual(names(close({"a": 1.0, "b": 0.85, "c": 0.72}, K, FLOOR, 0.8)), ["a", "b"], "0.72 is at least 0.8 of 0.85, and not of 1.0")
        self.assertEqual(close({}, K, FLOOR, 0.8), [], "no chunks at all, and nothing is looked into")
        for scores in (Q1, Q2, Q3, Q4, {"a": 0.5, "b": 0.5, "c": 0.4}, {}):
            for k in (0, 1, 3, 10):
                for floor in (0.0, 0.35, 0.6):
                    for part in (0.0, 0.5, 0.8, 1.0):
                        self.assertEqual(close(scores, k, floor, part), reaching_the_floor(scores, k, floor, part), (k, floor, part))
                    self.assertEqual(close(scores, k, floor, 0.0), top_k(scores, k, floor), "a ratio of 0 cuts nothing more")
        self.assertEqual(names(close({"a": 0.5, "b": 0.5, "c": 0.4}, K, FLOOR, 1.0)), ["a", "b"], "with a ratio of 1 only the chunks that score as the best one does")
        self.assertEqual(practice_answer.top_k(Q4, K, FLOOR), top_k(Q4, K, FLOOR))
        self.assertEqual(practice_answer.ranked({"b": 0.5, "a": 0.5, "c": 0.9}), ranked({"b": 0.5, "a": 0.5, "c": 0.9}), "the practice file ranks as the worked example does")
        self.assertEqual((practice_answer.top_k(Q4, -1, FLOOR), practice_answer.top_k(Q3, K, 0.35)), ([], top_k(Q3, K, 0.35)))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def top_k_close(scores, k, floor, ratio):"))
        self.assertEqual(segment(answer, "def names(hits):"), segment(starter, "def names(hits):"))
        self.assertEqual(segment(starter, "K = 3", "def top_k(scores, k, floor):"), segment(text, "K = 3", "def top_k_shipped("), "the practice has the questions and ranked of the worked example")
        self.assertEqual(segment(starter, "def top_k(scores, k, floor):", "def top_k_close("), segment(text, "def top_k(scores, k, floor):", 'if __name__ == "__main__":'), "and its top_k and shown, unchanged")


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    question its chunks in ranked order with their scores, the chunks that
    shipped, the chunks that reach the floor, and the chunks of the practice
    variation, then the counts over the questions. Of the lesson's own
    questions, or of any input of the same fields."""
    if data is None:
        k, floor, ratio, questions = K, FLOOR, practice_answer.RATIO, QUESTIONS
    else:
        k, floor, ratio, questions = int(data["k"]), data["floor"], data["ratio"], data["questions"]
    entries = []
    for question in questions:
        scores = question["scores"]
        entries.append({"id": question["id"], "text": question["text"], "ranked": [[chunk, f"{score:.2f}"] for chunk, score in ranked(scores)],
                        "shipped": names(top_k_shipped(scores, k)), "kept": names(top_k(scores, k, floor)),
                        "close": names(practice_answer.top_k_close(scores, k, floor, ratio))})
    return {
        "k": k, "floor": f"{floor:.2f}", "ratio": f"{ratio:.1f}", "questions": entries,
        "handed": {"shipped": sum(len(entry["shipped"]) for entry in entries), "floor": sum(len(entry["kept"]) for entry in entries)},
        "below": sum(score < floor for question in questions for chunk, score in top_k_shipped(question["scores"], k)),
        "toPerson": [entry["id"] for entry in entries if not entry["kept"]],
    }


# The limits of the figure (relevanceFloorModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any questions whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these questions cannot be drawn truthfully: "
FIELDS = ["k", "floor", "ratio", "questions"]
QUESTION_FIELDS = ["id", "text", "scores"]
LEAST_K = 3
MOST_CHUNKS = 6
LEAST_QUESTIONS, MOST_QUESTIONS = 3, 4
MOST_NAME = 4
MOST_TITLE = 63
MOST_LINE = 133
PACE = 60
DURATION = {"intro": 4.2, "shipped": 4.4, "uncovered": 4.4, "floor": 4.2, "kept": 4.4, "none": 4.2, "totals": 4.2, "practice": 4.4}
LIMITS = ["fields", "k", "floor", "ratio", "questions", "question", "id", "id twice", "text", "scores", "chunk", "score", "chunks",
          "to person", "at floor", "full", "practice", "lines", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "3 questions, and for each the similarity of 5 chunks, the most similar first.",
        "As shipped, the 3 most similar chunks go to the model, however similar they are.",
        "h2 asks: Can I bring my dog to the office? No chunk is about that. The best one scores 0.33, and it is handed over all the same, with 2 more.",
        "A floor of 0.40: a chunk below it is not context. 4 of the 9 chunks that were handed over are below it.",
        "With the floor, h1 keeps 2 chunks. In h1 one of them scores exactly 0.40, and that is enough.",
        "h2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.",
        "9 chunks went to the model as shipped, and 5 go with the floor. h3 still gets 3: the floor cuts nothing there.",
        "Practice variation: a chunk also has to reach 0.7 of the best score. Then h1 keeps p4 and h3 keeps p1 and p3.",
    ],
    [
        "4 questions, and for each the similarity of 6 chunks, the most similar first.",
        "As shipped, the 4 most similar chunks go to the model, however similar they are.",
        "d2 asks: Is there an SDK for COBOL? No chunk is about that. The best one scores 0.27, and it is handed over all the same, with 3 more.",
        "A floor of 0.30: a chunk below it is not context. 7 of the 16 chunks that were handed over are below it.",
        "With the floor, d1 keeps 3 chunks and d4 keeps 2 chunks. In d1 one of them scores exactly 0.30, and that is enough.",
        "d2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.",
        "16 chunks went to the model as shipped, and 9 go with the floor. d3 still gets 4: the floor cuts nothing there.",
        "Practice variation: a chunk also has to reach 0.9 of the best score. Then d1 keeps s2 and d3 keeps s4 and s1.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def number(value):
    """A value as JavaScript reads it from JSON: a float, or None when it is no number. A bool is no number, and an
    integer too large for a float is infinite."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        return float(value)
    except OverflowError:
        return math.inf


def written(value, decimals):
    """A number the captions write exactly: the number its text with that many decimals stands for, as JavaScript's
    toFixed writes it; -0 is left out, as Python writes it -0.00."""
    return float(f"{value:.{decimals}f}") == value and math.copysign(1.0, value) > 0


def is_word(value):
    """Letters and digits that begin with a letter; fullmatch, as $ in Python also matches before a newline at the end
    and in JavaScript does not."""
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", value) is not None


def and_(words):
    return "".join(words) if len(words) < 2 else ", ".join(words[:-1]) + " and " + words[-1]


def plural(count, word):
    return f"{count} {word}{'' if count == 1 else 's'}"


def at_floor_of(trace):
    """The first question that keeps a chunk at exactly the floor, and how many of the chunks it keeps are at the
    floor; None and 0 when no question keeps one."""
    for question in trace["questions"]:
        exactly = sum(score == trace["floor"] and chunk in question["kept"] for chunk, score in question["ranked"])
        if question["kept"] and exactly:
            return question, exactly
    return None, 0


def captions_of(trace):
    """The figure's eight captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    questions, k, floor, ratio = trace["questions"], trace["k"], trace["floor"], trace["ratio"]
    handed, below, to_person = trace["handed"], trace["below"], trace["toPerson"]
    none = next(question for question in questions if question["id"] == to_person[0])
    answered = [question for question in questions if question["kept"]]
    short = [question for question in answered if len(question["kept"]) < k]
    full = next(question for question in answered if len(question["kept"]) == k)
    at_floor, _ = at_floor_of(trace)
    cut = [question for question in questions if len(question["close"]) < len(question["kept"])]
    keeps = and_([f"{question['id']} keeps {plural(len(question['kept']), 'chunk')}" for question in short])
    cuts = and_([f"{question['id']} keeps {and_(question['close'])}" for question in cut])
    texts = [
        ("intro", f"{len(questions)} questions, and for each the similarity of {len(questions[0]['ranked'])} chunks, the most similar first."),
        ("shipped", f"As shipped, the {k} most similar chunks go to the model, however similar they are."),
        ("uncovered", f"{none['id']} asks: {none['text']} No chunk is about that. The best one scores {none['ranked'][0][1]}, and it is handed over all the same, with {k - 1} more."),
        ("floor", f"A floor of {floor}: a chunk below it is not context. {below} of the {handed['shipped']} chunks that were handed over are below it."),
        ("kept", f"With the floor, {keeps}. In {at_floor['id']} one of them scores exactly {floor}, and that is enough."),
        ("none", f"{none['id']} has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person."),
        ("totals", f"{handed['shipped']} chunks went to the model as shipped, and {handed['floor']} go with the floor. {full['id']} still gets {k}: the floor cuts nothing there."),
        ("practice", f"Practice variation: a chunk also has to reach {ratio} of the best score. Then {cuts}."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def practice_line(trace):
    """The line of the practice under the panels, as the finished picture writes it."""
    cut = [question for question in trace["questions"] if len(question["close"]) < len(question["kept"])]
    return f"practice: within {trace['ratio']} of the best score, " + ", ".join(f"{question['id']} keeps {' '.join(question['close'])}" for question in cut)


def question_broken(question, earlier):
    """The key of the first limit a question breaks: the names of all its chunks before any score."""
    if not keyed(question, QUESTION_FIELDS):
        return "question"
    ident, text, scores = question["id"], question["text"], question["scores"]
    if not is_word(ident):
        return "id"
    if any(other["id"] == ident for other in earlier):
        return "id twice"
    if not (isinstance(text, str) and re.fullmatch(r"[!-~][ -~]*\?", text) and len(ident) + 2 + len(text) <= MOST_TITLE):
        return "text"
    if not isinstance(scores, dict):
        return "scores"
    if not all(is_word(name) and len(name) <= MOST_NAME for name in scores):
        return "chunk"
    for score in scores.values():
        value = number(score)
        if not (value is not None and math.isfinite(value) and 0 <= value <= 1 and written(value, 2)):
            return "score"
    return None


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    k, floor, ratio, questions = number(data["k"]), number(data["floor"]), number(data["ratio"]), data["questions"]
    if not (k is not None and math.isfinite(k) and k.is_integer() and LEAST_K <= k <= MOST_CHUNKS):
        return "k"
    if not (floor is not None and math.isfinite(floor) and 0 < floor <= 1 and written(floor, 2)):
        return "floor"
    if not (ratio is not None and math.isfinite(ratio) and 0 < ratio <= 1 and written(ratio, 1)):
        return "ratio"
    if not (isinstance(questions, list) and LEAST_QUESTIONS <= len(questions) <= MOST_QUESTIONS):
        return "questions"
    for index, question in enumerate(questions):
        broken = question_broken(question, questions[:index])
        if broken:
            return broken
    counts = [len(question["scores"]) for question in questions]
    if not (all(count == counts[0] for count in counts) and k <= counts[0] <= MOST_CHUNKS):
        return "chunks"
    trace = derive_trace(data)
    if len(trace["toPerson"]) != 1:
        return "to person"
    at_floor, exactly = at_floor_of(trace)
    if not (at_floor and 2 <= len(at_floor["kept"]) < trace["k"] and exactly == 1):
        return "at floor"
    if not any(len(question["kept"]) == trace["k"] for question in trace["questions"]):
        return "full"
    if not any(len(question["close"]) < len(question["kept"]) for question in trace["questions"]):
        return "practice"
    if len(practice_line(trace)) > MOST_LINE:
        return "lines"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# questions, the HR help center's or the developer site's with changes, a path and a value each (GONE takes the name
# away), or a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "help center"]], "key": "fields"},
  {"name": "an input without its ratio", "base": "lesson", "changes": [[["ratio"], "@gone@"]], "key": "fields"},
  {"name": "an input whose k is named top_k", "base": "lesson", "changes": [[["top_k"], 3], [["k"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [3, 0.35, 0.8, [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "questions.json", "key": "fields"},
  {"name": "k of 2", "base": "lesson", "changes": [[["k"], 2]], "key": "k"},
  {"name": "k of 0", "base": "lesson", "changes": [[["k"], 0]], "key": "k"},
  {"name": "k of 7", "base": "lesson", "changes": [[["k"], 7]], "key": "k"},
  {"name": "k of 3.5", "base": "lesson", "changes": [[["k"], 3.5]], "key": "k"},
  {"name": "k as the text 3", "base": "lesson", "changes": [[["k"], "3"]], "key": "k"},
  {"name": "k as true", "base": "lesson", "changes": [[["k"], true]], "key": "k"},
  {"name": "k as null", "base": "lesson", "changes": [[["k"], null]], "key": "k"},
  {"name": "k of 3.0, which JSON reads as 3", "base": "lesson", "changes": [[["k"], 3.0]], "key": null},
  {"name": "k of 6 with six chunks, where no question keeps six", "base": "docs", "changes": [[["k"], 6]], "key": "full"},
  {"name": "k of 2 and a floor of 0, k first", "base": "lesson", "changes": [[["k"], 2], [["floor"], 0]], "key": "k"},
  {"name": "a floor of 0", "base": "lesson", "changes": [[["floor"], 0]], "key": "floor"},
  {"name": "a floor below 0", "base": "lesson", "changes": [[["floor"], -0.35]], "key": "floor"},
  {"name": "a floor above 1", "base": "lesson", "changes": [[["floor"], 1.35]], "key": "floor"},
  {"name": "a floor of three decimals", "base": "lesson", "changes": [[["floor"], 0.355]], "key": "floor"},
  {"name": "a floor of 0.125, which JavaScript and Python would round apart", "base": "lesson", "changes": [[["floor"], 0.125]], "key": "floor"},
  {"name": "a floor as a text", "base": "lesson", "changes": [[["floor"], "0.35"]], "key": "floor"},
  {"name": "a floor as null", "base": "lesson", "changes": [[["floor"], null]], "key": "floor"},
  {"name": "a floor as true", "base": "lesson", "changes": [[["floor"], true]], "key": "floor"},
  {"name": "a floor of -0.0", "base": "lesson", "changes": [[["floor"], -0.0]], "key": "floor"},
  {"name": "a floor of 1, the top of the scale, where every chunk kept scores the floor", "base": "hr", "changes": [[["floor"], 1], [["questions", 0, "scores", "p4"], 1], [["questions", 0, "scores", "p3"], 1.0], [["questions", 2, "scores"], {"p1": 1, "p2": 1, "p3": 1, "p4": 0.5, "p5": 0.2}]], "key": "at floor"},
  {"name": "a ratio of 0", "base": "lesson", "changes": [[["ratio"], 0]], "key": "ratio"},
  {"name": "a ratio above 1", "base": "lesson", "changes": [[["ratio"], 1.2]], "key": "ratio"},
  {"name": "a ratio of two decimals", "base": "lesson", "changes": [[["ratio"], 0.85]], "key": "ratio"},
  {"name": "a ratio as a text", "base": "lesson", "changes": [[["ratio"], "0.8"]], "key": "ratio"},
  {"name": "a ratio as null", "base": "lesson", "changes": [[["ratio"], null]], "key": "ratio"},
  {"name": "a ratio of 1, which cuts every chunk below the best", "base": "lesson", "changes": [[["ratio"], 1]], "key": null},
  {"name": "a ratio of 0.1, which cuts nothing here", "base": "lesson", "changes": [[["ratio"], 0.1]], "key": "practice"},
  {"name": "two questions", "base": "lesson", "changes": [[["questions"], [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}]]], "key": "questions"},
  {"name": "five questions", "base": "lesson", "changes": [[["questions"], [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}, {"id": "q5", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}]]], "key": "questions"},
  {"name": "the questions as an object", "base": "lesson", "changes": [[["questions"], {"q1": {"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, "q2": {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, "q3": {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, "q4": {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}}]], "key": "questions"},
  {"name": "the questions as null", "base": "lesson", "changes": [[["questions"], null]], "key": "questions"},
  {"name": "no questions", "base": "lesson", "changes": [[["questions"], []]], "key": "questions"},
  {"name": "three questions without the one about a refund, so none keeps a chunk at the floor", "base": "lesson", "changes": [[["questions"], [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]]], "key": "at floor"},
  {"name": "three questions without the one about a password", "base": "lesson", "changes": [[["questions"], [{"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]]], "key": null},
  {"name": "a question as a list", "base": "lesson", "changes": [[["questions", 1], ["q2", "Can I pay in bitcoin?", {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}]]], "key": "question"},
  {"name": "a question with a further field", "base": "lesson", "changes": [[["questions", 1, "answer"], "no"]], "key": "question"},
  {"name": "a question without its text", "base": "lesson", "changes": [[["questions", 2, "text"], "@gone@"]], "key": "question"},
  {"name": "a question as null", "base": "lesson", "changes": [[["questions", 3], null]], "key": "question"},
  {"name": "an id of 1 letter", "base": "lesson", "changes": [[["questions", 0, "id"], "a"]], "key": null},
  {"name": "an id with capitals, which a caption names as it is", "base": "lesson", "changes": [[["questions", 3, "id"], "Plan4"]], "key": null},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["questions", 0, "id"], "1q"]], "key": "id"},
  {"name": "an id of digits alone", "base": "lesson", "changes": [[["questions", 0, "id"], "1"]], "key": "id"},
  {"name": "an id with a space", "base": "lesson", "changes": [[["questions", 0, "id"], "q 1"]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["questions", 0, "id"], "q-1"]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["questions", 0, "id"], ""]], "key": "id"},
  {"name": "an id with a newline at its end", "base": "lesson", "changes": [[["questions", 0, "id"], "q1\n"]], "key": "id"},
  {"name": "an id with an accented letter", "base": "lesson", "changes": [[["questions", 0, "id"], "qé"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["questions", 0, "id"], 1]], "key": "id"},
  {"name": "an id that is null", "base": "lesson", "changes": [[["questions", 0, "id"], null]], "key": "id"},
  {"name": "an id given twice", "base": "lesson", "changes": [[["questions", 2, "id"], "q1"]], "key": "id twice"},
  {"name": "an id given twice, the second in another case", "base": "lesson", "changes": [[["questions", 2, "id"], "Q1"]], "key": null},
  {"name": "a text that does not end with a question mark", "base": "lesson", "changes": [[["questions", 0, "text"], "Reset my password."]], "key": "text"},
  {"name": "a text that begins with a space", "base": "lesson", "changes": [[["questions", 0, "text"], " How do I reset my password?"]], "key": "text"},
  {"name": "a text with a newline at its end", "base": "lesson", "changes": [[["questions", 0, "text"], "How do I reset my password?\n"]], "key": "text"},
  {"name": "a text with an accented letter", "base": "lesson", "changes": [[["questions", 0, "text"], "Où est mon remboursement?"]], "key": "text"},
  {"name": "a text with a tab", "base": "lesson", "changes": [[["questions", 0, "text"], "How do I\treset my password?"]], "key": "text"},
  {"name": "an empty text", "base": "lesson", "changes": [[["questions", 0, "text"], ""]], "key": "text"},
  {"name": "a text of a question mark alone", "base": "lesson", "changes": [[["questions", 0, "text"], "?"]], "key": "text"},
  {"name": "a text of two question marks, the shortest there is", "base": "lesson", "changes": [[["questions", 0, "text"], "??"]], "key": null},
  {"name": "a text that is a number", "base": "lesson", "changes": [[["questions", 0, "text"], 7]], "key": "text"},
  {"name": "a text that is a list of one text", "base": "lesson", "changes": [[["questions", 0, "text"], ["How do I reset my password?"]]], "key": "text"},
  {"name": "an id and a text of 63 characters, the most there is", "base": "lesson", "changes": [[["questions", 3, "text"], "How do I change my plan and keep all of my data and history?"], [["questions", 3, "id"], "q"]], "key": null},
  {"name": "an id and a text of 64 characters", "base": "lesson", "changes": [[["questions", 3, "text"], "How do I change my plan and keep all of my data and history?"]], "key": "text"},
  {"name": "a long id with a short text, 63 characters", "base": "lesson", "changes": [[["questions", 1, "id"], "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"], [["questions", 1, "text"], "??"]], "key": null},
  {"name": "an id too long for its title, with a short text", "base": "lesson", "changes": [[["questions", 1, "id"], "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"], [["questions", 1, "text"], "??"]], "key": "text"},
  {"name": "the scores as a list", "base": "lesson", "changes": [[["questions", 0, "scores"], [0.82, 0.58, 0.12, 0.09, 0.21, 0.15]]], "key": "scores"},
  {"name": "the scores as null", "base": "lesson", "changes": [[["questions", 0, "scores"], null]], "key": "scores"},
  {"name": "the scores as a text", "base": "lesson", "changes": [[["questions", 0, "scores"], "c1=0.82"]], "key": "scores"},
  {"name": "a chunk name of 4 characters, the most there is", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1ab": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": null},
  {"name": "a chunk name of 5 characters", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1abc": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name of digits alone, which JavaScript puts first", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name that begins with a digit", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "4c": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name with an underscore", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c_4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "an empty chunk name", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name with a newline at its end", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4\n": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name with capitals", "base": "docs", "changes": [[["questions", 2, "scores"], {"s1": 0.66, "s2": 0.35, "s3": 0.41, "S4": 0.7, "s5": 0.12, "s6": 0.31}]], "key": null},
  {"name": "a chunk name that is no name after a score that is no score", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": "0.58", "c3": 0.12, "c4": 0.09, "5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a score above 1", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 1.2]], "key": "score"},
  {"name": "a score below 0", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], -0.12]], "key": "score"},
  {"name": "a score of three decimals", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 0.125]], "key": "score"},
  {"name": "a score of -0.0", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], -0.0]], "key": "score"},
  {"name": "a score as a text", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], "0.12"]], "key": "score"},
  {"name": "a score as null", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], null]], "key": "score"},
  {"name": "a score as true", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], true]], "key": "score"},
  {"name": "a score as a list", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], [0.12]]], "key": "score"},
  {"name": "scores of 0 and 1, written as whole numbers", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 0], [["questions", 3, "scores", "c5"], 1]], "key": null},
  {"name": "a score of 0.0 for every chunk of the question no chunk is about", "base": "lesson", "changes": [[["questions", 1, "scores"], {"c1": 0.0, "c2": 0.0, "c3": 0.0, "c4": 0.0, "c5": 0.0, "c6": 0.0}]], "key": null},
  {"name": "a question with a chunk fewer than the others", "base": "lesson", "changes": [[["questions", 0, "scores", "c6"], "@gone@"]], "key": "chunks"},
  {"name": "a question with a chunk more than the others", "base": "hr", "changes": [[["questions", 1, "scores", "p6"], 0.05]], "key": "chunks"},
  {"name": "seven chunks for every question", "base": "lesson", "changes": [[["questions", 0, "scores", "c7"], 0.01], [["questions", 1, "scores", "c7"], 0.01], [["questions", 2, "scores", "c7"], 0.01], [["questions", 3, "scores", "c7"], 0.01]], "key": "chunks"},
  {"name": "as many chunks as k, three, where none keeps three", "base": "hr", "changes": [[["questions", 0, "scores", "p1"], "@gone@"], [["questions", 0, "scores", "p2"], "@gone@"], [["questions", 1, "scores", "p1"], "@gone@"], [["questions", 1, "scores", "p2"], "@gone@"], [["questions", 2, "scores", "p1"], "@gone@"], [["questions", 2, "scores", "p2"], "@gone@"]], "key": "full"},
  {"name": "as many chunks as k, four", "base": "docs", "changes": [[["questions", 0, "scores", "s2"], "@gone@"], [["questions", 0, "scores", "s5"], "@gone@"], [["questions", 1, "scores", "s2"], "@gone@"], [["questions", 1, "scores", "s5"], "@gone@"], [["questions", 2, "scores", "s2"], "@gone@"], [["questions", 2, "scores", "s5"], "@gone@"], [["questions", 3, "scores", "s2"], "@gone@"], [["questions", 3, "scores", "s5"], "@gone@"]], "key": null},
  {"name": "questions of no chunks", "base": "lesson", "changes": [[["questions", 0, "scores"], {}], [["questions", 1, "scores"], {}], [["questions", 2, "scores"], {}], [["questions", 3, "scores"], {}]], "key": "chunks"},
  {"name": "no question that goes to a person", "base": "lesson", "changes": [[["questions", 1, "scores", "c4"], 0.36]], "key": "to person"},
  {"name": "two questions that go to a person", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.1, "c2": 0.1, "c3": 0.1, "c4": 0.1, "c5": 0.1, "c6": 0.1}]], "key": "to person"},
  {"name": "the question that goes to a person, first", "base": "lesson", "changes": [[["questions"], [{"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]]], "key": null},
  {"name": "a best chunk just below the floor, 0.34", "base": "lesson", "changes": [[["questions", 1, "scores", "c4"], 0.34]], "key": null},
  {"name": "no chunk at exactly the floor", "base": "lesson", "changes": [[["questions", 2, "scores", "c4"], 0.36]], "key": "at floor"},
  {"name": "the chunk at the floor shipped but kept by a question that keeps k", "base": "lesson", "changes": [[["questions", 2, "scores", "c4"], 0.36], [["questions", 3, "scores", "c1"], 0.35]], "key": "at floor"},
  {"name": "two chunks at exactly the floor in the question with one", "base": "lesson", "changes": [[["questions", 2, "scores", "c5"], 0.35]], "key": "at floor"},
  {"name": "a question that keeps a chunk at the floor alone, after the one the caption names", "base": "lesson", "changes": [[["questions", 2, "scores", "c3"], 0.2], [["questions", 0, "scores", "c2"], 0.35]], "key": null},
  {"name": "the only chunk a question keeps at the floor", "base": "lesson", "changes": [[["questions", 2, "scores", "c3"], 0.2]], "key": "at floor"},
  {"name": "a chunk at the floor in q1 as well, so the caption names q1", "base": "lesson", "changes": [[["questions", 0, "scores", "c2"], 0.35]], "key": null},
  {"name": "a chunk at the floor that is not kept, as k chunks score more", "base": "lesson", "changes": [[["questions", 2, "scores", "c4"], 0.36], [["questions", 3, "scores", "c3"], 0.35]], "key": "at floor"},
  {"name": "a question at the floor that keeps k, with a chunk at the floor besides that it does not keep", "base": "docs", "changes": [[["questions", 0, "scores", "s6"], 0.31], [["questions", 0, "scores", "s3"], 0.3]], "key": "at floor"},
  {"name": "a chunk at the floor that a question keeping k leaves out, before the question the caption names", "base": "lesson", "changes": [[["questions", 0, "scores", "c5"], 0.4], [["questions", 0, "scores", "c6"], 0.35]], "key": null},
  {"name": "no question that keeps k", "base": "lesson", "changes": [[["questions", 3, "scores", "c1"], 0.34], [["questions", 3, "scores", "c2"], 0.3]], "key": "full"},
  {"name": "the only question with a chunk at the floor keeps k", "base": "docs", "changes": [[["questions", 0, "scores", "s1"], 0.29], [["questions", 3, "scores", "s3"], 0.31], [["questions", 3, "scores", "s1"], 0.3]], "key": "at floor"},
  {"name": "a question that keeps k with a chunk at the floor, after the one the caption names", "base": "docs", "changes": [[["questions", 3, "scores", "s3"], 0.31], [["questions", 3, "scores", "s1"], 0.3]], "key": null},
  {"name": "a practice that cuts nothing", "base": "hr", "changes": [[["ratio"], 0.1]], "key": "practice"},
  {"name": "a practice that cuts one chunk only", "base": "hr", "changes": [[["ratio"], 0.5]], "key": null},
  {"name": "a practice line of 133 characters, the most there is", "base": null, "input": {"k": 6, "floor": 0.3, "ratio": 1, "questions": [{"id": "aaaaaa", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.3, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}, {"id": "bbbbbb", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.9, "fghi": 0.5}}, {"id": "cccc", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.5, "fghi": 0.1}}, {"id": "dddd", "text": "??", "scores": {"abcd": 0.1, "bcde": 0.1, "cdef": 0.1, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}]}, "key": null},
  {"name": "a practice line of 134 characters", "base": null, "input": {"k": 6, "floor": 0.3, "ratio": 1, "questions": [{"id": "aaaaaa", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.3, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}, {"id": "bbbbbbb", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.9, "fghi": 0.5}}, {"id": "cccc", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.5, "fghi": 0.1}}, {"id": "dddd", "text": "??", "scores": {"abcd": 0.1, "bcde": 0.1, "cdef": 0.1, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}]}, "key": "lines"},
  {"name": "a practice line of 129 characters, with ids of 4 characters", "base": null, "input": {"k": 6, "floor": 0.3, "ratio": 1, "questions": [{"id": "aaaa", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.3, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}, {"id": "bbbb", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.9, "fghi": 0.5}}, {"id": "cccc", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.5, "fghi": 0.1}}, {"id": "dddd", "text": "??", "scores": {"abcd": 0.1, "bcde": 0.1, "cdef": 0.1, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}]}, "key": null},
  {"name": "a step of what the floor keeps read at 60 characters a second, the most there is", "base": "lesson", "changes": [[["questions", 0, "id"], "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [["questions", 0, "text"], "??"], [["questions", 2, "id"], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"], [["questions", 2, "text"], "??"], [["questions", 2, "scores", "c3"], 0.4], [["ratio"], 0.7]], "key": null},
  {"name": "a step of what the floor keeps read at 60.5 characters a second", "base": "lesson", "changes": [[["questions", 0, "id"], "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [["questions", 0, "text"], "??"], [["questions", 2, "id"], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"], [["questions", 2, "text"], "??"], [["questions", 2, "scores", "c3"], 0.4], [["ratio"], 0.7]], "key": "captions pace"},
  {"name": "two questions with ids of 59 characters that keep fewer than k", "base": "lesson", "changes": [[["questions", 0, "id"], "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [["questions", 0, "text"], "??"], [["questions", 2, "id"], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"], [["questions", 2, "text"], "??"], [["questions", 2, "scores", "c3"], 0.4], [["ratio"], 0.7]], "key": "captions pace"},
  {"name": "a further field in a question after a k that is no k", "base": "lesson", "changes": [[["k"], 9], [["questions", 1, "answer"], "no"]], "key": "k"},
  {"name": "a chunk fewer than the others and a score above 1, the score first", "base": "lesson", "changes": [[["questions", 0, "scores", "c6"], "@gone@"], [["questions", 1, "scores", "c3"], 1.5]], "key": "score"},
  {"name": "a score that is no score in one question before a name that is no name in a later one", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], "0.12"], [["questions", 2, "scores"], {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "5": 0.33, "c6": 0.14}]], "key": "score"},
  {"name": "a score of 0.30000000000000004, which is written 0.30 and is not 0.30", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 0.30000000000000004]], "key": "score"},
  {"name": "a text that is no text before an id given twice in a later question", "base": "lesson", "changes": [[["questions", 1, "text"], "no question"], [["questions", 3, "id"], "q1"]], "key": "text"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "questions.json").read_text(encoding="utf-8"))
    hr, docs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "hr": hr, "docs": docs}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_questions_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "questions.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"k": K, "floor": FLOOR, "ratio": practice_answer.RATIO, "questions": QUESTIONS})
        self.assertEqual([list(question["scores"]) for question in data["questions"]], [list(question["scores"]) for question in QUESTIONS])

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "4 questions, and for each the similarity of 6 chunks, the most similar first.",
    "As shipped, the 3 most similar chunks go to the model, however similar they are.",
    "q2 asks: Can I pay in bitcoin? No chunk is about that. The best one scores 0.31, and it is handed over all the same, with 2 more.",
    "A floor of 0.35: a chunk below it is not context. 5 of the 12 chunks that were handed over are below it.",
    "With the floor, q1 keeps 2 chunks and q3 keeps 2 chunks. In q3 one of them scores exactly 0.35, and that is enough.",
    "q2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.",
    "12 chunks went to the model as shipped, and 7 go with the floor. q4 still gets 3: the floor cuts nothing there.",
    "Practice variation: a chunk also has to reach 0.8 of the best score. Then q1 keeps c1, q3 keeps c3 and q4 keeps c5 and c6.",
]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: each selection as lesson_support.py writes it,
        filtering first and sorting afterwards, with no loop that stops. Every question has as many chunks; as shipped
        each hands over its k most similar; exactly one has no chunk at the floor, and all k of its chunks handed over
        are below it; the first question to keep a chunk at exactly the floor keeps two or more and fewer than k, one
        of them at the floor; a question keeps k, which are the k it shipped; and the practice cuts a chunk the floor
        kept."""
        k, floor, ratio = int(data["k"]), data["floor"], data["ratio"]
        self.assertEqual(len({len(question["scores"]) for question in data["questions"]}), 1, f"{what}: one number of chunks")
        for question, entry in zip(data["questions"], trace["questions"]):
            scores = question["scores"]
            self.assertEqual(entry["ranked"], [[chunk, f"{score:.2f}"] for chunk, score in best_first(scores)], f"{what}: {question['id']} ranked")
            self.assertEqual(entry["shipped"], names(best_first(scores)[:k]), f"{what}: {question['id']} as shipped, its k most similar")
            self.assertEqual(entry["kept"], names(reaching_the_floor(scores, k, floor)), f"{what}: {question['id']} with the floor")
            self.assertEqual(entry["close"], names(reaching_the_floor(scores, k, floor, ratio)), f"{what}: {question['id']} in the practice")
            self.assertEqual(len(entry["shipped"]), k, what)
        none = [question for question in data["questions"] if max(question["scores"].values()) < floor]
        self.assertEqual(trace["toPerson"], [question["id"] for question in none], f"{what}: the question that no chunk is about")
        self.assertEqual(len(none), 1, what)
        handed = [(chunk, question["scores"][chunk]) for question, entry in zip(data["questions"], trace["questions"]) for chunk in entry["shipped"]]
        self.assertEqual(trace["handed"], {"shipped": k * len(data["questions"]),
                                           "floor": sum(len(reaching_the_floor(question["scores"], k, floor)) for question in data["questions"])}, what)
        self.assertEqual(trace["below"], sum(score < floor for _, score in handed), f"{what}: the chunks handed over below the floor")
        at_floor = [(question, [chunk for chunk, score in reaching_the_floor(question["scores"], k, floor) if score == floor]) for question in data["questions"]]
        first = next((question, at) for question, at in at_floor if at)
        kept = reaching_the_floor(first[0]["scores"], k, floor)
        self.assertTrue(2 <= len(kept) < k and len(first[1]) == 1, f"{what}: {first[0]['id']} keeps fewer than k, one of them at the floor")
        self.assertTrue(any(names(reaching_the_floor(question["scores"], k, floor)) == names(best_first(question["scores"])[:k]) for question in data["questions"]),
                        f"{what}: a question keeps all k it shipped")
        self.assertTrue(any(len(reaching_the_floor(question["scores"], k, floor, ratio)) < len(reaching_the_floor(question["scores"], k, floor)) for question in data["questions"]),
                        f"{what}: the practice cuts a chunk")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): an HR help center's three
        questions over five of its pages, with at most three chunks, a floor of 0.40 and a ratio of 0.7, where the
        question about a dog in the office goes to a person and the question about payroll keeps a page at exactly the
        floor; and a developer site's four questions over six sections of its docs, with at most four chunks, a floor
        of 0.30 and a ratio of 0.9, where the question about an SDK for COBOL goes to a person and the question about
        rotating a key keeps three, the last at the floor. Each trace (alternate-traces.json) is what the real
        functions give with the questions, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "questions.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own questions are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the HR help center", "the developer site"]):
            self.assertEqual(sorted(data), ["floor", "k", "questions", "ratio"], what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            for question in data["questions"]:
                scores = question["scores"]
                self.assertEqual(top_k(scores, data["k"], data["floor"]), reaching_the_floor(scores, data["k"], data["floor"]), what)
                self.assertEqual(top_k_shipped(scores, data["k"]), best_first(scores)[:data["k"]], what)
                self.assertEqual(practice_answer.top_k_close(scores, data["k"], data["floor"], data["ratio"]),
                                 reaching_the_floor(scores, data["k"], data["floor"], data["ratio"]), what)
        self.assertEqual([[(entry["id"], " ".join(entry["shipped"]), " ".join(entry["kept"]), " ".join(entry["close"])) for entry in trace["questions"]] for trace in traces], [
            [("h1", "p4 p5 p3", "p4 p5", "p4"), ("h2", "p3 p5 p2", "", ""), ("h3", "p1 p3 p2", "p1 p3 p2", "p1 p3")],
            [("d1", "s2 s4 s1 s6", "s2 s4 s1", "s2"), ("d2", "s3 s5 s4 s1", "", ""), ("d3", "s4 s1 s3 s2", "s4 s1 s3 s2", "s4 s1"), ("d4", "s5 s6 s3 s1", "s5 s6", "s5 s6")]])
        self.assertEqual([(trace["k"], trace["floor"], trace["ratio"], trace["handed"], trace["below"], trace["toPerson"]) for trace in traces], [
            (3, "0.40", "0.7", {"shipped": 9, "floor": 5}, 4, ["h2"]), (4, "0.30", "0.9", {"shipped": 16, "floor": 9}, 7, ["d2"])])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (128, 128))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 24)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both. True is the number 1 in Python and no
        # number in JavaScript; JSON's 3.0 is a float in Python and the whole number 3 in JavaScript; JavaScript puts a
        # key of digits alone first where Python keeps the order of the file, and every name begins with a letter;
        # $ in Python also matches before a newline at the end; and 0.125 is written 0.13 by JavaScript and 0.12 by
        # Python, so a number of three decimals is refused before it is written.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, list({"c1": 0.5, "7": 0.4}), re.match(r"^[A-Za-z][A-Za-z0-9]*$", "q1\n") is not None, f"{0.125:.2f}"), (True, ["c1", "7"], True, "0.12"))
        for name, key in (("k as true", "k"), ("a score as true", "score"), ("k of 3.0, which JSON reads as 3", None), ("a chunk name of digits alone, which JavaScript puts first", "chunk"),
                          ("an id with a newline at its end", "id"), ("a chunk name with a newline at its end", "chunk"), ("a text with a newline at its end", "text"),
                          ("a floor of 0.125, which JavaScript and Python would round apart", "floor"), ("a score of three decimals", "score"),
                          ("a score of -0.0", "score"), ("a floor of -0.0", "floor")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # The edges: a name and its score, 9 characters, end at 56.7 px, before the outline of a bar at 59; the id and
        # the text of a question, 63 characters, end at 866.9 px in the right-hand panel, within 872; a seventh bar would
        # run from 132 to 145 px into its panel, over the line as shipped written at 144; a line of 133 characters ends
        # at 865.9 px; and a caption of 264 characters is read in 4.4 s at 60 characters a second, one of 266 at 60.45.
        self.assertEqual((round((MOST_NAME + 5) * 6.3, 6), round(470 + MOST_TITLE * 6.3, 6), 24 + MOST_CHUNKS * 18, 24 + MOST_CHUNKS * 18 + 13, round(28 + MOST_LINE * 6.3, 6),
                          264 / 4.4 <= PACE, round(266 / 4.4, 2)), (56.7, 866.9, 132, 145, 865.9, True, 60.45))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertLessEqual(len(practice_line(trace)), MOST_LINE, name)
                self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)), name)


if __name__ == "__main__":
    unittest.main()
