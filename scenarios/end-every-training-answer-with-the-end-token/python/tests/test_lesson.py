"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the six answers of the lesson and on small sets made for one
purpose each. The same model on 2,000 seeded answers, with replies drawn by
chance, is measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from end_token import practice_answer, starter
from end_token.solution import ANSWERS, END, LIMIT, START, as_shipped, by_the_rule, check, follow, learn, reply

SHIPPED, RULED = as_shipped(ANSWERS), by_the_rule(ANSWERS)
FIRSTS = ["reset", "refunds", "open", "the", "your"]


def refusal(rows):
    """What check says about a set, or None when it passes."""
    try:
        check(rows)
    except ValueError as problem:
        return str(problem)
    return None


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_answers_of_one_or_two_sentences(self):
        self.assertEqual([END, START, LIMIT, len(ANSWERS), [len(answer.split()) for answer in ANSWERS], [answer.split().count(".") for answer in ANSWERS], all(answer.endswith(" .") for answer in ANSWERS), [answer.split()[0] for answer in ANSWERS]],
                         ["<end>", "<start>", 16, 6, [9, 6, 9, 7, 9, 8], [1, 1, 2, 1, 2, 1], True, ["reset", "refunds", "open", "the", "open", "your"]],
                         "every answer ends with a period, two answers have two sentences, and two begin with the same word")

    def test_the_python_constructs_do_what_the_page_says(self):
        row = "open the page .".split()
        pairs = []
        for before, after in zip([START] + row, row):
            pairs.append((before, after))
        table = {}
        if "page" not in table:
            table["page"] = {}
        table["page"]["."] = table["page"].get(".", 0) + 1
        table["page"]["."] = table["page"].get(".", 0) + 1
        tokens, by_itself = ["a", "b"], False
        self.assertEqual([row, row + [END], row[-1], row[:-1], END in (row + [END])[:-1], pairs, table, {}.get("missing", {}), not [], not ["a"], (tokens, by_itself), " ".join(row), f"{'reset':<26}|{'9 tokens, stops':<19}|"],
                         [["open", "the", "page", "."], ["open", "the", "page", ".", "<end>"], ".", ["open", "the", "page"], False, [("<start>", "open"), ("open", "the"), ("the", "page"), ("page", ".")], {"page": {".": 2}}, {}, True, False, (["a", "b"], False),
                          "open the page .", "reset                     |9 tokens, stops    |"],
                         "zip of a row with itself, one place on, gives every token with the one before it; a list plus a list is a new list")

    def test_as_shipped_the_rows_are_the_tokens_and_nothing_after_them(self):
        self.assertEqual([SHIPPED[1], [len(row) for row in SHIPPED], sum(row.count(END) for row in SHIPPED), as_shipped([]), as_shipped(["a ."])], [["refunds", "take", "five", "business", "days", "."], [9, 6, 9, 7, 9, 8], 0, [], [["a", "."]]])

    def test_by_the_rule_every_row_ends_with_the_end_token(self):
        self.assertEqual([RULED[1], [row[-1] for row in RULED], [row.count(END) for row in RULED], [row[:-1] for row in RULED] == SHIPPED, by_the_rule([]), by_the_rule(["a ."])],
                         [["refunds", "take", "five", "business", "days", ".", "<end>"], [END] * 6, [1] * 6, True, [], [["a", ".", "<end>"]]], "one end token for every row, after its last word, and the row is otherwise what shipped")

    def test_check_refuses_a_set_in_which_a_row_does_not_end_with_the_end_token(self):
        self.assertEqual([refusal(RULED), refusal(SHIPPED), refusal(RULED[:3] + SHIPPED[3:4] + RULED[4:]), refusal([["a", END], []]), refusal([["a", END], ["a", END, "b", END]]), refusal([["a", END, END]]), refusal([]), refusal([[END]]), refusal([["a", END, "b"]])],
                         [None, "row 0 does not end with <end>", "row 3 does not end with <end>", "row 1 does not end with <end>", "row 1 has <end> before its end", "row 0 has <end> before its end", None, None, "row 0 does not end with <end>"],
                         "one row without the end token among five with it is enough, and the message names the row; an end token in the middle is refused too")

    def test_learn_counts_for_every_token_what_comes_after_it(self):
        ruled, shipped = learn(RULED), learn(SHIPPED)
        self.assertEqual([ruled["."], shipped["."], ruled[START], ruled["the"], list(ruled["page"].items()), END in shipped["."], END in ruled, sum(sum(after.values()) for after in ruled.values()), sum(len(row) for row in RULED), learn([]), learn([["a", "a"]])],
                         [{"<end>": 6, "choose": 2}, {"choose": 2}, {"reset": 1, "refunds": 1, "open": 2, "the": 1, "your": 1}, {"sign": 1, "billing": 1, "export": 1, "team": 1, "settings": 1}, [(".", 4)], False, False, 54, 54, {}, {"<start>": {"a": 1}, "a": {"a": 1}}],
                         "with the rule the end token follows a period 6 times and another step 2 times; as shipped only another step ever follows a period")

    def test_follow_is_the_token_that_comes_most_often_after_another(self):
        table = learn(RULED)
        self.assertEqual([follow(table, "."), follow(learn(SHIPPED), "."), follow(table, START), follow(table, "the"), follow(table, "refunds"), follow(table, END), follow(table, "never seen"), follow({"a": {"b": 2, "c": 2, "d": 3}}, "a"), follow({"a": {"b": 2, "c": 2}}, "a"), follow({"a": {}}, "a")],
                         ["<end>", "choose", "open", "sign", "take", None, None, "d", "b", None], "of two followers that come equally often the one that was seen first; nothing follows the end token or a token that was never seen")

    def test_reply_goes_on_until_the_end_token_or_the_limit(self):
        self.assertEqual([reply(learn(RULED), "refunds", LIMIT), reply(learn(SHIPPED), "refunds", 8), reply(learn(RULED), "never seen", LIMIT), reply(learn(RULED), "refunds", 1), reply(learn(RULED), "refunds", 6), reply(learn(RULED), "refunds", 5),
                          reply({"a": {"b": 1}}, "a", LIMIT)],
                         [(["refunds", "take", "five", "business", "days", "."], True), (["refunds", "take", "five", "business", "days", ".", "choose", "update"], False), (["never seen"], False), (["refunds"], False),
                          (["refunds", "take", "five", "business", "days", "."], False), (["refunds", "take", "five", "business", "days"], False), (["a", "b"], False)],
                         "the end token is not part of the reply; a reply that fills the limit before the model can say the end token counts as cut off, and so does one for which the model knows nothing more")

    def test_as_shipped_no_reply_stops_by_itself(self):
        got = [reply(learn(SHIPPED), first, LIMIT) for first in FIRSTS]
        self.assertEqual([[len(tokens) for tokens, by_itself in got], [by_itself for tokens, by_itself in got], " ".join(got[1][0]), [tokens[-1] == "." for tokens, by_itself in got].count(True)],
                         [[16] * 5, [False] * 5, "refunds take five business days . choose update card . choose update card . choose update", 1],
                         "every reply runs to the limit of 16 tokens, going round one step of one answer, and all but one are cut in the middle of a sentence")

    def test_with_the_rule_every_reply_stops_after_a_period(self):
        got = [reply(learn(RULED), first, LIMIT) for first in FIRSTS]
        self.assertEqual([[len(tokens) for tokens, by_itself in got], [by_itself for tokens, by_itself in got], [" ".join(tokens) for tokens, by_itself in got], all(tokens[-1] == "." for tokens, by_itself in got)],
                         [[9, 6, 6, 5, 8], [True] * 5, ["reset your password on the sign in page .", "refunds take five business days .", "open the sign in page .", "the sign in page .", "your password on the sign in page ."], True],
                         "five replies of 5 to 9 tokens, each a whole sentence; a table of pairs mixes the answers up, and it knows where an answer ends")

    def test_inputs_are_not_modified(self):
        answers, rows = list(ANSWERS), [list(row) for row in RULED]
        as_shipped(ANSWERS)
        table = learn(by_the_rule(ANSWERS))
        before = json.dumps(table)
        check(RULED)
        reply(table, "refunds", LIMIT)
        follow(table, ".")
        self.assertEqual([ANSWERS, RULED, json.dumps(table)], [answers, rows, before])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its row_of replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def row_of(talk):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the end token after every answer and nowhere else; got user: where is it assistant: on the page . user: thanks assistant: welcome . <end>\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        rows = [starter.row_of(talk) for talk in starter.TALKS]
        tokens, by_itself = starter.reply(starter.learn(rows), "assistant:", starter.LIMIT)
        self.assertEqual([[row.count(END) for row in rows], starter.learn(rows)["."], " ".join(tokens), by_itself, [len(talk) for talk in starter.TALKS]],
                         [[1, 1], {"user:": 4, "<end>": 2}, "assistant: open the sign in page . user: how do i reset my password assistant: open", False, [6, 6]],
                         "as shipped one end token for a conversation of three answers: after a period the next question is twice as likely as the end, and the model writes the question of the user itself")

    def test_starter_check_catches_an_end_token_after_every_turn(self):
        body = self.ANSWER.replace('        if role == "assistant":\n            row.append(END)\n', "        row.append(END)\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: the end token after every answer and nowhere else; got user: where is it <end> assistant: on the page . <end> user: thanks <end> assistant: welcome . <end>")

    def test_starter_check_catches_a_row_that_is_made_to_end_with_the_end_token(self):
        body = self.ANSWER.replace("    return row", "    if row[-1] != END:\n        row.append(END)\n    return row")
        self.assertEqual(self.first_line_of(body), "NOT OK: no end token after a turn of the user; got user: where is it assistant: on the page . <end> user: thanks <end>",
                         "a conversation that ends with a question of the user has no answer to end")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def row_of(talk):
    row = []
    for turn in talk:
        row.append(turn[0] + ":")
        for token in turn[1].split():
            row.append(token)
        if turn[0] != "user":
            row.append(END)
    return row'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_puts_the_end_token_after_every_turn_of_the_assistant(self):
        rows = [practice_answer.row_of(talk) for talk in practice_answer.TALKS]
        tokens, by_itself = practice_answer.reply(practice_answer.learn(rows), "assistant:", practice_answer.LIMIT)
        self.assertEqual([[row.count(END) for row in rows], practice_answer.learn(rows)["."], practice_answer.learn(rows)[END], " ".join(tokens), by_itself, practice_answer.row_of([]), practice_answer.row_of([("user", "hello")]),
                          practice_answer.row_of([("assistant", "hello ."), ("assistant", "again .")]), all(row[place - 1] == "." for row in rows for place, token in enumerate(row) if token == END)],
                         [[3, 3], {"<end>": 6}, {"user:": 4}, "assistant: open the sign in page .", True, [], ["user:", "hello"], ["assistant:", "hello", ".", "<end>", "assistant:", "again", ".", "<end>"], True],
                         "three end tokens for three answers: after a period the end token always follows, and the reply stops after the turn of the assistant")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def row_of(talk):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def learn(rows):", "def row_of(talk):"), segment(text, "def learn(rows):", 'if __name__ == "__main__":'), "the practice file has the model of the worked example")
        self.assertIn('        row = row + [role + ":"] + text.split()\n    return row + [END]\n', source, "as shipped the practice file puts the end token after the last turn only")


class AnimationFixtures(unittest.TestCase):
    def test_answers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"end": END, "start": START, "limit": LIMIT, "answers": ANSWERS, "talks": [[[role, text] for role, text in talk] for talk in practice_answer.TALKS]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["rows"] == SHIPPED, trace["after"], trace["refused"], [row["first"] for row in trace["replies"]], [len(row["shipped"]) for row in trace["replies"]], [len(row["ruled"]) for row in trace["replies"]], trace["stopped"],
                          " ".join(trace["replies"][1]["shipped"]), " ".join(trace["replies"][1]["ruled"]), trace["practice"]["shipped"]["after"], trace["practice"]["answer"]["after"], [trace["practice"]["shipped"]["ends"], trace["practice"]["answer"]["ends"]],
                          " ".join(trace["practice"]["shipped"]["reply"]), " ".join(trace["practice"]["answer"]["reply"]), [trace["practice"]["shipped"]["stops"], trace["practice"]["answer"]["stops"]]],
                         [True, {"shipped": [["choose", 2]], "ruled": [["<end>", 6], ["choose", 2]]}, "row 0 does not end with <end>", FIRSTS, [16] * 5, [9, 6, 6, 5, 8], {"shipped": 0, "ruled": 5},
                          "refunds take five business days . choose update card . choose update card . choose update", "refunds take five business days .", [["user:", 4], ["<end>", 2]], [["<end>", 6]], [2, 6],
                          "assistant: open the sign in page . user: how do i reset my password assistant: open", "assistant: open the sign in page .", [False, True]])


if __name__ == "__main__":
    unittest.main()
