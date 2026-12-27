"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the documents of the lesson and on small inputs made for one
purpose each. The same functions on a seeded collection that is edited
for a year are measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from chunk_sync import practice_answer, starter
from chunk_sync.solution import BEFORE, NOW, QUESTION, built, chunk_id, document_of, found, nightly, write, write_as_shipped

LIVE = ["exports#1", "exports#2", "exports#3", "refunds#1", "refunds#2", "refunds#3"]
OLD = ["refunds#4", "refunds#5", "trials#1", "trials#2"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_documents_before_and_two_now(self):
        self.assertEqual([{name: len(chunks) for name, chunks in BEFORE.items()}, {name: len(chunks) for name, chunks in NOW.items()}, NOW["refunds"][0] == BEFORE["refunds"][0], NOW["refunds"][2] == BEFORE["refunds"][1],
                          NOW["exports"][:2] == BEFORE["exports"], sorted(set(BEFORE) - set(NOW)), QUESTION, "60 days" in " ".join(NOW["refunds"]), "30 days" in NOW["refunds"][1]],
                         [{"refunds": 5, "exports": 2, "trials": 2}, {"refunds": 3, "exports": 3}, True, True, True, ["trials"], "within how many days are refunds possible", False, True],
                         "the refund policy went from five chunks to three and its window from 60 days to 30; the page of exports got one chunk more; and the page of trials was taken down")

    def test_the_python_constructs_do_what_the_page_says(self):
        index = {"a#1": "x", "a#2": "y"}
        with self.assertRaises(RuntimeError, msg="Python stops when a key is removed from a dictionary while a loop walks over it"):
            for key in index:
                del index[key]
        index = {"a#1": "x", "a#2": "y"}
        for key in sorted(index):
            del index[key]
        both = [1]
        both += [2, 3]
        self.assertEqual([index, f"{'refunds'}#{4}", "c#-guide#12".rsplit("#", 1), "c#-guide#12".split("#"), list(enumerate(["p", "q"], start=1)), both, {"a", "b", "c"} & {"b", "c", "d"} == {"b", "c"},
                          "Refunds are possible.".lower().rstrip(".").split(), sorted([(-2, "b"), (-5, "z"), (-5, "a")]), [10, 20, 30][:2], [10, 20, 30][:0]],
                         [{}, "refunds#4", ["c#-guide", "12"], ["c", "-guide", "12"], [(1, "p"), (2, "q")], [1, 2, 3], True, ["refunds", "are", "possible"], [(-5, "a"), (-5, "z"), (-2, "b")], [10, 20], []],
                         "sorted gives a list of the keys, so the dictionary can be changed in the loop; rsplit with 1 cuts at the last # sign only; enumerate can count from 1; += makes a list longer; & gives what two sets share; "
                         "pairs sort by their first part and then by their second")

    def test_a_chunk_is_filed_under_its_document_and_its_place(self):
        self.assertEqual([chunk_id("refunds", 4), chunk_id("c#-guide", 12), document_of("refunds#4"), document_of("c#-guide#12"), document_of(chunk_id("a#b#c", 3)), document_of("plain")], ["refunds#4", "c#-guide#12", "refunds", "c#-guide", "a#b#c", "plain"],
                         "the document of a chunk is its name up to the last # sign, so a name may hold a # sign of its own")

    def test_as_shipped_a_shorter_document_leaves_its_old_chunks_in_the_index(self):
        index = {}
        write_as_shipped(index, "refunds", BEFORE["refunds"])
        five = dict(index)
        write_as_shipped(index, "refunds", NOW["refunds"])
        self.assertEqual([sorted(five), sorted(index), index["refunds#2"], index["refunds#4"], index["refunds#5"], [index[f"refunds#{place}"] == NOW["refunds"][place - 1] for place in (1, 2, 3)]],
                         [["refunds#1", "refunds#2", "refunds#3", "refunds#4", "refunds#5"]] * 2 + ["Refunds are possible within 30 days.", "Refunds are possible within 60 days.", "After 60 days a credit is given.", [True, True, True]],
                         "the three chunks of today are written over the first three, and the fourth and fifth of the night before stay: the index says 30 days and 60 days")

    def test_write_removes_the_chunks_that_the_index_holds_for_the_document_and_the_new_text_does_not_have(self):
        index = {}
        write_as_shipped(index, "refunds", BEFORE["refunds"])
        write_as_shipped(index, "exports", BEFORE["exports"])
        removed = write(index, "refunds", NOW["refunds"])
        gaps = {"a#1": "x", "a#3": "y", "a#7": "z", "ab#1": "other", "b#1": "other"}
        self.assertEqual([removed, sorted(index), write(index, "refunds", NOW["refunds"]), write(index, "exports", NOW["exports"]), sorted(index), write(gaps, "a", ["new"]), gaps, write(index, "refunds", []), sorted(index),
                          write({}, "new", ["one", "two"]), write({"c#-guide#1": "x", "c#-guide#2": "y", "c#1": "z"}, "c#-guide", ["x"])],
                         [["refunds#4", "refunds#5"], ["exports#1", "exports#2", "refunds#1", "refunds#2", "refunds#3"], [], [], ["exports#1", "exports#2", "exports#3", "refunds#1", "refunds#2", "refunds#3"], ["a#3", "a#7"],
                          {"a#1": "new", "ab#1": "other", "b#1": "other"}, ["refunds#1", "refunds#2", "refunds#3"], ["exports#1", "exports#2", "exports#3"], [], ["c#-guide#2"]],
                         "the fourth and fifth chunk are removed and returned; the same text again removes nothing; a longer document removes nothing; names with gaps are all removed; a document called ab is not a part of a; "
                         "a document with no text loses all its chunks")

    def test_nightly_as_shipped_removes_nothing_and_by_the_rule_removes_four_chunks(self):
        shipped, ruled = {}, {}
        first = [nightly(shipped, BEFORE, False), nightly(ruled, BEFORE, True)]
        same = shipped == ruled
        second = [nightly(shipped, NOW, False), nightly(ruled, NOW, True)]
        self.assertEqual([first, same, second, sorted(shipped), sorted(ruled), nightly(ruled, NOW, True), sorted(ruled), nightly(ruled, {}, True), ruled, nightly({}, {}, True)],
                         [[[], []], True, [[], OLD], sorted(LIVE + OLD), LIVE, [], LIVE, LIVE, {}, []],
                         "after the first night both indexes are the same; on the second night the rule removes two chunks of refunds and both chunks of trials, which was taken down; a night with the same documents removes nothing; "
                         "and a night with no document removes every chunk")

    def test_the_index_by_the_rule_is_the_index_that_a_new_start_would_give(self):
        fresh = {}
        nightly(fresh, NOW, True)
        also = {}
        nightly(also, NOW, False)
        self.assertEqual([built(True)[0] == fresh, built(False)[0] == fresh, fresh == also, len(built(False)[0]) - len(fresh), built(True)[1], built(False)[1], built(True)[0] is built(True)[0]], [True, False, True, 4, OLD, [], False],
                         "with the rule the index holds what the documents of today hold and nothing else, as if it had been built from nothing; as shipped it holds four chunks more")

    def test_found_gives_the_chunks_that_share_the_most_words_with_the_question(self):
        shipped, ruled = built(False)[0], built(True)[0]
        self.assertEqual([found(shipped, QUESTION, 2), found(ruled, QUESTION, 2), [key for key, text in found(shipped, QUESTION, 9)], found(shipped, QUESTION, 0), found(ruled, "nothing of this kind", 3), found({}, QUESTION, 2),
                          found({"b#1": "Days.", "a#1": "days", "c#1": "DAYS are days."}, "Days", 5), found(shipped, "REFUNDS", 1)],
                         [[("refunds#2", "Refunds are possible within 30 days."), ("refunds#4", "Refunds are possible within 60 days.")], [("refunds#2", "Refunds are possible within 30 days."), ("refunds#1", "Refunds are for annual plans.")],
                          ["refunds#2", "refunds#4", "refunds#1", "exports#2", "exports#3", "refunds#5", "trials#1"], [], [], [], [("a#1", "days"), ("b#1", "Days."), ("c#1", "DAYS are days.")], [("refunds#1", "Refunds are for annual plans.")]],
                         "as shipped the two best chunks give two windows, 30 days and 60 days; with the rule the second is a chunk of today; chunks with as many shared words come in the order of their names; "
                         "capital letters and a full stop at the end do not matter")

    def test_inputs_are_not_modified(self):
        before, now = {name: list(chunks) for name, chunks in BEFORE.items()}, {name: list(chunks) for name, chunks in NOW.items()}
        built(True)
        built(False)
        index = {}
        nightly(index, NOW, True)
        keys = sorted(index)
        found(index, QUESTION, 2)
        self.assertEqual([BEFORE, NOW, sorted(index)], [before, now, keys])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its nightly replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def nightly(index, documents):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: exports could not be read tonight, and 2 of its 2 chunks were removed; a document that could not be read keeps its chunks\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        index = dict(starter.INDEX)
        removed, unread = starter.nightly(index, starter.TONIGHT)
        self.assertEqual([removed, unread, sorted(index)], [["refunds#4", "refunds#5", "exports#1", "exports#2", "trials#1", "trials#2", "faq#1", "faq#2"], [], ["refunds#1", "refunds#2", "refunds#3"]],
                         "as shipped a document that could not be read is written as one with no text, and loses its chunks")

    def test_starter_check_catches_a_version_that_takes_an_empty_page_for_one_that_could_not_be_read(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        if chunks is None:", "        if not chunks:")),
                         "NOT OK: the page of trials has no text tonight, and 2 of its chunks are still in the index; None is not the same as an empty list", "not chunks is true for None and for an empty list alike")

    def test_starter_check_catches_a_version_that_takes_an_unread_document_for_one_that_was_taken_down(self):
        body = self.ANSWER.replace("        if document_of(key) not in documents:", "        if document_of(key) not in documents or documents[document_of(key)] is None:")
        self.assertEqual(self.first_line_of(body), "NOT OK: exports could not be read tonight, and 2 of its 2 chunks were removed; a document that could not be read keeps its chunks")

    def test_starter_check_catches_a_version_that_takes_nothing_down(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    for key in gone:\n        del index[key]\n", "")), "NOT OK: faq is no longer listed, and 2 of its chunks are still in the index")

    def test_starter_check_catches_a_version_that_does_not_say_what_could_not_be_read(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("            unread.append(name)\n", "")), "NOT OK: the documents that could not be read are exports and no other; this gives []")

    def test_starter_check_catches_a_version_that_names_every_document_as_unread(self):
        body = self.ANSWER.replace("        if chunks is None:\n            unread.append(name)\n            continue\n", "        unread.append(name)\n        if chunks is None:\n            continue\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: the documents that could not be read are exports and no other; this gives ['refunds', 'exports', 'trials']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def nightly(index, documents):
    removed = []
    unread = []
    names = sorted(documents)
    for name in names:
        if documents[name] is not None:
            removed = removed + write(index, name, documents[name])
        else:
            unread = unread + [name]
    for key in sorted(index):
        if document_of(key) not in names:
            del index[key]
            removed.append(key)
    return removed, unread'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "the documents in the order of their names, and is not None in place of is None")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_the_chunks_of_a_document_that_could_not_be_read(self):
        module = practice_answer
        index = dict(module.INDEX)
        removed, unread = module.nightly(index, module.TONIGHT)
        again = module.nightly(index, module.TONIGHT)
        none = dict(module.INDEX)
        every = module.nightly(none, {name: None for name in ("refunds", "exports", "trials", "faq")})
        self.assertEqual([removed, unread, sorted(index), index["exports#1"], index["refunds#2"], again, every, none == module.INDEX, module.nightly({}, {"new": None}), module.held(index, "exports"), module.held(index, "refunds"), module.held(index, "faq")],
                         [["refunds#4", "refunds#5", "trials#1", "trials#2", "faq#1", "faq#2"], ["exports"], ["exports#1", "exports#2", "refunds#1", "refunds#2", "refunds#3"], "An export has up to 10,000 rows.", "Refunds are possible within 30 days.",
                          ([], ["exports"]), ([], ["refunds", "exports", "trials", "faq"]), True, ([], ["new"]), 2, 3, 0],
                         "six chunks are removed and the two of exports stay as they were; a second night like it removes nothing more; a night in which no document can be read changes nothing at all")
        tonight = {name: (None if chunks is None else list(chunks)) for name, chunks in module.TONIGHT.items()}
        module.nightly(dict(module.INDEX), module.TONIGHT)
        self.assertEqual([module.TONIGHT, len(module.INDEX)], [tonight, 11])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def nightly(index, documents):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        for module in (starter, practice_answer):
            gaps = {"a#1": "x", "a#3": "y", "ab#1": "other"}
            self.assertEqual([module.chunk_id("refunds", 4), module.document_of("c#-guide#12"), module.write(gaps, "a", ["new"]), gaps, len(module.INDEX), module.TONIGHT["exports"], module.TONIGHT["trials"], "faq" in module.TONIGHT],
                             ["refunds#4", "c#-guide", ["a#3"], {"a#1": "new", "ab#1": "other"}, 11, None, [], False], "the practice file has chunk_id, document_of, and write of the worked example")


class AnimationFixtures(unittest.TestCase):
    def test_documents_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "documents.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"before": BEFORE, "now": NOW, "question": QUESTION, "practice": {"index": starter.INDEX, "tonight": starter.TONIGHT}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["question"], trace["live"], len(trace["before"]), trace["shipped"]["keys"], trace["rule"]["keys"], trace["removed"], trace["shipped"]["found"][1], trace["rule"]["found"][1], trace["practice"]["shipped"]["unread"],
                          trace["practice"]["answer"]["unread"], trace["practice"]["answer"]["removed"], trace["practice"]["answer"]["keys"], trace["practice"]["shipped"]["keys"]],
                         [QUESTION, 6, 9, sorted(LIVE + OLD), LIVE, OLD, ["refunds#4", "Refunds are possible within 60 days."], ["refunds#1", "Refunds are for annual plans."], [], ["exports"],
                          ["refunds#4", "refunds#5", "trials#1", "trials#2", "faq#1", "faq#2"], ["exports#1", "exports#2", "refunds#1", "refunds#2", "refunds#3"], ["refunds#1", "refunds#2", "refunds#3"]])


if __name__ == "__main__":
    unittest.main()
