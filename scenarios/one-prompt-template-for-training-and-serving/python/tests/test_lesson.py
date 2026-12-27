"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the four chats of the lesson and on small inputs made for one
purpose each. The same functions on 300 seeded chats, with a stand-in for
a fine-tuned model, are measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, written
from trace_support import derive_trace
from one_template import practice_answer, starter
from one_template.solution import CHATS, END, check, first_difference, prompt_as_shipped, prompt_by_the_rule, render

TEXTS = [render(chat, False) for chat in CHATS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_chats_and_one_has_two_questions(self):
        self.assertEqual([END, len(CHATS), [len(chat) for chat in CHATS], [chat[-1][0] for chat in CHATS], [role for role, words in CHATS[2]], CHATS[0]],
                         ["<end>", 4, [2, 2, 4, 2], ["assistant"] * 4, ["user", "assistant", "user", "assistant"], [("user", "where is my refund"), ("assistant", "refunds take five days")]],
                         "four chats that end with an answer; the third has an earlier question and answer")

    def test_the_python_constructs_do_what_the_page_says(self):
        prompt = "user: hi\nassistant: "
        with self.assertRaises(IndexError):
            prompt[len(prompt)]
        numbered = []
        for number, word in enumerate(["a", "b"], start=1):
            numbered.append((number, word))
        chat = CHATS[0]
        self.assertEqual([repr(prompt), f"{prompt!r}", str(prompt) == prompt, prompt[len(prompt):len(prompt) + 1], prompt[-1:], numbered, chat[:-1], chat[-1][1], "abc".startswith("ab"), "abc".startswith("b"), f"{'x'!r}", f"{None!r}"],
                         ["'user: hi\\nassistant: '", "'user: hi\\nassistant: '", True, "", " ", [(1, "a"), (2, "b")], [("user", "where is my refund")], "refunds take five days", True, False, "'x'", "None"],
                         "repr writes a line break as two characters and shows a space at the end before the closing quote; a slice past the end of a text is empty, where an index raises; enumerate can start at 1")

    def test_render_writes_a_line_for_each_message_and_the_end_token_after_an_answer(self):
        self.assertEqual([TEXTS[0], TEXTS[2], render([], False), render([("user", "hi")], False), render([("assistant", "yes")], False), render([("system", "be brief"), ("user", "hi")], False), TEXTS[2].count("\n"), TEXTS[2].count(END)],
                         ["user: where is my refund\nassistant: refunds take five days <end>\n",
                          "user: can I change my plan\nassistant: yes, under billing <end>\nuser: when does it start\nassistant: with the next invoice <end>\n",
                          "", "user: hi\n", "assistant: yes <end>\n", "system: be brief\nuser: hi\n", 4, 2],
                         "every message is one line; an answer ends with a space and the end token; nothing is written for no message")

    def test_render_with_an_open_answer_stops_after_the_name_of_the_role(self):
        self.assertEqual([render(CHATS[0][:-1], True), render(CHATS[2][:-1], True), render([], True), render(CHATS[0], True), prompt_by_the_rule(CHATS[1][:-1]), prompt_by_the_rule(CHATS[1][:-1]) == render(CHATS[1][:-1], True)],
                         ["user: where is my refund\nassistant:", "user: can I change my plan\nassistant: yes, under billing <end>\nuser: when does it start\nassistant:", "assistant:",
                          "user: where is my refund\nassistant: refunds take five days <end>\nassistant:", "user: how do I reset my password\nassistant:", True],
                         "the prompt ends with the name of the role and a colon, with no space and no line break after it; serving with the rule is render and nothing else")

    def test_the_prompt_as_shipped_differs_from_the_training_text_in_three_ways(self):
        shipped = [prompt_as_shipped(chat[:-1]) for chat in CHATS]
        self.assertEqual([shipped[0], shipped[2], shipped[0].count("\n\n"), shipped[0].endswith(": "), END in shipped[2], [TEXTS[place].startswith(shipped[place]) for place in range(4)],
                          all(prompt_as_shipped(chat[:-1]) == written(blank=True, space=True, no_end=True)(chat[:-1]) for chat in CHATS)],
                         ["user: where is my refund\n\nassistant: ", "user: can I change my plan\n\nassistant: yes, under billing\n\nuser: when does it start\n\nassistant: ", 1, True, False, [False] * 4, True],
                         "an empty line after every message, a space after the last colon, and no end token after an earlier answer: no training text begins as its prompt does")

    def test_first_difference_finds_the_first_place_or_none(self):
        self.assertEqual([first_difference("abc", "abd"), first_difference("abc", "abc"), first_difference("abc", "ab"), first_difference("ab", "abc"), first_difference("", ""), first_difference("", "a"), first_difference("xbc", "abc"),
                          first_difference("user: hi\n", "user: hi\n\n"), first_difference("a b", "a  b"), first_difference(TEXTS[0], TEXTS[0])],
                         [2, None, 2, 2, None, 0, 0, 9, 2, None], "the first place at which the two differ; a text that ends early differs at its end; None for the same text")

    def test_check_passes_every_chat_with_the_rule_and_none_as_shipped(self):
        self.assertEqual([check(CHATS, prompt_by_the_rule), check(CHATS, prompt_as_shipped)[0], check([], prompt_by_the_rule), check(CHATS[:1], prompt_by_the_rule), check(CHATS[2:3], prompt_as_shipped)[0]],
                         [(4, []), 0, (0, []), (1, []), 0])

    def test_check_reports_the_first_difference_of_each_chat(self):
        self.assertEqual(check(CHATS, prompt_as_shipped)[1], ["chat 1: at character 25 training has 'a', serving '\\n'", "chat 2: at character 33 training has 'a', serving '\\n'",
                                                               "chat 3: at character 27 training has 'a', serving '\\n'", "chat 4: at character 25 training has 'a', serving '\\n'"],
                         "the first difference of every chat is the empty line after its first message; the other two differences stand behind it")
        for chat, note in zip(CHATS, check(CHATS, prompt_as_shipped)[1]):
            place = int(note.split("character ")[1].split(" ")[0])
            self.assertEqual([render(chat, False)[:place], render(chat, False)[place]], [prompt_as_shipped(chat[:-1])[:place], "a"], "up to that place the two are the same")

    def test_check_catches_each_way_of_differing(self):
        got = {}
        for name in ("blank", "space", "no_end", "no_open", "capital", "system"):
            got[name] = check(CHATS, written(**{name: True}))
        self.assertEqual([got["blank"][0], got["space"], got["no_end"], got["no_open"][1][0], got["capital"][1][0], got["system"][1][0], [got[name][0] for name in got]],
                         [0, (0, ["chat 1: at character 36 training has 'r', serving ' '", "chat 2: at character 44 training has 'u', serving ' '", "chat 3: at character 99 training has 'w', serving ' '", "chat 4: at character 36 training has 'c', serving ' '"]),
                          (3, ["chat 3: at character 56 training has ' ', serving '\\n'"]), "chat 1: at character 25 training has 'a', serving ' '", "chat 1: at character 0 training has 'u', serving 'U'",
                          "chat 1: at character 0 training has 'u', serving 's'", [0, 0, 3, 0, 0, 0]],
                         "each difference alone fails every chat that it touches: a space after the last colon, a missing opening of the answer, capital letters, a system line; a missing end token after an earlier answer fails the one chat that has an earlier answer")
        self.assertEqual(check(CHATS, written()), (4, []), "a prompt that is written in another function, and written the same, passes")

    def test_check_needs_the_whole_text_and_not_only_a_beginning_of_it(self):
        chat = [("user", "is it on"), ("assistant", "yes"), ("user", "and now"), ("assistant", "yes")]

        def first_question_only(messages):
            return render(messages[:1], True)

        self.assertEqual([check([chat], first_question_only), check([chat], prompt_by_the_rule), render(chat, False)],
                         [(0, ["chat 1: at character 36 training has 'u', serving ''"]), (1, []), "user: is it on\nassistant: yes <end>\nuser: and now\nassistant: yes <end>\n"],
                         "a prompt that leaves out the later messages is followed by the right answer, and still the text goes on where serving has ended: that chat does not pass")

    def test_a_training_text_is_its_prompt_and_then_the_answer_at_every_answer(self):
        for chat, text in zip(CHATS, TEXTS):
            for place, (role, words) in enumerate(chat):
                if role == "assistant":
                    prompt = render(chat[:place], True)
                    self.assertTrue(text.startswith(prompt + f" {words} {END}\n"), "what serving shows the model at an answer is the beginning of the training text, and the answer follows")
        self.assertEqual([TEXTS[0][len(render(CHATS[0][:-1], True)):], render(CHATS[2][:1], True)], [" refunds take five days <end>\n", "user: can I change my plan\nassistant:"])

    def test_inputs_are_not_modified(self):
        chats = [list(chat) for chat in CHATS]
        check(CHATS, prompt_as_shipped)
        check(CHATS, prompt_by_the_rule)
        render(CHATS[2], True)
        self.assertEqual([list(chat) for chat in CHATS], chats)


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its render replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def render(messages, open_answer):")
        end = source.index("def cleaned(messages):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, source):
        result = run_source_alone(source)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the check passes for 2 of 4 chats; chat 2: at character 32 training has '\\n', serving ' '\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.check(starter.CHATS), (2, ["chat 2: at character 32 training has '\\n', serving ' '", "chat 3: at character 69 training has 'w', serving ' '"]),
                         "as shipped a message with a space and a line break at its end, and one with a space at its beginning, are written as they came")

    def test_starter_check_catches_a_version_that_cleans_only_the_end(self):
        body = self.ANSWER.replace("        words = words.strip()\n", "        words = words.rstrip()\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(self.edited_starter(body)), "NOT OK: the check passes for 3 of 4 chats; chat 3: at character 69 training has 'w', serving ' '", "a message can also begin with a space")

    def test_starter_check_catches_a_version_that_cleans_before_render_and_not_in_it(self):
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        old = "        served = render(chat[:-1], True) + "
        self.assertEqual(source.count(old), 1)
        self.assertEqual(self.first_line_of(source.replace(old, "        served = render(cleaned(chat[:-1]), True) + ")),
                         "NOT OK: render must clean both ends of every message itself; it wrote 'user:  hello there \\n\\nassistant:  hi  <end>\\n'", "the next caller that forgets to clean has the same trouble")

    def test_starter_check_catches_a_version_that_takes_every_space_out(self):
        body = self.ANSWER.replace("        words = words.strip()\n", '        words = words.replace(" ", "").replace("\\n", "")\n')
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(self.edited_starter(body)), "NOT OK: the check passes for 0 of 4 chats; chat 1: at character 40 training has 't', serving ' '",
                         "the spaces inside a message belong to it: the answer that follows the prompt has them")

    def test_starter_check_catches_a_version_that_cleans_only_what_the_user_wrote(self):
        body = self.ANSWER.replace("        words = words.strip()\n", '        if role == "user":\n            words = words.strip()\n')
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(self.edited_starter(body)), "NOT OK: render must clean both ends of every message itself; it wrote 'user: hello there\\nassistant:  hi  <end>\\n'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def render(messages, open_answer):
    lines = []
    for role, words in messages:
        while words[:1] in (" ", "\\n"):
            words = words[1:]
        while words[-1:] in (" ", "\\n"):
            words = words[:-1]
        if role == "assistant":
            words += " " + END
        lines.append(role + ": " + words + "\\n")
    if open_answer:
        lines.append("assistant:")
    return "".join(lines)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_cleans_both_ends_of_every_message_inside_render(self):
        module = practice_answer
        self.assertEqual([module.check(module.CHATS), module.render([("user", " hello there \n"), ("assistant", " hi ")], False), module.render([("user", "\n\n when does it start \n ")], True), module.render([("user", "a  b")], False),
                          module.render(module.CHATS[1][:-1], True), [module.render(chat, False) for chat in module.CHATS] == TEXTS, module.cleaned([("user", " a \n"), ("assistant", "b")]), module.render([], True),
                          module.first_difference("ab", "abc"), module.check([[("user", "a"), ("assistant", " b \n")]]), [words for chat in module.CHATS for role, words in chat if words != words.strip()]],
                         [(4, []), "user: hello there\nassistant: hi <end>\n", "user: when does it start\nassistant:", "user: a  b\n", "user: how do I reset my password\nassistant:", True, [("user", "a"), ("assistant", "b")], "assistant:", 2,
                          (1, []), ["how do I reset my password \n", " when does it start"]],
                         "the spaces and line breaks at both ends of a message are gone, those inside it stay, and the four chats give the training texts of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def render(messages, open_answer):"))
        self.assertEqual(segment(answer, "def cleaned(messages):"), segment(source, "def cleaned(messages):"))
        self.assertNotIn("strip()", segment(source, "def render(messages, open_answer):", "def cleaned(messages):"), "as shipped the practice file writes a message as it came")
        self.assertEqual([starter.CHATS, starter.END, [[(role, words.strip()) for role, words in chat] for chat in starter.CHATS]], [practice_answer.CHATS, END, CHATS],
                         "the practice file has the chats of the worked example, two of them with a stray space or line break")


class AnimationFixtures(unittest.TestCase):
    def test_chats_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chats.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"end": END, "chats": [[list(message) for message in chat] for chat in CHATS], "practice": {"chats": [[list(message) for message in chat] for chat in starter.CHATS]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        shipped, rule = trace["versions"]["shipped"], trace["versions"]["rule"]
        self.assertEqual([trace["texts"], shipped["places"], shipped["passed"], rule["places"], rule["passed"], rule["notes"], shipped["prompts"][0], rule["prompts"][0], trace["practice"]["shipped"]["places"], trace["practice"]["shipped"]["passed"],
                          trace["practice"]["answer"]],
                         [TEXTS, [25, 33, 27, 25], 0, [None] * 4, 4, [], "user: where is my refund\n\nassistant: ", "user: where is my refund\nassistant:", [None, 32, 69, None], 2, {"places": [None] * 4, "passed": 4, "notes": []}])


if __name__ == "__main__":
    unittest.main()
