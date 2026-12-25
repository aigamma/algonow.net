"""Worked example: validate a model's tool call before running it.

Orbit's assistant can issue refunds by calling a tool. The arguments of each
call are written by the model, so they can be anything: a number as text, a
missing field, a negative amount. What shipped passed them straight to the
function. Some calls crashed deep inside with an error nobody could act on,
and some ran although they never should have. This file checks every call
against a small schema first, and names every problem in words the model can
read and correct.

Input: a schema for the refund tool and five tool calls, inline.
Output: for each call, what shipped did with it and what the check says.
Run alone: python solution.py
"""

# What the refund tool accepts. A number may arrive as an int or as a float.
SCHEMA = {
    "ticket_id": {"type": "text"},
    "amount": {"type": "number", "min": 0.01, "max": 500},
    "reason": {"type": "text", "one_of": ["duplicate", "damaged", "late"]},
}
# Five calls as the model wrote them, already parsed from JSON.
CALLS = [
    {"ticket_id": "T-1042", "amount": 49.5, "reason": "duplicate"},
    {"ticket_id": "T-1043", "amount": "50", "reason": "late"},
    {"ticket_id": "T-1044", "amount": -20, "reason": "damaged"},
    {"amount": 30, "reason": "changed my mind", "note": "customer is upset"},
    {"ticket_id": "T-1046", "amount": True, "reason": "late"},
]


def refund(ticket_id, amount, reason):
    """The tool itself. It trusts its arguments."""
    return f"refunded {amount:.2f} on {ticket_id} ({reason})"


def validate(args, schema):
    """Every problem with the arguments of one call, as sentences. An empty
    list means the call may run."""
    problems = []
    for name in sorted(schema.keys() - args.keys()):
        problems.append(f"missing argument: {name}")
    for name in sorted(args.keys() - schema.keys()):
        problems.append(f"unknown argument: {name}")
    for name, rule in schema.items():
        if name not in args:
            continue
        value = args[name]
        if rule["type"] == "number":
            if isinstance(value, bool) or not isinstance(value, (int, float)):      # True is an int in Python
                problems.append(f"{name} must be a number, got {type(value).__name__}")
            elif "min" in rule and not value >= rule["min"]:                        # "not >=" also catches nan
                problems.append(f"{name} must be at least {rule['min']}, got {value}")
            elif "max" in rule and not value <= rule["max"]:
                problems.append(f"{name} must be at most {rule['max']}, got {value}")
        elif not isinstance(value, str):
            problems.append(f"{name} must be text, got {type(value).__name__}")
        elif "one_of" in rule and value not in rule["one_of"]:
            problems.append(f"{name} must be one of {', '.join(rule['one_of'])}; got {value!r}")
    return problems


def run_checked(args, schema):
    """Run the tool only when the call has no problems."""
    problems = validate(args, schema)
    if problems:
        return "rejected", problems
    return "done", refund(**args)


def run_unchecked(args):
    """What shipped: pass whatever the model wrote straight to the tool. The
    crash is caught here only so that the demonstration can go on."""
    try:
        return "done", refund(**args)
    except (TypeError, ValueError) as error:
        return "crashed", type(error).__name__


if __name__ == "__main__":
    print(f"{len(CALLS)} tool calls for refund(ticket_id, amount, reason)")
    right = crashed = wrong = rejected = named = 0
    for number, args in enumerate(CALLS, start=1):
        print(f"\ncall {number}: {args}")
        outcome, detail = run_unchecked(args)
        status, result = run_checked(args, SCHEMA)
        if outcome == "crashed":
            crashed += 1
            print(f"  what shipped: crashed with {detail}")
        else:
            print(f"  what shipped: {detail}")
            if status == "done":
                right += 1
            else:
                wrong += 1
        if status == "done":
            print(f"  checked:      {result}")
        else:
            rejected += 1
            named += len(result)
            print("  checked:      rejected")
            for problem in result:
                print(f"    {problem}")

    print(f"\nwhat shipped: {right} right, {crashed} crashed, {wrong} ran that never should have")
    print(f"checked:      {len(CALLS) - rejected} run, {rejected} rejected with {named} problems named")

    assert validate(CALLS[0], SCHEMA) == [] and (right, crashed, wrong) == (1, 2, 2)
    assert run_unchecked(CALLS[2]) == ("done", "refunded -20.00 on T-1044 (damaged)"), "a negative refund was issued"
    assert run_unchecked(CALLS[4]) == ("done", "refunded 1.00 on T-1046 (late)"), "True was taken for 1"
    assert len(validate(CALLS[3], SCHEMA)) == 3, "every problem of a call is named, not only the first"
    print("\nOK")
