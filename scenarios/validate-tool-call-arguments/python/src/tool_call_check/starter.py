"""Practice: change one behavior of the worked example.

The fourth call carries a note for the agent, and the check calls it an
unknown argument. The tool should accept a note, but not require one. Write
validate_with_optional: a rule may carry "optional": True; an optional
argument that is missing is no problem, and one that is present is checked
like any other.

Hint: the worked function already does all the checking. Build a smaller
schema first: walk schema.items(), and keep a rule when its argument is in
args, or when rule.get("optional", False) is false. Then return what validate
says about args and that smaller schema.

Expected: with an optional note in the schema, the first call has no
problems, and the fourth has two: the missing ticket_id and the reason.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def validate_with_optional(args, schema):
    """Your change goes here: an optional argument that is missing is no
    problem, and one that is present is checked like any other."""
    return validate(args, schema)


if __name__ == "__main__":
    schema = dict(SCHEMA)                           # a copy, so that SCHEMA itself stays as it is
    schema["note"] = {"type": "text", "optional": True}
    first = validate_with_optional(CALLS[0], schema)
    if first != []:
        print(f"NOT OK: the first call leaves out the optional note and has no problems; got {first}")
        print("Leave an optional rule out of the schema when its argument is not in the call, then use validate.")
        sys.exit(1)
    fourth = validate_with_optional(CALLS[3], schema)
    if fourth != ["missing argument: ticket_id", "reason must be one of duplicate, damaged, late; got 'changed my mind'"]:
        print(f"NOT OK: the fourth call still misses ticket_id and has a reason that is not allowed, and nothing else; got {fourth}")
        sys.exit(1)
    wrong_note = validate_with_optional({"ticket_id": "T-1", "amount": 5, "reason": "late", "note": 7}, schema)
    if wrong_note != ["note must be text, got int"]:
        print(f"NOT OK: an optional argument that is present is still checked; got {wrong_note}")
        sys.exit(1)

    print("the schema now allows a note and does not require one")
    for number in [1, 4]:
        problems = validate_with_optional(CALLS[number - 1], schema)
        print(f"call {number}: {len(problems)} problems")
        for problem in problems:
            print(f"    {problem}")
    print(f"a note that is not text: {wrong_note[0]}")
    print(f"an empty call still misses {len(validate_with_optional({}, schema))} arguments")

    assert "note" not in SCHEMA, "the copy was changed, not the original"
    print("\nOK")
