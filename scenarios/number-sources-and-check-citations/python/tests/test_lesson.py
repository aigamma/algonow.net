"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the citations found are
compared with a regular expression, and the packing with an independent
walk over the hits (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, found_by_pattern, found_lists_by_pattern, greedy, random_packs, run_alone, run_source_alone
from cited_sources import practice_answer
from cited_sources.solution import ANSWER, BUDGET, HITS, cited, numbered_context, pack, shipped_link, unknown_citations

SOURCES = {1: "refunds-eu.md", 2: "refunds-calendar.md", 3: "cards.md"}
CASES = ["", "no citation here", "[1]", "[1][2]", "[12] and [3].", "[x]", "[]", "[ 3 ]", "[1, 2]", "[", "]", "][", "[[8]", "[9]]", "[1 [2]", "a [5", "[5] [5] [2]", "[007]", "[-1]", "[1.5]", "3] and [1]", "7]"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_five_hits_a_budget_and_one_answer(self):
        self.assertEqual([len(text.split()) for _, text in HITS], [10, 32, 10, 18, 8])
        self.assertEqual(len({doc for doc, _ in HITS}), 5, "five different documents")
        self.assertEqual(BUDGET, 32)
        self.assertEqual(cited(ANSWER), [1, 2, 3, 4], "the answer cites four numbers")

    def test_the_three_passages_that_fit(self):
        kept = pack(HITS, BUDGET)
        self.assertEqual([doc for doc, _ in kept], ["refunds-eu.md", "refunds-calendar.md", "cards.md"])
        self.assertEqual([HITS.index(hit) for hit in kept], greedy(HITS, BUDGET), "the independent walk keeps the same hits")
        self.assertEqual(sum(len(text.split()) for _, text in kept), 28)

    def test_a_hit_that_does_not_fit_is_skipped_and_a_shorter_one_after_it_is_kept(self):
        hits = [("a", "one two three"), ("b", "one two three four five six"), ("c", "one two"), ("d", "one")]
        self.assertEqual([doc for doc, _ in pack(hits, 6)], ["a", "c", "d"], "b does not fit after a, and c and d still do")
        self.assertEqual([doc for doc, _ in pack(hits, 3)], ["a"], "a hit that fills the budget exactly is kept")
        self.assertEqual([doc for doc, _ in pack(hits, 100)], ["a", "b", "c", "d"])
        self.assertEqual([doc for doc, _ in pack(hits, 2)], ["c"], "the best hit may be too long, and a later one is the only passage")
        self.assertEqual(pack([], 10), [])

    def test_a_budget_that_no_passage_fits_is_refused(self):
        with self.assertRaises(ValueError) as caught:
            pack(HITS, 7)
        self.assertEqual(str(caught.exception), "no passage fits into a budget of 7 words")
        self.assertEqual([doc for doc, _ in pack(HITS, 8)], ["cards.md"], "eight words are enough for the shortest one")
        with self.assertRaises(ValueError):
            pack(HITS, 0)

    def test_the_numbered_context_and_its_sources_come_from_one_loop(self):
        context, sources = numbered_context(pack(HITS, BUDGET))
        self.assertEqual(context.split("\n"), ["[1] Refunds in Europe reach your card within 5 working days.", "[2] Weekends and public holidays do not count as working days.", "[3] A refund goes to the card that paid."])
        self.assertEqual(sources, SOURCES)
        texts = dict(HITS)
        for line in context.split("\n"):
            number = cited(line)[0]
            self.assertEqual(line, f"[{number}] {texts[sources[number]]}", "the text after a number is the text of the source behind it")
        self.assertEqual(numbered_context([]), ("", {}))

    def test_cited_finds_the_numbers_in_brackets_in_order(self):
        self.assertEqual(cited("first [2], then [1], and [2] again [10]."), [2, 1, 2, 10])
        self.assertEqual(cited("[x] [] [ 3 ] [1, 2] [-1] [1.5]"), [], "only a pair of brackets that holds digits and nothing else")
        self.assertEqual(cited("an open bracket [4 and no more"), [])
        self.assertEqual((cited("[[8]"), cited("[9]]"), cited("[1 [2]"), cited("[007]")), ([8], [9], [2], [7]))
        for case in CASES:
            self.assertEqual(cited(case), found_by_pattern(case), case)

    def test_a_character_that_only_looks_like_a_digit_is_not_a_citation(self):
        superscript = "see the note [\u00b2] and the source [2]"
        self.assertTrue("\u00b2".isdigit() and not "\u00b2".isdecimal(), "isdigit says yes to a superscript two")
        with self.assertRaises(ValueError):
            int("\u00b2")
        self.assertEqual(cited(superscript), [2], "and isdecimal keeps it away from int")
        self.assertEqual(cited("[\u0663]"), [3], "a digit of another script is a digit")

    def test_unknown_citations_are_the_numbers_with_no_source(self):
        self.assertEqual(unknown_citations(ANSWER, SOURCES), [4])
        self.assertEqual(unknown_citations("as said [9], [7], [9], and [1]", SOURCES), [7, 9], "each once, in order")
        self.assertEqual(unknown_citations("all good [1] [2] [3]", SOURCES), [])
        self.assertEqual(unknown_citations("no citation at all", SOURCES), [])
        self.assertEqual(unknown_citations("[0] is not a source either", SOURCES), [0])

    def test_every_citation_of_the_answer_with_the_list(self):
        _, sources = numbered_context(pack(HITS, BUDGET))
        self.assertEqual([sources.get(number, "no such source") for number in cited(ANSWER)], ["refunds-eu.md", "refunds-calendar.md", "cards.md", "no such source"])

    def test_what_shipped_looks_a_citation_up_among_all_the_hits(self):
        self.assertEqual([shipped_link(number, HITS) for number in cited(ANSWER)], ["refunds-eu.md", "refunds-policy.md", "refunds-calendar.md", "refunds-us.md"])
        with self.assertRaises(IndexError):
            shipped_link(6, HITS)
        self.assertEqual(shipped_link(0, HITS), "cards.md", "a citation of 0 opens the last hit, because position -1 counts from the end")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy((HITS, ANSWER))
        kept = pack(HITS, BUDGET)
        saved = copy.deepcopy(kept)
        numbered_context(kept)
        cited(ANSWER)
        unknown_citations(ANSWER, SOURCES)
        practice_answer.cited_lists(ANSWER)
        self.assertEqual((HITS, ANSWER, kept), (before[0], before[1], saved))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its cited_lists replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def cited_lists(answer):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def answer_body(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        return answer[answer.index("def cited_lists(answer):"):answer.index("# --- answer ends ---")].rstrip()

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def changed(self, old, new):
        body = self.answer_body()
        self.assertEqual(body.count(old), 1, old)
        return body.replace(old, new)

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the answer cites 1, 2, 3, and 5; got [3, 5]\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_keeps_the_numbers_of_a_bracket_that_holds_something_else(self):
        self.assertEqual(self.first_line_of(self.changed("        if len(found) == len(pieces):\n            numbers.extend(found)", "        numbers.extend(found)")),
                         "NOT OK: the answer cites 1, 2, 3, and 5; got [1, 2, 3, 5, 2]")

    def test_starter_check_catches_a_version_that_leaves_the_spaces_on_a_piece(self):
        body = self.answer_body().replace("piece.strip().isdecimal()", "piece.isdecimal()").replace("int(piece.strip())", "int(piece)")
        self.assertEqual(self.first_line_of(body), "NOT OK: the answer cites 1, 2, 3, and 5; got [3, 5]")

    def test_starter_check_catches_a_version_that_reads_a_bracket_that_never_closes(self):
        self.assertEqual(self.first_line_of(self.changed('        if "]" not in part:\n            continue\n', "")),
                         "NOT OK: spaces around a number are fine, an empty piece is not a number, and brackets have to close; got [4, 5, 7]")

    def test_a_version_with_a_flag_also_prints_the_expected_output(self):
        other = '''def cited_lists(answer):
    numbers = []
    for part in answer.split("[")[1:]:
        if "]" in part:
            found = []
            every = True
            for piece in part.split("]")[0].split(","):
                piece = piece.strip()
                if piece.isdecimal():
                    found.append(int(piece))
                else:
                    every = False
            if every:
                numbers = numbers + found
    return numbers'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_reads_several_numbers_from_one_pair_of_brackets(self):
        lists = practice_answer.cited_lists
        self.assertEqual(lists(practice_answer.ANSWER), [1, 2, 3, 5])
        self.assertEqual(cited(practice_answer.ANSWER), [3, 5], "the worked example misses the first pair of brackets")
        self.assertEqual((lists("[1,2,3]"), lists("[ 4 ,5 ]"), lists("[6,]"), lists("[,7]"), lists("[8, x]"), lists("[9"), lists("[]")), ([1, 2, 3], [4, 5], [], [], [], [], []))
        for case in CASES + ["[1, 2] and [3,4,5]", "[1,, 2]", "[ 1 ]", "[1;2]"]:
            self.assertEqual(lists(case), found_lists_by_pattern(case), case)
        for case in ("[1]", "[1][2]", "[12] and [3].", "a [5", "[5] [5] [2]"):
            self.assertEqual(lists(case), cited(case), "a pair of brackets with one number is read as before")
        self.assertEqual(practice_answer.SOURCES, SOURCES)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def cited_lists"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def cited(answer):", "def cited_lists"), segment(text, "def cited(answer):", "def unknown_citations("), "the practice has the cited of the worked example")


def shipped_on_random_packs():
    """What the lookup that shipped does on the seeded random result lists."""
    prompts = with_wrong = links = wrong = empty = 0
    for hits, budget in random_packs():
        try:
            kept = pack(hits, budget)
        except ValueError:
            empty += 1
            continue
        _, sources = numbered_context(kept)
        bad = sum(1 for number, doc in sources.items() if shipped_link(number, hits) != doc)
        prompts += 1
        with_wrong += bad > 0
        links += len(sources)
        wrong += bad
    return {"lists": prompts + empty, "prompts": prompts, "withWrong": with_wrong, "numbers": links, "wrong": wrong, "empty": empty}


def derive_trace():
    """Everything the animation needs, from the real functions: every hit
    with its words and whether it fits, the numbered context, the source
    behind each number, what each citation of the answer points at both
    ways, the counts on seeded random result lists, and the practice answer.
    The animation's JavaScript port must reproduce this exactly."""
    kept = pack(HITS, BUDGET)
    context, sources = numbered_context(kept)
    hits = []
    used = 0
    for doc, text in HITS:
        words = len(text.split())
        fits = (doc, text) in kept
        hits.append({"doc": doc, "text": text, "words": words, "before": used, "fits": fits, "number": kept.index((doc, text)) + 1 if fits else None})
        if fits:
            used += words
    citations = []
    for number in cited(ANSWER):
        right = sources.get(number, "no such source")
        citations.append({"number": number, "shipped": shipped_link(number, HITS), "right": right, "same": shipped_link(number, HITS) == right})
    measured = shipped_on_random_packs()
    return {
        "budget": BUDGET,
        "used": used,
        "hits": hits,
        "context": context.split("\n"),
        "sources": [{"number": number, "doc": doc} for number, doc in sources.items()],
        "answer": ANSWER,
        "citations": citations,
        "wrong": sum(1 for entry in citations if not entry["same"]),
        "unknown": unknown_citations(ANSWER, sources),
        "random": {**measured, "percent": f"{100 * measured['wrong'] / measured['numbers']:.1f}"},
        "practice": {"cited": practice_answer.cited_lists(practice_answer.ANSWER), "worked": cited(practice_answer.ANSWER),
                     "unknown": sorted(set(practice_answer.cited_lists(practice_answer.ANSWER)) - set(practice_answer.SOURCES))},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on hits.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_hits_fixture_is_the_lesson_input_and_the_seeded_counts(self):
        fixture = json.loads((FIXTURES / "hits.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"hits": [list(hit) for hit in HITS], "budget": BUDGET, "answer": ANSWER,
                                   "practice": {"answer": practice_answer.ANSWER, "sources": {str(number): doc for number, doc in practice_answer.SOURCES.items()}},
                                   "random": shipped_on_random_packs()})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(hit["words"], hit["before"], hit["fits"], hit["number"]) for hit in trace["hits"]], [(10, 0, True, 1), (32, 10, False, None), (10, 10, True, 2), (18, 20, False, None), (8, 20, True, 3)])
        self.assertEqual((trace["budget"], trace["used"], trace["wrong"], trace["unknown"]), (32, 28, 3, [4]))
        self.assertEqual([(entry["number"], entry["same"]) for entry in trace["citations"]], [(1, True), (2, False), (3, False), (4, False)])
        self.assertEqual(trace["random"], {"lists": 1000, "prompts": 994, "withWrong": 407, "numbers": 2572, "wrong": 500, "empty": 6, "percent": "19.4"})
        self.assertEqual(trace["practice"], {"cited": [1, 2, 3, 5], "worked": [3, 5], "unknown": [5]})


if __name__ == "__main__":
    unittest.main()
