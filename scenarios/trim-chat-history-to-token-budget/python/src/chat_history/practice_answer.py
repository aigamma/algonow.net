"""Answer to the practice variation: trim_history drops assistant replies from
the front of the turns it kept, so the history sent always begins with a user
turn. Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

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

BUDGET = 70


def count_tokens(text):
    """A stand-in for a tokenizer: one token per word. A real tokenizer gives
    other numbers; the arithmetic around it is the same."""
    return len(text.split())


# --- answer begins ---
def trim_history(system, history, budget):
    """Return (messages to send, tokens used): the system message, then the
    newest turns that fit in budget tokens, in their original order, never
    beginning with an assistant reply whose question was cut."""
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
    while len(kept) > 1 and kept[0]["role"] == "assistant":
        used -= count_tokens(kept[0]["content"])     # give its tokens back
        kept.pop(0)                                  # and remove the first item of the list
    return [system] + kept, used
# --- answer ends ---


if __name__ == "__main__":
    messages, used = trim_history(SYSTEM, HISTORY, BUDGET)
    if len(messages) != 4 or used != 49 or messages[1]["role"] != "user":
        print(f"NOT OK: expected 4 messages and 49 tokens with a user turn after the system message; got {len(messages)} messages, {used} tokens, first turn from the {messages[1]['role']}")
        print("Drop assistant replies from the front of the kept turns.")
        sys.exit(1)
    print(f"budget {BUDGET} tokens; send {len(messages)} messages, {used} tokens")
    for message in messages:
        tokens = count_tokens(message["content"])
        print(f"  {message['role']:<9}  {tokens:>2}  {message['content'][:41]}")
    print(f"the history sent begins with a {messages[1]['role']} turn")

    wider, wider_used = trim_history(SYSTEM, HISTORY, 85)
    print(f"\nbudget 85: {len(wider)} messages, {wider_used} tokens, the same as before the change")

    try:
        trim_history(SYSTEM, HISTORY, 20)
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        trim_history(SYSTEM, [], BUDGET)
    except ValueError as error:
        print(f"rejected: {error}")

    print("\nOK")
