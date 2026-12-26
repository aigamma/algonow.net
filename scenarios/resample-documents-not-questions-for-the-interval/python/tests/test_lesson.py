"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every list of resample scores
is compared with one made another way from the same draws (lesson_support.py).
The measurement of what shipped, on seeded benchmarks whose true accuracy is
known, lives beside this file in test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, by_document_another_way, by_question_another_way, expected, picks, run_alone, run_source_alone
from cluster_bootstrap import practice_answer, starter
from cluster_bootstrap.solution import DOCUMENTS, ROUNDS, SEED, by_document, by_question, draw, interval

NAMES = list(DOCUMENTS)
RESULTS = list(DOCUMENTS.values())
SHIPPED = by_question(DOCUMENTS, ROUNDS, random.Random(SEED))
RULED = by_document(DOCUMENTS, ROUNDS, random.Random(SEED))


def calls_of_random(run):
    """How many calls of random() a function makes on a fresh generator: a
    twin generator is moved forward until the two agree again."""
    rng, twin = random.Random(99), random.Random(99)
    run(rng)
    after = rng.random()
    for count in range(200000):
        if twin.random() == after:
            return count
    return None


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_documents_with_five_questions_each(self):
        self.assertEqual([NAMES, [len(results) for results in RESULTS], [sum(results) for results in RESULTS], sum(sum(results) for results in RESULTS), ROUNDS, SEED],
                         [["billing", "refunds", "export", "sign in", "roles", "audit log", "api keys", "invoices"], [5] * 8, [5, 5, 0, 5, 4, 1, 5, 5], 30, 2000, 7])
        self.assertTrue(all(result in (0, 1) for results in RESULTS for result in results), "every result is 1 for a right answer or 0 for a wrong one")
        self.assertEqual(sum(1 for results in RESULTS if sum(results) in (0, 5)), 6, "in six of eight documents all five questions come out the same way")

    def test_a_seeded_generator_gives_the_same_numbers_again(self):
        one, two, other = random.Random(7), random.Random(7), random.Random(8)
        first = [one.random() for _ in range(5)]
        self.assertEqual([first == [two.random() for _ in range(5)], first == [other.random() for _ in range(5)], all(0 <= value < 1 for value in first)], [True, False, True])
        flat = []
        for results in {"a": [1, 0], "b": [1]}.values():
            for result in results:
                flat.append(result)
        right, asked = 0, 0
        right += 3
        self.assertEqual([int(0.999 * 8), int(0.0 * 8), int(0.5 * 8), int(0.025 * 2000), int(0.975 * 2000) - 1, f"{0.75:.1%}", f"{0.6:.1%}", flat, sum([1, 0, 1]), (right, asked), f"{27.5:.1f}", sorted([3, 1, 2])[0]],
                         [7, 0, 4, 50, 1949, "75.0%", "60.0%", [1, 0, 1], 2, (3, 0), "27.5", 1], "int cuts the part after the point off, so a number below 1 times a count is a place in a list of that length")

    def test_draw_gives_a_whole_number_below_the_count_from_one_call_of_random(self):
        rng = random.Random(7)
        counts = [0] * 8
        for _ in range(8000):
            counts[draw(rng, 8)] += 1
        self.assertEqual([counts, sum(counts), draw(random.Random(1), 1), calls_of_random(lambda rng: draw(rng, 8))], [[1030, 1030, 1051, 957, 948, 986, 1009, 989], 8000, 0, 1], "each of the 8 places is drawn about one time in eight")
        self.assertEqual([draw(random.Random(7), 40) for _ in range(3)], [12, 12, 12], "the same seed gives the same draw")
        self.assertEqual([draw(rng, 40) for rng in [random.Random(7)] for _ in range(4)], picks(random.Random(7), 40, 4))

    def test_what_shipped_draws_every_question_on_its_own(self):
        self.assertEqual([len(SHIPPED), SHIPPED[0], min(SHIPPED), max(SHIPPED), round(sum(SHIPPED) / ROUNDS, 4), SHIPPED == by_question_another_way(DOCUMENTS, ROUNDS, random.Random(SEED))],
                         [2000, 0.775, 0.5, 0.925, 0.7485, True], "2,000 scores around the measured 75 in 100")
        self.assertTrue(all(abs(score * 40 - round(score * 40)) < 1e-9 for score in SHIPPED), "every score is a count of right answers over 40")
        self.assertEqual(calls_of_random(lambda rng: by_question(DOCUMENTS, 25, rng)), 25 * 40, "40 draws for each resample, one for each question")
        first = picks(random.Random(SEED), 40, 40)
        flat = [result for results in RESULTS for result in results]
        self.assertEqual([sum(flat[pick] for pick in first), len(set(first)), max(first.count(pick) for pick in first)], [31, 25, 5], "the first resample has 31 right answers: 25 of the 40 questions are in it, and one of them five times")

    def test_by_document_draws_whole_documents_with_all_their_questions(self):
        self.assertEqual([len(RULED), RULED[0], min(RULED), max(RULED), round(sum(RULED) / ROUNDS, 4), RULED == by_document_another_way(DOCUMENTS, ROUNDS, random.Random(SEED))],
                         [2000, 0.6, 0.275, 1.0, 0.7468, True], "the scores lie around the same 75 in 100, and much further apart")
        self.assertEqual(calls_of_random(lambda rng: by_document(DOCUMENTS, 25, rng)), 25 * 8, "8 draws for each resample, one for each document")
        first = picks(random.Random(SEED), 8, 8)
        self.assertEqual([first, [NAMES[pick] for pick in first], sum(sum(RESULTS[pick]) for pick in first)], [[2, 1, 5, 0, 4, 2, 0, 4], ["export", "refunds", "audit log", "billing", "roles", "export", "billing", "roles"], 24],
                         "the first resample draws export twice, and comes to 24 right answers of 40")
        sums = {0}
        for _ in range(8):
            sums = {total + sum(results) for total in sums for results in RESULTS}
        self.assertTrue(all(round(score * 40) in sums for score in RULED), "every score is a sum of the right answers of 8 drawn documents, over 40")

    def test_interval_takes_the_middle_95_in_100_of_the_scores(self):
        numbers = [value / 1000 for value in range(1000)]
        shuffled = list(numbers)
        random.Random(3).shuffle(shuffled)
        before = list(shuffled)
        self.assertEqual([interval(numbers), interval(shuffled), shuffled == before, interval(list(range(2000))), interval([0.5] * 40), interval([0.2, 0.9]), interval([0.4])], [(0.025, 0.974), (0.025, 0.974), True, (50, 1949), (0.5, 0.5), (0.2, 0.2), (0.4, 0.4)],
                         "25 scores in 1,000 lie under the low end and 25 above the high end; the list is not changed; with very few scores the two ends are rough")

    def test_the_interval_as_shipped_is_27_5_points_wide_and_by_document_52_5(self):
        self.assertEqual([interval(SHIPPED), interval(RULED)], [(0.6, 0.875), (0.475, 1.0)])
        self.assertEqual([round((high - low) * 100, 1) for low, high in (interval(SHIPPED), interval(RULED))], [27.5, 52.5], "nearly twice as wide")
        self.assertTrue(all(low <= 0.75 <= high for low, high in (interval(SHIPPED), interval(RULED))), "both hold the measured accuracy")

    def test_the_same_seed_gives_the_same_interval_and_another_seed_a_near_one(self):
        self.assertEqual(interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED))), (0.475, 1.0))
        table = [[interval(by_question(DOCUMENTS, ROUNDS, random.Random(seed))), interval(by_document(DOCUMENTS, ROUNDS, random.Random(seed)))] for seed in (1, 2, 3, 11, 42)]
        self.assertEqual(table, [[(0.6, 0.875), (0.475, 1.0)], [(0.6, 0.875), (0.475, 0.975)], [(0.625, 0.875), (0.475, 1.0)], [(0.625, 0.875), (0.475, 0.975)], [(0.6, 0.875), (0.45, 0.975)]],
                         "with five other seeds the ends move by one step of 2.5 points at most, and the interval by document stays about twice as wide")

    def test_with_one_question_for_each_document_both_ways_draw_the_same_scores(self):
        one_each = {f"document {number}": [result] for number, result in enumerate([1, 1, 0, 1, 1, 0, 1, 1, 1, 0])}
        self.assertEqual(by_question(one_each, 300, random.Random(5)), by_document(one_each, 300, random.Random(5)), "when a document is one question, drawing documents is drawing questions")

    def test_the_rule_has_its_limits(self):
        self.assertEqual([RULED.count(1.0), sorted(RULED)[1949], sorted(RULED)[1948]], [51, 1.0, 0.975], "51 of 2,000 resamples draw no wrong answer at all, which is just enough to put the upper end at 100 in 100")
        two = {"found": [1, 1, 1, 1, 1], "missed": [0, 0, 0, 0, 0]}
        self.assertEqual([interval(by_document(two, ROUNDS, random.Random(SEED))), interval(by_question(two, ROUNDS, random.Random(SEED)))], [(0.0, 1.0), (0.2, 0.8)],
                         "with two documents the interval by document runs from nothing to everything: no way of drawing makes up for too few documents")

    def test_inputs_are_not_modified(self):
        before = {name: list(results) for name, results in DOCUMENTS.items()}
        by_question(DOCUMENTS, 10, random.Random(1))
        by_document(DOCUMENTS, 10, random.Random(1))
        scores = [0.3, 0.1, 0.2]
        interval(scores)
        self.assertEqual([DOCUMENTS, scores, len(before)], [before, [0.3, 0.1, 0.2], 8])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its score_of replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def score_of(drawn):")
        end = source.index("def by_document(documents, rounds, rng):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 4 right answers of 5 questions: 0.8; got 0.500\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        whole = list(starter.DOCUMENTS.values())
        self.assertEqual([round(starter.score_of(whole), 4), round(practice_answer.score_of(whole), 4), [round(end, 4) for end in starter.interval(starter.by_document(starter.DOCUMENTS, starter.ROUNDS, random.Random(starter.SEED)))]], [0.5917, 0.7917, [0.25, 0.9167]],
                         "as shipped the interval is put around 59.2 in 100, where the benchmark reports 79.2")

    def test_starter_check_catches_a_version_that_divides_by_the_number_of_documents(self):
        body = '''def score_of(drawn):
    right = 0
    for results in drawn:
        right += sum(results)
    return right / len(drawn)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 4 right answers of 5 questions: 0.8; got 2.000")

    def test_starter_check_catches_a_version_that_counts_a_document_only_once(self):
        body = '''def score_of(drawn):
    right, asked = 0, 0
    seen = []
    for results in drawn:
        if results in seen:
            continue
        seen.append(results)
        right += sum(results)
        asked += len(results)
    return right / asked'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a document that is drawn twice counts twice: 0.5; got 0.333")

    def test_starter_check_catches_a_version_that_rounds_the_score(self):
        body = '''def score_of(drawn):
    right, asked = 0, 0
    for results in drawn:
        right += sum(results)
        asked += len(results)
    return round(right / asked, 1)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the score is not rounded on the way: 0.75; got 0.800")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def score_of(drawn):
    answers = []
    for results in drawn:
        answers.extend(results)
    return sum(answers) / len(answers)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_right_answers_of_all_drawn_documents_over_all_their_questions(self):
        score = practice_answer.score_of
        self.assertEqual([score([[1, 1, 1, 1], [0]]), score([[1], [1], [0, 0]]), score([[1, 1], [1, 0]]), score([[0, 0, 0]]), score([[1]]), score(list(practice_answer.DOCUMENTS.values())) == 19 / 24],
                         [0.8, 0.5, 0.75, 0.0, 1.0, True])
        self.assertEqual([[len(results) for results in practice_answer.DOCUMENTS.values()], practice_answer.DOCUMENTS == starter.DOCUMENTS, practice_answer.ROUNDS, practice_answer.SEED], [[8, 5, 2, 4, 4, 1], True, 2000, 7])
        scores = practice_answer.by_document(practice_answer.DOCUMENTS, practice_answer.ROUNDS, random.Random(practice_answer.SEED))
        self.assertEqual([scores == by_document_another_way(practice_answer.DOCUMENTS, practice_answer.ROUNDS, random.Random(practice_answer.SEED)), practice_answer.interval(scores)], [True, (0.4375, 16 / 17)],
                         "the interval runs from 43.8 to 94.1 in 100")
        self.assertEqual(practice_answer.by_document(DOCUMENTS, 200, random.Random(SEED)), by_document(DOCUMENTS, 200, random.Random(SEED)), "for documents of one size it gives the scores of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import random"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def score_of(drawn):"))
        self.assertEqual(segment(answer, "def by_document(documents, rounds, rng):"), segment(source, "def by_document(documents, rounds, rng):"))
        self.assertIn("        total += sum(results) / len(results)\n    return total / len(drawn)\n", source)
        self.assertEqual(segment(source, "def draw(rng, count):", "def score_of(drawn):"), segment(solution, "def draw(rng, count):", "def by_question(documents, rounds, rng):"), "the practice file draws as the worked example draws")
        self.assertEqual(segment(source, "def interval(scores):", 'if __name__ == "__main__":'), segment(solution, "def interval(scores):", 'if __name__ == "__main__":'))


def histogram(scores, asked):
    """How many resamples came to each count of right answers, from 0 to `asked`."""
    counts = [0] * (asked + 1)
    for score in scores:
        counts[round(score * asked)] += 1
    return counts


def derive_trace():
    """Everything the animation shows, from the real functions: the documents
    with their results, the draws and the score of the first resample each
    way, how many of the 2,000 resamples came to each count of right answers,
    both intervals, and the practice variation."""
    asked = sum(len(results) for results in RESULTS)
    question_picks = picks(random.Random(SEED), asked, asked)
    document_picks = picks(random.Random(SEED), len(RESULTS), len(RESULTS))
    whole = list(practice_answer.DOCUMENTS.values())
    low, high = practice_answer.interval(practice_answer.by_document(practice_answer.DOCUMENTS, practice_answer.ROUNDS, random.Random(practice_answer.SEED)))
    shipped_low, shipped_high = starter.interval(starter.by_document(starter.DOCUMENTS, starter.ROUNDS, random.Random(starter.SEED)))
    return {"documents": [[name, results] for name, results in DOCUMENTS.items()], "right": sum(sum(results) for results in RESULTS), "asked": asked, "rounds": ROUNDS, "seed": SEED,
            "questionPicks": question_picks, "questionRight": round(SHIPPED[0] * asked), "documentPicks": document_picks, "documentRight": round(RULED[0] * asked),
            "histShipped": histogram(SHIPPED, asked), "histRuled": histogram(RULED, asked), "shipped": list(interval(SHIPPED)), "ruled": list(interval(RULED)), "noWrong": RULED.count(1.0),
            "practice": {"whole": round(practice_answer.score_of(whole), 6), "low": round(low, 6), "high": round(high, 6),
                         "shippedWhole": round(starter.score_of(whole), 6), "shippedLow": round(shipped_low, 6), "shippedHigh": round(shipped_high, 6)}}


class AnimationFixtures(unittest.TestCase):
    def test_documents_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "documents.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"documents": [[name, results] for name, results in DOCUMENTS.items()], "rounds": ROUNDS, "seed": SEED, "practice": {"documents": [[name, results] for name, results in practice_answer.DOCUMENTS.items()]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["right"], trace["asked"], trace["questionRight"], trace["documentPicks"], trace["documentRight"], trace["shipped"], trace["ruled"], trace["noWrong"], sum(trace["histShipped"]), sum(trace["histRuled"]), max(trace["histShipped"]), trace["histShipped"].index(298), max(trace["histRuled"])],
                         [30, 40, 31, [2, 1, 5, 0, 4, 2, 0, 4], 24, [0.6, 0.875], [0.475, 1.0], 51, 2000, 2000, 298, 30, 207])
        self.assertEqual(trace["practice"], {"whole": 0.791667, "low": 0.4375, "high": 0.941176, "shippedWhole": 0.591667, "shippedLow": 0.25, "shippedHigh": 0.916667})


if __name__ == "__main__":
    unittest.main()
