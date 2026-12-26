"""Property checks and measurements behind the lesson page.

Seeded random nested records check what must always hold: every value of a
flat row can be read back out of its record, nothing is lost and nothing is
added, the CSV text reads back to the same cells, and the practice answer
equals flattening a record whose lists were replaced by their lengths. The
last group measures what shipped, and the limits of the worked example.
Everything is seeded, so every expectation here is stable."""
import random
import unittest

from lesson_support import leaves, random_record, reach, read_back, with_lists_counted
from flat_records import practice_answer
from flat_records.solution import RECORDS, columns, flatten, shipped_csv, to_csv


class Properties(unittest.TestCase):
    def test_every_value_can_be_read_back_and_none_is_lost_on_seeded_random_records(self):
        rng = random.Random(1501)
        total = 0
        for _ in range(300):
            record = random_record(rng)
            row = flatten(record)
            for name, value in row.items():
                self.assertEqual(reach(record, name), value)
            self.assertEqual(list(row.items()), leaves(record), "the same values in the same order as a walk with a stack")
            total += len(row)
        self.assertEqual(total, 1381)

    def test_the_csv_text_reads_back_to_the_same_cells(self):
        rng = random.Random(1511)
        for _ in range(100):
            rows = [flatten(random_record(rng)) for _ in range(rng.randint(1, 5))]
            names = columns(rows)
            if not names:
                continue
            back = read_back(to_csv(rows, names))
            self.assertEqual(len(back), len(rows))
            for row, read in zip(rows, back):
                self.assertEqual(read, {name: "" if row.get(name) is None else str(row[name]) for name in names})

    def test_the_columns_are_every_name_once_whatever_the_order_of_the_records(self):
        rng = random.Random(1523)
        for _ in range(100):
            rows = [flatten(random_record(rng)) for _ in range(rng.randint(1, 6))]
            names = columns(rows)
            self.assertEqual(len(names), len(set(names)))
            self.assertEqual(set(names), {name for row in rows for name in row})
            shuffled = list(rows)
            rng.shuffle(shuffled)
            self.assertEqual(sorted(columns(shuffled)), sorted(names))

    def test_counting_lists_equals_flattening_a_record_whose_lists_were_replaced_by_their_lengths(self):
        rng = random.Random(1531)
        shorter = 0
        for _ in range(300):
            record = random_record(rng)
            counted = practice_answer.flatten_counting(record)
            self.assertEqual(counted, flatten(with_lists_counted(record)))
            self.assertFalse(any(part.isdigit() for name in counted for part in name.split(".")), "no numbered column is left")
            shorter += len(counted) < len(flatten(record))
        self.assertGreater(shorter, 60)


class WhatShipped(unittest.TestCase):
    """The evaluation that separates a table with a column for every value from a table of the first record's columns."""

    def test_what_shipped_has_four_columns_where_the_records_hold_twelve(self):
        shipped = read_back(shipped_csv(RECORDS))
        self.assertEqual((list(shipped[0]), len(columns([flatten(record) for record in RECORDS]))), (["id", "model", "usage", "tools"], 12))
        self.assertEqual(shipped[0]["usage"], "{'input': 812, 'output': 96, 'cache': {'read': 0, 'write': 812}}")
        with self.assertRaises(ValueError) as caught:
            int(shipped[0]["usage"])
        self.assertIn("invalid literal for int()", str(caught.exception))

    def test_the_flat_table_can_be_added_up_after_it_is_read_back_as_text(self):
        rows = [flatten(record) for record in RECORDS]
        back = read_back(to_csv(rows, columns(rows)))
        self.assertEqual(sum(int(row["usage.input"]) for row in back), 2337)
        self.assertEqual(sum(int(row["usage.output"]) for row in back), 510)
        self.assertEqual(sum(int(row["usage.cache.read"] or 0) for row in back), 812)

    def test_the_request_that_failed_is_missing_from_what_shipped_because_of_where_it_stood(self):
        self.assertNotIn("error", shipped_csv(RECORDS))
        failed_first = [RECORDS[3]] + RECORDS[:3]
        self.assertEqual(shipped_csv(failed_first).splitlines()[0], "id,model,usage,tools,error", "with the failed request first, the column is there")
        rows = [flatten(record) for record in failed_first]
        self.assertEqual(sorted(columns(rows)), sorted(columns([flatten(record) for record in RECORDS])), "the flat table has the same columns in any order of the records")

    def test_an_empty_list_and_a_missing_list_look_the_same_in_the_flat_table(self):
        empty, missing = flatten({"id": "a", "tools": []}), flatten({"id": "a"})
        self.assertEqual(empty, missing, "a limit of the worked example")
        counting = practice_answer.flatten_counting
        self.assertEqual((counting({"id": "a", "tools": []}), counting({"id": "a"})), ({"id": "a", "tools.count": 0}, {"id": "a"}), "the practice variation tells them apart")

    def test_fifty_tool_calls_add_a_hundred_columns_and_one_with_a_count(self):
        record = {"id": "x", "tools": [{"name": "find_orders", "ms": position} for position in range(50)]}
        self.assertEqual((len(flatten(record)), len(practice_answer.flatten_counting(record))), (101, 2))

    def test_a_key_that_already_has_dots_can_collide(self):
        with self.assertRaises(ValueError) as caught:
            flatten({"gen_ai.usage.input_tokens": 5, "gen_ai": {"usage": {"input_tokens": 5}}})
        self.assertEqual(str(caught.exception), "two values want the column gen_ai.usage.input_tokens")
        self.assertEqual(flatten({"gen_ai.usage.input_tokens": 5}), {"gen_ai.usage.input_tokens": 5}, "by itself such a key is kept as it is")

    def test_a_record_nested_thousands_of_levels_deep_is_more_than_the_function_can_follow(self):
        def nested(levels):
            record = {"end": 1}
            for _ in range(levels):
                record = {"k": record}
            return record

        self.assertEqual(len(flatten(nested(400))), 1)
        with self.assertRaises(RecursionError):
            flatten(nested(3000))


if __name__ == "__main__":
    unittest.main()
