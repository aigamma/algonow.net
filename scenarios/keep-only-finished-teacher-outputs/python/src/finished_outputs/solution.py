"""Worked example: keep only the teacher outputs that finished.

Orbit distills a large model into a small one that turns a support ticket
into a short JSON answer. To save money the teacher was run with a limit of
32 output tokens. For long tickets it ran into the limit, and its answer was
cut off in the middle. Every output was written to the training file all the
same, so the student was shown answers that stop in the middle, and learned
to write them. This file keeps an output as a training target only when the
teacher finished it and the text is a complete JSON object.

Input: seven teacher outputs, inline. Each has the reason the teacher gave
for ending, the tokens it wrote, the words of the ticket, and the text.
Output: what happens to each output, how many are kept, what the others were
dropped for, and whose tickets they were.
Run alone: python solution.py
"""
import json

LIMIT = 32          # the output tokens the teacher was allowed
# What the teacher returned. "finish" is its reason for ending: stop when it
# was done, length when it ran into the limit, filtered when a filter cut in.
OUTPUTS = [
    {"id": "t1", "finish": "stop", "tokens": 22, "words": 38, "text": '{"category": "billing", "summary": "charged twice in May", "next": "refund one charge"}'},
    {"id": "t2", "finish": "length", "tokens": 32, "words": 212, "text": '{"category": "outage", "summary": "dashboard down for all users in the EU since 9:00, the API still answers, the status page was'},
    {"id": "t3", "finish": "stop", "tokens": 23, "words": 45, "text": '{"category": "access", "summary": "cannot reset the password", "next": "send a reset link"}'},
    {"id": "t4", "finish": "stop", "tokens": 25, "words": 52, "text": '{"category": "billing", "summary": "wants the invoice as a PDF", "next": "send the March invoice"}'},
    {"id": "t5", "finish": "length", "tokens": 32, "words": 180, "text": '{"category": "billing", "summary": "three invoices for March disagree with the usage export, asks for a corrected invoice and a'},
    {"id": "t6", "finish": "stop", "tokens": 12, "words": 41, "text": '{"category": "access", "summary": "a new admin can'},
    {"id": "t7", "finish": "filtered", "tokens": 0, "words": 64, "text": ""},
]
WHY = {
    "length": f"cut off at the limit of {LIMIT} tokens",
    "filtered": "stopped by a filter",
    "broken": "the text is not a complete JSON object",
}


def problem(output):
    """Why an output cannot be a training target, or None when it can. The
    teacher has to have finished it, and the text has to be a complete JSON
    object."""
    if output["finish"] != "stop":
        return output["finish"]
    try:
        answer = json.loads(output["text"])
    except json.JSONDecodeError:
        return "broken"
    if not isinstance(answer, dict):
        return "broken"
    return None


def split(outputs):
    """The outputs that can be training targets, and for every other one
    its id and what is wrong with it."""
    kept = []
    dropped = []
    for output in outputs:
        why = problem(output)
        if why is None:
            kept.append(output)
        else:
            dropped.append((output["id"], why))
    return kept, dropped


def by_reason(dropped):
    """How many outputs were dropped for each reason."""
    counts = {}
    for _, why in dropped:
        counts[why] = counts.get(why, 0) + 1
    return counts


def mean_words(outputs):
    """The mean length of the tickets behind some outputs, in words."""
    if not outputs:
        raise ValueError("there are no outputs to take a mean of")
    total = 0
    for output in outputs:
        total += output["words"]
    return total / len(outputs)


if __name__ == "__main__":
    kept, dropped = split(OUTPUTS)
    reasons = dict(dropped)
    print(f"{'id':<4}{'finish':<10}{'tokens':>6}  {'the text ends with':<22}verdict")
    for output in OUTPUTS:
        why = reasons.get(output["id"])
        verdict = "kept" if why is None else "dropped: " + WHY.get(why, why)
        print(f"{output['id']:<4}{output['finish']:<10}{output['tokens']:>6}  {output['text'][-18:]:<22}{verdict}")

    print(f"\nas shipped, all {len(OUTPUTS)} outputs were training targets, and {len(dropped)} of them were not finished answers")
    print(f"kept: {len(kept)} of {len(OUTPUTS)}")
    for why, count in by_reason(dropped).items():
        print(f"dropped: {count}, {WHY.get(why, why)}")
    cut = []
    for output in OUTPUTS:
        if output["finish"] == "length":
            cut.append(output)
    print(f"the tickets of the kept outputs have {mean_words(kept):.0f} words on average, those of the outputs that were cut off have {mean_words(cut):.0f}")

    assert len(kept) + len(dropped) == len(OUTPUTS)
    for output in kept:
        assert output["text"].endswith("}"), "a kept answer is a closed JSON object"
    assert problem({"finish": "stop", "text": "{}"}) is None
    print("\nOK")
