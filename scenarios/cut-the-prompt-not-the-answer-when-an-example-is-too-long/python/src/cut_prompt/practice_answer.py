"""Answer to the practice variation: an example is dropped when its prompt
would be cut to fewer than the least number of tokens. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

EXAMPLES = {
    "wrong invoice": (
        ["my", "invoice", "is", "wrong"],
        ["we", "will", "send", "a", "new", "one", "<end>"]),
    "old address": (
        ["i", "moved", "house", "last", "month", "and", "the", "invoice", "still",
         "has", "the", "old", "address", "on", "it"],
        ["please", "update", "it", "in", "settings", "<end>"]),
    "logged out": (
        ["the", "app", "logs", "me", "out", "every", "few", "minutes", "since",
         "the", "update"],
        ["clear", "the", "saved", "session", "and", "sign", "in", "again", "<end>"]),
    "export": (
        ["how", "do", "i", "export"],
        ["open", "settings", "then", "data", "then", "export", "and", "pick", "a",
         "format", "and", "a", "range", "of", "dates", "<end>"]),
}
LIMIT = 14          # how many tokens the model takes for one example
LEAST = 6           # a prompt that is cut keeps at least this many tokens


# --- answer begins ---
def fit(prompt, answer, limit, least):
    """The answer whole, and before it the end of the prompt. None when
    the prompt would be cut to fewer than `least` tokens, or to none."""
    room = limit - len(answer)
    if room < 1:
        return None
    kept = prompt[-room:]
    if len(kept) < least and len(kept) < len(prompt):
        return None
    return kept + answer
# --- answer ends ---


if __name__ == "__main__":
    letters = ["a", "b", "c", "d", "e", "f", "g", "h"]
    got = fit(letters, ["x"] * 10, 14, 6)
    if got is not None:
        print(f"NOT OK: a prompt cut to 4 tokens is under the least of 6; got {len(got)} tokens")
        sys.exit(1)
    got = fit(["a", "b"], ["x"] * 10, 14, 6)
    if got != ["a", "b"] + ["x"] * 10:
        print(f"NOT OK: a short prompt that fits whole is kept: 12 tokens; got {got!r}")
        sys.exit(1)
    got = fit(letters, ["x"] * 8, 14, 6)
    if got != letters[2:] + ["x"] * 8:
        print(f"NOT OK: a prompt cut to exactly the least is kept: 14 tokens; got {got!r}")
        sys.exit(1)

    print(f"{len(EXAMPLES)} examples, room for {LIMIT} tokens,",
          f"and at least {LEAST} tokens of a prompt that is cut\n")
    print(f"{'example':<15}{'prompt':<8}{'answer':<8}by the rule")
    count_kept = 0
    for name, (prompt, answer) in EXAMPLES.items():
        ruled = fit(prompt, answer, LIMIT, LEAST)
        if ruled is None:
            now = "dropped"
        else:
            now = f"kept, with {len(ruled) - len(answer)} of the prompt"
            count_kept += 1
        print(f"{name:<15}{len(prompt):<8}{len(answer):<8}{now}")
    print(f"\n{count_kept} of {len(EXAMPLES)} examples kept")
    print("\nOK")
