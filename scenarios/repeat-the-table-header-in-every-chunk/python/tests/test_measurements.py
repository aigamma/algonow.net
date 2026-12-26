"""Seeded checks and the measurement of what shipped.

400 seeded tables with 7,647 rows in all (lesson_support.py): three to six
columns, and three to 117 rows, most tables short and a few long. They are cut
into chunks of at most eight lines both ways. Whether a row can be read is
counted the plain way: its chunk also holds the names of the columns. No
model is asked, so this says nothing about how well a model guesses the
meaning of a bare row. Every number below was produced by running the
lesson's own functions."""
import unittest

from lesson_support import RUN, as_sentences, by_lines_another_way, holds_header, pages, questions, tables, with_header_another_way
from table_chunks.solution import HEAD, SIZE, TABLE, by_lines, readable, with_header

BIG = RUN["size"]


def signs(chunks):
    """The characters of all chunks, with one for the end of each line."""
    return sum(len(line) + 1 for chunk in chunks for line in chunk)


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tables = tables()
        cls.rows = sum(len(lines) - HEAD for lines in cls.tables)
        cls.shipped = [by_lines(lines, BIG) for lines in cls.tables]
        cls.ruled = [with_header(lines, BIG) for lines in cls.tables]

    def test_the_tables_are_400_seeded_tables_with_7647_rows(self):
        sizes = [len(lines) - HEAD for lines in self.tables]
        self.assertEqual([RUN, len(self.tables), self.rows, min(sizes), max(sizes), sum(1 for lines in self.tables if len(lines) <= BIG), sorted({len(lines[0].split("|")) - 2 for lines in self.tables})],
                         [{"seed": 9601, "tables": 400, "size": 8, "questions": 2000}, 400, 7647, 3, 117, 146, [3, 4, 5, 6]], "146 of the 400 tables fit in one chunk of eight lines")
        self.assertTrue(tables() == self.tables and tables(seed=9602) != self.tables and all(len({len(line) for line in lines}) == 1 for lines in self.tables), "the same seed gives the same tables, and the lines of a table are equally long")

    def test_both_chunkers_are_the_ones_made_another_way_on_every_table(self):
        for lines, shipped, ruled in zip(self.tables, self.shipped, self.ruled):
            self.assertEqual(shipped, by_lines_another_way(lines, BIG))
            self.assertEqual(ruled, with_header_another_way(lines, BIG))
            self.assertEqual([[row for chunk in ruled for row in chunk[HEAD:]], all(chunk[:HEAD] == lines[:HEAD] and HEAD < len(chunk) <= BIG for chunk in ruled)], [lines[HEAD:], True])

    def test_by_lines_two_rows_in_seven_are_in_a_chunk_with_the_header(self):
        can = [readable(chunks, lines[:HEAD]) for chunks, lines in zip(self.shipped, self.tables)]
        self.assertEqual([sum(can), sum(len(chunks) for chunks in self.shipped), sum(1 for count, lines in zip(can, self.tables) if count == len(lines) - HEAD)], [2176, 1204, 146],
                         "2,176 of 7,647 rows; only in the 146 tables that fit in one chunk is every row with its header")

    def test_with_the_header_every_row_is_and_the_text_is_a_quarter_longer(self):
        lines = lambda all_chunks: sum(len(chunk) for chunks in all_chunks for chunk in chunks)
        self.assertEqual([sum(readable(chunks, table[:HEAD]) for chunks, table in zip(self.ruled, self.tables)), sum(len(chunks) for chunks in self.ruled), lines(self.shipped), lines(self.ruled), sum(signs(chunks) for chunks in self.shipped), sum(signs(chunks) for chunks in self.ruled)],
                         [7647, 1425, 8447, 10497, 404188, 501632], "all 7,647 rows, in 1,425 chunks where there were 1,204, and 501,632 characters where there were 404,188: 24 in 100 more")

    def test_a_question_about_one_cell_finds_a_chunk_that_can_be_read(self):
        asked = questions(self.tables)
        def can(all_chunks):
            return sum(1 for number, row in asked if any(self.tables[number][row] in chunk and self.tables[number][0] in chunk for chunk in all_chunks[number]))
        self.assertEqual([len(asked), can(self.shipped), can(self.ruled)], [2000, 1182, 2000], "of 2,000 questions about a row of a table drawn at random, 1,182 find a chunk with the names of the columns as shipped, and all 2,000 with the header")

    def test_prose_before_the_table_moves_the_cuts_and_can_part_the_header_from_every_row(self):
        with_prose = pages(self.tables)
        cut = [by_lines(page, BIG) for page in with_prose]
        can = [holds_header(chunks, lines) for chunks, lines in zip(cut, self.tables)]
        self.assertEqual([sum(1 for page, lines in zip(with_prose, self.tables) if len(page) > len(lines)), sum(can), sum(1 for count in can if count == 0)], [342, 1051, 100],
                         "with up to seven lines of prose before each table, 1,051 of 7,647 rows are in a chunk with their header, and on 100 of the 400 pages no row is")

    def test_the_size_of_a_chunk_trades_rows_without_a_header_for_headers_written_again(self):
        rows = []
        for size in (4, 8, 16, 32):
            shipped = [by_lines(lines, size) for lines in self.tables]
            ruled = [with_header(lines, size) for lines in self.tables]
            rows.append([sum(readable(chunks, lines[:HEAD]) for chunks, lines in zip(shipped, self.tables)), sum(len(chunks) for chunks in ruled), round(sum(signs(chunks) for chunks in ruled) / sum(signs(chunks) for chunks in shipped), 3)])
        self.assertEqual(rows, [[800, 3926, 1.832], [2176, 1425, 1.241], [3932, 767, 1.086], [5683, 505, 1.024]],
                         "in chunks of 4 lines 800 rows can be read as shipped and the header costs 83 in 100 more text; in chunks of 32 lines it is 5,683 rows and 2 in 100")

    def test_two_rivals_the_whole_table_as_one_chunk_and_each_row_as_a_sentence(self):
        over = [lines for lines in self.tables if len(lines) > BIG]
        sentences = [as_sentences(lines) for lines in self.tables]
        self.assertEqual([len(over), max(len(lines) for lines in self.tables), as_sentences(TABLE)[2], sum(len(line) + 1 for rows in sentences for line in rows), sum(len(rows) for rows in sentences)],
                         [254, 119, "plan Team: seats 25, gigabytes 60, euros 99", 472340, 7647],
                         "254 of the 400 tables have more than eight lines, the longest 119; as sentences the rows take 472,340 characters, 17 in 100 more than the tables and 6 in 100 less than with the header in chunks of eight lines")
        self.assertEqual([readable(by_lines(TABLE, SIZE), TABLE[:HEAD]), readable(with_header(TABLE, SIZE), TABLE[:HEAD])], [2, 7], "and the table of the lesson: 2 of 7, and 7 of 7")


if __name__ == "__main__":
    unittest.main()
