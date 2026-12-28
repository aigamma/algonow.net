"""Run with the repository as the working directory."""
import json, pathlib
description = "A job cut chats in two at the full hour and glued others together. A worked Python example starts a new session where the user paused."
record = {
  "slug": "cut-sessions-at-a-pause-not-at-the-full-hour",
  "title": "Cut the chat log into sessions at a pause, and not at the full hour",
  "pageTitle": "Sessions by a pause, not by the clock hour",
  "description": description,
  "summary": "Orbit builds fine-tuning conversations from its chat log, in which a message has a user and a time and no conversation number. The job that shipped made a session of one user in one clock hour, so a chat that ran over the full hour was cut in two, and two chats in one hour were glued together. A worked Python example starts a new session where the gap to the message before is over a limit: twelve inline messages, datetime.fromisoformat and a difference in minutes, slices of a timestamp, sorted with a tuple as its key, setdefault, a tuple as a dictionary key, a value carried through a loop, its exact output, an animation of both ways over the same messages, and one practice variation in which a New chat button starts a session too.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Sessions by the gap between two messages, where a fixed window cuts and glues",
    "datetime.fromisoformat, and a difference of two times in minutes",
    "Slices of a timestamp, and sorted with a tuple of user and time as its key",
    "setdefault, and a tuple as a dictionary key",
    "A value carried from one turn of a loop to the next",
    "One more condition for a boundary that the log states (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/cut-sessions-at-a-pause-not-at-the-full-hour.json').write_text(text, encoding='utf-8')
print('written')
