"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every list of chunks is
compared with one made another way, in which each line goes to the chunk
whose number is its place divided by the size (lesson_support.py). The seeded
tables and the measurement of what shipped live beside this file in
test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, by_lines_another_way, expected, holds_header, run_alone, run_source_alone, with_header_another_way
from table_chunks import practice_answer, starter
from table_chunks.solution import HEAD, SIZE, TABLE, by_lines, chunk_of, name_of, readable, with_header

HEADER, BODY = TABLE[:2], TABLE[2:]
TEAM = "| Team       | 25    | 60        | 99    |"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_table_of_seven_rows_under_a_header_of_two_lines(self):
        self.assertEqual([len(TABLE), {len(line) for line in TABLE}, [name_of(line) for line in TABLE], SIZE, HEAD, TABLE[4]],
                         [9, {42}, ["plan", "------------", "Free", "Starter", "Team", "Business", "Scale", "Campus", "Enterprise"], 4, 2, TEAM], "every line is as long as the others, so the columns stand under their names")
        self.assertEqual([[cell.strip() for cell in TABLE[0].split("|")[1:-1]], [cell.strip() for cell in TEAM.split("|")[1:-1]], set(TABLE[1]) == {"|", "-"}], [["plan", "seats", "gigabytes", "euros"], ["Team", "25", "60", "99"], True])

    def test_a_range_with_a_step_and_a_slice_past_the_end_cut_a_list_into_pieces(self):
        letters = ["a", "b", "c", "d", "e"]
        self.assertEqual([list(range(0, 5, 2)), list(range(0, 0, 2)), letters[4:6], letters[9:], letters[:2] + letters[4:], letters[:2] == ["a", "b"], "\n".join(["one", "two"]), "    " + "\n    ".join(["one", "two"])],
                         [[0, 2, 4], [], ["e"], [], ["a", "b", "e"], True, "one\ntwo", "    one\n    two"], "a slice that runs past the end gives what is there, and no error")
        rows = ["a"]
        rows += ["b", "c"]
        self.assertEqual([rows, "| Team | 25 |".split("|"), " Team ".strip(), "no bars".split("|"), f"{'x'!r}", "b" if len(["", "a", ""]) > 2 else ""], [["a", "b", "c"], ["", " Team ", " 25 ", ""], "Team", ["no bars"], "'x'", "b"])
        with self.assertRaises(ValueError) as caught:
            raise ValueError("no room")
        self.assertEqual(str(caught.exception), "no room")

    def test_what_shipped_cuts_the_lines_into_chunks_of_a_fixed_size(self):
        self.assertEqual([by_lines(TABLE, 4), by_lines(TABLE, 9), by_lines(TABLE, 20), by_lines([], 4), by_lines(["only"], 1)], [[TABLE[:4], TABLE[4:8], TABLE[8:]], [TABLE], [TABLE], [], [["only"]]])
        self.assertEqual([[len(chunk) for chunk in by_lines(TABLE, size)] for size in (1, 2, 3, 5)], [[1] * 9, [2, 2, 2, 2, 1], [3, 3, 3], [5, 4]])
        for size in range(1, 12):
            chunks = by_lines(TABLE, size)
            self.assertEqual(chunks, by_lines_another_way(TABLE, size))
            self.assertEqual([line for chunk in chunks for line in chunk], TABLE, "all lines, once, in their order")

    def test_with_header_begins_every_chunk_with_the_header_and_loses_no_row(self):
        self.assertEqual([with_header(TABLE, 4), with_header(TABLE, 3), with_header(TABLE, 9), with_header(TABLE, 50), with_header(TABLE[:2], 4), with_header(TABLE[:3], 4)],
                         [[HEADER + BODY[0:2], HEADER + BODY[2:4], HEADER + BODY[4:6], HEADER + BODY[6:]], [HEADER + [row] for row in BODY], [TABLE], [TABLE], [], [TABLE[:3]]])
        for size in range(3, 14):
            chunks = with_header(TABLE, size)
            self.assertEqual(chunks, with_header_another_way(TABLE, size))
            self.assertEqual([[row for chunk in chunks for row in chunk[2:]], all(chunk[:2] == HEADER for chunk in chunks), max(len(chunk) for chunk in chunks) <= size, all(len(chunk) > 2 for chunk in chunks)], [BODY, True, True, True],
                             "every row once and in its order, every chunk under the header, none too long, and none that is a header alone")

    def test_with_header_refuses_a_size_that_has_no_room_for_a_row(self):
        for size in (2, 1, 0, -3):
            with self.assertRaises(ValueError) as caught:
                with_header(TABLE, size)
            self.assertEqual(str(caught.exception), f"a chunk of {size} lines has no room for a row under the header")
        self.assertEqual(len(with_header(TABLE, 3)), 7, "three lines are enough: the header and one row")

    def test_name_of_and_chunk_of_find_the_chunk_that_holds_a_row(self):
        self.assertEqual([name_of(TEAM), name_of(TABLE[0]), name_of("The plans of Orbit."), name_of(""), name_of("a | b"), name_of("|  spaced  out  |")], ["Team", "plan", "", "", "", "spaced  out"], "a line that is no row of a table has no name")
        shipped, ruled = by_lines(TABLE, SIZE), with_header(TABLE, SIZE)
        self.assertEqual([chunk_of(shipped, "Team"), chunk_of(ruled, "Team"), chunk_of(shipped, "Enterprise"), chunk_of(ruled, "Nobody"), chunk_of([], "Team"), chunk_of(ruled, "plan") is ruled[0], chunk_of(ruled, "team"), chunk_of(ruled, "25"), chunk_of(ruled, "Tea")],
                         [TABLE[4:8], HEADER + TABLE[4:6], [TABLE[8]], None, None, True, None, None, None], "as shipped the chunk of Team begins with its row, and by the rule with the header; a number of a row or a part of its name is not its name")

    def test_readable_counts_the_rows_in_a_chunk_that_begins_with_the_header(self):
        self.assertEqual([readable(by_lines(TABLE, SIZE), HEADER), readable(with_header(TABLE, SIZE), HEADER), readable([], HEADER), readable([BODY], HEADER), readable([HEADER], HEADER)], [2, 7, 0, 0, 0])
        self.assertEqual([[readable(by_lines(TABLE, size), HEADER) for size in range(1, 12)], [readable(with_header(TABLE, size), HEADER) for size in range(3, 12)]], [[0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 7], [7] * 9],
                         "by lines only the rows of the first chunk, and in chunks of one or two lines none; with the header all seven at every size")
        for size in range(1, 12):
            self.assertEqual(readable(by_lines(TABLE, size), HEADER), holds_header(by_lines(TABLE, size), TABLE) if size > 1 else 0)

    def test_as_shipped_five_of_the_seven_rows_are_in_a_chunk_without_the_header(self):
        shipped = by_lines(TABLE, SIZE)
        self.assertEqual([len(shipped), [chunk[:2] == HEADER for chunk in shipped], [name_of(row) for chunk in shipped[1:] for row in chunk], len(BODY) - readable(shipped, HEADER)], [3, [True, False, False], ["Team", "Business", "Scale", "Campus", "Enterprise"], 5])

    def test_the_price_is_the_header_written_once_for_each_chunk(self):
        shipped, ruled = by_lines(TABLE, SIZE), with_header(TABLE, SIZE)
        lines = lambda chunks: sum(len(chunk) for chunk in chunks)
        self.assertEqual([len(shipped), len(ruled), lines(shipped), lines(ruled), lines(ruled) - lines(shipped), (len(ruled) - 1) * HEAD], [3, 4, 9, 15, 6, 6], "four chunks where there were three, and the header three more times")

    def test_the_rule_has_its_limits(self):
        page = ["The plans of Orbit.", "Prices are for a month."] + TABLE
        self.assertEqual([holds_header(by_lines(page, SIZE), TABLE), holds_header(by_lines(page[1:], SIZE), TABLE), by_lines(page, SIZE)[0]], [0, 1, page[:4]], "with two lines of prose before it, the header is the end of a chunk, and no row is with it")
        self.assertEqual([with_header(page, SIZE)[1][:2], readable(with_header(page, SIZE), HEADER)], [page[:2], 0], "the function has to be given the table alone: here it takes the prose for the header")
        wide = ["| " + " | ".join(f"column {number}" for number in range(40)) + " |", "|" + "---|" * 40, "| " + " | ".join("1" for number in range(40)) + " |"]
        self.assertEqual([len(with_header(wide, 4)), len(with_header(wide, 4)[0][0]) > 400], [1, True], "a chunk is counted in lines, so a table with many columns still gives long chunks")

    def test_inputs_are_not_modified(self):
        before = list(TABLE)
        lines = list(TABLE)
        shipped, ruled = by_lines(lines, SIZE), with_header(lines, SIZE)
        ruled[0].append("changed")
        shipped[0].append("changed")
        readable(ruled, HEADER)
        chunk_of(ruled, "Team")
        self.assertEqual([lines, TABLE, with_header(lines, SIZE)[0], by_lines(lines, SIZE)[0]], [before, before, before[:4], before[:4]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its with_caption replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def with_caption(caption, lines, size):")
        end = source.index("def name_of(row):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: every chunk begins with the caption; chunk 2 begins with 'names'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        chunks = starter.with_caption(starter.CAPTION, starter.TABLE, starter.SIZE)
        self.assertEqual([[len(chunk) for chunk in chunks], [chunk[0] == starter.CAPTION for chunk in chunks], chunks[0][1:] == TABLE[:5], starter.with_caption("c", TABLE[:2], 5)], [[6, 5, 3], [True, False, False], True, []],
                         "as shipped the caption is on the first chunk only, and that chunk has one line too many")

    def test_starter_check_catches_a_version_that_puts_the_caption_at_the_end(self):
        body = '''def with_caption(caption, lines, size):
    chunks = []
    for chunk in with_header(lines, size - 1):
        chunks.append(chunk + [caption])
    return chunks'''
        self.assertEqual(self.first_line_of(body), "NOT OK: every chunk begins with the caption; chunk 1 begins with 'names'")

    def test_starter_check_catches_a_version_that_leaves_no_room_for_the_caption(self):
        body = '''def with_caption(caption, lines, size):
    chunks = []
    for chunk in with_header(lines, size):
        chunks.append([caption] + chunk)
    return chunks'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a chunk has at most 5 lines, its caption counted; got 6")

    def test_starter_check_catches_a_version_that_steps_over_a_row(self):
        body = '''def with_caption(caption, lines, size):
    rows = size - HEAD - 1
    header, body = lines[:HEAD], lines[HEAD:]
    chunks = []
    for start in range(0, len(body), rows + 1):
        chunks.append([caption] + header + body[start:start + rows])
    return chunks'''
        self.assertEqual(self.first_line_of(body), "NOT OK: every row is in one chunk, in its order; got ['row 1', 'row 2', 'row 4']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def with_caption(caption, lines, size):
    rows = size - HEAD - 1
    if rows < 1:
        raise ValueError("no room for a row")
    top = [caption] + lines[:HEAD]
    chunks = []
    start = HEAD
    while start < len(lines):
        chunks.append(top + lines[start:start + rows])
        start += rows
    return chunks'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_begins_every_chunk_with_the_caption_and_the_header(self):
        cut = practice_answer.with_caption
        caption = practice_answer.CAPTION
        self.assertEqual([practice_answer.TABLE, starter.TABLE, practice_answer.SIZE, practice_answer.HEAD, caption == starter.CAPTION, "|" in caption], [TABLE, TABLE, 5, 2, True, False], "the practice has the table of the worked example, and a caption that is no row")
        chunks = cut(caption, TABLE, 5)
        self.assertEqual([chunks, practice_answer.chunk_of(chunks, "Team"), cut(caption, TABLE[:2], 5), cut(caption, TABLE, 10) == [[caption] + TABLE], len(cut(caption, TABLE, 4))],
                         [[[caption] + HEADER + BODY[0:2], [caption] + HEADER + BODY[2:4], [caption] + HEADER + BODY[4:6], [caption] + HEADER + BODY[6:]], [caption] + HEADER + BODY[2:4], [], True, 7])
        for size in range(4, 14):
            got = cut(caption, TABLE, size)
            self.assertEqual(got, with_header_another_way(TABLE, size, top=(caption,)))
            self.assertEqual([[row for chunk in got for row in chunk[3:]], max(len(chunk) for chunk in got) <= size, all(chunk[:3] == [caption] + HEADER for chunk in got)], [BODY, True, True])
        for size in (3, 2, 0):
            with self.assertRaises(ValueError):
                cut(caption, TABLE, size)
        self.assertEqual([practice_answer.with_header(TABLE, 4), practice_answer.name_of(caption), starter.name_of(caption)], [with_header(TABLE, 4), "", ""], "the practice has the with_header of the worked example, and its caption has no name")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def with_caption(caption, lines, size):"))
        self.assertEqual(segment(answer, "def name_of(row):"), segment(source, "def name_of(row):"))
        self.assertEqual(segment(source, "TABLE = [", "SIZE = "), segment(text, "TABLE = [", "SIZE = "), "the practice has the table of the worked example")
        self.assertEqual(segment(source, "def with_header(lines, size):", "def with_caption("), segment(text, "def with_header(lines, size):", "def name_of(row):"), "and its with_header")
        self.assertEqual(segment(source, "def name_of(row):", 'if __name__ == "__main__":'), segment(text, "def name_of(row):", "def readable(chunks, header):"), "and its two functions that find a row")
        self.assertIn("    chunks = with_header(lines, size)\n    if chunks:\n        chunks[0] = [caption] + chunks[0]\n    return chunks\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the chunks
    each way as the places of their lines in the table, the chunk that
    holds the row of Team, how many rows can be read each way, how many
    lines there are in all, and the practice variation."""
    def places(chunks):
        return [[TABLE.index(line) for line in chunk] for chunk in chunks]

    shipped, ruled = by_lines(TABLE, SIZE), with_header(TABLE, SIZE)
    answered = practice_answer.with_caption(practice_answer.CAPTION, practice_answer.TABLE, practice_answer.SIZE)
    as_shipped = starter.with_caption(starter.CAPTION, starter.TABLE, starter.SIZE)
    return {"size": SIZE, "head": HEAD, "rows": len(BODY), "lines": len(TABLE),
            "shipped": {"chunks": places(shipped), "team": shipped.index(chunk_of(shipped, "Team")), "readable": readable(shipped, HEADER), "lines": sum(len(chunk) for chunk in shipped)},
            "ruled": {"chunks": places(ruled), "team": ruled.index(chunk_of(ruled, "Team")), "readable": readable(ruled, HEADER), "lines": sum(len(chunk) for chunk in ruled)},
            "practice": {"size": practice_answer.SIZE, "chunks": len(answered), "begin": sum(1 for chunk in answered if chunk[0] == practice_answer.CAPTION), "longest": max(len(chunk) for chunk in answered),
                         "shipped": {"chunks": len(as_shipped), "begin": sum(1 for chunk in as_shipped if chunk[0] == starter.CAPTION), "longest": max(len(chunk) for chunk in as_shipped)}}}


class AnimationFixtures(unittest.TestCase):
    def test_table_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "table.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"table": TABLE, "size": SIZE, "head": HEAD, "caption": practice_answer.CAPTION, "practiceSize": practice_answer.SIZE})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["shipped"], trace["ruled"]], [{"chunks": [[0, 1, 2, 3], [4, 5, 6, 7], [8]], "team": 1, "readable": 2, "lines": 9}, {"chunks": [[0, 1, 2, 3], [0, 1, 4, 5], [0, 1, 6, 7], [0, 1, 8]], "team": 1, "readable": 7, "lines": 15}])
        self.assertEqual([trace["size"], trace["head"], trace["rows"], trace["lines"], trace["practice"]], [4, 2, 7, 9, {"size": 5, "chunks": 4, "begin": 4, "longest": 5, "shipped": {"chunks": 3, "begin": 1, "longest": 6}}])


if __name__ == "__main__":
    unittest.main()
