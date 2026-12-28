"""Run with the repository as the working directory."""
import json, pathlib
description = "A stalled stream held every request for the full 120 seconds. A worked Python example adds an idle limit and cuts it after 10 seconds of silence."
record = {
  "slug": "cut-a-stalled-stream-with-an-idle-timeout",
  "title": "Cut a stalled stream with an idle timeout: a limit for the whole answer, and a second one for silence",
  "pageTitle": "An idle timeout for a stalled stream",
  "description": description,
  "summary": "Orbit's client waits up to 120 seconds for a streamed answer, because a long answer is worth the wait. One evening the model server stalled: streams began, a few chunks came, and every request then held its connection for the full 120 seconds. A worked Python example gives the stream a second limit, for silence, counted from the start or from the last chunk; whichever limit comes first ends the wait, and the result says which. Five inline streams as a dictionary of pairs, the last item of a list with a guard, the value before in a name of its own, a return from inside a loop, a small function used twice, its exact output, an animation of both waits for every stream, and one practice variation for a model that thinks before its first chunk.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Two limits for one wait: the whole answer, and the silence between chunks",
    "The value before, kept in a name of its own through a loop",
    "A return from inside a loop, and a pair as the result",
    "The last item of a list, asked for only when the list holds one",
    "A dictionary of pairs, taken apart in the line of a loop",
    "A limit that changes after the first item (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/cut-a-stalled-stream-with-an-idle-timeout.json').write_text(text, encoding='utf-8')
print('written')
