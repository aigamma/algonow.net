"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the fate of every record that
the ledger tells is compared with the fate found another way, in one pass over
the records (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, fates, fates_of, newest_another_way, run_alone, run_source_alone
from record_ledger import practice_answer, starter
from record_ledger.solution import LABELS, RECORDS, SHORTEST, STAGES, check, count, dedupe, join, long_enough, parse, run, shipped, tally

BY_ID = {record["id"]: record for record in RECORDS}
WRITTEN = ["r01", "r02", "r04", "r06", "r08", "r10", "r13", "r14", "r16", "r21", "r22", "r24"]
DROPS = {"parse": [("r05", "no text"), ("r17", "no text")], "filter": [("r09", "too short"), ("r20", "too short")],
         "dedupe": [("r12", "duplicate"), ("r18", "duplicate")],
         "join": [("r03", "no label"), ("r07", "no label"), ("r11", "no label"), ("r15", "no label"), ("r19", "no label"), ("r23", "no label")]}


def ids(records):
    return [record["id"] for record in records]


def named(dropped):
    return [(record["id"], reason) for record, reason in dropped]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_24_tickets_of_three_products_and_18_labels(self):
        self.assertEqual([ids(RECORDS), len(LABELS), SHORTEST, [name for name, stage in STAGES]], [[f"r{number:02d}" for number in range(1, 25)], 18, 3, ["parse", "filter", "dedupe", "join"]])
        self.assertEqual([count(RECORDS, product) for product in ("app", "billing", "web")], [10, 5, 9])
        self.assertEqual([record["id"] for record in RECORDS if record["id"] not in LABELS], ["r03", "r07", "r11", "r15", "r19", "r23"], "every billing ticket, and one of the app")
        self.assertTrue(set(LABELS) <= set(BY_ID) and all(set(record) == {"id", "product", "text"} for record in RECORDS))

    def test_dictionaries_sets_and_functions_as_values(self):
        record = {"id": "r01", "product": "app", "text": "The app closes"}
        self.assertEqual([record["text"], bool(""), bool("help"), len("not working".split()), "r01" in {"r01": "bug"}, "r03" in {"r01": "bug"}], ["The app closes", False, True, 2, True, False])
        seen = set()
        seen.add("a")
        seen.add("a")
        self.assertEqual([len(seen), "a" in seen, "b" in seen], [1, True, False], "a set keeps a value once, and in asks it")
        name, stage = ("parse", parse)
        kept, dropped = stage([record])
        self.assertEqual([name, kept, dropped, stage is parse], ["parse", [record], [], True], "a function is a value: it can stand in a list beside its name, and be called later")
        counts = {}
        by_value = counts.setdefault("no label", {})
        by_value["billing"] = by_value.get("billing", 0) + 1
        self.assertEqual([counts, counts.setdefault("no label", {}) is by_value], [{"no label": {"billing": 1}}, True], "setdefault gives the dictionary that is there, or puts a new one in")
        line = f"{'reason':<8}" + f"{3:<4}"
        self.assertEqual([line, line.rstrip(), f"{6 / 9:.1%}"], ["reason  3   ", "reason  3", "66.7%"])

    def test_each_stage_returns_what_it_keeps_and_what_it_drops_with_a_reason(self):
        kept, dropped = parse(RECORDS)
        self.assertEqual([len(kept), named(dropped)], [22, DROPS["parse"]])
        kept, dropped = long_enough(kept)
        self.assertEqual([len(kept), named(dropped)], [20, DROPS["filter"]])
        kept, dropped = dedupe(kept)
        self.assertEqual([len(kept), named(dropped)], [18, DROPS["dedupe"]])
        kept, dropped = join(kept)
        self.assertEqual([ids(kept), named(dropped)], [WRITTEN, DROPS["join"]])
        for stage in (parse, long_enough, dedupe, join):
            self.assertEqual(stage([]), ([], []))

    def test_the_stages_decide_as_their_names_say(self):
        three = {"id": "a", "product": "app", "text": "one two three"}
        two = {"id": "b", "product": "app", "text": "one two"}
        self.assertEqual([ids(long_enough([three, two])[0]), named(long_enough([three, two])[1])], [["a"], [("b", "too short")]], "three words are enough, and two are not")
        again = {"id": "c", "product": "web", "text": "one two three"}
        self.assertEqual([ids(dedupe([three, again, three])[0]), named(dedupe([three, again, three])[1])], [["a"], [("c", "duplicate"), ("a", "duplicate")]], "the first record of a text is kept")
        self.assertEqual(ids(dedupe([three, {"id": "d", "product": "app", "text": "One two three"}])[0]), ["a", "d"], "a capital makes another text")
        self.assertEqual([named(parse([{"id": "e", "product": "app", "text": ""}])[1]), ids(parse([two])[0])], [[("e", "no text")], ["b"]])
        self.assertEqual([ids(join([BY_ID["r01"], BY_ID["r03"]])[0]), named(join([BY_ID["r01"], BY_ID["r03"]])[1])], [["r01"], [("r03", "no label")]])

    def test_run_keeps_a_ledger_with_one_row_for_each_stage(self):
        written, ledger = run(RECORDS, STAGES)
        self.assertEqual(ids(written), WRITTEN)
        self.assertEqual([[row["stage"], row["in"], row["kept"], named(row["dropped"])] for row in ledger],
                         [["parse", 24, 22, DROPS["parse"]], ["filter", 22, 20, DROPS["filter"]], ["dedupe", 20, 18, DROPS["dedupe"]], ["join", 18, 12, DROPS["join"]]])
        self.assertEqual(fates_of(written, ledger), fates(RECORDS, LABELS, SHORTEST), "every record has the fate that it has when it is followed on its own")
        self.assertEqual([run([], STAGES)[0], [row["in"] for row in run([], STAGES)[1]], run(RECORDS, [])], [[], [0, 0, 0, 0], (RECORDS, [])])
        self.assertEqual([row["stage"] for row in run(RECORDS, [("join", join), ("parse", parse)])[1]], ["join", "parse"], "the stages run in the order of the list")

    def test_check_finds_a_stage_that_does_not_account_for_what_it_got(self):
        written, ledger = run(RECORDS, STAGES)
        self.assertEqual(check(ledger), [])
        silent = [("parse", parse), ("filter", lambda records: (long_enough(records)[0], []))]
        self.assertEqual(check(run(RECORDS, silent)[1]), ["filter: 22 came in, 20 were kept, and 0 were dropped"], "a stage that drops without a word")
        twice = [("parse", lambda records: (records + records[:1], []))]
        self.assertEqual(check(run(RECORDS, twice)[1]), ["parse: 24 came in, 25 were kept, and 0 were dropped"], "a stage that writes a record twice")
        both = [("parse", lambda records: (records[:3], [])), ("filter", long_enough), ("dedupe", lambda records: ([], []))]
        self.assertEqual(len(check(run(RECORDS, both)[1])), 2, "every stage that does not add up is named")
        self.assertEqual(check([]), [])

    def test_tally_counts_the_drops_by_reason_and_by_a_field(self):
        written, ledger = run(RECORDS, STAGES)
        self.assertEqual(tally(ledger, "product"), {"no text": {"app": 1, "web": 1}, "too short": {"app": 1, "web": 1}, "duplicate": {"web": 1, "app": 1}, "no label": {"billing": 5, "app": 1}})
        self.assertEqual(list(tally(ledger, "product")), ["no text", "too short", "duplicate", "no label"], "the reasons stand in the order of the stages")
        self.assertEqual(tally(ledger, "id")["duplicate"], {"r12": 1, "r18": 1})
        self.assertEqual([tally([], "product"), tally(run(RECORDS[:1], STAGES)[1], "product")], [{}, {}])

    def test_what_shipped_is_one_number(self):
        self.assertEqual([shipped(RECORDS), shipped([]), shipped(RECORDS[:4])], [12, 0, 3])
        self.assertEqual([count(run(RECORDS, STAGES)[0], product) for product in ("app", "billing", "web")], [6, 0, 6], "and the number does not say that nothing of billing is in it")

    def test_the_ledger_has_its_limits(self):
        shout = [("parse", lambda records: ([dict(record, text=record["text"].upper()) for record in records], []))]
        self.assertEqual(check(run(RECORDS, shout)[1]), [], "a stage that changes every text and keeps every record adds up: the ledger counts, and it does not read")
        swap = [("parse", lambda records: (records[1:], [(records[-1], "no text")]))]
        self.assertEqual(check(run(RECORDS, swap)[1]), [], "and one record lost for one record dropped that was kept adds up as well")
        vague = [("join", lambda records: ([], [(record, "dropped") for record in records]))]
        self.assertEqual(tally(run(RECORDS, vague)[1], "product"), {"dropped": {"app": 10, "web": 9, "billing": 5}}, "a reason is only as good as the words of the stage")
        with self.assertRaises(KeyError):
            tally(run(RECORDS, STAGES)[1], "region")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([RECORDS, LABELS])
        written, ledger = run(RECORDS, STAGES)
        written.append({"id": "x"})
        ledger[0]["dropped"].append(("x", "changed"))
        tally(ledger[1:], "product")
        self.assertEqual([[RECORDS, LABELS], ids(run(RECORDS, STAGES)[0]), named(run(RECORDS, STAGES)[1][0]["dropped"])], [before, WRITTEN, DROPS["parse"]], "every run builds new lists")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its newest replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def newest(records):")
        end = source.index('STAGES = [("newest", newest)')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the ledger does not add up; newest: 27 came in, 24 were kept, and 0 were dropped\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        kept, dropped = starter.newest(starter.RECORDS + starter.EDITS)
        self.assertEqual([len(kept), dropped, kept[3]["version"]], [24, [], 3], "as shipped the newest versions are kept, and nothing is said about the others")

    def test_starter_check_catches_a_version_that_keeps_the_first_one_it_saw(self):
        body = '''def newest(records):
    latest = {}
    dropped = []
    for record in records:
        if record["id"] in latest:
            dropped.append((record, "older version"))
        else:
            latest[record["id"]] = record
    return list(latest.values()), dropped'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the versions that lose their place are dropped, in the order in which they lose it; "
                         "got [('r04', 2, 'older version'), ('r14', 2, 'older version'), ('r04', 3, 'older version')]")

    def test_starter_check_catches_a_version_that_gives_another_reason(self):
        body = '''def newest(records):
    latest = {}
    dropped = []
    for record in records:
        before = latest.get(record["id"])
        if before is None:
            latest[record["id"]] = record
        elif record.get("version", 1) > before.get("version", 1):
            dropped.append((before, "duplicate"))
            latest[record["id"]] = record
        else:
            dropped.append((record, "duplicate"))
    return list(latest.values()), dropped'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the versions that lose their place are dropped, in the order in which they lose it; "
                         "got [('r04', 1, 'duplicate'), ('r14', 1, 'duplicate'), ('r04', 2, 'duplicate')]")

    def test_starter_check_catches_a_version_that_moves_the_newest_to_the_end(self):
        body = '''def newest(records):
    kept = []
    dropped = []
    for record in records:
        before = None
        for other in kept:
            if other["id"] == record["id"]:
                before = other
        if before is None:
            kept.append(record)
        elif record.get("version", 1) > before.get("version", 1):
            kept.remove(before)
            kept.append(record)
            dropped.append((before, "older version"))
        else:
            dropped.append((record, "older version"))
    return kept, dropped'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the newest version of a ticket stands where its first version stood; "
                         "the first five are [('r01', 1), ('r02', 1), ('r03', 1), ('r05', 1), ('r06', 1)]")

    def test_starter_check_catches_a_version_that_takes_the_later_one_for_the_newer_one(self):
        body = '''def newest(records):
    latest = {}
    dropped = []
    for record in records:
        before = latest.get(record["id"])
        if before is not None:
            dropped.append((before, "older version"))
        latest[record["id"]] = record
    return list(latest.values()), dropped'''
        self.assertEqual(self.first_line_of(body), "NOT OK: an older version that arrives late is the one that is dropped; kept version, drops, dropped version: [1, 1, 2]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def newest(records):
    latest = {}
    for record in records:
        before = latest.get(record["id"])
        if before is None or record.get("version", 1) > before.get("version", 1):
            latest[record["id"]] = record
    kept = list(latest.values())
    dropped = []
    for record in records:
        if record not in kept:
            dropped.append((record, "older version"))
    return kept, dropped'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_says_which_versions_it_does_not_keep(self):
        answer = practice_answer.newest
        tickets = practice_answer.RECORDS + practice_answer.EDITS
        self.assertEqual([practice_answer.RECORDS, practice_answer.LABELS, len(practice_answer.EDITS), [name for name, stage in practice_answer.STAGES]],
                         [RECORDS, LABELS, 3, ["newest", "parse", "filter", "dedupe", "join"]], "the practice has the tickets and the labels of the worked example")
        kept, dropped = answer(tickets)
        self.assertEqual([len(tickets), ids(kept), [(record["id"], record.get("version", 1), reason) for record, reason in dropped]],
                         [27, ids(RECORDS), [("r04", 1, "older version"), ("r14", 1, "older version"), ("r04", 2, "older version")]])
        self.assertEqual([kept[3]["text"], kept[13]["text"]], ["Dark mode turns off after every restart", "Search finds nothing for my last name"])
        late = [{"id": "x", "text": "new", "version": 2}, {"id": "x", "text": "old", "version": 1}, {"id": "x", "text": "same", "version": 2}]
        self.assertEqual([[record["text"] for record in answer(late)[0]], [record["text"] for record, reason in answer(late)[1]]], [["new"], ["old", "same"]], "of two records with one version the first is kept")
        self.assertEqual([answer([]), answer(RECORDS)], [([], []), (RECORDS, [])], "tickets without a later version all stay")
        want_kept, want_others = newest_another_way(tickets)
        self.assertEqual([kept, sorted((record["id"], record.get("version", 1)) for record, reason in dropped)], [want_kept, want_others])
        written, ledger = practice_answer.run(tickets, practice_answer.STAGES)
        self.assertEqual([practice_answer.check(ledger), [[row["stage"], row["in"], row["kept"], len(row["dropped"])] for row in ledger], ids(written)],
                         [[], [["newest", 27, 24, 3], ["parse", 24, 22, 2], ["filter", 22, 20, 2], ["dedupe", 20, 18, 2], ["join", 18, 12, 6]], WRITTEN])
        before = copy.deepcopy(tickets)
        answer(tickets)
        self.assertEqual(tickets, before)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def newest(records):"))
        self.assertEqual(segment(answer, 'STAGES = [("newest", newest)'), segment(source, 'STAGES = [("newest", newest)'))
        self.assertEqual(segment(source, "RECORDS = [", "# Three later versions"), segment(text, "RECORDS = [", "def parse(records):"), "the practice has the tickets and the labels of the worked example")
        self.assertEqual(segment(source, "def parse(records):", "def newest(records):"), segment(text, "def parse(records):", 'STAGES = [("parse", parse)'), "its four stages")
        self.assertEqual(segment(source, "def run(records, stages):", 'if __name__ == "__main__":'), segment(text, "def run(records, stages):", "def shipped(records):"), "and its ledger")
        self.assertIn("    return list(latest.values()), []\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: every
    ticket with its product; for each stage what it got, the ids it kept,
    and the ids it dropped with the reason; whether the ledger adds up;
    the drops by reason and product; what is written of each product;
    the one number that shipped; and the practice variation."""
    written, ledger = run(RECORDS, STAGES)
    stages = []
    current = ids(RECORDS)
    for row in ledger:
        dropped = named(row["dropped"])
        current = [name for name in current if name not in dict(dropped)]
        stages.append({"stage": row["stage"], "in": row["in"], "kept": current, "dropped": [list(pair) for pair in dropped]})
    products = sorted({record["product"] for record in RECORDS})
    tickets = practice_answer.RECORDS + practice_answer.EDITS
    kept, dropped = practice_answer.newest(tickets)
    silent_kept, silent_dropped = starter.newest(tickets)
    return {
        "tickets": [{"id": record["id"], "product": record["product"]} for record in RECORDS],
        "stages": stages,
        "problems": check(ledger),
        "tally": tally(ledger, "product"),
        "products": [{"product": product, "in": count(RECORDS, product), "written": count(written, product)} for product in products],
        "shipped": shipped(RECORDS),
        "practice": {"in": len(tickets), "kept": len(kept), "dropped": len(dropped),
                     "silent": check([{"stage": "newest", "in": len(tickets), "kept": len(silent_kept), "dropped": silent_dropped}])},
    }


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"shortest": SHORTEST, "records": RECORDS, "labels": LABELS, "edits": practice_answer.EDITS})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
