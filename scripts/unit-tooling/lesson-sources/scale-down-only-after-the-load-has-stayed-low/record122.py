"""Run with the repository as the working directory."""
import json, pathlib
description = "An autoscaler followed the load each minute and stopped replicas that were still loading. A worked Python example scales down only after a quiet window."
record = {
  "slug": "scale-down-only-after-the-load-has-stayed-low",
  "title": "Scale up at once, and scale down only after the load has stayed low for a whole window",
  "pageTitle": "Scale down only after the load has stayed low",
  "description": description,
  "summary": "Orbit's model runs on replicas that each answer 10 requests a minute, and a new replica loads its model for 2 minutes. The autoscaler that shipped set the replicas each minute to what the minute before had needed. The load wobbles, so it stopped a replica in every dip and started one again a minute later, and the fourth replica was never ready: 9 starts in 24 minutes, and 49 of 529 requests turned away. A worked Python example scales up at once and scales down only after the load has stayed low: the plan for a minute is the most replicas wanted in the last 5 minutes. One start, 4 requests turned away, for 88 replica minutes where what shipped paid 69. A list times a number, max of a slice that cannot begin before zero, enumerate, four values from one function, its exact output, an animation of both plans over the same load, and one practice variation for a floor under the plan.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "An autoscaler that rises at once and falls only after a window of low load: the highest number wanted in the window",
    "Playing a plan against a load, with replicas that take minutes to be ready",
    "A list times a number, and one list added to another",
    "max of a slice whose start cannot go below zero",
    "enumerate, and four values from one function",
    "A floor under the number of replicas, with a default that 0 can override (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/scale-down-only-after-the-load-has-stayed-low.json').write_text(text, encoding='utf-8')
print('written')
