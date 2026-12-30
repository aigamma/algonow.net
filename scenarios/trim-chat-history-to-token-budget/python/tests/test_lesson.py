"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly. Every expectation is exact:
the token counts are whole numbers. The oracle is independent of the walk in
the solution: it tries every suffix of the history, longest first, and takes
the first one that fits. The seeded random conversations are reproducible, so
their expectations are exact too."""
import copy
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from chat_history import practice_answer
from chat_history.solution import BUDGET, HISTORY, SYSTEM, count_tokens, trim_history

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "chat_history"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
PRACTICE_BUDGET = 70
SYSTEM_TOKENS = 13
COSTS = [7, 20, 12, 15, 10, 17, 9]


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it with
    python -I -S and a minimal environment: no package, no import path, no siblings."""
    keep = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
    env = {key: value for key, value in os.environ.items() if key.upper() in keep}
    with tempfile.TemporaryDirectory() as empty:
        shutil.copyfile(PACKAGE / name, Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def tokens_of(messages):
    return sum(count_tokens(message["content"]) for message in messages)


def longest_suffix_that_fits(system, history, budget):
    """The definition by brute force, independent of any walk: of all the
    suffixes of the history (the newest k turns, for every k), the longest
    one that fits in the budget together with the system message."""
    for length in range(len(history), 0, -1):
        suffix = history[len(history) - length:]
        if tokens_of([system]) + tokens_of(suffix) <= budget:
            return suffix
    return None


def indexes_in_history(messages, history=HISTORY):
    """Which turns of the history a result holds, by identity, not by equal text."""
    return [index for index, message in enumerate(history) if any(message is kept for kept in messages)]


def oldest_first(system, history, budget):
    """What shipped: keep the first turns that fit."""
    kept = []
    used = count_tokens(system["content"])
    for message in history:
        cost = count_tokens(message["content"])
        if used + cost > budget:
            break
        kept.append(message)
        used += cost
    return kept, used


def skipping(system, history, budget):
    """The tempting variant: walk from the newest turn, and skip a turn that
    does not fit instead of stopping there."""
    kept = []
    used = count_tokens(system["content"])
    for message in reversed(history):
        cost = count_tokens(message["content"])
        if used + cost > budget:
            continue
        kept.append(message)
        used += cost
    kept.reverse()
    return kept, used


def random_conversation(rng):
    words = ["key", "rotate", "revoke", "job", "runbook", "token", "expired", "billing", "region", "quota"]
    history = []
    for turn in range(rng.randint(1, 12)):
        content = " ".join(rng.choice(words) for _ in range(rng.randint(1, 30)))
        history.append({"role": "user" if turn % 2 == 0 else "assistant", "content": content})
    system = {"role": "system", "content": " ".join(rng.choice(words) for _ in range(rng.randint(1, 15)))}
    return system, history


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_token_counts_of_the_lesson_input(self):
        self.assertEqual(count_tokens(SYSTEM["content"]), SYSTEM_TOKENS)
        self.assertEqual([count_tokens(message["content"]) for message in HISTORY], COSTS)
        self.assertEqual(SYSTEM_TOKENS + sum(COSTS), 103)
        self.assertEqual(count_tokens("one  two\tthree\nfour"), 4, "any run of whitespace separates words")
        self.assertEqual(count_tokens(""), 0)
        self.assertEqual([message["role"] for message in HISTORY], ["user", "assistant"] * 3 + ["user"])

    def test_the_five_newest_turns_are_sent_at_budget_85(self):
        messages, used = trim_history(SYSTEM, HISTORY, BUDGET)
        self.assertEqual(BUDGET, 85)
        self.assertIs(messages[0], SYSTEM)
        self.assertEqual(indexes_in_history(messages), [2, 3, 4, 5, 6])
        self.assertEqual(messages[1:], HISTORY[2:])
        self.assertEqual(used, 76)
        self.assertEqual(used, SYSTEM_TOKENS + sum(COSTS[2:]))

    def test_result_is_the_longest_suffix_that_fits_for_every_budget(self):
        for budget in range(SYSTEM_TOKENS + COSTS[-1], 121):
            messages, used = trim_history(SYSTEM, HISTORY, budget)
            suffix = longest_suffix_that_fits(SYSTEM, HISTORY, budget)
            self.assertEqual(messages, [SYSTEM] + suffix, budget)
            self.assertEqual(used, tokens_of(messages), budget)
            self.assertLessEqual(used, budget)
            self.assertIs(messages[-1], HISTORY[-1], "the newest turn is always sent")

    def test_result_is_the_longest_suffix_on_seeded_random_conversations(self):
        rng = random.Random(11)
        checked = 0
        for _ in range(400):
            system, history = random_conversation(rng)
            least = tokens_of([system]) + count_tokens(history[-1]["content"])
            budget = rng.randint(least, least + 120)
            messages, used = trim_history(system, history, budget)
            suffix = longest_suffix_that_fits(system, history, budget)
            self.assertEqual(messages, [system] + suffix)
            self.assertEqual(used, tokens_of(messages))
            kept = indexes_in_history(messages, history)
            self.assertEqual(kept, list(range(len(history) - len(kept), len(history))), "an unbroken run ending at the newest turn")
            checked += 1
        self.assertEqual(checked, 400)

    def test_boundaries(self):
        least = SYSTEM_TOKENS + COSTS[-1]
        messages, used = trim_history(SYSTEM, HISTORY, least)
        self.assertEqual((indexes_in_history(messages), used), ([6], 22), "exactly enough for the newest turn")
        messages, used = trim_history(SYSTEM, HISTORY, 103)
        self.assertEqual((indexes_in_history(messages), used), ([0, 1, 2, 3, 4, 5, 6], 103), "exactly enough for everything")
        messages, used = trim_history(SYSTEM, HISTORY, 1000)
        self.assertEqual((len(messages), used), (8, 103), "a generous budget changes nothing more")
        messages, used = trim_history(SYSTEM, HISTORY[:1], 20)
        self.assertEqual((messages, used), ([SYSTEM, HISTORY[0]], 20), "a one-turn history")

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError) as caught:
            trim_history(SYSTEM, [], BUDGET)
        self.assertIn("at least one message", str(caught.exception))
        with self.assertRaises(ValueError) as caught:
            trim_history(SYSTEM, HISTORY, 21)
        self.assertIn("need 22 tokens, budget is 21", str(caught.exception))
        with self.assertRaises(ValueError) as caught:
            trim_history(SYSTEM, HISTORY, 5)
        self.assertIn("budget is 5", str(caught.exception), "a budget below the system message alone is rejected too")

    def test_input_is_not_modified(self):
        before = copy.deepcopy(HISTORY)
        order = list(HISTORY)
        messages, _ = trim_history(SYSTEM, HISTORY, BUDGET)
        self.assertEqual(HISTORY, before)
        for original, current in zip(order, HISTORY):
            self.assertIs(original, current, "reversed() walks the list without reordering it")
        self.assertIsNot(messages, HISTORY)
        for message in messages[1:]:
            self.assertTrue(any(message is turn for turn in HISTORY), "the result holds the same message objects, not copies")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected 4 messages and 49 tokens"), result.stdout)
        self.assertIn("got 5 messages, 64 tokens, first turn from the assistant", result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_drops_the_orphan_reply_at_budget_70(self):
        before, used_before = trim_history(SYSTEM, HISTORY, PRACTICE_BUDGET)
        self.assertEqual((indexes_in_history(before), used_before, before[1]["role"]), ([3, 4, 5, 6], 64, "assistant"))
        after, used_after = practice_answer.trim_history(SYSTEM, HISTORY, PRACTICE_BUDGET)
        self.assertEqual((indexes_in_history(after), used_after, after[1]["role"]), ([4, 5, 6], 49, "user"))
        self.assertEqual(used_before - used_after, COSTS[3], "the tokens of the removed reply are given back")

    def test_answer_never_begins_with_an_assistant_reply(self):
        for budget in range(SYSTEM_TOKENS + COSTS[-1], 121):
            base, base_used = trim_history(SYSTEM, HISTORY, budget)
            answer, answer_used = practice_answer.trim_history(SYSTEM, HISTORY, budget)
            self.assertEqual(answer[1]["role"], "user", budget)
            self.assertEqual(answer_used, tokens_of(answer), budget)
            if base[1]["role"] == "user":
                self.assertEqual((answer, answer_used), (base, base_used), "nothing changes when the kept turns already begin with a user turn")
            else:
                self.assertEqual(answer, [SYSTEM] + base[2:], budget)
        rng = random.Random(5)
        for _ in range(300):
            system, history = random_conversation(rng)
            least = tokens_of([system]) + count_tokens(history[-1]["content"])
            answer, answer_used = practice_answer.trim_history(system, history, rng.randint(least, least + 120))
            self.assertIs(answer[-1], history[-1])
            self.assertEqual(answer_used, tokens_of(answer))
            if len(answer) > 2:
                self.assertEqual(answer[1]["role"], "user")

    def test_answer_keeps_the_newest_turn_even_when_it_is_an_assistant_reply(self):
        history = HISTORY[:6]                     # ends with an assistant reply
        answer, used = practice_answer.trim_history(SYSTEM, history, SYSTEM_TOKENS + COSTS[5])
        self.assertEqual((answer, used), ([SYSTEM, history[-1]], 30), "the last kept turn is never removed")

    def test_answer_keeps_the_guards(self):
        with self.assertRaises(ValueError):
            practice_answer.trim_history(SYSTEM, [], PRACTICE_BUDGET)
        with self.assertRaises(ValueError):
            practice_answer.trim_history(SYSTEM, HISTORY, 21)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "SYSTEM = ", "# --- answer begins ---"), segment(starter, "SYSTEM = ", "def trim_history"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(segment(starter, "SYSTEM = ", "BUDGET = "), segment(solution, "SYSTEM = ", "BUDGET = "), "the practice runs on the same conversation")


def derive_trace(system=SYSTEM, history=HISTORY, budget=BUDGET, practice_budget=PRACTICE_BUDGET):
    """Everything the animation needs, from the real functions: the token cost
    of every message, each step of the backward walk (the turn, its cost, the
    running total before and after, and whether it was kept), the result, the
    dropped turns that would still have fit in what was left, what the shipped
    rule kept, and the practice variation at its tighter budget, on the
    lesson's own conversation unless another is given. The animation's
    JavaScript port must reproduce this exactly."""
    system_tokens = count_tokens(system["content"])
    costs = [count_tokens(message["content"]) for message in history]
    steps = []
    used = system_tokens
    for index in range(len(history) - 1, -1, -1):
        cost = costs[index]
        keep = used + cost <= budget
        steps.append({"index": index, "role": history[index]["role"], "cost": cost, "before": used, "total": used + cost, "keep": keep})
        if not keep:
            break
        used += cost
    messages, total = trim_history(system, history, budget)
    kept = indexes_in_history(messages, history)
    assert total == used and kept == [step["index"] for step in reversed(steps) if step["keep"]]
    dropped = [index for index in range(len(history)) if index not in kept]
    shipped, shipped_used = oldest_first(system, history, budget)
    before, before_used = trim_history(system, history, practice_budget)
    after, after_used = practice_answer.trim_history(system, history, practice_budget)
    removed = [index for index in indexes_in_history(before, history) if index not in indexes_in_history(after, history)]
    return {
        "budget": budget,
        "systemTokens": system_tokens,
        "costs": costs,
        "roles": [message["role"] for message in history],
        "total": system_tokens + sum(costs),
        "steps": steps,
        "kept": kept,
        "dropped": dropped,
        "used": total,
        "remaining": budget - total,
        "wouldStillFit": [index for index in dropped if costs[index] <= budget - total],
        "shipped": {"kept": indexes_in_history(shipped, history), "used": shipped_used, "newestSent": any(message is history[-1] for message in shipped)},
        "practice": {
            "budget": practice_budget,
            "before": {"kept": indexes_in_history(before, history), "used": before_used, "firstRole": before[1]["role"]},
            "after": {"kept": indexes_in_history(after, history), "used": after_used, "firstRole": after[1]["role"]},
            "removed": removed,
        },
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on conversation.json and replays
    expected-trace.json; after each rest it replays the further conversations
    in alternate-inputs.json, whose traces are alternate-traces.json. All are
    pinned to the lesson files here, so the picture cannot drift."""

    def test_conversation_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "conversation.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture["system"], SYSTEM)
        self.assertEqual(fixture["history"], HISTORY)
        self.assertEqual(fixture["budget"], BUDGET)
        self.assertEqual(fixture["practiceBudget"], PRACTICE_BUDGET)
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertIn(f"BUDGET = {PRACTICE_BUDGET}\n", starter, "the practice files run at the tighter budget")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(step["index"], step["cost"], step["before"], step["total"], step["keep"]) for step in trace["steps"]],
                         [(6, 9, 13, 22, True), (5, 17, 22, 39, True), (4, 10, 39, 49, True), (3, 15, 49, 64, True),
                          (2, 12, 64, 76, True), (1, 20, 76, 96, False)])
        self.assertEqual((trace["kept"], trace["dropped"], trace["used"], trace["remaining"]), ([2, 3, 4, 5, 6], [0, 1], 76, 9))
        self.assertEqual(trace["wouldStillFit"], [0], "the oldest turn costs 7 and 9 tokens are left")
        self.assertEqual(trace["shipped"], {"kept": [0, 1, 2, 3, 4], "used": 77, "newestSent": False})
        self.assertEqual(trace["practice"]["removed"], [3])

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """Each further conversation is traced by the real functions and stays inside
        what the captions and the canvas state: it does not fit its budget and ends
        with a user turn, roles alternate, at most seven turns of at most 25 tokens,
        at least two turns kept and two shipped, at most one dropped turn that would
        still fit, the turn that stops the walk under the meter's top with five
        tokens left for its label, every block tall enough for its label, a practice
        that drops exactly one assistant reply from the front at its tighter budget,
        and a budget line that, sliding down to that budget while the turns the
        practice does not keep fade, is still at or above what is used when they are
        half gone."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual(stored, [derive_trace(data["system"], data["history"], data["budget"], data["practiceBudget"]) for data in inputs])
        for data, trace in zip(inputs, stored):
            history, budget = data["history"], data["budget"]
            roles = [message["role"] for message in history]
            self.assertEqual(data["system"], SYSTEM, "the same assistant")
            self.assertGreater(trace["total"], budget, "something has to go")
            self.assertEqual(roles[-1], "user", "the newest turn is the question being asked")
            self.assertTrue(all(roles[k] != roles[k + 1] for k in range(len(roles) - 1)), "roles alternate")
            self.assertLessEqual(len(history), 7, "eight rows with the system message")
            self.assertLessEqual(max(trace["costs"]), 25, "a row's bar and count end before its first words")
            messages, used = trim_history(data["system"], history, budget)
            self.assertEqual((indexes_in_history(messages, history), used), (trace["kept"], trace["used"]))
            self.assertEqual(trace["kept"], indexes_in_history(longest_suffix_that_fits(data["system"], history, budget), history), "the newest unbroken run that fits")
            self.assertGreaterEqual(len(trace["kept"]), 2)
            self.assertGreaterEqual(len(trace["shipped"]["kept"]), 2)
            self.assertFalse(trace["shipped"]["newestSent"])
            self.assertLessEqual(len(trace["wouldStillFit"]), 1)
            stop = trace["steps"][-1]
            self.assertFalse(stop["keep"])
            self.assertLessEqual(stop["total"], 104, "the block that does not fit stays under the meter's top")
            self.assertGreaterEqual(trace["remaining"], 5, "room for its label between what is used and the budget line")
            practice = trace["practice"]
            self.assertLess(practice["budget"], budget)
            self.assertEqual((practice["before"]["firstRole"], practice["after"]["firstRole"], len(practice["removed"])), ("assistant", "user", 1))
            self.assertGreaterEqual((budget + practice["budget"]) / 2, trace["used"], "the meter never shows more used than its budget")
            self.assertGreaterEqual(min(trace["costs"]), 5, "a block of five tokens or more has room for its label")
        self.assertEqual([trace["costs"] for trace in stored], [[6, 23, 8, 17, 5, 16, 8], [14, 6, 22, 6, 9, 11, 7]])
        self.assertEqual([(trace["kept"], trace["used"], trace["remaining"]) for trace in stored], [([2, 3, 4, 5, 6], 67, 5), ([3, 4, 5, 6], 46, 8)])
        # What the further conversations show that the lesson's own cannot: nothing dropped that would still fit, then a
        # turn other than the oldest that would; what shipped spending more of the budget than the trim, then less.
        self.assertEqual([trace["wouldStillFit"] for trace in stored], [[], [1]])
        self.assertEqual([(trace["shipped"]["kept"], trace["shipped"]["used"]) for trace in stored], [([0, 1, 2, 3, 4], 72), ([0, 1], 33)])
        self.assertEqual([(trace["practice"]["before"]["kept"], trace["practice"]["after"]["kept"]) for trace in stored], [([3, 4, 5, 6], [4, 5, 6]), ([5, 6], [6])])


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the repair from the bug: on the same
    conversation and the same budget, which turns each rule sends."""

    def test_the_shipped_rule_drops_the_newest_question(self):
        shipped, used = oldest_first(SYSTEM, HISTORY, BUDGET)
        self.assertEqual((indexes_in_history(shipped), used), ([0, 1, 2, 3, 4], 77))
        self.assertFalse(any(message is HISTORY[-1] for message in shipped), "the question being asked is not sent")
        self.assertEqual(shipped[-1]["content"], "Can I revoke the old key now instead of waiting?",
                         "the last thing the model sees is the previous question")
        for budget in range(SYSTEM_TOKENS + COSTS[-1], 103):
            fixed, _ = trim_history(SYSTEM, HISTORY, budget)
            self.assertIs(fixed[-1], HISTORY[-1], budget)
            old, _ = oldest_first(SYSTEM, HISTORY, budget)
            self.assertFalse(any(message is HISTORY[-1] for message in old), f"below the full cost the shipped rule never sends the newest turn ({budget})")

    def test_both_rules_spend_nearly_the_same_budget(self):
        _, fixed_used = trim_history(SYSTEM, HISTORY, BUDGET)
        _, shipped_used = oldest_first(SYSTEM, HISTORY, BUDGET)
        self.assertEqual((fixed_used, shipped_used), (76, 77), "the difference is which turns are sent, not how many tokens")

    def test_skipping_instead_of_stopping_leaves_a_gap(self):
        kept, used = skipping(SYSTEM, HISTORY, BUDGET)
        self.assertEqual((indexes_in_history(kept), used), ([0, 2, 3, 4, 5, 6], 83), "the oldest turn fits in the nine tokens left")
        self.assertNotIn(1, indexes_in_history(kept), "and the reply it led to is missing: the first question is followed by an unrelated one")
        messages, _ = trim_history(SYSTEM, HISTORY, BUDGET)
        fixed = indexes_in_history(messages)
        self.assertEqual(fixed, list(range(fixed[0], len(HISTORY))), "stopping keeps an unbroken run")

    def test_how_many_turns_each_budget_buys(self):
        turns = {}
        for budget in [22, 38, 39, 48, 49, 63, 64, 75, 76, 95, 96, 102, 103]:
            messages, _ = trim_history(SYSTEM, HISTORY, budget)
            turns[budget] = len(messages) - 1
        self.assertEqual(turns, {22: 1, 38: 1, 39: 2, 48: 2, 49: 3, 63: 3, 64: 4, 75: 4, 76: 5, 95: 5, 96: 6, 102: 6, 103: 7})


if __name__ == "__main__":
    unittest.main()
