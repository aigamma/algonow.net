"""Run with the repository as the working directory."""
import json, pathlib
description = "Every balancer sent every request to the replica an old report called least busy. A worked Python example picks two at random and takes the less busy."
record = {
  "slug": "send-a-request-to-the-less-busy-of-two-replicas",
  "title": "Send a request to the less busy of two replicas picked at random, when the report of the loads is old",
  "pageTitle": "Send a request to the less busy of two replicas",
  "description": description,
  "summary": "Orbit's balancers shared one report of the loads, written every few seconds, and each sent every request to the replica that the report called the least busy: until the next report all of them sent everything to the same replica, and it drowned while the others stood idle. A worked Python example picks two replicas at random for each request and sends it to the one that the report calls the less busy: of a burst of eight requests the least busy replica gets five, where as shipped it got all eight. min with a key, a generator with a seed, two results from one function, an empty list that counts as false, sorted and dict on a dictionary, max of the values, a list times a number, its exact output, an animation of the burst both ways, and one practice variation that counts what the balancer has sent since the report. Measured in a seeded run of 8 replicas behind 4 balancers.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "An old report that every balancer reads sends everything to one replica",
    "Pick two replicas at random and send to the less busy of the two",
    "min with a key, and max of the values of a dictionary",
    "A generator with a seed gives the same numbers again",
    "Two results from one function, and an empty list that counts as false",
    "Count what you have sent since the report on top of the report (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/send-a-request-to-the-less-busy-of-two-replicas.json').write_text(text, encoding='utf-8')
print('written')
