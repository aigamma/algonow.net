"""Deliberate errors for the model of the figure of lesson 164: each is one change of the text of
dueTimeModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
GET = "  if (!Object.hasOwn(object, key)) throw named('KeyError', String(key));"
add(GET + "\n", "", "get: a key that is not there gives nothing and no error")
each(GET, [("!Object.hasOwn(object, key)", "!(key in object)", "get: what every object has counts as a key"), ("'KeyError'", "'ValueError'", "get: a missing key has the name of another error"), ("String(key)", "'key'", "get: the error does not name the key")])
LEVEL = "export const levelOf = (level) => (request) => get(level, get(request, 'kind'));"
each(LEVEL, [("get(level, get(request, 'kind'))", "get(level, request.kind)", "level: a request without a kind is asked for a kind of no name"), ("get(level, get(request, 'kind'))", "-get(level, get(request, 'kind'))", "level: the higher level goes first"),
             ("get(level, get(request, 'kind'))", "level[get(request, 'kind')]", "level: a kind that the table does not have gives nothing")])
DUE = "export const dueOf = (patience) => (request) => get(request, 'at') + get(patience, get(request, 'kind'));"
each(DUE, [("get(request, 'at') + get(patience", "get(request, 'at') - get(patience", "due: a patience makes a request due earlier"), ("get(request, 'at') + get(patience, get(request, 'kind'))", "get(patience, get(request, 'kind'))", "due: the second a request comes is left out"),
           ("get(request, 'at') + get(patience, get(request, 'kind'))", "get(request, 'at')", "due: the patience is left out"), ("get(request, 'at') + get(patience, get(request, 'kind'))", "get(request, 'at') + 2 * get(patience, get(request, 'kind'))", "due: the patience counts twice"),
           ("get(request, 'at') +", "request.at +", "due: a request without an arrival gives no error"), ("get(patience, get(request, 'kind'))", "get(patience, request.kind)", "due: a request without a kind is asked for a kind of no name"),
           ("get(patience, get(request, 'kind'))", "(patience[get(request, 'kind')] ?? 0)", "due: a kind without a patience has none")])
add("  const at = get(request, 'at');\n  const ofKind", "  const at = request.at;\n  const ofKind", "own due: a request without an arrival gives no error")
OWN1 = "  const ofKind = get(patience, get(request, 'kind'));"
each(OWN1, [("get(patience, get(request, 'kind'))", "get(patience, request.kind)", "own due: a request without a kind is asked for a kind of no name"), ("get(patience, get(request, 'kind'))", "(patience[get(request, 'kind')] ?? 0)", "own due: a kind without a patience has none")])
OWN2 = "  return at + (Object.hasOwn(request, 'patience') ? request.patience : ofKind);"
each(OWN2, [("(Object.hasOwn(request, 'patience') ? request.patience : ofKind)", "(request.patience || ofKind)", "own due: a patience of nothing is taken for none"), ("(Object.hasOwn(request, 'patience') ? request.patience : ofKind)", "ofKind", "own due: a patience on the request is not looked at"),
            ("? request.patience : ofKind", "? request.patience + ofKind : ofKind", "own due: the two are added"), ("? request.patience : ofKind", "? Math.min(request.patience, ofKind) : ofKind", "own due: the shorter of the two is taken"),
            ("? request.patience : ofKind", "? Math.max(request.patience, ofKind) : ofKind", "own due: the longer of the two is taken"), ("return at + (Object", "return (Object", "own due: the second the request comes is left out"),
            ("? request.patience : ofKind", "? request.patience : 0", "own due: a request without a patience has none")])
add("  const ofKind = get(patience, get(request, 'kind'));\n  return at + (Object.hasOwn(request, 'patience') ? request.patience : ofKind);", "  return at + (Object.hasOwn(request, 'patience') ? request.patience : get(patience, get(request, 'kind')));",
    "own due: the patience of the kind is looked up only when it is needed")
add("  for (let place = 1; place < requests.length; place += 1) {\n    const before = requests[place - 1];", "  for (let place = 2; place < requests.length; place += 1) {\n    const before = requests[place - 1];", "served: the first request is not held against the second")
add("    const before = requests[place - 1];\n    const after = requests[place];", "    const before = requests[0];\n    const after = requests[place];", "served: every request is held against the first")
ORDER = "    if (get(after, 'at') < get(before, 'at')) throw named('ValueError', `${get(after, 'id')} comes before ${get(before, 'id')} and stands behind it`);"
add(ORDER + "\n", "", "served: requests out of order are taken")
each(ORDER, [("get(after, 'at') < get(before, 'at')", "get(after, 'at') <= get(before, 'at')", "served: two requests that come in one second are refused"), ("'ValueError'", "'KeyError'", "served: requests out of order have the name of another error"),
             ("${get(after, 'id')} comes before ${get(before, 'id')}", "${get(before, 'id')} comes before ${get(after, 'id')}", "served: the message names the two requests the wrong way round"), ("and stands behind it", "and stands after it", "served: requests out of order have other words"),
             ("get(after, 'at') < get(before, 'at')", "after.at < before.at", "served: a request without an arrival is not noticed among its neighbors")])
add("  let clock = 0;\n  let place = 0;", "  let clock = 1;\n  let place = 0;", "served: the clock starts at second 1")
add("  let clock = 0;\n  let place = 0;", "  let clock = 0;\n  let place = 1;", "served: the first request is never served")
add("  while (place < requests.length || waiting.length > 0) {", "  while (place < requests.length) {", "served: the slot stops when the last request has come")
IDLE = "    if (waiting.length === 0) clock = Math.max(clock, get(requests[place], 'at'));"
add(IDLE + "\n", "", "served: an idle slot does not wait for the next request")
each(IDLE, [("Math.max(clock, get(requests[place], 'at'))", "get(requests[place], 'at')", "served: an empty list sets the clock back to the next arrival"), ("Math.max(clock, get(requests[place], 'at'))", "Math.max(clock, get(requests[place], 'at')) + 1", "served: an idle slot starts a second late"),
            ("if (waiting.length === 0) ", "", "served: the clock jumps to the next arrival at every turn")])
add("    while (place < requests.length && requests[place].at <= clock) {", "    while (place < requests.length && requests[place].at < clock) {", "served: a request that comes as the slot falls free is not seen")
add("      waiting.push([key(requests[place]), requests[place]]);", "      waiting.unshift([key(requests[place]), requests[place]]);", "served: between equal keys the one that came last goes first")
add("      waiting.push([key(requests[place]), requests[place]]);", "      waiting.push([place, requests[place]]);", "served: the place stands in for the key")
FIRST = "    for (let other = 1; other < waiting.length; other += 1) if (waiting[other][0] < waiting[first][0]) first = other;"
each(FIRST, [("waiting[other][0] < waiting[first][0]", "waiting[other][0] <= waiting[first][0]", "served: of equal keys the last one found goes first"), ("waiting[other][0] < waiting[first][0]", "waiting[other][0] > waiting[first][0]", "served: the largest key goes first"),
             ("let other = 1;", "let other = 2;", "served: the second waiting request is never looked at"), ("other < waiting.length;", "other < waiting.length - 1;", "served: the last waiting request is never looked at")])
add("    const request = waiting.splice(first, 1)[0][1];", "    const request = waiting.splice(0, 1)[0][1];", "served: the request that came first always goes next")
add("    const request = waiting.splice(first, 1)[0][1];", "    const request = waiting.splice(first, 2)[0][1];", "served: the request behind the chosen one is dropped")
add("    const name = get(request, 'id');\n    if (starts.has(name)) throw", "    const name = request.id;\n    if (starts.has(name)) throw", "served: a request without an id is served under no name")
TWICE = "    if (starts.has(name)) throw named('ValueError', `two requests have the id ${name}`);"
add(TWICE + "\n", "", "served: two requests with one id are taken")
each(TWICE, [("'ValueError'", "'KeyError'", "served: two requests with one id have the name of another error"), ("two requests have the id ${name}", "two requests have the id", "served: the message does not name the id"), ("two requests have", "two requests share", "served: two requests with one id have other words")])
add("    starts.set(name, clock);", "    starts.set(name, clock + get(request, 'work'));", "served: the end of a request is told as its start")
add("    clock += get(request, 'work');", "    clock += 1;", "served: every request takes one second")
add("    clock += get(request, 'work');", "    clock += request.work;", "served: a request without work gives no error")
add("    clock += get(request, 'work');", "    clock = get(request, 'at') + get(request, 'work');", "served: the clock is set to the arrival plus the work")
add("    clock += get(request, 'work');", "    clock += get(request, 'work') + 1;", "served: the slot rests a second after every request")
add("  return starts;\n}\n// longest", "  return new Map([...starts].sort());\n}\n// longest", "served: the starts come back in the order of the ids")
add("    if (get(request, 'kind') !== kind) continue;", "    if (get(request, 'kind') === kind) continue;", "longest: the longest wait of the other kinds")
add("    if (get(request, 'kind') !== kind) continue;", "    if (request.kind !== kind) continue;", "longest: a request without a kind is passed over")
add("    const name = get(request, 'id');\n    if (!starts.has(name)) throw", "    const name = request.id;\n    if (!starts.has(name)) throw", "longest: a request without an id is looked up under no name")
MISSING = "    if (!starts.has(name)) throw named('KeyError', String(name));"
add(MISSING + "\n", "", "longest: a request that has no start gives no error")
each(MISSING, [("'KeyError'", "'ValueError'", "longest: a request without a start has the name of another error"), ("String(name)", "'id'", "longest: the error does not name the request")])
FOUND = "    found = Math.max(found, starts.get(name) - get(request, 'at'));"
each(FOUND, [("Math.max(", "Math.min(", "longest: the shortest wait"), ("starts.get(name) - get(request, 'at')", "starts.get(name)", "longest: the start is told as the wait"), ("found = Math.max(found, starts.get(name) - get(request, 'at'))", "found = starts.get(name) - get(request, 'at')", "longest: the wait of the last request of the kind"),
             ("get(request, 'at'))", "request.at)", "longest: a request without an arrival gives no error"), ("found = Math.max(found, starts.get(name) - get(request, 'at'))", "found += starts.get(name) - get(request, 'at')", "longest: the waits of a kind are added up")])
add("  let found = 0;\n  for (const request of requests) {", "  let found = -1;\n  for (const request of requests) {", "longest: a kind without a request waits less than nothing")
add("const lengthOf = (text) => [...text].length;", "const lengthOf = (text) => text.length;", "length: a text is as long as JavaScript counts it")
ROOM = "export const ROOM = { requests: 10, id: 3, kinds: 3, kind: 5, end: 22, patience: 99, wait: 999, more: 99, own: 2 };"
each(ROOM, [("requests: 10", "requests: 11", "room: eleven requests"), ("requests: 10", "requests: 9", "room: nine requests"), (" id: 3", " id: 4", "room: an id of four characters"), (" id: 3", " id: 2", "room: an id of two characters"), ("kinds: 3", "kinds: 4", "room: four kinds"),
            ("kinds: 3", "kinds: 2", "room: two kinds"), ("kind: 5", "kind: 6", "room: a kind of six characters"), ("kind: 5", "kind: 4", "room: a kind of four characters"), ("end: 22", "end: 23", "room: work until second 23"), ("end: 22", "end: 21", "room: work until second 21"),
            ("patience: 99", "patience: 100", "room: a patience of a hundred seconds"), ("patience: 99", "patience: 98", "room: a patience of 98 seconds"), ("wait: 999", "wait: 1000", "room: a wait of a thousand seconds"), ("wait: 999", "wait: 998", "room: a wait of 998 seconds"),
            ("more: 99", "more: 100", "room: a hundred requests that come later"), ("more: 99", "more: 98", "room: 98 requests that come later"), ("own: 2", "own: 3", "room: three requests with a patience of their own"), ("own: 2", "own: 1", "room: one request with a patience of its own")])

# ---------------------------------------------------------------- the trace
K1 = "  if (kinds.length === 0 || kinds.length > ROOM.kinds || kinds.some((kind) => lengthOf(kind) === 0 || lengthOf(kind) > ROOM.kind)) throw named('ValueError', `one to ${ROOM.kinds} kinds, each with a name of ${ROOM.kind} characters at most`);"
add(K1 + "\n", "", "trace: any kinds are taken")
each(K1, [("kinds.length === 0 || ", "", "trace: no kind at all is another error"), ("kinds.length > ROOM.kinds || ", "", "trace: four kinds are taken"), ("kinds.length > ROOM.kinds", "kinds.length >= ROOM.kinds", "trace: three kinds are refused"),
          ("lengthOf(kind) === 0 || ", "", "trace: a kind without a name is taken"), ("lengthOf(kind) > ROOM.kind)", "lengthOf(kind) >= ROOM.kind)", "trace: a kind of five characters is refused"), ("'ValueError'", "'KeyError'", "trace: wrong kinds have the name of another error"),
          ("kinds, each with a name", "kinds with a name", "trace: wrong kinds have other words")])
K2 = "  const listed = (list) => list.length >= 1 && list.length <= ROOM.requests && list.every((request) => lengthOf(String(get(request, 'id'))) >= 1 && lengthOf(String(request.id)) <= ROOM.id);"
each(K2, [("list.length >= 1 && ", "", "trace: no request at all is another error"), ("list.length <= ROOM.requests && ", "", "trace: eleven requests are taken"), ("list.length <= ROOM.requests", "list.length < ROOM.requests", "trace: ten requests are refused"),
          ("lengthOf(String(get(request, 'id'))) >= 1 && ", "", "trace: a request without a name is taken"), ("lengthOf(String(request.id)) <= ROOM.id", "lengthOf(String(request.id)) < ROOM.id", "trace: an id of three characters is refused"),
          ("lengthOf(String(get(request, 'id')))", "lengthOf(String(request.id))", "trace: a request that has no id is said to have a long one")])
K3 = "  if (!listed(requests) || !listed(practice.requests)) throw named('ValueError', `one to ${ROOM.requests} requests, each with an id of ${ROOM.id} characters at most`);"
each(K3, [("!listed(requests) || ", "", "trace: the requests of the lesson are not looked at"), (" || !listed(practice.requests)", "", "trace: the requests of the practice variation are not looked at"), ("'ValueError'", "'LookupError'", "trace: wrong requests have the name of another error"),
          ("requests, each with an id", "requests with an id", "trace: wrong requests have other words")])
K4 = "  if (more.length < 1 || more.length > ROOM.more) throw named('ValueError', `one to ${ROOM.more} requests that come later`);"
add(K4 + "\n", "", "trace: any number of later requests is taken")
each(K4, [("more.length < 1 || ", "", "trace: no later request is taken"), (" || more.length > ROOM.more", "", "trace: a hundred later requests are taken"), ("more.length > ROOM.more", "more.length >= ROOM.more", "trace: 99 later requests are refused"),
          ("'ValueError'", "'RangeError'", "trace: wrong later requests have the name of another error"), ("requests that come later", "later requests", "trace: wrong later requests have other words")])
K5 = "  const whole = (list) => list.every((request) => Number.isInteger(get(request, 'at')) && request.at >= 0 && Number.isInteger(get(request, 'work')) && request.work >= 1);"
each(K5, [("Number.isInteger(get(request, 'at')) && ", "", "trace: an arrival that is not whole is taken"), ("request.at >= 0 && ", "", "trace: an arrival before second 0 is taken"), ("Number.isInteger(get(request, 'work')) && ", "", "trace: work that is not whole is taken"),
          (" && request.work >= 1", "", "trace: a request without work is taken"), ("request.work >= 1", "request.work >= 2", "trace: work of one second is refused"), ("request.at >= 0", "request.at > 0", "trace: an arrival at second 0 is refused"),
          ("Number.isInteger(get(request, 'at'))", "Number.isInteger(request.at)", "trace: a request without an arrival is said to come at no whole second"), ("Number.isInteger(get(request, 'work'))", "Number.isInteger(request.work)", "trace: a request without work is said to have no whole work")])
K6 = "  if (!whole(requests) || !whole(more) || !whole(practice.requests)) throw named('ValueError', 'a request comes at a whole second from 0 on, and has a whole second of work or more');"
each(K6, [("!whole(requests) || ", "", "trace: the seconds of the lesson are not looked at"), ("!whole(more) || ", "", "trace: the seconds of the later requests are not looked at"), (" || !whole(practice.requests)", "", "trace: the seconds of the practice variation are not looked at"),
          ("'ValueError'", "'TypeError'", "trace: wrong seconds have the name of another error"), ("from 0 on, and has", "from 0 on and has", "trace: wrong seconds have other words")])
add("  const own = practice.requests.filter((request) => Object.hasOwn(request, 'patience'));", "  const own = practice.requests.filter((request) => request.patience);", "trace: a request with a patience of nothing is not among those with their own")
K7 = "  const patient = (seconds) => seconds.every((value) => Number.isInteger(value) && value >= 0 && value <= ROOM.patience);"
each(K7, [("Number.isInteger(value) && ", "", "trace: a patience that is not whole is taken"), ("value >= 0 && ", "", "trace: a patience below nothing is taken"), (" && value <= ROOM.patience", "", "trace: a patience of a hundred seconds is taken"),
          ("value <= ROOM.patience", "value < ROOM.patience", "trace: a patience of 99 seconds is refused"), ("value >= 0", "value > 0", "trace: a patience of nothing is refused")])
K8 = "  if (!patient(Object.values(patience)) || !patient(Object.values(practice.patience)) || !patient(own.map((request) => request.patience))) throw named('ValueError', `a patience is a whole number of seconds from 0 to ${ROOM.patience}`);"
each(K8, [("!patient(Object.values(patience)) || ", "", "trace: the table of the lesson is not looked at"), ("!patient(Object.values(practice.patience)) || ", "", "trace: the table of the practice variation is not looked at"),
          (" || !patient(own.map((request) => request.patience))", "", "trace: a patience on a request is not looked at"), ("'ValueError'", "'RangeError'", "trace: a wrong patience has the name of another error"), ("a whole number of seconds from 0", "a number of seconds from 0", "trace: a wrong patience has other words")])
K9 = "  if (own.length < 1 || own.length > ROOM.own) throw named('ValueError', 'one or two requests of the practice variation carry a patience of their own');"
add(K9 + "\n", "", "trace: any number of requests with a patience of their own is taken")
each(K9, [("own.length < 1 || ", "", "trace: no request with a patience of its own is taken"), (" || own.length > ROOM.own", "", "trace: three requests with a patience of their own are taken"), ("own.length > ROOM.own", "own.length >= ROOM.own", "trace: two requests with a patience of their own are refused"),
          ("'ValueError'", "'LookupError'", "trace: a wrong number of own patiences has the name of another error"), ("carry a patience of their own", "have a patience of their own", "trace: a wrong number of own patiences has other words")])
add("  const old = served(requests, levelOf(level));", "  const old = served(requests, dueOf(patience));", "trace: the shipped order is that of the rule")
add("  const fresh = served(requests, dueOf(patience));", "  const fresh = served(requests, levelOf(level));", "trace: the order of the rule is the shipped one")
R1 = "  const rows = requests.map((request) => ({ id: request.id, kind: request.kind, at: request.at, work: request.work, due: dueOf(patience)(request), shipped: old.get(request.id), rule: fresh.get(request.id) }));"
each(R1, [("due: dueOf(patience)(request)", "due: request.at", "trace: every request is due as it comes"), ("shipped: old.get(request.id), rule: fresh.get(request.id)", "shipped: fresh.get(request.id), rule: old.get(request.id)", "trace: the starts of the two ways are swapped"),
          ("work: request.work", "work: 1", "trace: every request is told with one second of work"), ("kind: request.kind", "kind: 'chat'", "trace: every request is told as chat")])
add("  const end = Math.max(...rows.map((row) => row.shipped + row.work));", "  const end = Math.max(...rows.map((row) => row.shipped));", "trace: the work ends when the last request starts")
add("  const end = Math.max(...rows.map((row) => row.shipped + row.work));", "  const end = Math.max(...rows.map((row) => row.at + row.work));", "trace: the work ends as if no request waited")
END = "  if (end > ROOM.end) throw named('ValueError', `all the work is done by second ${ROOM.end}`);"
add(END + "\n", "", "trace: work after second 22 is taken")
each(END, [("end > ROOM.end", "end >= ROOM.end", "trace: work that ends at second 22 is refused"), ("'ValueError'", "'OverflowError'", "trace: work after second 22 has the name of another error"), ("all the work is done by second", "the work is done by second", "trace: work after second 22 has other words")])
add("  let job = rows[0];\n", "  let job = rows[rows.length - 1];\n", "trace: of several requests that wait longest the last is named")
JOB = "  for (const row of rows) if (row.shipped - row.at > job.shipped - job.at) job = row;"
add(JOB + "\n", "", "trace: the first request is named as the one that waits longest")
each(JOB, [("row.shipped - row.at > job.shipped - job.at", "row.shipped - row.at >= job.shipped - job.at", "trace: of equal waits the last is named"), ("row.shipped - row.at > job.shipped - job.at", "row.rule - row.at > job.rule - job.at", "trace: the request that waits longest with the rule is named"),
           ("row.shipped - row.at > job.shipped - job.at", "row.shipped > job.shipped", "trace: the request that starts last is named"), ("row.shipped - row.at > job.shipped - job.at", "row.shipped - row.at < job.shipped - job.at", "trace: a request that waits less is named")])
add("  const all = [...requests, ...more];", "  const all = [...requests, ...more.slice(1)];", "trace: the first of the later requests is left out")
add("  const lateOld = served(all, levelOf(level));", "  const lateOld = served(all, dueOf(patience));", "trace: the later wait as shipped is that of the rule")
add("  const lateNew = served(all, dueOf(patience));", "  const lateNew = served(all, levelOf(level));", "trace: the later wait with the rule is the shipped one")
add("  const lateNew = served(all, dueOf(patience));", "  const lateNew = served(requests, dueOf(patience));", "trace: the later wait with the rule is told without the later requests")
add("  const lateOld = served(all, levelOf(level));", "  const lateOld = served(requests, levelOf(level));", "trace: the later wait as shipped is told without the later requests")
add("  const asShipped = served(practice.requests, dueOf(practice.patience));", "  const asShipped = served(practice.requests, dueOf(patience));", "trace: the practice file as shipped is served with the table of the lesson")
add("  const asShipped = served(practice.requests, dueOf(practice.patience));", "  const asShipped = served(practice.requests, ownDueOf(practice.patience));", "trace: the practice file as shipped looks at the patience of a request")
add("  const asShipped = served(practice.requests, dueOf(practice.patience));", "  const asShipped = served(requests, dueOf(practice.patience));", "trace: the practice file as shipped serves the requests of the lesson")
add("  const answered = served(practice.requests, ownDueOf(practice.patience));", "  const answered = served(practice.requests, ownDueOf(patience));", "trace: the answer is served with the table of the lesson")
add("  const answered = served(practice.requests, ownDueOf(practice.patience));", "  const answered = served(practice.requests, dueOf(practice.patience));", "trace: the answer does not look at the patience of a request")
PR = "  const practiced = own.map((request) => ({ id: request.id, patience: request.patience, shipped: asShipped.get(request.id) - request.at, answer: answered.get(request.id) - request.at }));"
each(PR, [("shipped: asShipped.get(request.id) - request.at, answer: answered.get(request.id) - request.at", "shipped: answered.get(request.id) - request.at, answer: asShipped.get(request.id) - request.at", "trace: the two versions of the practice variation are swapped"),
          ("shipped: asShipped.get(request.id) - request.at", "shipped: asShipped.get(request.id)", "trace: the start is told as the wait as shipped in the practice variation"), ("answer: answered.get(request.id) - request.at", "answer: answered.get(request.id)", "trace: the start is told as the wait of the answer"),
          ("own.map(", "own.slice(0, 1).map(", "trace: one request with a patience of its own is told")])
LT = "  const later = { count: more.length, shipped: lateOld.get(job.id) - job.at, rule: lateNew.get(job.id) - job.at };"
each(LT, [("count: more.length", "count: all.length", "trace: every request is counted as a later one"), ("shipped: lateOld.get(job.id) - job.at", "shipped: lateOld.get(job.id)", "trace: the later start is told as the wait as shipped"), ("rule: lateNew.get(job.id) - job.at", "rule: lateNew.get(job.id)", "trace: the later start is told as the wait with the rule"),
          ("shipped: lateOld.get(job.id) - job.at, rule: lateNew.get(job.id) - job.at", "shipped: lateNew.get(job.id) - job.at, rule: lateOld.get(job.id) - job.at", "trace: the later waits of the two ways are swapped")])
WT = "  if ([later.shipped, later.rule, ...practiced.flatMap((row) => [row.shipped, row.answer])].some((wait) => wait > ROOM.wait)) throw named('ValueError', `a wait of ${ROOM.wait} seconds at most`);"
add(WT + "\n", "", "trace: a wait of any length is taken")
each(WT, [("later.shipped, ", "", "trace: the later wait as shipped is not looked at"), ("later.rule, ", "", "trace: the later wait with the rule is not looked at"), ("[row.shipped, row.answer]", "[row.answer]", "trace: the wait of the practice file as shipped is not looked at"),
          ("[row.shipped, row.answer]", "[row.shipped]", "trace: the wait of the answer is not looked at"), ("wait > ROOM.wait", "wait >= ROOM.wait", "trace: a wait of 999 seconds is refused"), ("'ValueError'", "'OverflowError'", "trace: a long wait has the name of another error"),
          ("seconds at most`", "seconds or less`", "trace: a long wait has other words")])
RT = "  return { kinds: kinds.map((kind) => ({ kind, level: level[kind], patience: get(patience, kind) })), requests: rows, order: { shipped: [...old.keys()], rule: [...fresh.keys()] },"
each(RT, [("patience: get(patience, kind)", "patience: patience[kind]", "trace: a kind without a patience is told with none"), ("level: level[kind]", "level: 0", "trace: every kind is told with one level"), ("shipped: [...old.keys()], rule: [...fresh.keys()]", "shipped: [...fresh.keys()], rule: [...old.keys()]", "trace: the two orders are swapped"),
          ("shipped: [...old.keys()]", "shipped: [...old.keys()].sort()", "trace: the shipped order is told by id")])
RT2 = "    longest: { shipped: Object.fromEntries(kinds.map((kind) => [kind, longest(requests, old, kind)])), rule: Object.fromEntries(kinds.map((kind) => [kind, longest(requests, fresh, kind)])) }, end, job: job.id, more: later, practice: practiced };"
each(RT2, [("longest(requests, old, kind)", "longest(requests, fresh, kind)", "trace: the longest waits as shipped are those of the rule"), ("longest(requests, fresh, kind)", "longest(requests, old, kind)", "trace: the longest waits of the rule are the shipped ones"),
           ("practice: practiced }", "practice: [...practiced].reverse() }", "trace: the requests of the practice variation in the other order"), ("job: job.id", "job: rows[0].id", "trace: the first request is told as the one that waits longest")])

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { come: 4.2, shipped: 4.2, starved: 4.4, due: 4.2, rule: 4.4, later: 4.4, practice: 4.2 };"
each(DUR, [("come: 4.2", "come: 4.4", "pace: the requests take longer to come"), ("shipped: 4.2", "shipped: 4.0", "pace: the shipped service is shorter"), ("starved: 4.4", "starved: 4.2", "pace: the longest waits as shipped are shorter"), ("due: 4.2", "due: 4.4", "pace: the due times take longer"),
           ("rule: 4.4", "rule: 4.6", "pace: the service with the rule takes longer"), ("later: 4.4", "later: 4.2", "pace: what comes later is shorter"), ("practice: 4.2", "practice: 2.9", "pace: the practice variation is under three seconds")])
SEVERAL = "export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);"
each(SEVERAL, [("count === 1", "count <= 1", "words: nothing is said in the singular"), ("`1 ${single}`", "`one ${single}`", "words: one is written as a word"), ("`${count} ${many}`", "`${count} ${single}`", "words: many are said in the singular")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2", "items.length < 3", "words: two items are run together"), ("join(', ')} and", "join(', ')}, and", "words: a comma before and"), ("items.slice(0, -1)", "items.slice(1, -1)", "words: the first of several items is left out")])
add("export const jobOf = (trace) => trace.requests.find((row) => row.id === trace.job);", "export const jobOf = (trace) => trace.requests[0];", "words: the first request is spoken of as the one that waits longest")
add("const present = (trace) => trace.kinds.filter(({ kind }) => trace.requests.some((row) => row.kind === kind));", "const present = (trace) => trace.kinds;", "words: a kind without a request is named")
KS = "export const kindsSaid = (trace) => joined(present(trace).map(({ kind }) => `${trace.requests.filter((row) => row.kind === kind).length} of the kind ${kind}`));"
each(KS, [("trace.requests.filter((row) => row.kind === kind).length", "trace.requests.length", "words: every kind is said to have all the requests"), ("of the kind ${kind}", "of kind ${kind}", "words: the kinds are counted in other words")])
WS = "export const waitsSaid = (trace, way) => joined(present(trace).map(({ kind }) => `${kind} ${trace.longest[way][kind]} s`));"
each(WS, [("trace.longest[way][kind]", "trace.longest.shipped[kind]", "words: the longest waits of the rule are said as the shipped ones"), ("`${kind} ${trace.longest[way][kind]} s`", "`${kind} ${trace.longest[way][kind]}`", "words: a longest wait has no unit"),
          ("`${kind} ${trace.longest[way][kind]} s`", "`${trace.longest[way][kind]} s ${kind}`", "words: a longest wait stands before its kind")])
PS = "export const patienceSaid = (trace) => joined(trace.kinds.map(({ kind, patience }) => `${patience} s for ${kind}`));"
each(PS, [("`${patience} s for ${kind}`", "`${patience} for ${kind}`", "words: a patience has no unit"), ("trace.kinds.map(", "present(trace).map(", "words: the patience of a kind without a request is not said"), ("({ kind, patience }) => `${patience}", "({ kind, level }) => `${level}", "words: the level is said as the patience")])
BL = "export const byLevel = (trace) => [...trace.kinds].sort((one, other) => one.level - other.level).map((entry) => entry.kind);"
each(BL, [("one.level - other.level", "other.level - one.level", "words: the kinds are said from the last to the first"), (".sort((one, other) => one.level - other.level)", "", "words: the kinds are said as the table has them"), ("one.level - other.level", "one.patience - other.patience", "words: the kinds are said by their patience")])
OS = "export const ownSaid = (trace, way) => joined(trace.practice.map((row) => `${row.id} waits ${row[way]} s`));"
each(OS, [("row[way]", "row.shipped", "words: the waits of the answer are said as the shipped ones"), ("`${row.id} waits ${row[way]} s`", "`${row.id} waits ${row[way]}`", "words: a wait of the practice variation has no unit"), ("${row[way]}", "${row.patience}", "words: the patience is said as the wait")])
B1 = "  push('come', `${several(trace.requests.length, 'request comes', 'requests come')} to one model slot: ${kindsSaid(trace)}. The slot serves one request at a time, and a request that has the slot keeps it.`);"
each(B1, [("several(trace.requests.length,", "several(trace.requests.length + 1,", "caption 1: one request too many"), ("to one model slot", "to two model slots", "caption 1: two slots"), ("${kindsSaid(trace)}", "${waitsSaid(trace, 'shipped')}", "caption 1: the waits are said where the kinds belong"),
          ("a request that has the slot keeps it", "a request that has the slot can lose it", "caption 1: a request can lose the slot")])
B2 = "  push('shipped', `As shipped, the kind decides who is next, in the order ${joined(byLevel(trace))}, and inside a kind the request that came first. The order of service is ${joined(trace.order.shipped)}.`);"
each(B2, [("${joined(byLevel(trace))}", "${joined(trace.kinds.map((entry) => entry.kind).reverse())}", "caption 2: the kinds are said in the other order"), ("${joined(trace.order.shipped)}", "${joined(trace.order.rule)}", "caption 2: the order of the rule is said as the shipped one"),
          ("the request that came first", "the request that came last", "caption 2: inside a kind the last one is said to go first"), ("${joined(trace.order.shipped)}", "${trace.order.shipped.join(', ')}", "caption 2: the order has no and")])
B3 = "  push('starved', `So ${job.id} waits ${job.shipped - job.at} s. How long a request has waited counts for nothing as shipped: it waits for as long as requests of the kinds before it keep coming.`);"
each(B3, [("${job.shipped - job.at} s", "${job.rule - job.at} s", "caption 3: the wait with the rule is said as the shipped one"), ("${job.shipped - job.at} s", "${job.shipped} s", "caption 3: the start is said as the wait"), ("counts for nothing as shipped", "counts for a lot as shipped", "caption 3: waiting is said to count as shipped")])
B4 = "  push('due', `The rule gives every request a due time: the second it comes plus the patience of its kind, which is ${patienceSaid(trace)}. So ${job.id}, which comes at second ${job.at}, is due at second ${job.due}.`);"
each(B4, [("${patienceSaid(trace)}", "${waitsSaid(trace, 'rule')}", "caption 4: the waits are said where the patience belongs"), ("which comes at second ${job.at}", "which comes at second ${job.due}", "caption 4: the due time is said as the arrival"), ("is due at second ${job.due}", "is due at second ${job.rule}", "caption 4: the start is said as the due time"),
          ("plus the patience", "less the patience", "caption 4: the patience is said to be taken off")])
B5 = "  push('rule', `The request that is due first goes next, and between equal due times the one that came first. The order of service is ${joined(trace.order.rule)}, and ${job.id} waits ${job.rule - job.at} s.`);"
each(B5, [("${joined(trace.order.rule)}", "${joined(trace.order.shipped)}", "caption 5: the shipped order is said as that of the rule"), ("${job.rule - job.at} s", "${job.shipped - job.at} s", "caption 5: the shipped wait is said for the rule"), ("${job.rule - job.at} s", "${job.rule} s", "caption 5: the start is said as the wait"),
          ("the one that came first", "the one that came last", "caption 5: of equal due times the last is said to go first")])
B6 = "  push('later', `With the rule the longest waits are ${waitsSaid(trace, 'rule')}, where they are ${waitsSaid(trace, 'shipped')} as shipped. And when ${several(trace.more.count, 'more request comes', 'more requests come')} after these, ${job.id} waits ${"
each(B6, [("${waitsSaid(trace, 'rule')}, where they are ${waitsSaid(trace, 'shipped')}", "${waitsSaid(trace, 'shipped')}, where they are ${waitsSaid(trace, 'rule')}", "caption 6: the longest waits of the two ways are swapped"), ("several(trace.more.count,", "several(trace.more.count + 1,", "caption 6: one later request too many"),
          ("'more request comes', 'more requests come'", "'more requests come', 'more requests come'", "caption 6: one later request is said in the plural")])
B6b = "    trace.more.shipped} s as shipped and ${trace.more.rule} s with the rule${trace.more.rule === job.rule - job.at ? ': what comes after its due time cannot hold it up' : ''}.`);"
each(B6b, [("trace.more.shipped} s as shipped and ${trace.more.rule} s", "trace.more.rule} s as shipped and ${trace.more.shipped} s", "caption 6: the later waits of the two ways are swapped"), ("trace.more.rule === job.rule - job.at ? ", "trace.more.rule !== job.rule - job.at ? ", "caption 6: the bound is claimed where it does not hold"),
           ("${trace.more.rule === job.rule - job.at ? ': what comes after its due time cannot hold it up' : ''}", ": what comes after its due time cannot hold it up", "caption 6: the bound is claimed whatever the later wait is"),
           ("${trace.more.rule === job.rule - job.at ? ': what comes after its due time cannot hold it up' : ''}", "", "caption 6: the bound is never said"), ("trace.more.rule === job.rule - job.at", "trace.more.rule === job.shipped - job.at", "caption 6: the later wait is held against the shipped one")])
B7 = "  push('practice', `Practice variation: a request can carry a patience of its own. As shipped it is not looked at: ${ownSaid(trace, 'shipped')}. When it counts in place of the patience of the kind, ${ownSaid(trace, 'answer')}.`);"
each(B7, [("${ownSaid(trace, 'shipped')}. When", "${ownSaid(trace, 'answer')}. When", "caption 7: the waits of the answer are said for what ships"), ("the kind, ${ownSaid(trace, 'answer')}", "the kind, ${ownSaid(trace, 'shipped')}", "caption 7: the shipped waits are said for the answer"),
          ("As shipped it is not looked at", "As shipped it is looked at", "caption 7: the practice file is said to look at it as shipped")])
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "pace: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "pace: no marker at the start")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "pace: a gap between the beats")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part can be less than not there")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part can be more than all there")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) * duration);", "scene: a ramp is multiplied by its length")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: a ramp begins with its beat")
LANES = "export const LANES = { head: 72, first: 84, pitch: 16, id: 28, kind: 56, due: 108, axis: 150, second: 28, high: 6, thin: 2, old: 772, fresh: 850, lines: [262, 280, 298] };"
each(LANES, [("head: 72", "head: 74", "places: the heads are lower"), ("first: 84", "first: 86", "places: the first lane is lower"), ("pitch: 16", "pitch: 15", "places: the lanes are closer"), (" id: 28", " id: 30", "places: the ids begin further right"), ("kind: 56", "kind: 58", "places: the kinds begin further right"),
             ("due: 108", "due: 106", "places: the due times begin further left"), ("axis: 150", "axis: 152", "places: the axis begins further right"), ("second: 28", "second: 27", "places: a second is narrower"), ("high: 6", "high: 5", "places: a bar is lower"), ("thin: 2", "thin: 3", "places: a line is thicker"),
             ("old: 772", "old: 774", "places: the shipped waits are further right"), ("fresh: 850", "fresh: 848", "places: the waits of the rule are further left"), ("lines: [262, 280, 298]", "lines: [264, 280, 298]", "places: the first line is lower"),
             ("lines: [262, 280, 298]", "lines: [262, 282, 298]", "places: the second line is lower"), ("lines: [262, 280, 298]", "lines: [262, 280, 296]", "places: the third line is higher")])
add("export const TICKS = [0, 5, 10, 15, 20];", "export const TICKS = [0, 5, 10, 15];", "places: the axis has no line at second 20")
add("export const TICKS = [0, 5, 10, 15, 20];", "export const TICKS = [0, 4, 10, 15, 20];", "places: a line of the axis stands at second 4")
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "places: the lines of text begin further right")
add("export const xOf = (second) => LANES.axis + LANES.second * second;", "export const xOf = (second) => LANES.axis + LANES.second * (second + 1);", "places: every second stands one second further right")
add("export const yOf = (lane) => LANES.first + LANES.pitch * lane;", "export const yOf = (lane) => LANES.first + LANES.pitch * (lane + 1);", "places: the lanes begin one lane lower")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not set to the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not set to the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat is still on at the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: at the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time of a beat is counted from the start of the figure")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the figure is never finished")
STATE = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STATE, [("beatIndex > indexOf_(kind) ? 1", "beatIndex > indexOf_(kind) ? 0", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0", "ramp(local, from, duration) : 1", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, from, duration * 2)", "scene: every part comes at half the pace")])
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: every beat has the first caption")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was asked")
F1 = "    lanes: Math.ceil(state('come', 0.4, 2.4) * trace.requests.length),"
each(F1, [("Math.ceil(", "Math.floor(", "scene: a lane comes when its time is over"), ("0.4, 2.4", "0.5, 2.4", "scene: the lanes begin later"), ("0.4, 2.4", "0.4, 2.0", "scene: the lanes come faster"), ("'come'", "'shipped'", "scene: the lanes come a beat late"),
          ("* trace.requests.length", "* (trace.requests.length - 1)", "scene: the last lane never comes")])
F2 = "    clockOld: state('shipped', 0.45, 3.0) * trace.end,"
each(F2, [("0.45, 3.0", "0.55, 3.0", "scene: the shipped clock starts later"), ("0.45, 3.0", "0.45, 2.6", "scene: the shipped clock runs faster"), ("'shipped'", "'starved'", "scene: the shipped clock runs a beat late"), ("* trace.end", "* ROOM.end", "scene: the shipped clock runs to second 22 whatever the work"),
          ("* trace.end", "* (trace.end - 1)", "scene: the shipped clock stops a second early")])
F3 = "    oldWhy: state('starved', 0.6, 0.5),"
each(F3, [("0.6, 0.5", "0.8, 0.5", "scene: the line of the shipped waits comes later"), ("0.6, 0.5", "0.6, 0.9", "scene: the line of the shipped waits fades in more slowly"), ("state('starved', 0.6, 0.5)", "state('shipped', 0.6, 0.5)", "scene: the line of the shipped waits comes a beat early")])
F4 = "    oldLine: state('starved', 2.6, 0.5),"
each(F4, [("2.6, 0.5", "2.8, 0.5", "scene: the result as shipped comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result as shipped fades in more slowly"), ("state('starved', 2.6, 0.5)", "state('due', 2.6, 0.5)", "scene: the result as shipped comes a beat late")])
F5 = "    dues: Math.ceil(state('due', 0.4, 2.4) * trace.requests.length),"
each(F5, [("Math.ceil(", "Math.floor(", "scene: a due time comes when its time is over"), ("0.4, 2.4", "0.5, 2.4", "scene: the due times begin later"), ("0.4, 2.4", "0.4, 2.0", "scene: the due times come faster"), ("'due'", "'rule'", "scene: the due times come a beat late"),
          ("* trace.requests.length", "* (trace.requests.length - 1)", "scene: the last due time never comes")])
F6 = "    clockNew: state('rule', 0.45, 3.0) * trace.end,"
each(F6, [("0.45, 3.0", "0.55, 3.0", "scene: the clock of the rule starts later"), ("0.45, 3.0", "0.45, 2.6", "scene: the clock of the rule runs faster"), ("'rule'", "'due'", "scene: the clock of the rule runs a beat early"), ("* trace.end", "* ROOM.end", "scene: the clock of the rule runs to second 22 whatever the work"),
          ("* trace.end", "* (trace.end + 1)", "scene: the clock of the rule runs a second too far")])
F7 = "    newWhy: state('later', 0.4, 0.5),"
each(F7, [("0.4, 0.5", "0.6, 0.5", "scene: the line of the waits with the rule comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the line of the waits with the rule fades in more slowly"), ("state('later', 0.4, 0.5)", "state('rule', 0.4, 0.5)", "scene: the line of the waits with the rule comes a beat early")])
F8 = "    later: state('later', 1.6, 0.5),"
each(F8, [("1.6, 0.5", "1.8, 0.5", "scene: the line of the later requests comes later"), ("1.6, 0.5", "1.6, 0.9", "scene: the line of the later requests fades in more slowly"), ("state('later', 1.6, 0.5)", "state('practice', 1.6, 0.5)", "scene: the line of the later requests comes a beat late")])
F9 = "    newLine: state('later', 3.0, 0.5),"
each(F9, [("3.0, 0.5", "3.2, 0.5", "scene: the result of the rule comes later"), ("3.0, 0.5", "3.0, 0.9", "scene: the result of the rule fades in more slowly"), ("state('later', 3.0, 0.5)", "state('rule', 3.0, 0.5)", "scene: the result of the rule comes a beat early")])
F10 = "    practice: state('practice', 0.4, 0.5),"
each(F10, [("0.4, 0.5", "0.6, 0.5", "scene: the practice variation comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the practice variation fades in more slowly"), ("state('practice', 0.4, 0.5)", "state('later', 0.4, 0.5)", "scene: the practice variation comes a beat early")])
F11 = "    practiceLine: state('practice', 2.6, 0.5),"
each(F11, [("2.6, 0.5", "2.8, 0.5", "scene: the result of the practice variation comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result of the practice variation fades in more slowly"), ("state('practice', 2.6, 0.5)", "state('later', 2.6, 0.5)", "scene: the result of the practice variation comes a beat early")])

# ---------------------------------------------------------------- the drawing
INKS = "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';"
each(INKS, [("BG = '#0d1119'", "BG = '#0d1118'", "colors: another ground"), ("INK = '#e9edf6'", "INK = '#e9edf7'", "colors: another white"), ("DIM = '#9aa5bd'", "DIM = '#9aa5be'", "colors: another grey"), ("TRACK = '#33405c'", "TRACK = '#33405d'", "colors: another line of the axis")])
COLORS = "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';"
each(COLORS, [("GREEN = '#62d98a'", "GREEN = '#62d98b'", "colors: another green"), ("AMBER = '#f0b94b'", "AMBER = '#f0b94c'", "colors: another amber"), ("RED = '#e2606c'", "RED = '#e2606d'", "colors: another red")])
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "drawing: another font")
LABEL = "function label_(ctx, text, x, y, color = DIM, size = 10.5) {"
each(LABEL, [("color = DIM", "color = INK", "drawing: a text is white when no color is given"), ("size = 10.5", "size = 11", "drawing: the texts are larger")])
add("  ctx.textAlign = 'left';", "  ctx.textAlign = 'center';", "drawing: the texts are centered")
add("  ctx.font = `${size}px ${MONO}`;", "  ctx.font = `${size}pt ${MONO}`;", "drawing: the size of a text is in points")
add("  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y + 1);", "drawing: every text is one lower")
add("export function drawScene(ctx, scene) {\n  ctx.globalAlpha = 1;", "export function drawScene(ctx, scene) {", "drawing: a context that comes in faint stays faint")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H - 1);", "drawing: the last line of the canvas is not cleared")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = INK;\n  ctx.fillRect(0, 0, W, H);", "drawing: the canvas is cleared to white")
add("  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'middle';", "drawing: the texts hang from their middle")
add("    if (alpha <= 0) return;", "    if (alpha < 0) return;", "drawing: a part that is not there is drawn with no strength")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);", "drawing: the strength is not set back after a part that fades in")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "drawing: a part that fades in is drawn in full at once")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide); };", "drawing: a bar stands on its end")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillRect(x, y, wide, high); };", "drawing: a bar has the color of what was drawn before it")
add("  const top = LANES.head + 4;", "  const top = LANES.head + 6;", "axis: its lines begin lower")
add("  const tall = yOf(trace.requests.length) - top;", "  const tall = yOf(scene.lanes) - top;", "axis: its lines are as long as the lanes that have come")
add("  const tall = yOf(trace.requests.length) - top;", "  const tall = yOf(trace.requests.length) - top - 4;", "axis: its lines end above the last lane")
HEADING = "  label_(ctx, `as shipped ${job.id} waits ${job.shipped - job.at} s; served by due time it waits ${job.rule - job.at} s`, X_NOTE, 30, INK, 13);"
each(HEADING, [("waits ${job.shipped - job.at} s;", "waits ${job.rule - job.at} s;", "heading: the wait with the rule is said as the shipped one"), ("it waits ${job.rule - job.at} s", "it waits ${job.shipped - job.at} s", "heading: the shipped wait is said for the rule"),
               ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 12", "heading: a smaller heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 32, INK, 13", "heading: a lower heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, DIM, 13", "heading: a grey heading"), ("served by due time", "by due time", "heading: other words"),
               ("${job.shipped - job.at} s;", "${job.shipped} s;", "heading: the start is said as the wait")])
SECOND = "  label_(ctx, 'one slot; a request is due at the second it comes plus the patience of its kind, and the earliest due time goes next', X_NOTE, 50, DIM);"
each(SECOND, [("X_NOTE, 50, DIM", "X_NOTE, 52, DIM", "heading: the second line is lower"), ("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "heading: the second line is white"), ("the earliest due time goes next", "the earliest goes next", "heading: other words in the second line")])
H1 = "  label_(ctx, 'request', LANES.id, LANES.head);"
each(H1, [("'request'", "'requests'", "heads: the first head in the plural"), ("LANES.id, LANES.head", "LANES.kind, LANES.head", "heads: the first head stands over the kinds"), ("LANES.head);", "LANES.head, INK);", "heads: the first head is white")])
H2 = "  if (scene.dues > 0) label_(ctx, 'due', LANES.due, LANES.head, GREEN);"
each(H2, [("if (scene.dues > 0) ", "", "heads: the head of the due times is there from the start"), ("scene.dues > 0", "scene.dues > 1", "heads: the head of the due times comes with the second one"), ("LANES.head, GREEN", "LANES.head, RED", "heads: the head of the due times is red"),
          ("'due'", "'due at'", "heads: the head of the due times is longer"), ("LANES.due, LANES.head", "LANES.due + 2, LANES.head", "heads: the head of the due times is two to the right")])
T1 = "    bar(xOf(second), top, 1, tall, TRACK);"
each(T1, [("top, 1, tall", "top, 2, tall", "axis: its lines are thicker"), ("tall, TRACK", "tall, DIM", "axis: its lines are grey"), ("xOf(second), top", "xOf(second) + 1, top", "axis: its lines stand one to the right")])
T2 = "    label_(ctx, `${second} s`, xOf(second) + 3, LANES.head);"
each(T2, [("`${second} s`", "`${second}`", "axis: its seconds have no unit"), ("xOf(second) + 3", "xOf(second) + 5", "axis: its seconds stand further right"), ("LANES.head);", "LANES.head, INK);", "axis: its seconds are white")])
H3 = "  if (scene.clockOld > 0) label_(ctx, 'as shipped', LANES.old, LANES.head, RED);"
each(H3, [("if (scene.clockOld > 0) ", "", "heads: the head of the shipped waits is there from the start"), ("LANES.head, RED", "LANES.head, GREEN", "heads: the head of the shipped waits is green"), ("'as shipped'", "'shipped'", "heads: the head of the shipped waits is shorter"),
          ("LANES.old, LANES.head", "LANES.fresh, LANES.head", "heads: the head of the shipped waits stands over those of the rule")])
H4 = "  if (scene.clockNew > 0) label_(ctx, 'rule', LANES.fresh, LANES.head, GREEN);"
each(H4, [("if (scene.clockNew > 0) ", "", "heads: the head of the waits with the rule is there from the start"), ("scene.clockNew > 0", "scene.clockOld > 0", "heads: the head of the waits with the rule comes with the shipped clock"), ("LANES.head, GREEN", "LANES.head, RED", "heads: the head of the waits with the rule is red"),
          ("'rule'", "'the rule'", "heads: the head of the waits with the rule is longer")])
add("  trace.requests.slice(0, scene.lanes).forEach((row, lane) => {", "  trace.requests.forEach((row, lane) => {", "lanes: every lane is there from the start")
L1 = "    label_(ctx, row.id, LANES.id, y + 10, INK);"
each(L1, [("y + 10, INK", "y + 10, DIM", "lanes: the ids are grey"), ("LANES.id, y + 10", "LANES.id, y + 12", "lanes: the ids are lower"), ("row.id", "row.kind", "lanes: the kind stands where the id belongs")])
L2 = "    label_(ctx, row.kind, LANES.kind, y + 10);"
each(L2, [("y + 10);", "y + 10, INK);", "lanes: the kinds are white"), ("LANES.kind, y + 10", "LANES.kind, y + 11", "lanes: the kinds are lower"), ("row.kind", "row.id", "lanes: the id stands where the kind belongs")])
L3 = "    bar(xOf(row.at) - 2, y, 2, 13, INK);"
each(L3, [("xOf(row.at) - 2", "xOf(row.at)", "lanes: the mark begins where the request comes"), ("y, 2, 13", "y, 3, 13", "lanes: the mark is wider"), ("2, 13, INK", "2, 12, INK", "lanes: the mark is shorter"), ("13, INK", "13, DIM", "lanes: the mark is grey"),
          ("xOf(row.at) - 2, y,", "xOf(row.at) - 2, y + 1,", "lanes: the mark is one lower"), ("xOf(row.at)", "xOf(row.due)", "lanes: the mark stands at the due time")])
add("    if (lane < scene.dues) {", "    if (lane <= scene.dues) {", "lanes: a due time comes one lane early")
L4 = "      label_(ctx, String(row.due), LANES.due, y + 10, GREEN);"
each(L4, [("String(row.due)", "String(row.at)", "lanes: the arrival is written as the due time"), ("y + 10, GREEN", "y + 10, RED", "lanes: the due times are red"), ("LANES.due, y + 10", "LANES.due, y + 12", "lanes: the due times are lower"), ("String(row.due)", "`${row.due} s`", "lanes: a due time has a unit")])
L5 = "      if (row.due <= ROOM.end) bar(xOf(row.due), y + 7, 2, LANES.high, GREEN);"
each(L5, [("if (row.due <= ROOM.end) ", "", "lanes: a due time after the axis has a mark outside it"), ("row.due <= ROOM.end", "row.due < ROOM.end", "lanes: a due time at the end of the axis has no mark"), ("xOf(row.due), y + 7", "xOf(row.due) - 2, y + 7", "lanes: the mark of a due time ends at it"),
          ("y + 7, 2, LANES.high", "y + 7, 3, LANES.high", "lanes: the mark of a due time is wider"), ("y + 7, 2,", "y + 8, 2,", "lanes: the mark of a due time is lower"), ("LANES.high, GREEN", "LANES.high, RED", "lanes: the mark of a due time is red"),
          ("xOf(row.due)", "xOf(row.rule)", "lanes: the mark of a due time stands where the request starts")])
WAYS = "    [[scene.clockOld, row.shipped, y, RED, LANES.old], [scene.clockNew, row.rule, y + 7, GREEN, LANES.fresh]].forEach(([clock, start, high, color, x]) => {"
each(WAYS, [("[scene.clockOld, row.shipped, y, RED, LANES.old]", "[scene.clockOld, row.rule, y, RED, LANES.old]", "lanes: the starts of the rule are drawn as shipped"), ("[scene.clockNew, row.rule, y + 7, GREEN, LANES.fresh]", "[scene.clockNew, row.shipped, y + 7, GREEN, LANES.fresh]", "lanes: the shipped starts are drawn for the rule"),
            ("row.rule, y + 7, GREEN", "row.rule, y + 8, GREEN", "lanes: the green parts are one lower"), ("row.shipped, y, RED", "row.shipped, y + 1, RED", "lanes: the red parts are one lower"), ("y, RED, LANES.old", "y, GREEN, LANES.old", "lanes: the shipped parts are green"),
            ("y + 7, GREEN, LANES.fresh", "y + 7, RED, LANES.fresh", "lanes: the parts of the rule are red"), ("[scene.clockOld, row.shipped", "[scene.clockNew, row.shipped", "lanes: the shipped parts follow the clock of the rule"),
            ("[scene.clockNew, row.rule", "[scene.clockOld, row.rule", "lanes: the parts of the rule follow the shipped clock"), ("RED, LANES.old]", "RED, LANES.fresh]", "lanes: the shipped waits stand in the column of the rule")])
W1 = "      if (clock > row.at && start > row.at) bar(xOf(row.at), high + 2, (Math.min(start, clock) - row.at) * LANES.second, LANES.thin, color);"
each(W1, [("clock > row.at && ", "", "lanes: a line runs back before the clock has come to the arrival"), (" && start > row.at", "", "lanes: a request that does not wait has a line of no length"), ("(Math.min(start, clock) - row.at)", "(clock - row.at)", "lanes: the line runs on while the request has the slot"),
          ("(Math.min(start, clock) - row.at)", "(start - row.at)", "lanes: the line is full at once"), ("high + 2,", "high + 3,", "lanes: the line is one lower"), ("xOf(row.at), high + 2", "xOf(row.at) + 2, high + 2", "lanes: the line begins after the arrival"), ("clock > row.at", "clock >= row.at", "lanes: a line of no length at the moment of the arrival")])
W2 = "      if (clock > start) {"
each(W2, [("clock > start", "clock >= start", "lanes: a bar of no length before the clock runs"), ("clock > start", "clock > start + 1", "lanes: a bar comes a second late")])
W3 = "        bar(xOf(start), high, (Math.min(start + row.work, clock) - start) * LANES.second, LANES.high, color);"
each(W3, [("(Math.min(start + row.work, clock) - start)", "row.work", "lanes: a bar is full at once"), ("(Math.min(start + row.work, clock) - start)", "(clock - start)", "lanes: a bar runs on after the request is done"), ("xOf(start), high,", "xOf(start) + 1, high,", "lanes: a bar begins one to the right"),
          ("LANES.high, color", "LANES.high, TRACK", "lanes: the bars have the color of the axis"), ("xOf(start), high,", "xOf(row.at), high,", "lanes: a bar begins where the request comes")])
W4 = "        label_(ctx, `${start - row.at} s`, x, y + 10, color);"
each(W4, [("`${start - row.at} s`", "`${start} s`", "lanes: the start is written as the wait"), ("`${start - row.at} s`", "`${start - row.at}`", "lanes: a wait has no unit"), ("x, y + 10, color", "x, y + 12, color", "lanes: the waits are lower"), ("x, y + 10, color", "x, y + 10, INK", "lanes: the waits are white"),
          ("x, y + 10, color", "x + 2, y + 10, color", "lanes: the waits are two to the right")])
HAND = "    if (clock > 0 && clock < trace.end) bar(xOf(clock), top, 1, tall, color);"
each(HAND, [("clock > 0 && ", "", "hand: a clock that has not started has its hand at second 0"), (" && clock < trace.end", "", "hand: a clock that is done keeps its hand"), ("top, 1, tall", "top, 2, tall", "hand: the hand is thicker"), ("tall, color", "tall, INK", "hand: the hand is white"),
            ("xOf(clock), top", "xOf(clock) - 1, top", "hand: the hand stands one to the left"), ("clock < trace.end", "clock < trace.end - 1", "hand: the hand goes a second before the end")])
add("  [[scene.clockOld, RED], [scene.clockNew, GREEN]].forEach(([clock, color]) => {", "  [[scene.clockOld, GREEN], [scene.clockNew, RED]].forEach(([clock, color]) => {", "hand: the two hands have each other's color")
S1 = "  say(scene.oldWhy, `as shipped the longest waits are ${waitsSaid(trace, 'shipped')}: the kind alone decides who is next`, X_NOTE, LANES.lines[0], RED);"
each(S1, [("say(scene.oldWhy,", "say(scene.oldLine,", "lines: the line of the shipped waits comes with its result"), ("${waitsSaid(trace, 'shipped')}", "${waitsSaid(trace, 'rule')}", "lines: the waits of the rule stand in the shipped line"), ("LANES.lines[0], RED", "LANES.lines[1], RED", "lines: the shipped line stands on the second line"),
          ("LANES.lines[0], RED", "LANES.lines[0], GREEN", "lines: the shipped line is green"), ("the kind alone decides who is next", "the kind decides who is next", "lines: other words in the shipped line")])
S2 = "  say(scene.newWhy, `with the rule they are ${waitsSaid(trace, 'rule')}: a later request goes first only inside the patience`, X_NOTE, LANES.lines[1], GREEN);"
each(S2, [("say(scene.newWhy,", "say(scene.newLine,", "lines: the line of the rule comes with its result"), ("${waitsSaid(trace, 'rule')}", "${waitsSaid(trace, 'shipped')}", "lines: the shipped waits stand in the line of the rule"), ("LANES.lines[1], GREEN", "LANES.lines[2], GREEN", "lines: the line of the rule stands on the third line"),
          ("LANES.lines[1], GREEN", "LANES.lines[1], RED", "lines: the line of the rule is red"), ("only inside the patience", "inside the patience", "lines: other words in the line of the rule")])
S3 = "  say(scene.later, `${several(trace.more.count, 'more request comes', 'more requests come')} later: as shipped ${job.id} then waits ${trace.more.shipped} s, and with the rule ${trace.more.rule} s`, X_NOTE, LANES.lines[2], DIM);"
each(S3, [("say(scene.later,", "say(scene.newLine,", "lines: the line of the later requests comes with the result"), ("then waits ${trace.more.shipped} s, and with the rule ${trace.more.rule} s", "then waits ${trace.more.rule} s, and with the rule ${trace.more.shipped} s", "lines: the later waits are swapped"),
          ("LANES.lines[2], DIM", "LANES.lines[2], INK", "lines: the line of the later requests is white"), ("X_NOTE, LANES.lines[2]", "X_NOTE + 2, LANES.lines[2]", "lines: the third line is two to the right"), ("several(trace.more.count,", "several(trace.requests.length,", "lines: the requests of the lesson are counted as later ones"),
          ("'more request comes', 'more requests come'", "'more requests come', 'more requests come'", "lines: one later request is said in the plural"), ("as shipped ${job.id} then", "as shipped ${trace.requests[0].id} then", "lines: the first request is named in the line of the later requests")])
A1 = "  say(scene.practice, `practice: ${joined(trace.practice.map((row) => `${row.id} has a patience of its own of ${row.patience} s`))}`, X_NOTE, 342, AMBER);"
each(A1, [("say(scene.practice, `practice: ${joined(trace.practice.map(", "say(scene.practiceLine, `practice: ${joined(trace.practice.map(", "practice: the first line comes with the result"), ("${row.patience} s`", "${row.answer} s`", "practice: the wait is said as the patience"),
          ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green"), ("has a patience of its own of", "has a patience of", "practice: other words in the first line")])
A2 = "  say(scene.practice, `practice: as shipped ${ownSaid(trace, 'shipped')}; with the answer ${ownSaid(trace, 'answer')}`, X_NOTE, 364, AMBER);"
each(A2, [("say(scene.practice, `practice: as shipped", "say(scene.practiceLine, `practice: as shipped", "practice: the second line comes with the result"), ("as shipped ${ownSaid(trace, 'shipped')}", "as shipped ${ownSaid(trace, 'answer')}", "practice: the waits of the answer are said for what ships"),
          ("with the answer ${ownSaid(trace, 'answer')}", "with the answer ${ownSaid(trace, 'shipped')}", "practice: the shipped waits are said for the answer"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"), ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red")])
R1 = "  say(scene.oldLine, 'as shipped: the level of the kind is the key, and a wait has no end while requests of kinds before it keep coming', X_NOTE, 386, RED);"
each(R1, [("say(scene.oldLine,", "say(scene.oldWhy,", "results: the result as shipped comes with its line"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result is lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green"),
          ("a wait has no end while", "a wait has no end when", "results: other words in the first result")])
R2 = "  say(scene.newLine, 'with the rule: the due time is the key, the second a request comes plus the patience of its kind', X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newLine,", "say(scene.newWhy,", "results: the result of the rule comes with its line"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result is lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red"),
          ("the due time is the key, the second", "the due time is the key: the second", "results: other words in the second result")])
R3 = "  say(scene.practiceLine, 'practice: a patience on the request counts in place of the patience of its kind', X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceLine,", "say(scene.practice,", "results: the result of the practice variation comes with its lines"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the third result is lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the third result is green"),
          ("counts in place of the patience of its kind", "counts before the patience of its kind", "results: other words in the third result")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the first mark is green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 447, 18, 2, RED);", "key: the first mark is lower")
add("  label_(ctx, 'as shipped: by the kind', 55, 451);", "  label_(ctx, 'as shipped', 55, 451);", "key: the first label is shorter")
add("  label_(ctx, 'as shipped: by the kind', 55, 451);", "  label_(ctx, 'as shipped: by the kind', 57, 451);", "key: the first label is further right")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, AMBER);", "key: the second mark is amber")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 20, 2, GREEN);", "key: the second mark is longer")
add("  label_(ctx, 'the rule: by the due time', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: the second label is shorter")
add("  label_(ctx, 'the rule: by the due time', 355, 451);", "  label_(ctx, 'the rule: by the due time', 355, 452);", "key: the second label is lower")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, RED);", "key: the third mark is red")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(776, 446, 18, 2, AMBER);", "key: the third mark is further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice variation', 803, 451);", "key: the third label is longer")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: the third label is amber")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
