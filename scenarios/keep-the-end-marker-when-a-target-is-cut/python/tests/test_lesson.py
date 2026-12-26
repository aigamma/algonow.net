"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every target is compared with
one made another way, token by token, and every target of the practice
variation with one made sentence by sentence (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, sentence_cut_another_way, target_another_way
from end_marker import practice_answer, starter
from end_marker.solution import END, LIMIT, REPLIES, ends, is_cut, target, target_shipped, told

WORDS = [5, 8, 11, 14, 23, 8, 19, 9]
LONG = [3, 4, 6]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_replies_and_room_for_twelve_tokens(self):
        self.assertEqual([len(REPLIES), END, LIMIT, [len(reply.split()) for reply in REPLIES]], [8, "<end>", 12, WORDS])
        self.assertEqual([number for number, reply in enumerate(REPLIES) if len(reply.split()) > LIMIT - 1], LONG, "three replies have more words than a target has room for")
        self.assertTrue(all(reply.endswith(".") and END not in reply for reply in REPLIES), "every reply ends with a full stop, and none holds the marker")
        self.assertEqual(REPLIES[2], "We have reset your password. Check your email for the link.", "eleven words: with the marker it fills the room exactly")

    def test_a_slice_never_fails_and_a_slice_to_minus_one_drops_the_last_item(self):
        words = "The outage  is fixed.".split()
        self.assertEqual([words, words[:2], words[:99], words[:0], words[:-1], [][:5]], [["The", "outage", "is", "fixed."], ["The", "outage"], words, [], ["The", "outage", "is"], []],
                         "a slice gives what is there, and a slice to minus one is everything but the last: that is why a limit of zero is refused")
        tokens = words[:2]
        tokens.append("<end>")
        numbered = []
        for number, word in enumerate(["a", "b"], start=1):
            numbered.append((number, word))
        self.assertEqual([tokens, words, tokens[-1], tokens[-2:], len(tokens) > 0 and tokens[-1] == "<end>", numbered, "  two  words ".split(), "".split()],
                         [["The", "outage", "<end>"], ["The", "outage", "is", "fixed."], "<end>", ["outage", "<end>"], True, [(1, "a"), (2, "b")], ["two", "words"], []])
        with self.assertRaises(ValueError) as caught:
            raise ValueError(f"got a limit of {0}")
        self.assertEqual([str(caught.exception), f"{'as shipped':<28}|", f"{7:<7}|"], ["got a limit of 0", "as shipped                  |", "7      |"])

    def test_what_shipped_cuts_the_marker_off_a_reply_that_is_too_long(self):
        shipped = [target_shipped(reply, LIMIT) for reply in REPLIES]
        self.assertEqual([[len(tokens) for tokens in shipped], [tokens[-1] for tokens in shipped]], [[6, 9, 12, 12, 12, 9, 12, 10], [END, END, END, "nine", "problem", END, "then,", END]])
        self.assertEqual([ends(tokens) for tokens in shipped], [True, True, True, False, False, True, False, True], "5 of 8 targets end with the marker")
        self.assertEqual([target_shipped("a b c", 4), target_shipped("a b c", 3), target_shipped("a b c", 0), target_shipped("", 5)], [["a", "b", "c", END], ["a", "b", "c"], [], [END]], "three words fit with their marker in four places, and not in three")
        for number in LONG:
            self.assertEqual(shipped[number], REPLIES[number].split()[:LIMIT], "the first twelve words, and nothing after them")

    def test_target_cuts_first_and_ends_afterwards(self):
        fixed = [target(reply, LIMIT) for reply in REPLIES]
        self.assertEqual([[len(tokens) for tokens in fixed], [ends(tokens) for tokens in fixed]], [[6, 9, 12, 12, 12, 9, 12, 10], [True] * 8])
        self.assertEqual([tokens[-2] for tokens in fixed], ["today.", "again.", "link.", "since", "sync", "menu.", "before", "plan."], "the last word of each target, before its marker")
        for reply in REPLIES + ["", "one", "a b c d e f g h i j k l m n o p"]:
            for limit in range(1, 31):
                tokens = target(reply, limit)
                self.assertEqual(tokens, target_another_way(reply, limit, END), (reply, limit))
                self.assertTrue(len(tokens) <= limit and ends(tokens) and tokens[:-1] == reply.split()[:limit - 1] and tokens.count(END) == 1)
        self.assertEqual([target("a b c", 4), target("a b c", 3), target("a b c", 2), target("a b c", 1), target("", 5)], [["a", "b", "c", END], ["a", "b", END], ["a", END], [END], [END]])

    def test_the_two_ways_differ_only_for_a_reply_that_is_too_long(self):
        for number, reply in enumerate(REPLIES):
            shipped = target_shipped(reply, LIMIT)
            fixed = target(reply, LIMIT)
            if number in LONG:
                self.assertEqual([shipped[:-1], fixed[-1], shipped[-1] == reply.split()[LIMIT - 1]], [fixed[:-1], END, True], "the same first eleven tokens: the marker stands where the twelfth word stood")
            else:
                self.assertEqual(shipped, fixed)
        self.assertEqual([is_cut(reply, LIMIT) for reply in REPLIES], [number in LONG for number in range(8)])

    def test_a_limit_below_one_is_refused(self):
        for limit in (0, -1, -12):
            with self.assertRaises(ValueError) as caught:
                target("Your refund was sent today.", limit)
            self.assertEqual(str(caught.exception), f"a target needs room for the end marker; got a limit of {limit}")
        self.assertEqual(target("Your refund was sent today.", 1), [END], "with room for one token, the marker is the target")

    def test_ends_and_is_cut_ask_about_the_marker_and_the_room(self):
        self.assertEqual([ends([]), ends([END]), ends(["a"]), ends(["a", END]), ends([END, "a"]), ends(["<END>"])], [False, True, False, True, False, False])
        eleven = " ".join(["w"] * 11)
        self.assertEqual([is_cut(eleven, 12), is_cut(eleven + " w", 12), is_cut("", 1), is_cut("w", 1), is_cut("w", 2)], [False, True, False, True, False], "eleven words fit beside the marker, and twelve do not")

    def test_told_puts_a_target_into_words(self):
        self.assertEqual([told(["a", "b", END]), told(["a", "since"]), told([END])], ["3 tokens, ends <end>", "2 tokens, ends since", "1 tokens, ends <end>"])

    def test_the_cut_has_its_limits(self):
        for number in LONG:
            self.assertNotIn(target(REPLIES[number], LIMIT)[-2][-1], ".!?", "a long reply is cut in the middle of a sentence, and the marker follows a word that ends nothing")
        self.assertEqual(target("it is in the <end> of the file", 5), ["it", "is", "in", "the", END])
        self.assertEqual(target("the tag <end> closes it", 12), ["the", "tag", END, "closes", "it", END], "a reply that holds the marker as a word gets a target with two markers: the function does not look for that")
        self.assertEqual([target("", 12), target("   ", 12)], [[END], [END]], "an empty reply gives a target of the marker alone")
        self.assertEqual(target("one-word,reply.without.spaces", 3), ["one-word,reply.without.spaces", END], "a token is a word here: what real tokens are, the tokenizer of the student decides")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REPLIES)
        first = target(REPLIES[0], LIMIT)
        first.append("changed")
        target_shipped(REPLIES[0], LIMIT).append("changed")
        self.assertEqual([REPLIES, target(REPLIES[0], LIMIT), target_shipped(REPLIES[0], LIMIT)], [before, ["Your", "refund", "was", "sent", "today.", END], ["Your", "refund", "was", "sent", "today.", END]], "every call builds a new list")

    def test_as_shipped_five_of_eight_targets_end_with_the_marker_and_by_the_rule_all_eight(self):
        self.assertEqual([sum(1 for reply in REPLIES if ends(target_shipped(reply, LIMIT))), sum(1 for reply in REPLIES if ends(target(reply, LIMIT))), sum(1 for reply in REPLIES if is_cut(reply, LIMIT))], [5, 8, 3])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its target replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def target(reply, limit):")
        end = source.index("def sentence_end(tokens):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the fourth reply is cut after its first sentence, which is the last one that fits; got ['The', 'outage', 'is', 'fixed.', 'All', 'services', 'have', 'been', 'running', 'normally', 'since', '<end>']\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.target(reply, LIMIT) for reply in REPLIES], [target(reply, LIMIT) for reply in REPLIES], "as shipped it is the plain cut of the worked example")

    def test_starter_check_catches_a_version_that_cuts_at_the_first_end_of_a_sentence(self):
        body = '''def target(reply, limit):
    words = reply.split()
    tokens = plain_cut(reply, limit)
    if len(words) > len(tokens) - 1:
        last = 1
        while last < len(tokens) and tokens[last - 1][-1] not in SENTENCE_ENDS:
            last += 1
        if last < len(tokens):
            tokens = tokens[:last]
            tokens.append(END)
    return tokens'''
        self.assertEqual(self.first_line_of(body), "NOT OK: of two sentences that fit, both are kept: the cut is at the last end of a sentence; got ['Done.', '<end>']")

    def test_starter_check_catches_a_version_that_keeps_nothing_when_no_sentence_ends_in_the_room(self):
        body = '''def target(reply, limit):
    words = reply.split()
    tokens = plain_cut(reply, limit)
    if len(words) > len(tokens) - 1:
        last = len(tokens) - 1
        while last > 0 and tokens[last - 1][-1] not in SENTENCE_ENDS:
            last -= 1
        tokens = tokens[:last]
        tokens.append(END)
    return tokens'''
        self.assertEqual(self.first_line_of(body), "NOT OK: when no sentence ends in the room, the plain cut is kept; got ['<end>']")

    def test_starter_check_catches_a_version_that_cuts_a_reply_that_fits(self):
        body = '''def target(reply, limit):
    tokens = plain_cut(reply, limit)
    last = len(tokens) - 1
    while last > 0 and tokens[last - 1][-1] not in SENTENCE_ENDS:
        last -= 1
    if last > 0:
        tokens = tokens[:last]
        tokens.append(END)
    return tokens'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a reply that fits is not cut at all; got ['It', 'works.', '<end>']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def target(reply, limit):
    words = reply.split()
    if len(words) <= limit - 1:
        return plain_cut(reply, limit)
    kept = []
    sentence = []
    for word in words[:limit - 1]:
        sentence.append(word)
        if word.endswith((".", "!", "?")):
            kept = kept + sentence
            sentence = []
    if not kept:
        return plain_cut(reply, limit)
    return kept + [END]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_cuts_a_long_reply_at_the_end_of_the_last_sentence_that_fits(self):
        answer = practice_answer.target
        self.assertEqual([practice_answer.REPLIES, practice_answer.END, practice_answer.LIMIT, practice_answer.SENTENCE_ENDS], [REPLIES, END, LIMIT, ".!?"], "the practice has the replies of the worked example")
        cut = [answer(reply, LIMIT) for reply in REPLIES]
        self.assertEqual([[len(tokens) for tokens in cut], [tokens[-2] for tokens in cut]], [[6, 9, 12, 5, 5, 9, 9, 10], ["today.", "again.", "link.", "fixed.", "report.", "menu.", "May.", "plan."]])
        self.assertEqual([practice_answer.plain_cut(reply, LIMIT) for reply in REPLIES], [target(reply, LIMIT) for reply in REPLIES], "plain_cut is the target of the worked example")
        cases = REPLIES + ["", "one", "No mark at all in this reply of many many many words that goes on", "Is it fixed? Yes! It was fixed this morning and we have told the team about it.", "Done. Next. Stop. And then a very long sentence that does not end in the room of a target",
                           "It works. Thanks", "A sentence of exactly eleven words fits beside the marker, you see. More."]
        for reply in cases:
            for limit in range(1, 31):
                tokens = answer(reply, limit)
                self.assertEqual(tokens, sentence_cut_another_way(reply, limit, END), (reply, limit))
                self.assertTrue(len(tokens) <= limit and tokens[-1] == END and tokens.count(END) == 1 and tokens[:-1] == reply.split()[:len(tokens) - 1], "a target is the first words of the reply and the marker, within the limit")
        self.assertEqual([answer("Is it fixed? Yes! It was fixed this morning and we have told the team about it.", 8), answer("Is it fixed? Yes! It was fixed this morning.", 4)], [["Is", "it", "fixed?", "Yes!", END], ["Is", "it", "fixed?", END]], "a question mark and an exclamation mark end a sentence as well")
        with self.assertRaises(ValueError):
            answer("Your refund was sent today.", 0)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def target(reply, limit):"))
        self.assertEqual(segment(answer, "def sentence_end(tokens):"), segment(source, "def sentence_end(tokens):"))
        self.assertEqual(segment(source, 'END = "<end>"', "SENTENCE_ENDS = "), segment(text, 'END = "<end>"', "def target_shipped("), "the practice has the replies of the worked example")
        self.assertEqual(segment(source, "    if limit < 1:", "def target(reply, limit):"), segment(text, "    if limit < 1:", "def ends(tokens):"), "and its target, under the name plain_cut")
        self.assertIn('    example."""\n    return plain_cut(reply, limit)\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: for each
    reply its words, its target as shipped, its target by the rule,
    whether it is cut, and its target in the practice variation; and how
    many targets end with the marker, are cut, and end a sentence."""
    rows = []
    for reply in REPLIES:
        rows.append({"words": reply.split(), "shipped": target_shipped(reply, LIMIT), "fixed": target(reply, LIMIT), "cut": is_cut(reply, LIMIT), "sentence": practice_answer.target(reply, LIMIT)})
    return {"end": END, "limit": LIMIT, "replies": rows,
            "totals": {"shipped": sum(1 for row in rows if ends(row["shipped"])), "fixed": sum(1 for row in rows if ends(row["fixed"])), "cut": sum(1 for row in rows if row["cut"]),
                       "wholeFixed": sum(1 for row in rows if practice_answer.sentence_end(row["fixed"])), "wholeSentence": sum(1 for row in rows if practice_answer.sentence_end(row["sentence"])),
                       "keptFixed": sum(len(row["fixed"]) - 1 for row in rows), "keptSentence": sum(len(row["sentence"]) - 1 for row in rows)}}


class AnimationFixtures(unittest.TestCase):
    def test_replies_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "replies.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"end": END, "limit": LIMIT, "replies": REPLIES})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual(trace["totals"], {"shipped": 5, "fixed": 8, "cut": 3, "wholeFixed": 5, "wholeSentence": 8, "keptFixed": 74, "keptSentence": 57})


if __name__ == "__main__":
    unittest.main()
