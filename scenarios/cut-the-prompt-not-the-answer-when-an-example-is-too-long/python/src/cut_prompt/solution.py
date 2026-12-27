"""Worked example: cut the prompt, not the answer, when an example is too
long.

Orbit fine tunes a model on support conversations. An example is a
prompt, the conversation so far, and the answer that the model should
learn to give. The model takes a limited number of tokens, and the script
that shipped joined prompt and answer and kept the first tokens that
fit. A long conversation filled the room by itself: its answer was cut in
the middle, or was gone. The model was trained on answers that stop
halfway, and some examples taught it nothing at all.

The rule: the answer is what the model learns from, so it stays whole.
The prompt is cut from the left, where the oldest part of the
conversation is. An example whose answer leaves no room for any prompt
is dropped, and counted.

Input: four examples, each a prompt and an answer as lists of tokens,
with words standing in for tokens; and the limit. All inline.
Output: for each example, how much of its answer and of its prompt is
kept, as shipped and by the rule.
Run alone: python solution.py
"""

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


def cut_right(prompt, answer, limit):
    """What shipped: prompt and answer are joined, and the first `limit`
    tokens are kept, so whatever does not fit is cut off the end."""
    return (prompt + answer)[:limit]


def fit(prompt, answer, limit):
    """The answer whole, and before it as much of the end of the prompt
    as there is room for. None when the answer leaves no room for any
    prompt: the test comes first, because prompt[-0:] is the whole prompt."""
    room = limit - len(answer)
    if room < 1:
        return None
    return prompt[-room:] + answer


if __name__ == "__main__":
    print(f"{len(EXAMPLES)} examples, and room for {LIMIT} tokens in each\n")
    print(f"{'example':<15}{'prompt':<8}{'answer':<8}{'as shipped':<20}by the rule")
    whole_shipped, whole_ruled, dropped = 0, 0, 0
    for name, (prompt, answer) in EXAMPLES.items():
        shipped = cut_right(prompt, answer, LIMIT)
        ruled = fit(prompt, answer, LIMIT)
        kept = max(0, len(shipped) - len(prompt))
        was = f"answer {kept} of {len(answer)}"
        if ruled is None:
            now = "dropped"
            dropped += 1
        else:
            left = len(ruled) - len(answer)
            now = f"answer {len(answer)} of {len(answer)}, prompt {left} of {len(prompt)}"
            whole_ruled += 1
        print(f"{name:<15}{len(prompt):<8}{len(answer):<8}{was:<20}{now}")
        whole_shipped += kept == len(answer)

    print(f"\nas shipped: examples with their whole answer: {whole_shipped} of {len(EXAMPLES)}")
    print(f"by the rule: examples with their whole answer: {whole_ruled} of {len(EXAMPLES)};",
          f"dropped: {dropped}")

    prompt, answer = EXAMPLES["old address"]
    assert cut_right(prompt, answer, LIMIT) == prompt[:LIMIT], "as shipped: prompt, and no answer"
    assert fit(prompt, answer, LIMIT)[-6:] == answer, "the answer stands whole at the end"
    assert fit(prompt, answer, LIMIT)[:8] == prompt[-8:], "after the newest 8 of the prompt"
    assert fit(["a", "b"], ["c"], LIMIT) == ["a", "b", "c"], "an example that fits stays as it is"
    assert fit(["a", "b"], ["c"] * LIMIT, LIMIT) is None, "an answer that fills the room is dropped"
    print("\nOK")
