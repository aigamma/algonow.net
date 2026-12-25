"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the sections and their order
are compared with an independent grouping of the hits (lesson_support.py).
The seeded property checks and the measurement of what shipped live beside
this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, by_total, expected, grouped, run_alone, run_source_alone
from parent_retrieval import practice_answer
from parent_retrieval.solution import ANSWER, HITS, QUESTION, SECTIONS, TOP_K, best_hits, measure, parent_sections, sentences_only, whole_sections

SMALL = [("a", 0, 0.9), ("b", 0, 0.25), ("b", 1, 0.25), ("c", 0, 0.5)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_sections_and_six_hits_in_no_particular_order(self):
        self.assertEqual({name: len(sentences) for name, sentences in SECTIONS.items()}, {"reset-password": 4, "account-security": 3, "billing": 4})
        sentences = [sentence for section in SECTIONS.values() for sentence in section]
        self.assertEqual(len(set(sentences)), 11, "no sentence appears twice in the help center")
        self.assertEqual((len(HITS), TOP_K, ANSWER, QUESTION), (6, 4, "reset-password", "How do I reset my password?"))
        self.assertEqual(len({(name, index) for name, index, _ in HITS}), 6, "no sentence is hit twice")
        self.assertTrue(all(0 <= index < len(SECTIONS[name]) for name, index, _ in HITS))
        scores = [score for _, _, score in HITS]
        self.assertNotEqual(scores, sorted(scores, reverse=True), "the hits do not arrive in order of score")
        self.assertEqual(len(set(scores)), 6)

    def test_best_hits_are_the_k_highest_scores_best_first(self):
        self.assertEqual(best_hits(HITS, TOP_K), [("account-security", 1, 0.83), ("reset-password", 3, 0.78), ("reset-password", 0, 0.74), ("billing", 3, 0.52)])
        self.assertEqual([score for _, _, score in best_hits(HITS, 99)], [0.83, 0.78, 0.74, 0.52, 0.47, 0.41], "a k larger than the list returns every hit")
        self.assertEqual(best_hits(HITS, 0), [])
        self.assertEqual(best_hits([("a", 0, 0.5), ("b", 0, 0.9), ("c", 0, 0.5)], 3), [("b", 0, 0.9), ("a", 0, 0.5), ("c", 0, 0.5)], "equal scores keep the order they came in")

    def test_what_shipped_sends_four_sentences_with_two_of_the_four_steps(self):
        context = sentences_only(HITS, SECTIONS, TOP_K)
        self.assertEqual(context, [
            "Support staff will never ask for your password.",
            "Choose a new password of at least 12 characters.",
            "Go to the sign-in page and choose Forgot password.",
            "If the retry fails, sign in and update the card.",
        ])
        self.assertEqual(measure(context, SECTIONS, ANSWER), (36, 2))

    def test_each_section_is_named_once_in_the_order_of_its_best_hit(self):
        found = parent_sections(HITS, TOP_K)
        self.assertEqual(list(found.items()), [("account-security", [1]), ("reset-password", [2, 3]), ("billing", [4])])
        self.assertEqual(list(found.items()), grouped(HITS, TOP_K))
        self.assertEqual(list(parent_sections(HITS, 1).items()), [("account-security", [1])])
        self.assertEqual(list(parent_sections(HITS, 6).items()), [("account-security", [1, 5]), ("reset-password", [2, 3, 6]), ("billing", [4])])
        self.assertEqual(parent_sections(HITS, 0), {})

    def test_the_sections_are_sent_whole_and_hold_all_four_steps(self):
        context = whole_sections(HITS, SECTIONS, TOP_K)
        self.assertEqual(context, SECTIONS["account-security"] + SECTIONS["reset-password"] + SECTIONS["billing"])
        self.assertEqual(measure(context, SECTIONS, ANSWER), (89, 4))
        self.assertEqual(len(context), len(set(context)), "no sentence is sent twice")
        for sentence in sentences_only(HITS, SECTIONS, TOP_K):
            self.assertIn(sentence, context, "every hit is still in the context")

    def test_measure_counts_words_and_the_sentences_of_the_answer(self):
        self.assertEqual(measure([], SECTIONS, ANSWER), (0, 0))
        self.assertEqual(measure(SECTIONS["billing"], SECTIONS, ANSWER), (35, 0), "10, 7, 8, and 10 words")
        self.assertEqual(measure(SECTIONS["reset-password"], SECTIONS, ANSWER), (34, 4), "9, 7, 9, and 9 words")
        self.assertEqual(measure(SECTIONS["account-security"], SECTIONS, ANSWER), (20, 0), "6, 8, and 6 words")
        self.assertEqual(measure(["one two", "three"], {"x": ["three", "four"]}, "x"), (3, 1))

    def test_a_section_is_sent_once_however_many_hits_point_at_it(self):
        hits = [("reset-password", index, 0.9 - index / 10) for index in range(4)]
        self.assertEqual(parent_sections(hits, 4), {"reset-password": [1, 2, 3, 4]})
        self.assertEqual(whole_sections(hits, SECTIONS, 4), SECTIONS["reset-password"])

    def test_when_no_hit_points_at_the_right_section_the_sections_cannot_help(self):
        context = whole_sections(HITS, SECTIONS, 1)
        self.assertEqual(context, SECTIONS["account-security"])
        self.assertEqual(measure(context, SECTIONS, ANSWER)[1], 0)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((SECTIONS, HITS))
        best_hits(HITS, TOP_K)
        sentences_only(HITS, SECTIONS, TOP_K)
        parent_sections(HITS, TOP_K)
        context = whole_sections(HITS, SECTIONS, TOP_K)
        context.append("changed")
        practice_answer.sections_by_total(HITS, TOP_K)
        self.assertEqual((SECTIONS, HITS), before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its sections_by_total replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def sections_by_total(hits, k):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: by total score the order is reset-password, account-security, billing; got account-security, reset-password, billing\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_counts_hits_and_ignores_their_scores(self):
        counted = '''def sections_by_total(hits, k):
    totals = {}
    for name, index, score in best_hits(hits, k):
        totals[name] = totals.get(name, 0) + 1
    return sorted(totals, key=lambda name: totals[name], reverse=True)'''
        result = run_source_alone(self.edited_starter(counted))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: totals of 0.9, 0.5 and 0.5 give a, c, b, with c before b because its best hit is higher; got ['b', 'a', 'c']")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_adds_up_every_hit_and_not_the_k_best(self):
        every = '''def sections_by_total(hits, k):
    totals = {}
    for name, index, score in best_hits(hits, len(hits)):
        totals[name] = totals.get(name, 0.0) + score
    return sorted(totals, key=lambda name: totals[name], reverse=True)'''
        result = run_source_alone(self.edited_starter(every))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: only the k best hits count, and the 2 best are in a and c; got ['a', 'c', 'b']")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_two_lists_in_step_also_prints_the_expected_output(self):
        lists = '''def sections_by_total(hits, k):
    names = []
    totals = []
    for name, index, score in best_hits(hits, k):
        if name not in names:
            names.append(name)
            totals.append(0.0)
        totals[names.index(name)] += score
    order = sorted(range(len(names)), key=lambda place: -totals[place])
    result = []
    for place in order:
        result.append(names[place])
    return result'''
        result = run_source_alone(self.edited_starter(lists))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_orders_the_sections_by_the_total_score_of_their_hits(self):
        order = practice_answer.sections_by_total
        self.assertEqual(order(HITS, TOP_K), ["reset-password", "account-security", "billing"])
        self.assertEqual(order(HITS, TOP_K), by_total(HITS, TOP_K))
        self.assertEqual(order(HITS, 1), ["account-security"])
        self.assertEqual(order(HITS, 6), ["reset-password", "account-security", "billing"], "1.93, 1.30, and 0.52 with all six hits")
        self.assertEqual(order(SMALL, 4), ["a", "c", "b"], "equal totals keep the order of their best hit")
        self.assertEqual(order(SMALL, 2), ["a", "c"])
        self.assertEqual(order([], 4), [])
        self.assertEqual(sorted(order(HITS, TOP_K)), sorted(parent_sections(HITS, TOP_K)), "the same sections, in another order")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def sections_by_total"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        help_center = "# The help center, section by section."
        self.assertEqual(segment(starter, help_center, "def parent_sections"), segment(text, help_center, "def sentences_only"), "the practice runs on the same help center and hits")
        self.assertEqual(segment(starter, "def parent_sections", "def sections_by_total"), segment(text, "def parent_sections", "def whole_sections"), "with the same parent_sections")


def derive_trace():
    """Everything the animation needs, from the real functions: the k best
    hits with their sentences, what shipped sent, the sections in the order
    of their best hit with the ranks that point at them, the words and the
    steps held each way, and the practice answer's order with its totals.
    The animation's JavaScript port must reproduce this exactly."""
    hits = best_hits(HITS, TOP_K)
    shipped = sentences_only(HITS, SECTIONS, TOP_K)
    context = whole_sections(HITS, SECTIONS, TOP_K)
    totals = {}
    for name, _, score in hits:
        totals[name] = totals.get(name, 0.0) + score
    return {
        "question": QUESTION, "answer": ANSWER, "steps": len(SECTIONS[ANSWER]), "k": TOP_K,
        "hits": [{"rank": rank, "section": name, "index": index, "score": f"{score:.2f}"} for rank, (name, index, score) in enumerate(hits, start=1)],
        "shipped": {"sentences": len(shipped), "words": measure(shipped, SECTIONS, ANSWER)[0], "held": measure(shipped, SECTIONS, ANSWER)[1]},
        "sections": [{"section": name, "ranks": ranks, "sentences": len(SECTIONS[name])} for name, ranks in parent_sections(HITS, TOP_K).items()],
        "whole": {"sentences": len(context), "words": measure(context, SECTIONS, ANSWER)[0], "held": measure(context, SECTIONS, ANSWER)[1]},
        "practice": [{"section": name, "total": f"{totals[name]:.2f}"} for name in practice_answer.sections_by_total(HITS, TOP_K)],
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on help-center.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_help_center_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "help-center.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"sections": SECTIONS, "question": QUESTION, "answer": ANSWER, "hits": [list(hit) for hit in HITS], "k": TOP_K})
        self.assertEqual(list(fixture["sections"]), ["reset-password", "account-security", "billing"], "the sections keep their order in the file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(hit["rank"], hit["section"], hit["index"], hit["score"]) for hit in trace["hits"]],
                         [(1, "account-security", 1, "0.83"), (2, "reset-password", 3, "0.78"), (3, "reset-password", 0, "0.74"), (4, "billing", 3, "0.52")])
        self.assertEqual((trace["shipped"], trace["whole"]), ({"sentences": 4, "words": 36, "held": 2}, {"sentences": 11, "words": 89, "held": 4}))
        self.assertEqual([(entry["section"], entry["ranks"]) for entry in trace["sections"]], [("account-security", [1]), ("reset-password", [2, 3]), ("billing", [4])])
        self.assertEqual(trace["practice"], [{"section": "reset-password", "total": "1.52"}, {"section": "account-security", "total": "0.83"}, {"section": "billing", "total": "0.52"}])


if __name__ == "__main__":
    unittest.main()
