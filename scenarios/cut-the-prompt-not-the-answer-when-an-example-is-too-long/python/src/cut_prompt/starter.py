"""Practice: change one behavior of the worked example.

An answer needs enough of its question. Cut to its last five tokens,
the prompt of logged out reads "few minutes since the update": the model
would learn to answer a complaint that it cannot see. As the file is
written, fit keeps whatever room the answer leaves, as the worked
example does, and `least` is not used. Change fit so that an example is
dropped when its prompt would be cut to fewer than `least` tokens. A
prompt that fits whole is never dropped, however short it is.

Hint: take the cut prompt into a name of its own, and compare its length
with least, and with the length of the whole prompt.

Expected: 2 of 4 examples kept.
Run alone: python starter.py   (it prints NOT OK until the change is made)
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


def fit(prompt, answer, limit, least):
    """Your change goes here. As shipped: the answer whole, and before it
    as much of the end of the prompt as there is room for; None when
    there is no room for any prompt. `least` is not used."""
    room = limit - len(answer)
    if room < 1:
        return None
    return prompt[-room:] + answer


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
