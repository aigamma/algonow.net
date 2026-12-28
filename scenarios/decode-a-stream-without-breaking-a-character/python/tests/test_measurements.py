"""What the lesson's functions do on seeded replies in three kinds of writing.

The replies and the lengths of the reads are made up (lesson_support.py says
how), and the numbers below were read off a run and are pinned here, so that
a change to the lesson's functions that changes what a customer sees is
seen. The tests call reads_of, decoded_alone, decoded_in_step and marks of
solution.py, and relayed of the two practice files."""
import random
import unittest

from lesson_support import KINDS, RUN, inside, measured, world
from stream_decode import practice_answer, solution, starter


def column(found, key):
    return {kind: found[kind][key] for kind in KINDS}


class Measurements(unittest.TestCase):
    def test_the_seeded_world_has_3000_replies_in_three_kinds_of_writing(self):
        found, replies = measured(), world()
        widest = {kind: max(len(character.encode("utf-8")) for one, text, data, cuts in replies if one == kind for character in text) for kind in KINDS}
        lengths = [end - start for kind, text, data, cuts in replies for start, end in zip((0,) + cuts[:-1], cuts)]
        self.assertEqual([RUN, len(replies), column(found, "replies"), column(found, "characters"), column(found, "bytes"), column(found, "reads"), sum(column(found, "reads").values()), widest, min(lengths), max(lengths),
                          all(text.encode("utf-8") == data and list(cuts) == sorted(set(cuts)) and 0 < cuts[0] and cuts[-1] < len(data) for kind, text, data, cuts in replies),
                          {kind: round(100 * sum(1 for one, text, data, cuts in replies if one == kind for byte in data if byte > 127) / found[kind]["bytes"], 1) for kind in KINDS}],
                         [{"seed": 15801, "replies": 3000, "least": 20, "most": 60, "shortest": 4, "longest": 32}, 3000, {"plain": 1000, "accents": 1000, "wide": 1000}, {"plain": 199643, "accents": 202693, "wide": 186581},
                          {"plain": 199643, "accents": 215469, "wide": 236618}, {"plain": 11738, "accents": 12591, "wide": 13779}, 38108, {"plain": 1, "accents": 3, "wide": 4}, 4, 32, True, {"plain": 0.0, "accents": 11.4, "wide": 31.3}],
                         "a plain reply has a byte for every character; in a reply with accents 11.4 percent of the bytes belong to a character of more than one byte, and in a wide one 31.3 percent")

    def test_as_shipped_no_plain_reply_is_damaged_and_1391_of_the_2000_others_are(self):
        found = measured()
        self.assertEqual([column(found, "damaged"), column(found, "marks"), column(found, "cuts inside"), sum(column(found, "damaged").values()), sum(column(found, "marks").values())],
                         [{"plain": 0, "accents": 479, "wide": 912}, {"plain": 0, "accents": 1329, "wide": 6925}, {"plain": 0, "accents": 647, "wide": 2700}, 1391, 8254],
                         "decoded read by read, 479 of 1,000 replies with accents and 912 of 1,000 wide ones reach the customer with marks in them, 8,254 marks in all; a reply in the letters of English alone is never damaged, which is how this ships unseen")

    def test_the_marks_are_those_of_a_separate_count(self):
        by_hand = {kind: 0 for kind in KINDS}
        for kind, text, data, cuts in world():
            reads = solution.reads_of(data, list(cuts))
            self.assertEqual("".join(solution.decoded_alone(reads)) != text, any(inside(data, cut) for cut in cuts), "a reply is damaged when a cut falls inside a character, and only then")
            for cut in cuts:
                if inside(data, cut):
                    after = 0
                    while cut + after < len(data) and 0x80 <= data[cut + after] <= 0xBF:
                        after += 1
                    by_hand[kind] += 1 + after
        self.assertEqual(by_hand, column(measured(), "marks"), "a cut inside a character makes one mark for the bytes before it and one for each byte after it")

    def test_with_the_rule_every_reply_arrives_whole_and_at_most_three_bytes_wait(self):
        found = measured()
        self.assertEqual([column(found, "whole"), column(found, "kept reads"), column(found, "kept reads") == column(found, "cuts inside"), column(found, "most kept"), sum(column(found, "kept reads").values())],
                         [{"plain": 1000, "accents": 1000, "wide": 1000}, {"plain": 0, "accents": 647, "wide": 2700}, True, {"plain": 0, "accents": 2, "wide": 3}, 3347],
                         "all 3,000 replies arrive as they were sent; bytes wait for the next read after 3,347 of 38,108 reads, exactly those that end inside a character, and never more than three")

    def test_decoding_each_read_strictly_raises_for_the_replies_that_the_other_way_damages(self):
        raising = {kind: 0 for kind in KINDS}
        for kind, text, data, cuts in world():
            try:
                for read in solution.reads_of(data, list(cuts)):
                    read.decode("utf-8")
            except UnicodeDecodeError:
                raising[kind] += 1
        self.assertEqual(raising, column(measured(), "damaged"), "without a mark for what cannot be read, the same 1,391 replies are lost whole")

    def test_a_stream_that_stops_inside_a_character_is_an_error_and_no_other_is(self):
        rng = random.Random(RUN["seed"] + 7)
        stopped = {kind: [0, 0] for kind in KINDS}
        for kind, text, data, cuts in world():
            stop = rng.randrange(1, len(data))
            part = solution.reads_of(data[:stop], [cut for cut in cuts if cut < stop])
            try:
                texts = solution.decoded_in_step(part)
                seen = False
                self.assertEqual("".join(texts).encode("utf-8"), data[:stop])
            except UnicodeDecodeError as error:
                seen = True
                self.assertEqual(error.reason, "unexpected end of data")
            self.assertEqual(seen, inside(data, stop))
            stopped[kind][0] += inside(data, stop)
            stopped[kind][1] += seen
        self.assertEqual(stopped, {"plain": [0, 0], "accents": [55, 55], "wide": [191, 191]}, "of 3,000 streams that stop at a seeded byte, 246 stop inside a character, and the rule raises for those 246 and for no other")

    def test_reads_as_short_as_a_token_damage_nearly_every_reply_that_is_not_plain(self):
        found = measured(shortest=1, longest=8)
        self.assertEqual([column(found, "reads"), column(found, "cuts inside"), column(found, "damaged"), column(found, "marks"), column(found, "whole"), column(found, "most kept")],
                         [{"plain": 45015, "accents": 48601, "wide": 52075}, {"plain": 0, "accents": 2953, "wide": 10878}, {"plain": 0, "accents": 913, "wide": 998}, {"plain": 0, "accents": 6082, "wide": 26293},
                          {"plain": 1000, "accents": 1000, "wide": 1000}, {"plain": 0, "accents": 2, "wide": 3}],
                         "with reads of 1 to 8 bytes, the size of a token, 913 of 1,000 replies with accents and 998 of 1,000 wide ones are damaged as shipped; with the rule all arrive whole")

    def test_the_practice_answer_gives_one_mark_for_a_bad_byte_and_the_rest_of_the_reply(self):
        rng = random.Random(RUN["seed"] + 9)
        right = shaped = lost = 0
        for kind, text, data, cuts in world():
            place = rng.randrange(0, len(text) + 1)
            where = len(text[:place].encode("utf-8"))
            broken = data[:where] + b"\xff" + data[where:]
            stream = solution.reads_of(broken, [cut + (cut > where) for cut in cuts])
            got = practice_answer.relayed(stream)
            right += "".join(got) == text[:place] + "\ufffd" + text[place:]
            shaped += len(got) == len(stream) + 1
            try:
                starter.relayed(stream)
            except UnicodeDecodeError:
                lost += 1
        self.assertEqual([right, shaped, lost], [3000, 3000, 3000], "with one byte that is no UTF-8 between two characters, the answer gives every reply with one mark in that place; as the starter ships, all 3,000 replies are lost")

    def test_another_seed_tells_the_same_story(self):
        found = measured(15802)
        self.assertEqual([column(found, "damaged"), column(found, "marks"), column(found, "whole"), column(found, "kept reads") == column(found, "cuts inside"), column(found, "most kept")],
                         [{"plain": 0, "accents": 475, "wide": 915}, {"plain": 0, "accents": 1421, "wide": 6664}, {"plain": 1000, "accents": 1000, "wide": 1000}, True, {"plain": 0, "accents": 2, "wide": 3}])


if __name__ == "__main__":
    unittest.main()
