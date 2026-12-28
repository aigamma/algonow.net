"""Run with the repository as the working directory."""
import json, pathlib
description = "A stream reader saved its place before it wrote a batch, and a kill lost events without a sign. A worked Python example writes first and saves after."
record = {
  "slug": "save-your-place-only-after-the-work-is-written",
  "title": "Save your place in a stream only after the work is written, and make the write safe to repeat",
  "pageTitle": "Save your place only after the work is written",
  "description": description,
  "summary": "Orbit's pipeline reads ticket events from a stream in batches of 4, writes them to the training store, and saves its place, so that a job that is started again goes on where the last one stopped. The job that shipped saved its place first and wrote the batch after. Killed between the two, it had saved a place that its work had not reached, and the next run began after events that were never written: 13 of 16 in the store, and nothing failed. A worked Python example writes the batch first and saves the place after it, so a kill repeats work and never skips it, and every event is written under its own key: 16 of 16, after 18 writes. A dictionary for what a job leaves behind, a slice past the end, a function that says whether it finished, a function handed over as a value, its exact output, an animation of both jobs, and one practice variation for a sink that can only be appended to.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The order of the work and the saved place: write first, so that a kill repeats work and never skips it",
    "A write under a key, which a repeat cannot double",
    "A dictionary for the state that a job leaves behind, with a dictionary inside it",
    "A function that returns False from the middle of a loop, and True at its end",
    "A function handed over as a value, and a list plus a list",
    "An append that is safe to repeat: a set of the ids that are already there (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/save-your-place-only-after-the-work-is-written.json').write_text(text, encoding='utf-8')
print('written')
