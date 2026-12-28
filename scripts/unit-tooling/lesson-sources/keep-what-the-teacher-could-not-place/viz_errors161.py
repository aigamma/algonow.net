"""Deliberate errors for the model of the figure of lesson 161: each is one change of the text of
otherClassModel.js that the figure tests must notice. An entry is (old, new, what)."""

E = []


def add(old, new, what):
    E.append((old, new, what))


def each(line, changes):
    """Several errors in one line of the model."""
    for part, other, what in changes:
        assert part in line, (part, what)
        add(line, line.replace(part, other), what)


# ---------------------------------------------------------------- the port of the lesson
NAMED = "const named = (name, message) => { const error = new Error(message); error.name = name; return error; };"
each(NAMED, [(" error.name = name;", "", "errors: an error has no name of its own"), ("new Error(message)", "new Error(name)", "errors: an error has its name as its message")])
BLANKS = "const BLANKS = '\\\\t-\\\\r\\\\x1c-\\\\x1f \\\\x85\\\\xa0\\\\u1680\\\\u2000-\\\\u200a\\\\u2028\\\\u2029\\\\u202f\\\\u205f\\\\u3000';"
each(BLANKS, [("\\\\t-\\\\r", "\\\\n-\\\\r", "blanks: a tab is no blank"), ("\\\\x1c-\\\\x1f", "\\\\x1c-\\\\x1e", "blanks: the last of the four separators is no blank"), ("\\\\x1f \\\\x85", "\\\\x1f\\\\x85", "blanks: a space is no blank"), (" \\\\x85", " ", "blanks: the next line character is no blank"),
              ("\\\\xa0", "", "blanks: a space that does not break is no blank"), ("\\\\u2000-\\\\u200a", "\\\\u2000-\\\\u2002", "blanks: the wide space of an em is no blank"), ("\\\\u2000-\\\\u200a", "\\\\u2000-\\\\u200b", "blanks: a space of no width is a blank"),
              ("\\\\u3000';", "\\\\u3000\\\\ufeff';", "blanks: the mark at the start of a file is a blank")])
add("const GAP = new RegExp(`[${BLANKS}]`);", "const GAP = new RegExp(' ');", "words: a text is split at spaces only")
add("const ENDS = new RegExp(`^[${BLANKS}]+|[${BLANKS}]+$`, 'g');", "const ENDS = new RegExp(`^[${BLANKS}]+|[${BLANKS}]+$`);", "tidied: only the blanks at the start are taken off")
add("const ENDS = new RegExp(`^[${BLANKS}]+|[${BLANKS}]+$`, 'g');", "const ENDS = new RegExp(`[${BLANKS}]+$`, 'g');", "tidied: the blanks at the start are left")
add("const ENDS = new RegExp(`^[${BLANKS}]+|[${BLANKS}]+$`, 'g');", "const ENDS = new RegExp(`[${BLANKS}]+`, 'g');", "tidied: every blank is taken out")
add("const ENDS = new RegExp(`^[${BLANKS}]+|[${BLANKS}]+$`, 'g');", "const ENDS = new RegExp(`^[${BLANKS}]|[${BLANKS}]$`, 'g');", "tidied: one blank is taken off each end")
WORDS = "export const wordsOf = (text) => text.split(GAP).filter((word) => word !== '');"
each(WORDS, [(".filter((word) => word !== '')", "", "words: two blanks have an empty word between them"), ("text.split(GAP)", "text.toLowerCase().split(GAP)", "words: capitals are made small"), ("text.split(GAP)", "text.split(GAP).slice(1)", "words: the first word is left out")])
PLACED = "export const placed = (answer, queues, other) => (queues.includes(answer) ? answer : other);"
each(PLACED, [("queues.includes(answer) ? answer : other", "queues.includes(answer) ? other : answer", "placed: what is no queue is kept, and a queue is not"), ("queues.includes(answer)", "queues.includes(answer.toLowerCase())", "placed: a name with a capital is taken for a queue"),
              ("queues.includes(answer)", "queues.includes(answer.trim())", "placed: a name with blanks around it is taken for a queue"), ("? answer : other", "? answer : answer", "placed: every answer is a label of its own"), ("? answer : other", "? answer : queues[0]", "placed: what could not be placed goes to the first queue"),
              ("queues.includes(answer)", "queues.some((name) => answer.includes(name))", "placed: an answer that holds the name of a queue is taken as it is")])
TIDY = "  const name = answer.replace(ENDS, '').toLowerCase().replace(/^\\.+|\\.+$/g, '');"
each(TIDY, [(".replace(ENDS, '')", "", "tidied: blanks around the name are not read"), (".replace(ENDS, '')", ".trim()", "tidied: the blanks of JavaScript are taken off"), (".toLowerCase()", "", "tidied: capitals are not read"), (".replace(/^\\.+|\\.+$/g, '')", "", "tidied: a full stop is not read"),
            (".replace(/^\\.+|\\.+$/g, '')", ".replace(/\\.+$/g, '')", "tidied: a full stop before the name is not read"), (".replace(/^\\.+|\\.+$/g, '')", ".replace(/^\\.|\\.$/g, '')", "tidied: one full stop is taken off each end"),
            (".replace(/^\\.+|\\.+$/g, '')", ".replace(/^[. ]+|[. ]+$/g, '')", "tidied: a blank inside the full stops is read"), (".replace(/^\\.+|\\.+$/g, '')", ".replace(/^[.!]+|[.!]+$/g, '')", "tidied: an exclamation mark is read as a full stop"),
            ("answer.replace(ENDS, '').toLowerCase().replace(/^\\.+|\\.+$/g, '')", "answer.replace(/^\\.+|\\.+$/g, '').toLowerCase().replace(ENDS, '')", "tidied: the full stops are taken off before the blanks")])
add("  return queues.includes(name) ? name : other;", "  return queues.includes(name) ? answer : other;", "tidied: the answer is given back as it came")
add("  return queues.includes(name) ? name : other;", "  return queues.includes(name) ? name : name;", "tidied: every answer is a label of its own")
add("  return queues.includes(name) ? name : other;", "  return queues.some((queue) => name.includes(queue)) ? queues.find((queue) => name.includes(queue)) : other;", "tidied: the first name inside an answer is read")
add("    seen.set(label, (seen.get(label) ?? 0) + 1);", "    seen.set(label, 1);", "trained: every label has one row")
add("    seen.set(label, (seen.get(label) ?? 0) + 1);", "    seen.set(label, (seen.get(label) ?? 1) + 1);", "trained: the rows of a label are counted from 2")
add("    if (!counts.has(label)) counts.set(label, new Map());", "    counts.set(label, new Map());", "trained: the words of a label are forgotten with every row")
add("    const words = counts.get(label);", "    const words = counts.values().next().value;", "trained: the words of every label are counted under the first")
WORD = "    for (const word of wordsOf(text)) words.set(word, (words.get(word) ?? 0) + 1);"
each(WORD, [("words.set(word, (words.get(word) ?? 0) + 1)", "words.set(word, 1)", "trained: every word is counted once for its label"), ("(words.get(word) ?? 0) + 1", "(words.get(word) ?? 0) + 2", "trained: every word counts twice"), ("of wordsOf(text)", "of new Set(wordsOf(text))", "trained: a word that stands twice in a row counts once"),
            ("of wordsOf(text)", "of wordsOf(text).slice(1)", "trained: the first word of a row is not counted")])
add("  return { seen, counts };\n}", "  return { seen: new Map([...seen].reverse()), counts };\n}", "trained: the rows of the labels in the other order")
add("  return { seen, counts };\n}", "  return { seen, counts: new Map([...counts].reverse()) };\n}", "trained: the words of the labels in the other order")
add("const sum = (numbers) => [...numbers].reduce((total, number) => total + number, 0);", "const sum = (numbers) => [...numbers].reduce((total, number) => total + number, 1);", "scores: every sum is one too large")
add("const sum = (numbers) => [...numbers].reduce((total, number) => total + number, 0);", "const sum = (numbers) => [...numbers].length;", "scores: the numbers are counted and not added")
add("  for (const words of model.counts.values()) for (const word of words.keys()) known.add(word);", "  for (const words of model.counts.values()) for (const word of words.keys()) known.add(word.toLowerCase());", "scores: the known words are counted without their capitals")
add("  for (const words of model.counts.values()) for (const word of words.keys()) known.add(word);", "  for (const words of [...model.counts.values()].slice(0, 1)) for (const word of words.keys()) known.add(word);", "scores: only the words of the first label are known")
add("  const rows = sum(model.seen.values());", "  const rows = model.seen.size;", "scores: the rows of a label are divided by the number of labels")
add("    const total = sum(words.values());", "    const total = words.size;", "scores: the different words of a label are counted and not all of them")
SCORE = "    let score = Math.log(model.seen.get(label) / rows);"
each(SCORE, [("Math.log(model.seen.get(label) / rows)", "0", "scores: how many rows a label has does not count"), ("Math.log(model.seen.get(label) / rows)", "Math.log(1 / model.seen.size)", "scores: before the words every label is as likely as another"),
             ("Math.log(model.seen.get(label) / rows)", "model.seen.get(label) / rows", "scores: the share of the rows is added and not its logarithm")])
SHARE = "    for (const word of wordsOf(text)) score += Math.log(((words.get(word) ?? 0) + 1) / (total + known.size));"
each(SHARE, [("((words.get(word) ?? 0) + 1)", "((words.get(word) ?? 0) + 2)", "scores: two are added to every count"), ("((words.get(word) ?? 0) + 1)", "(words.get(word) ?? 1)", "scores: one is added only for a word that the label does not have"),
             ("(total + known.size)", "(total + words.size)", "scores: only the words of the label itself are added below the line"), ("(total + known.size)", "(total + 1)", "scores: one is added below the line"), ("score += Math.log(", "score = Math.log(", "scores: only the last word counts"),
             ("score += Math.log(", "score -= Math.log(", "scores: a likely word makes a label less likely"), ("of wordsOf(text)", "of new Set(wordsOf(text))", "scores: a word that stands twice in a ticket counts once"), ("of wordsOf(text)", "of wordsOf(text).slice(0, -1)", "scores: the last word of a ticket is not read")])
add("    found.set(label, score);", "    found.set(label, -score);", "scores: the sign is turned")
add("  if (found.size === 0) throw named('ValueError', 'max() iterable argument is empty');\n", "", "label_of: a student with no label says nothing and no error")
add("  if (found.size === 0) throw named('ValueError', 'max() iterable argument is empty');", "  if (found.size === 0) throw named('TypeError', 'max() iterable argument is empty');", "label_of: a student with no label has the name of another error")
add("  if (found.size === 0) throw named('ValueError', 'max() iterable argument is empty');", "  if (found.size === 0) throw named('ValueError', 'max() arg is an empty sequence');", "label_of: a student with no label has other words")
BEST = "  for (const [label, score] of found) if (best === null || score > found.get(best)) best = label;"
each(BEST, [("score > found.get(best)", "score >= found.get(best)", "label_of: the last of two labels that tie"), ("score > found.get(best)", "score < found.get(best)", "label_of: the least likely label"), ("best === null || score > found.get(best)", "best === null", "label_of: the label that came first"),
            ("best === null || score > found.get(best)", "true", "label_of: the label that came last")])
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(8));", "nine: a number is kept to eight digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toFixed(9));", "nine: a number is kept to nine decimals")
TOLD = "  return { rows: rows.length, seen: Object.fromEntries(model.seen), says: tickets.map((text) => labelOf(model, text)),"
each(TOLD, [("rows: rows.length", "rows: model.seen.size", "told: the labels are counted as rows"), ("says: tickets.map((text) => labelOf(model, text))", "says: tickets.map((text) => labelOf(model, ''))", "told: every ticket is read as an empty one"),
            ("seen: Object.fromEntries(model.seen)", "seen: Object.fromEntries([...model.seen].map(([label, count]) => [label, count + 1]))", "told: every label is told with one row more")])
add("    scores: tickets.map((text) => Object.fromEntries([...scores(model, text)].map(([label, score]) => [label, nine(score)]))) };", "    scores: tickets.map((text) => Object.fromEntries([...scores(model, text)].map(([label, score]) => [label, score]))) };", "told: the scores are kept whole")
add("    scores: tickets.map((text) => Object.fromEntries([...scores(model, text)].map(([label, score]) => [label, nine(score)]))) };", "    scores: tickets.map((text) => Object.fromEntries([...scores(model, text)].map(([label, score]) => [label, nine(-score)]))) };", "told: the scores are told with the other sign")

# ---------------------------------------------------------------- the trace
ROOM1 = "  if (answers.length === 0 || answers.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} answers`);"
each(ROOM1, [("answers.length === 0 || ", "", "trace: no answer is taken"), (" || answers.length > ROWS.room", "", "trace: twelve answers are taken"), ("answers.length > ROWS.room", "answers.length >= ROWS.room", "trace: eleven answers are refused"), ("'ValueError'", "'RangeError'", "trace: the wrong count of answers has the name of another error"),
             ("answers`", "rows`", "trace: the wrong count of answers has other words")])
ROOM2 = "  if (tickets.length === 0 || tickets.length > ROWS.tickets) throw named('ValueError', `one to ${ROWS.tickets} tickets`);"
each(ROOM2, [("tickets.length === 0 || ", "", "trace: no ticket is taken"), (" || tickets.length > ROWS.tickets", "", "trace: nine tickets are taken"), ("tickets.length > ROWS.tickets", "tickets.length >= ROWS.tickets", "trace: eight tickets are refused"), ("'ValueError'", "'TypeError'", "trace: the wrong count of tickets has the name of another error"),
             ("`one to ${ROWS.tickets} tickets`", "`up to ${ROWS.tickets} tickets`", "trace: the wrong count of tickets has other words")])
ROOM3 = "  if (queues.length === 0 || queues.length > ROWS.queues) throw named('ValueError', `one to ${ROWS.queues} queues`);"
each(ROOM3, [("queues.length === 0 || ", "", "trace: no queue is taken"), (" || queues.length > ROWS.queues", "", "trace: six queues are taken"), ("queues.length > ROWS.queues", "queues.length >= ROWS.queues", "trace: five queues are refused"), ("'ValueError'", "'KeyError'", "trace: the wrong count of queues has the name of another error"),
             ("queues`", "labels`", "trace: the wrong count of queues has other words")])
LAB = "  if ([...queues, other].some((label) => [...label].length === 0 || [...label].length > ROWS.label)) throw named('ValueError', `a label has one to ${ROWS.label} characters`);"
each(LAB, [("[...queues, other].some(", "queues.some(", "trace: a long label for what could not be placed is taken"), ("[...queues, other].some(", "[other].some(", "trace: a long name of a queue is taken"), ("[...label].length === 0 || ", "", "trace: an empty label is taken"),
           (" || [...label].length > ROWS.label", "", "trace: a label of nine characters is taken"), ("[...label].length > ROWS.label", "[...label].length >= ROWS.label", "trace: a label of eight characters is refused"), ("[...label].length > ROWS.label", "label.length > ROWS.label", "trace: a label is as long as JavaScript counts it"),
           ("'ValueError'", "'OverflowError'", "trace: a wrong label has the name of another error"), ("characters`", "letters`", "trace: a wrong label has other words")])
OWN = "  if (queues.includes(other) || new Set(queues).size !== queues.length) throw named('ValueError', 'every queue has a name of its own, and the label for what could not be placed is no queue');"
each(OWN, [("queues.includes(other) || ", "", "trace: the label for what could not be placed may be a queue"), (" || new Set(queues).size !== queues.length", "", "trace: two queues may have one name"), ("'ValueError'", "'LookupError'", "trace: queues that are not told apart have the name of another error"),
           ("is no queue'", "is none'", "trace: queues that are not told apart have other words")])
add("  const kept = answers.filter(([text, answer]) => queues.includes(answer));", "  const kept = answers.filter(([text, answer]) => queues.includes(answer.toLowerCase()));", "trace: as shipped a name with a capital is kept")
add("  const kept = answers.filter(([text, answer]) => queues.includes(answer));", "  const kept = answers.filter(([text, answer]) => !queues.includes(answer));", "trace: as shipped the rows that name no queue are kept")
add("  const kept = answers.filter(([text, answer]) => queues.includes(answer));", "  const kept = answers.filter(([text, answer]) => queues.includes(answer)).slice(0, -1);", "trace: as shipped the last row that names a queue is dropped too")
NONE = "  if (kept.length === 0) throw named('ValueError', 'one answer or more names a queue');"
add(NONE + "\n", "", "trace: answers of which none names a queue are taken")
each(NONE, [("'ValueError'", "'RuntimeError'", "trace: answers of which none names a queue have the name of another error"), ("names a queue'", "name a queue'", "trace: answers of which none names a queue have other words"), ("kept.length === 0", "kept.length <= 1", "trace: one answer that names a queue is refused")])
add("  const rows = answers.map(([text, answer]) => [text, placed(answer, queues, other)]);", "  const rows = answers.map(([text, answer]) => [text, answer]);", "trace: with the rule the rows keep the answers as they came")
add("  const rows = answers.map(([text, answer]) => [text, placed(answer, queues, other)]);", "  const rows = answers.map(([text, answer]) => [text, tidied(answer, queues, other)]);", "trace: the rule of the lesson reads untidy names")
add("  const rows = answers.map(([text, answer]) => [text, placed(answer, queues, other)]);", "  const rows = answers.map(([text, answer]) => [answer, placed(answer, queues, other)]);", "trace: the student of the rule learns from the answers and not from the tickets")
ONE = "    const labels = practice.answers.map(([text, answer]) => place(answer, queues, other));"
each(ONE, [("place(answer, queues, other)", "placed(answer, queues, other)", "trace: both versions of the practice variation place as shipped"), ("place(answer, queues, other)", "place(text, queues, other)", "trace: the practice variation places the tickets and not the answers"),
           ("practice.answers.map(", "answers.map(", "trace: the practice variation places the answers of the lesson")])
PRACT = "    return { placed: labels, ...told(practice.answers.map(([text], index) => [text, labels[index]]), practice.tickets) };"
each(PRACT, [("practice.tickets) }", "tickets) }", "trace: the practice variation is asked about the tickets of the lesson"), ("[text, labels[index]]", "[text, labels[0]]", "trace: every row of the practice variation has the first label"), ("placed: labels,", "placed: labels.slice().reverse(),", "trace: the labels of the practice variation in the other order")])
LAST = "  return { queues, other, answers: answers.map(([text, answer]) => [text, answer, placed(answer, queues, other)]), tickets, shipped: told(kept, tickets), rule: told(rows, tickets),"
each(LAST, [("[text, answer, placed(answer, queues, other)]", "[text, answer, answer]", "trace: the label of a row is told as its answer"), ("shipped: told(kept, tickets), rule: told(rows, tickets)", "shipped: told(rows, tickets), rule: told(kept, tickets)", "trace: the two students are swapped"),
            ("shipped: told(kept, tickets)", "shipped: told(kept, tickets.slice(1))", "trace: the first ticket is not asked of the student that shipped"), ("rule: told(rows, tickets)", "rule: told(rows.slice(1), tickets)", "trace: the student of the rule does not learn from the first row")])
add("    practice: { answers: practice.answers, shipped: one(placed), answer: one(tidied) } };", "    practice: { answers: practice.answers, shipped: one(tidied), answer: one(placed) } };", "trace: the two versions of the practice variation are swapped")
add("    practice: { answers: practice.answers, shipped: one(placed), answer: one(tidied) } };", "    practice: { answers: answers, shipped: one(placed), answer: one(tidied) } };", "trace: the practice variation is told with the answers of the lesson")

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { answers: 4.2, dropped: 4.2, shipped: 4.4, why: 4.2, kept: 4.4, rule: 4.4, practice: 4.2 };"
each(DUR, [("answers: 4.2", "answers: 4.4", "pace: the answers take longer"), ("dropped: 4.2", "dropped: 4.0", "pace: the rows that are dropped are shorter"), ("shipped: 4.4", "shipped: 4.2", "pace: what shipped says is shorter"), ("why: 4.2", "why: 4.4", "pace: why takes longer"),
           ("kept: 4.4", "kept: 4.6", "pace: the labels of the rule take longer"), ("rule: 4.4", "rule: 4.2", "pace: what the rule says is shorter"), ("practice: 4.2", "practice: 4.0", "pace: the practice variation is shorter")])
SEVERAL = "export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);"
each(SEVERAL, [("count === 1", "count <= 1", "several: none is said in the singular"), ("`1 ${single}`", "`one ${single}`", "several: one is written as a word"), ("`${count} ${many}`", "`${count} ${single}s`", "several: the plural is made with an s")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2 ? items.join('') : ", "", "joined: one item is said after and"), ("join(', ')} and", "join(', ')}, and", "joined: a comma before and"), ("join(', ')} and", "join(' ')} and", "joined: no commas between the items"),
              ("items[items.length - 1]", "items[0]", "joined: the first item is said again at the end"), ("items.slice(0, -1)", "items.slice(0, 1)", "joined: only the first and the last item are said"), ("} and ${", "} or ${", "joined: or in the place of and")])
SEEN = "export const seenSaid = (seen) => joined(Object.entries(seen).map(([label, count]) => `${label} ${count}`));"
each(SEEN, [("`${label} ${count}`", "`${count} ${label}`", "seen said: the count before its label"), ("`${label} ${count}`", "`${label}`", "seen said: the counts are left out"), ("joined(Object.entries(seen).map(", "(Object.entries(seen).map(", "seen said: the labels with commas and no blanks"),
            ("Object.entries(seen).map(", "Object.entries(seen).sort().map(", "seen said: the labels in the order of the alphabet")])
UNPL = "export const unplaced = (trace) => [...new Set(trace.answers.filter(([text, answer, label]) => label === trace.other).map(([text, answer]) => answer))];"
each(UNPL, [("[...new Set(trace.answers.filter(([text, answer, label]) => label === trace.other).map(([text, answer]) => answer))]", "trace.answers.filter(([text, answer, label]) => label === trace.other).map(([text, answer]) => answer)", "unplaced: an answer that comes twice is listed twice"),
            ("label === trace.other", "label !== trace.other", "unplaced: the answers that name a queue are listed"), (".map(([text, answer]) => answer))]", ".map(([text]) => text))]", "unplaced: the tickets are listed and not the answers"),
            (".map(([text, answer]) => answer))]", ".map(([text, answer]) => answer))].sort()", "unplaced: the answers in the order of the alphabet")])
UNT = "export const untidyOf = (practice) => practice.shipped.placed.filter((label, place) => label !== practice.answer.placed[place]).length;"
each(UNT, [("label !== practice.answer.placed[place]", "label === practice.answer.placed[place]", "untidy: the answers that both versions place alike are counted"), ("label !== practice.answer.placed[place]", "label !== practice.answer.placed[0]", "untidy: every label is compared with the first of the answer"),
           (").length;", ").length + 1;", "untidy: one more than there are")])
CAUGHT = "export const caught = (trace) => trace.rule.says.map((label, place) => (label === trace.other ? place : -1)).filter((place) => place >= 0);"
each(CAUGHT, [("trace.rule.says.map(", "trace.shipped.says.map(", "caught: the tickets are those of the student that shipped"), ("label === trace.other ? place : -1", "label !== trace.other ? place : -1", "caught: the tickets that go to a queue are listed"), (".filter((place) => place >= 0)", ".filter((place) => place > 0)", "caught: the first ticket is never listed"),
              (".filter((place) => place >= 0)", "", "caught: every ticket is listed, with a place under 0 for those that go to a queue")])
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "timeline: a gap after every beat")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { t += DURATION[kind]; beats.push({ kind, caption, start: t, duration: DURATION[kind] }); };", "timeline: a beat starts where it ends")
add("  const out = answers.length - shipped.rows;\n  const told_ = caught(trace);\n  const untidy", "  const out = answers.length - rule.rows;\n  const told_ = caught(trace);\n  const untidy", "captions: no row is said to be dropped")
C1 = "  push('answers', `A teacher answered for ${several(answers.length, 'old ticket', 'old tickets')}. It was told to name a queue: ${joined(queues)}. ${several(shipped.rows, 'answer does', 'answers do')}${out === 0 ? ', and none says anything else.' : `, and ${"
each(C1, [("several(answers.length, 'old ticket', 'old tickets')", "`${answers.length} old tickets`", "caption 1: one old ticket is said in the plural"), ("several(answers.length,", "several(tickets.length,", "caption 1: the new tickets are counted as old"), ("joined(queues)", "queues.join(', ')", "caption 1: the queues with commas only"),
          ("several(shipped.rows, 'answer does', 'answers do')", "`${shipped.rows} answers do`", "caption 1: one answer that names a queue is said in the plural"), ("several(shipped.rows,", "several(rule.rows,", "caption 1: every answer is said to name a queue"),
          ("out === 0 ? ', and none says anything else.' : ", "", "caption 1: nothing is listed when every answer names a queue"), ("push('answers'", "push('teacher'", "caption 1: the beat has another name")])
add("    several(out, 'does not', 'do not')}: ${joined(unplaced(trace))}.`}`);", "    `${out} do not`}: ${joined(unplaced(trace))}.`}`);", "caption 1: one answer that names no queue is said in the plural")
add("    several(out, 'does not', 'do not')}: ${joined(unplaced(trace))}.`}`);", "    several(out, 'does not', 'do not')}: ${unplaced(trace).length}.`}`);", "caption 1: the answers that name no queue are counted and not listed")
C2 = "  push('dropped', `What shipped kept the rows whose answer is the name of a queue${out === 0 ? ', which is every row here' : ` and dropped the ${out === 1 ? 'other one as a bad row' : `${out} others as bad rows`}`}. The student learns from ${several(shipped.rows, 'row', 'rows')}, and it has ${"
each(C2, [("out === 0 ? ', which is every row here' : ", "", "caption 2: rows are said to be dropped when none is"), ("out === 1 ? 'other one as a bad row' : ", "", "caption 2: one dropped row is said in the plural"), ("`${out} others as bad rows`", "`others as bad rows`", "caption 2: the count of dropped rows is left out"),
          ("several(shipped.rows, 'row', 'rows')", "`${shipped.rows} rows`", "caption 2: one row to learn from is said in the plural"), ("several(shipped.rows, 'row', 'rows')", "several(rule.rows, 'row', 'rows')", "caption 2: the student that shipped is said to learn from every row")])
add("    several(Object.keys(shipped.seen).length, 'answer', 'answers')} to give.`);", "    `${Object.keys(shipped.seen).length} answers`} to give.`);", "caption 2: one answer to give is said in the plural")
add("    several(Object.keys(shipped.seen).length, 'answer', 'answers')} to give.`);", "    several(Object.keys(rule.seen).length, 'answer', 'answers')} to give.`);", "caption 2: the student that shipped is said to have the answers of the rule")
C3 = "  push('shipped', `${several(tickets.length, 'new ticket comes', 'new tickets come')}. The student sends ${tickets.length === 1 ? 'it' : 'each'} to a queue: it says ${joined(shipped.says)}.`);"
each(C3, [("several(tickets.length, 'new ticket comes', 'new tickets come')", "`${tickets.length} new tickets come`", "caption 3: one new ticket is said in the plural"), ("tickets.length === 1 ? 'it' : 'each'", "'each'", "caption 3: one ticket is said as each"), ("joined(shipped.says)", "joined(rule.says)", "caption 3: the student that shipped is said to say what the rule says"),
          ("joined(shipped.says)", "joined([...new Set(shipped.says)])", "caption 3: a queue that is said twice is listed once")])
C4 = "  push('why', `A queue is all that it can say: it was never shown a ticket that belongs to none.${told_.length === 0 ? '' : ` So ${joined(told_.map((place) => `\"${tickets[place]}\"`))} ${told_.length === 1 ? 'goes' : 'go'} to ${joined(told_.map((place) => shipped.says[place]))}.`}`);"
each(C4, [("told_.length === 1 ? 'goes' : 'go'", "'go'", "caption 4: one ticket is said with go"), ("`\"${tickets[place]}\"`", "tickets[place]", "caption 4: the tickets without quotes"), ("shipped.says[place]", "rule.says[place]", "caption 4: the tickets are said to go where the rule sends them"),
          ("told_.map((place) => `\"${tickets[place]}\"`)", "tickets.map((text) => `\"${text}\"`)", "caption 4: every ticket is listed"), ("it was never shown a ticket that belongs to none", "it was never shown such a ticket", "caption 4: other words")])
C5 = "  push('kept', `The rule keeps every row. An answer that is no queue is still an answer: it becomes the label ${other}. ${several(rule.seen[other] ?? 0, 'row has', 'rows have')} it, and the student learns from ${several(rule.rows, 'row', 'rows')}.`);"
each(C5, [("several(rule.seen[other] ?? 0, 'row has', 'rows have')", "`${rule.seen[other] ?? 0} rows have`", "caption 5: one row under the label is said in the plural"), ("rule.seen[other] ?? 0,", "rule.seen[other],", "caption 5: with no row under the label nothing is counted"),
          ("several(rule.rows, 'row', 'rows')", "`${rule.rows} rows`", "caption 5: one row to learn from is said in the plural"), ("several(rule.rows, 'row', 'rows')", "several(shipped.rows, 'row', 'rows')", "caption 5: the student of the rule is said to learn from the rows that were kept"),
          ("it becomes the label ${other}", "it becomes the label other", "caption 5: the label is always other")])
C6 = "  push('rule', `This student has ${several(Object.keys(rule.seen).length, 'answer', 'answers')}. It says ${other} for ${told_.length === 0 ? `none of the ${several(tickets.length, 'ticket', 'tickets')}` : `${told_.length} of the ${several(tickets.length, 'ticket', 'tickets')}, and ${"
each(C6, [("several(Object.keys(rule.seen).length, 'answer', 'answers')", "`${Object.keys(rule.seen).length} answers`", "caption 6: one answer is said in the plural"), ("Object.keys(rule.seen).length,", "Object.keys(shipped.seen).length,", "caption 6: the student of the rule is said to have the answers of the first"),
          ("told_.length === 0 ? `none of the ${several(tickets.length, 'ticket', 'tickets')}` : ", "", "caption 6: tickets are said to go to a person when none does"), ("`none of the ${several(tickets.length, 'ticket', 'tickets')}`", "`none of the ${tickets.length} tickets`", "caption 6: one ticket is said in the plural when none is caught"),
          ("`${told_.length} of the ${several(tickets.length, 'ticket', 'tickets')}, and ${", "`${told_.length} of the ${tickets.length} tickets, and ${", "caption 6: one ticket is said in the plural when it is caught"), ("It says ${other} for", "It says other for", "caption 6: the label is always other")])
C6B = "    told_.length === 1 ? 'that one goes' : 'those go'} to a person`}. For ${several(tickets.filter((text, place) => rule.says[place] === shipped.says[place]).length, 'ticket', 'tickets')} it says what the first student said.`);"
each(C6B, [("told_.length === 1 ? 'that one goes' : 'those go'", "'those go'", "caption 6: one caught ticket is said in the plural"), ("rule.says[place] === shipped.says[place]", "rule.says[place] !== shipped.says[place]", "caption 6: the tickets on which the students differ are counted as the same"),
           ("several(tickets.filter((text, place) => rule.says[place] === shipped.says[place]).length, 'ticket', 'tickets')", "`${tickets.filter((text, place) => rule.says[place] === shipped.says[place]).length} tickets`", "caption 6: one ticket that both say alike is said in the plural")])
C7 = "  push('practice', `Practice variation: a teacher that does not keep to the form writes ${several(untidy, 'name', 'names')} of a queue untidily in ${several(practice.answers.length, 'answer', 'answers')}. As shipped ${several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')} the label ${"
each(C7, [("several(untidy, 'name', 'names')", "`${untidy} names`", "caption 7: one untidy name is said in the plural"), ("several(practice.answers.length, 'answer', 'answers')", "`${practice.answers.length} answers`", "caption 7: one answer is said in the plural"),
          ("several(practice.answers.length,", "several(answers.length,", "caption 7: the answers of the lesson are counted"), ("several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')", "`${practice.shipped.seen[other] ?? 0} rows have`", "caption 7: one row under the label is said in the plural"),
          ("practice.shipped.seen[other] ?? 0,", "practice.shipped.seen[other],", "caption 7: with no row under the label as shipped nothing is counted"), ("practice.shipped.seen[other] ?? 0,", "practice.answer.seen[other] ?? 0,", "caption 7: what shipped is said to have the rows of the answer"), ("Practice variation:", "Practice:", "caption 7: other words")])
add("    other}; with the names read, ${practice.answer.seen[other] ?? 0}.`);", "    other}; with the names read, ${practice.shipped.seen[other] ?? 0}.`);", "caption 7: the answer is said to have the rows of what shipped")
add("    other}; with the names read, ${practice.answer.seen[other] ?? 0}.`);", "    other}; with the names read, ${practice.answer.seen[other]}.`);", "caption 7: with no row under the label after reading nothing is counted")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "timeline: no marker at the start")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a ramp goes past its end")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a ramp is under 0 before its start")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every ramp takes twice as long")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: every ramp begins with its beat")
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "layout: the left edge is further right")
ROWS = "export const ROWS = { room: 11, tickets: 8, queues: 5, label: 8, head: 86, first: 108, pitch: 15, text: 28, says: 236, shipped: 352, rule: 446, ticket: 560, one: 770, two: 840, letters: 28, answer: 15, learned: [290, 308] };"
each(ROWS, [("room: 11", "room: 10", "layout: room for ten answers"), ("room: 11", "room: 12", "layout: room for twelve answers"), ("tickets: 8", "tickets: 7", "layout: room for seven tickets"), ("tickets: 8", "tickets: 9", "layout: room for nine tickets"), ("queues: 5", "queues: 4", "layout: room for four queues"),
            ("queues: 5", "queues: 6", "layout: room for six queues"), ("label: 8", "label: 7", "layout: a label of seven characters at most"), ("label: 8", "label: 9", "layout: a label of nine characters has room"), ("head: 86", "head: 88", "layout: the heads stand lower"), ("first: 108", "first: 110", "layout: the first row stands lower"),
            ("pitch: 15", "pitch: 14", "layout: the rows stand closer"), ("text: 28, says", "text: 30, says", "layout: the old tickets stand further right"), ("says: 236", "says: 234", "layout: the answers stand further left"), ("shipped: 352", "shipped: 354", "layout: what shipped did stands further right"),
            ("rule: 446", "rule: 444", "layout: the labels of the rule stand further left"), ("ticket: 560", "ticket: 562", "layout: the new tickets stand further right"), ("one: 770", "one: 768", "layout: what the first student says stands further left"), ("two: 840", "two: 838", "layout: what the second student says stands further left"),
            ("letters: 28", "letters: 27", "layout: a text of 28 characters is cut"), ("letters: 28", "letters: 29", "layout: a text of 29 characters is not cut"), ("answer: 15", "answer: 14", "layout: an answer of 15 characters is cut"), ("answer: 15", "answer: 16", "layout: an answer of 16 characters is not cut"),
            ("learned: [290, 308]", "learned: [292, 308]", "layout: the rows of the first student stand lower"), ("learned: [290, 308]", "learned: [290, 306]", "layout: the rows of the second student stand higher")])
add("export const yOf = (row) => ROWS.first + ROWS.pitch * row;", "export const yOf = (row) => ROWS.first + ROWS.pitch * (row + 1);", "layout: the rows begin one row lower")
SHORT = "export const short = (text, letters) => ([...text].length > letters ? `${[...text].slice(0, letters - 3).join('').trimEnd()}...` : text);"
each(SHORT, [("[...text].length > letters ? `${[...text].slice(0, letters - 3).join('').trimEnd()}...` : text", "text", "short: a long text is not cut"), ("[...text].length > letters", "[...text].length >= letters", "short: a text that just fits is cut"), (".trimEnd()", "", "short: a blank stands before the three points"),
             ("letters - 3)", "letters)", "short: a cut text is longer than its place"), ("}...`", "}..`", "short: two points where a text was cut"), ("[...text].length > letters ? `${[...text].slice(0, letters - 3)", "text.length > letters ? `${[...text].slice(0, letters - 3)", "short: a text is as long as JavaScript counts it"),
             ("`${[...text].slice(0, letters - 3).join('')", "`${text.slice(0, letters - 3)", "short: a character that JavaScript counts as two can be cut in half")])
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not held at the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not held at the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat lasts to the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: after the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time is not counted from the start of the beat")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the animation never finishes")
add("  const finished = t >= timeline.duration;", "  const finished = t >= timeline.duration - 0.05;", "scene: the animation finishes before its end")
STATE = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STATE, [("beatIndex > indexOf_(kind) ? 1 : ", "", "scene: what came in a beat is gone in the next"), ("beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0", "ramp(local, from, duration)", "scene: a part comes in every beat before its own"),
             ("beatIndex > indexOf_(kind) ? 1", "beatIndex >= indexOf_(kind) ? 1", "scene: a part is there from the first moment of its beat")])
SINCE = "  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);"
each(SINCE, [("beatIndex > indexOf_(kind) || ", "", "scene: what came at a moment is gone in the next beat"), ("local >= from", "local > from + 0.2", "scene: what comes at a moment comes late"), ("(beatIndex === indexOf_(kind) && local >= from)", "beatIndex === indexOf_(kind)", "scene: what comes at a moment comes with its beat"),
             ("beatIndex === indexOf_(kind) && local >= from", "local >= from", "scene: what comes at a moment comes in every beat before its own")])
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: the caption is always the first")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was given")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex: beatIndex + 1, beat: beat.kind, caption: beat.caption, trace,", "scene: the beats are counted from 1")
S1 = "    answers: Math.ceil(state('answers', 0.4, 2.4) * trace.answers.length),"
each(S1, [("0.4, 2.4", "0.6, 2.4", "scene: the answers come later"), ("0.4, 2.4", "0.4, 2.0", "scene: the answers come faster"), ("Math.ceil(", "Math.floor(", "scene: an answer comes when its time is over"), ("* trace.answers.length)", "* trace.tickets.length)", "scene: as many answers come as there are tickets")])
S2 = "    dropped: Math.ceil(state('dropped', 0.4, 2.4) * trace.answers.length),"
each(S2, [("0.4, 2.4", "0.2, 2.4", "scene: what shipped did comes earlier"), ("0.4, 2.4", "0.4, 2.8", "scene: what shipped did comes slower"), ("Math.ceil(", "Math.round(", "scene: what shipped did comes at half its time"), ("state('dropped', 0.4", "state('answers', 0.4", "scene: what shipped did comes with the answers")])
add("    shippedLearned: state('dropped', 3.2, 0.5),", "    shippedLearned: state('dropped', 3.0, 0.5),", "scene: the rows of the first student come earlier")
add("    shippedLearned: state('dropped', 3.2, 0.5),", "    shippedLearned: state('dropped', 3.2, 0.3),", "scene: the rows of the first student come faster")
add("    shippedLearned: state('dropped', 3.2, 0.5),", "    shippedLearned: state('shipped', 3.2, 0.5),", "scene: the rows of the first student come a beat late")
add("    board: since('shipped', 0.3),", "    board: since('shipped', 0.5),", "scene: the second table comes later")
add("    board: since('shipped', 0.3),", "    board: since('dropped', 0.3),", "scene: the second table comes a beat early")
S3 = "    tickets: Math.ceil(state('shipped', 0.4, 1.2) * trace.tickets.length),"
each(S3, [("0.4, 1.2", "0.6, 1.2", "scene: the new tickets come later"), ("0.4, 1.2", "0.4, 0.8", "scene: the new tickets come faster"), ("Math.ceil(", "Math.floor(", "scene: a new ticket comes when its time is over"), ("state('shipped', 0.4", "state('why', 0.4", "scene: the new tickets come a beat late")])
S4 = "    shippedSays: Math.ceil(state('shipped', 2.0, 1.6) * trace.tickets.length),"
each(S4, [("2.0, 1.6", "1.8, 1.6", "scene: what the first student says comes earlier"), ("2.0, 1.6", "2.0, 2.0", "scene: what the first student says comes slower"), ("Math.ceil(", "Math.round(", "scene: what the first student says comes at half its time"),
          ("* trace.tickets.length)", "* trace.answers.length)", "scene: the first student is counted as many words as there are answers")])
add("    shippedLine: state('why', 0.6, 0.5),", "    shippedLine: state('why', 0.8, 0.5),", "scene: the result of what shipped comes later")
add("    shippedLine: state('why', 0.6, 0.5),", "    shippedLine: state('why', 0.6, 0.3),", "scene: the result of what shipped comes faster")
add("    shippedLine: state('why', 0.6, 0.5),", "    shippedLine: state('shipped', 0.6, 0.5),", "scene: the result of what shipped comes a beat early")
S5 = "    labels: Math.ceil(state('kept', 0.4, 2.4) * trace.answers.length),"
each(S5, [("0.4, 2.4", "0.6, 2.4", "scene: the labels of the rule come later"), ("0.4, 2.4", "0.4, 2.0", "scene: the labels of the rule come faster"), ("Math.ceil(", "Math.floor(", "scene: a label of the rule comes when its time is over"), ("state('kept', 0.4", "state('rule', 0.4", "scene: the labels of the rule come a beat late")])
add("    ruleLearned: state('kept', 3.2, 0.5),", "    ruleLearned: state('kept', 3.4, 0.5),", "scene: the rows of the second student come later")
add("    ruleLearned: state('kept', 3.2, 0.5),", "    ruleLearned: state('kept', 3.2, 0.7),", "scene: the rows of the second student come slower")
S6 = "    ruleSays: Math.ceil(state('rule', 0.4, 1.6) * trace.tickets.length),"
each(S6, [("0.4, 1.6", "0.2, 1.6", "scene: what the second student says comes earlier"), ("0.4, 1.6", "0.4, 1.2", "scene: what the second student says comes faster"), ("Math.ceil(", "Math.round(", "scene: what the second student says comes at half its time"),
          ("state('rule', 0.4", "state('kept', 0.4", "scene: what the second student says comes a beat early")])
add("    ruleLine: state('rule', 2.6, 0.5),", "    ruleLine: state('rule', 2.4, 0.5),", "scene: the result of the rule comes earlier")
add("    ruleLine: state('rule', 2.6, 0.5),", "    ruleLine: state('rule', 2.6, 0.3),", "scene: the result of the rule comes faster")
add("    practice: state('practice', 0.4, 0.5),", "    practice: state('practice', 0.6, 0.5),", "scene: the practice variation comes later")
add("    practice: state('practice', 0.4, 0.5),", "    practice: state('practice', 0.4, 0.7),", "scene: the practice variation comes slower")
add("    practice: state('practice', 0.4, 0.5),", "    practice: state('rule', 0.4, 0.5),", "scene: the practice variation comes a beat early")
add("    practiceLine: state('practice', 2.6, 0.5),", "    practiceLine: state('practice', 2.4, 0.5),", "scene: the result of the practice variation comes earlier")
add("    practiceLine: state('practice', 2.6, 0.5),", "    practiceLine: state('practice', 2.6, 0.3),", "scene: the result of the practice variation comes faster")
add("    finished };", "    finished: true };", "scene: the animation is finished from the start")

# ---------------------------------------------------------------- the drawing
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf7', DIM = '#9aa5bd', BG = '#0d1119';", "colors: another white")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5be', BG = '#0d1119';", "colors: another grey")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d111a';", "colors: another background")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98b', AMBER = '#f0b94b', RED = '#e2606c';", "colors: another green")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94c', RED = '#e2606c';", "colors: another amber")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606d';", "colors: another red")
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "font: another font")
add("  ctx.font = `${size}px ${MONO}`;", "  ctx.font = `${size + 1}px ${MONO}`;", "font: every text is larger")
add("  ctx.textAlign = 'left';", "  ctx.textAlign = 'center';", "font: every text stands around its place")
add("  ctx.textAlign = 'left';\n", "", "font: a text keeps the side of what was drawn before")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);", "font: a text has the color of what was drawn before")
add("  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y + 1);", "font: every text stands lower")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", "function label_(ctx, text, x, y, color = INK, size = 10.5) {", "font: a text without a color is white")
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "drawing: a faint context stays faint")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = DIM;\n  ctx.fillRect(0, 0, W, H);", "drawing: a grey background")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline", "  ctx.fillRect(0, 0, W, H - 1);\n  ctx.textBaseline", "drawing: the last line of the canvas is not cleared")
add("  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'top';", "drawing: every text hangs from its line")
add("    if (alpha <= 0) return;\n", "", "drawing: what has not begun is drawn with no strength")
add("    if (alpha <= 0) return;", "    if (alpha < 1) return;", "drawing: nothing fades in")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);", "    label_(ctx, text, x, y, color);", "drawing: what fades in is there at once")
add("    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "    label_(ctx, text, x, y, color);", "drawing: the strength is not set back")
add("    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "    label_(ctx, text, x, y, color, 11);\n    ctx.globalAlpha = 1;", "drawing: what fades in is larger")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillRect(x, y, wide, high); };", "drawing: a bar has the color of what was drawn before")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide); };", "drawing: a bar is turned on its side")
add("  const out = answers.length - shipped.rows;\n  const told_ = caught(trace);\n  label_", "  const out = shipped.rows;\n  const told_ = caught(trace);\n  label_", "drawing: the rows that were kept are counted as dropped")
TITLE = "  label_(ctx, `${out} of ${several(answers.length, 'row', 'rows')} dropped as shipped: every ticket gets a queue; with the rule, ${told_.length} of ${tickets.length} go to a person`, X_NOTE, 30, INK, 13);"
each(TITLE, [("several(answers.length, 'row', 'rows')", "`${answers.length} rows`", "title: one row is said in the plural"), ("several(answers.length,", "several(rule.rows - out,", "title: the dropped rows are counted of those that were kept"), ("${told_.length} of ${tickets.length}", "${tickets.length} of ${told_.length}", "title: the two counts of tickets are swapped"),
             ("of ${tickets.length} go", "of ${answers.length} go", "title: the tickets are counted of the answers"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 32, INK, 13);", "title: stands lower"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, DIM, 13);", "title: in grey"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, INK, 12);", "title: smaller"),
             ("every ticket gets a queue", "each ticket gets a queue", "title: other words")])
SECOND = "  label_(ctx, `the teacher was told to name a queue; an answer that names none is still an answer, and the rule keeps its row as ${other}`, X_NOTE, 50, DIM);"
each(SECOND, [("keeps its row as ${other}", "keeps its row as other", "second line: the label is always other"), ("X_NOTE, 50, DIM);", "X_NOTE, 52, DIM);", "second line: stands lower"), ("X_NOTE, 50, DIM);", "X_NOTE, 50, INK);", "second line: in white"), ("X_NOTE, 50, DIM);", "X_NOTE + 2, 50, DIM);", "second line: stands further right")])
add("  label_(ctx, 'old ticket', ROWS.text, ROWS.head);", "  label_(ctx, 'ticket', ROWS.text, ROWS.head);", "heads: another head for the old tickets")
add("  label_(ctx, 'old ticket', ROWS.text, ROWS.head);", "  label_(ctx, 'old ticket', ROWS.text, ROWS.head, INK);", "heads: the head of the old tickets in white")
add("  label_(ctx, 'the teacher says', ROWS.says, ROWS.head);", "  label_(ctx, 'the teacher said', ROWS.says, ROWS.head);", "heads: another head for the answers")
add("  label_(ctx, 'the teacher says', ROWS.says, ROWS.head);", "  label_(ctx, 'the teacher says', ROWS.says, ROWS.first);", "heads: the head of the answers stands on the first row")
H3 = "  if (scene.dropped > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head, RED);"
each(H3, [("if (scene.dropped > 0) ", "", "heads: the head of what shipped did is there from the start"), ("scene.dropped > 0", "scene.labels > 0", "heads: the head of what shipped did comes with the labels"), ("'as shipped', ROWS.shipped", "'shipped', ROWS.shipped", "heads: another head for what shipped did"),
          ("ROWS.head, RED);", "ROWS.head, GREEN);", "heads: the head of what shipped did in green"), ("ROWS.head, RED);", "ROWS.head);", "heads: the head of what shipped did in grey")])
H4 = "  if (scene.labels > 0) label_(ctx, 'the rule', ROWS.rule, ROWS.head, GREEN);"
each(H4, [("if (scene.labels > 0) ", "", "heads: the head of the labels is there from the start"), ("scene.labels > 0", "scene.dropped > 0", "heads: the head of the labels comes with what shipped did"), ("ROWS.head, GREEN);", "ROWS.head, RED);", "heads: the head of the labels in red"),
          ("'the rule', ROWS.rule", "'label', ROWS.rule", "heads: another head for the labels")])
add("  answers.slice(0, scene.answers).forEach(([text, answer], row) => {", "  answers.forEach(([text, answer], row) => {", "rows: every answer is there from the start")
add("  answers.slice(0, scene.answers).forEach(([text, answer], row) => {", "  answers.slice(0, scene.answers - 1).forEach(([text, answer], row) => {", "rows: the last answer never comes")
R1 = "    label_(ctx, short(text, ROWS.letters), ROWS.text, yOf(row), INK);"
each(R1, [("short(text, ROWS.letters)", "text", "rows: a long old ticket is not cut"), ("short(text, ROWS.letters)", "short(text, ROWS.answer)", "rows: an old ticket is cut as an answer is"), ("yOf(row), INK);", "yOf(row));", "rows: the old tickets in grey"), ("ROWS.text, yOf(row)", "ROWS.text, yOf(row + 1)", "rows: the old tickets stand one row lower")])
R2 = "    label_(ctx, short(answer, ROWS.answer), ROWS.says, yOf(row), queues.includes(answer) ? DIM : INK);"
each(R2, [("short(answer, ROWS.answer)", "answer", "rows: a long answer is not cut"), ("queues.includes(answer) ? DIM : INK", "queues.includes(answer) ? INK : DIM", "rows: an answer that names a queue is white, and one that names none is grey"), ("queues.includes(answer) ? DIM : INK", "DIM", "rows: every answer in grey"),
          ("ROWS.says, yOf(row)", "ROWS.says + 2, yOf(row)", "rows: the answers stand further right")])
R3 = "  answers.slice(0, scene.dropped).forEach(([text, answer], row) => label_(ctx, queues.includes(answer) ? 'kept' : 'dropped', ROWS.shipped, yOf(row), queues.includes(answer) ? DIM : RED));"
each(R3, [("answers.slice(0, scene.dropped)", "answers", "rows: what shipped did is there from the start"), ("answers.slice(0, scene.dropped)", "answers.slice(0, scene.answers)", "rows: what shipped did comes with the answers"), ("queues.includes(answer) ? 'kept' : 'dropped'", "queues.includes(answer) ? 'dropped' : 'kept'", "rows: kept and dropped are swapped"),
          ("? 'kept' : 'dropped'", "? 'kept' : 'lost'", "rows: another word for dropped"), ("queues.includes(answer) ? DIM : RED", "RED", "rows: kept in red too"), ("queues.includes(answer) ? DIM : RED", "queues.includes(answer) ? RED : DIM", "rows: kept in red and dropped in grey"),
          ("ROWS.shipped, yOf(row)", "ROWS.shipped, yOf(row) + 1", "rows: what shipped did stands lower")])
R4 = "  answers.slice(0, scene.labels).forEach(([text, answer, label], row) => label_(ctx, label, ROWS.rule, yOf(row), label === other ? GREEN : DIM));"
each(R4, [("answers.slice(0, scene.labels)", "answers", "rows: the labels are there from the start"), ("answers.slice(0, scene.labels)", "answers.slice(0, scene.dropped)", "rows: the labels come with what shipped did"), ("label_(ctx, label, ROWS.rule", "label_(ctx, answer, ROWS.rule", "rows: the label of a row is drawn as its answer"),
          ("label === other ? GREEN : DIM", "GREEN", "rows: every label in green"), ("label === other ? GREEN : DIM", "label === other ? DIM : GREEN", "rows: the label for what could not be placed in grey, and the queues in green"), ("label === other ? GREEN : DIM", "label === other ? GREEN : INK", "rows: the queues in white")])
BOARD = "    bar(ROWS.ticket - 16, ROWS.head - 10, 1, yOf(tickets.length - 1) - ROWS.head + 14, DIM);"
each(BOARD, [("ROWS.ticket - 16", "ROWS.ticket - 14", "board: the line stands further right"), ("ROWS.head - 10", "ROWS.head - 8", "board: the line begins lower"), ("- 10, 1, yOf", "- 10, 2, yOf", "board: the line is thicker"), ("yOf(tickets.length - 1) - ROWS.head + 14", "yOf(tickets.length) - ROWS.head + 14", "board: the line is a row longer"),
             ("yOf(tickets.length - 1) - ROWS.head + 14", "yOf(answers.length - 1) - ROWS.head + 14", "board: the line is as long as the answers"), ("+ 14, DIM);", "+ 14, INK);", "board: the line in white"), ("- ROWS.head + 14", "- ROWS.head + 12", "board: the line ends higher")])
add("    label_(ctx, 'new ticket', ROWS.ticket, ROWS.head);", "    label_(ctx, 'ticket', ROWS.ticket, ROWS.head);", "board: another head for the new tickets")
add("    label_(ctx, 'new ticket', ROWS.ticket, ROWS.head);", "    label_(ctx, 'new ticket', ROWS.ticket, ROWS.head, INK);", "board: the head of the new tickets in white")
add("  if (scene.board) {\n", "  {\n", "board: the second table is there from the start")
H5 = "  if (scene.shippedSays > 0) label_(ctx, 'shipped', ROWS.one, ROWS.head, RED);"
each(H5, [("if (scene.shippedSays > 0) ", "", "board: the head of the first student is there from the start"), ("scene.shippedSays > 0", "scene.tickets > 0", "board: the head of the first student comes with the tickets"), ("ROWS.head, RED);", "ROWS.head, GREEN);", "board: the head of the first student in green"),
          ("'shipped', ROWS.one", "'as shipped', ROWS.one", "board: another head for the first student")])
H6 = "  if (scene.ruleSays > 0) label_(ctx, 'the rule', ROWS.two, ROWS.head, GREEN);"
each(H6, [("if (scene.ruleSays > 0) ", "", "board: the head of the second student is there from the start"), ("scene.ruleSays > 0", "scene.shippedSays > 0", "board: the head of the second student comes with the first"), ("ROWS.head, GREEN);", "ROWS.head, RED);", "board: the head of the second student in red"),
          ("'the rule', ROWS.two", "'rule', ROWS.two", "board: another head for the second student")])
T1 = "  tickets.slice(0, scene.tickets).forEach((text, row) => label_(ctx, short(text, ROWS.letters), ROWS.ticket, yOf(row), INK));"
each(T1, [("tickets.slice(0, scene.tickets)", "tickets", "board: every new ticket is there from the start"), ("short(text, ROWS.letters)", "text", "board: a long new ticket is not cut"), ("yOf(row), INK));", "yOf(row)));", "board: the new tickets in grey"), ("ROWS.ticket, yOf(row)", "ROWS.ticket, yOf(row) + 1", "board: the new tickets stand lower"),
          ("tickets.slice(0, scene.tickets)", "tickets.slice(0, scene.shippedSays)", "board: a new ticket comes with what the first student says")])
T2 = "  shipped.says.slice(0, scene.shippedSays).forEach((label, row) => label_(ctx, label, ROWS.one, yOf(row), RED));"
each(T2, [("shipped.says.slice(0, scene.shippedSays)", "shipped.says", "board: what the first student says is there from the start"), ("shipped.says.slice(", "rule.says.slice(", "board: the first student is drawn with the words of the second"), ("yOf(row), RED));", "yOf(row), DIM));", "board: what the first student says in grey"),
          ("ROWS.one, yOf(row)", "ROWS.two, yOf(row)", "board: what the first student says stands in the last column"), ("shipped.says.slice(0, scene.shippedSays)", "shipped.says.slice(0, scene.tickets)", "board: what the first student says comes with the tickets")])
T3 = "  rule.says.slice(0, scene.ruleSays).forEach((label, row) => label_(ctx, label, ROWS.two, yOf(row), label === other ? GREEN : DIM));"
each(T3, [("rule.says.slice(0, scene.ruleSays)", "rule.says", "board: what the second student says is there from the start"), ("rule.says.slice(", "shipped.says.slice(", "board: the second student is drawn with the words of the first"), ("label === other ? GREEN : DIM", "GREEN", "board: every word of the second student in green"),
          ("label === other ? GREEN : DIM", "label === other ? DIM : GREEN", "board: the label for what could not be placed in grey"), ("rule.says.slice(0, scene.ruleSays)", "rule.says.slice(0, scene.shippedSays)", "board: what the second student says comes with the first")])
L1 = "  say(scene.shippedLearned, `as shipped the student learns from ${several(shipped.rows, 'row', 'rows')}: ${seenSaid(shipped.seen)}`, X_NOTE, ROWS.learned[0], RED);"
each(L1, [("scene.shippedLearned,", "scene.shippedLine,", "learned: the rows of the first student come with its result"), ("several(shipped.rows, 'row', 'rows')", "`${shipped.rows} rows`", "learned: one row of the first student is said in the plural"), ("seenSaid(shipped.seen)", "seenSaid(rule.seen)", "learned: the first student is said to have the rows of the second"),
          ("ROWS.learned[0], RED);", "ROWS.learned[0], GREEN);", "learned: the rows of the first student in green"), ("X_NOTE, ROWS.learned[0]", "X_NOTE + 2, ROWS.learned[0]", "learned: the rows of the first student stand further right"), ("`as shipped the student learns from", "`as shipped the student saw", "learned: other words for the first student")])
L2 = "  say(scene.ruleLearned, `with the rule it learns from ${several(rule.rows, 'row', 'rows')}: ${seenSaid(rule.seen)}`, X_NOTE, ROWS.learned[1], GREEN);"
each(L2, [("scene.ruleLearned,", "scene.shippedLearned,", "learned: the rows of the second student come with those of the first"), ("several(rule.rows, 'row', 'rows')", "`${rule.rows} rows`", "learned: one row of the second student is said in the plural"), ("seenSaid(rule.seen)", "seenSaid(shipped.seen)", "learned: the second student is said to have the rows of the first"),
          ("ROWS.learned[1], GREEN);", "ROWS.learned[1], RED);", "learned: the rows of the second student in red"), ("several(rule.rows,", "several(shipped.rows,", "learned: the second student is counted the rows of the first")])
P1 = "  say(scene.practice, `practice: ${untidyOf(practice)} of ${several(practice.answers.length, 'answer names', 'answers name')} a queue untidily; as shipped ${several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')} the label ${other}`, X_NOTE, 342, AMBER);"
each(P1, [("several(practice.answers.length, 'answer names', 'answers name')", "`${practice.answers.length} answers name`", "practice: one answer is said in the plural"), ("several(practice.answers.length,", "several(answers.length,", "practice: the answers of the lesson are counted"),
          ("several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')", "`${practice.shipped.seen[other] ?? 0} rows have`", "practice: one row under the label is said in the plural"), ("practice.shipped.seen[other] ?? 0,", "practice.shipped.seen[other],", "practice: with no row under the label as shipped nothing is counted"),
          ("practice.shipped.seen[other] ?? 0,", "practice.answer.seen[other] ?? 0,", "practice: what shipped is said to have the rows of the answer"), ("X_NOTE, 342, AMBER);", "X_NOTE, 344, AMBER);", "practice: the first line stands lower"), ("X_NOTE, 342, AMBER);", "X_NOTE, 342, GREEN);", "practice: the first line in green"),
          ("scene.practice, `practice: ${untidyOf", "scene.practiceLine, `practice: ${untidyOf", "practice: the first line comes with the result"), ("the label ${other}`", "the label other`", "practice: the label is always other")])
P2 = "  say(scene.practice, `practice: with the names read whatever their capitals, blanks and full stops, ${several(practice.answer.seen[other] ?? 0, 'row has', 'rows have')} it`, X_NOTE, 364, AMBER);"
each(P2, [("several(practice.answer.seen[other] ?? 0, 'row has', 'rows have')", "`${practice.answer.seen[other] ?? 0} rows have`", "practice: one row left under the label is said in the plural"), ("practice.answer.seen[other] ?? 0,", "practice.answer.seen[other],", "practice: with no row left under the label nothing is counted"),
          ("practice.answer.seen[other] ?? 0,", "practice.shipped.seen[other] ?? 0,", "practice: the answer is said to have the rows of what shipped"), ("X_NOTE, 364, AMBER);", "X_NOTE, 362, AMBER);", "practice: the second line stands higher"), ("X_NOTE, 364, AMBER);", "X_NOTE, 364, RED);", "practice: the second line in red"),
          ("scene.practice, `practice: with the names", "scene.ruleLine, `practice: with the names", "practice: the second line comes with the result of the rule")])
R5 = "  say(scene.shippedLine, `as shipped: ${several(out, 'row', 'rows')} dropped, ${several(Object.keys(shipped.seen).length, 'answer', 'answers')} to give, and ${tickets.length === 1 ? 'the ticket goes' : `all ${tickets.length} tickets go`} to a queue`, X_NOTE, 386, RED);"
each(R5, [("several(out, 'row', 'rows')", "`${out} rows`", "result 1: one dropped row is said in the plural"), ("several(Object.keys(shipped.seen).length, 'answer', 'answers')", "`${Object.keys(shipped.seen).length} answers`", "result 1: one answer is said in the plural"),
          ("Object.keys(shipped.seen).length,", "Object.keys(rule.seen).length,", "result 1: the first student is said to have the answers of the second"), ("tickets.length === 1 ? 'the ticket goes' : ", "", "result 1: one ticket is said as all"), ("`all ${tickets.length} tickets go`", "`all ${told_.length} tickets go`", "result 1: the caught tickets are counted as all"),
          ("X_NOTE, 386, RED);", "X_NOTE, 388, RED);", "result 1: stands lower"), ("X_NOTE, 386, RED);", "X_NOTE, 386, AMBER);", "result 1: in amber"), ("scene.shippedLine,", "scene.shippedLearned,", "result 1: comes with the rows of the first student")])
R6 = "  say(scene.ruleLine, `with the rule: no row dropped, ${several(Object.keys(rule.seen).length, 'answer', 'answers')} to give, and ${told_.length} of ${several(tickets.length, 'ticket goes', 'tickets go')} to a person`, X_NOTE, 404, GREEN);"
each(R6, [("several(Object.keys(rule.seen).length, 'answer', 'answers')", "`${Object.keys(rule.seen).length} answers`", "result 2: one answer is said in the plural"), ("Object.keys(rule.seen).length,", "Object.keys(shipped.seen).length,", "result 2: the second student is said to have the answers of the first"),
          ("several(tickets.length, 'ticket goes', 'tickets go')", "`${tickets.length} tickets go`", "result 2: one ticket is said in the plural"), ("${told_.length} of ${several", "${tickets.length} of ${several", "result 2: every ticket is said to go to a person"), ("X_NOTE, 404, GREEN);", "X_NOTE, 402, GREEN);", "result 2: stands higher"),
          ("X_NOTE, 404, GREEN);", "X_NOTE, 404, RED);", "result 2: in red"), ("scene.ruleLine, `with the rule", "scene.practice, `with the rule", "result 2: comes with the practice variation")])
R7 = "  say(scene.practiceLine, 'practice: an untidy name of a queue is still that queue, and an answer that names two queues places the ticket in none', X_NOTE, 422, AMBER);"
each(R7, [("scene.practiceLine,", "scene.practice,", "result 3: comes with the practice variation"), ("places the ticket in none", "places the ticket nowhere", "result 3: other words"), ("X_NOTE, 422, AMBER);", "X_NOTE, 424, AMBER);", "result 3: stands lower"), ("X_NOTE, 422, AMBER);", "X_NOTE, 422, GREEN);", "result 3: in green"),
          ("X_NOTE, 422, AMBER);", "X_NOTE + 2, 422, AMBER);", "result 3: stands further right")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the line of what shipped in green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 4, RED);", "key: the line of what shipped is thicker")
add("  bar(30, 446, 18, 2, RED);", "  bar(32, 446, 18, 2, RED);", "key: the line of what shipped stands further right")
add("  label_(ctx, 'as shipped', 55, 451);", "  label_(ctx, 'shipped', 55, 451);", "key: other words for what shipped")
add("  label_(ctx, 'as shipped', 55, 451);", "  label_(ctx, 'as shipped', 55, 453);", "key: as shipped stands lower")
add("  label_(ctx, 'as shipped', 55, 451);", "  label_(ctx, 'as shipped', 55, 451, INK);", "key: as shipped in white")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, RED);", "key: the line of the rule in red")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 444, 18, 2, GREEN);", "key: the line of the rule stands higher")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(328, 446, 18, 2, GREEN);", "key: the line of the rule stands further left")
add("  label_(ctx, 'the rule, and what goes to a person', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: other words for the rule")
add("  label_(ctx, 'the rule, and what goes to a person', 355, 451);", "  label_(ctx, 'the rule, and what goes to a person', 353, 451);", "key: the rule stands further left")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, GREEN);", "key: the line of the practice variation in green")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 16, 2, AMBER);", "key: the line of the practice variation is shorter")
add("  bar(778, 446, 18, 2, AMBER);\n", "", "key: the line of the practice variation is missing")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practise', 803, 451);", "key: practice is spelled another way")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 801, 451);", "key: practice stands further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: practice in amber letters")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
