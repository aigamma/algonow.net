"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the citations found are
compared with a regular expression, and the packing with an independent
walk over the hits (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import re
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


def shipped_on_random_packs(seed=1701, runs=1000):
    """What the lookup that shipped does on the seeded random result lists:
    the lesson's thousand, or those of another seed and number of runs."""
    prompts = with_wrong = links = wrong = empty = 0
    for hits, budget in random_packs(seed=seed, runs=runs):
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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: every hit
    with its words and whether it fits, the numbered context, the source
    behind each number, what each citation of the answer points at both
    ways, the counts on seeded random result lists, and the practice answer.
    The animation's JavaScript port must reproduce this exactly. For a
    further input, its hits, budget, answer and practice as JavaScript reads
    them, where a whole number written 30.0 is the number 30, and its counts
    on random result lists, which the tests of the further inputs draw
    again."""
    if data is None:
        data = {"hits": [list(hit) for hit in HITS], "budget": BUDGET, "answer": ANSWER,
                "practice": {"answer": practice_answer.ANSWER, "sources": {str(number): doc for number, doc in practice_answer.SOURCES.items()}},
                "random": shipped_on_random_packs()}
    data = normalized(data)
    given, budget, answer = [tuple(hit) for hit in data["hits"]], data["budget"], data["answer"]
    kept = pack(given, budget)
    context, sources = numbered_context(kept)
    hits = []
    used = 0
    for doc, text in given:
        words = len(text.split())
        fits = (doc, text) in kept
        hits.append({"doc": doc, "text": text, "words": words, "before": used, "fits": fits, "number": kept.index((doc, text)) + 1 if fits else None})
        if fits:
            used += words
    citations = []
    for number in cited(answer):
        right = sources.get(number, "no such source")
        citations.append({"number": number, "shipped": shipped_link(number, given), "right": right, "same": shipped_link(number, given) == right})
    measured = data["random"]
    found = practice_answer.cited_lists(data["practice"]["answer"])
    return {
        "budget": budget,
        "used": used,
        "hits": hits,
        "context": context.split("\n"),
        "sources": [{"number": number, "doc": doc} for number, doc in sources.items()],
        "answer": answer,
        "citations": citations,
        "wrong": sum(1 for entry in citations if not entry["same"]),
        "unknown": unknown_citations(answer, sources),
        "random": {**measured, "percent": f"{100 * measured['wrong'] / measured['numbers']:.1f}"},
        "practice": {"cited": found, "worked": cited(data["practice"]["answer"]),
                     "unknown": sorted(set(found) - {int(number) for number in data["practice"]["sources"]})},
    }


# ---------------------------------------------------------- further inputs
#
# After each rest the figure replays two further inputs (alternate-inputs.json), traced by derive_trace above. The
# figure turns away an input it could not draw truthfully, with the reason: limits_broken() mirrors those limits in
# the model's order, and limit_cases() holds the inputs at their edges, which the node suite builds as well.

FURTHER_RANDOM = [(2207, 2000), (3301, 500)]   # the seed and the runs of the random result lists of each further input
DURATIONS = {"intro": 4.0, "pack": 4.8, "number": 4.4, "answer": 4.0, "shipped": 4.6, "list": 4.4, "count": 4.4, "practice": 4.0}
FIELDS = ["hits", "budget", "answer", "practice", "random"]
RANDOM_FIELDS = ["lists", "prompts", "withWrong", "numbers", "wrong", "empty"]
HIT_COUNT, DOC_MAX, WORDS_MAX, LINE_MAX = 5, 21, 99, 75
ANSWER_MAX, ANSWER_LINE, ANSWER_LINES, CITATIONS = 180, 130, 3, (2, 4)
NUMBER_MAX, WIDE, COUNT_MAX, PACE = 2 ** 53 - 1, 130, 999999, 60
DOC = re.compile(r"[a-z0-9][a-z0-9._-]*")
TEXT = re.compile(r"[!-~]+(?: [!-~]+)*")
ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"]
BESIDE = ["", "the first", "the first two", "the first three", "the first four"]
LIMITS = ["fields", "hits", "documents", "distinct", "texts", "words", "budget", "first", "every fits", "later", "context",
          "answer", "answer length", "answer line", "answer lines", "citations", "outside", "last", "last opens", "early",
          "first wrong", "long", "practice", "practice answer", "sources", "big", "worked", "only", "practice line",
          "counts", "lists", "prompts", "numbers", "with wrong", "wrong links", "wrong", "percent", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "The retriever returns 5 hits, best first. The prompt has room for 30 words of context.",
        "Take each hit if it still fits. The second one has 28 words and does not fit beside the first, so it is skipped. The third fits, the fourth fits, and the fifth does not: 26 words in all.",
        "One loop numbers the passages that were kept, and writes down the source behind each number. The third hit is passage 2 of the prompt and the fourth hit is passage 3 of the prompt.",
        "The model answers, and cites by number: 1, 2, and 3, and also 5, which no passage in the prompt has.",
        "What shipped looked each number up among the retriever's 5 hits. Number 2 is the second hit there: the long passage that was skipped, which the model never saw.",
        "Looked up in the list that was built with the prompt, 2 is errors.md and 3 is retry-after.md. And 5 is in no list: it is reported, and gets no link.",
        "In this answer, 3 of 4 links were wrong as shipped. On 2,000 random result lists, 968 of 5,181 numbers point at the wrong passage: 18.7%.",
        "Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites 1, 3, 2, and 4, and the worked example finds only 2 and 4.",
    ],
    [
        "The retriever returns 5 hits, best first. The prompt has room for 34 words of context.",
        "Take each hit if it still fits. The third one has 26 words and does not fit beside the first two, so it is skipped. The fourth fits and the fifth does not: 29 words in all.",
        "One loop numbers the passages that were kept, and writes down the source behind each number. The fourth hit is passage 3 of the prompt.",
        "The model answers, and cites by number: 2, 1, and 3, and also 5, which no passage in the prompt has.",
        "What shipped looked each number up among the retriever's 5 hits. Number 3 is the third hit there: the long passage that was skipped, which the model never saw.",
        "Looked up in the list that was built with the prompt, 2 is leave-start.md and 3 is leave-pay.md. And 5 is in no list: it is reported, and gets no link.",
        "In this answer, 2 of 4 links were wrong as shipped. On 500 random result lists, 254 of 1,280 numbers point at the wrong passage: 19.8%.",
        "Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites 1, 3, 2, 4, and 6, and the worked example finds only 2.",
    ],
]


def normalized(value):
    """An input as JavaScript reads it: a whole number written 30.0 is the number 30."""
    if isinstance(value, dict):
        return {key: normalized(inner) for key, inner in value.items()}
    if isinstance(value, list):
        return [normalized(inner) for inner in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def is_int(value):
    """A whole number as JavaScript's Number.isInteger sees it: JSON's 30.0 is the number 30 there, and true is none."""
    return not isinstance(value, bool) and isinstance(value, (int, float)) and math.isfinite(value) and float(value).is_integer()


def keyed(value, keys):
    return isinstance(value, dict) and sorted(value) == sorted(keys)


def is_text(value):
    """Words of printable ASCII one space apart, which both languages split, count and read alike."""
    return isinstance(value, str) and TEXT.fullmatch(value) is not None


def exact_half(value):
    """Exactly halfway at one decimal, where JavaScript rounds up and Python to the even digit."""
    return float(4 * value).is_integer() and int(4 * value) % 2 == 1


def answer_lines(text):
    """The answer on its lines, as the figure writes it: a line is broken after a sentence once it would pass 76 characters."""
    sentences = text.split(". ")
    sentences = [f"{sentence}." if index < len(sentences) - 1 else sentence for index, sentence in enumerate(sentences)]
    lines = [""]
    for sentence in sentences:
        joined = f"{lines[-1]} {sentence}" if lines[-1] else sentence
        if len(joined) > 76 and lines[-1]:
            lines.append(sentence)
        else:
            lines[-1] = joined
    return lines


def listed(parts):
    return f"{', '.join(parts[:-1])}, and {parts[-1]}" if len(parts) > 2 else " and ".join(parts)


def practice_line(practice):
    """The line of the practice, as the figure writes it."""
    return (f"practice: read [1, 2] as two citations. Then an answer cites {', '.join(map(str, practice['cited']))}, "
            f"where the worked example finds {', '.join(map(str, practice['worked']))}")


def random_line(random):
    """The line of the counts on the random result lists, as the figure writes it."""
    return (f"{random['lists']:,} random result lists: as shipped, {random['wrong']:,} of {random['numbers']:,} numbers point at the wrong passage "
            f"({random['percent']}%)")


def captions_of(trace):
    """The eight captions of a trace, each with its kind and its seconds, written from the trace alone."""
    hits, citations, random, practice = trace["hits"], trace["citations"], trace["random"], trace["practice"]
    first = next(index for index, hit in enumerate(hits) if not hit["fits"])
    fates = listed([f"the {ORDINAL[first + 1 + k]} {'fits' if hit['fits'] else 'does not'}" for k, hit in enumerate(hits[first + 1:])])
    moved = listed([f"the {ORDINAL[index]} hit is passage {hit['number']} of the prompt" for index, hit in enumerate(hits) if hit["fits"] and hit["number"] != index + 1])
    wrong = next(entry["number"] for entry in citations if not entry["same"])
    unknown = ", ".join(map(str, trace["unknown"]))
    sources = listed([f"{entry['number']} is {entry['doc']}" for entry in trace["sources"][1:]])
    numbers = [str(entry["number"]) for entry in citations]
    captions = [
        ("intro", f"The retriever returns {len(hits)} hits, best first. The prompt has room for {trace['budget']} words of context."),
        ("pack", f"Take each hit if it still fits. The {ORDINAL[first]} one has {hits[first]['words']} words and does not fit beside {BESIDE[first]}, so it is skipped. "
                 f"{fates[0].upper()}{fates[1:]}: {trace['used']} words in all."),
        ("number", f"One loop numbers the passages that were kept, and writes down the source behind each number. {re.sub('^t', 'T', moved)}."),
        ("answer", f"The model answers, and cites by number: {listed(numbers[:-1])}, and also {unknown}, which no passage in the prompt has."),
        ("shipped", f"What shipped looked each number up among the retriever's {len(hits)} hits. Number {wrong} is the {ORDINAL[wrong - 1]} hit there: "
                    "the long passage that was skipped, which the model never saw."),
        ("list", f"Looked up in the list that was built with the prompt, {sources}. And {unknown} is in no list: it is reported, and gets no link."),
        ("count", f"In this answer, {trace['wrong']} of {len(citations)} links were wrong as shipped. On {random['lists']:,} random result lists, "
                  f"{random['wrong']:,} of {random['numbers']:,} numbers point at the wrong passage: {random['percent']}%."),
        ("practice", "Practice variation: read a pair of brackets that holds several numbers. The answer of the practice cites "
                     f"{listed(list(map(str, practice['cited'])))}, and the worked example finds only {listed(list(map(str, practice['worked'])))}."),
    ]
    return [(kind, DURATIONS[kind], caption) for kind, caption in captions]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    hits, budget, answer, practice, random = (data[key] for key in FIELDS)
    if not (isinstance(hits, list) and len(hits) == HIT_COUNT and all(isinstance(hit, list) and len(hit) == 2 and all(isinstance(part, str) for part in hit) for hit in hits)):
        return "hits"
    docs = [doc for doc, _ in hits]
    if not all(len(doc) <= DOC_MAX and DOC.fullmatch(doc) for doc in docs):
        return "documents"
    if len(set(docs)) != HIT_COUNT:
        return "distinct"
    if not all(is_text(text) for _, text in hits):
        return "texts"
    words = [len(text.split()) for _, text in hits]
    if max(words) > WORDS_MAX:
        return "words"
    if not (is_int(budget) and 1 <= budget <= WORDS_MAX):
        return "budget"
    # The packing, as the captions tell it: the first hit fits, then one is skipped, and a later one fits.
    if words[0] > budget:
        return "first"
    kept = pack([tuple(hit) for hit in hits], budget)
    fits = [any(held == doc for held, _ in kept) for doc in docs]
    if all(fits):
        return "every fits"
    skip = fits.index(False)
    if not any(fits[skip + 1:]):
        return "later"
    if any(len(f"[{number}] {text}") > LINE_MAX for number, (_, text) in enumerate(kept, start=1)):
        return "context"
    # The answer, typed out on at most three lines.
    if not is_text(answer):
        return "answer"
    if len(answer) > ANSWER_MAX:
        return "answer length"
    lines = answer_lines(answer)
    if any(len(line) > ANSWER_LINE for line in lines):
        return "answer line"
    if len(lines) > ANSWER_LINES:
        return "answer lines"
    # The citations: the last has no passage, and what shipped opens a skipped hit for it; the first that shipped
    # wrong opens the first hit skipped, the longest of the five.
    numbers = cited(answer)
    if not CITATIONS[0] <= len(numbers) <= CITATIONS[1]:
        return "citations"
    if any(number < 1 or number > HIT_COUNT for number in numbers):
        return "outside"
    last = numbers[-1]
    if last <= len(kept):
        return "last"
    if fits[last - 1]:
        return "last opens"
    if any(number > len(kept) for number in numbers[:-1]):
        return "early"
    wrong = next(number for number in numbers if number > len(kept) or hits[number - 1][0] != kept[number - 1][0])
    if wrong - 1 != skip:
        return "first wrong"
    if any(index != skip and count >= words[skip] for index, count in enumerate(words)):
        return "long"
    # The practice: the same list, and an answer where the worked example finds only part of what it cites.
    if not keyed(practice, ["answer", "sources"]):
        return "practice"
    if not is_text(practice["answer"]):
        return "practice answer"
    if practice["sources"] != {str(number): doc for number, (doc, _) in enumerate(kept, start=1)}:
        return "sources"
    found = practice_answer.cited_lists(practice["answer"])
    worked = cited(practice["answer"])
    if any(number > NUMBER_MAX for number in found):
        return "big"
    if not worked:
        return "worked"
    if len(found) == len(worked):
        return "only"
    if len(practice_line({"cited": found, "worked": worked})) > WIDE:
        return "practice line"
    # The counts of the random result lists: one measurement whose parts agree.
    if not (keyed(random, RANDOM_FIELDS) and all(is_int(random[key]) and 0 <= random[key] <= COUNT_MAX for key in RANDOM_FIELDS)):
        return "counts"
    counts = normalized(random)
    if counts["lists"] != counts["prompts"] + counts["empty"]:
        return "lists"
    if counts["prompts"] < 1:
        return "prompts"
    if counts["prompts"] > counts["numbers"]:
        return "numbers"
    if counts["withWrong"] > counts["prompts"]:
        return "with wrong"
    if counts["withWrong"] > counts["wrong"]:
        return "wrong links"
    if counts["wrong"] > counts["numbers"]:
        return "wrong"
    if exact_half(100 * counts["wrong"] / counts["numbers"]):
        return "percent"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(derive_trace(data))):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def words_of(count, word="word"):
    return " ".join([word] * count)


GONE = object()
DOCS21 = ["refunds-eu-2026-q4.md", "refund-policy-2026.md", "refund-calendar-q4.md", "refunds-us-2026-q4.md", "cards-that-paid-q4.md"]
WIDE_TEXTS = ["Refunds in Europe reach the card that paid within 5 working days or so.",
              "Weekends and public holidays do not count as working days for a refund.",
              "A refund goes back to the card that paid, or another if that is closed."]
WIDE_ANSWER = ("A refund takes 5 working days in Europe [1], and weekends and public holidays do not count as working days for refunds either [2]. "
               "It goes to the card that paid [3] or another [4].")
PRACTICE_130 = "See [1, 2, 3, 4, 6, 7, 8, 9, 10] and [5] and [1]."
MOST = 999999


def limit_cases():
    """The inputs at the edges of the limits, named as the node suite names them, each with the key of the limit the
    model refuses it at, empty when it is drawn. edited() is the lesson's input with changes made: a change sets the
    value at a path of names and places, or with GONE takes the name away. with_docs() gives the five hits other
    documents, and the practice's list of sources with them."""
    own = json.loads((FIXTURES / "hits.json").read_text(encoding="utf-8"))
    further = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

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

    def with_docs(names):
        data = lesson()
        for hit, name in zip(data["hits"], names):
            hit[0] = name
        data["practice"]["sources"] = {"1": names[0], "2": names[2], "3": names[4]}
        return data

    def text(k, value):
        return edited((["hits", k, 1], value))

    def answer(value):
        return edited((["answer"], value))

    def practice(value):
        return edited((["practice", "answer"], value))

    def counts(lists, prompts, with_wrong, numbers, wrong, empty):
        return edited((["random"], {"lists": lists, "prompts": prompts, "withWrong": with_wrong, "numbers": numbers, "wrong": wrong, "empty": empty}))

    docs = [doc for doc, _ in own["hits"]]
    widest = {"hits": [[DOCS21[0], WIDE_TEXTS[0]], [DOCS21[1], words_of(99)], [DOCS21[2], WIDE_TEXTS[1]], [DOCS21[3], words_of(90)], [DOCS21[4], WIDE_TEXTS[2]]],
              "budget": 99, "answer": WIDE_ANSWER, "practice": {"answer": PRACTICE_130, "sources": {"1": DOCS21[0], "2": DOCS21[2], "3": DOCS21[4]}},
              "random": {"lists": MOST, "prompts": MOST, "withWrong": MOST, "numbers": MOST, "wrong": MOST, "empty": 0}}
    return [
        ("the lesson's hits", lesson(), []),
        ("the lesson's hits with the budget and the counts written 32.0, 1000.0, 994.0, 407.0, 2572.0, 500.0 and 6.0",
         edited((["budget"], 32.0), (["random"], {"lists": 1000.0, "prompts": 994.0, "withWrong": 407.0, "numbers": 2572.0, "wrong": 500.0, "empty": 6.0})), []),
        ("the hits of an API's docs, the first further input", further[0], []),
        ("the hits of a leave policy, the second further input", further[1], []),
        ("every document at its longest, 21 characters", with_docs(DOCS21), []),
        ("documents of digits, dots, dashes and underscores, one from a digit", with_docs(["0-refunds_eu.md", "refunds.policy-v2.md", "refunds_calendar.md", "refunds-us.v1.md", "9cards.md"]), []),
        ("a document named constructor", with_docs(["constructor", *docs[1:]]), []),
        ("a skipped hit of 99 words", text(1, words_of(99)), []),
        ("a budget of 99 words, which hits of 99 and 90 words do not fit beside the first", edited((["budget"], 99), (["hits", 1, 1], words_of(99)), (["hits", 3, 1], words_of(90))), []),
        ("a skipped hit of 31 words beside the long one of 32", text(3, words_of(31)), []),
        ("a line of the context of 75 characters", text(2, "Weekends and public holidays do not count as working days for a refund."), []),
        ("a passage of printable signs", text(4, "A refund goes to the card that paid: ~100% & #1!"), []),
        ("passages that fill the budget to its last word", text(4, "A refund goes back to the same card that paid for it."), []),
        ("an answer of 180 characters", answer("A refund takes 5 working days in Europe [1], where weekends and public holidays do not count [2]. "
                                               "It goes back to the card that paid for it [3], or else to another card, later [4]."), []),
        ("a line of the answer of 130 characters", answer("A refund takes 5 working days in Europe [1], and weekends and public holidays do not count as working days for refunds either [2]. "
                                                          "It goes to the card [3] or another [4]."), []),
        ("an answer whose first line holds two sentences in 76 characters", answer("A refund takes 5 working days in Europe [1]. No weekend counts as a day [2]. It goes to another card [4]."), []),
        ("an answer whose first two sentences would take 77 characters, so the second begins the next line", answer("A refund takes 5 working days in Europe [1]. Weekends do not count, ever [2]. It goes to another card [4]."), []),
        ("an answer on three lines", answer("A refund takes 5 working days in Europe [1]. Weekends and public holidays do not count [2]. It goes to the card that paid [3]. Or to another card [4]."), []),
        ("an answer that cites two numbers, 2 and 4", answer("Weekends do not count [2]. It goes to another card [4]."), []),
        ("an answer that cites one number twice", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [2], nor holidays [2]. Or another card [4]."), []),
        ("a citation written [002]", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [002]. It goes to the card that paid [3], or to another card [4]."), []),
        ("a citation of 5, whose hit was skipped", edited((["hits", 4, 1], words_of(20)), (["answer"], "A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to another card [5]."),
                                                         (["practice", "sources"], {"1": "refunds-eu.md", "2": "refunds-calendar.md"})), []),
        ("the largest number the practice can cite, 9007199254740991", practice("See [1, 9007199254740991] and [3]."), []),
        ("a line of the practice of 130 characters", practice(PRACTICE_130), []),
        ("the counts at their largest, 999,999", counts(MOST, MOST, MOST, MOST, MOST, 0), []),
        ("the counts at their smallest: one list, with one number and no wrong link", counts(1, 1, 0, 1, 0, 0), []),
        ("no list that made no prompt, written -0", counts(994, 994, 407, 2572, 500, -0.0), []),
        ("1 of 401 numbers wrong, just off halfway", counts(1, 1, 1, 401, 1, 0), []),
        ("every name and line at its longest", widest, []),
        ("null in place of the input", None, ["fields"]),
        ("a list in place of the input", [], ["fields"]),
        ("the input without its counts", edited((["random"], GONE)), ["fields"]),
        ("the input with a note beside its five parts", edited((["note"], "x")), ["fields"]),
        ("the input with a note in place of its counts", edited((["random"], GONE), (["note"], "x")), ["fields"]),
        ("four hits", edited((["hits"], own["hits"][:4])), ["hits"]),
        ("six hits", edited((["hits"], [*own["hits"], ["refunds-faq.md", "Ask support."]])), ["hits"]),
        ("a hit of three parts", edited((["hits", 0], [*own["hits"][0], "x"])), ["hits"]),
        ("a hit whose text is a number", edited((["hits", 0, 1], 10)), ["hits"]),
        ("null in place of a hit", edited((["hits", 2], None)), ["hits"]),
        ("null in place of the hits", edited((["hits"], None)), ["hits"]),
        ("a hit as an object", edited((["hits", 0], {"doc": own["hits"][0][0], "text": own["hits"][0][1]})), ["hits"]),
        ("a document of 22 characters", with_docs([DOCS21[0], "refunds-policy-2026.md", *DOCS21[2:]]), ["documents"]),
        ("a document named with a capital letter", with_docs(["Refunds-eu.md", *docs[1:]]), ["documents"]),
        ("a document named with a space", with_docs([*docs[:4], "cards .md"]), ["documents"]),
        ("a document named from a dot", with_docs([*docs[:2], ".refunds-calendar.md", *docs[3:]]), ["documents"]),
        ("a document named from a dash", with_docs([*docs[:3], "-refunds-us.md", docs[4]]), ["documents"]),
        ("a document with an empty name", with_docs([docs[0], "", *docs[2:]]), ["documents"]),
        ("a document named no such source", with_docs([*docs[:3], "no such source", docs[4]]), ["documents"]),
        ("a document named with a slash", with_docs(["eu/refunds.md", *docs[1:]]), ["documents"]),
        ("two hits from one document", with_docs([*docs[:3], docs[0], docs[4]]), ["distinct"]),
        ("a text with two spaces", text(0, "Refunds in  Europe reach your card within 5 working days."), ["texts"]),
        ("a text with a tab", text(0, "Refunds in\tEurope reach your card within 5 working days."), ["texts"]),
        ("a text with a line break", text(4, "A refund goes to the card\nthat paid."), ["texts"]),
        ("a text with a letter outside ASCII", text(0, "Refunds in Europe reach your card within 5 working days, caf\u00e9 or not."), ["texts"]),
        ("a text with a unit separator between two words", text(1, "A refund\x1fis possible within 30 days of a charge."), ["texts"]),
        ("a text with a space at its end", text(4, "A refund goes to the card that paid. "), ["texts"]),
        ("an empty text", text(3, ""), ["texts"]),
        ("a skipped hit of 100 words", text(1, words_of(100)), ["words"]),
        ("a budget of 100 words", edited((["budget"], 100), (["hits", 1, 1], words_of(99)), (["hits", 3, 1], words_of(90))), ["budget"]),
        ("a budget of 0 words", edited((["budget"], 0)), ["budget"]),
        ("a budget of 31.5 words", edited((["budget"], 31.5)), ["budget"]),
        ("a budget of true", edited((["budget"], True)), ["budget"]),
        ("a budget written as text", edited((["budget"], "32")), ["budget"]),
        ("null in place of the budget", edited((["budget"], None)), ["budget"]),
        ("a budget of 9 words, under the 10 of the first hit", edited((["budget"], 9)), ["first"]),
        ("a budget of 1 word", edited((["budget"], 1)), ["first"]),
        ("a budget of 78 words, which every hit fits", edited((["budget"], 78)), ["every fits"]),
        ("a budget of 77 words, which only the fifth hit does not fit", edited((["budget"], 77)), ["later"]),
        ("a budget of 10 words, which only the first hit fits", edited((["budget"], 10)), ["later"]),
        ("a line of the context of 76 characters", text(2, "Weekends and public holidays do not count as working days for refunding."), ["context"]),
        ("null in place of the answer", answer(None), ["answer"]),
        ("an answer with two spaces", answer("A refund takes 5 working days in Europe [1].  Weekends do not count [2]. It goes to another card [4]."), ["answer"]),
        ("an answer that cites a digit of another script", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [\u0663]. It goes to another card [4]."), ["answer"]),
        ("an empty answer", answer(""), ["answer"]),
        ("an answer of 181 characters", answer("A refund takes 5 working days in Europe [1], where weekends and public holidays do not count [2]. "
                                               "It goes back to the card that paid for it [3], or else to another card, slowly [4]."), ["answer length"]),
        ("a line of the answer of 131 characters", answer("A refund takes 5 working days in Europe [1], and weekends and public holidays do not count as working days for refunds, either [2]. "
                                                          "It goes to the card [3] or another [4]."), ["answer line"]),
        ("an answer on four lines", answer("A refund takes 5 working days in Europe [1]. Weekends and public holidays do not count [2]. "
                                           "It goes back to the card that paid for it [3]. Or else it goes on to another card [4]."), ["answer lines"]),
        ("an answer that cites one number", answer("It goes to another card [4]."), ["citations"]),
        ("an answer that cites five numbers", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [3] [1], or to another card [4]."), ["citations"]),
        ("an answer with no citation", answer("A refund takes 5 working days in Europe."), ["citations"]),
        ("a citation of 0", answer("A refund takes 5 working days in Europe [0]. Weekends do not count [2]. It goes to another card [4]."), ["outside"]),
        ("a citation of 6", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to another card [6]."), ["outside"]),
        ("a citation of 100000000000000000000", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to another card [100000000000000000000]."), ["outside"]),
        ("an answer whose last citation has a passage", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [3]."), ["last"]),
        ("an answer that cites 4 first and 1 last", answer("It goes to another card [4]. Weekends do not count [2]. A refund takes 5 working days in Europe [1]."), ["last"]),
        ("a last citation of 5, whose hit is in the prompt", answer("A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to the card that paid [5]."), ["last opens"]),
        ("a citation that no passage has, before the last", answer("A refund takes 5 working days in Europe [1]. It goes to another card [4]. Weekends do not count [2], really [4]."), ["early"]),
        ("the first citation that shipped wrong opens the third hit", answer("A refund takes 5 working days in Europe [1]. It goes to the card that paid [3], or to another card [4]."), ["first wrong"]),
        ("the only citation that shipped wrong is the last", answer("A refund takes 5 working days in Europe [1], as said before [1]. Or another card [4]."), ["first wrong"]),
        ("a skipped hit of 32 words, as long as the long one", text(3, words_of(32)), ["long"]),
        ("the practice without its sources", edited((["practice", "sources"], GONE)), ["practice"]),
        ("the practice with a note", edited((["practice", "note"], "x")), ["practice"]),
        ("null in place of the practice", edited((["practice"], None)), ["practice"]),
        ("a practice answer with two spaces", practice("See [1, 2]  and [3]."), ["practice answer"]),
        ("null in place of the practice answer", practice(None), ["practice answer"]),
        ("the sources of the practice numbered as the retriever's hits", edited((["practice", "sources"], {"1": docs[0], "2": docs[1], "3": docs[2]})), ["sources"]),
        ("the sources of the practice with a fourth", edited((["practice", "sources", "4"], docs[3])), ["sources"]),
        ("the sources of the practice numbered from 0", edited((["practice", "sources"], {"0": docs[0], "1": docs[2], "2": docs[4]})), ["sources"]),
        ("the sources of the practice as a list", edited((["practice", "sources"], [docs[0], docs[2], docs[4]])), ["sources"]),
        ("the sources of the practice keyed 01", edited((["practice", "sources"], {"01": docs[0], "2": docs[2], "3": docs[4]})), ["sources"]),
        ("the sources of the practice without the third", edited((["practice", "sources", "3"], GONE)), ["sources"]),
        ("a practice that cites 9007199254740992", practice("See [1, 9007199254740992] and [3]."), ["big"]),
        ("a practice answer where the worked example finds nothing", practice("See [1, 2] and [3, 5]."), ["worked"]),
        ("a practice answer where both find the same", practice("See [3] and [5]."), ["only"]),
        ("a line of the practice of 131 characters", practice("See [1, 2, 3, 4, 6, 7, 8, 9, 100] and [5] and [1]."), ["practice line"]),
        ("the counts without empty", edited((["random", "empty"], GONE)), ["counts"]),
        ("the counts with a note", edited((["random", "note"], 1)), ["counts"]),
        ("null in place of the counts", edited((["random"], None)), ["counts"]),
        ("a count of -1", edited((["random", "empty"], -1)), ["counts"]),
        ("a count of 994.5", edited((["random", "prompts"], 994.5)), ["counts"]),
        ("a count of 1,000,000", counts(MOST + 1, MOST + 1, 0, MOST + 1, 0, 0), ["counts"]),
        ("a count of true", edited((["random", "empty"], True)), ["counts"]),
        ("a count written as text", edited((["random", "wrong"], "500")), ["counts"]),
        ("1,001 lists, of 994 prompts and 6 empty", edited((["random", "lists"], 1001)), ["lists"]),
        ("999 lists, of 994 prompts and 6 empty", edited((["random", "lists"], 999)), ["lists"]),
        ("no list made a prompt", counts(6, 0, 0, 0, 0, 6), ["prompts"]),
        ("994 prompts with 993 numbers", edited((["random", "numbers"], 993)), ["numbers"]),
        ("995 prompts with a wrong link, of 994", edited((["random", "withWrong"], 995)), ["with wrong"]),
        ("407 prompts with a wrong link and 406 wrong numbers", edited((["random", "wrong"], 406)), ["wrong links"]),
        ("2,573 of 2,572 numbers wrong", edited((["random", "wrong"], 2573)), ["wrong"]),
        ("1 of 400 numbers wrong, 0.25%, exactly halfway", counts(1, 1, 1, 400, 1, 0), ["percent"]),
        ("73 of 400 numbers wrong, 18.25%", counts(1, 1, 1, 400, 73, 0), ["percent"]),
        ("3 of 400 numbers wrong, 0.75%, exactly halfway", counts(1, 1, 1, 400, 3, 0), ["percent"]),
    ]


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


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked against its hits apart from the trace: the independent walk keeps
        the hits the trace keeps, and the first of them; the first hit skipped is the longest of the five, and a later
        one fits, so it is a passage of another number; the last citation is the only number that no passage has, and
        as shipped it opens a hit that was skipped; the first citation that shipped wrong opens the first hit skipped;
        and the worked example finds only part of what the practice cites."""
        hits = [tuple(hit) for hit in data["hits"]]
        words = [len(text.split()) for _, text in hits]
        taken = greedy(hits, data["budget"])
        self.assertEqual([index for index, hit in enumerate(trace["hits"]) if hit["fits"]], taken, f"{what}: the independent walk keeps the same hits")
        self.assertEqual(taken[0], 0, f"{what}: the first hit fits")
        skip = min(set(range(5)) - set(taken))
        self.assertTrue(all(words[skip] > count for index, count in enumerate(words) if index != skip), f"{what}: the first hit skipped is the longest")
        self.assertTrue(any(index > skip for index in taken), f"{what}: a later hit fits")
        numbers = found_by_pattern(data["answer"])
        self.assertEqual(trace["unknown"], [numbers[-1]], f"{what}: only the last citation has no passage")
        self.assertTrue(all(number <= len(taken) for number in numbers[:-1]) and numbers[-1] > len(taken), what)
        self.assertNotIn(numbers[-1] - 1, taken, f"{what}: as shipped it opens a hit that was skipped")
        first_wrong = next(number for number in numbers if number > len(taken) or taken[number - 1] != number - 1)
        self.assertEqual(first_wrong - 1, skip, f"{what}: the first that shipped wrong opens the first hit skipped")
        found, worked = found_lists_by_pattern(data["practice"]["answer"]), found_by_pattern(data["practice"]["answer"])
        self.assertEqual((trace["practice"]["cited"], trace["practice"]["worked"]), (found, worked), what)
        self.assertTrue(0 < len(worked) < len(found), f"{what}: the worked example finds only part")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): the docs of an API, where a
        budget of 30 words keeps the first, third and fourth hits and skips the second, of 28 words, and the leave
        policy of a company, where a budget of 34 words keeps the first, second and fourth and skips the third, of 26.
        Each trace (alternate-traces.json) is what the real functions give; the packing is the independent walk's;
        the counts of what shipped on random result lists are drawn again with their seeds; and the captions say
        what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "hits.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own hits are traced as before")
        for data in [own, *inputs]:
            self.assertEqual(limits_broken(data), [])
        self.assertEqual([data["random"] for data in inputs], [shipped_on_random_packs(seed, runs) for seed, runs in FURTHER_RANDOM],
                         "the counts on the random result lists, drawn again")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.claims_hold(data, trace, data["hits"][0][0])
            _, sources = numbered_context(pack([tuple(hit) for hit in data["hits"]], data["budget"]))
            self.assertEqual(data["practice"]["sources"], {str(number): doc for number, doc in sources.items()}, "the practice's list is the list of the prompt")
        self.assertEqual([("".join("F" if hit["fits"] else "S" for hit in trace["hits"]), trace["used"], [entry["same"] for entry in trace["citations"]], trace["unknown"], trace["random"])
                          for trace in traces],
                         [("FSFFS", 26, [True, False, False, False], [5], {"lists": 2000, "prompts": 1990, "withWrong": 780, "numbers": 5181, "wrong": 968, "empty": 10, "percent": "18.7"}),
                          ("FFSFS", 29, [True, True, False, False], [5], {"lists": 500, "prompts": 500, "withWrong": 204, "numbers": 1280, "wrong": 254, "empty": 0, "percent": "19.8"})])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[1][2], "Take each hit if it still fits. The second one has 32 words and does not fit beside the first, so it is skipped. "
                                                            "The third fits, the fourth does not, and the fifth fits: 28 words in all.", "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (123, 123))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 29)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # A budget and counts written 32.0 and 1000.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(drawn["the lesson's hits with the budget and the counts written 32.0, 1000.0, 994.0, 407.0, 2572.0, 500.0 and 6.0"]), derive_trace())
        # Where the two languages part, the limits refuse the input in both. Python reads a digit of another script,
        # keeps a number of any size, looks a citation of 0 up at the last hit, splits at a unit separator, writes -0.0
        # with its sign, and rounds halfway to the even digit; JavaScript's test reads only 0 to 9, its numbers keep 15
        # to 17 digits, it has no hit before the first, its \s is no unit separator, it writes -0 as 0, and it rounds up.
        self.assertEqual((cited("[\u0663]"), cited("[100000000000000000000]"), shipped_link(0, HITS)), ([3], [100000000000000000000], "cards.md"))
        self.assertEqual(("A refund\x1fis possible.".split(), f"{-0.0:.1f}", f"{0.25:.1f}", f"{100 * 73 / 400:.1f}"), (["A", "refund", "is", "possible."], "-0.0", "0.2", "18.2"))
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(normalized(data), derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an
        input the other limits let through. The caption of the practice, which says every number the line of the
        practice holds, is the fastest: that line holds at most 130 characters, 36 of them numbers and the commas
        between them, so the caption holds at most 186 characters, read at 46.5 a second. The others say numbers of
        one or two digits, documents of at most 21 characters, and counts of at most six digits: with every name at
        its longest, none is read at more than 41.2 characters a second."""
        cases = {name: data for name, data, _ in limit_cases()}
        widest = captions_of(derive_trace(cases["every name and line at its longest"]))
        paces = {kind: len(caption) / seconds for kind, seconds, caption in widest}
        self.assertEqual(max(paces, key=paces.get), "practice")
        self.assertEqual(round(paces["practice"], 2), 46.25)
        self.assertLessEqual(max(pace for kind, pace in paces.items() if kind != "practice"), 41.2)
        self.assertEqual(len(practice_line(derive_trace(cases["every name and line at its longest"])["practice"])), WIDE)
        for data in cases.values():
            if not limits_broken(data):
                self.assertLess(max(len(caption) / seconds for _, seconds, caption in captions_of(derive_trace(data))), 50)


if __name__ == "__main__":
    unittest.main()
