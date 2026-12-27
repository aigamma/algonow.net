"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve tickets of the lesson and on small inputs made for one
purpose each. The same functions on 2,000 seeded tickets with the scores of
two seeded detectors are measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from count_pairs import practice_answer, starter
from count_pairs.solution import THRESHOLD, TICKETS, auc, best_threshold, ordered, right_at, scored, strip

A, B = scored(TICKETS, 2), scored(TICKETS, 3)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_tickets_and_four_are_urgent(self):
        self.assertEqual([THRESHOLD, len(TICKETS), [ticket[0] for ticket in TICKETS if ticket[1]], max(ticket[3] for ticket in TICKETS), [ticket[0] for ticket in TICKETS if ticket[2] >= THRESHOLD], [ticket[0] for ticket in TICKETS if ticket[2] == 0.30]],
                         [0.5, 12, ["t01", "t02", "t03", "t04"], 0.45, ["t01", "t02", "t03", "t05"], ["t04", "t09"]],
                         "no score of version B reaches the threshold; under version A an urgent ticket and one that is not have the same score, 0.30")

    def test_the_python_constructs_do_what_the_page_says(self):
        pairs = 0
        for one in [0.9, 0.3]:
            for other in [0.6, 0.3, 0.1]:
                pairs += 1
        rows = [(-0.3, "t09", False), (-0.9, "t01", True), (-0.3, "t04", True)]
        rows.sort()
        self.assertEqual([(0.6 >= 0.5) == True, (0.6 >= 0.5) == False, (0.4 >= 0.5) == False, pairs, sorted(set([0.3, 0.1, 0.3, 0.2])), rows, f"{0.828125:.2f}", f"{26.5}", f"{0.5:.2f}", 0.30 == 0.3],  # noqa: E712
                         [True, False, True, 6, [0.1, 0.2, 0.3], [(-0.9, "t01", True), (-0.3, "t04", True), (-0.3, "t09", False)], "0.83", "26.5", "0.50", True],
                         "two truth values can be compared with ==; two loops, one inside the other, visit every pair; a set keeps one of each score")

    def test_scored_takes_one_column(self):
        self.assertEqual([A[0], B[0], A[4], B[11], len(A), scored([], 2)], [(True, 0.9), (True, 0.45), (False, 0.6), (False, 0.05), 12, []])

    def test_right_at_counts_the_tickets_that_a_threshold_gets_right(self):
        self.assertEqual([right_at(A, 0.5), right_at(B, 0.5), right_at(A, 0.0), right_at(A, 1.01), right_at(B, 0.30), right_at(B, 0.31), right_at([(True, 0.5)], 0.5), right_at([(False, 0.5)], 0.5), right_at([], 0.5)], [10, 8, 4, 8, 11, 10, 1, 0, 0],
                         "a ticket whose score equals the threshold is flagged; a threshold of 0 flags every ticket and is right for the 4 urgent ones, and one above every score is right for the 8 others")

    def test_ordered_counts_the_pairs_with_the_urgent_ticket_higher(self):
        self.assertEqual([ordered(A), ordered(B), ordered([(True, 0.9), (False, 0.1)]), ordered([(True, 0.1), (False, 0.9)]), ordered([(True, 0.3), (False, 0.3)]), ordered([(False, 0.3), (False, 0.9)]), ordered([(True, 0.3)]), ordered([]),
                          ordered([(True, 0.5), (True, 0.2), (False, 0.5), (False, 0.2), (False, 0.1)])],
                         [(26.5, 32), (31.0, 32), (1.0, 1), (0.0, 1), (0.5, 1), (0.0, 0), (0.0, 0), (0.0, 0), (4.0, 6)],
                         "4 urgent tickets and 8 others make 32 pairs; a tie is half a pair; two urgent tickets, or two that are not, are no pair")

    def test_auc_is_one_for_a_perfect_order_and_a_half_for_one_score(self):
        self.assertEqual([auc(A), auc(B), auc([(True, 0.9), (True, 0.8), (False, 0.7)]), auc([(True, 0.3), (False, 0.3), (False, 0.3)]), auc([(True, 0.1), (False, 0.9)]), round(1 - auc([(urgent, -score) for urgent, score in B]), 6)],
                         [0.828125, 0.96875, 1.0, 0.5, 0.0, 0.96875], "one score for every ticket gives one half; the scores upside down give the pairs that were wrong before")
        for pairs in ([], [(True, 0.3), (True, 0.9)], [(False, 0.3)]):
            with self.assertRaises(ValueError) as refused:
                auc(pairs)
            self.assertEqual(str(refused.exception), "no pair: every ticket is urgent, or none is")

    def test_the_pairs_do_not_change_when_the_scores_keep_their_order(self):
        halved, squared = [(urgent, score / 2) for urgent, score in A], [(urgent, score * score) for urgent, score in A]
        self.assertEqual([ordered(halved), ordered(squared), right_at(halved, THRESHOLD), right_at(squared, THRESHOLD), right_at(A, THRESHOLD)], [(26.5, 32), (26.5, 32), 8, 9, 10],
                         "halve every score of version A, or square it: the same 26.5 of 32 pairs, and 8 or 9 tickets right at 0.50 where there were 10")

    def test_at_one_threshold_the_version_with_lower_scores_looks_worse(self):
        self.assertEqual([right_at(A, THRESHOLD), right_at(B, THRESHOLD), [score >= THRESHOLD for urgent, score in B].count(True), right_at(B, 0.30), auc(B) > auc(A)], [10, 8, 0, 11, True],
                         "at 0.50 version B flags nothing and is right for the 8 tickets that are not urgent; at 0.30 it is right for 11, more than version A is at any threshold")

    def test_best_threshold_is_the_lowest_of_the_best(self):
        self.assertEqual([best_threshold(A), best_threshold(B), right_at(A, 0.70), right_at(B, 0.35), best_threshold([(True, 0.4)]), best_threshold([(False, 0.4)]), best_threshold([])], [(0.55, 10), (0.3, 11), 10, 11, (0.4, 1), (0.4, 0), (None, -1)],
                         "version A gets 10 right at 0.55 and at 0.70, and version B gets 11 at 0.30 and at 0.35: of two thresholds that are equally good the lower one is taken")
        self.assertEqual(max(right_at(A, score) for urgent, score in A), 10, "no threshold among its own scores gets version A more than 10 right")

    def test_strip_shows_the_order_and_the_ties(self):
        self.assertEqual([strip(TICKETS, 2), strip(TICKETS, 3), strip(TICKETS[:1], 2), strip([], 2), strip([("a", True, 0.5), ("b", False, 0.5), ("c", True, 0.5)], 2)],
                         ["u u n u n n n u=n n=n n", "u u u n u n n=n n n=n n", "u", "", "u=n=u"], "the highest score first, and = between two tickets with one score")

    def test_inputs_are_not_modified(self):
        tickets, a = list(TICKETS), list(A)
        right_at(A, THRESHOLD)
        ordered(A)
        best_threshold(A)
        strip(TICKETS, 2)
        self.assertEqual([TICKETS, A], [tickets, a])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its ordered replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def ordered(tickets):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: only pairs inside a queue count; got 26.0 of 32 pairs\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.ordered(starter.TICKETS), [ticket[1] for ticket in starter.TICKETS].count("billing"), [ticket[0] for ticket in starter.TICKETS if ticket[2]]], [(26.0, 32), 5, ["t01", "t02", "t03", "t06"]],
                         "as shipped every pair counts: 26 of 32, of which 20 are pairs of two queues")

    def test_starter_check_catches_a_version_that_counts_every_pair_in_the_total(self):
        body = self.ANSWER.replace("            if queue != other_queue:\n                continue\n            count += 1\n", "            count += 1\n            if queue != other_queue:\n                continue\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: only pairs inside a queue count; got 8.0 of 32 pairs", "the pairs that are left out must be left out of the total as well")

    def test_starter_check_catches_a_version_that_loses_the_tie(self):
        body = self.ANSWER.replace("            elif one == other:\n                wins += 0.5\n", "")
        self.assertEqual(self.first_line_of(body), "NOT OK: a tie inside a queue is half a pair; got 0.0 of 1 pairs")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def ordered(tickets):
    queues = {}
    for name, queue, urgent, score in tickets:
        if queue not in queues:
            queues[queue] = ([], [])
        if urgent:
            queues[queue][0].append(score)
        else:
            queues[queue][1].append(score)
    wins, count = 0.0, 0
    for queue in queues:
        for one in queues[queue][0]:
            for other in queues[queue][1]:
                count += 1
                if one > other:
                    wins += 1.0
                if one == other:
                    wins += 0.5
    return wins, count'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_only_pairs_inside_a_queue(self):
        module = practice_answer
        tickets = module.TICKETS
        self.assertEqual([module.ordered(tickets), module.ordered([ticket for ticket in tickets if ticket[1] == "billing"]), module.ordered([ticket for ticket in tickets if ticket[1] == "support"]),
                          module.ordered([(name, "all", urgent, score) for name, queue, urgent, score in tickets]), module.ordered([("a", "x", True, 0.5), ("b", "x", False, 0.5), ("c", "y", False, 0.5)]),
                          module.ordered([("a", "x", True, 0.9), ("b", "y", False, 0.1)]), module.ordered([])],
                         [(8.0, 12), (3.0, 6), (5.0, 6), (26.0, 32), (0.5, 1), (0.0, 0), (0.0, 0)],
                         "3 of 6 pairs in the billing queue and 5 of 6 in the support queue: 8 of 12, or 0.67, where every pair gave 26 of 32, or 0.81; a queue whose tickets are all of one kind has no pair")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def ordered(tickets):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("        for other_queue, other in low:\n            count += 1\n", source, "as shipped the practice file counts every pair, whatever the queues")
        self.assertEqual(starter.TICKETS, practice_answer.TICKETS)


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"threshold": THRESHOLD, "tickets": [list(ticket) for ticket in TICKETS], "practice": {"tickets": [list(ticket) for ticket in starter.TICKETS]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        a, b = trace["versions"]["A"], trace["versions"]["B"]
        self.assertEqual([a["right"], b["right"], a["flagged"], b["flagged"], a["wins"], b["wins"], a["pairs"], a["auc"], b["auc"], a["best"], b["best"], a["grid"][3], b["grid"][3], trace["practice"]["every"], trace["practice"]["within"]],
                         [10, 8, ["t01", "t02", "t03", "t05"], [], 26.5, 31.0, 32, 0.828125, 0.96875, [0.55, 10], [0.3, 11], [0.0, 0.0, 0.0, 0.0, 0.5, 1.0, 1.0, 1.0], [0.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0], [26.0, 32], [8.0, 12]])


if __name__ == "__main__":
    unittest.main()
