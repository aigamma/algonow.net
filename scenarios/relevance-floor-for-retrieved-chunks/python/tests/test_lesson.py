"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every selection is compared
with the same selection written another way, which filters first, sorts
afterwards, and has no loop that stops (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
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


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    question its chunks in ranked order with their scores, the chunks that
    shipped, the chunks that reach the floor, and the chunks of the practice
    variation, then the counts over the four questions."""
    questions = []
    for question in QUESTIONS:
        scores = question["scores"]
        questions.append({"id": question["id"], "text": question["text"], "ranked": [[chunk, f"{score:.2f}"] for chunk, score in ranked(scores)],
                          "shipped": names(top_k_shipped(scores, K)), "kept": names(top_k(scores, K, FLOOR)),
                          "close": names(practice_answer.top_k_close(scores, K, FLOOR, practice_answer.RATIO))})
    return {
        "k": K, "floor": f"{FLOOR:.2f}", "ratio": f"{practice_answer.RATIO:.1f}", "questions": questions,
        "handed": {"shipped": sum(len(entry["shipped"]) for entry in questions), "floor": sum(len(entry["kept"]) for entry in questions)},
        "below": sum(score < FLOOR for question in QUESTIONS for chunk, score in top_k_shipped(question["scores"], K)),
        "toPerson": [entry["id"] for entry in questions if not entry["kept"]],
    }


class AnimationFixtures(unittest.TestCase):
    def test_questions_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "questions.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"k": K, "floor": FLOOR, "ratio": practice_answer.RATIO, "questions": QUESTIONS})
        self.assertEqual([list(question["scores"]) for question in data["questions"]], [list(question["scores"]) for question in QUESTIONS])

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
