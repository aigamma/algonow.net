"""Run with the repository as the working directory."""
import json, pathlib
description = "A test failed every run that read before it wrote. A worked Python example replays an agent's calls and compares the state they leave."
record = {
  "slug": "grade-an-agent-by-the-state-it-leaves",
  "title": "Grade an agent by the state it leaves, and not by matching its calls to one reference path",
  "pageTitle": "Grade an agent by the state it leaves",
  "description": description,
  "summary": "Orbit's support agent works with tools, and its test kept one list of calls for each task: a run passed when its calls were that list. A new version that looks an order up before it changes it did the tasks better and failed nearly every test. A worked Python example replays the calls of a run on a fresh copy of the starting state, replays the reference calls on another, passes the run when the two states are equal, and says what differs when they are not: of five runs one passes by its steps and three by the state they leave. A call as a tuple, a dictionary of functions, a star in a call, copy.deepcopy against dict, a set of pairs and its minus sign, == on dictionaries, a pair taken apart in the for line, widths in an f-string, its exact output, an animation of every run with both verdicts, and one practice variation for notes in the agent's own words. Measured on 2,000 seeded runs of two made-up agents.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A task asks for a state of the world, so the state is what a grader compares",
    "Replay the calls of a run on a fresh copy, and the reference calls on another",
    "A dictionary of functions, and a star that hands a tuple to a call",
    "copy.deepcopy copies all the way down; dict copies the outside only",
    "A set of pairs, its minus sign, and == on dictionaries",
    "Compare what may not differ, and count what may (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/grade-an-agent-by-the-state-it-leaves.json').write_text(text, encoding='utf-8')
print('written')
