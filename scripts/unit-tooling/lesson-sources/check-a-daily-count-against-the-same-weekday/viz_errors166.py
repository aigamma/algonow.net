"""Deliberate errors for the model of the figure of lesson 166: each is one change of the text of
sameWeekdayModel.js that the figure tests must notice. An entry is (old, new, what)."""

E = []


def add(old, new, what):
    E.append((old, new, what))


def each(line, changes):
    """Several errors in one line of the model."""
    for part, other, what in changes:
        assert line.count(part) == 1, (part, what, line.count(part))
        add(line, line.replace(part, other), what)


# ---------------------------------------------------------------- the port of the lesson
NAMED = "const named = (name, message) => { const error = new Error(message); error.name = name; return error; };"
each(NAMED, [(" error.name = name;", "", "errors: an error has no name of its own"), ("new Error(message)", "new Error(name)", "errors: an error has its name as its message")])
Y1 = "  if (day < 1) return null;"
add(Y1 + "\n", "", "yesterday: the first day is held against a day that is not there")
each(Y1, [("day < 1", "day < 2", "yesterday: the second day has nothing to go by"), ("return null", "return 0", "yesterday: nothing to go by is a count of zero"), ("day < 1", "day < 0", "yesterday: only a day below zero has nothing to go by")])
Y2 = "  if (day > counts.length) throw named('IndexError', `no day ${day - 1} among ${counts.length}`);"
add(Y2 + "\n", "", "yesterday: a day past the end has no error")
each(Y2, [("day > counts.length", "day >= counts.length", "yesterday: the day after the last is refused"), ("day > counts.length", "day > counts.length + 1", "yesterday: two days past the end are taken"), ("'IndexError'", "'RangeError'", "yesterday: a day past the end has the name of another error"),
          ("`no day ${day - 1} among", "`no day ${day} among", "yesterday: the message names the day itself")])
Y3 = "  return counts[day - 1];"
each(Y3, [("counts[day - 1]", "counts[day]", "yesterday: a day is held against itself"), ("counts[day - 1]", "counts[day - 2]", "yesterday: a day is held against the day before yesterday")])
M1 = "  if (values.length === 0) throw named('StatisticsError', 'no median for empty data');"
add(M1 + "\n", "", "median: nothing has a median that is no number")
each(M1, [("'StatisticsError'", "'ValueError'", "median: nothing has the name of another error"), ("'no median for empty data'", "'no median'", "median: other words for no median")])
M2 = "  const sorted = [...values].sort((one, other) => one - other);"
each(M2, [(".sort((one, other) => one - other)", ".sort()", "median: the values are sorted as texts"), ("[...values].sort", "values.sort", "median: the values that are handed over are put in order"), (".sort((one, other) => one - other)", "", "median: the values are not sorted")])
M3 = "  const middle = Math.floor(sorted.length / 2);"
each(M3, [("Math.floor(", "Math.ceil(", "median: the middle of an odd number of values is one too far"), ("sorted.length / 2", "(sorted.length - 1) / 2", "median: the middle of an even number of values is one too early")])
M4 = "  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;"
each(M4, [("% 2 === 1 ?", "% 2 === 0 ?", "median: odd and even are swapped"), ("(sorted[middle - 1] + sorted[middle]) / 2", "sorted[middle - 1]", "median: the lower of the two in the middle"), ("(sorted[middle - 1] + sorted[middle]) / 2", "sorted[middle]", "median: the higher of the two in the middle"),
          ("(sorted[middle - 1] + sorted[middle]) / 2", "(sorted[middle] + sorted[middle + 1]) / 2", "median: the two after the middle"), ("? sorted[middle] :", "? sorted[0] :", "median: the smallest of an odd number of values")])
W1 = "  if (day < 7 * weeks) return null;"
add(W1 + "\n", "", "same weekday: no day is turned away")
each(W1, [("day < 7 * weeks", "day <= 7 * weeks", "same weekday: the first day with enough history is turned away"), ("day < 7 * weeks", "day < 7 * weeks - 1", "same weekday: a day with one day too little is let through"), ("return null", "return 0", "same weekday: too little history is a count of zero"),
          ("day < 7 * weeks", "day < weeks", "same weekday: the guard counts days and not weeks")])
W2 = "  for (let place = day - 7 * weeks; place < Math.min(day, counts.length); place += 7) found.push(counts[place]);"
each(W2, [("place = day - 7 * weeks;", "place = day - 7 * weeks + 7;", "same weekday: one week fewer than asked"), ("place = day - 7 * weeks;", "place = day - 35;", "same weekday: five weeks whatever is asked"), ("place < Math.min(day, counts.length)", "place < day", "same weekday: a day past the end is looked at"),
          ("place < Math.min(day, counts.length)", "place <= Math.min(day, counts.length - 1)", "same weekday: the day itself is in the history"), ("place < Math.min(day, counts.length)", "place < counts.length", "same weekday: later days are in the history"),
          ("place += 7", "place += 1", "same weekday: every day of the weeks"), ("place = day - 7 * weeks;", "place = day - 7 * weeks + 1;", "same weekday: the days after the same weekday"), ("place < Math.min(day, counts.length)", "place < Math.min(day - 7, counts.length)", "same weekday: the day a week before is left out")])
W3 = "  return median(found);"
each(W3, [("median(found)", "Math.max(...found)", "same weekday: the largest of the days"), ("median(found)", "found[0]", "same weekday: the earliest of the days"), ("median(found)", "found.reduce((total, value) => total + value, 0) / found.length", "same weekday: the mean of the days")])
O1 = "export const off = (count, expected, low) => expected !== null && count * 100 < expected * low;"
each(O1, [("expected !== null && ", "", "off: nothing to expect is not looked for"), ("count * 100 < expected * low", "count * 100 <= expected * low", "off: a count at the limit is off"), ("count * 100 < expected * low", "count < expected * low", "off: the count is not taken times 100"),
          ("count * 100 < expected * low", "count * 100 > expected * low", "off: a count over the limit is off"), ("expected * low", "expected * (100 - low)", "off: the limit is what may be lost"), ("expected !== null &&", "expected === null ||", "off: a day with nothing to expect is off")])
O2 = "export const offBothWays = (count, expected, low, high) => expected !== null && (count * 100 < expected * low || count * 100 > expected * high);"
each(O2, [("expected !== null && (count * 100 < expected * low || count * 100 > expected * high)", "(count * 100 < expected * low || count * 100 > expected * high)", "answer: nothing to expect is not looked for"), (" || ", " && ", "answer: a count has to be too low and too high"),
          ("count * 100 > expected * high", "count * 100 >= expected * high", "answer: a count at the upper limit is off"), ("count * 100 > expected * high", "count * 100 > expected * low", "answer: the upper limit is the lower one"), ("count * 100 < expected * low || ", "", "answer: a count that is too low is not off"),
          (" || count * 100 > expected * high", "", "answer: a count that is too high is not off"), ("count * 100 < expected * low", "count * 100 <= expected * low", "answer: a count at the lower limit is off"), ("count * 100 > expected * high", "count > 2 * expected", "answer: too high is over twice what is expected")])
A1 = "  counts.forEach((count, day) => { if (isOff(count, expect(counts, day))) found.push(day); });"
each(A1, [("found.push(day)", "found.push(count)", "alerts: the counts are given and not the days"), ("found.push(day)", "found.unshift(day)", "alerts: the last day stands first"), ("if (isOff(count, expect(counts, day)))", "if (!isOff(count, expect(counts, day)))", "alerts: the days that are not off"),
          ("expect(counts, day)", "expect(counts, day - 1)", "alerts: what is expected is that of the day before"), ("isOff(count, expect(counts, day))", "isOff(expect(counts, day), count)", "alerts: the count and what is expected are swapped"), ("found.push(day)", "found.push(day + 1)", "alerts: the days are counted from one")])

# ---------------------------------------------------------------- the calendar
D1 = "  const shifted = month <= 2 ? year - 1 : year;"
each(D1, [("month <= 2", "month < 2", "calendar: February belongs to the year that begins in March"), ("year - 1 : year", "year : year", "calendar: January and February are not put in the year before")])
D2 = "  const era = whole(shifted / 400);"
each(D2, [("shifted / 400", "shifted / 100", "calendar: an era of a hundred years")])
add("  const inEra = shifted - era * 400;", "  const inEra = shifted - era * 100;", "calendar: the year in its era is counted in hundreds")
D4 = "  const inYear = whole((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + date - 1;"
each(D4, [("153 *", "152 *", "calendar: the months are a little short"), ("month - 3 : month + 9", "month - 3 : month + 8", "calendar: January and February stand a month early"), ("month - 3 : month + 9", "month - 2 : month + 9", "calendar: March to December stand a month late"), ("+ 2) / 5)", "+ 1) / 5)", "calendar: a month begins a day early"),
          ("+ date - 1", "+ date", "calendar: the days of a month are counted from one"), ("month > 2 ?", "month > 3 ?", "calendar: March is put with January and February")])
D5 = "  return era * 146097 + inEra * 365 + whole(inEra / 4) - whole(inEra / 100) + inYear;"
each(D5, [("era * 146097", "era * 146096", "calendar: an era is a day short"), ("inEra * 365", "inEra * 366", "calendar: every year has 366 days"), (" + whole(inEra / 4)", "", "calendar: no year has a leap day"), (" - whole(inEra / 100)", "", "calendar: every hundredth year has a leap day"),
          ("- whole(inEra / 100)", "+ whole(inEra / 100)", "calendar: a hundredth year has two leap days"), ("whole(inEra / 4)", "whole(inEra / 5)", "calendar: a leap day every five years")])
F1 = "  const era = whole(number / 146097);"
each(F1, [("number / 146097", "number / 146098", "calendar back: an era is a day long")])
add("  const inEra = number - era * 146097;", "  const inEra = number - era * 146096;", "calendar back: the day in its era is counted with a shorter era")
F3 = "  const yearOfEra = whole((inEra - whole(inEra / 1460) + whole(inEra / 36524) - whole(inEra / 146096)) / 365);"
each(F3, [(" - whole(inEra / 1460)", "", "calendar back: the leap days are not taken off"), (" + whole(inEra / 36524)", "", "calendar back: the hundredth years are not given back"), (" - whole(inEra / 146096)", "", "calendar back: the last day of an era is a year too far"), ("/ 365);", "/ 366);", "calendar back: a year of 366 days"),
          ("inEra / 1460)", "inEra / 1461)", "calendar back: four years have a day more"), ("inEra / 36524)", "inEra / 36525)", "calendar back: a hundred years have a day more")])
F4 = "  const inYear = inEra - (365 * yearOfEra + whole(yearOfEra / 4) - whole(yearOfEra / 100));"
each(F4, [(" + whole(yearOfEra / 4)", "", "calendar back: the day in its year forgets the leap days"), (" - whole(yearOfEra / 100)", "", "calendar back: the day in its year forgets the hundredth years"), ("365 * yearOfEra", "366 * yearOfEra", "calendar back: the day in its year takes 366 days a year off")])
F5 = "  const shifted = whole((5 * inYear + 2) / 153);"
each(F5, [("5 * inYear + 2", "5 * inYear + 3", "calendar back: a month ends a day early"), ("/ 153)", "/ 152)", "calendar back: the months are a little short"), ("5 * inYear + 2", "5 * inYear", "calendar back: a month ends a day late")])
F6 = "  const month = shifted < 10 ? shifted + 3 : shifted - 9;"
each(F6, [("shifted < 10", "shifted < 11", "calendar back: February is a thirteenth month"), ("shifted < 10", "shifted < 9", "calendar back: December is a month of nothing"), ("shifted + 3", "shifted + 2", "calendar back: March to December are a month early"), ("shifted - 9", "shifted - 10", "calendar back: January and February are a month early")])
F7 = "  return [yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, inYear - whole((153 * shifted + 2) / 5) + 1];"
each(F7, [("(month <= 2 ? 1 : 0)", "(month < 2 ? 1 : 0)", "calendar back: February stays in the year before"), (" + (month <= 2 ? 1 : 0)", "", "calendar back: January and February stay in the year before"), ("era * 400", "era * 100", "calendar back: an era gives a hundred years"),
          ("(153 * shifted + 2) / 5", "(153 * shifted + 1) / 5", "calendar back: some months begin a day early"), (") + 1];", ")];", "calendar back: the days of a month are counted from zero"), ("month, inYear", "inYear, month", "calendar back: the month and the day are swapped")])
S1 = "  const parts = String(start).split('-');"
each(S1, [(".split('-')", ".split('/')", "start: the parts are cut at a stroke")])
S2 = "  if (start.length !== 10 || parts.length !== 3 || parts[0].length !== 4 || parts[1].length !== 2 || parts.some((part) => [...part].some((sign) => sign < '0' || sign > '9'))) throw named('ValueError', `Invalid isoformat string: ${start}`);"
add(S2 + "\n", "", "start: a text of any shape is read")
each(S2, [("start.length !== 10 || ", "", "start: a text of any length is read"), ("parts.length !== 3 || ", "", "start: a text of four parts is read"), ("parts[0].length !== 4 || ", "", "start: a year of three figures is read"), ("parts[1].length !== 2 || ", "", "start: a month of three figures is read"),
          (" || parts.some((part) => [...part].some((sign) => sign < '0' || sign > '9'))", "", "start: signs that are no figures are read"), ("sign < '0' || sign > '9'", "sign > '9'", "start: a sign before the figures is read"), ("sign < '0' || sign > '9'", "sign < '0'", "start: a letter is read"),
          ("named('ValueError', `Invalid isoformat", "named('TypeError', `Invalid isoformat", "start: a text that is no date has the name of another error"), ("`Invalid isoformat string: ${start}`", "`no date: ${start}`", "start: other words for a text that is no date"),
          ("start.length !== 10", "start.length > 10", "start: a short text is read"), ("parts[0].length !== 4", "parts[0].length > 4", "start: a short year is read")])
S3 = "  const [year, month, date] = parts.map(Number);"
each(S3, [("[year, month, date]", "[year, date, month]", "start: the month and the day are swapped")])
S4 = "  if (year < 1 || dateOf(number).join('-') !== [year, month, date].join('-')) throw named('ValueError', `no such day: ${start}`);"
add(S4 + "\n", "", "start: a day that no month has is read")
each(S4, [("year < 1 || ", "", "start: the year 0 is read"), ("year < 1 || dateOf(number).join('-') !== [year, month, date].join('-')", "year < 1", "start: only the year is looked at"), ("'ValueError', `no such day", "'RangeError', `no such day", "start: a day that no month has has the name of another error"),
          ("`no such day: ${start}`", "`no day: ${start}`", "start: other words for a day that no month has"), ("year < 1", "year < 2", "start: the year 1 is refused")])
add("  return number;\n}\nconst two", "  return number + 1;\n}\nconst two", "start: the start is a day late")
add("const two = (value) => String(value).padStart(2, '0');", "const two = (value) => String(value).padStart(2, ' ');", "named: a month of one figure is filled with a blank")
add("const two = (value) => String(value).padStart(2, '0');", "const two = (value) => String(value);", "named: a month of one figure has one figure")
N1 = "  const number = startNumber(start) + day;"
each(N1, [("+ day", "- day", "named: the days are counted back"), ("+ day", "+ day + 1", "named: every day is a day late"), ("+ day", "+ 7 * day", "named: the days are counted as weeks")])
N2 = "  return `${String(year).padStart(4, '0')}-${two(month)}-${two(date)} ${names[(number + 2) % 7]}`;"
each(N2, [("String(year).padStart(4, '0')", "String(year)", "named: a year has as many figures as it needs"), ("${two(month)}-${two(date)}", "${two(date)}-${two(month)}", "named: the day stands before the month"), ("(number + 2) % 7", "(number + 3) % 7", "named: every weekday is a day late"),
          ("(number + 2) % 7", "(number + 1) % 7", "named: every weekday is a day early"), ("(number + 2) % 7", "number % 7", "named: the week starts on a Wednesday"), ("${two(date)} ${names", "${two(date)}, ${names", "named: a comma after the date"), ("names[(number + 2) % 7]", "names[day % 7]", "named: the weekday is counted from the first count"),
          ("-${two(month)}-", "/${two(month)}/", "named: strokes in the date")])
add("const lengthOf = (text) => [...text].length;", "const lengthOf = (text) => text.length;", "room: a name is measured in units and not in characters")
C1 = "const isCount = (value) => Number.isInteger(value) && value >= 1 && value <= ROOM.count;"
each(C1, [("Number.isInteger(value) && ", "", "room: a count with a fraction is taken"), ("value >= 1", "value >= 0", "room: a count of nothing is taken"), ("value <= ROOM.count", "value < ROOM.count", "room: a count at the top of the room is refused"), ("value >= 1 && ", "", "room: a count below nothing is taken"),
          (" && value <= ROOM.count", "", "room: a count over the top of the room is taken")])
RM = "export const ROOM = { weeks: [2, 5], days: 42, count: 2400, name: 3, alerts: 3, high: [101, 240], years: [2000, 2099] };"
each(RM, [("weeks: [2, 5]", "weeks: [1, 5]", "room: a rule that looks back one week is taken"), ("weeks: [2, 5]", "weeks: [3, 5]", "room: a rule that looks back two weeks is refused"), ("weeks: [2, 5]", "weeks: [2, 4]", "room: a rule that looks back five weeks is refused"), ("weeks: [2, 5]", "weeks: [2, 6]", "room: a rule that looks back six weeks is taken"),
          ("days: 42", "days: 49", "room: seven weeks of counts are taken"), ("days: 42", "days: 35", "room: six weeks of counts are refused"), ("count: 2400", "count: 2399", "room: a count of 2,400 is refused"), ("count: 2400", "count: 2500", "room: the bars are lower"), ("name: 3", "name: 2", "room: a name of three characters is refused"),
          ("name: 3", "name: 4", "room: a name of four characters is taken"), ("alerts: 3", "alerts: 2", "room: three alerts are refused"), ("alerts: 3", "alerts: 4", "room: four alerts are taken"), ("high: [101, 240]", "high: [100, 240]", "room: an upper limit of 100 is taken"), ("high: [101, 240]", "high: [102, 240]", "room: an upper limit of 101 is refused"),
          ("high: [101, 240]", "high: [101, 239]", "room: an upper limit of 240 is refused"), ("high: [101, 240]", "high: [101, 241]", "room: an upper limit of 241 is taken"), ("years: [2000, 2099]", "years: [2001, 2099]", "room: a start in 2000 is refused"), ("years: [2000, 2099]", "years: [1999, 2099]", "room: a start in 1999 is taken"),
          ("years: [2000, 2099]", "years: [2000, 2098]", "room: a start in 2099 is refused"), ("years: [2000, 2099]", "years: [2000, 2100]", "room: a start in 2100 is taken")])

# ---------------------------------------------------------------- the story and the trace
ST1 = "  return { missed: trace.alerts.rule.find((day) => !trace.alerts.shipped.includes(day)),"
each(ST1, [("trace.alerts.rule.find((day) => !trace.alerts.shipped.includes(day))", "trace.alerts.rule[0]", "story: the first alert of the rule, whatever the check as shipped makes of it"), ("trace.alerts.rule.find(", "trace.alerts.rule.findLast(", "story: the last day that goes through as shipped"),
           ("!trace.alerts.shipped.includes(day)", "trace.alerts.shipped.includes(day)", "story: a day that both checks find")])
ST2 = "    quiet: [...trace.alerts.shipped].reverse().find((day) => trace.days[day].usual !== null && !trace.alerts.rule.includes(day)),"
each(ST2, [("[...trace.alerts.shipped].reverse().find(", "trace.alerts.shipped.find(", "story: the first day on which the check as shipped fires alone"), ("[...trace.alerts.shipped].reverse()", "trace.alerts.shipped.reverse()", "story: the alerts as shipped are turned around for good"),
           ("trace.days[day].usual !== null && ", "", "story: a day that the rule cannot judge"), (" && !trace.alerts.rule.includes(day)", "", "story: a day on which both checks fire"), ("!trace.alerts.rule.includes(day)", "trace.alerts.rule.includes(day)", "story: the last day that both checks find")])
ST3 = "    high: trace.practice.alerts.answer.find((day) => !trace.practice.alerts.shipped.includes(day)) };"
each(ST3, [("trace.practice.alerts.answer.find((day) => !trace.practice.alerts.shipped.includes(day))", "trace.practice.alerts.answer[0]", "story: the first alert of the answer, whatever the practice file as shipped makes of it"),
           ("trace.practice.alerts.answer.find(", "trace.practice.alerts.answer.findLast(", "story: the last day that only the answer finds"), ("!trace.practice.alerts.shipped.includes(day)", "!trace.alerts.shipped.includes(day)", "story: the answer is held against the check as shipped of the lesson")])
B1 = "  if (!(Number.isInteger(weeks) && weeks >= ROOM.weeks[0] && weeks <= ROOM.weeks[1])) throw named('ValueError', `a rule that looks back ${ROOM.weeks[0]} to ${ROOM.weeks[1]} weeks`);"
add(B1 + "\n", "", "room: any number of weeks is taken")
each(B1, [("Number.isInteger(weeks) && ", "", "room: a number of weeks with a fraction is taken"), ("weeks >= ROOM.weeks[0] && ", "", "room: too few weeks are taken"), (" && weeks <= ROOM.weeks[1]", "", "room: too many weeks are taken"), ("named('ValueError', `a rule", "named('RangeError', `a rule", "room: the weeks have the name of another error"),
          ("`a rule that looks back ${ROOM.weeks[0]} to ${ROOM.weeks[1]} weeks`", "`${ROOM.weeks[0]} to ${ROOM.weeks[1]} weeks`", "room: other words for the weeks")])
B2 = "  if (counts.length % 7 !== 0 || counts.length < 7 * (weeks + 1) || counts.length > ROOM.days || !counts.every(isCount)) throw named('ValueError', `counts for whole weeks, one more than the rule looks back and ${ROOM.days / 7} at most, each a whole number from 1 to ${ROOM.count}`);"
add(B2 + "\n", "", "room: any counts are taken")
each(B2, [("counts.length % 7 !== 0 || ", "", "room: a week that is not whole is taken"), ("counts.length < 7 * (weeks + 1) || ", "", "room: counts without a week to judge are taken"), ("counts.length > ROOM.days || ", "", "room: more counts than the picture has room for are taken"), (" || !counts.every(isCount)", "", "room: counts that are none are taken"),
          ("7 * (weeks + 1)", "7 * (weeks + 2)", "room: two weeks to judge are asked for"), ("named('ValueError', `counts for", "named('RangeError', `counts for", "room: the counts have the name of another error"), ("${ROOM.days / 7} at most", "${ROOM.days} at most", "room: the message counts days and says weeks"),
          ("from 1 to ${ROOM.count}`", "up to ${ROOM.count}`", "room: other words for the counts"), ("counts.length % 7 !== 0", "counts.length % 6 !== 0", "room: a week of six days")])
B3 = "  if (practice.counts.length !== counts.length || !practice.counts.every(isCount)) throw named('ValueError', `as many counts for the practice variation, each a whole number from 1 to ${ROOM.count}`);"
add(B3 + "\n", "", "room: any counts of the practice variation are taken")
each(B3, [("practice.counts.length !== counts.length || ", "", "room: another number of counts for the practice variation is taken"), (" || !practice.counts.every(isCount)", "", "room: counts of the practice variation that are none are taken"), ("named('ValueError', `as many", "named('RangeError', `as many", "room: the practice counts have the name of another error"),
          ("`as many counts for the practice variation,", "`as many counts for the practice,", "room: other words for the practice counts"), ("practice.counts.length !== counts.length", "practice.counts.length < counts.length", "room: more counts for the practice variation are taken")])
B4 = "  if (!(Number.isInteger(low) && low >= 1 && low <= 99)) throw named('ValueError', 'a lower limit from 1 to 99 in 100');"
add(B4 + "\n", "", "room: any lower limit is taken")
each(B4, [("Number.isInteger(low) && ", "", "room: a lower limit with a fraction is taken"), ("low >= 1 && ", "", "room: a lower limit of nothing is taken"), (" && low <= 99", "", "room: a lower limit of 100 is taken"), ("low >= 1", "low >= 2", "room: a lower limit of 1 is refused"), ("low <= 99", "low <= 98", "room: a lower limit of 99 is refused"),
          ("'ValueError', 'a lower", "'RangeError', 'a lower", "room: the lower limit has the name of another error"), ("'a lower limit from 1 to 99 in 100'", "'a lower limit from 1 to 99'", "room: other words for the lower limit")])
B5 = "  if (!(Number.isInteger(practice.high) && practice.high >= ROOM.high[0] && practice.high <= ROOM.high[1])) throw named('ValueError', `an upper limit from ${ROOM.high[0]} to ${ROOM.high[1]} in 100`);"
add(B5 + "\n", "", "room: any upper limit is taken")
each(B5, [("Number.isInteger(practice.high) && ", "", "room: an upper limit with a fraction is taken"), ("practice.high >= ROOM.high[0] && ", "", "room: an upper limit that is too low is taken"), (" && practice.high <= ROOM.high[1]", "", "room: an upper limit that is too high is taken"),
          ("'ValueError', `an upper", "'RangeError', `an upper", "room: the upper limit has the name of another error"), ("`an upper limit from ${ROOM.high[0]} to ${ROOM.high[1]} in 100`", "`an upper limit from ${ROOM.high[0]} to ${ROOM.high[1]}`", "room: other words for the upper limit")])
B6 = "  if (names.length !== 7 || names.some((name) => lengthOf(name) === 0 || lengthOf(name) > ROOM.name || name.includes(' '))) throw named('ValueError', `seven names of weekdays without a space, each of ${ROOM.name} characters at most`);"
add(B6 + "\n", "", "room: any names are taken")
each(B6, [("names.length !== 7 || ", "", "room: another number of names is taken"), ("lengthOf(name) === 0 || ", "", "room: a name of nothing is taken"), ("lengthOf(name) > ROOM.name || ", "", "room: a long name is taken"), (" || name.includes(' ')", "", "room: a name with a space is taken"),
          ("'ValueError', `seven", "'RangeError', `seven", "room: the names have the name of another error"), ("`seven names of weekdays without a space,", "`seven names of weekdays,", "room: other words for the names"), ("names.length !== 7", "names.length < 7", "room: eight names are taken")])
B7 = "  const year = dateOf(startNumber(start))[0];"
each(B7, [("[0];", "[1];", "room: the month of the start is taken for its year")])
B8 = "  if (year < ROOM.years[0] || year > ROOM.years[1]) throw named('ValueError', `a start from ${ROOM.years[0]} to ${ROOM.years[1]}`);"
add(B8 + "\n", "", "room: a start in any year is taken")
each(B8, [("year < ROOM.years[0] || ", "", "room: an early start is taken"), (" || year > ROOM.years[1]", "", "room: a late start is taken"), ("'ValueError', `a start", "'RangeError', `a start", "room: the start has the name of another error"), ("`a start from ${ROOM.years[0]} to", "`a start in ${ROOM.years[0]} to", "room: other words for the start")])
add("  const expect = (list, day) => sameWeekday(list, day, weeks);", "  const expect = (list, day) => sameWeekday(list, day, 5);", "trace: the rule looks back five weeks whatever is asked")
add("  const expect = (list, day) => sameWeekday(list, day, weeks);", "  const expect = (list, day) => sameWeekday(counts, day, weeks);", "trace: the practice variation is judged by the counts of the lesson")
add("  const isOff = (count, expected) => off(count, expected, low);", "  const isOff = (count, expected) => off(count, expected, 70);", "trace: the limit is 70 whatever is asked")
add("  const old = alerts(counts, yesterday, isOff);", "  const old = alerts(counts, expect, isOff);", "trace: the alerts as shipped are those of the rule")
add("  const fresh = alerts(counts, expect, isOff);", "  const fresh = alerts(counts, yesterday, isOff);", "trace: the alerts of the rule are those as shipped")
add("  const fresh = alerts(counts, expect, isOff);", "  const fresh = alerts(practice.counts, expect, isOff);", "trace: the rule is run on the counts of the practice variation")
TD = "  const days = counts.map((count, day) => ({ day, name: namedDay(start, names, day), count, yesterday: yesterday(counts, day), usual: expect(counts, day), shipped: old.includes(day), rule: fresh.includes(day) }));"
each(TD, [("name: namedDay(start, names, day)", "name: namedDay(start, names, day + 1)", "trace: every day has the name of the next"), ("yesterday: yesterday(counts, day)", "yesterday: yesterday(counts, day + 1)", "trace: the count of the day itself stands as that of the day before"),
          ("usual: expect(counts, day)", "usual: expect(practice.counts, day)", "trace: what is expected of a day comes from the practice variation"), ("shipped: old.includes(day)", "shipped: fresh.includes(day)", "trace: a day is marked as shipped where the rule fires"),
          ("rule: fresh.includes(day)", "rule: old.includes(day)", "trace: a day is marked for the rule where the check as shipped fires"), ("({ day, name:", "({ day: day + 1, name:", "trace: the days are counted from one")])
add("  const first = counts.length - 7;", "  const first = counts.length - 14;", "trace: the practice variation shows two weeks")
add("  const first = counts.length - 7;", "  const first = counts.length - 6;", "trace: the practice variation shows six days")
TW = "  const week = practice.counts.slice(first).map((count, place) => ({ day: first + place, name: namedDay(start, names, first + place), count, usual: expect(practice.counts, first + place) }));"
each(TW, [("day: first + place, name", "day: place, name", "trace: the days of the practice week are counted from zero"), ("name: namedDay(start, names, first + place)", "name: namedDay(start, names, place)", "trace: the practice week has the names of the first week"),
          ("usual: expect(practice.counts, first + place)", "usual: expect(counts, first + place)", "trace: the practice week is expected as the lesson expects"), ("practice.counts.slice(first)", "counts.slice(first)", "trace: the practice week has the counts of the lesson")])
TT = "  const trace = { start, low, weeks, days, alerts: { shipped: old, rule: fresh },"
each(TT, [("alerts: { shipped: old, rule: fresh }", "alerts: { shipped: fresh, rule: old }", "trace: the two lists of alerts are swapped")])
TP = "    practice: { high: practice.high, week, alerts: { shipped: alerts(practice.counts, expect, isOff), answer: alerts(practice.counts, expect, (count, expected) => offBothWays(count, expected, low, practice.high)) } } };"
each(TP, [("shipped: alerts(practice.counts, expect, isOff)", "shipped: alerts(counts, expect, isOff)", "trace: the practice file as shipped is run on the counts of the lesson"), ("answer: alerts(practice.counts, expect, (count", "answer: alerts(counts, expect, (count", "trace: the answer is run on the counts of the lesson"),
          ("offBothWays(count, expected, low, practice.high)", "off(count, expected, low)", "trace: the answer looks for a count that is too low alone"), ("offBothWays(count, expected, low, practice.high)", "offBothWays(count, expected, low, 140)", "trace: the upper limit is 140 whatever is asked"),
          ("high: practice.high, week", "high: low, week", "trace: the lower limit is given as the upper one")])
B9 = "  if (told.missed === undefined || told.quiet === undefined) throw named('ValueError', 'the picture tells of a day that the rule finds and the check as shipped lets through, and of a day on which the check as shipped fires alone');"
add(B9 + "\n", "", "room: counts without a story are taken")
each(B9, [("told.missed === undefined || ", "", "room: counts without a day that goes through are taken"), (" || told.quiet === undefined", "", "room: counts without a quiet day are taken"), ("'ValueError', 'the picture tells of a day that the rule", "'RangeError', 'the picture tells of a day that the rule", "room: the story has the name of another error"),
          ("and of a day on which the check as shipped fires alone'", "and of a quiet day'", "room: other words for the story")])
B10 = "  if (told.high === undefined || told.high < first) throw named('ValueError', 'the picture tells of a day of the last week that only the answer of the practice variation finds');"
add(B10 + "\n", "", "room: a practice variation without a story is taken")
each(B10, [("told.high === undefined || ", "", "room: a practice variation without a day that is too high is taken"), (" || told.high < first", "", "room: a day that is too high before the last week is taken"), ("told.high < first", "told.high <= first", "room: a day that is too high on the first day of the last week is refused"),
           ("'ValueError', 'the picture tells of a day of the last week", "'RangeError', 'the picture tells of a day of the last week", "room: the practice story has the name of another error"), ("that only the answer of the practice variation finds'", "that only the answer finds'", "room: other words for the practice story")])
B11 = "  if (fresh.length > ROOM.alerts || trace.practice.alerts.answer.length > ROOM.alerts) throw named('ValueError', `${ROOM.alerts} alerts of the rule and of the answer at most`);"
add(B11 + "\n", "", "room: any number of alerts is taken")
each(B11, [("fresh.length > ROOM.alerts || ", "", "room: many alerts of the rule are taken"), (" || trace.practice.alerts.answer.length > ROOM.alerts", "", "room: many alerts of the answer are taken"), ("'ValueError', `${ROOM.alerts} alerts", "'RangeError', `${ROOM.alerts} alerts", "room: the alerts have the name of another error"),
           ("alerts of the rule and of the answer at most`", "alerts at most`", "room: other words for the alerts"), ("fresh.length > ROOM.alerts", "old.length > ROOM.alerts", "room: the alerts as shipped are counted and not those of the rule")])

# ---------------------------------------------------------------- the timeline and its words
DU = "const DURATION = { counts: 4.2, shipped: 4.2, missed: 4.4, rule: 4.4, quiet: 4.4, both: 4.2, practice: 4.2 };"
each(DU, [("counts: 4.2", "counts: 4.4", "timeline: the counts take longer"), ("shipped: 4.2", "shipped: 4.0", "timeline: the check as shipped is shorter"), ("missed: 4.4", "missed: 4.2", "timeline: the day that goes through is shorter"), ("rule: 4.4", "rule: 4.6", "timeline: the rule takes longer"),
          ("quiet: 4.4", "quiet: 4.2", "timeline: the quiet day is shorter"), ("both: 4.2", "both: 4.4", "timeline: the two results take longer"), ("practice: 4.2", "practice: 5.2", "timeline: the practice variation takes five seconds and more")])
JN = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JN, [("items.length < 2", "items.length < 3", "joined: two items have no and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"), (".join(', ')", ".join(' ')", "joined: no commas"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last"), ("items.slice(0, -1)", "items.slice(0, 1)", "joined: only the first and the last")])
IH = "export const inHundred = (count, expected) => Math.floor(count * 100 / expected);"
each(IH, [("Math.floor(", "Math.round(", "in 100: the share is rounded and not cut"), ("Math.floor(", "Math.ceil(", "in 100: the share is rounded up"), ("count * 100 / expected", "expected * 100 / count", "in 100: the share is turned around"), ("count * 100 / expected", "count / expected", "in 100: the share is not taken times 100")])
AS = "export const alertsSaid = (count) => `${count} ${count === 1 ? 'alert' : 'alerts'}`;"
each(AS, [("count === 1 ? 'alert' : 'alerts'", "'alerts'", "words: one alerts"), ("count === 1 ?", "count <= 1 ?", "words: no alert at all is said as one"), ("`${count} ${", "`${count + 1} ${", "words: one alert too many")])
WD = "export const weekdayOf = (trace, day) => trace.days[day].name.split(' ')[1];"
each(WD, [(".split(' ')[1]", ".split(' ')[0]", "words: the date is taken for the weekday"), ("trace.days[day].name", "trace.days[0].name", "words: every day has the weekday of the first")])
BW1 = "    const entry = found.find((one) => one[0] === name);"
each(BW1, [("one[0] === name", "one[0] !== name", "by weekday: an alert is counted with another weekday")])
add("    if (entry) entry[1] += 1;", "    if (entry) entry[1] += 2;", "by weekday: a later alert counts twice")
add("    else found.push([name, 1]);", "    else found.push([name, 0]);", "by weekday: the first alert of a weekday is not counted")
add("    else found.push([name, 1]);", "    else found.unshift([name, 1]);", "by weekday: the weekday that fires last stands first")
BW4 = "  return joined(found.map(([name, count]) => `${count} on a ${name}`));"
each(BW4, [("`${count} on a ${name}`", "`${name}: ${count}`", "by weekday: other words"), ("joined(found.map(", "(found.map(", "by weekday: the weekdays are not joined in words")])
LA = "export const lookedAt = (trace, day) => Array.from({ length: trace.weeks }, (_, place) => day - 7 * (trace.weeks - place));"
each(LA, [("length: trace.weeks }", "length: trace.weeks - 1 }", "looked at: a week fewer"), ("day - 7 * (trace.weeks - place)", "day - 7 * (place + 1)", "looked at: the latest day stands first"), ("day - 7 * (trace.weeks - place)", "day - 7 * (trace.weeks - place) + 1", "looked at: the days after those of the weekday"),
          ("length: trace.weeks }", "length: 5 }", "looked at: five days whatever the rule"), ("(trace.weeks - place)", "(trace.weeks - place - 1)", "looked at: the day itself is among them")])
PD = "export const practiceDay = (trace, day) => trace.practice.week[day - trace.practice.week[0].day];"
each(PD, [("day - trace.practice.week[0].day", "0", "practice day: always the first day of the week"), ("trace.practice.week[day - trace.practice.week[0].day]", "trace.days[day]", "practice day: the day of the lesson")])
add("  const lost = trace.days[missed];\n  const calm = trace.days[quiet];\n  const twice = practiceDay(trace, high);\n  const size = trace.days.length;", "  const lost = trace.days[quiet];\n  const calm = trace.days[quiet];\n  const twice = practiceDay(trace, high);\n  const size = trace.days.length;",
    "captions: the quiet day is told as the day that goes through")
add("  const lost = trace.days[missed];\n  const calm = trace.days[quiet];\n  const twice = practiceDay(trace, high);\n  const size = trace.days.length;", "  const lost = trace.days[missed];\n  const calm = trace.days[missed];\n  const twice = practiceDay(trace, high);\n  const size = trace.days.length;",
    "captions: the day that goes through is told as the quiet day")
add("  const twice = practiceDay(trace, high);\n  const size = trace.days.length;", "  const twice = practiceDay(trace, missed);\n  const size = trace.days.length;", "captions: the day that goes through is told as the day that is too high")
add("  const twice = practiceDay(trace, high);\n  const size = trace.days.length;", "  const twice = practiceDay(trace, high);\n  const size = trace.days.length - 7;", "captions: a week of the counts is forgotten")
K1 = "  push('counts', `${size / 7} weeks of counts, one a day, from ${trace.days[0].name} on. The check is there to find a day like ${lost.name}, which has ${lost.count}.`);"
each(K1, [("${size / 7} weeks", "${size} weeks", "captions: the days are said as weeks"), ("from ${trace.days[0].name} on", "from ${trace.days[1].name} on", "captions: the counts start a day late"), ("a day like ${lost.name},", "a day like ${calm.name},", "captions: the first caption names the quiet day"),
          ("which has ${lost.count}.", "which has ${lost.yesterday}.", "captions: the first caption has the count of the day before"), ("weeks of counts, one a day,", "weeks of counts,", "captions: other words in the first")])
K2 = "  push('shipped', `As shipped a day is held against the day before, and fewer than ${trace.low} in 100 of it is an alert. That fires on ${trace.alerts.shipped.length} of ${size} days: ${byWeekday(trace)}.`);"
each(K2, [("fewer than ${trace.low} in 100", "fewer than ${trace.practice.high} in 100", "captions: the upper limit is said for the lower one"), ("fires on ${trace.alerts.shipped.length} of", "fires on ${trace.alerts.rule.length} of", "captions: the alerts of the rule are counted as shipped"),
          ("of ${size} days", "of ${size / 7} days", "captions: the weeks are said as days"), (": ${byWeekday(trace)}.", ".", "captions: the weekdays of the alerts are not told"), ("push('shipped', `As shipped", "push('missed', `As shipped", "captions: the second caption stands in the third beat")])
K3 = "  push('missed', `And ${lost.name} goes through: it has ${lost.count} after ${lost.yesterday} the day before, which is ${inHundred(lost.count, lost.yesterday)} in 100.`);"
each(K3, [("it has ${lost.count} after", "it has ${lost.usual} after", "captions: what is expected is said as the count"), ("after ${lost.yesterday} the day", "after ${lost.count} the day", "captions: the count is said as that of the day before"), ("inHundred(lost.count, lost.yesterday)", "inHundred(lost.count, lost.usual)", "captions: the share of what is expected is said for the day before"),
          ("And ${lost.name} goes", "And ${calm.name} goes", "captions: the quiet day goes through")])
K4 = "  push('rule', `The rule holds a day against its own weekday: the ${trace.weeks} days before with that weekday have ${joined(lookedAt(trace, missed).map((day) => String(trace.days[day].count)))}, and the median is ${lost.usual}. ${lost.count} is ${"
each(K4, [("the ${trace.weeks} days before", "the ${trace.days.length / 7} days before", "captions: the weeks of counts are said as the days that the rule looks at"), ("lookedAt(trace, missed)", "lookedAt(trace, quiet)", "captions: the counts of the quiet weekday are told for the day that goes through"),
          ("String(trace.days[day].count)", "String(trace.days[day].yesterday)", "captions: the counts of the days before are told"), ("the median is ${lost.usual}.", "the median is ${calm.usual}.", "captions: the median of the quiet day is told"), ("${lost.usual}. ${lost.count} is", "${lost.usual}. ${lost.yesterday} is", "captions: the count of the day before is held against the median")])
K4B = "    inHundred(lost.count, lost.usual)} in 100 of that: an alert.`);"
each(K4B, [("inHundred(lost.count, lost.usual)", "inHundred(lost.count, lost.yesterday)", "captions: the share of the day before is said for the rule"), ("in 100 of that: an alert.", "in 100 of that.", "captions: the alert of the rule is not said")])
K5 = "  push('quiet', `And ${calm.name}, where the check as shipped fires: the ${trace.weeks} days before with that weekday have a median of ${calm.usual}, and ${calm.count} is ${inHundred(calm.count, calm.usual)} in 100 of that. No alert.`);"
each(K5, [("And ${calm.name},", "And ${lost.name},", "captions: the day that goes through is named as the quiet day"), ("a median of ${calm.usual},", "a median of ${lost.usual},", "captions: the median of the day that goes through is told for the quiet day"), ("and ${calm.count} is", "and ${calm.yesterday} is", "captions: the quiet day has the count of the day before"),
          ("inHundred(calm.count, calm.usual)", "inHundred(calm.count, calm.yesterday)", "captions: the quiet day is held against the day before"), ("the ${trace.weeks} days before with that weekday have a median", "the ${trace.weeks + 1} days before with that weekday have a median", "captions: a day too many for the quiet day")])
K6 = "  push('both', `As shipped the check knows nothing of the week: ${alertsSaid(trace.alerts.shipped.length)}, and ${lost.name} is not among them. With the rule: ${alertsSaid(trace.alerts.rule.length)}, on ${"
each(K6, [("week: ${alertsSaid(trace.alerts.shipped.length)},", "week: ${alertsSaid(trace.alerts.rule.length)},", "captions: the alerts of the rule are said as shipped in the sixth"), ("With the rule: ${alertsSaid(trace.alerts.rule.length)},", "With the rule: ${alertsSaid(trace.alerts.shipped.length)},", "captions: the alerts as shipped are said for the rule"),
          ("and ${lost.name} is not among them", "and ${calm.name} is not among them", "captions: the quiet day is said to be missing")])
K6B = "    joined(trace.alerts.rule.map((day) => trace.days[day].name))}. The rule needs ${trace.weeks} weeks of counts before it can judge a day.`);"
each(K6B, [("joined(trace.alerts.rule.map(", "joined(trace.alerts.shipped.map(", "captions: the days of the alerts as shipped are named for the rule"), ("needs ${trace.weeks} weeks", "needs ${trace.weeks + 1} weeks", "captions: the rule needs a week more"), ("trace.days[day].name))}. The rule", "trace.days[day].count))}. The rule", "captions: the alerts of the rule are told by their counts")])
K7 = "  push('practice', `Practice variation: a count can be wrong the other way. ${twice.name} has ${twice.count} where ${twice.usual} are expected, ${inHundred(twice.count, twice.usual)} in 100. The answer calls a count over ${trace.practice.high} in 100 off as well, and fires on ${"
each(K7, [("${twice.name} has", "${lost.name} has", "captions: the day that goes through is named in the practice variation"), ("has ${twice.count} where", "has ${twice.usual} where", "captions: what is expected is said as the count of the practice day"), ("inHundred(twice.count, twice.usual)", "inHundred(twice.usual, twice.count)", "captions: the share of the practice day is turned around"),
          ("a count over ${trace.practice.high} in 100", "a count over ${trace.low} in 100", "captions: the lower limit is said for the upper one"), ("where ${twice.usual} are", "where ${lost.usual} are", "captions: the practice day is expected as the day that goes through")])
K7B = "    joined(trace.practice.alerts.answer.map((day) => trace.days[day].name))}.`);"
each(K7B, [("trace.practice.alerts.answer.map(", "trace.practice.alerts.shipped.map(", "captions: the alerts of the practice file as shipped are told for the answer")])
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "timeline: a gap between the beats")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part grows past its full strength")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part has less than no strength before its moment")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every part takes twice as long")
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "places: the lines of text begin further right")
BR = "export const BARS = { left: 56, pitch: 18, gap: 8, wide: 12, base: 296, high: 190, old: 300, fresh: 306, mark: 4, letters: 322, dash: 6, step: 10 };"
each(BR, [("left: 56", "left: 58", "places: the bars begin further right"), ("pitch: 18", "pitch: 17", "places: the bars stand closer"), ("gap: 8", "gap: 6", "places: the weeks stand closer"), ("wide: 12", "wide: 11", "places: a bar is narrower"), ("base: 296", "base: 298", "places: the bars stand lower"), ("high: 190", "high: 180", "places: the bars are lower"),
          ("old: 300", "old: 301", "places: the red marks stand lower"), ("fresh: 306", "fresh: 305", "places: the green marks stand higher"), ("mark: 4", "mark: 3", "places: a mark is lower"), ("letters: 322", "letters: 324", "places: the letters stand lower"), ("dash: 6", "dash: 5", "places: a piece of a broken line is shorter"),
          ("step: 10", "step: 12", "places: the pieces of a broken line stand further apart")])
NT = "export const NOTES = { missed: 76, rule: 94, quiet: 112 };"
each(NT, [("missed: 76", "missed: 78", "places: the first note stands lower"), ("rule: 94", "rule: 92", "places: the second note stands higher"), ("quiet: 112", "quiet: 114", "places: the third note stands lower")])
XO = "export const xOf = (day) => BARS.left + BARS.pitch * day + BARS.gap * Math.floor(day / 7);"
each(XO, [(" + BARS.gap * Math.floor(day / 7)", "", "places: no gap between the weeks"), ("Math.floor(day / 7)", "Math.ceil(day / 7)", "places: the gap of a week comes a day early"), ("Math.floor(day / 7)", "Math.floor(day / 6)", "places: a gap after every six days"), ("BARS.pitch * day", "BARS.pitch * (day + 1)", "places: every bar is one place to the right")])
YO = "export const yOf = (count) => BARS.base - BARS.high * count / ROOM.count;"
each(YO, [("BARS.base - BARS.high", "BARS.base + BARS.high", "places: the bars hang down"), ("count / ROOM.count", "count / 2000", "places: 2,000 tickets are as high as the room")])
SC1 = "  const t = Math.max(0, Math.min(elapsed, timeline.duration));"
each(SC1, [("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.min(elapsed, timeline.duration)", "scene: a moment before the start is not set to the start"), ("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.max(0, elapsed)", "scene: a moment after the end is not set to the end")])
SC2 = "  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);"
each(SC2, [("t < beat.start + beat.duration", "t <= beat.start + beat.duration", "scene: a beat goes on into the first moment of the next"), ("t < beat.start + beat.duration", "t < beat.start", "scene: the beat after the right one is on")])
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: the end shows the first beat")
add("  const local = t - beat.start;", "  const local = t;", "scene: a beat counts its time from the start of the animation")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the animation is never finished")
add("  const finished = t >= timeline.duration;", "  const finished = t >= timeline.duration - 1;", "scene: the animation is finished a second early")
STT = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STT, [("beatIndex > indexOf_(kind) ? 1 :", "beatIndex > indexOf_(kind) ? 0 :", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0)", "ramp(local, from, duration) : 1)", "scene: a part is there before its beat"), ("beatIndex === indexOf_(kind) ? ramp(local, from, duration)", "beatIndex === indexOf_(kind) ? 1", "scene: a part is there in full from the start of its beat")])
SR = "  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, practiceCounts: data.practice.counts,"
each(SR, [("beat: beat.kind", "beat: beatIndex", "scene: the beat is told by its number"), ("caption: beat.caption", "caption: timeline.beats[0].caption", "scene: every beat has the first caption"), ("practiceCounts: data.practice.counts", "practiceCounts: data.counts", "scene: the practice variation has the counts of the lesson"), ("{ t, beatIndex,", "{ t: elapsed, beatIndex,", "scene: the moment is not kept inside the animation")])
for field, kind, start, length, what in (("bars", "counts", "0.45", "3.0", "the bars"), ("judged", "shipped", "0.45", "3.0", "the days that the check as shipped has judged")):
    L = f"    {field}: Math.ceil(state('{kind}', {start}, {length}) * trace.days.length),"
    each(L, [(f"state('{kind}', {start}, {length})", f"state('{kind}', 0.25, {length})", f"scene: {what} come early"), (f"state('{kind}', {start}, {length})", f"state('{kind}', {start}, 3.6)", f"scene: {what} take longer"), ("Math.ceil(", "Math.floor(", f"scene: {what} come one late"),
             ("* trace.days.length", "* 42", f"scene: {what} are 42 whatever the counts"), (f"state('{kind}',", f"state('{'shipped' if kind == 'counts' else 'counts'}',", f"scene: {what} come in another beat")])
for field, kind, start, length, what in (("pair", "missed", "0.4", "0.5", "the two lit days"), ("missedNote", "missed", "1.2", "0.5", "the note of the day that goes through"), ("ruleLine", "rule", "2.3", "0.5", "the line of the rule"), ("ruleMark", "rule", "3.0", "0.5", "the mark of the rule"),
                                         ("quietLine", "quiet", "2.3", "0.5", "the line of the quiet day"), ("quietNote", "quiet", "3.0", "0.5", "the note of the quiet day"), ("oldResult", "both", "0.4", "0.5", "the result as shipped"), ("newResult", "both", "2.0", "0.5", "the result of the rule"),
                                         ("grown", "practice", "0.45", "1.2", "the growth of the practice day"), ("practiceLine", "practice", "1.9", "0.5", "the line of the practice variation"), ("practiceResult", "practice", "2.8", "0.5", "the result of the practice variation")):
    L = f"    {field}: state('{kind}', {start}, {length}),"
    other = {"missed": "rule", "rule": "quiet", "quiet": "both", "both": "practice", "practice": "both"}[kind]
    each(L, [(f"'{kind}', {start}, {length}", f"'{kind}', {float(start) + 0.2:.2f}, {length}", f"scene: {what} comes late"), (f"'{kind}', {start}, {length}", f"'{kind}', {float(start) - 0.2:.2f}, {length}", f"scene: {what} comes early"), (f"{start}, {length})", f"{start}, {float(length) * 2})", f"scene: {what} takes twice as long"),
             (f"state('{kind}',", f"state('{other}',", f"scene: {what} comes in another beat")])
for field, kind, what in (("ruleLit", "rule", "the days that the rule looks at"), ("quietLit", "quiet", "the days of the quiet weekday")):
    L = f"    {field}: Math.ceil(state('{kind}', 0.45, 1.6) * trace.weeks),"
    each(L, [(f"state('{kind}', 0.45, 1.6)", f"state('{kind}', 0.25, 1.6)", f"scene: {what} light up early"), (f"state('{kind}', 0.45, 1.6)", f"state('{kind}', 0.45, 2.2)", f"scene: {what} take longer to light up"), ("Math.ceil(", "Math.floor(", f"scene: {what} light up one late"),
             ("* trace.weeks", "* 5", f"scene: {what} are five whatever the rule"), (f"state('{kind}',", f"state('{'quiet' if kind == 'rule' else 'rule'}',", f"scene: {what} light up in another beat")])

# ---------------------------------------------------------------- the drawing
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405d';", "colors: another color for the bars")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf6', DIM = '#9aa5be', BG = '#0d1119', TRACK = '#33405c';", "colors: another grey")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf7', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "colors: another white")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d111a', TRACK = '#33405c';", "colors: another ground")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98b', AMBER = '#f0b94b', RED = '#e2606c';", "colors: another green")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94c', RED = '#e2606c';", "colors: another amber")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606d';", "colors: another red")
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "text: another font")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", "function label_(ctx, text, x, y, color = INK, size = 10.5) {", "text: white unless a color is given")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", "function label_(ctx, text, x, y, color = DIM, size = 11) {", "text: larger unless a size is given")
add("  ctx.font = `${size}px ${MONO}`;", "  ctx.font = `${size}pt ${MONO}`;", "text: the size is in points")
add("  ctx.textAlign = 'left';", "  ctx.textAlign = 'center';", "text: centered on its place")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);", "text: the color is not set")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillStyle = color;\n  ctx.fillText(text, x, y + 1);", "text: every text stands one lower")
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "drawing: a faint context is not set right")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = INK;\n  ctx.fillRect(0, 0, W, H);", "drawing: the ground is white")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);\n  ctx.fillRect(0, 0, W, H);", "drawing: the canvas is cleared twice")
add("  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'middle';", "drawing: the texts stand on their middle")
add("    if (alpha <= 0) return;\n    ctx.globalAlpha = alpha;\n    draw();\n    ctx.globalAlpha = 1;", "    ctx.globalAlpha = alpha;\n    draw();\n    ctx.globalAlpha = 1;", "fading: a part without strength is drawn")
add("    if (alpha <= 0) return;\n    ctx.globalAlpha = alpha;\n    draw();\n    ctx.globalAlpha = 1;", "    if (alpha <= 0) return;\n    draw();\n    ctx.globalAlpha = 1;", "fading: a part is drawn in full at once")
add("    if (alpha <= 0) return;\n    ctx.globalAlpha = alpha;\n    draw();\n    ctx.globalAlpha = 1;", "    if (alpha <= 0) return;\n    ctx.globalAlpha = alpha;\n    draw();", "fading: the strength is not set back")
add("    if (alpha <= 0) return;\n    ctx.globalAlpha = alpha;\n    draw();\n    ctx.globalAlpha = 1;", "    if (alpha <= 0.5) return;\n    ctx.globalAlpha = alpha;\n    draw();\n    ctx.globalAlpha = 1;", "fading: a part comes at half its strength")
add("  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));", "  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y));", "fading: the texts that fade in are grey")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide); };", "boxes: the width and the height are swapped")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillRect(x, y, wide, high); };", "boxes: the color is not set")
CL = "  const column = (day, count, color) => bar(xOf(day), yOf(count), BARS.wide, BARS.base - yOf(count), color);"
each(CL, [("BARS.base - yOf(count)", "BARS.base - yOf(count) - 1", "bars: a bar ends one above the line"), ("bar(xOf(day), yOf(count)", "bar(xOf(day) + 1, yOf(count)", "bars: a bar stands one to the right"), ("BARS.wide, BARS.base", "BARS.wide + 1, BARS.base", "bars: a bar is one wider"), ("bar(xOf(day), yOf(count),", "bar(xOf(day), yOf(count) - 1,", "bars: a bar begins one higher")])
LN1 = "    const from = xOf(day - 7 * scene.trace.weeks);"
each(LN1, [("day - 7 * scene.trace.weeks", "day - 7 * scene.trace.weeks + 7", "lines: a line begins a week late"), ("day - 7 * scene.trace.weeks", "day - 35", "lines: a line is five weeks long whatever the rule"), ("xOf(day - 7 * scene.trace.weeks)", "xOf(day - 7 * scene.trace.weeks) - 2", "lines: a line begins two to the left")])
LN2 = "    const to = xOf(day) + BARS.wide;"
each(LN2, [("xOf(day) + BARS.wide", "xOf(day)", "lines: a line ends at the left of its day"), ("xOf(day) + BARS.wide", "xOf(day) + BARS.pitch", "lines: a line ends past its day")])
LN3 = "    if (!broken) bar(from, yOf(count), to - from, 1, color);"
each(LN3, [("if (!broken)", "if (broken)", "lines: the whole line and the broken one are swapped"), ("to - from, 1, color", "to - from, 2, color", "lines: a whole line is thicker"), ("bar(from, yOf(count), to - from,", "bar(from, yOf(count) + 1, to - from,", "lines: a whole line stands one lower"), ("to - from, 1,", "to - from - 2, 1,", "lines: a whole line is two shorter")])
LN4 = "    else for (let x = from; x < to; x += BARS.step) bar(x, yOf(count), Math.min(BARS.dash, to - x), 1, color);"
each(LN4, [("x < to;", "x <= to;", "lines: a piece of a broken line may begin at its end"), ("Math.min(BARS.dash, to - x)", "BARS.dash", "lines: the last piece of a broken line runs past its end"), ("x += BARS.step", "x += BARS.dash", "lines: a broken line has no gaps"), ("to - x), 1, color", "to - x), 2, color", "lines: a broken line is thicker"),
           ("bar(x, yOf(count), Math.min", "bar(x, yOf(count) - 1, Math.min", "lines: a broken line stands one higher"), ("let x = from;", "let x = from + BARS.step;", "lines: a broken line has no first piece")])
add("  const lost = trace.days[missed];\n  const calm = trace.days[quiet];\n  const twice = practiceDay(trace, high);\n  label_(ctx,", "  const lost = trace.days[quiet];\n  const calm = trace.days[quiet];\n  const twice = practiceDay(trace, high);\n  label_(ctx,", "drawing: the quiet day is drawn as the day that goes through")
add("  const lost = trace.days[missed];\n  const calm = trace.days[quiet];\n  const twice = practiceDay(trace, high);\n  label_(ctx,", "  const lost = trace.days[missed];\n  const calm = trace.days[missed];\n  const twice = practiceDay(trace, high);\n  label_(ctx,", "drawing: the day that goes through is drawn as the quiet day")
add("  const twice = practiceDay(trace, high);\n  label_(ctx,", "  const twice = practiceDay(trace, missed);\n  label_(ctx,", "drawing: the day that goes through is drawn as the day that is too high")
TI = "  label_(ctx, `held against the day before: ${alertsSaid(trace.alerts.shipped.length)} in ${trace.days.length / 7} weeks, and ${lost.name} is not one of them`, X_NOTE, 30, INK, 13);"
each(TI, [("alertsSaid(trace.alerts.shipped.length)", "alertsSaid(trace.alerts.rule.length)", "heading: the alerts of the rule are counted"), ("in ${trace.days.length / 7} weeks", "in ${trace.days.length} weeks", "heading: the days are said as weeks"), ("and ${lost.name} is", "and ${calm.name} is", "heading: the quiet day is named"),
          ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 12", "heading: smaller"), ("X_NOTE, 30, INK", "X_NOTE, 30, DIM", "heading: grey"), ("X_NOTE, 30,", "X_NOTE, 32,", "heading: lower"), ("is not one of them`", "is none of them`", "heading: other words"), ("X_NOTE, 30, INK, 13", "X_NOTE + 2, 30, INK, 13", "heading: further right")])
SU = "  label_(ctx, 'one count a day; a red mark under a day where the check as shipped fires, a green mark where the rule fires', X_NOTE, 50, DIM);"
each(SU, [("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "second line: white"), ("X_NOTE, 50,", "X_NOTE, 52,", "second line: lower"), ("'one count a day; a red", "'a count a day; a red", "second line: other words"), ("X_NOTE, 50, DIM", "X_NOTE + 2, 50, DIM", "second line: further right")])
BL = "  bar(BARS.left, BARS.base, xOf(trace.days.length - 1) + BARS.wide - BARS.left, 1, TRACK);"
each(BL, [("xOf(trace.days.length - 1) + BARS.wide - BARS.left", "xOf(trace.days.length - 1) - BARS.left", "base line: it ends at the left of the last bar"), ("xOf(trace.days.length - 1)", "xOf(41)", "base line: it is as long as six weeks whatever the counts"), ("1, TRACK", "2, TRACK", "base line: thicker"), ("1, TRACK", "1, DIM", "base line: grey"),
          ("bar(BARS.left, BARS.base,", "bar(BARS.left, BARS.base + 1,", "base line: one lower"), ("bar(BARS.left, BARS.base,", "bar(BARS.left - 2, BARS.base,", "base line: it begins two to the left")])
BA1 = "  trace.days.slice(0, scene.bars).forEach((row) => {"
each(BA1, [("trace.days.slice(0, scene.bars)", "trace.days", "bars: every bar is there from the start"), ("trace.days.slice(0, scene.bars)", "trace.days.slice(1, scene.bars)", "bars: the first bar is left out"), ("trace.days.slice(0, scene.bars)", "trace.days.slice(0, scene.judged)", "bars: the bars come with the check as shipped")])
BA2 = "    const other = scene.practiceCounts[row.day];"
each(BA2, [("scene.practiceCounts[row.day]", "scene.practiceCounts[row.day - 1]", "bars: a day grows to the count of the day before in the practice variation")])
BA3 = "    if (scene.grown > 0 && other !== row.count) column(row.day, row.count + (other - row.count) * scene.grown, AMBER);"
each(BA3, [("scene.grown > 0 && ", "", "bars: the day of the practice variation is amber from the start"), (" && other !== row.count", "", "bars: every bar is amber in the practice variation"), ("row.count + (other - row.count) * scene.grown", "other", "bars: the practice day jumps to its count"), ("row.count + (other - row.count) * scene.grown", "row.count + other * scene.grown", "bars: the practice day grows past its count"),
           ("scene.grown, AMBER", "scene.grown, TRACK", "bars: the practice day keeps its color"), ("scene.grown > 0", "scene.grown >= 1", "bars: the practice day jumps at the end of its growth"), ("row.count + (other - row.count) * scene.grown", "row.count + (other - row.count) * scene.practiceLine", "bars: the practice day grows with its line")])
BA4 = "    else column(row.day, row.count, TRACK);"
each(BA4, [("row.count, TRACK", "row.count, DIM", "bars: the bars are grey"), ("column(row.day, row.count,", "column(row.day, row.yesterday ?? 0,", "bars: a bar is as high as the count of the day before"), ("    else column(", "    column(", "bars: the practice day is drawn twice")])
BA5 = "    label_(ctx, [...weekdayOf(trace, row.day)][0], xOf(row.day) + 3, BARS.letters);"
each(BA5, [("[...weekdayOf(trace, row.day)][0]", "weekdayOf(trace, row.day).slice(0, 1)", "letters: half of a character that takes two units"), ("[...weekdayOf(trace, row.day)][0]", "weekdayOf(trace, row.day)", "letters: the whole name of the weekday"), ("xOf(row.day) + 3", "xOf(row.day) + 5", "letters: further right"), ("BARS.letters);", "BARS.letters, INK);", "letters: white"),
           ("[...weekdayOf(trace, row.day)][0]", "[...weekdayOf(trace, row.day)][1]", "letters: the second letter of the weekday"), ("weekdayOf(trace, row.day)", "weekdayOf(trace, 0)", "letters: every day has the letter of the first")])
PR = "  faded(scene.pair, () => { column(missed - 1, lost.yesterday, INK); column(missed, lost.count, INK); });"
each(PR, [("faded(scene.pair,", "faded(scene.missedNote,", "lit: the two days light up with their note"), ("column(missed - 1, lost.yesterday, INK); ", "", "lit: the day before is not lit"), (" column(missed, lost.count, INK);", "", "lit: the day that goes through is not lit"), ("column(missed - 1, lost.yesterday, INK)", "column(missed - 1, lost.count, INK)", "lit: the day before is as high as the day itself"),
          ("column(missed, lost.count, INK)", "column(missed, lost.usual, INK)", "lit: the day that goes through is as high as what is expected"), ("column(missed - 1, lost.yesterday, INK)", "column(missed - 1, lost.yesterday, GREEN)", "lit: the day before is green"), ("column(missed, lost.count, INK)", "column(missed, lost.count, RED)", "lit: the day that goes through is red"),
          ("column(missed - 1,", "column(missed - 7,", "lit: the day a week before is lit")])
RL = "  lookedAt(trace, missed).slice(0, scene.ruleLit).forEach((day) => column(day, trace.days[day].count, INK));"
each(RL, [("lookedAt(trace, missed).slice(0, scene.ruleLit)", "lookedAt(trace, missed)", "lit: the days of the rule are lit from the start"), (".slice(0, scene.ruleLit)", ".slice(0, scene.quietLit)", "lit: the days of the rule light up with those of the quiet day"), ("trace.days[day].count, INK", "trace.days[day].count, GREEN", "lit: the days of the rule are green"),
          ("lookedAt(trace, missed)", "lookedAt(trace, missed).reverse()", "lit: the days of the rule light up from the latest on"), ("column(day, trace.days[day].count, INK)", "column(day, lost.usual, INK)", "lit: the days of the rule are as high as their median")])
QL = "  lookedAt(trace, quiet).slice(0, scene.quietLit).forEach((day) => column(day, trace.days[day].count, INK));"
each(QL, [("lookedAt(trace, quiet).slice(0, scene.quietLit)", "lookedAt(trace, quiet)", "lit: the days of the quiet weekday are lit from the start"), (".slice(0, scene.quietLit)", ".slice(0, scene.ruleLit)", "lit: the days of the quiet weekday light up with those of the rule"), ("trace.days[day].count, INK", "trace.days[day].count, GREEN", "lit: the days of the quiet weekday are green"),
          ("lookedAt(trace, quiet)", "lookedAt(trace, quiet).reverse()", "lit: the days of the quiet weekday light up from the latest on"), ("lookedAt(trace, quiet)", "lookedAt(trace, quiet - 1)", "lit: the days before those of the quiet weekday light up")])
RLN = "  faded(scene.ruleLine, () => { line(missed, lost.usual, GREEN, false); line(missed, lost.usual * trace.low / 100, GREEN, true); });"
each(RLN, [("faded(scene.ruleLine,", "faded(scene.ruleMark,", "lines: the lines of the rule come with its mark"), ("line(missed, lost.usual, GREEN, false); ", "", "lines: what the rule expects has no line"), (" line(missed, lost.usual * trace.low / 100, GREEN, true);", "", "lines: the limit of the rule has no line"),
           ("line(missed, lost.usual, GREEN, false)", "line(missed, lost.usual, RED, false)", "lines: what the rule expects is red"), ("lost.usual * trace.low / 100, GREEN, true", "lost.usual * trace.low / 100, AMBER, true", "lines: the limit of the rule is amber"), ("lost.usual * trace.low / 100", "lost.usual * trace.practice.high / 100", "lines: the limit of the rule is the upper one"),
           ("line(missed, lost.usual, GREEN, false)", "line(missed, lost.count, GREEN, false)", "lines: the line of the rule stands at the count of the day"), ("line(missed, lost.usual * trace.low / 100,", "line(missed, lost.usual * (100 - trace.low) / 100,", "lines: the limit of the rule stands at what may be lost"),
           ("line(missed, lost.usual, GREEN, false)", "line(quiet, lost.usual, GREEN, false)", "lines: what the rule expects is drawn across the quiet weekday")])
QLN = "  faded(scene.quietLine, () => { column(quiet, calm.count, INK); line(quiet, calm.usual, GREEN, false); line(quiet, calm.usual * trace.low / 100, GREEN, true); });"
each(QLN, [("faded(scene.quietLine,", "faded(scene.quietNote,", "lines: the lines of the quiet day come with its note"), ("column(quiet, calm.count, INK); ", "", "lines: the quiet day is not lit"), ("column(quiet, calm.count, INK)", "column(quiet, calm.usual, INK)", "lines: the quiet day is as high as what is expected"),
           (" line(quiet, calm.usual, GREEN, false);", "", "lines: what the rule expects of the quiet day has no line"), (" line(quiet, calm.usual * trace.low / 100, GREEN, true);", "", "lines: the limit of the quiet day has no line"), ("line(quiet, calm.usual, GREEN, false)", "line(quiet, calm.yesterday, GREEN, false)", "lines: the line of the quiet day stands at the day before"),
           ("calm.usual * trace.low / 100, GREEN, true", "calm.usual * trace.low / 100, GREEN, false", "lines: the limit of the quiet day is a whole line"), ("line(quiet, calm.usual, GREEN, false)", "line(quiet, calm.usual, GREEN, true)", "lines: what the rule expects of the quiet day is a broken line"),
           ("column(quiet, calm.count, INK)", "column(quiet, calm.count, GREEN)", "lines: the quiet day is lit in green"), ("line(quiet, calm.usual * trace.low / 100,", "line(quiet, lost.usual * trace.low / 100,", "lines: the limit of the quiet day is that of the day that goes through")])
PLN = "  faded(scene.practiceLine, () => line(high, twice.usual * trace.practice.high / 100, AMBER, true));"
each(PLN, [("faded(scene.practiceLine,", "faded(scene.grown,", "lines: the upper limit comes as the day grows"), ("twice.usual * trace.practice.high / 100", "twice.usual", "lines: the upper limit stands at what is expected"), ("twice.usual * trace.practice.high / 100", "twice.usual * trace.low / 100", "lines: the upper limit is the lower one"),
           ("AMBER, true", "AMBER, false", "lines: the upper limit is a whole line"), ("/ 100, AMBER,", "/ 100, GREEN,", "lines: the upper limit is green"), ("line(high, twice.usual", "line(missed, twice.usual", "lines: the upper limit is drawn across the weekday of the day that goes through"), ("twice.usual * trace.practice.high", "twice.count * trace.practice.high", "lines: the upper limit is that of the count itself")])
MK1 = "  trace.alerts.shipped.filter((day) => day < scene.judged).forEach((day) => bar(xOf(day), BARS.old, BARS.wide, BARS.mark, RED));"
each(MK1, [(".filter((day) => day < scene.judged)", "", "marks: every red mark is there from the start"), ("day < scene.judged", "day <= scene.judged", "marks: a red mark comes a day early"), ("trace.alerts.shipped.filter(", "trace.alerts.rule.filter(", "marks: the red marks stand where the rule fires"), ("BARS.mark, RED", "BARS.mark, GREEN", "marks: the marks as shipped are green"),
           ("bar(xOf(day), BARS.old,", "bar(xOf(day), BARS.fresh,", "marks: the red marks stand in the line of the green ones"), ("BARS.wide, BARS.mark, RED", "BARS.wide - 2, BARS.mark, RED", "marks: a red mark is narrower than its bar"), ("bar(xOf(day), BARS.old,", "bar(xOf(day) + 1, BARS.old,", "marks: a red mark stands one to the right"),
           ("day < scene.judged", "day < scene.bars", "marks: the red marks come with the bars")])
MK2 = "  faded(scene.ruleMark, () => trace.alerts.rule.forEach((day) => bar(xOf(day), BARS.fresh, BARS.wide, BARS.mark, GREEN)));"
each(MK2, [("faded(scene.ruleMark,", "faded(scene.ruleLine,", "marks: the green marks come with the line of the rule"), ("trace.alerts.rule.forEach(", "trace.alerts.shipped.forEach(", "marks: the green marks stand where the check as shipped fires"), ("BARS.mark, GREEN", "BARS.mark, RED", "marks: the marks of the rule are red"),
           ("bar(xOf(day), BARS.fresh,", "bar(xOf(day), BARS.old,", "marks: the green marks stand in the line of the red ones"), ("BARS.wide, BARS.mark, GREEN", "BARS.wide, BARS.mark + 1, GREEN", "marks: a green mark is higher"), ("trace.alerts.rule.forEach(", "trace.practice.alerts.answer.forEach(", "marks: the green marks stand where the answer fires"),
           ("trace.alerts.rule.forEach(", "trace.alerts.rule.slice(0, 1).forEach(", "marks: only the first alert of the rule has a mark")])
NO1 = "  say(scene.missedNote, `as shipped: ${lost.name} has ${lost.count} after ${lost.yesterday} the day before: ${inHundred(lost.count, lost.yesterday)} in 100, no alert`, BARS.left, NOTES.missed, RED);"
each(NO1, [("say(scene.missedNote,", "say(scene.pair,", "notes: the first note comes with the two lit days"), ("${lost.name} has", "${calm.name} has", "notes: the first note names the quiet day"), ("has ${lost.count} after", "has ${lost.usual} after", "notes: the first note has what is expected as the count"), ("after ${lost.yesterday} the", "after ${lost.usual} the", "notes: the first note has what is expected as the day before"),
           ("inHundred(lost.count, lost.yesterday)", "inHundred(lost.count, lost.usual)", "notes: the first note has the share of what is expected"), ("BARS.left, NOTES.missed, RED", "BARS.left, NOTES.missed, GREEN", "notes: the first note is green"), ("BARS.left, NOTES.missed,", "X_NOTE, NOTES.missed,", "notes: the first note begins at the left edge"),
           ("in 100, no alert`", "in 100`", "notes: the first note does not say that there is no alert"), ("NOTES.missed, RED", "NOTES.rule, RED", "notes: the first note stands in the line of the second")])
NO2 = "  say(scene.ruleMark, `the rule: the ${trace.weeks} days before with its weekday have a median of ${lost.usual}; ${lost.count} is ${inHundred(lost.count, lost.usual)} in 100: ALERT`, BARS.left, NOTES.rule, GREEN);"
each(NO2, [("say(scene.ruleMark,", "say(scene.ruleLine,", "notes: the second note comes with the line of the rule"), ("the ${trace.weeks} days", "the ${trace.weeks + 1} days", "notes: the second note has a day too many"), ("a median of ${lost.usual};", "a median of ${calm.usual};", "notes: the second note has the median of the quiet day"),
           ("; ${lost.count} is", "; ${lost.yesterday} is", "notes: the second note has the count of the day before"), ("inHundred(lost.count, lost.usual)", "inHundred(lost.count, lost.yesterday)", "notes: the second note has the share of the day before"), ("BARS.left, NOTES.rule, GREEN", "BARS.left, NOTES.rule, RED", "notes: the second note is red"),
           ("in 100: ALERT`", "in 100: alert`", "notes: the alert of the second note is in small letters"), ("BARS.left, NOTES.rule,", "BARS.left + 2, NOTES.rule,", "notes: the second note is two to the right")])
NO3 = "  say(scene.quietNote, `the rule: ${calm.name} has ${calm.count} where ${calm.usual} are expected: ${inHundred(calm.count, calm.usual)} in 100, no alert`, BARS.left, NOTES.quiet, GREEN);"
each(NO3, [("say(scene.quietNote,", "say(scene.quietLine,", "notes: the third note comes with the line of the quiet day"), ("${calm.name} has", "${lost.name} has", "notes: the third note names the day that goes through"), ("has ${calm.count} where", "has ${calm.yesterday} where", "notes: the third note has the count of the day before"),
           ("where ${calm.usual} are", "where ${lost.usual} are", "notes: the third note expects what the day that goes through expects"), ("inHundred(calm.count, calm.usual)", "inHundred(calm.count, calm.yesterday)", "notes: the third note has the share of the day before"), ("BARS.left, NOTES.quiet, GREEN", "BARS.left, NOTES.quiet, RED", "notes: the third note is red"),
           ("NOTES.quiet, GREEN", "NOTES.rule, GREEN", "notes: the third note stands in the line of the second"), ("in 100, no alert`", "in 100`", "notes: the third note does not say that there is no alert")])
P1 = "  say(scene.practiceLine, `practice: ${twice.name} has ${twice.count} where ${twice.usual} are expected, ${inHundred(twice.count, twice.usual)} in 100; as shipped the check lets it through`, X_NOTE, 342, AMBER);"
each(P1, [("say(scene.practiceLine, `practice: ${twice.name}", "say(scene.practiceResult, `practice: ${twice.name}", "practice: the first line comes with the result"), ("${twice.name} has", "${lost.name} has", "practice: the first line names the day that goes through"), ("has ${twice.count} where", "has ${twice.usual} where", "practice: the first line has what is expected as the count"),
          ("where ${twice.usual} are", "where ${lost.usual} are", "practice: the first line expects what the day that goes through expects"), ("inHundred(twice.count, twice.usual)", "inHundred(twice.usual, twice.count)", "practice: the share of the first line is turned around"), ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"),
          ("X_NOTE, 342, AMBER", "X_NOTE, 342, RED", "practice: the first line is red"), ("; as shipped the check lets it through`", "`", "practice: the first line is shorter")])
P2 = "  say(scene.practiceLine, `practice: with the answer the check fires on ${joined(trace.practice.alerts.answer.map((day) => trace.days[day].name))}`, X_NOTE, 364, AMBER);"
each(P2, [("say(scene.practiceLine, `practice: with", "say(scene.practiceResult, `practice: with", "practice: the second line comes with the result"), ("trace.practice.alerts.answer.map(", "trace.practice.alerts.shipped.map(", "practice: the second line names the alerts as shipped"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"),
          ("X_NOTE, 364, AMBER", "X_NOTE, 364, GREEN", "practice: the second line is green"), ("joined(trace.practice.alerts.answer.map((day) => trace.days[day].name))", "trace.practice.alerts.answer.map((day) => trace.days[day].name).join(', ')", "practice: the days of the second line are joined with commas alone"),
          ("trace.days[day].name))}`", "trace.days[day].count))}`", "practice: the second line tells the alerts by their counts")])
R1 = "  say(scene.oldResult, `as shipped: ${trace.alerts.shipped.length} of ${trace.days.length} days are alerts, and ${lost.name} goes through`, X_NOTE, 386, RED);"
each(R1, [("say(scene.oldResult,", "say(scene.newResult,", "results: the result as shipped comes with that of the rule"), ("${trace.alerts.shipped.length} of", "${trace.alerts.rule.length} of", "results: the first result counts the alerts of the rule"), ("of ${trace.days.length} days", "of ${trace.days.length / 7} days", "results: the first result says weeks as days"),
          ("and ${lost.name} goes", "and ${calm.name} goes", "results: the first result names the quiet day"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result is lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green"), ("days are alerts,", "days,", "results: other words in the first result")])
R2 = "  say(scene.newResult, `with the rule: ${alertsSaid(trace.alerts.rule.length)}, on ${joined(trace.alerts.rule.map((day) => trace.days[day].name))}`, X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newResult,", "say(scene.oldResult,", "results: the result of the rule comes with that as shipped"), ("alertsSaid(trace.alerts.rule.length)", "alertsSaid(trace.alerts.shipped.length)", "results: the second result counts the alerts as shipped"), ("joined(trace.alerts.rule.map(", "joined(trace.alerts.shipped.map(", "results: the second result names the alerts as shipped"),
          ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result is lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red"), ("`with the rule: ", "`the rule: ", "results: other words in the second result"), ("trace.days[day].name))}`, X_NOTE, 404", "trace.days[day].name.split(' ')[0]))}`, X_NOTE, 404", "results: the second result has no weekdays")])
R3 = "  say(scene.practiceResult, `practice: a count over ${trace.practice.high} in 100 of what is expected is off as well`, X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the result of the practice variation comes with its lines"), ("over ${trace.practice.high} in", "over ${trace.low} in", "results: the third result has the lower limit"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the third result is lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the third result is green"),
          (" is off as well`", " is off`", "results: the third result is shorter")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the first mark is green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 447, 18, 2, RED);", "key: the first mark is lower")
add("  label_(ctx, 'as shipped: against the day before', 55, 451);", "  label_(ctx, 'as shipped', 55, 451);", "key: the first label is shorter")
add("  label_(ctx, 'as shipped: against the day before', 55, 451);", "  label_(ctx, 'as shipped: against the day before', 57, 451);", "key: the first label is further right")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, AMBER);", "key: the second mark is amber")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 20, 2, GREEN);", "key: the second mark is longer")
add("  label_(ctx, 'the rule: against its weekday', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: the second label is shorter")
add("  label_(ctx, 'the rule: against its weekday', 355, 451);", "  label_(ctx, 'the rule: against its weekday', 355, 452);", "key: the second label is lower")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, RED);", "key: the third mark is red")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(776, 446, 18, 2, AMBER);", "key: the third mark is further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice variation', 803, 451);", "key: the third label is longer")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: the third label is amber")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
