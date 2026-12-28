import json, pathlib
description = "A fallback that caught every error let the weakest model answer malformed requests, unreported. A worked Python example catches only what a fallback fixes."
record = {
  "slug": "fall-back-only-on-errors-another-model-can-fix",
  "title": "Fall back to another model only on errors that another model can fix, so a wrong request is not answered by the weakest one",
  "pageTitle": "Fall back only on errors a fallback can fix",
  "description": description,
  "summary": "Orbit's assistant asks a large model and falls back to a medium and then to a small one. The fallback caught every error. When a release built requests with a field missing, the two strict models refused them and the small one answered, so for two days those users got the weakest model at three calls for each request, and no error was reported. A worked Python example falls back only when a model timed out or was busy, and passes every other error on at once, with a result that says which model answered and what failed before it. Of four requests, the malformed one is answered by the small model after three calls as shipped, and is passed on after one call with the rule: nine calls against seven. In a simulated run of 20,000 requests, the small model answers 1,060 as shipped, and 1,019 of those are malformed requests that should have been errors. It uses try and except with a tuple of error types, an error caught as a name and its type read, return inside try, an error that is left to pass on, and raise at the end of a loop. Its exact output, an animation of the four requests going down the chain, and one practice variation that sets the weakest model a request may fall back to.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "except with a tuple of error types, and nothing wider",
    "An error that is not caught passes on to the caller",
    "return inside try, so that the first answer ends the loop",
    "raise after a loop, for when nothing worked",
    "list.index and a slice to cut a chain short (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/fall-back-only-on-errors-another-model-can-fix.json').write_text(text, encoding='utf-8')
print('written')
