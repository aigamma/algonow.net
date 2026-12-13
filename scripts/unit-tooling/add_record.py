"""Insert one draft registry record into src/data/engineering.js from a JSON
file, escaping apostrophes for the single-quoted JS strings, and check the
search-facing lengths. Usage: python add_record.py <record.json>"""
import json
import pathlib
import os
import re
import tempfile
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
registry = ROOT / "src/data/engineering.js"
record = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
assert len(record["pageTitle"]) <= 50, ("pageTitle too long", len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155, ("description length", len(record["description"]))
assert record["pageTitle"] != record["title"]
if chr(8212) in json.dumps(record, ensure_ascii=False):
    raise ValueError("Disallowed punctuation")
if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", record["slug"]):
    raise ValueError("Invalid scenario slug")
author = record.get("authoringModel")
if not isinstance(author, str) or not author.strip() or not author.isprintable():
    raise ValueError("Provide the actual authoringModel on a single line")
if record.get("status") != "draft":
    raise ValueError("Register new records as drafts")


def js(value):
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"


lines = ["  {"]
for key in ["slug", "title", "pageTitle", "description", "summary", "track", "language", "status"]:
    lines.append(f"    {key}: {js(record[key])},")
lines.append(f"    difficulty: {js(record['difficulty'])},")
lines.append(f"    durationMinutes: {int(record['durationMinutes'])},")
lines.append("    skills: [" + ", ".join(js(skill) for skill in record["skills"]) + "],")
lines.append(f"    authoringModel: {js(author.strip())},")
lines.append("  },")
block = "\n".join(lines) + "\n"
# Never let two local authors overwrite one another's registry snapshot.
lock = registry.with_suffix(".js.lock")
with lock.open("x") as handle:
    handle.write(str(os.getpid()))
try:
    before = registry.read_bytes()
    newline = "\r\n" if b"\r\n" in before else "\n"
    source = before.decode("utf-8").replace("\r\n", "\n")
    marker = "].map(Object.freeze));\n\nexport function publishedScenarios"
    if source.count(marker) != 1:
        raise ValueError("Registry insertion point changed")
    if re.search(r"""\bslug\s*:\s*['"]""" + record["slug"] + """['"]""", source):
        raise ValueError("Scenario slug already registered")
    updated = source.replace(marker, block + marker).replace("\n", newline)
    with tempfile.NamedTemporaryFile(dir=registry.parent, delete=False) as tmp:
        candidate = pathlib.Path(tmp.name)
        tmp.write(updated.encode("utf-8"))
    try:
        if registry.read_bytes() != before:
            raise RuntimeError("Registry changed during registration")
        candidate.chmod(registry.stat().st_mode)
        candidate.replace(registry)
    finally:
        candidate.unlink(missing_ok=True)
finally:
    lock.unlink()
print("registered draft", record["slug"], "pageTitle", len(record["pageTitle"]), "description", len(record["description"]))
