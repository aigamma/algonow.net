"""Run with the repository as the working directory."""
import json, pathlib
description = "A nightly job counted each day once, so tickets that arrived late were in no total. A worked Python example counts again the days that arrivals touch."
record = {
  "slug": "count-again-the-days-that-late-records-touch",
  "title": "Count again the days that late records touch, and write each total over",
  "pageTitle": "Count again the days that late records touch",
  "description": description,
  "summary": "Orbit counts its support tickets by the day they were written, and a job counts each day on the night it ends. But tickets from the mobile app can arrive days late, and the job as shipped never looked at a day again: every late ticket was in the store and in no total, and the totals were short of mobile tickets. A worked Python example has the job ask what arrived since its last run, count again every day those arrivals touch, and write the total over: of twelve tickets, eight are in a total as shipped and all twelve with the rule; a night that runs twice changes nothing, where adding counts three tickets twice. A set of the days touched, a chained comparison, a dictionary that a function changes, a copy of a dictionary, an animation of both jobs night by night, and one practice variation that counts the last two days again.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A job that asks what arrived since its last run, not what happened yesterday",
    "Counting a day again from all of its records, and writing the total over",
    "Why a total that is added to breaks when a night runs twice",
    "A set for the days that arrivals touch, and sorted for their order",
    "A chained comparison for what lies after one night and up to another",
    "A look back with range and max, and what it misses (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/count-again-the-days-that-late-records-touch.json').write_text(text, encoding='utf-8')
print('written')
