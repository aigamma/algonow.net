"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the eight pages of the lesson and on small inputs made for one
purpose each. The same functions on 240 seeded chunks and 120 questions are
measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import DONE, derive_trace
from one_model import practice_answer, starter
from one_model.solution import DIMS, EDITED, MODELS, NOW, PAGES, QUESTIONS, as_built, as_shipped, by_the_rule, cosine, embed, embedded_again, ranked

INDEX = as_built(PAGES, EDITED)
WHOLE, AGAIN = embedded_again(INDEX, NOW)
NAMES = [name for name, text in PAGES]


def places(text, model):
    """The places of a vector that are not zero, with what stands there."""
    vector = embed(text, model)
    return [(place, vector[place]) for place in range(len(vector)) if vector[place]]


def place_of(ranking, page):
    return [name for score, name in ranking].index(page) + 1


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_pages_and_two_were_edited_after_the_move(self):
        self.assertEqual([DIMS, MODELS, NOW, NAMES, EDITED, [page for question, page in QUESTIONS], all(text == text.lower() and "." not in text for name, text in PAGES)],
                         [256, {"old": 31, "new": 37}, "new", ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"], ["p4", "p7"], ["p1", "p2", "p4", "p7", "p5"], True],
                         "three questions are about pages that still have a vector of the old model, and two about pages that were edited")

    def test_the_python_constructs_do_what_the_page_says(self):
        with self.assertRaises(ValueError):
            list(zip([1.0, 2.0], [1.0], strict=True))
        scored = [(-0.5, "p2"), (-0.9, "p7"), (-0.5, "p1"), (-0.0, "p3")]
        scored.sort()
        total = 0
        for letter in "ab":
            total = total * 31 + ord(letter)
        self.assertEqual([[0.0] * 3, total, ord("a"), total % 256, scored, -(-0.0) == 0.0, {"name": "p1", "model": "old"}["model"], f"{0.129099:.2f}", f"{'p1 old':<9}|"],
                         [[0.0, 0.0, 0.0], 3105, 97, 33, [(-0.9, "p7"), (-0.5, "p1"), (-0.5, "p2"), (-0.0, "p3")], True, "old", "0.13", "p1 old   |"],
                         "pairs sort by their first part and then by their second, so a minus sign in front puts the highest match first and, of two equal ones, the first name")

    def test_embed_gives_a_word_one_place_and_the_two_models_different_places(self):
        self.assertEqual([places("password", "old"), places("password", "new"), places("the the page", "old"), places("the the page", "new"), places("a", "old"), places("a", "new"), places("", "old"), len(embed("a b", "old")), len(embed("a b", "new")),
                          sum(embed(PAGES[0][1], "old")), len(PAGES[0][1].split()), embed("the page", "old") == embed("page the", "old")],
                         [[(155, 1.0)], [(251, 1.0)], [(113, 2.0), (143, 1.0)], [(177, 1.0), (193, 2.0)], [(97, 1.0)], [(97, 1.0)], [], 256, 256, 15.0, 15, True],
                         "password stands at place 155 under the old model and at 251 under the new one; both vectors have 256 places, so nothing stops a comparison; only a word of one letter has the same place under both")

    def test_cosine_is_one_for_the_same_direction_and_zero_for_nothing_in_common(self):
        self.assertEqual([round(cosine([1.0, 2.0, 0.0], [2.0, 4.0, 0.0]), 6), round(cosine([1.0, 0.0], [1.0, 1.0]), 6), cosine([1.0, 0.0], [0.0, 1.0]), cosine([0.0, 0.0], [1.0, 1.0]), cosine([], []),
                          round(cosine(embed(PAGES[0][1], "old"), embed(PAGES[0][1], "old")), 6), round(cosine(embed(PAGES[0][1], "old"), embed(PAGES[0][1], "new")), 6)], [1.0, 0.707107, 0.0, 0.0, 0.0, 1.0, 0.058824],
                         "the same text under two models gives two vectors with almost nothing in common: 0.06, where it is 1 under one model")
        with self.assertRaises(ValueError):
            cosine([1.0, 2.0], [1.0])

    def test_as_built_leaves_two_models_in_one_index(self):
        self.assertEqual([[record["model"] for record in INDEX], [record["name"] for record in INDEX], INDEX[0]["vector"] == embed(PAGES[0][1], "old"), INDEX[3]["vector"] == embed(PAGES[3][1], "new"), INDEX[3]["text"], as_built([], EDITED),
                          [record["model"] for record in as_built(PAGES, [])].count("old")],
                         [["old", "old", "old", "new", "old", "old", "new", "old"], NAMES, True, True, "export your data as a file from the settings page", [], 8])

    def test_ranked_puts_the_best_match_first(self):
        got = ranked(WHOLE, QUESTIONS[0][0], NOW)
        self.assertEqual([[name for score, name in got], round(got[0][0], 6), [score for score, name in got[1:]], ranked([], "reset", NOW), [name for score, name in ranked(WHOLE, "zz", NOW)] == NAMES],
                         [NAMES, 0.19803, [0.0] * 7, [], True], "the page about the password first, and the seven pages with nothing in common after it in the order of their names")

    def test_as_shipped_a_page_with_an_old_vector_scores_like_noise(self):
        got = [as_shipped(INDEX, question) for question, page in QUESTIONS]
        self.assertEqual([[ranking[0][1] for ranking in got], [place_of(ranking, page) for ranking, (question, page) in zip(got, QUESTIONS)], [(name, round(score, 4)) for score, name in got[0][:5]], [round(ranking[0][0], 2) for ranking in got]],
                         [["p5", "p1", "p4", "p7", "p4"], [5, 2, 1, 1, 5], [("p5", 0.1291), ("p2", 0.1231), ("p8", 0.1179), ("p3", 0.1132), ("p1", 0.099)], [0.13, 0.22, 0.26, 0.65, 0.12]],
                         "the questions about the two edited pages find them; for the other three the right page stands at place 5, 2, and 5, behind pages that only happen to share a place")

    def test_by_the_rule_refuses_an_index_of_two_models(self):
        said = []
        for index, model in ((INDEX, "new"), (INDEX, "old"), (WHOLE, "old"), (as_built(PAGES, []), "new"), (as_built(PAGES, ["p4"]), "old")):
            try:
                by_the_rule(index, QUESTIONS[0][0], model)
                said.append(None)
            except ValueError as problem:
                said.append(str(problem))
        self.assertEqual(said, ["6 of 8 chunks have no vector of the model new", "2 of 8 chunks have no vector of the model old", "8 of 8 chunks have no vector of the model old", "8 of 8 chunks have no vector of the model new",
                                "1 of 8 chunks have no vector of the model old"],
                         "one chunk of another model is enough, and the message says how many there are")
        self.assertEqual([by_the_rule(WHOLE, QUESTIONS[0][0], NOW) == ranked(WHOLE, QUESTIONS[0][0], NOW), by_the_rule([], "reset", NOW)], [True, []])

    def test_with_one_model_every_question_finds_its_page(self):
        got = [by_the_rule(WHOLE, question, NOW) for question, page in QUESTIONS]
        old = as_built(PAGES, [])
        self.assertEqual([[ranking[0][1] for ranking in got], [round(ranking[0][0], 2) for ranking in got], [by_the_rule(old, question, "old")[0][1] for question, page in QUESTIONS], [ranked(old, question, "new")[0][1] for question, page in QUESTIONS]],
                         [["p1", "p2", "p4", "p7", "p5"], [0.2, 0.54, 0.26, 0.65, 0.6], ["p1", "p2", "p4", "p7", "p5"], ["p4", "p1", "p4", "p1", "p1"]],
                         "5 of 5 with every page under the new model, and 5 of 5 with pages and questions under the old one; it is the mix that fails, and neither model")

    def test_embedded_again_gives_every_chunk_a_vector_of_one_model(self):
        self.assertEqual([AGAIN, [record["model"] for record in WHOLE], [record["name"] for record in WHOLE], WHOLE[3] is INDEX[3], WHOLE[0]["vector"] == embed(PAGES[0][1], "new"), embedded_again(WHOLE, NOW)[1], embedded_again(INDEX, "old")[1], embedded_again([], NOW)],
                         [6, ["new"] * 8, NAMES, True, True, 0, 2, ([], 0)], "six pages are embedded again from their text, the two that were edited are kept as they are, and no page is lost")

    def test_inputs_are_not_modified(self):
        pages, edited, before = list(PAGES), list(EDITED), json.dumps(INDEX)
        as_shipped(INDEX, QUESTIONS[0][0])
        embedded_again(INDEX, NOW)
        ranked(INDEX, QUESTIONS[1][0], "old")
        self.assertEqual([PAGES, EDITED, json.dumps(INDEX)], [pages, edited, before])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its current replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def current(index, order):")
        end = source.index("def search(index, question, order):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: part of the way through a change the search stays with the old model; got new\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        part = starter.built(starter.PAGES, DONE)
        self.assertEqual([starter.current(part, starter.ORDER), starter.found(part, starter.ORDER), len(starter.search(part, "reset password", starter.ORDER)[0]), [sorted(record["vectors"]) for record in part][:2], starter.ORDER],
                         ["new", (3, "new"), 3, [["new", "old"], ["old"]], ["old", "new"]],
                         "as shipped the search moves to the new model as soon as one page has a new vector: only 3 of 8 pages can be found, and 3 of 5 questions find their page")

    def test_starter_check_catches_a_version_that_takes_the_oldest_model_that_is_whole(self):
        body = self.ANSWER.replace("        if whole:\n            chosen = model\n    return chosen", "        if whole:\n            return model\n    return None")
        self.assertEqual(self.first_line_of(body), "NOT OK: when every page has a new vector the search moves to the new model; got old", "a search that never leaves the old model has not changed models at all")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def current(index, order):
    chosen = None
    for model in order:
        have = 0
        for record in index:
            if model in record["vectors"]:
                have += 1
        if have == len(index):
            chosen = model
    return chosen'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_moves_to_a_new_model_only_when_every_page_has_its_vector(self):
        module = practice_answer
        got = [module.current(module.built(module.PAGES, NAMES[:count]), module.ORDER) for count in (0, 1, 7, 8)]
        lone = [{"name": "p9", "text": "a new page", "vectors": {"new": module.embed("a new page", "new")}}]
        mixed = module.built(module.PAGES, DONE) + lone
        self.assertEqual([got, module.found(module.built(module.PAGES, DONE), module.ORDER), module.found(module.built(module.PAGES, NAMES), module.ORDER), module.current(lone, module.ORDER), module.current(mixed, module.ORDER), module.current(mixed, ["new", "old"]),
                          module.current(module.built(module.PAGES, DONE), ["new", "old"]), module.current(module.built(module.PAGES, NAMES), ["new", "old"])],
                         [["old", "old", "old", "new"], (5, "old"), (5, "new"), "new", None, None, "old", "old"],
                         "7 pages of 8 are not every page; and a page that was added with a new vector alone leaves no model that covers every page")
        with self.assertRaises(ValueError):
            module.search(mixed, "reset password", module.ORDER)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def current(index, order):"))
        self.assertEqual(segment(answer, "def search(index, question, order):"), segment(source, "def search(index, question, order):"))
        self.assertEqual(segment(source, "def embed(text, model):", "def built(pages, done):"), segment(text, "def embed(text, model):", "def as_built(pages, edited):"), "the practice file has the two stand-in models and the cosine of the worked example")
        self.assertEqual([starter.PAGES, starter.QUESTIONS, starter.MODELS, starter.DIMS, starter.DONE, practice_answer.DONE], [PAGES, QUESTIONS, MODELS, DIMS, ["p1", "p4", "p7"], ["p1", "p4", "p7"]])
        self.assertIn("            if model in record[\"vectors\"]:\n                chosen = model\n", source, "as shipped a model is chosen when any page has a vector of it")


class AnimationFixtures(unittest.TestCase):
    def test_pages_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "pages.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"dims": DIMS, "models": MODELS, "now": NOW, "pages": [list(page) for page in PAGES], "edited": EDITED, "questions": [list(question) for question in QUESTIONS], "practice": {"order": starter.ORDER, "done": DONE}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["pages"][3], trace["found"], trace["refusal"], trace["again"], trace["same"], [row["shipped"][0] for row in trace["questions"]][:2], [row["ruled"][0][0] for row in trace["questions"]], trace["practice"]["shipped"], trace["practice"]["answer"]],
                         [["p4", "new"], {"shipped": 2, "ruled": 5}, "6 of 8 chunks have no vector of the model new", 6, 0.058824, [["p5", 0.129099], ["p1", 0.21693]], ["p1", "p2", "p4", "p7", "p5"],
                          {"part": {"model": "new", "found": 3}, "whole": {"model": "new", "found": 5}}, {"part": {"model": "old", "found": 5}, "whole": {"model": "new", "found": 5}}])


if __name__ == "__main__":
    unittest.main()
