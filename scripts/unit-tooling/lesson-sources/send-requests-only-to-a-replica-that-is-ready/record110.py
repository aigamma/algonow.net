"""Run with the repository as the working directory."""
import json, pathlib
description = "A balancer sent requests to replicas that were up and still loading the model. A worked Python example asks two questions: is it alive, and is it ready?"
record = {
  "slug": "send-requests-only-to-a-replica-that-is-ready",
  "title": "Send requests only to a replica that is ready, so that one that is still loading its model does not fail them",
  "pageTitle": "Send requests only to a ready replica",
  "description": description,
  "summary": "Orbit's balancer asked a replica one question, whether its process is up, and sent requests as soon as the answer was yes. A replica loads its model for most of a minute after that, so every restart cost a burst of failed requests: 45 of 180 during a rolling restart of three replicas. A worked Python example asks two questions, alive and ready, sends requests only to replicas that are ready, and leaves a loading one alone: no request fails. An inline rollout as a dictionary of tuples, a comparison as a result, a function handed over as a value, the rest of a division to take turns, None when no replica is there, a set of change points, zip of a list with its own tail, its exact output, an animation both ways, and one practice variation for the supervisor that restarts replicas.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Alive and ready: two questions to a replica, and who asks which",
    "A function handed over as a value, and called by the one that takes it",
    "The rest of a division, to give each item of a list its turn",
    "An empty list as false, and None for nothing to return",
    "A set of change points, sorted, and zip of a list with its own tail",
    "Two tests, each with its own return, and a limit (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/send-requests-only-to-a-replica-that-is-ready.json').write_text(text, encoding='utf-8')
print('written')
