"""The measurement of the rule, on a seeded day of usage records in four files.

2,000 customers with 1 to 30 requests each, written by four regions into
four files that are each sorted by customer (lesson_support.py). All of it
is made up. So the numbers below show what a job that reads the files one
after the other does to totals like these, and not what any real day of
usage looks like. Every total is added up with the lesson's own
groups_as_shipped and groups, and the files are put together with the read
of the practice files."""
import random
import unittest

from lesson_support import RUN, chained, files, truth
from sorted_groups import practice_answer, starter
from sorted_groups.solution import groups, groups_as_shipped, used

# Measured.
PINS = {
    # the records, the customers, the records of each file, the tokens that were used, and the customers whose
    # records are in one file and in several
    "day": [30794, 2000, [7608, 8289, 7608, 7289], 62224009, 375, 1625],
    # as shipped: the totals that are written, the customers in the table, those with a wrong total, those of them
    # whose total is too low, and the tokens that are billed
    "shipped": [4940, 2000, 1625, 1625, 23846156],
    # where the rule stops when the files are read one after the other
    "stopped": "record 7609 is c0001, after c1999: the stream is not sorted by customer",
    # with the files read in their common order: the records, the totals, and the tokens that are billed
    "merged": [30794, 2000, 62224009],
    # one record moved to the end of the stream: the customers with a wrong total as shipped, the tokens that the
    # customer is billed and those it used, and where the rule stops
    "one": [["c0988"], 1905, 56214, "record 30794 is c0988, after c1999: the stream is not sorted by customer"],
    # the records in no order: the customers with a wrong total as shipped, the tokens billed, and where the rule stops
    "mixed": [1938, 3989978, "record 2 is c0338, after c0388: the stream is not sorted by customer"],
    # the records grouped by customer in another order (the names read from the right), and with every second name
    # in capitals and sorted with no regard to case: where the rule stops
    "grouped": ["record 42 is c0100, after c1000: the stream is not sorted by customer", "record 14 is C0001, after c0000: the stream is not sorted by customer"],
    # another seed: the records, the customers with a wrong total as shipped, the tokens billed and used, and where
    # the rule stops
    "seeds": [31123, 1611, 25271805, 62861344, "record 8096 is c0002, after c1999: the stream is not sorted by customer"],
}


def stopped(stream):
    """The message with which groups refuses a stream, and an empty text when it does not."""
    try:
        groups(stream)
    except ValueError as error:
        return str(error)
    return ""


def merged(seed=RUN["seed"]):
    """The four files in their common order, put together two by two with the read of the practice answer."""
    four = [list(records) for records in files(seed)]
    return practice_answer.read(practice_answer.read(four[0], four[1]), practice_answer.read(four[2], four[3]))


def wrong(table, seed=RUN["seed"]):
    """The customers whose total in a table is not what they used."""
    return [customer for customer, tokens in truth(seed).items() if table.get(customer) != tokens]


class Measurements(unittest.TestCase):
    def test_the_seeded_day_is_30794_records_of_2000_customers_in_four_sorted_files(self):
        where = {}
        for at, records in enumerate(files()):
            for customer, tokens in records:
                where.setdefault(customer, set()).add(at)
        self.assertEqual([RUN, len(chained()), len(truth()), [len(records) for records in files()], used(chained()), sum(1 for regions in where.values() if len(regions) == 1), sum(1 for regions in where.values() if len(regions) > 1)],
                         [{"seed": 14801, "customers": 2000, "regions": 4}] + PINS["day"])
        self.assertTrue(all(list(records) == sorted(records, key=lambda record: record[0]) for records in files()), "every file is sorted by customer")
        self.assertTrue(files() is files() and files(RUN["seed"] + 1) != files() and sum(truth().values()) == used(chained()), "the same seed gives the same day")

    def test_as_shipped_1625_customers_get_a_wrong_total_and_38_percent_is_billed(self):
        shipped = groups_as_shipped(chained())
        table = dict(shipped)
        low = [customer for customer in wrong(table) if table[customer] < truth()[customer]]
        self.assertEqual([len(shipped), len(table), len(wrong(table)), len(low), sum(table.values()), round(100 * sum(table.values()) / used(chained()), 1)], PINS["shipped"] + [38.3],
                         "4,940 totals are written for 2,000 customers, and the table keeps the last of each: the 1,625 customers with records in several files are billed too little, and 38.3 percent of the tokens are billed")

    def test_the_rule_stops_at_the_first_record_of_the_second_file(self):
        self.assertEqual([stopped(chained()), len(files()[0]) + 1, stopped(starter.read(list(files()[0]), list(files()[1]))), stopped(list(files()[0]))], [PINS["stopped"], 7609, PINS["stopped"], ""],
                         "the first file is in order, and record 7,609, the first of the second file, is a customer that comes after a later one: the job stops there, and writes no total")

    def test_with_the_files_read_in_their_common_order_every_total_is_right(self):
        stream = merged()
        totals = groups(stream)
        self.assertEqual([len(stream), len(totals), sum(total for customer, total in totals), dict(totals) == truth(), sorted(stream) == sorted(chained()), stopped(stream)], PINS["merged"] + [True, True, ""],
                         "read with the practice answer, two files at a time, the four files give one stream in order, and one pass gives every customer the tokens it used")

    def test_one_record_out_of_place_costs_a_customer_most_of_its_total_and_is_found_at_the_end(self):
        stream = merged()
        moved = stream.pop(len(stream) // 2)
        stream.append(moved)
        table = dict(groups_as_shipped(stream))
        self.assertEqual([wrong(table), table[moved[0]], truth()[moved[0]], stopped(stream)], PINS["one"],
                         "one record at the end of the stream is enough: as shipped its customer is billed 1,905 tokens of 56,214. The rule finds it, at the last record of 30,794: it has read every record by then, "
                         "so nothing that was added up on the way may be given out before the pass has ended")

    def test_a_stream_in_no_order_is_stopped_at_its_second_record(self):
        rng = random.Random(RUN["seed"] + 7)
        stream = merged()
        for place in range(len(stream) - 1, 0, -1):
            other = int(rng.random() * (place + 1))
            stream[place], stream[other] = stream[other], stream[place]
        table = dict(groups_as_shipped(stream))
        self.assertEqual([len(wrong(table)), sum(table.values()), stopped(stream)], PINS["mixed"], "with the records in no order at all, 1,938 customers of 2,000 get a wrong total as shipped, and the rule stops at the second record")

    def test_a_stream_that_is_grouped_in_another_order_is_refused_though_its_totals_would_be_right(self):
        turned = sorted(merged(), key=lambda record: record[0][::-1])
        capitals = sorted([(customer.upper() if int(customer[1:]) % 2 else customer, tokens) for customer, tokens in merged()], key=lambda record: record[0].lower())
        self.assertEqual([stopped(turned), stopped(capitals), dict(groups_as_shipped(turned)) == truth(), len(groups_as_shipped(capitals))], PINS["grouped"] + [True, 2000],
                         "the rule asks for more than it needs: a stream whose customers each come in one run, in another order than that of Python, gives right totals in one pass and is refused all the same. "
                         "So is a stream that was sorted with no regard to capital letters")

    def test_another_seed_tells_the_same_story(self):
        seed = RUN["seed"] + 1
        table = dict(groups_as_shipped(chained(seed)))
        self.assertEqual([len(chained(seed)), len(wrong(table, seed)), sum(table.values()), used(chained(seed)), stopped(chained(seed)), dict(groups(merged(seed))) == truth(seed)], PINS["seeds"] + [True])


if __name__ == "__main__":
    unittest.main()
