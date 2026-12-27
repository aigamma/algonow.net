"""The measurement of the rule, on seeded chats and a stand-in for a model.

300 seeded chats for training and 200 questions that are not in them word
for word (lesson_support.py). The stand-in for a fine-tuned model knows no
language: it continues a text from the longest ending, up to 12 tokens,
that it saw in the training texts, and when it knows no ending it writes
the token that was most common in them. All of it is made up. So the
numbers below show what a prompt that was never seen in training does to a
model that only continues text, and not how any real model answers. The
texts, the prompts, and the check are those of the lesson files; the
stand-in is only here."""
import functools
import os
import random
import unittest

from lesson_support import RUN, learn, most, reply, stray, tokens_of, world, written
from one_template import practice_answer, starter
from one_template.solution import END, check, first_difference, prompt_as_shipped, prompt_by_the_rule, render


@functools.lru_cache(maxsize=None)
def trained(seed=RUN["seed"], depth=RUN["depth"]):
    chats, questions, after = world(seed)
    return learn([render(chat, False) for chat in chats], depth)


def answers(serve, seed=RUN["seed"], depth=RUN["depth"]):
    """What the stand-in writes for every question of the run when the prompt is built by `serve`."""
    chats, questions, after = world(seed)
    return [reply(trained(seed, depth), serve(messages), depth=depth) for messages, answer in questions]


def right(serve, seed=RUN["seed"], depth=RUN["depth"]):
    chats, questions, after = world(seed)
    return sum(1 for (messages, answer), got in zip(questions, answers(serve, seed, depth)) if got == answer)


def right_after_a_turn(serve):
    chats, questions, after = world()
    return sum(1 for messages, answer in after if reply(trained(), serve(messages)) == answer)


class Measurements(unittest.TestCase):
    def test_the_run_is_300_seeded_chats_and_200_questions(self):
        chats, questions, after = world()
        texts = {render(chat, False) for chat in chats}
        self.assertEqual([RUN, len(chats), sum(1 for chat in chats if len(chat) == 4), len(questions), len(after), chats[0], questions[0], sum(1 for messages, answer in questions if render(messages + (("assistant", answer),), False) in texts),
                          len(trained()[0]), sum(trained()[1].values()), most(trained()[1])],
                         [{"seed": 13501, "chats": 300, "questions": 200, "second": 0.2, "depth": 12, "limit": 24}, 300, 53, 200, 60, (("user", "where can I pause the workspace"), ("assistant", "set a pause date in workspace settings")),
                          ((("user", "how can we cancel a project"),), "press cancel twice on the project page"), 0, 19828, 6548, "\n"],
                         "300 chats, 53 of them with a second question; none of the 200 questions is in a training chat word for word; the stand-in holds 19,828 endings from 6,548 tokens")
        self.assertTrue(world() is world() and world(RUN["seed"] + 1)[0][0] != chats[0], "the same seed gives the same chats")

    def test_with_the_rule_the_stand_in_answers_every_question(self):
        chats, questions, after = world()
        self.assertEqual([right(prompt_by_the_rule), right_after_a_turn(prompt_by_the_rule), check(chats, prompt_by_the_rule), len(set(answers(prompt_by_the_rule)))], [200, 60, (300, []), 102],
                         "with the prompt of the rule the stand-in answers 200 of 200 questions as the training texts would, and 60 of 60 that come after an earlier question; the check passes for 300 of 300 chats")

    def test_as_shipped_the_stand_in_gives_one_answer_to_every_question(self):
        chats, questions, after = world()
        got = answers(prompt_as_shipped)
        self.assertEqual([right(prompt_as_shipped), right_after_a_turn(prompt_as_shipped), set(got), check(chats, prompt_as_shipped)[0], check(chats, prompt_as_shipped)[1][0]],
                         [0, 0, {"\nassistant: send an invite under profile"}, 0, "chat 1: at character 38 training has 'a', serving '\\n'"],
                         "with the prompt that shipped the stand-in writes the same thing after all 200 questions: a line break, the name of its role, and one answer, whatever the question; the check passes for 0 of 300 chats")

    def test_one_difference_alone_is_enough(self):
        got = {}
        for name in ("blank", "space", "capital"):
            serve = written(**{name: True})
            got[name] = [right(serve), len(set(answers(serve))), check(world()[0], serve)[0]]
        self.assertEqual(got, {"blank": [1, 1, 0], "space": [0, 1, 0], "capital": [0, 1, 0]},
                         "an empty line between the messages, a space after the last colon, or capital letters in the names of the roles: each alone leaves the stand-in with one answer for all 200 questions, right for 1 or for none")

    def test_without_the_opening_the_answer_stands_behind_the_name_of_the_role(self):
        chats, questions, after = world()
        serve = written(no_open=True)
        got = answers(serve)
        self.assertEqual([right(serve), sum(1 for (messages, answer), reply_ in zip(questions, got) if reply_ == "assistant: " + answer), check(chats, serve)[0]], [0, 200, 0],
                         "a prompt that does not open the answer: the stand-in writes the name of the role itself and then the right answer, 200 times of 200, and none of the replies is the answer alone")

    def test_the_check_refuses_two_differences_that_the_stand_in_does_not_mind(self):
        chats, questions, after = world()
        history, system = written(no_end=True), written(system=True)
        self.assertEqual([right(history), right_after_a_turn(history), check(chats, history)[0], check(chats, history)[1][0], right(system), right_after_a_turn(system), check(chats, system)[0]],
                         [200, 60, 247, "chat 6: at character 93 training has ' ', serving '\\n'", 200, 60, 0],
                         "no end token after an earlier answer, or a system line in front: the stand-in answers all the same, because it only looks at the ending of the text; the check refuses the 53 chats with an earlier answer, and every chat with the system line")

    def test_stray_spaces_and_line_breaks_cost_the_practice_file_fifteen_answers(self):
        chats, questions, after = world()
        messy = stray(chats, 1351)
        asked = stray([messages for messages, answer in questions], 1352)
        got = []
        for module in (starter, practice_answer):
            self.assertEqual([module.render(module.cleaned(chat), False) for chat in messy], [render(chat, False) for chat in chats], "the training texts are those of the run: the training script cleaned every message")
            replies = [reply(trained(), module.render(raw, True)) for raw in asked]
            got.append([module.check(messy)[0], sum(1 for (messages, answer), reply_ in zip(questions, replies) if reply_ == answer),
                        sum(1 for (messages, answer), raw, reply_ in zip(questions, asked, replies) if raw != messages and reply_ == answer)])
        self.assertEqual([sum(1 for one, other in zip(chats, messy) if one != other), sum(1 for (messages, answer), raw in zip(questions, asked) if raw != messages), got], [28, 21, [[272, 185, 6], [300, 200, 21]]],
                         "28 chats and 21 questions have a space or a line break at an end of a message. As the practice file shipped, the check passes for 272 of 300 chats and the stand-in answers 185 of 200 questions; with the answer, 300 and 200")

    def test_training_on_both_ways_of_writing_does_not_cover_a_prompt_that_ends_with_a_space(self):
        chats, questions, after = world()
        one = [render(chat, False) for chat in chats]
        both = one + [prompt_as_shipped(chat[:-1]) + f"{chat[-1][1]} {END}\n" for chat in chats]
        model = learn(both)
        got = {}
        for name, serve in (("rule", prompt_by_the_rule), ("shipped", prompt_as_shipped), ("blank", written(blank=True)), ("capital", written(capital=True))):
            got[name] = sum(1 for messages, answer in questions if reply(model, serve(messages)) == answer)
        self.assertEqual([sum(len(tokens_of(text)) for text in one), sum(len(tokens_of(text)) for text in both), got, both[300]],
                         [6548, 13449, {"rule": 200, "shipped": 0, "blank": 191, "capital": 0}, "user: where can I pause the workspace\n\nassistant: set a pause date in workspace settings <end>\n"],
                         "a stand-in trained on every chat in both ways of writing, at twice the tokens, answers 191 of 200 questions after a prompt with the empty line alone, and still none after the prompt that shipped: "
                         "in a full text the space after the colon belongs to the next word, and at the end of a prompt it is a token by itself")

    def test_other_seeded_runs_tell_the_same_story(self):
        self.assertEqual([[right(prompt_by_the_rule, seed), right(prompt_as_shipped, seed), check(world(seed)[0], prompt_by_the_rule)[0], check(world(seed)[0], prompt_as_shipped)[0]] for seed in (13502, 13503)], [[200, 0, 300, 0], [200, 0, 300, 0]])

    def test_the_stand_in_needs_a_long_ending_to_answer_at_all(self):
        self.assertEqual([[right(prompt_by_the_rule, RUN["seed"], depth), right(prompt_as_shipped, RUN["seed"], depth)] for depth in (4, 8, 12)], [[5, 0], [145, 0], [200, 0]],
                         "a limit of the stand-in, and not of the rule: with endings of up to 8 tokens it answers 145 of 200 questions with the right prompt, and with 4 tokens 5")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded texts."""

    def test_first_difference_is_the_length_of_the_common_beginning(self):
        rng = random.Random(1351)
        for round_ in range(400):
            one = "".join("ab \n"[int(rng.random() * 4)] for _ in range(int(rng.random() * 12)))
            other = one[:int(rng.random() * (len(one) + 1))] + "".join("ab \n"[int(rng.random() * 4)] for _ in range(int(rng.random() * 4)))
            shared = len(os.path.commonprefix([one, other]))
            self.assertEqual(first_difference(one, other), None if one == other else shared, f"round {round_}: {one!r} and {other!r}")
            self.assertEqual(first_difference(one, other), first_difference(other, one))

    def test_every_seeded_text_is_its_prompt_and_then_the_answer_at_every_answer(self):
        chats, questions, after = world()
        for chat in chats:
            text = render(chat, False)
            for place, (role, words) in enumerate(chat):
                if role == "assistant":
                    self.assertTrue(text.startswith(render(chat[:place], True) + f" {words} {END}\n"))
        self.assertEqual([sum(render(chat, False).count(END) for chat in chats), sum(render(chat, False).count("\n") for chat in chats)], [353, 706], "an end token for each of the 353 answers, and a line for each of the 706 messages")

    def test_the_stand_in_repeats_what_it_was_trained_on(self):
        chats, questions, after = world()
        for chat in chats[:120]:
            for place, (role, words) in enumerate(chat):
                if role == "assistant":
                    self.assertEqual(reply(trained(), render(chat[:place], True)), words)
        self.assertEqual([reply(trained(), ""), reply(trained(), "user:", limit=3), reply(trained(), "") == answers(prompt_as_shipped)[0]], ["\nassistant: send an invite under profile", "how can we", True],
                         "after nothing at all it writes the most common token, a line break, and goes on from there along the most worn path: the same thing that it writes after the prompt that shipped")

    def test_the_tokens_of_the_stand_in_join_back_to_the_text(self):
        chats, questions, after = world()
        for chat in chats[:60]:
            for text in (render(chat, False), prompt_as_shipped(chat[:-1]), render(chat[:-1], True)):
                self.assertEqual("".join(tokens_of(text)), text)
        self.assertEqual([tokens_of("user: where is it\nassistant: here <end>\n"), tokens_of("assistant: "), tokens_of("a\n\nb"), tokens_of("")],
                         [["user:", " where", " is", " it", "\n", "assistant:", " here", " <end>", "\n"], ["assistant:", " "], ["a", "\n", "\n", "b"], []],
                         "a word carries the space before it, a line break is a token, and a space with no word after it is a token that no training text has")


if __name__ == "__main__":
    unittest.main()
