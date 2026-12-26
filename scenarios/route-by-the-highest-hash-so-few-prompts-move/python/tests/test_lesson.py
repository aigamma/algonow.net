"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the hash is compared with one
read from the bytes of the digest, and every choice with one made by sorting
the replicas (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import hashlib
import itertools
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, by_highest_another_way, by_remainder_another_way, expected, number_another_way, run_alone, run_source_alone
from highest_hash import practice_answer, starter
from highest_hash.solution import ADDED, PROMPTS, REPLICAS, by_highest, by_remainder, moved, number_of

MORE = REPLICAS + [ADDED]
BY_REMAINDER = ["node4", "node1", "node3", "node2", "node4", "node4", "node3", "node2", "node4", "node3", "node3", "node2"]
BY_HIGHEST = ["node1", "node3", "node3", "node4", "node2", "node1", "node4", "node2", "node1", "node3", "node2", "node4"]
BY_HIGHEST_MORE = ["node1", "node3", "node3", "node4", "node2", "node1", "node5", "node2", "node1", "node5", "node2", "node4"]
MOVED = ["meeting-notes", "code-review"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_prompts_four_replicas_and_one_that_is_added(self):
        self.assertEqual([len(PROMPTS), len(set(PROMPTS)), REPLICAS, ADDED, ADDED in REPLICAS], [12, 12, ["node1", "node2", "node3", "node4"], "node5", False])
        self.assertTrue(all(len(prompt) <= 13 for prompt in PROMPTS), "every name fits its column")

    def test_a_hash_is_read_as_a_number_and_max_takes_a_key(self):
        digest = hashlib.sha256("abc".encode()).hexdigest()
        self.assertEqual(["abc".encode(), len(digest), digest[:16], int("ff", 16), int("10", 16), 17 % 4, 17 % 5, max(["a", "bb", "c"], key=lambda text: len(text)), ["a"] + ["b"], "node1" + ":" + "triage"],
                         [b"abc", 64, "ba7816bf8f01cfea", 255, 16, 1, 2, "bb", ["a", "b"], "node1:triage"], "the hash of a text is 64 signs of base sixteen, and int with 16 reads them as one number")
        self.assertEqual([f"{'node4 -> node1':<19}|", f"{'triage':<15}|"], ["node4 -> node1     |", "triage         |"])

    def test_number_of_is_the_sha256_hash_of_a_text_as_a_number(self):
        self.assertEqual([number_of("abc") == int("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", 16), number_of("a") % 1000000, number_of("node1:triage") % 1000, number_of("") < 2 ** 256, number_of("a") == number_of("a"), number_of("a") == number_of("A")],
                         [True, 493499, 383, True, True, False], "the same text gives the same number every time, and one other letter another number")
        for text in PROMPTS + REPLICAS + ["", "node1:triage", "caf\u00e9"]:
            self.assertEqual(number_of(text), number_another_way(text), text)

    def test_what_shipped_takes_the_remainder_of_the_hash(self):
        self.assertEqual([[by_remainder(prompt, REPLICAS) for prompt in PROMPTS], by_remainder("triage", ["only"]), number_of("triage") % 4, number_of("triage") % 5], [BY_REMAINDER, "only", 3, 3])
        for prompt in PROMPTS:
            for replicas in (REPLICAS, MORE, REPLICAS[:3]):
                self.assertEqual(by_remainder(prompt, replicas), by_remainder_another_way(prompt, replicas))

    def test_by_highest_takes_the_replica_with_the_highest_hash_for_the_prompt(self):
        self.assertEqual([[by_highest(prompt, REPLICAS) for prompt in PROMPTS], [by_highest(prompt, MORE) for prompt in PROMPTS], by_highest("triage", ["only"])], [BY_HIGHEST, BY_HIGHEST_MORE, "only"])
        for prompt in PROMPTS:
            for replicas in (REPLICAS, MORE, REPLICAS[:3], ["a", "b"]):
                self.assertEqual(by_highest(prompt, replicas), by_highest_another_way(prompt, replicas))
        for order in itertools.permutations(REPLICAS):
            self.assertEqual([by_highest(prompt, list(order)) for prompt in PROMPTS], BY_HIGHEST, "the order of the list does not matter")

    def test_by_remainder_nine_of_the_twelve_prompts_move_when_a_replica_is_added(self):
        gone = moved(PROMPTS, REPLICAS, MORE, by_remainder)
        self.assertEqual([gone, len(gone)], [["support-bot", "faq-bot", "intake-form", "meeting-notes", "release-notes", "pager-notes", "code-review", "legal-review", "alt-text"], 9])
        self.assertEqual([prompt for prompt in gone if by_remainder(prompt, MORE) == ADDED], ["faq-bot", "pager-notes", "alt-text"], "three of the nine go to the replica that was added, and six to a replica that was there all along")

    def test_by_highest_two_prompts_move_and_both_of_them_to_the_new_replica(self):
        gone = moved(PROMPTS, REPLICAS, MORE, by_highest)
        self.assertEqual([gone, [by_highest(prompt, MORE) for prompt in gone]], [MOVED, ["node5", "node5"]])
        for prompt in PROMPTS:
            if prompt not in gone:
                self.assertEqual(by_highest(prompt, MORE), by_highest(prompt, REPLICAS), "a prompt that does not go to the new replica stays where it was")

    def test_taking_a_replica_away_moves_only_its_own_prompts(self):
        self.assertEqual(moved(PROMPTS, MORE, REPLICAS, by_highest), MOVED, "taking the fifth replica away again moves the same two back")
        less = ["node1", "node2", "node4"]
        gone = moved(PROMPTS, REPLICAS, less, by_highest)
        self.assertEqual([gone, [by_highest(prompt, REPLICAS) for prompt in gone], [by_highest(prompt, less) for prompt in gone], len(moved(PROMPTS, REPLICAS, less, by_remainder))], [["faq-bot", "billing-bot", "code-review"], ["node3"] * 3, ["node1", "node2", "node4"], 10],
                         "without node3 its three prompts go to their next choice, each to another replica, and by remainder ten prompts move")

    def test_moved_compares_two_lists_of_replicas_with_one_way_to_route(self):
        self.assertEqual([moved([], REPLICAS, MORE, by_highest), moved(PROMPTS, REPLICAS, REPLICAS, by_highest), moved(PROMPTS, REPLICAS, list(reversed(REPLICAS)), by_highest), len(moved(PROMPTS, REPLICAS, list(reversed(REPLICAS)), by_remainder))], [[], [], [], 12],
                         "by remainder another order of the same four replicas moves every prompt")

    def test_the_rule_has_its_limits(self):
        renamed = ["node1", "node2", "node7", "node4"]
        self.assertEqual([len(moved(PROMPTS, REPLICAS, renamed, by_highest)), sorted({by_highest(prompt, REPLICAS) for prompt in moved(PROMPTS, REPLICAS, renamed, by_highest)}), len(moved(PROMPTS, REPLICAS, list(REPLICAS), by_highest))], [5, ["node3", "node4"], 0],
                         "a replica that comes back under another name is a new replica: the three prompts of node3 move, and two of node4 as well; under its old name nothing moves")
        load = {}
        for prompt in PROMPTS:
            load[by_highest(prompt, REPLICAS)] = load.get(by_highest(prompt, REPLICAS), 0) + 1
        self.assertEqual(sorted(load.items()), [("node1", 3), ("node2", 3), ("node3", 3), ("node4", 3)], "these twelve prompts fall three to each replica; the hash does not look at how busy a prompt is")

    def test_inputs_are_not_modified(self):
        before = [list(PROMPTS), list(REPLICAS)]
        prompts, replicas = list(PROMPTS), list(REPLICAS)
        by_highest("triage", replicas)
        by_remainder("triage", replicas)
        moved(prompts, replicas, replicas + [ADDED], by_highest).append("changed")
        self.assertEqual([[prompts, replicas], [PROMPTS, REPLICAS], moved(prompts, replicas, replicas + [ADDED], by_highest)], [before, before, MOVED])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its route replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def route(prompt, replicas, down):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def loads(self, module):
        load = {}
        for prompt in module.PROMPTS:
            replica = module.route(prompt, module.REPLICAS, module.DOWN)
            load[replica] = load.get(replica, 0) + 1
        return sorted(load.items())

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: with node3 down, code-review goes to its next choice, node4; got 'node1'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(self.loads(starter), [("node1", 6), ("node2", 3), ("node4", 3)], "as shipped the first replica gets all three prompts of the one that is down")

    def test_starter_check_catches_a_version_that_takes_the_lowest_hash(self):
        body = '''def route(prompt, replicas, down):
    up = []
    for replica in replicas:
        if replica not in down:
            up.append(replica)
    return min(up, key=lambda replica: number_of(replica + ":" + prompt))'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with node3 down, code-review goes to its next choice, node4; got 'node1'")

    def test_starter_check_catches_a_version_that_takes_the_next_replica_in_the_list(self):
        body = '''def route(prompt, replicas, down):
    place = replicas.index(by_highest(prompt, replicas))
    while replicas[place] in down:
        place = (place + 1) % len(replicas)
    return replicas[place]'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the next choice of billing-bot is node2, and not the replica after node3 in the list; got 'node4'")

    def test_starter_check_catches_a_version_that_looks_at_the_second_choice_only(self):
        body = '''def route(prompt, replicas, down):
    best = by_highest(prompt, replicas)
    if best not in down:
        return best
    rest = []
    for replica in replicas:
        if replica != best:
            rest.append(replica)
    return by_highest(prompt, rest)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with node2 and node3 down, billing-bot goes to its third choice, node1; got 'node2'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def route(prompt, replicas, down):
    ranked = sorted(replicas, key=lambda replica: number_of(replica + ":" + prompt), reverse=True)
    for replica in ranked:
        if replica not in down:
            return replica'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_highest_hash_among_the_replicas_that_are_up(self):
        route = practice_answer.route
        self.assertEqual([practice_answer.PROMPTS, practice_answer.REPLICAS, practice_answer.DOWN], [PROMPTS, REPLICAS, {"node3"}], "the practice has the prompts and the replicas of the worked example")
        self.assertEqual([route(prompt, REPLICAS, {"node3"}) for prompt in PROMPTS], ["node1", "node1", "node2", "node4", "node2", "node1", "node4", "node2", "node1", "node4", "node2", "node4"])
        self.assertEqual([[route(prompt, REPLICAS, set()) for prompt in PROMPTS], route("billing-bot", REPLICAS, {"node2", "node3"}), route("billing-bot", REPLICAS, {"node1", "node2", "node3"}), self.loads(practice_answer)], [BY_HIGHEST, "node1", "node4", [("node1", 4), ("node2", 4), ("node4", 4)]])
        for down in ({"node3"}, {"node1"}, {"node2", "node4"}, set()):
            for prompt in PROMPTS:
                up = [replica for replica in REPLICAS if replica not in down]
                self.assertEqual(route(prompt, REPLICAS, down), by_highest_another_way(prompt, up))
                if by_highest(prompt, REPLICAS) not in down:
                    self.assertEqual(route(prompt, REPLICAS, down), by_highest(prompt, REPLICAS), "a prompt whose replica is up does not move")
        self.assertEqual([practice_answer.number_of("a") == number_of("a"), practice_answer.by_highest("triage", REPLICAS)], [True, "node2"], "the practice has the hash and the choice of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import hashlib"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def route(prompt, replicas, down):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "PROMPTS = [", "DOWN = "), segment(text, "PROMPTS = [", "ADDED = "), "the practice has the prompts and the replicas of the worked example")
        self.assertEqual(segment(source, "def number_of(", "def by_highest("), segment(text, "def number_of(", "def by_remainder("), "and its hash")
        self.assertEqual(segment(source, "def by_highest(", "def route("), segment(text, "def by_highest(", "def moved("), "and its choice by the highest hash")
        self.assertIn('    best = by_highest(prompt, replicas)\n    if best in down:\n        for replica in replicas:\n            if replica not in down:\n                return replica\n    return best\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: each
    prompt with its replica before and after the fifth one is added, both
    ways; the prompts that move each way; and the practice variation."""
    rows = []
    for prompt in PROMPTS:
        rows.append({"prompt": prompt, "remainder": [by_remainder(prompt, REPLICAS), by_remainder(prompt, MORE)], "highest": [by_highest(prompt, REPLICAS), by_highest(prompt, MORE)]})
    load = {}
    shipped = {}
    for prompt in PROMPTS:
        one = practice_answer.route(prompt, REPLICAS, practice_answer.DOWN)
        other = starter.route(prompt, REPLICAS, starter.DOWN)
        load[one] = load.get(one, 0) + 1
        shipped[other] = shipped.get(other, 0) + 1
    return {"replicas": REPLICAS, "added": ADDED, "rows": rows, "movedByRemainder": moved(PROMPTS, REPLICAS, MORE, by_remainder), "movedByHighest": moved(PROMPTS, REPLICAS, MORE, by_highest),
            "practice": {"down": sorted(practice_answer.DOWN), "load": [[replica, load[replica]] for replica in sorted(load)], "shipped": [[replica, shipped[replica]] for replica in sorted(shipped)]}}


class AnimationFixtures(unittest.TestCase):
    def test_prompts_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"prompts": PROMPTS, "replicas": REPLICAS, "added": ADDED, "down": sorted(practice_answer.DOWN)})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["remainder"][0] for row in trace["rows"]], [row["highest"][0] for row in trace["rows"]], [row["highest"][1] for row in trace["rows"]], len(trace["movedByRemainder"]), trace["movedByHighest"], trace["practice"]],
                         [BY_REMAINDER, BY_HIGHEST, BY_HIGHEST_MORE, 9, MOVED, {"down": ["node3"], "load": [["node1", 4], ["node2", 4], ["node4", 4]], "shipped": [["node1", 6], ["node2", 3], ["node4", 3]]}])


if __name__ == "__main__":
    unittest.main()
