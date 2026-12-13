def check(records, claims):
    verdicts = []
    for ref, project, metric, amount in claims:
        source = records.get(ref)
        if source is None:
            verdicts.append("unknown")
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
    assert result == ["supported", "mismatch", "mismatch", "unknown"]
    print("OK")
