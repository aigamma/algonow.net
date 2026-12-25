"""Worked example: trim a chat history to a token budget, newest turns first.

Orbit's support assistant sends the whole conversation to the model on every
turn. When a conversation outgrew the context window, the code that shipped
kept the first messages that fit, so the customer's newest question was the
first thing dropped and the model answered an earlier question again. This
file keeps the system message, then walks the history from the newest message
backward and keeps turns while they fit, so what is sent is the most recent
unbroken run of the conversation.

Input: one system message, seven turns, and a budget of 85 tokens, inline.
Output: the messages to send, what was dropped, and what the shipped rule
would have sent. Run alone: python solution.py
"""

SYSTEM = {"role": "system", "content": "You are Orbit's support assistant. Answer from the runbooks and name the runbook."}

HISTORY = [
    {"role": "user", "content": "My API key stopped working this morning."},
    {"role": "assistant", "content": "Keys expire after ninety days. Open Settings, choose API keys, and rotate the key. The new key works at once."},
    {"role": "user", "content": "I rotated it, but the old key still works. Is that expected?"},
    {"role": "assistant", "content": "Yes. The old key stays valid for one hour so that running jobs can finish."},
    {"role": "user", "content": "Can I revoke the old key now instead of waiting?"},
    {"role": "assistant", "content": "Yes. Press Revoke now on the old key's row. Any job still using it fails at once."},
    {"role": "user", "content": "Which of my jobs still use the old key?"},
]

BUDGET = 85


def count_tokens(text):
    """A stand-in for a tokenizer: one token per word. A real tokenizer gives
    other numbers; the arithmetic around it is the same."""
    return len(text.split())


def trim_history(system, history, budget):
    """Return (messages to send, tokens used): the system message, then the
    newest turns that fit in budget tokens, in their original order."""
    if len(history) == 0:
        raise ValueError("history must hold at least one message")
    used = count_tokens(system["content"])
    newest = count_tokens(history[-1]["content"])    # history[-1] is the last item of the list
    if used + newest > budget:
        raise ValueError(f"the system message and the newest message need {used + newest} tokens, budget is {budget}")
    kept = []
    for message in reversed(history):                # newest first; history itself is not changed
        cost = count_tokens(message["content"])
        if used + cost > budget:
            break                                    # stop at the first turn that does not fit
        kept.append(message)
        used += cost
    kept.reverse()                                   # back to oldest first
    return [system] + kept, used


if __name__ == "__main__":
    total = count_tokens(SYSTEM["content"])
    for message in HISTORY:
        total += count_tokens(message["content"])
    print(f"budget {BUDGET} tokens; the system message and {len(HISTORY)} turns need {total}")

    messages, used = trim_history(SYSTEM, HISTORY, BUDGET)
    dropped = len(HISTORY) - (len(messages) - 1)     # messages holds the system message too
    print(f"send {len(messages)} messages, {used} tokens; the {dropped} oldest turns are dropped")
    for message in messages:
        tokens = count_tokens(message["content"])
        print(f"  {message['role']:<9}  {tokens:>2}  {message['content'][:41]}")

    # What shipped, for comparison: the same loop walking from the oldest turn.
    shipped = []
    spent = count_tokens(SYSTEM["content"])
    for message in HISTORY:
        cost = count_tokens(message["content"])
        if spent + cost > BUDGET:
            break
        shipped.append(message)
        spent += cost
    print(f"\nwhat shipped: the first {len(shipped)} turns, {spent} tokens; newest question sent: {HISTORY[-1] in shipped}")

    try:
        trim_history(SYSTEM, HISTORY, 20)
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        trim_history(SYSTEM, [], BUDGET)
    except ValueError as error:
        print(f"rejected: {error}")

    assert messages[0] is SYSTEM and messages[-1] is HISTORY[-1], "the system message leads and the newest turn is last"
    assert messages[1:] == HISTORY[2:], "the five newest turns, oldest first"
    assert used == 76 and used <= BUDGET
    assert HISTORY[-1] not in shipped, "the shipped rule dropped the question being asked"
    print("\nOK")
