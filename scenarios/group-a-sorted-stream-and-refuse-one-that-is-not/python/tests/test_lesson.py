"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the records of the lesson and on small inputs made for one
purpose each. The same functions on a seeded day of 30,794 records in four
files are measured in test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from sorted_groups import practice_answer, starter
from sorted_groups.solution import STREAM, groups, groups_as_shipped, told, used

IN_ORDER = [("acme", 2400), ("birch", 1200), ("cedar", 2300), ("dune", 900)]


def stopped(function, stream):
    """The message of the ValueError that a function raises for a stream, and an empty text when it raises none."""
    try:
        function(stream)
    except ValueError as error:
        return str(error)
    return ""


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_records_of_two_sorted_files(self):
        first, second = STREAM[:5], STREAM[5:]
        self.assertEqual([len(STREAM), [customer for customer, tokens in first], [customer for customer, tokens in second], first == sorted(first, key=lambda record: record[0]), second == sorted(second, key=lambda record: record[0]),
                          STREAM == sorted(STREAM, key=lambda record: record[0]), used(STREAM), sorted(set(customer for customer, tokens in first) & set(customer for customer, tokens in second))],
                         [8, ["acme", "acme", "birch", "cedar", "cedar"], ["acme", "birch", "dune"], True, True, False, 6800, ["acme", "birch"]],
                         "five records of a first file and three of a second, each sorted by customer, and not sorted when one is read after the other; acme and birch are in both files")

    def test_the_python_constructs_do_what_the_page_says(self):
        seen = []
        for place, (customer, tokens) in enumerate([("a", 1), ("b", 2)], start=1):
            seen.append((place, customer, tokens))
        nothing = None
        caught = ""
        try:
            raise ValueError("record 2 is out of place")
        except ValueError as error:
            caught = str(error)
        flow = []
        try:
            flow.append("before")
            int("x")
            flow.append("after")
        except ValueError:
            flow.append("caught")
        table = dict([("a", 1), ("b", 2), ("a", 3)])
        self.assertEqual([seen, nothing is None, nothing is not None, "acme" < "birch", "acme" < "acorn", "Zed" < "acme", "c10" < "c9", "c0010" < "c0009", caught, flow, table, list(table), sorted(table.items()), sum(table.values()),
                          sorted([("b", 1), ("a", 9), ("a", 2)]), told([("a", 1)]), "x" != None],
                         [[(1, "a", 1), (2, "b", 2)], True, False, True, True, True, True, False, "record 2 is out of place", ["before", "caught"], {"a": 3, "b": 2}, ["a", "b"], [("a", 3), ("b", 2)], 5, [("a", 2), ("a", 9), ("b", 1)], "a 1", True],
                         "a pair can be taken apart in the for line, also beside the place that enumerate counts; text is compared letter by letter, and a capital letter comes before every small one; "
                         "raise stops a function and except takes the error up, with its message as text; dict of a list of pairs keeps the last value of a key")

    def test_as_shipped_a_customer_that_comes_twice_gets_two_totals_and_the_table_keeps_the_last(self):
        shipped = groups_as_shipped(STREAM)
        table = dict(shipped)
        self.assertEqual([shipped, table, sum(table.values()), used(STREAM), groups_as_shipped([]), groups_as_shipped([("a", 1)]), groups_as_shipped([("a", 1), ("b", 2), ("a", 3)]), groups_as_shipped([("b", 1), ("a", 2)]),
                          groups_as_shipped([("a", 1), ("a", 2), ("b", 5)]), stopped(groups_as_shipped, STREAM)],
                         [[("acme", 2000), ("birch", 500), ("cedar", 2300), ("acme", 400), ("birch", 700), ("dune", 900)], {"acme": 400, "birch": 700, "cedar": 2300, "dune": 900}, 4300, 6800, [], [("a", 1)], [("a", 1), ("b", 2), ("a", 3)],
                          [("b", 1), ("a", 2)], [("a", 3), ("b", 5)], ""],
                         "six totals are written for four customers, and the table keeps the last of each: acme is billed 400 tokens where it used 2,400, and 4,300 tokens are billed of 6,800. Nothing is refused")

    def test_groups_gives_one_total_for_every_customer_of_a_sorted_stream(self):
        self.assertEqual([groups(sorted(STREAM)), groups([]), groups([("acme", 5)]), groups([("a", 1), ("b", 2), ("b", 3)]), groups([("a", 1), ("a", 2)]), groups([("a", 0), ("b", 0)]), groups(iter([("a", 1), ("b", 2)])),
                          groups([("Zed", 1), ("acme", 2)]), groups_as_shipped(sorted(STREAM))],
                         [IN_ORDER, [], [("acme", 5)], [("a", 1), ("b", 5)], [("a", 3)], [("a", 0), ("b", 0)], [("a", 1), ("b", 2)], [("Zed", 1), ("acme", 2)], IN_ORDER],
                         "one total for every customer, the last one too, which is written after the loop; a stream that can be read only once will do")
        # On seeded sorted streams the totals are those of a dictionary, in the order of the customers.
        rng = random.Random(1481)
        for round_ in range(300):
            stream = sorted([(f"c{int(rng.random() * 6)}", int(rng.random() * 100)) for _ in range(int(rng.random() * 14))], key=lambda record: record[0])
            want = {}
            for customer, tokens in stream:
                want[customer] = want.get(customer, 0) + tokens
            self.assertEqual([groups(stream), groups_as_shipped(stream)], [sorted(want.items()), sorted(want.items())], f"round {round_}")

    def test_groups_refuses_a_stream_that_is_not_sorted_and_says_where(self):
        self.assertEqual([stopped(groups, STREAM), stopped(groups, sorted(STREAM)), stopped(groups, [("b", 1), ("a", 2)]), stopped(groups, [("a", 1), ("b", 2), ("a", 3)]), stopped(groups, [("a", 1), ("c", 2), ("b", 3), ("a", 4)]),
                          stopped(groups, [("acme", 1), ("Acme", 2)]), stopped(groups, [("a", 1), ("a", 2), ("b", 3), ("b", 4)]), stopped(groups, [("b", 1), ("b", 2), ("c", 3), ("a", 4)]),
                          stopped(groups, [("c9", 1), ("c10", 2)]), stopped(groups, [("c09", 1), ("c10", 2)])],
                         ["record 6 is acme, after cedar: the stream is not sorted by customer", "", "record 2 is a, after b: the stream is not sorted by customer", "record 3 is a, after b: the stream is not sorted by customer",
                          "record 3 is b, after c: the stream is not sorted by customer", "record 2 is Acme, after acme: the stream is not sorted by customer", "", "record 4 is a, after c: the stream is not sorted by customer",
                          "record 2 is c10, after c9: the stream is not sorted by customer", ""],
                         "the error names the first record that comes after a later customer, counted from 1, and the customer before it; a name with a capital letter comes before the same name in small letters, "
                         "and names that end in numbers are compared as text, so that c10 comes before c9")
        # On seeded streams the function raises exactly when a customer comes after a later one, at the first such record.
        rng = random.Random(1482)
        for round_ in range(400):
            stream = [(f"c{int(rng.random() * 5)}", int(rng.random() * 100)) for _ in range(int(rng.random() * 10))]
            if rng.random() < 0.5:
                stream.sort(key=lambda record: record[0])
            first = [place for place in range(1, len(stream)) if stream[place][0] < stream[place - 1][0]]
            message = stopped(groups, stream)
            self.assertEqual(message, f"record {first[0] + 1} is {stream[first[0]][0]}, after {stream[first[0] - 1][0]}: the stream is not sorted by customer" if first else "", f"round {round_}")

    def test_told_writes_the_totals_in_one_line_and_used_adds_up_every_record(self):
        self.assertEqual([told(IN_ORDER), told([]), told([("b", 1), ("a", 2)]), used(STREAM), used([]), used([("a", 5), ("a", 5)])], ["acme 2400, birch 1200, cedar 2300, dune 900", "", "b 1, a 2", 6800, 0, 10])

    def test_inputs_are_not_modified(self):
        stream = list(STREAM)
        groups_as_shipped(STREAM)
        stopped(groups, STREAM)
        groups(sorted(STREAM))
        used(STREAM)
        self.assertEqual(STREAM, stream)


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    LINE = "    return list(heapq.merge(first, second, key=customer_of))"

    def edited_starter(self, body):
        """The starter with its read replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def read(first, second):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the job stops: record 6 is acme, after cedar: the stream is not sorted by customer\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.read(list(starter.FIRST), list(starter.SECOND)), starter.read([], [("a", 1)]), starter.customer_of(("acme", 5))], [starter.FIRST + starter.SECOND, [("a", 1)], "acme"],
                         "as shipped the practice file reads the first file and then the second")

    def test_starter_check_catches_a_version_that_drops_a_record_that_comes_twice(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.LINE, "    return sorted(set(first + second), key=customer_of)")),
                         "NOT OK: 7 records are read, of 8; two requests of one customer with as many tokens are two records")

    def test_starter_check_catches_a_version_that_changes_a_list_it_is_given(self):
        body = self.ANSWER.replace(self.LINE, "    first.extend(second)\n    first.sort(key=customer_of)\n    return first")
        self.assertEqual(self.first_line_of(body), "NOT OK: read changed a list that it was given; return a new list")

    def test_starter_check_catches_a_version_that_reads_the_files_in_the_wrong_order_or_not_to_their_end(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.LINE, "    return second + first")), "NOT OK: the job stops: record 4 is acme, after dune: the stream is not sorted by customer")
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.LINE, "    return list(heapq.merge(first, second[:2], key=customer_of))")),
                         "NOT OK: 7 records are read, of 8; two requests of one customer with as many tokens are two records")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def read(first, second):
    out = []
    one = 0
    two = 0
    while one < len(first) or two < len(second):
        if two == len(second) or (one < len(first) and first[one][0] <= second[two][0]):
            out.append(first[one])
            one += 1
        else:
            out.append(second[two])
            two += 1
    return out'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "two places that move through the two files, by hand")
        plain = run_source_alone(self.edited_starter("def read(first, second):\n    return sorted(first + second, key=customer_of)"))
        self.assertEqual([plain.returncode, plain.stdout.replace("\r\n", "\n")], [0, expected("expected-practice-output.txt")], "sorting both files together gives the same totals, and holds every record in memory")
        lazy = run_source_alone(self.edited_starter("def read(first, second):\n    return heapq.merge(first, second, key=customer_of)"))
        self.assertEqual([lazy.returncode, lazy.stdout.replace("\r\n", "\n")], [0, expected("expected-practice-output.txt")], "a version that gives the records of the merge one at a time, and no list, is right too")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_reads_two_sorted_files_in_their_common_order(self):
        module = practice_answer
        first, second = list(module.FIRST), list(module.SECOND)
        stream = module.read(first, second)
        self.assertEqual([stream, first, second, module.groups(stream), module.read([], []), module.read([("a", 1)], []), module.read([], [("a", 1)]), module.read([("b", 2)], [("a", 1)]), module.read([("a", 1), ("a", 2)], [("a", 3)]),
                          module.used(stream), module.told(module.groups(stream))],
                         [[("acme", 1200), ("acme", 800), ("acme", 400), ("birch", 500), ("birch", 500), ("cedar", 2000), ("cedar", 300), ("dune", 900)], module.FIRST, module.SECOND,
                          [("acme", 2400), ("birch", 1000), ("cedar", 2300), ("dune", 900)], [], [("a", 1)], [("a", 1)], [("a", 1), ("b", 2)], [("a", 1), ("a", 2), ("a", 3)], 6600, "acme 2400, birch 1000, cedar 2300, dune 900"],
                         "the records of a customer of the first file come before those of the second, every record is there, and the two lists are as they were")
        # On seeded pairs of sorted files the stream has every record, is sorted by customer, and gives the totals of a dictionary.
        rng = random.Random(1483)
        for round_ in range(300):
            pair = []
            for _ in range(2):
                pair.append(sorted([(f"c{int(rng.random() * 6)}", int(rng.random() * 100)) for _ in range(int(rng.random() * 9))], key=module.customer_of))
            merged = module.read(pair[0], pair[1])
            want = {}
            for customer, tokens in pair[0] + pair[1]:
                want[customer] = want.get(customer, 0) + tokens
            self.assertEqual([sorted(merged), [customer for customer, tokens in merged] == sorted(customer for customer, tokens in merged), module.groups(merged)],
                             [sorted(pair[0] + pair[1]), True, sorted(want.items())], f"round {round_}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def read(first, second):", "    return first + second\n")
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("groups", "told", "used"):
            body = worked[worked.index(f"def {name}("):]
            body = body[:body.index("\n\n\n")]
            self.assertIn(body, before_starter, f"{name} of the practice file is {name} of the worked example")


class Fixtures(unittest.TestCase):
    def test_stream_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "stream.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"stream": [list(record) for record in STREAM], "practice": {"first": [list(record) for record in starter.FIRST], "second": [list(record) for record in starter.SECOND]}})
        self.assertEqual([starter.FIRST, starter.SECOND, starter.FIRST[:2] + starter.FIRST[3:], starter.SECOND[2]], [practice_answer.FIRST, practice_answer.SECOND, STREAM[:2] + STREAM[3:5], STREAM[7]],
                         "the practice file and its answer have the same two files, which are the two files of the worked example but for one record")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["used"], trace["shipped"]["billed"], trace["rule"]["billed"], trace["rule"]["error"], len(trace["shipped"]["written"]), trace["shipped"]["table"][0], trace["rule"]["totals"][0],
                          trace["practice"]["shipped"]["error"], trace["practice"]["answer"]["error"], trace["practice"]["answer"]["totals"][1]],
                         [6800, 4300, 6800, "record 6 is acme, after cedar: the stream is not sorted by customer", 6, ["acme", 400], ["acme", 2400], "record 6 is acme, after cedar: the stream is not sorted by customer", "", ["birch", 1000]])


if __name__ == "__main__":
    unittest.main()
