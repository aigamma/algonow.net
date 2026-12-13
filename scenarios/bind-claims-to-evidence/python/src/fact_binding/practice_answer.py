def check(records, claims):
    verdicts = []
    for ref, project, metric, amount in claims:
        source = records.get(ref)
        if source is None:
            # --- answer begins ---
            if (project, metric, amount) in records.values():
                verdicts.append("wrong citation")
            else:
                verdicts.append("unknown")
            # --- answer ends ---
        elif source == (project, metric, amount):
            verdicts.append("supported")
        else:
            verdicts.append("mismatch")
    return verdicts


RECORDS = {
    "r1": ("Oak", "resolved", 30),
    "r2": ("Elm", "resolved", 90),
    "r3": ("Oak", "opened", 90),
}
CLAIMS = [
    ("r1", "Oak", "resolved", 30),
    ("r2", "Oak", "resolved", 90),
    ("r3", "Oak", "resolved", 90),
    ("r4", "Elm", "resolved", 90),
]

if __name__ == "__main__":
    result = check(RECORDS, CLAIMS)
    print(result)
    assert result == ["supported", "mismatch", "mismatch", "wrong citation"]
    print("OK")
