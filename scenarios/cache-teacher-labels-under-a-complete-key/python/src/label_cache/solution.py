"""Worked example: cache teacher labels under a complete key.

Orbit labels its distillation set with a teacher model, and keeps the
labels in a cache, so that a run that is repeated does not pay for the
same labels twice. The cache that shipped was keyed by the prompt alone.
Then the team moved to a newer teacher and gave it an instruction with one
more class. The next run found every prompt in the cache, and the new
teacher was never asked. This file makes the key out of everything that
shapes the answer: the teacher, the instruction, and the prompt.

Input: twelve prompts, two teachers, and two instructions, inline.
Output: for four runs, the calls made and the stale labels, both ways.
Run alone: python solution.py
"""

OLD = "Label the ticket as billing, outage, or account."
NEW = "Label the ticket as billing, refund, outage, or account."
RUNS = [("teacher-v1", OLD), ("teacher-v1", OLD), ("teacher-v2", NEW), ("teacher-v2", NEW)]

PROMPTS = [
    "refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon",
    "cannot log in after the update", "change the email on my profile", "refund the unused seats",
    "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app",
    "where is my refund", "add a teammate to the workspace", "export is down for one region",
]


def teacher(model, instruction, prompt, calls):
    """A stand-in for the teacher: fixed rules, so that this file runs
    alone. Every call is added to `calls`, so that the calls can be counted."""
    calls.append((model, prompt))
    if "refund" in prompt and "refund" in instruction:
        return "refund"
    if "refund" in prompt or "invoice" in prompt or "charge" in prompt:
        return "billing"
    if "log in" in prompt and model == "teacher-v2":
        return "account"
    if "down" in prompt or "error" in prompt or "log in" in prompt:
        return "outage"
    return "account"


def key_shipped(model, instruction, prompt):
    """What shipped: the prompt alone."""
    return prompt


def key_complete(model, instruction, prompt):
    """Everything that shapes the answer, as one tuple."""
    return (model, instruction, prompt)


def label_all(prompts, model, instruction, cache, make_key, calls):
    """A label for every prompt: from the cache when its key is there, and
    from the teacher when it is not."""
    labels = []
    for prompt in prompts:
        key = make_key(model, instruction, prompt)
        if key not in cache:
            cache[key] = teacher(model, instruction, prompt, calls)
        labels.append(cache[key])
    return labels


def stale(labels, model, instruction, prompts):
    """How many of the labels are not what this teacher gives with this
    instruction, when it is asked directly."""
    count = 0
    for place in range(len(prompts)):
        if labels[place] != teacher(model, instruction, prompts[place], []):
            count += 1
    return count


if __name__ == "__main__":
    print(f"{len(PROMPTS)} prompts; the teacher changes from {RUNS[0][0]} to {RUNS[-1][0]}, and the instruction gains a class")
    print(f"\n{'run':<32}{'as shipped: calls':>19}{'stale':>7}{'with the rule: calls':>24}{'stale':>7}")
    old_cache, new_cache = {}, {}
    old_calls, new_calls = [], []
    old_stale = new_stale = 0
    for number in range(len(RUNS)):
        model, instruction = RUNS[number]
        before = (len(old_calls), len(new_calls))
        old_labels = label_all(PROMPTS, model, instruction, old_cache, key_shipped, old_calls)
        new_labels = label_all(PROMPTS, model, instruction, new_cache, key_complete, new_calls)
        old_stale = stale(old_labels, model, instruction, PROMPTS)
        new_stale = stale(new_labels, model, instruction, PROMPTS)
        if instruction == NEW:
            name = f"{number + 1}  {model}, new instruction"
        else:
            name = f"{number + 1}  {model}, old instruction"
        print(f"{name:<32}{len(old_calls) - before[0]:>19}{old_stale:>7}{len(new_calls) - before[1]:>24}{new_stale:>7}")

    print(f"\nas shipped, {old_stale} of {len(PROMPTS)} labels in the new set are not what the new teacher gives; with the rule, {new_stale}")
    print(f"the cache holds {len(old_cache)} labels as shipped, and {len(new_cache)} with the rule")

    assert len(old_calls) == len(PROMPTS), "as shipped the teacher was asked in the first run only"
    assert len(new_calls) == 2 * len(PROMPTS), "with the rule each teacher was asked once for each prompt"
    assert old_stale == 5 and new_stale == 0
    print("\nOK")
