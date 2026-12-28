"""Deliberate errors for the model of the figure of lesson 170: each is one change of the text of
cacheKeyModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
FD = "export const FIELDS = ['tenant', 'model', 'system', 'params', 'prompt'];"
each(FD, [("'tenant', ", "", "fields: the tenant is not a field of the key"), ("'model', ", "", "fields: the model is not a field of the key"), ("'system', ", "", "fields: the system prompt is not a field of the key"), ("'params', ", "", "fields: the params are not a field of the key"),
          (", 'prompt'", "", "fields: the prompt is not a field of the key"), ("['tenant', ", "['id', 'tenant', ", "fields: the id is a field of the key")])
W1 = "  if (Array.isArray(value)) return `[${value.map(written).join(',')}]`;"
each(W1, [("value.map(written).join(',')", "value.map(written).join(', ')", "written: a list has blanks"), ("value.map(written)", "[...value].sort().map(written)", "written: a list is sorted"), ("return `[${", "return `(${", "written: a list starts with a round bracket"),
          ("value.map(written)", "value.map((item) => JSON.stringify(item))", "written: a dictionary inside a list keeps the order of its names")])
W2 = "  if (value !== null && typeof value === 'object') return `{${Object.keys(value).sort().map((name) => `${JSON.stringify(name)}:${written(value[name])}`).join(',')}}`;"
each(W2, [("Object.keys(value).sort()", "Object.keys(value)", "written: the names keep their order"), ("Object.keys(value).sort()", "Object.keys(value).sort().reverse()", "written: the names are sorted from the last on"), ("}:${written(", "}: ${written(", "written: a blank after a name"),
          ("`).join(',')}}`", "`).join(', ')}}`", "written: a blank between two fields"), ("${JSON.stringify(name)}:", "${name}:", "written: a name has no marks"), ("written(value[name])", "JSON.stringify(value[name])", "written: a dictionary inside another keeps the order of its names"),
          ("value !== null && ", "", "written: nothing is written as a dictionary")])
each("  return JSON.stringify(value);", [("JSON.stringify(value)", "String(value)", "written: a text has no marks")])
FL = "const field = (holder, name) => { if (!(name in holder)) throw named('KeyError', `'${name}'`); return holder[name]; };"
each(FL, [("if (!(name in holder)) throw named('KeyError', `'${name}'`); ", "", "field: a field that is not there is left empty"), ("named('KeyError',", "named('ValueError',", "field: another error"), ("`'${name}'`", "`${name}`", "field: the message names the field without marks"),
          ("return holder[name]", "return name", "field: the name of the field is given")])
each("export const byPrompt = (request) => field(request, 'prompt');", [("field(request, 'prompt')", "field(request, 'prompt').toLowerCase()", "by prompt: small letters"), ("field(request, 'prompt')", "field(request, 'tenant')", "by prompt: the tenant is the key")])
each("  for (const name of FIELDS) kept[name] = field(request, name);", [("of FIELDS)", "of FIELDS.slice(1))", "by all: the first field is left out"), ("of FIELDS)", "of Object.keys(request))", "by all: every field of the request is in the key"),
                                                                      ("kept[name] = field(request, name)", "kept[name] = request[name]", "by all: a field that is not there is not refused")])
each("  return written(kept);", [("written(kept)", "JSON.stringify(kept)", "by all: the text keeps the order of the names inside the params"), ("written(kept)", "written(kept).length", "by all: the length of the text is the key")])
MF = "export const madeFor = (request) => `${request.tenant} ${request.model} ${request.system} ${field(request.params, 'max_tokens')}`;"
each(MF, [("${request.tenant} ${request.model}", "${request.model} ${request.tenant}", "made for: the model stands first"), (" ${field(request.params, 'max_tokens')}", "", "made for: the limit is not told"), ("field(request.params, 'max_tokens')", "request.params.max_tokens", "made for: no limit is not refused"),
          ("${request.system} ", "", "made for: the system prompt is not told"), ("${request.tenant} ", "", "made for: the tenant is not told")])
each("    if (cache.has(name)) return [true, cache.get(name)];\n    cache.set(name, madeFor(request));", [("if (cache.has(name))", "if (!cache.has(name))", "serve: the cache is asked the wrong way round"), ("return [true, cache.get(name)]", "return [true, madeFor(request)]", "serve: an answer from the cache is told as made for the request"),
                                                                                                      ("return [true, cache.get(name)]", "return [false, cache.get(name)]", "serve: the cache is told as a call"), ("cache.set(name, madeFor(request));", "", "serve: nothing is kept")])
each("    return [false, cache.get(name)];", [("[false, cache.get(name)]", "[true, cache.get(name)]", "serve: a call is told as the cache")])
add("    const name = key(request);\n    if (cache.has(name)) return [true, cache.get(name)];", "    const name = key(requests[0]);\n    if (cache.has(name)) return [true, cache.get(name)];", "serve: every request has the key of the first")
add("    const name = key(request);\n    if (cache.has(name)) return [true, cache.get(name)];", "    const name = byPrompt(request);\n    if (cache.has(name)) return [true, cache.get(name)];", "serve: the key that was handed in is not used")
TD = "export const told = (request, [cached, settings]) => (!cached ? 'call' : (settings === madeFor(request) ? 'cache' : `cache: ${settings}`));"
each(TD, [("!cached ? 'call'", "cached ? 'call'", "told: the cache is told as a call"), ("'call' :", "'model' :", "told: another word for a call"), ("settings === madeFor(request)", "settings !== madeFor(request)", "told: the settings are named when they are those of the request"),
          ("? 'cache' :", "? 'cached' :", "told: another word for the cache"), ("`cache: ${settings}`", "`cache: ${madeFor(request)}`", "told: the settings of the request are named"), ("[cached, settings]", "[settings, cached]", "told: the two parts of a pair are swapped")])
CT1 = "  if (requests.length !== served.length) throw named('ValueError', 'the requests and their answers are not as many');"
each(CT1, [("if (requests.length !== served.length) throw named('ValueError', 'the requests and their answers are not as many');", "", "counted: lists of unequal length pass"), ("named('ValueError',", "named('TypeError',", "counted: another error")])
each("  const hits = served.filter((pair) => pair[0]).length;", [("(pair) => pair[0]", "(pair) => !pair[0]", "counted: the calls are counted"), ("pair[0]).length", "pair[0]).length + 1", "counted: one answer from the cache too many")])
CT3 = "  return [hits, served.filter((pair, place) => pair[0] && pair[1] !== madeFor(requests[place])).length];"
each(CT3, [("pair[1] !== madeFor(requests[place])", "pair[1] === madeFor(requests[place])", "counted: the right answers are counted as the others"), ("pair[0] && pair[1] !==", "pair[1] !==", "counted: a call can be an answer for other settings"),
           ("return [hits, served", "return [served.length - hits, served", "counted: the calls stand for the answers from the cache"), ("madeFor(requests[place])", "madeFor(requests[0])", "counted: every answer is held against the first request")])
CA = "export const cacheable = (request, answer = true) => !answer || ('temperature' in request.params ? request.params.temperature : 0) === 0;"
each(CA, [("answer = true", "answer = false", "cacheable: as shipped by default"), ("!answer || ", "", "cacheable: as shipped the answer is there"), ("!answer ||", "answer ||", "cacheable: the two versions are swapped"), (": 0) === 0", ": 1) === 0", "cacheable: no temperature counts as one"),
          (" === 0;", " !== 0;", "cacheable: only the answers that vary are kept"), ("request.params.temperature : 0)", "request.params.temperature : 0) * 0", "cacheable: every temperature counts as zero"),
          ("'temperature' in request.params", "'temperature' in request", "cacheable: the temperature is looked for in the request itself")])
each("export function servePractice(requests, answer = true) {", [("answer = true", "answer = false", "practice: as shipped by default")])
SP1 = "    const name = cacheable(request, answer) ? byAll(request) : null;"
each(SP1, [("cacheable(request, answer) ?", "cacheable(request) ?", "practice: the version that was asked for is not listened to"), ("cacheable(request, answer) ? byAll(request) : null", "byAll(request)", "practice: every request uses the cache"),
           ("byAll(request) : null", "byPrompt(request) : null", "practice: its key is the prompt alone"), ("cacheable(request, answer) ?", "!cacheable(request, answer) ?", "practice: only the requests that vary use the cache")])
SP2 = "    if (name !== null && cache.has(name)) return [true, cache.get(name)];"
each(SP2, [("cache.has(name)) return", "!cache.has(name)) return", "practice: the cache is asked the wrong way round"), ("return [true, cache.get(name)]", "return [true, calls]", "practice: an answer from the cache is told with the last call"),
           ("return [true, cache.get(name)]", "return [false, cache.get(name)]", "practice: the cache is told as a call")])
each("    calls += 1;\n    if (name !== null) cache.set(name, calls);", [("    calls += 1;\n    if (name !== null) cache.set(name, calls);", "    if (name !== null) cache.set(name, calls);\n    calls += 1;", "practice: the call is counted after its answer is kept"),
                                                                     ("    if (name !== null) cache.set(name, calls);", "", "practice: nothing is kept"), ("calls += 1;", "calls += 2;", "practice: every call counts twice")])
each("    return [false, calls];", [("[false, calls]", "[true, calls]", "practice: a call is told as the cache")])
each("  let calls = 0;", [("let calls = 0;", "let calls = 1;", "practice: the calls are counted from two on")])

# ---------------------------------------------------------------- the room of the picture
RM = "export const ROOM = { requests: [2, 9], practice: [1, 8], id: 99, word: 5, prompt: 13, limit: 9999, heat: 2, digits: 4 };"
each(RM, [("requests: [2, 9]", "requests: [2, 10]", "room: ten requests"), ("requests: [2, 9]", "requests: [3, 9]", "room: three requests at least"), ("practice: [1, 8]", "practice: [1, 9]", "room: nine practice requests"), ("practice: [1, 8]", "practice: [2, 8]", "room: two practice requests at least"),
          ("id: 99", "id: 100", "room: an id of 100"), ("word: 5", "word: 6", "room: words of six letters"), ("prompt: 13", "prompt: 14", "room: prompts of fourteen"), ("limit: 9999", "limit: 10000", "room: a limit of ten thousand"), ("heat: 2", "heat: 3", "room: a temperature of three"),
          ("digits: 4", "digits: 5", "room: a temperature with five signs")])
IW = "const isWord = (text) => typeof text === 'string' && text.length >= 1 && text.length <= ROOM.word && [...text].every((sign) => (sign >= 'a' && sign <= 'z') || (sign >= '0' && sign <= '9'));"
each(IW, [("typeof text === 'string' && ", "", "room: what is no text is not refused as a word"), ("text.length >= 1 && ", "", "room: an empty word passes"), ("text.length <= ROOM.word && ", "", "room: a longer word passes"), ("text.length <= ROOM.word", "text.length < ROOM.word", "room: a word of the full length is refused"),
          ("(sign >= 'a' && sign <= 'z') || ", "", "room: a letter is refused in a word"), (" || (sign >= '0' && sign <= '9')", "", "room: a digit is refused in a word"), ("sign >= 'a'", "sign > 'a'", "room: the letter a is refused in a word"), ("sign <= '9'", "sign < '9'", "room: the digit 9 is refused in a word"),
          ("[...text].every(", "[...text].some(", "room: one small letter is enough for a word")])
IP = "const isPrompt = (text) => typeof text === 'string' && text.length >= 1 && text.length <= ROOM.prompt && [...text].every((sign) => (sign >= 'a' && sign <= 'z') || sign === ' ' || sign === '?');"
each(IP, [("typeof text === 'string' && ", "", "room: what is no text is not refused as a prompt"), ("text.length >= 1 && ", "", "room: an empty prompt passes"), ("text.length <= ROOM.prompt && ", "", "room: a longer prompt passes"), ("text.length <= ROOM.prompt", "text.length < ROOM.prompt", "room: a prompt of the full length is refused"),
          (" || sign === ' '", "", "room: a blank is refused in a prompt"), (" || sign === '?'", "", "room: a question mark is refused in a prompt"), ("[...text].every(", "[...text].some(", "room: one small letter is enough for a prompt")])
IPA = "const isParams = (params) => params !== null && typeof params === 'object' && Object.keys(params).every((name) => name === 'max_tokens' || name === 'temperature')"
each(IPA, [("params !== null && ", "", "room: no params are not refused by name"), (" && Object.keys(params).every((name) => name === 'max_tokens' || name === 'temperature')", "", "room: any other setting passes"),
           (" || name === 'temperature'", "", "room: a temperature is refused")])
IPB = "  && Number.isInteger(params.max_tokens) && params.max_tokens >= 1 && params.max_tokens <= ROOM.limit && (!('temperature' in params) || (typeof params.temperature === 'number' && params.temperature >= 0 && params.temperature <= ROOM.heat && String(params.temperature).length <= ROOM.digits));"
each(IPB, [("Number.isInteger(params.max_tokens) && ", "", "room: a limit with a fraction passes"), ("params.max_tokens >= 1 && ", "", "room: a limit of nothing passes"), (" && params.max_tokens <= ROOM.limit", "", "room: any limit passes"),
           ("params.max_tokens <= ROOM.limit", "params.max_tokens < ROOM.limit", "room: the largest limit is refused"), ("typeof params.temperature === 'number' && ", "", "room: a temperature that is no number passes"), ("params.temperature >= 0 && ", "", "room: a temperature under zero passes"),
           (" && params.temperature <= ROOM.heat", "", "room: any temperature passes"), (" && String(params.temperature).length <= ROOM.digits", "", "room: a temperature with many signs passes"), ("!('temperature' in params) || ", "", "room: a temperature has to be named")])
IR = "const isRequest = (request) => request !== null && Number.isInteger(request.id) && request.id >= 1 && request.id <= ROOM.id && isWord(request.tenant) && isWord(request.model) && isWord(request.system) && isPrompt(request.prompt)"
each(IR, [("request !== null && ", "", "room: no request is not refused by name"), ("Number.isInteger(request.id) && ", "", "room: an id with a fraction passes"), ("request.id >= 1 && ", "", "room: an id of nothing passes"),
          ("request.id <= ROOM.id && ", "", "room: any id passes"), ("isWord(request.tenant) && ", "", "room: any tenant passes"), ("isWord(request.model) && ", "", "room: any model passes"), ("isWord(request.system) && ", "", "room: any system prompt passes"),
          (" && isPrompt(request.prompt)", "", "room: any prompt passes"), ("isPrompt(request.prompt)", "isWord(request.prompt)", "room: a prompt has to be a word")])
each("  && isParams(request.params);", [("  && isParams(request.params);", ";", "room: any params pass")])
FT = "const fits = (requests, [least, most]) => Array.isArray(requests) && requests.length >= least && requests.length <= most && requests.every(isRequest) && new Set(requests.map((request) => request.id)).size === requests.length;"
each(FT, [("Array.isArray(requests) && ", "", "room: what is no list is not refused by name"), ("requests.length >= least && ", "", "room: too few requests pass"), ("requests.length <= most && ", "", "room: too many requests pass"), ("requests.every(isRequest) && ", "", "room: any request passes"),
          (" && new Set(requests.map((request) => request.id)).size === requests.length", "", "room: an id twice passes")])
FG = "  if (JSON.stringify(data.fields) !== JSON.stringify(FIELDS)) throw named('ValueError', `the fields ${FIELDS.join(', ')}`);"
each(FG, [("if (JSON.stringify(data.fields) !== JSON.stringify(FIELDS)) throw named('ValueError', `the fields ${FIELDS.join(', ')}`);", "", "room: other fields pass"), ("named('ValueError', `the fields", "named('KeyError', `the fields", "room: the fields are refused with another error"),
          ("`the fields ${FIELDS.join(', ')}`", "`the fields`", "room: another message about the fields"), ("JSON.stringify(data.fields) !== JSON.stringify(FIELDS)", "data.fields.length !== FIELDS.length", "room: five fields in any order pass")])
RG = "  if (!fits(data.requests, ROOM.requests) || !fits(data.practice, ROOM.practice)) {"
each(RG, [("!fits(data.requests, ROOM.requests) || ", "", "room: any requests pass"), (" || !fits(data.practice, ROOM.practice)", "", "room: any practice requests pass"), ("fits(data.practice, ROOM.practice)", "fits(data.practice, ROOM.requests)", "room: the practice variation needs two requests")])
RM1 = "    throw named('ValueError', `${ROOM.requests[0]} to ${ROOM.requests[1]} requests and ${ROOM.practice[0]} to ${ROOM.practice[1]} of the practice variation, each with an id from 1 to ${ROOM.id}, once, a tenant, a model and a system prompt of ${ROOM.word} small letters or digits at most, a prompt of ${"
each(RM1, [("named('ValueError', `${ROOM.requests[0]}", "named('TypeError', `${ROOM.requests[0]}", "room: the requests are refused with another error"), ("${ROOM.requests[0]} to ${ROOM.requests[1]} requests", "${ROOM.requests[1]} to ${ROOM.requests[0]} requests", "room: the message has its numbers swapped"),
           ("an id from 1 to ${ROOM.id}", "an id from 1 to ${ROOM.word}", "room: the message gives an id the length of a word"), ("small letters or digits at most", "letters at most", "room: the message has other words")])

# ---------------------------------------------------------------- the trace
TW = "  const ways = { shipped: serve(requests, byPrompt), rule: serve(requests, byAll) };"
each(TW, [("shipped: serve(requests, byPrompt)", "shipped: serve(requests, byAll)", "trace: as shipped the rule"), ("rule: serve(requests, byAll)", "rule: serve(requests, byPrompt)", "trace: the rule is what shipped"), ("rule: serve(requests, byAll)", "rule: serve(requests, (request) => `${request.tenant} ${request.prompt}`)", "trace: the rule has the tenant and the prompt in its key")])
each("    counts[name] = [hits, other, requests.length - hits];", [("[hits, other, requests.length - hits]", "[other, hits, requests.length - hits]", "trace: the two counts are swapped"), ("requests.length - hits]", "requests.length - other]", "trace: the calls are counted from the other answers"),
                                                                ("requests.length - hits]", "hits]", "trace: the answers from the cache are told as calls")])
TT = "  const tried = { shipped: servePractice(practice, false), answer: servePractice(practice, true) };"
each(TT, [("shipped: servePractice(practice, false)", "shipped: servePractice(practice, true)", "trace: the practice variation as shipped is the answer"), ("answer: servePractice(practice, true)", "answer: servePractice(practice, false)", "trace: the answer of the practice variation is as shipped"),
          ("servePractice(practice, true)", "servePractice(requests, true)", "trace: the practice variation runs on the requests of the lesson")])
each("  const sums = (served) => [served.filter((pair) => pair[0]).length, served.filter((pair) => !pair[0]).length];", [("[served.filter((pair) => pair[0]).length, served.filter((pair) => !pair[0]).length]", "[served.filter((pair) => !pair[0]).length, served.filter((pair) => pair[0]).length]", "trace: the two sums of the practice variation are swapped")])
TR = "  return { requests: requests.map((request, place) => ({ id: request.id, prompt: request.prompt, asked: madeFor(request), shipped: { cached: ways.shipped[place][0], settings: ways.shipped[place][1], told: told(request, ways.shipped[place]) },"
each(TR, [("asked: madeFor(request)", "asked: ways.shipped[place][1]", "trace: what is asked for is what was served"), ("cached: ways.shipped[place][0]", "cached: ways.rule[place][0]", "trace: as shipped the cache is that of the rule"), ("told: told(request, ways.shipped[place])", "told: told(request, ways.rule[place])", "trace: as shipped the telling is that of the rule"),
          ("id: request.id", "id: place + 1", "trace: the ids are the places")])
TR2 = "    rule: { cached: ways.rule[place][0], settings: ways.rule[place][1], told: told(request, ways.rule[place]) } })), counts,"
each(TR2, [("settings: ways.rule[place][1]", "settings: ways.shipped[place][1]", "trace: the settings of the rule are those as shipped"), ("told: told(request, ways.rule[place])", "told: told(request, ways.shipped[place])", "trace: the telling of the rule is that as shipped")])
TP = "    practice: { requests: practice.map((request, place) => ({ id: request.id, temperature: 'temperature' in request.params ? String(request.params.temperature) : 'none', shipped: tried.shipped[place], answer: tried.answer[place] })), shipped: sums(tried.shipped),"
each(TP, [("String(request.params.temperature) : 'none'", "String(request.params.temperature) : '0'", "trace: no temperature is told as zero"), ("shipped: tried.shipped[place], answer: tried.answer[place]", "shipped: tried.answer[place], answer: tried.shipped[place]", "trace: the two versions of the practice variation are swapped"),
          ("shipped: sums(tried.shipped)", "shipped: sums(tried.answer)", "trace: the sums as shipped are those of the answer")])

# ---------------------------------------------------------------- the timeline
D = "const DURATION = { requests: 4.2, shipped: 4.2, wrong: 4.4, key: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };"
each(D, [("requests: 4.2", "requests: 4.4", "timeline: a longer first beat"), ("shipped: 4.2", "shipped: 4.4", "timeline: a longer second beat"), ("wrong: 4.4", "wrong: 4.2", "timeline: a shorter third beat"), ("key: 4.4", "key: 4.2", "timeline: a shorter fourth beat"),
         ("rule: 4.4", "rule: 4.2", "timeline: a shorter fifth beat"), ("both: 4.2", "both: 4.4", "timeline: a longer sixth beat"), ("practice: 4.2", "practice: 4.4", "timeline: a longer last beat")])
J = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(J, [("items.length < 2", "items.length < 3", "joined: two items stand without and"), ("items.length < 2", "items.length < 1", "joined: one item stands after and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"),
         ("join(', ')", "join(' ')", "joined: no commas"), ("items.slice(0, -1)", "items.slice(0, -2)", "joined: the item before the last is left out"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last")])
each("export const NAMES = ['tenant', 'model', 'system', 'limit'];", [("'tenant', 'model'", "'model', 'tenant'", "names: the model stands first"), (", 'limit'", "", "names: the limit has no name"), ("'system'", "'system prompt'", "names: the system prompt has its long name in the column")])
DF = "export const differing = (row) => NAMES.filter((name, place) => row.asked.split(' ')[place] !== row.shipped.settings.split(' ')[place]);"
each(DF, [("row.asked.split(' ')[place] !== row.shipped.settings.split(' ')[place]", "row.asked.split(' ')[place] === row.shipped.settings.split(' ')[place]", "differing: the settings that are the same are named"),
          ("row.shipped.settings.split(' ')[place]", "row.rule.settings.split(' ')[place]", "differing: the settings of the rule are looked at")])
RS = "export const reasons = (trace) => NAMES.filter((name) => trace.requests.some((row) => differing(row).includes(name))).map((name) => `another ${name === 'system' ? 'system prompt' : name}`);"
each(RS, [("trace.requests.some(", "trace.requests.every(", "reasons: only a setting in which every request differs is named"), ("`another ${", "`the other ${", "reasons: other words"), ("name === 'system' ? 'system prompt' : name", "name", "reasons: the system prompt has its short name in the sentence")])
WM = "export const warm = (trace) => trace.practice.requests.filter((row) => Number(row.temperature) > 0).length;"
each(WM, [("Number(row.temperature) > 0", "Number(row.temperature) >= 0", "warm: a temperature of zero counts as one that varies"), ("Number(row.temperature) > 0", "Number(row.temperature) > 1", "warm: only a temperature over one varies"),
          ("Number(row.temperature) > 0", "row.temperature !== '0'", "warm: no temperature counts as one that varies")])
PUSH = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PUSH, [("start: t,", "start: t + 0.1,", "timeline: a beat starts late"), ("t += DURATION[kind];", "t += DURATION[kind] + 0.1;", "timeline: a pause between the beats")])
each("  const first = trace.requests[0];", [("trace.requests[0]", "trace.requests[1]", "caption: the second request is the first")])
add("  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.rule;\n  const why", "  const [hits, other, calls] = trace.counts.rule;\n  const [kept, wrong, made] = trace.counts.rule;\n  const why", "caption: the counts as shipped are those of the rule")
add("  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.rule;\n  const why", "  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.shipped;\n  const why", "caption: the counts of the rule are those as shipped")
add("  const size = trace.requests.length;\n  const first", "  const size = trace.practice.requests.length;\n  const first", "caption: the practice requests are counted as the requests")
CP1 = "  push('requests', `${size} requests to the gateway. Each has a prompt and asks for a tenant, a model, a version of the system prompt and a limit of the answer: request ${first.id} asks for ${first.asked}.`);"
each(CP1, [("request ${first.id} asks for ${first.asked}", "request ${first.id} asks for ${first.prompt}", "caption: the first request is told by its prompt"), ("a limit of the answer", "a length of the answer", "caption: other words in the first beat")])
CP2 = "  push('shipped', `As shipped the key of the cache is the prompt alone. ${hits} of ${size} requests are answered from the cache, and each gets what was kept for the first request with its prompt.`);"
each(CP2, [("${hits} of ${size} requests are answered", "${other} of ${size} requests are answered", "caption: the answers for other settings are told as all answers from the cache"), ("${hits} of ${size} requests are answered", "${size} of ${hits} requests are answered", "caption: the two numbers of the second beat are swapped"),
           ("the prompt alone", "the tenant alone", "caption: other words in the second beat")])
CP3 = "  push('wrong', other === 0 ? 'None of those answers was made for other settings than the request asks for.'"
each(CP3, [("other === 0 ?", "other !== 0 ?", "caption: the two sentences of the third beat are swapped"), ("other === 0 ?", "hits === 0 ?", "caption: no answer from the cache is told as none for other settings"), ("'None of those answers was made", "'No answer was made", "caption: other words when no answer is wrong")])
CP3B = "    : `${other} of those answers ${other === 1 ? 'was' : 'were'} made for other settings: for ${joined(why)}. Nothing fails, and such an answer looks like any other.`);"
each(CP3B, [("${other} of those answers", "${hits} of those answers", "caption: every answer from the cache is told as one for other settings"), ("other === 1 ? 'was' : 'were'", "other === 1 ? 'were' : 'was'", "caption: one answer were"), ("for ${joined(why)}", "for ${why.join(', ')}", "caption: the settings stand without and"),
            ("Nothing fails", "Everything fails", "caption: everything fails")])
CP4 = "  push('key', `The rule: the key is made of every field that changes the answer. The fields are written as one text with their names in sorted order, so that the same request gives the same text, and the text is hashed. Request ${first.id} gives a text of ${"
each(CP4, [("Request ${first.id} gives", "Request ${size} gives", "caption: the number of requests is told as the id"), ("in sorted order", "in any order", "caption: any order")])
each("    byAll(data.requests[0]).length} characters.`);", [("byAll(data.requests[0]).length", "byAll(data.requests[1]).length + 1", "caption: the text of the second request is counted"), ("byAll(data.requests[0]).length", "byPrompt(data.requests[0]).length", "caption: the prompt is counted as the text")])
CP5 = "  push('rule', `With the rule ${kept} of ${size} requests are answered from the cache, and ${wrong} of them with an answer made for other settings. The other ${made} are calls of the model.`);"
each(CP5, [("${kept} of ${size} requests", "${made} of ${size} requests", "caption: the calls are told as answers from the cache"), ("and ${wrong} of them", "and ${kept} of them", "caption: every answer of the rule is told as one for other settings"), ("The other ${made} are", "The other ${kept} are", "caption: the answers from the cache are told as calls")])
CP6 = "  push('both', `As shipped: ${hits} from the cache, ${other} of them made for other settings, ${calls} calls of the model. With the rule: ${kept} from the cache, ${wrong} of them made for other settings, ${made} calls. The rule costs calls, and every answer is the right one.`);"
each(CP6, [("${calls} calls of the model. With", "${made} calls of the model. With", "caption: the calls of the rule are told as shipped"), ("${made} calls. The rule", "${calls} calls. The rule", "caption: the calls as shipped are told for the rule"), ("${hits} from the cache, ${other} of them", "${other} from the cache, ${hits} of them", "caption: the two counts as shipped are swapped"),
           ("The rule costs calls", "The rule saves calls", "caption: the rule saves calls")])
CP7 = "  push('practice', `Practice variation: ${warm(trace)} of ${trace.practice.requests.length} requests ask for answers that vary, with a temperature above 0. As shipped ${trace.practice.shipped[0]} requests come from the cache; with the answer ${"
each(CP7, [("${warm(trace)} of ${trace.practice.requests.length} requests", "${trace.practice.requests.length} of ${warm(trace)} requests", "caption: the two numbers of the practice variation are swapped"), ("As shipped ${trace.practice.shipped[0]} requests", "As shipped ${trace.practice.shipped[1]} requests", "caption: the calls of the practice variation are told as the cache"),
           ("a temperature above 0", "a temperature of 0", "caption: a temperature of zero varies")])
each("    trace.practice.answer[0]}, since an answer that is meant to vary is not kept.`);", [("trace.practice.answer[0]}", "trace.practice.answer[1]}", "caption: the calls of the answer are told as the cache"), ("is not kept", "is kept", "caption: an answer that varies is kept")])
TL = "  return { beats, duration: t, markers: beats.map((beat) => beat.start) };"
each(TL, [("beats.map((beat) => beat.start)", "beats.map((beat) => beat.start + beat.duration)", "timeline: a marker at the end of every beat"), ("duration: t,", "duration: t + 1,", "timeline: a second after the last beat")])

# ---------------------------------------------------------------- the scene
each("const clamp01 = (v) => Math.max(0, Math.min(1, v));", [("Math.max(0, Math.min(1, v))", "Math.min(1, v)", "ramp: a part is less than nothing before its moment"), ("Math.max(0, Math.min(1, v))", "Math.max(0, v)", "ramp: a part is more than all of it after its moment")])
each("const ramp = (t, from, duration) => clamp01((t - from) / duration);", [("(t - from) / duration", "(t - from) * duration", "ramp: a longer fade is a faster one"), ("(t - from)", "(t + from)", "ramp: a part comes before its moment")])
each("export const X_NOTE = 28;", [("28", "30", "layout: the left edge is at 30")])
RW = "export const ROWS = { head: 72, top: 92, pitch: 24, prompt: 56, asked: 160, shipped: 330, why: 540, rule: 760, box: 6, boxLeft: 12, boxUp: 7 };"
each(RW, [("head: 72", "head: 74", "layout: the headings are lower"), ("top: 92", "top: 94", "layout: the requests are lower"), ("pitch: 24", "pitch: 25", "layout: the requests are farther apart"), ("prompt: 56", "prompt: 58", "layout: the prompts are farther right"),
          ("asked: 160", "asked: 162", "layout: what is asked for is farther right"), ("shipped: 330", "shipped: 332", "layout: the answers as shipped are farther right"), ("why: 540", "why: 542", "layout: the settings are farther right"), ("rule: 760", "rule: 762", "layout: the answers of the rule are farther right"),
          ("box: 6,", "box: 7,", "layout: a larger box"), ("boxLeft: 12", "boxLeft: 13", "layout: the box is farther left"), ("boxUp: 7", "boxUp: 8", "layout: the box is higher")])
each("export const KEY = { label: 304, text: 320 };", [("label: 304", "label: 306", "layout: the label of the key is lower"), ("text: 320", "text: 322", "layout: the text of the key is lower")])
each("export const rowY = (place) => ROWS.top + ROWS.pitch * place;", [("ROWS.top + ROWS.pitch * place", "ROWS.head + ROWS.pitch * place", "layout: the first request stands on the headings"), ("ROWS.pitch * place", "ROWS.pitch * (place + 1)", "layout: the first request stands a line lower")])
each("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", [("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.min(elapsed, timeline.duration)", "scene: a time before the start is kept"),
                                                                    ("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.max(0, elapsed)", "scene: a time after the end is kept")])
each("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", [("t < beat.start + beat.duration", "t <= beat.start + beat.duration", "scene: a beat is on until the first moment of the next"),
                                                                                           ("t < beat.start + beat.duration", "t < beat.start", "scene: a beat is on before it starts")])
each("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", [("timeline.beats.length - 1", "0", "scene: after the end the first beat is on")])
each("  const local = t - beat.start;", [("t - beat.start", "t", "scene: the time inside a beat is counted from the start of the animation")])
each("  const finished = t >= timeline.duration;", [("t >= timeline.duration", "t > timeline.duration", "scene: the end is never reached"), ("t >= timeline.duration", "t >= timeline.duration - 0.05", "scene: finished a moment early")])
each("  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);", [("b.kind === kind", "b.kind !== kind", "scene: every part belongs to the first other beat")])
ST = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(ST, [("beatIndex > indexOf_(kind) ? 1", "beatIndex > indexOf_(kind) ? 0", "scene: what has come is gone in the next beat"), ("ramp(local, from, duration) : 0)", "ramp(local, from, duration) : 1)", "scene: everything is there from the start"),
          ("beatIndex === indexOf_(kind) ? ramp(local, from, duration)", "beatIndex === indexOf_(kind) ? 1", "scene: a part is there at once in its beat")])
HEAD = "  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, text: byAll(data.requests[0]),"
each(HEAD, [("caption: beat.caption", "caption: timeline.beats[0].caption", "scene: the caption of the first beat stays"), ("beat: beat.kind", "beat: beat.caption", "scene: the beat is named by its caption"), ("{ t, beatIndex,", "{ t: elapsed, beatIndex,", "scene: the time is given as it came"),
            ("text: byAll(data.requests[0])", "text: byAll(data.requests[1])", "scene: the text of the key is that of the second request"), ("text: byAll(data.requests[0])", "text: byPrompt(data.requests[0])", "scene: the text of the key is the prompt")])
add("  const size = trace.requests.length;\n  return { t, beatIndex,", "  const size = trace.practice.requests.length;\n  return { t, beatIndex,", "scene: as many requests come as the practice variation has")
L1 = "    rows: Math.ceil(state('requests', 0.45, 2.7) * size),"
each(L1, [("0.45, 2.7)", "0.55, 2.7)", "scene: the requests come later"), ("0.45, 2.7)", "0.45, 2.4)", "scene: the requests come faster"), ("state('requests',", "state('shipped',", "scene: the requests come in the second beat"), ("Math.ceil(", "Math.floor(", "scene: a request comes when its turn is over")])
L2 = "    shipped: Math.ceil(state('shipped', 0.45, 2.7) * size),"
each(L2, [("0.45, 2.7)", "0.55, 2.7)", "scene: the answers as shipped come later"), ("0.45, 2.7)", "0.45, 2.4)", "scene: the answers as shipped come faster"), ("state('shipped',", "state('requests',", "scene: the answers as shipped come in the first beat"),
          ("Math.ceil(", "Math.floor(", "scene: an answer as shipped comes when its turn is over")])
each("    why: state('wrong', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the settings come later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the settings come slower"), ("state('wrong',", "state('shipped',", "scene: the settings come in the second beat")])
each("    oldResult: state('wrong', 1.6, 0.5),", [("1.6, 0.5)", "1.7, 0.5)", "scene: the first result comes later"), ("1.6, 0.5)", "1.6, 0.7)", "scene: the first result comes slower"), ("state('wrong',", "state('key',", "scene: the first result comes in the fourth beat")])
each("    keyLine: state('key', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the text of the key comes later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the text of the key comes slower"), ("state('key',", "state('wrong',", "scene: the text of the key comes in the third beat")])
L6 = "    ruled: Math.ceil(state('rule', 0.45, 2.7) * size),"
each(L6, [("0.45, 2.7)", "0.55, 2.7)", "scene: the answers of the rule come later"), ("0.45, 2.7)", "0.45, 2.4)", "scene: the answers of the rule come faster"), ("state('rule',", "state('key',", "scene: the answers of the rule come in the fourth beat"),
          ("Math.ceil(", "Math.floor(", "scene: an answer of the rule comes when its turn is over")])
each("    newResult: state('both', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the second result comes later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the second result comes slower"), ("state('both',", "state('rule',", "scene: the second result comes in the fifth beat")])
each("    practiceLine: state('practice', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the practice lines come later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the practice lines come slower"), ("state('practice',", "state('both',", "scene: the practice lines come in the sixth beat")])
each("    practiceResult: state('practice', 2.6, 0.5),", [("2.6, 0.5)", "2.7, 0.5)", "scene: the practice result comes later"), ("2.6, 0.5)", "2.6, 0.7)", "scene: the practice result comes slower"), ("state('practice',", "state('both',", "scene: the practice result comes in the sixth beat")])

# ---------------------------------------------------------------- the drawing
INKS = "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';"
each(INKS, [("INK = '#e9edf6'", "INK = '#e9edf7'", "colors: another ink"), ("DIM = '#9aa5bd'", "DIM = '#9aa5be'", "colors: another dim"), ("BG = '#0d1119'", "BG = '#0d111a'", "colors: another ground")])
COLS = "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';"
each(COLS, [("GREEN = '#62d98a'", "GREEN = '#62d98b'", "colors: another green"), ("AMBER = '#f0b94b'", "AMBER = '#f0b94c'", "colors: another amber"), ("RED = '#e2606c'", "RED = '#e2606d'", "colors: another red")])
each("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", [("'ui-monospace, Menlo, Consolas, monospace'", "'monospace'", "fonts: another family")])
each("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", [("color = DIM", "color = INK", "label: the default color is ink"), ("size = 10.5", "size = 11", "label: a larger default size")])
each("  ctx.font = `${size}px ${MONO}`;", [("${size}px ${MONO}", "${size}pt ${MONO}", "label: points and not pixels")])
each("  ctx.textAlign = 'left';", [("'left'", "'center'", "label: the texts are centered")])
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);\n  ctx.fillStyle = color;", "label: the color is set after the text")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillStyle = color;\n  ctx.fillText(text, y, x);", "label: the two places of a text are swapped")
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "draw: a faint context stays faint")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'alphabetic';", "  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'top';", "draw: the texts hang from their line")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'alphabetic';", "draw: the canvas is not cleared")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'alphabetic';", "  ctx.fillRect(0, 0, W, H - 1);\n  ctx.textBaseline = 'alphabetic';", "draw: the last line of the canvas is not cleared")
add("    if (alpha <= 0) return;\n", "", "fade: what has not come is drawn with nothing")
add("    if (alpha <= 0) return;\n", "    if (alpha < 1) return;\n", "fade: a part comes at once at the end of its fade")
add("    ctx.globalAlpha = alpha;\n    draw();", "    ctx.globalAlpha = 1;\n    draw();", "fade: no fading")
add("    draw();\n    ctx.globalAlpha = 1;", "    draw();", "fade: the strength is not set back")
each("  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));", [("label_(ctx, text, x, y, color)", "label_(ctx, text, x, y)", "say: every faded line is dim")])
BAR = "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };"
each(BAR, [("ctx.fillStyle = color; ", "", "bar: a box has the color of the text before it"), ("ctx.fillRect(x, y, wide, high)", "ctx.fillRect(x, y, high * 2, wide)", "bar: the two sizes of a box are not those that were asked for")])
add("  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.rule;\n  const tried", "  const [hits, other, calls] = trace.counts.rule;\n  const [kept, wrong, made] = trace.counts.rule;\n  const tried", "draw: the counts as shipped are those of the rule")
add("  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.rule;\n  const tried", "  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.shipped;\n  const tried", "draw: the counts of the rule are those as shipped")
add("  const size = trace.requests.length;\n  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.rule;\n  const tried", "  const size = trace.requests.length + 1;\n  const [hits, other, calls] = trace.counts.shipped;\n  const [kept, wrong, made] = trace.counts.rule;\n  const tried",
    "draw: one request too many is counted")
TI = "  label_(ctx, `an answer made for other settings: for ${other} of ${size} requests as shipped, and for ${wrong} of ${size} with the rule`, X_NOTE, 30, INK, 13);"
each(TI, [("for ${other} of ${size} requests as shipped, and for ${wrong} of", "for ${wrong} of ${size} requests as shipped, and for ${other} of", "title: the two numbers are swapped"), ("for ${other} of ${size} requests", "for ${hits} of ${size} requests", "title: the answers from the cache are told as those for other settings"),
          ("X_NOTE, 30, INK, 13)", "X_NOTE, 32, INK, 13)", "title: lower"), ("30, INK, 13)", "30, DIM, 13)", "title: dim"), ("INK, 13)", "INK, 12)", "title: smaller")])
SUB = "  label_(ctx, 'the cache gives a request the answer that was kept under its key; the key decides whose answer that is', X_NOTE, 50, DIM);"
each(SUB, [("X_NOTE, 50, DIM)", "X_NOTE, 52, DIM)", "subtitle: lower"), ("X_NOTE, 50, DIM)", "X_NOTE, 50, INK)", "subtitle: ink"), ("whose answer", "which answer", "subtitle: other words")])
each("  label_(ctx, 'id', X_NOTE, ROWS.head);", [("'id'", "'ids'", "headings: another first heading"), ("X_NOTE, ROWS.head", "X_NOTE, ROWS.top", "headings: the first heading stands on the first request")])
each("  label_(ctx, 'prompt', ROWS.prompt, ROWS.head);", [("'prompt'", "'prompts'", "headings: another second heading"), ("ROWS.prompt, ROWS.head", "ROWS.asked, ROWS.head", "headings: the second heading stands over what is asked for")])
each("  label_(ctx, 'asks for', ROWS.asked, ROWS.head);", [("'asks for'", "'asked for'", "headings: another third heading"), ("ROWS.asked, ROWS.head", "ROWS.shipped, ROWS.head", "headings: the third heading stands over the answers as shipped")])
H4 = "  if (scene.shipped > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head);"
each(H4, [("if (scene.shipped > 0) ", "", "headings: the heading as shipped is there from the start"), ("scene.shipped > 0", "scene.shipped > 1", "headings: the heading as shipped comes with the second answer"), ("'as shipped'", "'shipped'", "headings: another fourth heading"),
          ("ROWS.shipped, ROWS.head", "ROWS.shipped, ROWS.top", "headings: the heading as shipped stands on the first request")])
H5 = "  if (scene.ruled > 0) label_(ctx, 'with the rule', ROWS.rule, ROWS.head);"
each(H5, [("if (scene.ruled > 0) ", "", "headings: the heading of the rule is there from the start"), ("scene.ruled > 0", "scene.shipped > 0", "headings: the heading of the rule comes with that as shipped"), ("'with the rule'", "'the rule'", "headings: another fifth heading"),
          ("ROWS.rule, ROWS.head", "ROWS.why, ROWS.head", "headings: the heading of the rule stands over the settings")])
R0 = "  trace.requests.slice(0, scene.rows).forEach((row, place) => {"
each(R0, [("slice(0, scene.rows)", "slice(0, scene.rows + 1)", "requests: a request comes before its turn"), ("trace.requests.slice(0, scene.rows).forEach", "trace.requests.forEach", "requests: all requests are there at once")])
each("    const y = rowY(place);", [("rowY(place)", "rowY(place + 1)", "requests: the first request stands a line lower")])
each("    label_(ctx, String(row.id), X_NOTE, y, INK);", [("String(row.id)", "String(place + 1)", "requests: the place stands for the id"), ("X_NOTE, y, INK", "X_NOTE, y", "requests: the ids are dim")])
each("    label_(ctx, row.prompt, ROWS.prompt, y);", [("row.prompt, ROWS.prompt", "row.asked, ROWS.prompt", "requests: what is asked for stands for the prompt"), ("ROWS.prompt, y);", "ROWS.prompt, y, INK);", "requests: the prompts are ink")])
each("    label_(ctx, row.asked, ROWS.asked, y, INK);", [("row.asked, ROWS.asked", "row.shipped.settings, ROWS.asked", "requests: what was served stands for what is asked for"), ("ROWS.asked, y, INK", "ROWS.asked, y, DIM", "requests: what is asked for is dim"),
                                                    ("ROWS.asked, y, INK", "ROWS.asked, y + 1, INK", "requests: what is asked for stands lower")])
each("    if (place < scene.shipped) {", [("place < scene.shipped", "place <= scene.shipped", "requests: an answer as shipped comes before its turn"), ("place < scene.shipped", "place < scene.rows", "requests: the answers as shipped come with the requests")])
each("      const bad = differing(row).length > 0;", [("differing(row).length > 0", "differing(row).length > 1", "requests: an answer is red only when two settings differ"), ("differing(row).length > 0", "row.shipped.cached", "requests: every answer from the cache is red")])
R6 = "      label_(ctx, row.shipped.told, ROWS.shipped, y, bad ? RED : (row.shipped.cached ? INK : DIM));"
each(R6, [("row.shipped.told", "row.rule.told", "requests: the answers of the rule stand in the column as shipped"), ("bad ? RED :", "bad ? GREEN :", "requests: an answer for other settings is green"), ("(row.shipped.cached ? INK : DIM)", "(row.shipped.cached ? DIM : INK)", "requests: a call is ink and a right answer dim"),
          ("ROWS.shipped, y, bad", "ROWS.shipped, y + 1, bad", "requests: the answers as shipped stand lower")])
R7 = "      if (bad) bar(ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);"
each(R7, [("if (bad) ", "", "requests: a red box before every answer as shipped"), ("if (bad) ", "if (!bad) ", "requests: a red box before the right answers"), ("ROWS.shipped - ROWS.boxLeft", "ROWS.shipped + ROWS.boxLeft", "requests: the red box stands in the text"),
          ("y - ROWS.boxUp", "y + ROWS.boxUp", "requests: the red box stands under the line"), ("ROWS.box, ROWS.box, RED", "ROWS.box, ROWS.box, GREEN", "requests: the box as shipped is green"), ("ROWS.box, ROWS.box, RED", "ROWS.box, 1, RED", "requests: the red box is a line")])
each("    if (place < scene.ruled) {", [("place < scene.ruled", "place <= scene.ruled", "requests: an answer of the rule comes before its turn"), ("place < scene.ruled", "place < scene.shipped", "requests: the answers of the rule come with those as shipped")])
R9 = "      label_(ctx, row.rule.told, ROWS.rule, y, row.rule.cached ? GREEN : DIM);"
each(R9, [("row.rule.told", "row.shipped.told", "requests: the answers as shipped stand in the column of the rule"), ("row.rule.cached ? GREEN : DIM", "row.rule.cached ? DIM : GREEN", "requests: a call of the rule is green"), ("row.rule.cached ? GREEN : DIM", "row.rule.cached ? RED : DIM", "requests: an answer of the rule is red"),
          ("ROWS.rule, y, row", "ROWS.rule, y + 1, row", "requests: the answers of the rule stand lower")])
R10 = "      if (row.rule.cached) bar(ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);"
each(R10, [("if (row.rule.cached) ", "", "requests: a green box before every answer of the rule"), ("if (row.rule.cached) ", "if (row.shipped.cached) ", "requests: a green box where the cache answered as shipped"), ("ROWS.rule - ROWS.boxLeft", "ROWS.rule + ROWS.boxLeft", "requests: the green box stands in the text"),
           ("y - ROWS.boxUp", "y + ROWS.boxUp", "requests: the green box stands under the line"), ("ROWS.box, ROWS.box, GREEN", "ROWS.box, ROWS.box, RED", "requests: the box of the rule is red")])
add("  faded(scene.why, () => {", "  faded(scene.oldResult, () => {", "settings: the settings come with the first result")
each("    label_(ctx, 'made for another', ROWS.why, ROWS.head, RED);", [("'made for another'", "'made for'", "settings: another heading"), ("ROWS.why, ROWS.head, RED", "ROWS.why, ROWS.head, DIM", "settings: the heading is dim"), ("ROWS.why, ROWS.head, RED", "ROWS.why, ROWS.top, RED", "settings: the heading stands on the first request")])
WY = "    trace.requests.forEach((row, place) => { if (differing(row).length > 0) label_(ctx, differing(row).join(', '), ROWS.why, rowY(place), RED); });"
each(WY, [("if (differing(row).length > 0) ", "", "settings: every request has a text in the column"), ("differing(row).join(', ')", "differing(row).join(' ')", "settings: no commas between two settings"), ("differing(row).join(', ')", "differing(row)[0]", "settings: only the first setting is named"),
          ("ROWS.why, rowY(place), RED", "ROWS.why, rowY(place), DIM", "settings: the settings are dim"), ("ROWS.why, rowY(place), RED", "ROWS.why, rowY(place + 1), RED", "settings: a setting stands a line lower")])
add("  faded(scene.keyLine, () => {", "  faded(scene.why, () => {", "key: the text of the key comes with the settings")
KL = "    label_(ctx, `the rule writes request ${trace.requests[0].id} as this text, with the names in sorted order, and hashes it:`, X_NOTE, KEY.label, DIM);"
each(KL, [("trace.requests[0].id", "trace.requests[1].id", "key: the second request is named"), ("in sorted order", "in order", "key: other words in the label"), ("X_NOTE, KEY.label, DIM", "X_NOTE, KEY.label, INK", "key: the label is ink"), ("X_NOTE, KEY.label, DIM", "X_NOTE, KEY.text, DIM", "key: the label stands on the text")])
each("    label_(ctx, scene.text, X_NOTE, KEY.text, GREEN);", [("scene.text, X_NOTE", "scene.caption, X_NOTE", "key: the caption stands for the text"), ("X_NOTE, KEY.text, GREEN", "X_NOTE, KEY.text, DIM", "key: the text is dim"), ("X_NOTE, KEY.text, GREEN", "X_NOTE + 2, KEY.text, GREEN", "key: the text stands farther right")])
PR1 = "  say(scene.practiceLine, `practice: ${warm(trace)} of ${tried.requests.length} requests ask for answers that vary, with a temperature above 0`, X_NOTE, 342, AMBER);"
each(PR1, [("say(scene.practiceLine, `practice: ${warm(trace)}", "say(scene.practiceResult, `practice: ${warm(trace)}", "practice: the first line comes with the result"), ("${warm(trace)} of ${tried.requests.length} requests", "${tried.requests.length} of ${warm(trace)} requests", "practice: the two numbers are swapped"),
           ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line stands lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green")])
PR2 = "  say(scene.practiceLine, `practice: as shipped ${tried.shipped[0]} of ${tried.requests.length} come from the cache; with the answer ${tried.answer[0]}, and ${tried.answer[1]} are calls of the model`, X_NOTE, 364, AMBER);"
each(PR2, [("say(scene.practiceLine, `practice: as shipped", "say(scene.practiceResult, `practice: as shipped", "practice: the second line comes with the result"), ("${tried.shipped[0]} of ${tried.requests.length} come", "${tried.answer[0]} of ${tried.requests.length} come", "practice: as shipped the number of the answer"),
           ("with the answer ${tried.answer[0]}, and ${tried.answer[1]} are", "with the answer ${tried.answer[1]}, and ${tried.answer[0]} are", "practice: the two numbers of the answer are swapped"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line stands lower"),
           ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red")])
RO = "  say(scene.oldResult, `as shipped: ${hits} of ${size} from the cache, ${other} of them made for other settings, ${calls} calls of the model`, X_NOTE, 386, RED);"
each(RO, [("say(scene.oldResult,", "say(scene.why,", "results: the first result comes with the settings"), ("${hits} of ${size} from the cache, ${other} of them", "${other} of ${size} from the cache, ${hits} of them", "results: the two counts of the first result are swapped"),
          ("${calls} calls of the model`, X_NOTE, 386", "${made} calls of the model`, X_NOTE, 386", "results: the first result tells the calls of the rule"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result stands lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green")])
RN = "  say(scene.newResult, `with the rule: ${kept} of ${size} from the cache, ${wrong} of them made for other settings, ${made} calls of the model`, X_NOTE, 404, GREEN);"
each(RN, [("say(scene.newResult,", "say(scene.oldResult,", "results: the second result comes with the first"), ("${kept} of ${size} from the cache", "${hits} of ${size} from the cache", "results: the second result tells the answers as shipped"),
          ("${made} calls of the model`, X_NOTE, 404", "${calls} calls of the model`, X_NOTE, 404", "results: the second result tells the calls as shipped"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result stands lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red")])
RP = "  say(scene.practiceResult, 'practice: an answer that is meant to vary is not kept', X_NOTE, 422, AMBER);"
each(RP, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the practice result comes with the practice lines"), ("is not kept'", "is kept'", "results: the practice result has other words"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the practice result stands lower"),
          ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the practice result is green")])
each("  bar(30, 446, 18, 2, RED);", [("bar(30, 446", "bar(32, 446", "key of the picture: the first mark stands farther right"), ("18, 2, RED", "18, 2, GREEN", "key of the picture: the first mark is green"), ("18, 2, RED", "18, 3, RED", "key of the picture: the first mark is thicker")])
each("  label_(ctx, 'as shipped: the prompt is the key', 55, 451);", [("55, 451)", "57, 451)", "key of the picture: the first label stands farther right"), ("'as shipped: the prompt is the key'", "'as shipped'", "key of the picture: another first label"), ("55, 451)", "55, 451, RED)", "key of the picture: the first label is red")])
each("  bar(330, 446, 18, 2, GREEN);", [("bar(330, 446", "bar(332, 446", "key of the picture: the second mark stands farther right"), ("18, 2, GREEN", "18, 2, RED", "key of the picture: the second mark is red")])
each("  label_(ctx, 'the rule: every field that changes the answer', 355, 451);", [("355, 451)", "357, 451)", "key of the picture: the second label stands farther right"), ("'the rule: every field that changes the answer'", "'the rule'", "key of the picture: another second label")])
each("  bar(778, 446, 18, 2, AMBER);", [("bar(778, 446", "bar(780, 446", "key of the picture: the third mark stands farther right"), ("18, 2, AMBER", "18, 2, GREEN", "key of the picture: the third mark is green")])
each("  label_(ctx, 'practice', 803, 451);", [("803, 451)", "805, 451)", "key of the picture: the third label stands farther right"), ("803, 451)", "803, 451, AMBER)", "key of the picture: the third label is amber"), ("'practice'", "'the practice'", "key of the picture: another third label")])
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
