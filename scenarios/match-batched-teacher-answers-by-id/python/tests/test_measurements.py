"""The measurement of the rule, on seeded tickets.

2,000 seeded tickets asked ten in a call, and a teacher that makes seeded
faults (lesson_support.py): it leaves a ticket out, writes a label that is
none of the four, writes a ticket twice, swaps the labels of two
neighbours, and begins or ends a reply with a line that is no answer. The
functions that read the replies are the lesson's own; the seeded teacher
stands in the place of the teacher of a lesson file. All of it is made up.
So the numbers below show what a way of reading does with such faults, and
not how often a real teacher makes them. Every number was produced by
running the lesson's own functions."""
import random
import unittest

from lesson_support import LABELS, RATES, RUN, answer_another_way, measure, read_another_way, reply, seeded
from by_id import practice_answer, solution, starter

ZERO = {key: 0.0 for key in RATES}


def short(result):
    """Calls, labels that are not what the teacher says, texts among them that are no label, tickets with no
    label, and tickets asked again."""
    return [result["calls"], result["wrong"], result["no label"], result["none"], result["again"]]


class Measurements(unittest.TestCase):
    def test_the_run_is_2000_seeded_tickets_asked_ten_in_a_call(self):
        tickets, says = seeded()
        self.assertEqual([RUN, len(tickets), tickets[0], says["k0001"], [list(says.values()).count(label) for label in LABELS], RATES["skip"], RATES["preface"]],
                         [{"seed": 13101, "tickets": 2000, "size": 10}, 2000, ("k0001", "team login key report charge plan password report"), "login", [479, 488, 511, 522], 0.008, 0.04])
        self.assertTrue(seeded() is seeded() and seeded(RUN["seed"] + 1)[0][0] != tickets[0], "the same seed gives the same tickets")

    def test_by_position_155_labels_are_on_the_wrong_ticket(self):
        got = measure(solution, "shipped")
        self.assertEqual([short(got), got["labels"]], [[200, 155, 37, 12, 0], 1988],
                         "200 calls: 155 of 1,988 labels are not what the teacher says about that ticket, 37 of them are no label at all, and 12 tickets have none")

    def test_by_id_4_labels_are_wrong_and_39_tickets_are_asked_again(self):
        got = measure(solution, "rule")
        self.assertEqual([short(got), got["labels"], got["swapped"], got["conflicts"]], [[204, 4, 0, 0, 39], 2000, 2, 2],
                         "204 calls: every ticket has a label and 4 are not what the teacher says. 2 the teacher wrote under each other's ids, and 2 it wrote twice with the slip first")

    def test_a_check_of_the_count_alone_asks_whole_calls_again_and_still_stores_26_wrong_labels(self):
        got = measure(solution, "count")
        self.assertEqual([short(got), got["labels"]], [[231, 26, 21, 0, 310], 2000],
                         "a reply with the wrong number of lines is refused: 31 calls and 310 tickets asked again. 26 labels are still wrong, 21 of them texts that are no label, since a count does not look at what a line says")
        self.assertEqual([short(measure(solution, how, **{**ZERO, "skip": RATES["skip"]})) for how in ("shipped", "count", "rule")], [[200, 39, 0, 13, 0], [213, 0, 0, 0, 130], [202, 0, 0, 0, 13]],
                         "with tickets left out as the only fault a count is enough, and asks 130 tickets again where the ids ask 13")

    def test_the_larger_the_call_the_more_one_gap_shifts(self):
        self.assertEqual([[measure(solution, how, size=size)["wrong"] for size in (5, 10, 20, 50)] for how in ("shipped", "rule")], [[140, 155, 228, 440], [7, 4, 1, 0]],
                         "by position a call of 50 tickets leaves 440 labels on the wrong ticket; by id the size of a call does not matter in this way")

    def test_one_ticket_in_a_call_costs_three_times_the_words(self):
        batched, single, plain = measure(solution, "rule"), measure(solution, "rule", size=1), measure(solution, "shipped", size=1)
        self.assertEqual([batched["sent"], single["sent"], round(single["sent"] / batched["sent"], 2), batched["calls"], single["calls"], single["wrong"], short(plain)], [23302, 67220, 2.88, 204, 2036, 12, [2000, 123, 111, 9, 0]],
                         "the task is sent again with every ticket: 67,220 words where ten in a call send 23,302. And one in a call does not make a reply safe to take by position: 123 labels are wrong")

    def test_a_label_that_the_teacher_writes_under_the_wrong_id_cannot_be_seen(self):
        got = [measure(solution, how, **{**ZERO, "swap": 0.05}) for how in ("shipped", "count", "rule")]
        self.assertEqual([[one["wrong"], one["swapped"], one["again"]] for one in got], [[14, 14, 0], [14, 14, 0], [14, 14, 0]],
                         "when the teacher swaps the labels of two neighbours and the ids stay, all three ways of reading store 14 wrong labels and ask nothing again")

    def test_without_faults_the_ids_cost_words_and_nothing_else(self):
        got = [measure(solution, how, **ZERO) for how in ("shipped", "count", "rule")]
        self.assertEqual([[one["calls"], one["wrong"], one["none"], one["sent"], one["received"]] for one in got], [[200, 0, 0, 22837, 2000], [200, 0, 0, 22837, 2000], [200, 0, 0, 22837, 4000]],
                         "a teacher that makes no fault is read rightly either way; with ids its replies are twice as long, one word more on every line")
        faulty = [measure(solution, how) for how in ("shipped", "rule")]
        self.assertEqual([[one["sent"], one["received"]] for one in faulty], [[22837, 2080], [23302, 4152]])

    def test_the_practice_answer_asks_again_when_the_teacher_says_two_things(self):
        twice = {**ZERO, "twice": 0.10}
        shipped, answer = measure(starter, "rule", **twice), measure(practice_answer, "rule", **twice)
        self.assertEqual([short(shipped), shipped["conflicts"], short(answer), answer["conflicts"], short(measure(solution, "rule", **twice))], [[200, 13, 0, 0, 0], 17, [202, 0, 0, 0, 17], 17, [200, 13, 0, 0, 0]],
                         "the teacher writes a ticket twice with two labels in 17 calls, and in 13 of them the first line is the slip: taken as shipped, 13 wrong labels; with the answer none, for 17 tickets asked again")
        self.assertEqual([short(measure(starter, "rule")), short(measure(practice_answer, "rule"))], [[204, 4, 0, 0, 39], [205, 2, 0, 0, 41]], "with every fault at once the answer leaves the 2 labels that the teacher wrote under each other's ids")

    def test_other_seeded_runs_tell_the_same_story(self):
        self.assertEqual([[measure(solution, how, seed=seed)["wrong"] for how in ("shipped", "count", "rule")] for seed in (13102, 13103)], [[152, 27, 2], [150, 33, 4]])


class SeededProperties(unittest.TestCase):
    """The readers of the lesson against readings made another way (lesson_support.py), on seeded replies."""

    def test_read_is_the_reading_made_another_way(self):
        rng = random.Random(1311)
        tickets = list(seeded()[0][:40])
        for round_ in range(1500):
            batch = tickets[:int(rng.random() * 9)]
            lines = reply(rng, batch)
            self.assertEqual(solution.read(batch, lines), read_another_way(batch, lines), f"round {round_}: {lines}")
            self.assertEqual(starter.read(batch, lines), read_another_way(batch, lines), f"round {round_}: the practice file as shipped")

    def test_the_practice_answer_is_the_reading_made_another_way(self):
        rng = random.Random(1312)
        tickets = list(seeded()[0][:40])
        twice = 0
        for round_ in range(1500):
            batch = tickets[:int(rng.random() * 9)]
            lines = reply(rng, batch)
            found, strays = practice_answer.read(batch, lines)
            self.assertEqual(found, answer_another_way(batch, lines), f"round {round_}: {lines}")
            self.assertTrue(len(lines) - strays == len(found) and all(found[name] == solution.read(batch, lines)[0][name] for name in found), "every label of the answer is one that the worked example reads as well")
            twice += len(solution.read(batch, lines)[0]) - len(found)
        self.assertEqual(twice, 514, "in 1,500 seeded replies 514 ids come with two different labels, and the answer gives none of them a label")

    def test_every_ticket_has_a_label_or_is_given_back(self):
        tickets, says = seeded()
        heavy = {**RATES, "skip": 0.3, "garble": 0.1}
        for module in (solution, starter, practice_answer):
            for size in (3, 10):
                got = measure(module, "rule", size=size, **heavy)
                self.assertEqual(got["labels"] + got["none"], 2000, "a ticket has a label or is given back, and never both")
                self.assertEqual(got["no label"], 0, "nothing that is no label is ever stored")
        self.assertEqual([measure(solution, "rule", **heavy)["none"], measure(solution, "shipped", **heavy)["none"]], [98, 585], "when 3 tickets in 10 are left out, 98 are still without a label after three rounds, and are given back")


if __name__ == "__main__":
    unittest.main()
