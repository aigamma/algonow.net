"""Run with the repository as the working directory."""
import json, pathlib
description = "Chunks of four lines left most rows of a table without their header. A worked Python example begins every chunk of a table with its header."
record = {
  "slug": "repeat-the-table-header-in-every-chunk",
  "title": "Repeat the header of a table in every chunk, so that a row still says what its numbers mean",
  "pageTitle": "Repeat the table header in every chunk",
  "description": description,
  "summary": "Orbit's help center has a table of its plans, and the chunker that shipped cuts every page into chunks of four lines. The first chunk of the table has the header, and the chunks after it have rows only: a name and three numbers, with nothing that says which is the seats and which the price. A worked Python example cuts a table into chunks that each begin with the header: a table of seven rows inline, range with a step, slices that run past the end, two names set from two slices, a list plus a list, raise ValueError for a size with no room, split and strip for the cells of a row, join with a line break, its exact output, an animation of the chunks both ways, and one practice variation that puts a caption on every chunk as well.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Cutting a table into chunks that each begin with its header",
    "range with a step, and slices that run past the end of a list",
    "Two names set from two slices, and a list plus a list",
    "raise ValueError for a size that cannot work",
    "split and strip for the cells of a row, and join with a line break",
    "One line less of room for a caption (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/repeat-the-table-header-in-every-chunk.json').write_text(text, encoding='utf-8')
print('written')
