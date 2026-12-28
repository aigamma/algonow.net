"""Deliberate errors for the model of the figure of lesson 167: each is one change of the text of
classNamesModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
P1 = "  classes.forEach((name, place) => { if (place < row.shares.length) paired.set(name, row.shares[place]); });"
each(P1, [("if (place < row.shares.length) ", "", "by place: a class past the last share is paired with nothing"), ("paired.set(name, row.shares[place])", "paired.set(row.classes[place], row.shares[place])", "by place: the shares are paired with the names of the row"),
          ("if (place < row.shares.length) paired.set(", "if (place < row.shares.length && !paired.has(name)) paired.set(", "by place: a class that is named twice keeps its first share"), ("place < row.shares.length", "place <= row.shares.length", "by place: the class after the last share is paired with nothing"),
          ("row.shares[place]); }", "row.shares[row.shares.length - 1 - place]); }", "by place: the shares are paired from the last on"), ("classes.forEach((name, place) =>", "classes.slice(1).forEach((name, place) =>", "by place: the first class is not paired")])
P2 = "  return classes.map((name) => (paired.has(name) ? paired.get(name) : 0));"
each(P2, [("paired.has(name) ? paired.get(name) : 0", "paired.get(name)", "by place: a class that got no share has none at all"), ("paired.get(name) : 0)", "paired.get(name) : 1)", "by place: a class that got no share gets all"), ("return classes.map(", "return [...paired.keys()].map(", "by place: a class that got no share is left out of the target"),
          ("paired.has(name) ? paired.get(name) : 0", "paired.has(name) ? 0 : paired.get(name)", "by place: the shares and the nothing are swapped")])
N1 = "  for (let place = 0; place < Math.min(row.classes.length, row.shares.length); place += 1) {"
each(N1, [("Math.min(row.classes.length, row.shares.length)", "row.classes.length", "by name: a name past the last share is read"), ("Math.min(row.classes.length, row.shares.length)", "row.shares.length", "by name: a share past the last name is read"), ("let place = 0;", "let place = 1;", "by name: the first name is not read")])
N2 = "    const name = Object.hasOwn(renamed, row.classes[place]) ? renamed[row.classes[place]] : row.classes[place];"
each(N2, [("Object.hasOwn(renamed, row.classes[place]) ? renamed[row.classes[place]] : row.classes[place]", "row.classes[place]", "by name: an old name is not read as its new one"), ("Object.hasOwn(renamed, row.classes[place]) ? renamed[row.classes[place]] : row.classes[place]", "renamed[row.classes[place]]", "by name: a name that is not old has no name"),
          ("Object.hasOwn(renamed, row.classes[place])", "row.classes[place] in renamed", "by name: a name is old because the language has something of that name"), ("? renamed[row.classes[place]] : row.classes[place]", "? row.classes[place] : renamed[row.classes[place]]", "by name: the old names and the others are swapped")])
N3 = "    if (!classes.includes(name)) throw named('ValueError', `the row names the class ${name}, which the training code lacks`);"
add(N3 + "\n", "", "by name: a name that the training code lacks is dropped without a word")
each(N3, [("!classes.includes(name)", "!classes.includes(row.classes[place])", "by name: the old name itself is asked for among the classes"), ("'ValueError', `the row names the class ${name}, which", "'KeyError', `the row names the class ${name}, which", "by name: a name that the training code lacks has the name of another error"),
          ("which the training code lacks`", "which is unknown`", "by name: other words for a name that the training code lacks"), ("the class ${name}, which", "the class ${row.classes[place]}, which", "by name: the message has the old name")])
N4 = "    if (said.has(name)) throw named('ValueError', `the row names the class ${name} twice`);"
add(N4 + "\n", "", "by name: of a name that the row has twice the last share is kept")
each(N4, [("'ValueError', `the row names the class ${name} twice`", "'KeyError', `the row names the class ${name} twice`", "by name: a name twice has the name of another error"), ("`the row names the class ${name} twice`", "`the class ${name} is named twice`", "by name: other words for a name twice"),
          ("said.has(name)", "said.has(row.classes[place])", "by name: a class under both its names is not found twice")])
N5 = "    said.set(name, row.shares[place]);"
each(N5, [("said.set(name, row.shares[place])", "said.set(row.classes[place], row.shares[place])", "by name: the share is kept under the old name"), ("row.shares[place]);", "row.shares[0]);", "by name: every name gets the first share")])
N6 = "  if (row.classes.length !== row.shares.length) throw named('ValueError', 'the row has a name or a share too many');"
add(N6 + "\n", "", "by name: a name or a share too many is cut off without a word")
each(N6, [("row.classes.length !== row.shares.length", "row.classes.length < row.shares.length", "by name: a name too many is cut off without a word"), ("row.classes.length !== row.shares.length", "row.classes.length > row.shares.length", "by name: a share too many is cut off without a word"),
          ("'ValueError', 'the row has", "'IndexError', 'the row has", "by name: a name too many has the name of another error"), ("'the row has a name or a share too many'", "'unequal lengths'", "by name: other words for a name too many")])
N7 = "  return classes.map((name) => (said.has(name) ? said.get(name) : 0));"
each(N7, [("said.has(name) ? said.get(name) : 0", "said.get(name)", "by name: a class that the row does not have has no share at all"), ("said.get(name) : 0)", "said.get(name) : 1)", "by name: a class that the row does not have gets all"), ("return classes.map(", "return [...said.keys()].map(", "by name: the target has the order of the row")])
add("export function byName(row, classes, renamed = {}) {", "export function byName(row, classes, renamed = { misc: 'other' }) {", "by name: misc is old unless a table says otherwise")
T1 = "  if (shares.length === 0) throw named('ValueError', 'no shares');"
add(T1 + "\n", "", "top: no shares have a largest one that is none")
each(T1, [("'ValueError', 'no shares'", "'IndexError', 'no shares'", "top: no shares have the name of another error"), ("'no shares'", "'nothing'", "top: other words for no shares")])
T2 = "  const place = shares.indexOf(Math.max(...shares));"
each(T2, [("Math.max(", "Math.min(", "top: the class with the smallest share"), ("shares.indexOf(", "shares.lastIndexOf(", "top: of two equal shares the last is named")])
T3 = "  if (place >= classes.length) throw named('IndexError', `no class ${place} among ${classes.length}`);"
add(T3 + "\n", "", "top: a share without a class has a name that is none")
each(T3, [("place >= classes.length", "place > classes.length", "top: a share just past the last class is given no error"), ("'IndexError'", "'ValueError'", "top: a share without a class has the name of another error"), ("`no class ${place} among ${classes.length}`", "`no class ${classes.length} among ${place}`", "top: the message has its numbers the other way round")])
T4 = "  return [classes[place], shares[place]];"
each(T4, [("[classes[place], shares[place]]", "[shares[place], classes[place]]", "top: the share stands before the class"), ("shares[place]]", "shares[0]]", "top: the first share is given with the class")])
add("const lengthOf = (text) => [...text].length;", "const lengthOf = (text) => text.length;", "room: a name is measured in units and not in characters")
IN = "const isName = (name) => typeof name === 'string' && lengthOf(name) >= 1 && lengthOf(name) <= ROOM.name && !name.includes(' ');"
each(IN, [("typeof name === 'string' && ", "", "room: a name that is no text is taken"), ("lengthOf(name) >= 1 && ", "", "room: a name of nothing is taken"), ("lengthOf(name) <= ROOM.name && ", "", "room: a long name is taken"), (" && !name.includes(' ')", "", "room: a name with a space is taken"), ("lengthOf(name) <= ROOM.name", "lengthOf(name) < ROOM.name", "room: a name of eight characters is refused")])
IR1 = "const isRow = (row, classes) => typeof row.text === 'string' && lengthOf(row.text) >= 1 && lengthOf(row.text) <= ROOM.text && row.classes.length >= 1 && row.classes.length <= classes.length && row.classes.every(isName)"
each(IR1, [("typeof row.text === 'string' && ", "", "room: a text that is no text is taken"), ("lengthOf(row.text) >= 1 && ", "", "room: a text of nothing is taken"), ("lengthOf(row.text) <= ROOM.text && ", "", "room: a long text is taken"), ("row.classes.length >= 1 && ", "", "room: a row without a class is taken"),
           ("row.classes.length <= classes.length && ", "", "room: a row with more names than the training code has classes is taken"), (" && row.classes.every(isName)", "", "room: a row with a name that is none is taken"), ("lengthOf(row.text) <= ROOM.text", "lengthOf(row.text) < ROOM.text", "room: a text of 36 characters is refused"),
           ("row.classes.length <= classes.length", "row.classes.length < classes.length", "room: a row with as many names as the training code has classes is refused")])
IR2 = "  && row.shares.length === row.classes.length && row.shares.every((share) => typeof share === 'number' && share >= 0) && row.shares.reduce((total, share) => total + share, 0) <= 1 + 1e-9;"
each(IR2, [("row.shares.length === row.classes.length && ", "", "room: a row with a share too many is taken on"), ("typeof share === 'number' && ", "", "room: a share that is no number is taken"), (" && share >= 0)", ")", "room: a share below nothing is taken"),
           (" && row.shares.reduce((total, share) => total + share, 0) <= 1 + 1e-9", "", "room: shares that add up to more than one are taken"), ("<= 1 + 1e-9", "< 1 - 1e-9", "room: shares that add up to one are refused"), ("share >= 0", "share > 0", "room: a share of nothing is refused")])
RM = "export const ROOM = { classes: [2, 5], name: 8, rows: [2, 4], text: 36 };"
each(RM, [("classes: [2, 5]", "classes: [1, 5]", "room: one class is taken"), ("classes: [2, 5]", "classes: [3, 5]", "room: two classes are refused"), ("classes: [2, 5]", "classes: [2, 4]", "room: five classes are refused"), ("classes: [2, 5]", "classes: [2, 6]", "room: six classes are taken"), ("name: 8", "name: 7", "room: a name of eight is refused"),
          ("name: 8", "name: 9", "room: a name of nine is taken"), ("rows: [2, 4]", "rows: [1, 4]", "room: one row is taken"), ("rows: [2, 4]", "rows: [3, 4]", "room: two rows are refused"), ("rows: [2, 4]", "rows: [2, 3]", "room: four rows are refused"), ("rows: [2, 4]", "rows: [2, 5]", "room: five rows are taken"),
          ("text: 36", "text: 35", "room: a text of 36 is refused"), ("text: 36", "text: 37", "room: a text of 37 is taken")])
add("const kept = (value) => Math.round(value * 1e9) / 1e9;", "const kept = (value) => Math.round(value * 10) / 10;", "trace: a sum is kept to one place")
add("const kept = (value) => Math.round(value * 1e9) / 1e9;", "const kept = (value) => Math.floor(value * 1e9) / 1e9;", "trace: a sum is cut and not rounded")
B1 = "  if (classes.length < ROOM.classes[0] || classes.length > ROOM.classes[1] || !classes.every(isName) || new Set(classes).size !== classes.length) throw named('ValueError', `${ROOM.classes[0]} to ${ROOM.classes[1]} classes, each once, with names of ${ROOM.name} characters at most without a space`);"
add(B1 + "\n", "", "room: any classes are taken")
each(B1, [("classes.length < ROOM.classes[0] || ", "", "room: too few classes are taken"), ("classes.length > ROOM.classes[1] || ", "", "room: too many classes are taken"), ("!classes.every(isName) || ", "", "room: a class with a name that is none is taken"), (" || new Set(classes).size !== classes.length", "", "room: a class that stands twice is taken"),
          ("'ValueError', `${ROOM.classes[0]} to", "'RangeError', `${ROOM.classes[0]} to", "room: the classes have the name of another error"), ("classes, each once, with names", "classes with names", "room: other words for the classes")])
B2 = "  if (rows.length < ROOM.rows[0] || rows.length > ROOM.rows[1] || ![...rows, practice.row].every((row) => isRow(row, classes))) {"
each(B2, [("rows.length < ROOM.rows[0] || ", "", "room: too few rows are taken"), ("rows.length > ROOM.rows[1] || ", "", "room: too many rows are taken"), (" || ![...rows, practice.row].every((row) => isRow(row, classes))", "", "room: rows that are none are taken"), ("[...rows, practice.row].every(", "rows.every(", "room: the row of the practice variation is not looked at")])
B3 = "    throw named('ValueError', `${ROOM.rows[0]} to ${ROOM.rows[1]} rows and one for the practice variation, each with a text of ${ROOM.text} characters at most, a name for every share, no more names than the training code has classes, and shares that add up to one at most`);"
each(B3, [("'ValueError', `${ROOM.rows[0]}", "'RangeError', `${ROOM.rows[0]}", "room: the rows have the name of another error"), ("a name for every share, no more names", "a name for every share and no more names", "room: other words for the rows")])
add("  let wrong = 0;\n  let fixed = 0;", "  let wrong = 1;\n  let fixed = 0;", "trace: one row too many is counted as read wrong")
add("  let wrong = 0;\n  let fixed = 0;", "  let wrong = 0;\n  let fixed = 1;", "trace: one row too many is counted as read right by name")
add("    const told = top(row.shares, row.classes);", "    const told = top(row.shares, classes);", "trace: the teacher is read by place too")
add("    const old = byPlace(row, classes);", "    const old = byName(row, classes);", "trace: as shipped the row is read by name")
add("    const fresh = byName(row, classes);", "    const fresh = byPlace(row, classes);", "trace: with the rule the row is read by place")
add("    const fresh = byName(row, classes);", "    const fresh = byName(row, classes, practice.renamed);", "trace: the rows of the lesson are read with the old names of the practice variation")
add("    wrong += top(old, classes)[0] !== told[0] ? 1 : 0;", "    wrong += top(old, classes)[0] === told[0] ? 1 : 0;", "trace: the rows that are read right by place are counted as wrong")
add("    wrong += top(old, classes)[0] !== told[0] ? 1 : 0;", "    wrong += top(old, classes)[1] !== told[1] ? 1 : 0;", "trace: a row is wrong when its largest share is another number")
add("    fixed += top(fresh, classes)[0] === told[0] ? 1 : 0;", "    fixed += top(fresh, classes)[0] !== told[0] ? 1 : 0;", "trace: the rows that the rule reads wrong are counted as right")
add("    fixed += top(fresh, classes)[0] === told[0] ? 1 : 0;", "    fixed += top(old, classes)[0] === told[0] ? 1 : 0;", "trace: the rows that are read right by place are counted for the rule")
TR = "    return { text: row.text, classes: row.classes, shares: row.shares, told, shipped: { target: old, top: top(old, classes), sum: kept(old.reduce((total, share) => total + share, 0)) }, rule: { target: fresh, top: top(fresh, classes) } };"
# (No entry takes the sum from the target by name: within the room of the picture no share is dropped either way, so the two sums are one number.)
each(TR, [("shipped: { target: old, top: top(old, classes),", "shipped: { target: fresh, top: top(old, classes),", "trace: the target as shipped is that of the rule"), ("top: top(old, classes), sum", "top: top(fresh, classes), sum", "trace: what a row teaches as shipped is what it teaches with the rule"),
          ("sum: kept(old.reduce((total, share) => total + share, 0))", "sum: kept(Math.max(...old))", "trace: the largest share is taken for the sum"), ("rule: { target: fresh, top: top(fresh, classes) }", "rule: { target: old, top: top(fresh, classes) }", "trace: the target of the rule is that as shipped"),
          ("rule: { target: fresh, top: top(fresh, classes) }", "rule: { target: fresh, top: top(old, classes) }", "trace: what a row teaches with the rule is what it teaches as shipped"), ("told, shipped:", "told: top(old, classes), shipped:", "trace: what the teacher named is what the row teaches by place")])
add("  try { shipped = byName(practice.row, classes); } catch (error) { shipped = { error: error.name }; }", "  try { shipped = byName(practice.row, classes); } catch (error) { shipped = { error: error.message }; }", "trace: the refused row of the practice variation has the words of its error")
add("  try { shipped = byName(practice.row, classes); } catch (error) { shipped = { error: error.name }; }", "  try { shipped = byName(practice.row, classes, practice.renamed); } catch (error) { shipped = { error: error.name }; }", "trace: the practice file as shipped reads old names")
B4 = "  if (Array.isArray(shipped) || practice.row.classes.filter((name) => Object.hasOwn(practice.renamed, name)).length !== 1) throw named('ValueError', 'the picture tells of a row with one old name, which the worked example refuses and the answer reads');"
add(B4 + "\n", "", "room: any row of the practice variation is taken")
each(B4, [("Array.isArray(shipped) || ", "", "room: a practice row that the worked example reads is taken"), (" || practice.row.classes.filter((name) => Object.hasOwn(practice.renamed, name)).length !== 1", "", "room: a practice row that is refused for something else is taken"), (".length !== 1)", ".length < 1)", "room: a practice row with two old names is taken"),
          ("'ValueError', 'the picture tells", "'RangeError', 'the picture tells", "room: the practice story has the name of another error"), ("which the worked example refuses and the answer reads'", "which only the answer reads'", "room: other words for the practice story")])
add("  const answer = byName(practice.row, classes, practice.renamed);", "  const answer = byPlace(practice.row, classes);", "trace: the answer reads the practice row by place")
TP = "  return { classes, rows: traced, wrong, fixed, practice: { renamed: practice.renamed, row: { text: practice.row.text, classes: practice.row.classes, shares: practice.row.shares }, shipped, answer: { target: answer, top: top(answer, classes) } } };"
each(TP, [("wrong, fixed, practice", "wrong: fixed, fixed: wrong, practice", "trace: the two counts are swapped"), ("answer: { target: answer, top: top(answer, classes) }", "answer: { target: answer, top: top(practice.row.shares, practice.row.classes) }", "trace: the answer teaches the old name"),
          ("classes: practice.row.classes, shares", "classes: practice.row.classes.map((name) => practice.renamed[name] ?? name), shares", "trace: the practice row is given with its new names")])

# ---------------------------------------------------------------- the timeline and its words
DU = "const DURATION = { rows: 4.2, place: 4.2, wrong: 4.4, first: 4.4, second: 4.4, both: 4.2, practice: 4.2 };"
each(DU, [("rows: 4.2", "rows: 4.4", "timeline: the rows take longer"), ("place: 4.2", "place: 4.0", "timeline: the reading by place is shorter"), ("wrong: 4.4", "wrong: 4.2", "timeline: the marks are shorter"), ("first: 4.4", "first: 4.6", "timeline: the first step of the rule takes longer"),
          ("second: 4.4", "second: 4.2", "timeline: the second step of the rule is shorter"), ("both: 4.2", "both: 4.4", "timeline: the two results take longer"), ("practice: 4.2", "practice: 5.2", "timeline: the practice variation takes five seconds and more")])
JN = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JN, [("items.length < 2", "items.length < 3", "joined: two items have no and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"), (".join(', ')", ".join(' ')", "joined: no commas"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last"), ("items.slice(0, -1)", "items.slice(0, 1)", "joined: only the first and the last")])
VD = "export const verdict = (pair) => `${pair[0]} ${pair[1].toFixed(2)}`;"
each(VD, [("toFixed(2)", "toFixed(1)", "verdict: a share has one place"), ("`${pair[0]} ${pair[1].toFixed(2)}`", "`${pair[1].toFixed(2)} ${pair[0]}`", "verdict: the share stands before the class"), ("`${pair[0]} ${", "`${pair[0]}: ${", "verdict: a colon after the class")])
MS = "export const misread = (trace) => trace.rows.map((row, place) => place).filter((place) => trace.rows[place].shipped.top[0] !== trace.rows[place].told[0]);"
each(MS, [("shipped.top[0] !== trace.rows[place].told[0]", "shipped.top[0] === trace.rows[place].told[0]", "misread: the rows that are read right"), ("shipped.top[0] !== trace.rows[place].told[0]", "rule.top[0] !== trace.rows[place].told[0]", "misread: the rows that the rule reads wrong"),
          ("trace.rows.map((row, place) => place).filter(", "trace.rows.map((row, place) => place + 1).filter(", "misread: the rows are counted from one")])
add("export const half = (trace) => Math.ceil(trace.rows.length / 2);", "export const half = (trace) => Math.floor(trace.rows.length / 2);", "half: of three rows one is read in the first step")
add("export const half = (trace) => Math.ceil(trace.rows.length / 2);", "export const half = (trace) => trace.rows.length;", "half: every row is read in the first step")
add("export const lowest = (trace) => Math.min(...trace.rows.map((row) => row.shipped.sum));", "export const lowest = (trace) => Math.max(...trace.rows.map((row) => row.shipped.sum));", "lowest: the highest sum")
add("export const lowest = (trace) => Math.min(...trace.rows.map((row) => row.shipped.sum));", "export const lowest = (trace) => trace.rows[0].shipped.sum;", "lowest: the sum of the first row")
ON = "export const oldName = (trace) => { const name = trace.practice.row.classes.find((one) => Object.hasOwn(trace.practice.renamed, one)); return `${name} for ${trace.practice.renamed[name]}`; };"
each(ON, [("`${name} for ${trace.practice.renamed[name]}`", "`${trace.practice.renamed[name]} for ${name}`", "old name: the new name stands first"), ("`${name} for ${", "`${name} and ${", "old name: other words"), ("trace.practice.row.classes.find((one) => Object.hasOwn(trace.practice.renamed, one))", "trace.practice.row.classes[0]", "old name: the first name of the row")])
TA = "export const taught = (trace, way, from, to) => joined(trace.rows.slice(from, to).map((row) => `\"${row.text}\" teaches ${verdict(row[way].top)}`));"
each(TA, [("trace.rows.slice(from, to)", "trace.rows.slice(from)", "taught: the rows up to the last are told"), ("trace.rows.slice(from, to)", "trace.rows.slice(0, to)", "taught: the rows from the first are told"), ("verdict(row[way].top)", "verdict(row.told)", "taught: what the teacher named is told"), ("\" teaches ${", "\": ${", "taught: other words"),
          ("`\"${row.text}\" teaches", "`${row.text} teaches", "taught: the text has no marks around it")])
add("  const size = trace.rows.length;\n  const wrong = misread(trace);\n  push(", "  const size = trace.rows.length + 1;\n  const wrong = misread(trace);\n  push(", "captions: a row too many")
K1 = "  push('rows', `${size} rows that a teacher wrote: a text, the names of its classes, and a share for each name. The training code has ${trace.classes.length} classes of its own, in its own order: ${joined(trace.classes)}.`);"
each(K1, [("has ${trace.classes.length} classes", "has ${size} classes", "captions: the rows are counted as classes"), ("${joined(trace.classes)}.`", "${joined(trace.rows[0].classes)}.`", "captions: the names of the first row are told as the classes of the training code"), ("and a share for each name.", "and a share for each.", "captions: other words in the first"),
          ("order: ${joined(trace.classes)}", "order: ${trace.classes.join(', ')}", "captions: the classes are joined with commas alone")])
K2 = "  push('place', `As shipped the training code takes the shares by place: the first share for its first class, and so on, whatever name the row has for it. ${taught(trace, 'shipped', 0, size)}.`);"
each(K2, [("taught(trace, 'shipped', 0, size)", "taught(trace, 'rule', 0, size)", "captions: the second caption tells what the rule teaches"), ("taught(trace, 'shipped', 0, size)", "taught(trace, 'shipped', 0, half(trace))", "captions: the second caption tells half of the rows"), ("push('place', `As shipped", "push('wrong', `As shipped", "captions: the second caption stands in the third beat")])
K3 = "  push('wrong', `That is another class than the teacher named, in ${wrong.length} of ${size} rows: ${joined(wrong.map((place) => `\"${trace.rows[place].text}\", where the teacher named ${trace.rows[place].told[0]}`))}. No row adds up to less than ${lowest(trace).toFixed(2)}, so no sum shows it.`);"
each(K3, [("in ${wrong.length} of ${size} rows", "in ${size} of ${wrong.length} rows", "captions: the two numbers of rows are swapped"), ("named ${trace.rows[place].told[0]}`", "named ${trace.rows[place].shipped.top[0]}`", "captions: the class as shipped is told as what the teacher named"),
          ("lowest(trace).toFixed(2)", "lowest(trace).toFixed(1)", "captions: the lowest sum has one place"), ("in ${wrong.length} of", "in ${trace.fixed} of", "captions: the rows that the rule reads right are counted as wrong"), ("`\"${trace.rows[place].text}\", where", "`\"${trace.rows[0].text}\", where", "captions: the first row is named for every row that is read wrong")])
K4 = "  push('first', `The rule takes each share by its name. ${taught(trace, 'rule', 0, half(trace))}. A class that the row does not have gets nothing.`);"
each(K4, [("taught(trace, 'rule', 0, half(trace))", "taught(trace, 'shipped', 0, half(trace))", "captions: the fourth caption tells what the rows teach by place"), ("taught(trace, 'rule', 0, half(trace))", "taught(trace, 'rule', 0, size)", "captions: the fourth caption tells every row")])
K5 = "  push('second', `The same for the rest: ${taught(trace, 'rule', half(trace), size)}. The order in which a row was written does not matter any more.`);"
each(K5, [("taught(trace, 'rule', half(trace), size)", "taught(trace, 'shipped', half(trace), size)", "captions: the fifth caption tells what the rows teach by place"), ("taught(trace, 'rule', half(trace), size)", "taught(trace, 'rule', 0, size)", "captions: the fifth caption tells every row")])
K6 = "  push('both', `Read by place: another class than the teacher named, in ${wrong.length} of ${size} rows. Read by name: the class that the teacher named, in ${trace.fixed} of ${size}, and a name that the training code lacks is refused in place of being read as something else.`);"
each(K6, [("in ${wrong.length} of ${size} rows.", "in ${trace.fixed} of ${size} rows.", "captions: the sixth caption counts the rows read right as read wrong"), ("in ${trace.fixed} of ${size}, and", "in ${wrong.length} of ${size}, and", "captions: the sixth caption counts the rows read wrong for the rule"), ("in ${trace.fixed} of ${size}, and", "in ${trace.fixed} of ${trace.classes.length}, and", "captions: the classes are counted as rows")])
K7 = "  push('practice', `Practice variation: the row \"${trace.practice.row.text}\" still says ${oldName(trace)}. As shipped it is refused; with the answer, which reads an old name under its new one, it teaches ${verdict(trace.practice.answer.top)}.`);"
each(K7, [("${trace.practice.row.text}", "${trace.rows[0].text}", "captions: the first row is named as the practice row"), ("still says ${oldName(trace)}.", "still says ${trace.practice.row.classes[0]}.", "captions: the first name of the practice row is told as its old name"), ("verdict(trace.practice.answer.top)", "verdict(trace.rows[0].rule.top)", "captions: the practice row teaches what the first row teaches")])
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "timeline: a gap between the beats")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part grows past its full strength")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part has less than no strength before its moment")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every part takes twice as long")
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "places: the lines of text begin further right")
BD = "export const BANDS = { top: 92, high: 58, text: 12, shipped: 28, rule: 44, names: 12, old: 18, fresh: 34, bar: 8, wide: 100, left: 300, pitch: 112, head: 78, mark: 14, markTop: 20, markSize: 8 };"
each(BD, [("top: 92", "top: 94", "places: the bands begin lower"), ("high: 58", "high: 56", "places: the bands stand closer"), ("text: 12", "text: 13", "places: the text of a row stands lower"), ("shipped: 28", "shipped: 27", "places: what a row teaches as shipped stands higher"), ("rule: 44", "rule: 45", "places: what a row teaches with the rule stands lower"),
          ("names: 12", "names: 11", "places: the names of a row stand higher"), ("old: 18", "old: 19", "places: the shares as written stand lower"), ("fresh: 34", "fresh: 33", "places: the shares by name stand higher"), ("bar: 8", "bar: 7", "places: a bar is lower"), ("wide: 100", "wide: 90", "places: a share of one is a shorter bar"),
          ("left: 300", "left: 302", "places: the places of the classes begin further right"), ("pitch: 112", "pitch: 110", "places: the places of the classes stand closer"), ("head: 78", "head: 76", "places: the classes of the training code stand higher"), ("mark: 14", "mark: 16", "places: the marks stand further right"),
          ("markTop: 20", "markTop: 22", "places: the marks stand lower"), ("markSize: 8", "markSize: 7", "places: the marks are smaller")])
add("export const slotX = (place) => BANDS.left + BANDS.pitch * place;", "export const slotX = (place) => BANDS.left + BANDS.pitch * (place + 1);", "places: every class is one place to the right")
add("export const bandTop = (row) => BANDS.top + BANDS.high * row;", "export const bandTop = (row) => BANDS.top + BANDS.high * (row + 1);", "places: every row is one band lower")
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
add("  const first = half(trace);\n  return {", "  const first = half(trace) - 1;\n  return {", "scene: a row fewer is read in the first step of the rule")
SR = "  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,"
each(SR, [("beat: beat.kind", "beat: beatIndex", "scene: the beat is told by its number"), ("caption: beat.caption", "caption: timeline.beats[0].caption", "scene: every beat has the first caption"), ("{ t, beatIndex,", "{ t: elapsed, beatIndex,", "scene: the moment is not kept inside the animation")])
for field, kind, what in (("shown", "rows", "the rows"), ("read", "place", "the rows that are read by place")):
    L = f"    {field}: Math.ceil(state('{kind}', 0.45, 2.4) * trace.rows.length),"
    each(L, [(f"state('{kind}', 0.45, 2.4)", f"state('{kind}', 0.25, 2.4)", f"scene: {what} come early"), (f"state('{kind}', 0.45, 2.4)", f"state('{kind}', 0.45, 3.0)", f"scene: {what} take longer"), ("Math.ceil(", "Math.floor(", f"scene: {what} come one late"), ("* trace.rows.length", "* 4", f"scene: {what} are four whatever the input"),
             (f"state('{kind}',", f"state('{'place' if kind == 'rows' else 'rows'}',", f"scene: {what} come in another beat")])
for field, kind, start, what in (("marks", "wrong", "0.4", "the marks"), ("oldResult", "wrong", "1.6", "the result as shipped"), ("newResult", "both", "0.4", "the result of the rule"), ("practiceLine", "practice", "0.4", "the lines of the practice variation"), ("practiceResult", "practice", "2.6", "the result of the practice variation")):
    L = f"    {field}: state('{kind}', {start}, 0.5),"
    other = {"wrong": "first", "both": "practice", "practice": "both"}[kind]
    each(L, [(f"'{kind}', {start}, 0.5", f"'{kind}', {float(start) + 0.2:.2f}, 0.5", f"scene: {what} come late"), (f"'{kind}', {start}, 0.5", f"'{kind}', {float(start) - 0.2:.2f}, 0.5", f"scene: {what} come early"), (f"{start}, 0.5)", f"{start}, 1.0)", f"scene: {what} take twice as long"), (f"state('{kind}',", f"state('{other}',", f"scene: {what} come in another beat")])
MV = "    moved: trace.rows.map((row, place) => (place < first ? state('first', 0.45 + 1.7 * place, 1.3) : state('second', 0.45 + 1.7 * (place - first), 1.3))),"
each(MV, [("place < first ?", "place <= first ?", "scene: a row too many is read in the first step"), ("state('first', 0.45 + 1.7 * place, 1.3)", "state('first', 0.45, 1.3)", "scene: the rows of the first step go at once"), ("state('first', 0.45 + 1.7 * place, 1.3)", "state('first', 0.25 + 1.7 * place, 1.3)", "scene: the rows of the first step go early"),
          ("state('first', 0.45 + 1.7 * place, 1.3)", "state('first', 0.45 + 1.7 * place, 1.6)", "scene: the rows of the first step take longer"), ("state('second', 0.45 + 1.7 * (place - first), 1.3)", "state('second', 0.45 + 1.7 * place, 1.3)", "scene: the rows of the second step wait for the places of the first"),
          ("state('second', 0.45 + 1.7 * (place - first), 1.3)", "state('second', 0.65 + 1.7 * (place - first), 1.3)", "scene: the rows of the second step go late"), ("state('second', 0.45 + 1.7 * (place - first), 1.3)", "state('second', 0.45 + 1.7 * (place - first), 1.0)", "scene: the rows of the second step are faster"),
          ("state('second', 0.45", "state('first', 0.45", "scene: every row goes in the first step"), ("? state('first', 0.45 + 1.7 * place, 1.3) : state('second'", "? state('second', 0.45 + 1.7 * place, 1.3) : state('second'", "scene: the rows of the first step go in the second")])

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
TI = "  label_(ctx, `rows that teach another class than the teacher named: ${wrong.length} of ${size} by place, ${size - trace.fixed} by name`, X_NOTE, 30, INK, 13);"
each(TI, [("${wrong.length} of ${size} by place", "${size} of ${wrong.length} by place", "heading: the two numbers are swapped"), ("${size - trace.fixed} by name", "${trace.fixed} by name", "heading: the rows that the rule reads right are counted"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 12", "heading: smaller"), ("X_NOTE, 30, INK", "X_NOTE, 30, DIM", "heading: grey"),
          ("X_NOTE, 30,", "X_NOTE, 32,", "heading: lower"), ("the teacher named: ${", "the teacher named, ${", "heading: other words"), ("X_NOTE, 30, INK, 13", "X_NOTE + 2, 30, INK, 13", "heading: further right"), ("${wrong.length} of", "${trace.wrong + 1} of", "heading: a row too many is counted")])
SU = "  label_(ctx, 'a row has the names of its classes and a share for each; the training code has its own list, in its own order', X_NOTE, 50, DIM);"
each(SU, [("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "second line: white"), ("X_NOTE, 50,", "X_NOTE, 52,", "second line: lower"), ("in its own order'", "in its order'", "second line: other words"), ("X_NOTE, 50, DIM", "X_NOTE + 2, 50, DIM", "second line: further right")])
HD = "  label_(ctx, 'the training code:', X_NOTE, BANDS.head);"
each(HD, [("'the training code:'", "'the training code'", "head: no colon"), ("X_NOTE, BANDS.head);", "X_NOTE, BANDS.head, INK);", "head: its label is white"), ("X_NOTE, BANDS.head", "X_NOTE + 2, BANDS.head", "head: its label is further right")])
HC = "  trace.classes.forEach((name, place) => label_(ctx, name, slotX(place), BANDS.head, INK));"
each(HC, [("BANDS.head, INK", "BANDS.head, DIM", "head: the classes are grey"), ("slotX(place), BANDS.head", "slotX(place) + 2, BANDS.head", "head: the classes stand further right"), ("trace.classes.forEach(", "trace.rows[0].classes.forEach(", "head: the names of the first row stand as the classes of the training code"),
          ("slotX(place), BANDS.head, INK", "slotX(place), BANDS.head + 2, INK", "head: the classes stand lower")])
RW1 = "  trace.rows.slice(0, scene.shown).forEach((row, place) => {"
each(RW1, [("trace.rows.slice(0, scene.shown)", "trace.rows", "rows: every row is there from the start"), ("trace.rows.slice(0, scene.shown)", "trace.rows.slice(0, scene.read)", "rows: the rows come with the reading by place")])
add("    const isRead = place < scene.read;", "    const isRead = place <= scene.read;", "rows: a row is read by place one too early")
add("    const isRead = place < scene.read;", "    const isRead = scene.read > 0;", "rows: every row is read by place with the first")
RW2 = "    label_(ctx, row.text, X_NOTE, y + BANDS.text, INK);"
each(RW2, [("BANDS.text, INK", "BANDS.text, DIM", "rows: the text of a row is grey"), ("X_NOTE, y + BANDS.text", "X_NOTE + 2, y + BANDS.text", "rows: the text of a row is further right"), ("row.text, X_NOTE", "trace.rows[0].text, X_NOTE", "rows: every row has the text of the first")])
RW3 = "    row.classes.forEach((name, slot) => label_(ctx, name, slotX(slot), y + BANDS.names));"
each(RW3, [("y + BANDS.names));", "y + BANDS.names, INK));", "rows: the names of a row are white"), ("slotX(slot), y + BANDS.names", "slotX(slot) + 2, y + BANDS.names", "rows: the names of a row stand further right"), ("row.classes.forEach(", "trace.classes.forEach(", "rows: every row has the names of the training code"),
           ("slotX(slot), y", "slotX(trace.classes.indexOf(name)), y", "rows: the names of a row stand over the classes that they name")])
RW4 = "    row.shares.forEach((share, slot) => bar(slotX(slot), y + BANDS.old, BANDS.wide * share, BANDS.bar, isRead ? RED : TRACK));"
each(RW4, [("isRead ? RED : TRACK", "isRead ? TRACK : RED", "rows: the bars are red before the row is read"), ("isRead ? RED : TRACK", "RED", "rows: the bars are red from the start"), ("BANDS.wide * share, BANDS.bar", "BANDS.wide * share, BANDS.bar + 1", "rows: a bar is higher"), ("BANDS.wide * share", "BANDS.wide * (1 - share)", "rows: a bar is as wide as what is left"),
           ("bar(slotX(slot), y + BANDS.old", "bar(slotX(slot) + 1, y + BANDS.old", "rows: a bar stands one to the right"), ("bar(slotX(slot), y + BANDS.old", "bar(slotX(trace.classes.indexOf(row.classes[slot])), y + BANDS.old", "rows: the shares as written stand under the classes of their names"), ("y + BANDS.old,", "y + BANDS.fresh,", "rows: the shares as written stand in the line of the rule")])
RW5 = "    if (isRead) label_(ctx, `as shipped: ${verdict(row.shipped.top)}`, X_NOTE, y + BANDS.shipped, RED);"
each(RW5, [("verdict(row.shipped.top)", "verdict(row.rule.top)", "rows: as shipped a row says what it teaches with the rule"), ("verdict(row.shipped.top)", "verdict(row.told)", "rows: as shipped a row says what the teacher named"), ("y + BANDS.shipped, RED", "y + BANDS.shipped, GREEN", "rows: what a row teaches as shipped is green"),
           ("`as shipped: ${", "`shipped: ${", "rows: other words for what a row teaches as shipped"), ("X_NOTE, y + BANDS.shipped", "X_NOTE + 2, y + BANDS.shipped", "rows: what a row teaches as shipped is further right"), ("if (isRead) label_", "label_", "rows: a row says what it teaches as shipped before it is read")])
MK = "  faded(scene.marks, () => wrong.forEach((place) => bar(BANDS.mark, bandTop(place) + BANDS.markTop, BANDS.markSize, BANDS.markSize, RED)));"
each(MK, [("faded(scene.marks,", "faded(scene.oldResult,", "marks: the marks come with the first result"), ("wrong.forEach(", "trace.rows.map((row, place) => place).forEach(", "marks: every row has a mark"), ("BANDS.markSize, RED", "BANDS.markSize, GREEN", "marks: the marks are green"),
          ("BANDS.markSize, BANDS.markSize, RED", "BANDS.markSize, BANDS.markSize + 1, RED", "marks: a mark is higher than it is wide"), ("bandTop(place) + BANDS.markTop", "bandTop(place)", "marks: a mark stands at the top of its band"), ("wrong.forEach(", "wrong.slice(0, 1).forEach(", "marks: only the first row that is read wrong has a mark")])
add("    const gone = scene.moved[place];\n    if (!(gone > 0)) return;", "    const gone = scene.moved[place];\n    if (!(gone >= 0)) return;", "rule: the shares of a row stand in green before they go")
add("    const gone = scene.moved[place];\n    if (!(gone > 0)) return;", "    const gone = scene.moved[0];\n    if (!(gone > 0)) return;", "rule: every row goes with the first")
FR = "      bar(from + (slotX(trace.classes.indexOf(row.classes[slot])) - from) * gone, y + BANDS.fresh, BANDS.wide * share, BANDS.bar, GREEN);"
each(FR, [("* gone, y", ", y", "rule: a share stands under the class of its name at once"), ("* gone, y", "* 0, y", "rule: a share stays at its place"), ("slotX(trace.classes.indexOf(row.classes[slot]))", "slotX(row.classes.indexOf(trace.classes[slot]))", "rule: a share goes to where its class stands in the row"), ("BANDS.bar, GREEN", "BANDS.bar, RED", "rule: the shares by name are red"),
          ("y + BANDS.fresh,", "y + BANDS.old,", "rule: the shares by name stand in the line of the shares as written"), ("BANDS.wide * share, BANDS.bar", "BANDS.wide * share, BANDS.bar - 1", "rule: a bar by name is lower"), ("BANDS.wide * share", "BANDS.wide * row.rule.target[slot]", "rule: a bar is as wide as the share of the class of its place"),
          ("* gone, y", "* gone * gone, y", "rule: a share starts slowly")])
add("      const from = slotX(slot);", "      const from = slotX(0);", "rule: every share starts at the first place")
RV = "    if (gone >= 1) label_(ctx, `the rule: ${verdict(row.rule.top)}`, X_NOTE, y + BANDS.rule, GREEN);"
each(RV, [("gone >= 1", "gone > 0", "rule: a row says what it teaches before its shares have arrived"), ("verdict(row.rule.top)", "verdict(row.shipped.top)", "rule: a row says what it teaches as shipped"), ("y + BANDS.rule, GREEN", "y + BANDS.rule, RED", "rule: what a row teaches with the rule is red"),
          ("`the rule: ${", "`rule: ${", "rule: other words for what a row teaches"), ("X_NOTE, y + BANDS.rule", "X_NOTE + 2, y + BANDS.rule", "rule: what a row teaches is further right"), ("y + BANDS.rule,", "y + BANDS.shipped,", "rule: what a row teaches with the rule stands in the line as shipped")])
P1 = "  say(scene.practiceLine, `practice: \"${trace.practice.row.text}\" still says ${oldName(trace)}; as shipped the row is refused`, X_NOTE, 342, AMBER);"
each(P1, [("say(scene.practiceLine, `practice: \"${", "say(scene.practiceResult, `practice: \"${", "practice: the first line comes with the result"), ("${trace.practice.row.text}", "${trace.rows[0].text}", "practice: the first line names the first row"), ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"),
          ("X_NOTE, 342, AMBER", "X_NOTE, 342, RED", "practice: the first line is red"), ("; as shipped the row is refused`", "`", "practice: the first line is shorter"), ("still says ${oldName(trace)};", "still says ${trace.practice.row.classes[0]};", "practice: the first line tells the first name of the row")])
P2 = "  say(scene.practiceLine, `practice: with the answer it teaches ${verdict(trace.practice.answer.top)}`, X_NOTE, 364, AMBER);"
each(P2, [("say(scene.practiceLine, `practice: with", "say(scene.practiceResult, `practice: with", "practice: the second line comes with the result"), ("verdict(trace.practice.answer.top)", "verdict(trace.rows[0].rule.top)", "practice: the second line tells the first row"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"),
          ("X_NOTE, 364, AMBER", "X_NOTE, 364, GREEN", "practice: the second line is green"), ("with the answer it teaches", "the answer teaches", "practice: other words in the second line")])
R1 = "  say(scene.oldResult, `as shipped: another class than the teacher named in ${wrong.length} of ${size} rows, and no row adds up to less than ${lowest(trace).toFixed(2)}`, X_NOTE, 386, RED);"
each(R1, [("say(scene.oldResult,", "say(scene.newResult,", "results: the result as shipped comes with that of the rule"), ("in ${wrong.length} of ${size} rows", "in ${trace.fixed} of ${size} rows", "results: the first result counts the rows that the rule reads right"), ("lowest(trace).toFixed(2)", "lowest(trace).toFixed(1)", "results: the lowest sum has one place"),
          ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result is lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green"), ("and no row adds up to less than", "and no row has less than", "results: other words in the first result"), ("of ${size} rows, and", "of ${trace.classes.length} rows, and", "results: the first result counts the classes as rows")])
R2 = "  say(scene.newResult, `with the rule: the class that the teacher named in ${trace.fixed} of ${size} rows`, X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newResult,", "say(scene.oldResult,", "results: the result of the rule comes with that as shipped"), ("in ${trace.fixed} of", "in ${wrong.length} of", "results: the second result counts the rows that are read wrong"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result is lower"),
          ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red"), ("`with the rule: ", "`the rule: ", "results: other words in the second result")])
R3 = "  say(scene.practiceResult, 'practice: an old name of a class is read under its new name', X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the result of the practice variation comes with its lines"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the third result is lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the third result is green"), (" under its new name'", " under its new one'", "results: other words in the third result")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the first mark is green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 447, 18, 2, RED);", "key: the first mark is lower")
add("  label_(ctx, 'as shipped: the shares by place', 55, 451);", "  label_(ctx, 'as shipped', 55, 451);", "key: the first label is shorter")
add("  label_(ctx, 'as shipped: the shares by place', 55, 451);", "  label_(ctx, 'as shipped: the shares by place', 57, 451);", "key: the first label is further right")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, AMBER);", "key: the second mark is amber")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 20, 2, GREEN);", "key: the second mark is longer")
add("  label_(ctx, 'the rule: each share by its name', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: the second label is shorter")
add("  label_(ctx, 'the rule: each share by its name', 355, 451);", "  label_(ctx, 'the rule: each share by its name', 355, 452);", "key: the second label is lower")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, RED);", "key: the third mark is red")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(776, 446, 18, 2, AMBER);", "key: the third mark is further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice variation', 803, 451);", "key: the third label is longer")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: the third label is amber")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
