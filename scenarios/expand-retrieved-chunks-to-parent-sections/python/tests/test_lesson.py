"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the sections and their order
are compared with an independent grouping of the hits (lesson_support.py).
The seeded property checks and the measurement of what shipped live beside
this file in test_measurements.py."""
import copy
import json
import math
import re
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


def lesson_input():
    return {"sections": SECTIONS, "question": QUESTION, "answer": ANSWER, "hits": [list(hit) for hit in HITS], "k": TOP_K}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the k best
    hits with their sentences, what shipped sent, the sections in the order
    of their best hit with the ranks that point at them, the words and the
    steps held each way, and the practice answer's order with its totals.
    The animation's JavaScript port must reproduce this exactly. With no help
    center it is the lesson's own; the further inputs pass theirs."""
    data = data or lesson_input()
    sections, answer, k = data["sections"], data["answer"], data["k"]
    hits_in = [tuple(hit) for hit in data["hits"]]
    hits = best_hits(hits_in, k)
    shipped = sentences_only(hits_in, sections, k)
    context = whole_sections(hits_in, sections, k)
    totals = {}
    for name, _, score in hits:
        totals[name] = totals.get(name, 0.0) + score
    return {
        "question": data["question"], "answer": answer, "steps": len(sections[answer]), "k": k,
        "hits": [{"rank": rank, "section": name, "index": index, "score": f"{score:.2f}"} for rank, (name, index, score) in enumerate(hits, start=1)],
        "shipped": {"sentences": len(shipped), "words": measure(shipped, sections, answer)[0], "held": measure(shipped, sections, answer)[1]},
        "sections": [{"section": name, "ranks": ranks, "sentences": len(sections[name])} for name, ranks in parent_sections(hits_in, k).items()],
        "whole": {"sentences": len(context), "words": measure(context, sections, answer)[0], "held": measure(context, sections, answer)[1]},
        "practice": [{"section": name, "total": f"{totals[name]:.2f}"} for name in practice_answer.sections_by_total(hits_in, k)],
    }


DURATIONS = [4.0, 4.6, 4.4, 4.8, 4.4, 4.6]   # the model's seconds for its six steps, in order


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def listed_groups(values):
    return values[0] if len(values) == 1 else f"{'; '.join(values[:-1])}; and {values[-1]}"


def captions(trace, data):
    """The six captions, written as the model's buildTimeline writes them."""
    hits, shipped, whole, practice, steps = trace["hits"], trace["shipped"], trace["whole"], trace["practice"], trace["steps"]
    names = list(data["sections"])
    sent = {hit["index"] for hit in hits if hit["section"] == trace["answer"]}
    missing = [index + 1 for index in range(steps) if index not in sent]
    by_section = [f"{listed([hits[rank - 1]['score'] for rank in entry['ranks']])} in {entry['section']}" for entry in trace["sections"]]
    origin = [f"{entry['section']} from {'hits' if len(entry['ranks']) > 1 else 'hit'} {listed(entry['ranks'])}" for entry in trace["sections"]]
    one = len(missing) == 1
    return [
        f"A help center of {len(names)} sections, indexed sentence by sentence: {sum(len(data['sections'][name]) for name in names)} small chunks. The question is: {trace['question']} The whole answer is the {trace['answer']} section, {steps} steps.",
        f"The retriever's {trace['k']} best hits, by score: {listed_groups(by_section)}. Each hit is one sentence.",
        f"What shipped sent those {shipped['sentences']} sentences alone: {shipped['words']} words, with {shipped['held']} of the {steps} steps of the answer. {'Step' if one else 'Steps'} {listed(missing)} {'is' if one else 'are'} missing.",
        f"Now look up the section of each hit, and keep every section once, in the order of its best hit: {listed_groups(origin)}.",
        f"Send those sections whole: {whole['sentences']} sentences, {whole['words']} words, with {whole['held']} of the {steps} steps of the answer. The price is {whole['words'] / shipped['words']:.1f} times the words.",
        f"Practice variation: order the sections by the total score of their hits. Then {practice[0]['section']}, with {practice[0]['total']}, comes before {practice[1]['section']}, with {practice[1]['total']}.",
    ]


# As the model's limits: TOP, HEAD, ROW and GAP lay out the help center, which must end by ROWS_END.
TOP, HEAD, ROW, GAP, ROWS_END, MAX_WORDS, MAX_TOTAL = 92, 20, 19, 12, 410, 96, 1.75
NAME = re.compile(r"[a-z]+(-[a-z]+)*")
SENTENCE = re.compile(r"[\x21-\x7e]+( [\x21-\x7e]+)*")
QUESTION_FORM = re.compile(r"[A-Z][\x20-\x7e]*\?")


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def is_whole(value):
    return isinstance(value, int) and not isinstance(value, bool)


def limits_broken(data):
    """Every limit the model's refuseInput() and refuse() name for a help center, in the model's order; [] if it fits.
    An input the real functions cannot run on returns its keys before they run."""
    keys = []
    sections = data.get("sections")
    if not isinstance(sections, dict) or not 2 <= len(sections) <= 4:
        return ["section count"]
    if any(len(name) > 16 or not NAME.fullmatch(name) for name in sections):
        keys.append("section names")
    rows = list(sections.values())
    if any(not isinstance(row, list) or not row or any(not isinstance(text, str) or len(text) > 64 or not SENTENCE.fullmatch(text) for text in row) for row in rows):
        return keys + ["sentences"]
    every = [text for row in rows for text in row]
    if len(set(every)) != len(every):
        keys.append("repeated sentence")
    if TOP + len(rows) * HEAD + len(every) * ROW + (len(rows) - 1) * GAP > ROWS_END:
        keys.append("rows")
    question = data.get("question")
    if not isinstance(question, str) or len(question) > 60 or not QUESTION_FORM.fullmatch(question):
        keys.append("question")
    answer = data.get("answer")
    if not isinstance(answer, str) or answer not in sections:
        return keys + ["answer"]
    if not 2 <= len(sections[answer]) <= 4:
        keys.append("steps")
    k = data.get("k")
    if not is_whole(k) or not 3 <= k <= 4:
        return keys + ["k"]
    hits = data.get("hits")
    if not isinstance(hits, list) or len(hits) < k or not all(
            isinstance(hit, list) and len(hit) == 3 and isinstance(hit[0], str) and hit[0] in sections
            and is_whole(hit[1]) and 0 <= hit[1] < len(sections[hit[0]]) for hit in hits):
        return keys + ["hits"]
    if any(not is_number(hit[2]) or round(hit[2] * 100) / 100 != hit[2] or not 0.01 <= hit[2] <= 0.99 for hit in hits):
        return keys + ["scores"]
    if len({(hit[0], hit[1]) for hit in hits}) != len(hits):
        keys.append("repeated hit")
    if len({hit[2] for hit in hits}) != len(hits):
        keys.append("equal scores")
    if keys:
        return keys
    trace = derive_trace(data)
    steps, shipped, whole, practice = trace["steps"], trace["shipped"], trace["whole"], trace["practice"]
    if shipped["held"] >= steps:
        keys.append("nothing missing")
    if whole["held"] < steps:
        keys.append("answer not sent")
    if whole["words"] > MAX_WORDS:
        keys.append("words")
    if (whole["words"] * 20) % shipped["words"] == 0 and (whole["words"] * 10) % shipped["words"] != 0:
        keys.append("price tie")
    order = [entry["section"] for entry in trace["sections"]]
    if len(practice) < 2 or order.index(practice[1]["section"]) > order.index(practice[0]["section"]):
        keys.append("practice news")
    elif practice[0]["total"] == practice[1]["total"]:
        keys.append("practice tie")
    if any(float(entry["total"]) > MAX_TOTAL for entry in practice):
        keys.append("totals")
    return keys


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


    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further help centers: each stored trace is what the real functions
        give, the sections and their order agree with an independent grouping, and every caption is pinned."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        for data, stored in zip(inputs, traces):
            self.assertEqual(stored, derive_trace(data))
            self.assertEqual(limits_broken(data), [])
            sections, answer, k = data["sections"], data["answer"], data["k"]
            hits = [tuple(hit) for hit in data["hits"]]
            self.assertEqual([(entry["section"], entry["ranks"]) for entry in stored["sections"]], grouped(hits, k))
            self.assertEqual([entry["section"] for entry in stored["practice"]], by_total(hits, k))
            shipped = [sections[hit["section"]][hit["index"]] for hit in stored["hits"]]
            context = [text for entry in stored["sections"] for text in sections[entry["section"]]]
            for side, sent in (("shipped", shipped), ("whole", context)):
                self.assertEqual(stored[side]["sentences"], len(sent))
                self.assertEqual(stored[side]["words"], sum(len(text.split(" ")) for text in sent))
                self.assertEqual(stored[side]["held"], len(set(sections[answer]) & set(sent)))
            self.assertEqual(len(context), len(set(context)), "no sentence is sent twice")
            self.assertTrue(set(shipped) <= set(context), "every hit is still in the context")
        self.assertEqual([[name for name in data["sections"] if name not in [entry["section"] for entry in trace["sections"]]] for data, trace in zip(inputs, traces)],
                         [["returns", "gift-cards"], ["notifications"]], "sections that are never sent")
        self.assertEqual([captions(trace, data) for data, trace in zip(inputs, traces)], [
            ["A help center of 4 sections, indexed sentence by sentence: 10 small chunks. The question is: How do I track my order? The whole answer is the track-order section, 3 steps.",
             "The retriever's 3 best hits, by score: 0.81 in delivery-times; and 0.79 and 0.72 in track-order. Each hit is one sentence.",
             "What shipped sent those 3 sentences alone: 23 words, with 2 of the 3 steps of the answer. Step 1 is missing.",
             "Now look up the section of each hit, and keep every section once, in the order of its best hit: delivery-times from hit 1; and track-order from hits 2 and 3.",
             "Send those sections whole: 5 sentences, 36 words, with 3 of the 3 steps of the answer. The price is 1.6 times the words.",
             "Practice variation: order the sections by the total score of their hits. Then track-order, with 1.51, comes before delivery-times, with 0.81."],
            ["A help center of 4 sections, indexed sentence by sentence: 10 small chunks. The question is: How do I add someone to a channel? The whole answer is the add-members section, 4 steps.",
             "The retriever's 4 best hits, by score: 0.86 in channel-roles; 0.80 in create-channel; and 0.77 and 0.69 in add-members. Each hit is one sentence.",
             "What shipped sent those 4 sentences alone: 25 words, with 2 of the 4 steps of the answer. Steps 1 and 4 are missing.",
             "Now look up the section of each hit, and keep every section once, in the order of its best hit: channel-roles from hit 1; create-channel from hit 2; and add-members from hits 3 and 4.",
             "Send those sections whole: 8 sentences, 52 words, with 4 of the 4 steps of the answer. The price is 2.1 times the words.",
             "Practice variation: order the sections by the total score of their hits. Then add-members, with 1.46, comes before channel-roles, with 0.86."],
        ])
        self.assertEqual(captions(derive_trace(), lesson_input())[2], "What shipped sent those 4 sentences alone: 36 words, with 2 of the 4 steps of the answer. Steps 2 and 3 are missing.")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """limits_broken mirrors the model's refuseInput() and refuse() and names every limit a help center breaks, in
        the model's order; each limit sits beside a help center that fits at its edge. The model's test holds the same
        cases."""
        own = lesson_input()
        second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

        def changed(data, edit):
            out = copy.deepcopy(data)
            edit(out)
            return out

        def updated(data, **fields):
            return changed(data, lambda out: out.update(copy.deepcopy(fields)))

        def renamed(data, old, new):
            def edit(out):
                out["sections"] = {(new if name == old else name): rows for name, rows in out["sections"].items()}
                out["hits"] = [[new if hit[0] == old else hit[0], hit[1], hit[2]] for hit in out["hits"]]
                if out["answer"] == old:
                    out["answer"] = new
            return changed(data, edit)

        def sentence(data, name, index, text):
            return changed(data, lambda out: out["sections"][name].__setitem__(index, text))

        def more(data, name, texts):
            return changed(data, lambda out: out["sections"][name].extend(texts))

        def scored(data, scores):
            return changed(data, lambda out: out.update(hits=[[hit[0], hit[1], score] for hit, score in zip(out["hits"], scores)]))

        two = {"sections": {"track-order": list(second["sections"]["track-order"]), "delivery-times": list(second["sections"]["delivery-times"])},
               "question": second["question"], "answer": "track-order",
               "hits": [["track-order", 2, 0.72], ["delivery-times", 1, 0.81], ["track-order", 1, 0.79], ["track-order", 0, 0.58]], "k": 3}
        fives = ["Orders ship on weekdays only.", "Rural areas can take longer.", "Holidays add a day more.", "Heavy boxes travel by freight.",
                 "We email when it leaves.", "Signatures are needed for jewelry.", "Lockers hold parcels for days.", "Couriers try three times each.",
                 "Weekend delivery costs a little.", "Some islands need extra days."]
        eights = ["Orders placed by noon ship the same day.", "Orders placed after noon ship the next day.", "Holidays can add a day or two now.",
                  "Heavy boxes travel by freight and take longer.", "Couriers try three times before it goes back.",
                  "Weekend delivery costs a little more than usual.", "Some islands need two or three extra days."]
        self.assertEqual(({len(text.split()) for text in fives}, {len(text.split()) for text in eights}), ({5}, {8}))
        sixty_four = "Gift cards never expire, and what is left on a card stays there."
        sixty_five = "Gift cards never expire, and what's left on a card stays with it."
        question_60 = "How do I follow my order on its way here from the warehouse?"
        self.assertEqual((len(sixty_four), len(sixty_five), len(question_60)), (64, 65, 60))
        gift = updated(second, answer="gift-cards", question="How do I check a gift card balance?",
                       hits=[["gift-cards", 1, 0.88], ["track-order", 1, 0.79], ["track-order", 2, 0.72], ["returns", 0, 0.64]])
        twenty = sentence(two, "track-order", 2, "Turn on alerts for updates.")
        cases = [
            (["section count"], "one section", updated(two, sections={"track-order": two["sections"]["track-order"]})),
            ([], "two sections", two),
            ([], "four sections, two of them never hit", second),
            (["section count"], "five sections", changed(third, lambda out: out["sections"].update(billing=["Pay by card under Billing."]))),
            ([], "a name of sixteen letters", renamed(second, "delivery-times", "delivery-windows")),
            (["section names"], "a name of seventeen letters", renamed(second, "delivery-times", "delivery-schedule")),
            (["section names"], "a name with a capital", renamed(second, "returns", "Returns")),
            (["section names"], "a name with an underscore", renamed(second, "gift-cards", "gift_cards")),
            (["section names"], "a name that ends in a hyphen", renamed(second, "gift-cards", "gift-")),
            ([], "a sentence of 64 characters", sentence(second, "gift-cards", 0, sixty_four)),
            (["sentences"], "a sentence of 65 characters", sentence(second, "gift-cards", 0, sixty_five)),
            (["sentences"], "a section of no sentences", changed(second, lambda out: out["sections"].update({"gift-cards": []}))),
            (["sentences"], "two spaces between words", sentence(second, "gift-cards", 0, "Gift cards  never expire.")),
            (["sentences"], "a letter outside printable ASCII", sentence(second, "gift-cards", 0, "Gift cards never expire, caf\u00e9 or not.")),
            (["repeated sentence"], "a sentence in two sections", sentence(second, "gift-cards", 1, "Select Track to see where it is.")),
            ([], "two sections of fourteen sentences, ending at 410 px", more(two, "delivery-times", fives[:9])),
            (["rows"], "two sections of fifteen sentences, ending at 429 px", more(two, "delivery-times", fives[:10])),
            (["rows"], "four sections of eleven sentences, ending at 417 px", more(third, "notifications", ["Snooze alerts for an hour."])),
            ([], "a question of 60 characters", updated(second, question=question_60)),
            (["question"], "a question of 61 characters", updated(second, question=question_60[:-1] + "s?")),
            (["question"], "a question without its question mark", updated(second, question="How do I track my order")),
            (["question"], "a question in small letters", updated(second, question="how do I track my order?")),
            (["answer"], "an answer that is not a section", updated(second, answer="tracking")),
            ([], "an answer of two steps", gift),
            (["steps"], "an answer of one step", updated(two, sections={"track-order": two["sections"]["track-order"], "delivery-times": ["Express orders placed by noon ship that day."]},
                                                        answer="delivery-times", hits=[["track-order", 2, 0.72], ["delivery-times", 0, 0.81], ["track-order", 1, 0.79]])),
            (["steps"], "an answer of five steps", more(two, "track-order", ["Choose Details to see each scan.", "Ask the courier if it stops moving."])),
            (["k"], "k = 2", updated(second, k=2)),
            (["k"], "k = 5", updated(third, k=5)),
            ([], "as many hits as k", updated(second, hits=[["track-order", 2, 0.72], ["delivery-times", 1, 0.81], ["track-order", 1, 0.79]])),
            (["hits"], "fewer hits than k", updated(second, hits=[["track-order", 2, 0.72], ["delivery-times", 1, 0.81]])),
            (["hits"], "a hit on a section that is not there", changed(second, lambda out: out["hits"].append(["shipping", 0, 0.2]))),
            (["hits"], "a hit past the last sentence of its section", changed(second, lambda out: out["hits"].append(["gift-cards", 2, 0.2]))),
            ([], "scores of 0.99 and 0.01", scored(second, [0.4, 0.5, 0.99, 0.01, 0.98, 0.3])),
            (["scores"], "a score of three decimals", scored(second, [0.64, 0.72, 0.815, 0.31, 0.79, 0.58])),
            (["scores"], "a score of 1", scored(second, [0.64, 0.72, 1.0, 0.31, 0.79, 0.58])),
            (["scores"], "a score of 0", scored(second, [0.64, 0.72, 0.81, 0, 0.79, 0.58])),
            (["scores"], "a score given as text", scored(second, [0.64, 0.72, "0.81", 0.31, 0.79, 0.58])),
            (["repeated hit"], "a sentence hit twice", changed(second, lambda out: out["hits"].append(["track-order", 1, 0.2]))),
            (["equal scores"], "two hits that score the same", scored(second, [0.58, 0.72, 0.81, 0.31, 0.79, 0.58])),
            (["nothing missing"], "what shipped holds both steps of the answer", updated(gift, hits=[["track-order", 1, 0.9], ["gift-cards", 0, 0.8], ["gift-cards", 1, 0.7], ["returns", 0, 0.64]])),
            (["answer not sent"], "an answer whose section is never hit", updated(second, answer="returns", question="How do I return an order?")),
            ([], "whole sections of 96 words", more(two, "delivery-times", eights + ["Tracking updates every hour."])),
            (["words"], "whole sections of 97 words", more(two, "delivery-times", eights + ["Tracking updates every single hour."])),
            ([], "a price of 44 words over 20, 2.2", more(twenty, "delivery-times", ["Rural areas can take one more day.", "Tracking updates every hour."])),
            (["price tie"], "a price of 45 words over 20, 2.25, halfway", more(twenty, "delivery-times", ["Rural areas can take one more day.", fives[0]])),
            (["practice news"], "the best hits all on the answer", scored(updated(third, k=3), [0.58, 0.3, 0.1, 0.6, 0.2, 0.55, 0.25])),
            (["practice news"], "the first by total, first by its best hit too", scored(own, [0.78, 0.52, 0.83, 0.41, 0.74, 0.80])),
            (["practice tie"], "totals of 0.2 + 0.1 and 0.3, both written 0.30", scored(two, [0.1, 0.3, 0.2, 0.05])),
            ([], "a total of 1.75", scored(two, [0.86, 0.9, 0.89, 0.58])),
            (["totals"], "a total of 1.76", scored(two, [0.87, 0.9, 0.89, 0.58])),
        ]
        for keys, label, data in cases:
            with self.subTest(label):
                self.assertEqual(limits_broken(data), keys)
        fitting = [(label, data) for keys, label, data in cases if not keys]
        self.assertEqual((len(cases), len(fitting)), (50, 12))
        speeds = {label: max(len(caption) / seconds for caption, seconds in zip(captions(derive_trace(data), data), DURATIONS)) for label, data in fitting}
        self.assertLessEqual(max(speeds.values()), 60)
        self.assertEqual(max(speeds, key=speeds.get), "a question of 60 characters")
        # What the edges stand on: Python writes 45 words over 20 as 2.2 where JavaScript's toFixed writes 2.3, and 0.2 +
        # 0.1 adds up to more than 0.3 while both are written 0.30.
        self.assertEqual((f"{45 / 20:.1f}", f"{44 / 20:.1f}"), ("2.2", "2.2"))
        self.assertTrue(0.2 + 0.1 > 0.3 and f"{0.2 + 0.1:.2f}" == f"{0.3:.2f}" == "0.30")
        tie = next(data for _, label, data in cases if label.startswith("totals of 0.2 + 0.1"))
        self.assertEqual(derive_trace(tie)["practice"], [{"section": "track-order", "total": "0.30"}, {"section": "delivery-times", "total": "0.30"}])


if __name__ == "__main__":
    unittest.main()
