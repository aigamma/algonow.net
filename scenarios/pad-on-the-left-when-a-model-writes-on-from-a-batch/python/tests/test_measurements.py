"""The measurement of the rule, on 200 seeded prompts for a small stand-in model.

The stand-in is a table from the last two tokens of a row to the token
that most often followed them in 400 seeded texts; after a token it never
saw there, a pad among them, it ends the answer (lesson_support.py). All
of it is made up, and a real decoder looks at every token of a row. So
the numbers below show how many prompts of a batch are harmed by the side
of the pads, and not what a real model writes after a pad. Every batch is
padded with the lesson's own pad and written on with its own generate."""
import unittest

from lesson_support import END, PAD, RUN, model, prompts, texts
from left_pad import practice_answer, starter
from left_pad.solution import alone, generate, pad, same

# Measured.
PINS = {
    # the prompts, how many there are of 2, 3, 4, 5, and 6 tokens, the prompts for which the stand-in writes the
    # held out words when it is asked alone, and the prompts for which it writes nothing alone
    "world": [200, [39, 45, 36, 50, 30], 44, 13],
    # for batches of 2, 4, 8, and 16 prompts, with the pads on the right: the prompts that get what they get
    # alone, the prompts that are the longest of their batch and those of them that get it, and the empty answers
    "right": {2: [133, 132, 132, 80], 4: [71, 69, 69, 142], 8: [51, 44, 44, 162], 16: [46, 38, 38, 167]},
    # the prompts for which the held out words are written, with the pads on the right and on the left
    "score": {2: [36, 44], 4: [21, 44], 8: [15, 44], 16: [13, 44]},
    # the times the model is asked for a token for each row of a batch, counted once for a batch: one prompt at a
    # time, and in batches of 2, 4, 8, and 16
    "steps": [759, 479, 289, 170, 95],
    # batches of 8 in the order of the lengths of the prompts, with the pads on the right: the prompts that get
    # what they get alone, the pads, and the pads of the batches in the order the prompts came
    "sorted": [187, 13, 373],
    # a context of 2, 3, and 4 tokens: the prompts that are too long, and those that get the answer of the whole
    # prompt when they are cut at the end and when they are cut at the start
    "cut": {2: [161, 0, 161], 3: [116, 0, 116], 4: [80, 0, 80]},
    # another seed, batches of 8: the same as alone with the pads on the right and on the left, and the held out
    # words for each
    "seeds": [47, 200, 12, 33],
}


def asked(seed=RUN["seed"]):
    return [prompt for prompt, rest in prompts(seed)]


def batches(size, seed=RUN["seed"]):
    """The prompts in batches, in the order they came: for each batch the place of its first prompt and its prompts."""
    given = asked(seed)
    return [(start, given[start:start + size]) for start in range(0, len(given), size)]


def written(size, side, seed=RUN["seed"]):
    """What is written for every prompt when the prompts are padded in batches of a size."""
    out = []
    for start, batch in batches(size, seed):
        out += generate(model(seed), pad(batch, side), RUN["limit"])
    return out


class Measurements(unittest.TestCase):
    def test_the_seeded_world_is_200_prompts_and_a_stand_in_that_writes_44_of_them_right_alone(self):
        given = asked()
        wanted = alone(model(), given, RUN["limit"])
        rests = [rest for prompt, rest in prompts()]
        self.assertEqual([RUN, len(texts()), len(given), [sum(1 for prompt in given if len(prompt) == length) for length in (2, 3, 4, 5, 6)], same(wanted, rests), sum(1 for answer in wanted if not answer),
                          model()(["zebra", PAD]), model()([PAD]), model()(["zebra"])],
                         [{"seed": 14701, "texts": 600, "learned": 400, "limit": 12}, 600] + PINS["world"] + [END, END, END])
        self.assertTrue(model() is model() and texts(RUN["seed"] + 1) != texts(), "the same seed gives the same world")
        self.assertTrue(all(prompt + rest == list(text) for (prompt, rest), text in zip(prompts(), texts()[RUN["learned"]:])), "a prompt and the words that follow it are a held out text")

    def test_with_the_pads_on_the_right_only_the_longest_prompts_of_a_batch_get_their_answer(self):
        wanted = alone(model(), asked(), RUN["limit"])
        told = {}
        for size in (2, 4, 8, 16):
            got = written(size, "right")
            longest = [start + place for start, batch in batches(size) for place, prompt in enumerate(batch) if len(prompt) == max(len(other) for other in batch)]
            told[size] = [same(got, wanted), len(longest), sum(1 for place in longest if got[place] == wanted[place]), sum(1 for answer in got if not answer)]
            for place in range(len(got)):
                if place not in longest:
                    self.assertEqual(got[place], [], f"batches of {size}, prompt {place}: a row that ends with a pad gets no word")
        self.assertEqual(told, PINS["right"],
                         "in batches of 8 only 51 of 200 prompts get what they get alone: the 44 that are the longest of their batch, and 7 for which the stand-in writes nothing alone either. 162 answers are empty")

    def test_the_score_falls_from_44_to_15_with_the_pads_on_the_right(self):
        rests = [rest for prompt, rest in prompts()]
        told = {size: [same(written(size, "right"), rests), same(written(size, "left"), rests)] for size in (2, 4, 8, 16)}
        self.assertEqual(told, PINS["score"], "the stand-in writes the held out words for 44 prompts of 200; scored in batches of 8 with the pads on the right it gets 15, and the larger the batch the lower the score")

    def test_with_the_pads_on_the_left_every_prompt_gets_in_a_batch_what_it_gets_alone(self):
        wanted = alone(model(), asked(), RUN["limit"])
        for size in (2, 4, 8, 16, 200):
            self.assertEqual(written(size, "left"), wanted, f"batches of {size}")

    def test_batches_are_worth_it_170_steps_where_one_prompt_at_a_time_takes_759(self):
        wanted = alone(model(), asked(), RUN["limit"])
        steps = [sum(len(answer) + 1 for answer in wanted)]
        for size in (2, 4, 8, 16):
            steps.append(sum(max(len(answer) for answer in generate(model(), pad(batch, "left"), RUN["limit"])) + 1 for start, batch in batches(size)))
        self.assertEqual(steps, PINS["steps"],
                         "a decoder writes one token for every row of a batch in one step, so a batch takes the steps of its longest answer and one for its end: 170 steps in batches of 8, where one prompt at a time takes 759")

    def test_batches_of_prompts_of_one_length_need_few_pads(self):
        given = asked()
        wanted = alone(model(), given, RUN["limit"])
        order = sorted(range(len(given)), key=lambda place: (len(given[place]), place))
        right = pads = plain = 0
        for start in range(0, len(given), 8):
            places = order[start:start + 8]
            batch = [given[place] for place in places]
            got = generate(model(), pad(batch, "right"), RUN["limit"])
            right += sum(1 for at, place in enumerate(places) if got[at] == wanted[place])
            pads += sum(row.count(PAD) for row in pad(batch, "right"))
        for start, batch in batches(8):
            plain += sum(row.count(PAD) for row in pad(batch, "left"))
        self.assertEqual([right, pads, plain], PINS["sorted"],
                         "with the prompts in the order of their lengths, batches of 8 have 13 pads where they had 373, and even with the pads on the right 187 prompts of 200 get what they get alone")

    def test_a_prompt_cut_at_its_end_never_gets_the_answer_of_the_whole_prompt(self):
        given = asked()
        wanted = alone(model(), given, RUN["limit"])
        told = {}
        for width in (2, 3, 4):
            long = [place for place in range(len(given)) if len(given[place]) > width]
            full = [wanted[place] for place in long]
            at_end = alone(model(), [starter.fit(given[place], width) for place in long], RUN["limit"])
            at_start = alone(model(), [practice_answer.fit(given[place], width) for place in long], RUN["limit"])
            told[width] = [len(long), same(at_end, full), same(at_start, full)]
        self.assertEqual(told, PINS["cut"],
                         "with a context of 3 tokens 116 prompts are too long: cut at the end none gets the answer of the whole prompt, and cut at the start all do. "
                         "The stand-in looks at the last two tokens only, so nothing is lost here by the cut at the start; a real model loses what the first tokens said")

    def test_another_seed_tells_the_same_story(self):
        seed = RUN["seed"] + 1
        wanted = alone(model(seed), asked(seed), RUN["limit"])
        rests = [rest for prompt, rest in prompts(seed)]
        right, left = written(8, "right", seed), written(8, "left", seed)
        self.assertEqual([same(right, wanted), same(left, wanted), same(right, rests), same(left, rests)], PINS["seeds"])


if __name__ == "__main__":
    unittest.main()
