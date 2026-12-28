"""Deliberate errors for the model of the figure of lesson 158: each is one change of the text of
streamDecodeModel.js that the figure tests must notice. An entry is (old, new, what)."""

E = []


def add(old, new, what):
    E.append((old, new, what))


def each(line, changes):
    """Several errors in one line of the model."""
    for part, other, what in changes:
        assert part in line, (part, what)
        add(line, line.replace(part, other), what)


# ---------------------------------------------------------------- the port of the encoding
add("export const MARK = '\\ufffd';", "export const MARK = '?';", "mark: a question mark is taken for the mark")
add("const named = (name, message) => { const error = new Error(message); error.name = name; return error; };", "const named = (name, message) => { const error = new Error(message); return error; };", "errors: an error has no name of its own")
add("const named = (name, message) => { const error = new Error(message); error.name = name; return error; };", "const named = (name, message) => { const error = new Error(name); error.name = name; return error; };", "errors: an error has its name as its message")
add("    if (point >= 0xd800 && point <= 0xdfff) throw named('UnicodeEncodeError', 'surrogates not allowed');\n", "", "encoded: half of a pair of surrogates is taken for a character")
add("    if (point >= 0xd800 && point <= 0xdfff) throw named('UnicodeEncodeError', 'surrogates not allowed');", "    if (point >= 0xd800 && point <= 0xdfff) throw named('ValueError', 'surrogates not allowed');", "encoded: half of a pair of surrogates has the name of another error")
add("    if (point < 0x80) bytes.push(point);", "    if (point < 0x100) bytes.push(point);", "encoded: an accented letter is one byte")
add("    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));", "    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x1f));", "encoded: the second byte of a character of two loses a bit")
add("    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));", "    else if (point < 0x1000) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));", "encoded: some characters of three bytes get two")
E3 = "    else if (point < 0x10000) bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));"
each(E3, [("0xe0 | (point >> 12)", "0xc0 | (point >> 12)", "encoded: a character of three bytes begins like one of two"), ("0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f)", "0x80 | (point & 0x3f), 0x80 | ((point >> 6) & 0x3f)", "encoded: the last two bytes of a character of three are swapped"),
          ("point < 0x10000", "point < 0x20000", "encoded: a character of four bytes gets three")])
E4 = "    else bytes.push(0xf0 | (point >> 18), 0x80 | ((point >> 12) & 0x3f), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));"
each(E4, [("0xf0 | (point >> 18)", "0xf0", "encoded: the first byte of a character of four bytes has no bits of it"), ("0x80 | ((point >> 12) & 0x3f), ", "", "encoded: a character of four bytes loses its second byte")])

# ---------------------------------------------------------------- the port of the decoder
S1 = "    if (first < 0x80) { pieces.push({ start: place, end: place + 1, text: String.fromCodePoint(first) }); place += 1; continue; }"
each(S1, [("first < 0x80", "first < 0xc0", "scan: a byte that goes on with a character is taken for a letter"), ("end: place + 1, text: String.fromCodePoint(first)", "end: place + 2, text: String.fromCodePoint(first)", "scan: a plain letter is given two bytes"),
          ("String.fromCodePoint(first)", "String.fromCodePoint(first + 1)", "scan: every plain letter is the next one")])
S2 = "    if (first >= 0xc2 && first <= 0xdf) { more = 1; point = first & 0x1f; }"
each(S2, [("first >= 0xc2", "first >= 0xc0", "scan: the two first bytes that no character has are taken"), ("more = 1;", "more = 2;", "scan: a character of two bytes waits for a third"), ("point = first & 0x1f;", "point = first & 0x0f;", "scan: a character of two bytes loses a bit of its first byte")])
S3 = "    else if (first >= 0xe0 && first <= 0xef) { more = 2; point = first & 0x0f; if (first === 0xe0) low = 0xa0; if (first === 0xed) high = 0x9f; }"
each(S3, [("more = 2;", "more = 1;", "scan: a character of three bytes ends after two"), (" if (first === 0xe0) low = 0xa0;", "", "scan: a character of three bytes that is written too long is taken"), (" if (first === 0xed) high = 0x9f;", "", "scan: half of a pair of surrogates is taken"),
          ("first <= 0xef", "first <= 0xee", "scan: the last first byte of three is refused"), ("point = first & 0x0f;", "point = first & 0x07;", "scan: a character of three bytes loses a bit of its first byte")])
S4 = "    else if (first >= 0xf0 && first <= 0xf4) { more = 3; point = first & 0x07; if (first === 0xf0) low = 0x90; if (first === 0xf4) high = 0x8f; }"
each(S4, [("more = 3;", "more = 2;", "scan: a character of four bytes ends after three"), (" if (first === 0xf0) low = 0x90;", "", "scan: a character of four bytes that is written too long is taken"), (" if (first === 0xf4) high = 0x8f;", "", "scan: a character past the last one is taken"),
          ("first <= 0xf4", "first <= 0xf7", "scan: first bytes past the last one are taken"), ("first <= 0xf4", "first <= 0xf3", "scan: the last first byte of four is refused")])
S5 = "    else { pieces.push({ start: place, end: place + 1, text: MARK, reason: 'invalid start byte' }); place += 1; continue; }"
each(S5, [("reason: 'invalid start byte'", "reason: 'invalid continuation byte'", "scan: a byte that cannot begin a character has the other reason"), ("text: MARK, reason: 'invalid start byte' }); place += 1;", "text: MARK, reason: 'invalid start byte' }); place += 2;", "scan: the byte after a bad first byte is passed over"),
          ("text: MARK, reason: 'invalid start byte'", "text: '', reason: 'invalid start byte'", "scan: a bad first byte leaves no mark")])
S6 = "        if (!final) return { pieces, kept: bytes.length - place };"
each(S6, [("if (!final)", "if (final)", "scan: bytes are kept when the stream is over, and marked when it goes on"), ("kept: bytes.length - place", "kept: 1", "scan: one byte is kept, however many wait"), ("kept: bytes.length - place", "kept: bytes.length - next", "scan: no byte is counted as kept")])
add("        reason = 'unexpected end of data';", "        reason = 'invalid continuation byte';", "scan: a stream that ends inside a character has another reason")
S7 = "      } else if (bytes[next] < (seen === 0 ? low : 0x80) || bytes[next] > (seen === 0 ? high : 0xbf)) reason = 'invalid continuation byte';"
each(S7, [("bytes[next] < (seen === 0 ? low : 0x80)", "bytes[next] < 0x80", "scan: the lower bound of a second byte is never narrowed"), ("bytes[next] > (seen === 0 ? high : 0xbf)", "bytes[next] > 0xbf", "scan: the upper bound of a second byte is never narrowed"),
          ("(seen === 0 ? low : 0x80)", "low", "scan: the narrow lower bound holds for every later byte too"), ("(seen === 0 ? high : 0xbf)", "high", "scan: the narrow upper bound holds for every later byte too"), ("reason = 'invalid continuation byte';", "reason = 'invalid start byte';", "scan: a byte that cannot go on has the other reason"),
          ("bytes[next] > (seen === 0 ? high : 0xbf)", "bytes[next] >= (seen === 0 ? high : 0xbf)", "scan: the highest byte that can go on is refused")])
S8 = "      else { point = (point << 6) | (bytes[next] & 0x3f); next += 1; }"
each(S8, [("(point << 6)", "(point << 5)", "scan: the bits of a character are put together wrongly"), ("(bytes[next] & 0x3f)", "(bytes[next] & 0x1f)", "scan: a byte that goes on gives a bit too few")])
S9 = "    pieces.push(reason === null ? { start: place, end: next, text: String.fromCodePoint(point) } : { start: place, end: next, text: MARK, reason });"
each(S9, [("{ start: place, end: next, text: MARK, reason }", "{ start: place, end: next + 1, text: MARK, reason }", "scan: a mark takes the byte after it too"), ("{ start: place, end: next, text: MARK, reason }", "{ start: place, end: next, text: MARK }", "scan: a mark has no reason"),
          ("reason === null ? {", "reason !== null ? {", "scan: a whole character is a mark and a broken one a character"), ("{ start: place, end: next, text: String.fromCodePoint(point) }", "{ start: place, end: place + 1, text: String.fromCodePoint(point) }", "scan: every character is given one byte")])
add("    place = next;\n  }\n  return { pieces, kept: 0 };", "    place = next + 1;\n  }\n  return { pieces, kept: 0 };", "scan: the byte after a character is passed over")
add("    let next = place + 1, reason = null;", "    let next = place, reason = null;", "scan: the first byte is looked at again as a second")
add("    for (let seen = 0; seen < more && reason === null; seen += 1) {", "    for (let seen = 0; seen < more; seen += 1) {", "scan: the bytes after a bad one are still taken as part of the character")
add("const textOf = (pieces) => pieces.map((piece) => piece.text).join('');", "const textOf = (pieces) => pieces.map((piece) => piece.text).join(' ');", "text: a blank between the characters")

# ---------------------------------------------------------------- the functions of the lesson
R = "  for (const cut of [...cuts, bytes.length]) { reads.push(bytes.slice(start, cut)); start = cut; }"
each(R, [("[...cuts, bytes.length]", "cuts", "reads: the bytes after the last cut are lost"), ("bytes.slice(start, cut)", "bytes.slice(start, cut + 1)", "reads: a read has the first byte of the next one too"), (" start = cut; }", " }", "reads: every read begins at the start"),
         ("bytes.slice(start, cut)", "bytes.slice(0, cut)", "reads: every read has all the bytes before its cut"), (" start = cut; }", " start = cut + 1; }", "reads: the byte after a cut is lost")])
add("  let start = 0;\n  for (const cut of [...cuts, bytes.length])", "  let start = 1;\n  for (const cut of [...cuts, bytes.length])", "reads: the first byte is lost")
DA = "export const decodedAlone = (reads) => reads.map((read) => textOf(scan(read, true).pieces));"
each(DA, [("scan(read, true)", "scan(read, false)", "alone: the bytes of an unfinished character vanish without a mark"), ("reads.map((read) =>", "reads.slice(0, 1).map((read) =>", "alone: only the first read is decoded"), ("textOf(scan(read, true).pieces)", "textOf(scan(read, true).pieces.filter((piece) => !piece.reason))", "alone: bytes that cannot be read vanish without a mark")])
ST = "    const data = [...waiting, ...read];"
each(ST, [("[...waiting, ...read]", "[...read, ...waiting]", "in step: the bytes that were kept are put after the new ones"), ("[...waiting, ...read]", "[...read]", "in step: the bytes that were kept are forgotten")])
add("    const from = done - waiting.length;", "    const from = done;", "in step: a character that began in the read before is placed too far right")
add("    const { pieces, kept } = scan(data, false);", "    const { pieces, kept } = scan(data, true);", "in step: every read is taken for the last")
add("    done += read.length;\n", "    done += data.length;\n", "in step: the bytes that were kept are counted twice")
ST2 = "    rows.push({ pieces: pieces.map((piece) => ({ ...piece, start: piece.start + from, end: piece.end + from })), kept });"
each(ST2, [("start: piece.start + from, end: piece.end + from", "start: piece.start, end: piece.end", "in step: a piece is placed in its read, not in the stream"), ("})), kept });", "})), kept: 0 });", "in step: no byte is said to wait")])
add("    waiting = data.slice(data.length - kept);", "    waiting = data.slice(data.length - kept + 1);", "in step: one byte fewer is kept than waits")
add("    waiting = data.slice(data.length - kept);", "    waiting = [];", "in step: nothing is kept for the next read")
ST3 = "  return { rows, last: scan(waiting, true).pieces.map((piece) => ({ ...piece, start: piece.start + done - waiting.length, end: piece.end + done - waiting.length })) };"
each(ST3, [("scan(waiting, true)", "scan(waiting, false)", "in step: the end of the stream adds nothing"), ("start: piece.start + done - waiting.length, end: piece.end + done - waiting.length", "start: piece.start, end: piece.end", "in step: what the end of the stream adds is placed at the start"),
           ("last: scan(waiting, true).pieces.map(", "last: scan([], true).pieces.map(", "in step: the bytes that still wait at the end are forgotten")])
DS = "  const bad = [...rows.flatMap((row) => row.pieces), ...last].find((piece) => piece.reason);"
each(DS, [(", ...last]", "]", "in step: a stream that ends inside a character is no error"), ("[...rows.flatMap((row) => row.pieces), ...last]", "[...last]", "in step: a byte that is no UTF-8 in a read is no error"), ("[...rows.flatMap((row) => row.pieces), ...last]", "[...last, ...rows.flatMap((row) => row.pieces)]", "in step: the reason is that of the end of the stream when a read is bad too")])
add("  if (bad) throw named('UnicodeDecodeError', bad.reason);\n", "", "in step: bytes that cannot be read are not an error")
add("  if (bad) throw named('UnicodeDecodeError', bad.reason);", "  if (bad) throw named('UnicodeDecodeError', 'unexpected end of data');", "in step: every error has the reason of a stream that ends early")
add("  if (bad) throw named('UnicodeDecodeError', bad.reason);", "  if (bad) throw named('ValueError', bad.reason);", "in step: the error has another name")
add("  return rows.map((row) => textOf(row.pieces));\n}\n// relayed", "  return [rows.map((row) => textOf(row.pieces)).join('')];\n}\n// relayed", "in step: one text for the whole stream")
add("  if (how === 'shipped') return decodedInStep(reads);", "  if (how === 'answer') return decodedInStep(reads);", "relayed: the two versions are swapped")
RL = "  return [...rows.map((row) => textOf(row.pieces)), textOf(last)];"
each(RL, [(", textOf(last)]", "]", "relayed: the end of the stream has no text"), (", textOf(last)]", ", '']", "relayed: the end of the stream adds an empty text, whatever waits"), ("[...rows.map((row) => textOf(row.pieces)), textOf(last)]", "[rows.map((row) => textOf(row.pieces)).join(''), textOf(last)]", "relayed: one text for all reads"),
          ("textOf(row.pieces))", "textOf(row.pieces.filter((piece) => !piece.reason)))", "relayed: bytes that cannot be read vanish without a mark")])
add("export const marks = (texts) => texts.join('').split(MARK).length - 1;", "export const marks = (texts) => texts.join('').split(MARK).length;", "marks: one too many")
add("export const marks = (texts) => texts.join('').split(MARK).length - 1;", "export const marks = (texts) => texts.filter((text) => text === MARK).length;", "marks: only a text that is a mark and nothing else counts")
add("export const marks = (texts) => texts.join('').split(MARK).length - 1;", "export const marks = (texts) => texts.join('').length;", "marks: every character counts as a mark")
add("    if (error.name !== 'UnicodeDecodeError') throw error;\n", "", "told: every error is taken for that of the decoder")
add("    return `UnicodeDecodeError: ${error.message}`;", "    return `UnicodeDecodeError`;", "told: the error is told without its reason")
add("    return `UnicodeDecodeError: ${error.message}`;", "    return [];", "told: an error is told as no texts")
A1 = "  const quote = text.includes(\"'\") && !text.includes('\"') ? '\"' : \"'\";"
each(A1, [(" && !text.includes('\"')", "", "ascii: double quotes also for a text that has both kinds"), ("? '\"' : \"'\";", "? \"'\" : '\"';", "ascii: the two kinds of quotes are swapped")])
add("    if (character === quote || character === '\\\\') out += `\\\\${character}`;", "    if (character === quote) out += `\\\\${character}`;", "ascii: a backslash is written once")
add("    if (character === quote || character === '\\\\') out += `\\\\${character}`;", "    if (character === '\\\\') out += `\\\\${character}`;", "ascii: a quote inside its own kind is not marked")
add("  const short = { '\\n': 'n', '\\r': 'r', '\\t': 't' };", "  const short = { '\\n': 'n', '\\r': 'r' };", "ascii: a tab is written as its number")
add("  const short = { '\\n': 'n', '\\r': 'r', '\\t': 't' };", "  const short = { '\\n': 'r', '\\r': 'n', '\\t': 't' };", "ascii: the two ends of a line are swapped")
add("    else if (point >= 0x20 && point < 0x7f) out += character;", "    else if (point >= 0x20 && point <= 0x7f) out += character;", "ascii: the last character of ASCII, which cannot be printed, is written as it is")
add("    else if (point >= 0x20 && point < 0x7f) out += character;", "    else if (point < 0x7f) out += character;", "ascii: a character under the blank is written as it is")
add("    else if (point >= 0x20 && point < 0x7f) out += character;", "    else if (point >= 0x20 && point <= 0xff) out += character;", "ascii: an accented letter is written as it is")
add("    else if (point <= 0xff) out += `\\\\x${digits(point, 2)}`;", "    else if (point <= 0xff) out += `\\\\u${digits(point, 4)}`;", "ascii: a small number is written with four digits")
add("    else if (point <= 0xffff) out += `\\\\u${digits(point, 4)}`;", "    else if (point <= 0xffff) out += `\\\\U${digits(point, 8)}`;", "ascii: a number of four digits is written with eight")
add("    else if (point <= 0xffff) out += `\\\\u${digits(point, 4)}`;", "    else if (point <= 0xfffff) out += `\\\\u${digits(point, 4)}`;", "ascii: a large number is written after a small u")
add("    else out += `\\\\U${digits(point, 8)}`;", "    else out += `\\\\U${digits(point, 6)}`;", "ascii: a large number is written with six digits")
add("  const digits = (point, width) => point.toString(16).padStart(width, '0');", "  const digits = (point, width) => point.toString(16).toUpperCase().padStart(width, '0');", "ascii: the digits of a number in capital letters")
add("  const digits = (point, width) => point.toString(16).padStart(width, '0');", "  const digits = (point, width) => point.toString(10).padStart(width, '0');", "ascii: a number is written in tens")
add("  return `${quote}${out}${quote}`;", "  return out;", "ascii: a text without its quotes")

# ---------------------------------------------------------------- the trace
G1 = "  if (bytes.length === 0 || bytes.length > CELLS.room) throw named('ValueError', `one to ${CELLS.room} bytes`);"
each(G1, [("bytes.length === 0 || ", "", "trace: a reply of no bytes is taken"), ("bytes.length > CELLS.room", "bytes.length >= CELLS.room", "trace: forty bytes are refused"), ("bytes.length > CELLS.room", "bytes.length > CELLS.room + 1", "trace: forty one bytes are taken")])
G2 = "  if (cuts.some((cut, place) => !Number.isInteger(cut) || cut <= (place === 0 ? 0 : cuts[place - 1]) || cut >= bytes.length)) throw named('ValueError', 'the cuts are in order, each inside the bytes');"
each(G2, [("!Number.isInteger(cut) || ", "", "trace: a cut between two whole numbers is taken"), ("cut <= (place === 0 ? 0 : cuts[place - 1])", "cut < (place === 0 ? 0 : cuts[place - 1])", "trace: a cut at the start, or the same cut twice, is taken"),
          (" || cut >= bytes.length", "", "trace: a cut at the end of the bytes is taken"), ("cut <= (place === 0 ? 0 : cuts[place - 1])", "cut <= 0", "trace: cuts that are not in order are taken"), ("cut >= bytes.length", "cut > bytes.length", "trace: a cut that leaves a last read of no bytes is taken")])
G3 = "  if (!Number.isInteger(data.early) || data.early < 1 || data.early > reads.length) throw named('ValueError', 'the stream stops after one of its reads');"
each(G3, [("!Number.isInteger(data.early) || ", "", "trace: a stop between two reads is taken"), ("data.early < 1 || ", "", "trace: a stop before the first read is taken"), (" || data.early > reads.length", "", "trace: a stop after more reads than there are is taken"),
          ("data.early > reads.length", "data.early >= reads.length", "trace: a stop after the last read is refused")])
add("  if (Object.keys(data.practice).length === 0) throw named('ValueError', 'the practice variation has a stream');\n", "", "trace: a practice variation without a stream is taken")
add("  const alone = decodedAlone(reads), inStep = decodedInStep(reads);", "  const alone = decodedInStep(reads), inStep = decodedInStep(reads);", "trace: the rule is recorded as what shipped")
add("  const alone = decodedAlone(reads), inStep = decodedInStep(reads);", "  const alone = decodedAlone(reads), inStep = decodedAlone(reads);", "trace: what shipped is recorded as the rule")
add("  const waits = stepped(reads).rows.map((row) => row.kept);", "  const waits = stepped(reads).rows.map((row) => row.pieces.length);", "trace: the characters of a read are counted as the bytes that wait")
P1 = "    practice[name] = { reads: stream, shipped: told((given) => relayed(given, 'shipped'), stream), answer: told((given) => relayed(given, 'answer'), stream) };"
each(P1, [("shipped: told((given) => relayed(given, 'shipped'), stream)", "shipped: told((given) => relayed(given, 'answer'), stream)", "trace: the practice file as shipped is recorded with the answer"), ("answer: told((given) => relayed(given, 'answer'), stream)", "answer: told((given) => relayed(given, 'shipped'), stream)", "trace: the answer is recorded as the practice file ships"),
          ("{ reads: stream, shipped:", "{ reads: [], shipped:", "trace: the reads of a practice stream are not recorded"), ("answer: told((given) => relayed(given, 'answer'), stream)", "answer: relayed(stream, 'answer').slice(0, -1)", "trace: the answer is recorded without its last text")])
T1 = "  return { reply: data.reply, bytes, cuts, characters: scan(bytes, true).pieces.map((piece) => [piece.text, piece.start, piece.end]),"
each(T1, [("[piece.text, piece.start, piece.end]", "[piece.text, piece.start, piece.start + 1]", "trace: every character is recorded with one byte"), ("{ reply: data.reply, bytes, cuts,", "{ reply: data.reply, bytes, cuts: [],", "trace: the cuts are not recorded"), ("[piece.text, piece.start, piece.end]", "[piece.text, piece.end, piece.start]", "trace: a character is recorded from its end to its start")])
T2 = "    reads: reads.map((read, place) => { const row = { start, end: start + read.length, alone: alone[place], marks: marks([alone[place]]), step: inStep[place], kept: waits[place] }; start += read.length; return row; }),"
each(T2, [("end: start + read.length,", "end: read.length,", "trace: a read ends at its length, not at its place"), ("alone: alone[place], marks", "alone: inStep[place], marks", "trace: the text of the rule is recorded as that of what shipped"), ("marks: marks([alone[place]])", "marks: marks(alone)", "trace: every read has the marks of all reads"),
          ("step: inStep[place]", "step: alone[place]", "trace: the text of what shipped is recorded as that of the rule"), ("kept: waits[place]", "kept: waits[0]", "trace: every read has the bytes that wait after the first"), (" start += read.length; return row; }", " return row; }", "trace: every read begins at the start"),
          ("marks: marks([alone[place]])", "marks: marks([inStep[place]])", "trace: the marks of the rule are recorded for what shipped")])
T3 = "    shipped: { text: alone.join(''), marks: marks(alone) }, rule: { text: inStep.join(''), marks: marks(inStep), same: inStep.join('') === data.reply },"
each(T3, [("shipped: { text: alone.join(''), marks: marks(alone) }", "shipped: { text: alone.join(''), marks: marks(inStep) }", "trace: what shipped is recorded without marks"), ("rule: { text: inStep.join(''), marks: marks(inStep)", "rule: { text: inStep.join(''), marks: marks(alone)", "trace: the rule is recorded with the marks of what shipped"),
          ("same: inStep.join('') === data.reply", "same: alone.join('') === data.reply", "trace: what shipped is compared with the reply"), ("shipped: { text: alone.join('')", "shipped: { text: alone.join(' ')", "trace: the texts as shipped are joined with blanks"), ("rule: { text: inStep.join('')", "rule: { text: data.reply.toUpperCase()", "trace: the text of the rule is not what the decoder gave")])
T4 = "    early: { reads: data.early, result: told(decodedInStep, reads.slice(0, data.early)) }, practice };"
each(T4, [("reads.slice(0, data.early)", "reads", "trace: the stream that stops early is decoded to its end"), ("reads.slice(0, data.early)", "reads.slice(0, data.early - 1)", "trace: the stream stops one read earlier than it says"), ("result: told(decodedInStep,", "result: told(decodedAlone,", "trace: the stream that stops early is decoded as shipped")])

# ---------------------------------------------------------------- the timeline and its words
D = "const DURATION = { reply: 4.2, reads: 4.2, shipped: 4.4, step: 4.4, rule: 4.2, early: 4.4, practice: 4.2 };"
each(D, [("reply: 4.2", "reply: 4.4", "timeline: a longer first beat"), ("reads: 4.2", "reads: 4.4", "timeline: a longer second beat"), ("shipped: 4.4", "shipped: 4.2", "timeline: a shorter third beat"), ("step: 4.4", "step: 4.2", "timeline: a shorter fourth beat"),
         ("rule: 4.2", "rule: 4.4", "timeline: a longer fifth beat"), ("early: 4.4", "early: 4.2", "timeline: a shorter sixth beat"), ("practice: 4.2 }", "practice: 4.4 }", "timeline: a longer last beat")])
PU = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PU, [("start: t,", "start: 0,", "timeline: every beat starts at nothing"), ("t += DURATION[kind]; };", "t += 4.2; };", "timeline: every beat moves the clock by 4.2 seconds"), ("{ kind, caption, start: t,", "{ kind, caption: kind, start: t,", "timeline: a beat has its kind as its caption")])
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second of nothing after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);", "export const several = (count, single, many) => (count <= 1 ? `1 ${single}` : `${count} ${many}`);", "words: nothing is counted as one")
add("export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);", "export const several = (count, single, many) => `${count} ${many}`;", "words: one thing in the plural")
J = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(J, [("items.slice(0, -1).join(', ')", "items.slice(0, -1).join(' and ')", "words: and between all items of a row"), ("${items[items.length - 1]}", "${items[0]}", "words: a row ends with its first item"), ("items.slice(0, -1)", "items.slice(0, 1)", "words: a row of three loses its second item"),
         ("items.length < 2 ? items.join('')", "items.length < 3 ? items.join(', ')", "words: two items with a comma")])
W1 = "  for (const [text, start, end] of trace.characters) if (end - start > 1) seen.set(text, end - start);"
each(W1, [("if (end - start > 1) ", "", "words: a plain letter is told as a character of several bytes"), ("seen.set(text, end - start)", "seen.set(text, end)", "words: the place where a character ends is told as its bytes"),
          ("end - start > 1", "end - start > 2", "words: a character of two bytes is not told as one of several")])
add("  return [...seen];\n};", "  return trace.characters.filter(([text, start, end]) => end - start > 1).map(([text, start, end]) => [text, end - start]);\n};", "words: a character that comes twice is named twice")
CC = "export const cutCharacter = (trace, place) => { const found = trace.characters.find(([text, start, end]) => start < place && place < end); return found ? found[0] : null; };"
each(CC, [("start < place && place < end", "start <= place && place < end", "words: a cut before a character is said to fall inside it"), ("start < place && place < end", "start < place && place <= end", "words: a cut after a character is said to fall inside it"), ("return found ? found[0] : null;", "return found ? found[0] : '';", "words: a cut between two characters has an empty character"),
          ("found ? found[0] : null", "found ? trace.characters[0][0] : null", "words: every cut is said to fall inside the first character")])
IC = "export const insideCuts = (trace) => trace.cuts.map((cut) => [cut, cutCharacter(trace, cut)]).filter(([cut, character]) => character !== null);"
each(IC, [(".filter(([cut, character]) => character !== null)", "", "words: every cut is counted as one inside a character"), ("[cut, cutCharacter(trace, cut)]", "[cut + 1, cutCharacter(trace, cut)]", "words: a cut is told one byte too far")])
add("export const mostKept = (trace) => Math.max(...trace.reads.map((read) => read.kept));", "export const mostKept = (trace) => Math.min(...trace.reads.map((read) => read.kept));", "words: the fewest bytes that wait are told as the most")
add("export const mostKept = (trace) => Math.max(...trace.reads.map((read) => read.kept));", "export const mostKept = (trace) => trace.reads.reduce((total, read) => total + read.kept, 0);", "words: all bytes that ever waited are told as the most at once")
add("export const failed = (result) => typeof result === 'string';", "export const failed = (result) => typeof result !== 'string';", "words: texts are taken for an error and an error for texts")
add("export const reasonOf = (result) => result.slice(result.indexOf(': ') + 2);", "export const reasonOf = (result) => result.slice(result.indexOf(': '));", "words: the reason begins with a colon")
add("export const reasonOf = (result) => result.slice(result.indexOf(': ') + 2);", "export const reasonOf = (result) => result;", "words: the name of the error is told twice")
add("export const shown = (texts) => texts.map(ascii).join(', ');", "export const shown = (texts) => texts.map(ascii).join(' ');", "words: the texts of a stream without commas")
add("export const shown = (texts) => texts.map(ascii).join(', ');", "export const shown = (texts) => texts.join(', ');", "words: the texts of a stream as they are, not as ASCII")
PO = "export const practiceOf = (trace) => { const name = Object.keys(trace.practice).find((one) => failed(trace.practice[one].shipped)) ?? Object.keys(trace.practice)[0]; return { name, ...trace.practice[name] }; };"
each(PO, [(".find((one) => failed(trace.practice[one].shipped)) ?? Object.keys(trace.practice)[0]", "[0]", "words: the first practice stream is told, whether it is an error or not"), ("failed(trace.practice[one].shipped)", "!failed(trace.practice[one].shipped)", "words: the first practice stream that is no error is told"),
          ("return { name, ...trace.practice[name] };", "return { name: 'stream', ...trace.practice[name] };", "words: the practice stream has no name of its own")])
add("  const kept = reads.map((read, place) => [place + 1, read.kept]).filter(([number, count]) => count > 0);", "  const kept = reads.map((read, place) => [place + 1, read.kept]);", "captions: a read after which nothing waits is told too")
add("  const kept = reads.map((read, place) => [place + 1, read.kept]).filter(([number, count]) => count > 0);", "  const kept = reads.map((read, place) => [place, read.kept]).filter(([number, count]) => count > 0);", "captions: the reads are numbered from 0 where bytes wait")
add("  const stop = reads[trace.early.reads - 1].end, practice = practiceOf(trace);", "  const stop = reads[0].end, practice = practiceOf(trace);", "captions: the stream is told to stop after its first read")
C1 = "  push('reply', `The reply has ${several(trace.characters.length, 'character', 'characters')} and ${several(trace.bytes.length, 'byte', 'bytes')}. ${broad.length"
each(C1, [("several(trace.characters.length, 'character', 'characters')", "several(trace.bytes.length, 'character', 'characters')", "captions: the bytes are told as the characters"), ("several(trace.bytes.length, 'byte', 'bytes')", "several(trace.characters.length, 'byte', 'bytes')", "captions: the characters are told as the bytes"),
          ("${broad.length", "${!broad.length", "captions: a reply with wide characters is told to have none")])
C2 = "    ? `${joined(broad.slice(0, 3).map(([text, size]) => `${text} is ${size} bytes`))}${broad.length > 3 ? `, and ${several(broad.length - 3, 'more character has', 'more characters have')} several bytes too` : ''}. Every other character is one byte.`"
each(C2, [("broad.slice(0, 3)", "broad.slice(0, 2)", "captions: only two wide characters are named"), ("broad.length > 3 ?", "broad.length > 2 ?", "captions: three wide characters are told to be more than were named"), ("several(broad.length - 3,", "several(broad.length,", "captions: the wide characters that were named are counted again"),
          ("`${text} is ${size} bytes`", "`${text} is ${size + 1} bytes`", "captions: a wide character is told with one byte too many"), ("broad.slice(0, 3)", "broad", "captions: every wide character is named, however many there are")])
C3 = "  push('reads', `The network hands the bytes over in ${several(reads.length, 'read', 'reads')}, cut wherever it happens. ${cuts.length === 0 ? 'Here nothing is cut.' : (inside.length"
each(C3, [("several(reads.length, 'read', 'reads')", "several(cuts.length, 'read', 'reads')", "captions: the cuts are told as the reads"), ("cuts.length === 0 ?", "cuts.length !== 0 ?", "captions: a stream with cuts is told to have none"), (": (inside.length", ": (!inside.length", "captions: cuts inside a character are told as none")])
C4 = "    ? `${inside.length} of the ${several(cuts.length, 'cut', 'cuts')} ${inside.length === 1 ? 'falls' : 'fall'} inside a character: ${joined(inside.map(([cut, character]) => `the cut after byte ${cut} inside ${character}`))}.`"
each(C4, [("`${inside.length} of the", "`${cuts.length} of the", "captions: every cut is told to fall inside a character"), ("inside.length === 1 ? 'falls' : 'fall'", "inside.length === 1 ? 'fall' : 'falls'", "captions: falls and fall are swapped"), ("after byte ${cut} inside", "after byte ${cut - 1} inside", "captions: a cut is told one byte too early")])
add("    : `None of the ${several(cuts.length, 'cut', 'cuts')} falls inside a character.`)}`);", "    : `None of the ${several(reads.length, 'cut', 'cuts')} falls inside a character.`)}`);", "captions: the reads are told as the cuts when none falls inside")
C5 = "  push('shipped', `What shipped turned each read into text alone. The bytes of a character before a cut are one mark, and each byte of it after the cut is a mark of its own. ${trace.shipped.marks === 0"
each(C5, [("trace.shipped.marks === 0", "trace.shipped.marks !== 0", "captions: a text with marks is told to have none")])
C6 = "    ? 'Here no character is cut, and the text has no mark.' : `The customer gets ${several(trace.shipped.marks, 'mark', 'marks')} where ${joined([...new Set(inside.map(([cut, character]) => character))])} ${new Set(inside.map(([cut, character]) => character)).size === 1 ? 'was' : 'were'}.`}`);"
each(C6, [("several(trace.shipped.marks, 'mark', 'marks')", "several(inside.length, 'mark', 'marks')", "captions: the cuts inside a character are told as the marks"), (".size === 1 ? 'was' : 'were'", ".size === 1 ? 'were' : 'was'", "captions: was and were are swapped"),
          ("several(trace.shipped.marks, 'mark', 'marks')", "several(trace.rule.marks, 'mark', 'marks')", "captions: the marks of the rule are told for what shipped")])
C7 = "    ? kept.map(([number, count]) => `After read ${number} it keeps ${several(count, 'byte', 'bytes')}, and ${cutCharacter(trace, reads[number - 1].end)} comes with read ${number + 1}.`).join(' ') : 'Here no read ends inside a character, so nothing waits.'}`);"
each(C7, [("comes with read ${number + 1}", "comes with read ${number}", "captions: a character is told to come with the read that cut it"), ("several(count, 'byte', 'bytes')", "several(number, 'byte', 'bytes')", "captions: the number of a read is told as the bytes that it keeps"),
          ("cutCharacter(trace, reads[number - 1].end)", "cutCharacter(trace, reads[0].end)", "captions: every kept byte is told to belong to the character at the first cut"), (".join(' ')", ".join('')", "captions: no blank between the sentences about kept bytes")])
add("  push('step', `The rule has one decoder for the whole stream. It gives back the characters that are complete, and keeps the bytes of an unfinished one. ${kept.length", "  push('step', `The rule has one decoder for the whole stream. It gives back the characters that are complete, and keeps the bytes of an unfinished one. ${!kept.length", "captions: bytes that wait are told as none")
C8 = "  push('rule', `With the rule the text has ${several(trace.rule.marks, 'mark', 'marks')} and is the reply as it was sent. ${kept.length"
each(C8, [("several(trace.rule.marks, 'mark', 'marks')", "several(trace.shipped.marks, 'mark', 'marks')", "captions: the marks of what shipped are told for the rule"), ("${kept.length", "${!kept.length", "captions: under the rule bytes that waited are told as none")])
C9 = "    ? `A bar stands under each byte that waited. No more than ${several(mostKept(trace), 'byte', 'bytes')} waited, and only until the next read.` : 'No byte had to wait.'}`);"
each(C9, [("several(mostKept(trace), 'byte', 'bytes')", "several(kept.length, 'byte', 'bytes')", "captions: the reads after which bytes wait are told as the most bytes that wait")])
C10 = "  push('early', `When the stream is over, the decoder is told so. ${failed(trace.early.result)"
each(C10, [("${failed(trace.early.result)", "${!failed(trace.early.result)", "captions: an early stop inside a character is told as one between two")])
C11 = "    ? `A stream that stops after ${several(trace.early.reads, 'read', 'reads')} ends inside ${cutCharacter(trace, stop)}: the decoder raises UnicodeDecodeError, ${reasonOf(trace.early.result)}, and half a reply is not passed off as a whole one.`"
each(C11, [("several(trace.early.reads, 'read', 'reads')", "several(reads.length, 'read', 'reads')", "captions: the stream is told to stop after all its reads"), ("ends inside ${cutCharacter(trace, stop)}", "ends inside ${cutCharacter(trace, trace.cuts[0])}", "captions: the early stop is told inside the character at the first cut"),
           ("${reasonOf(trace.early.result)},", "${trace.early.result},", "captions: the name of the error is told twice for the early stop")])
add("    : `A stream that stops after ${several(trace.early.reads, 'read', 'reads')} ends between two characters, and the decoder has nothing to say against it.`}`);", "    : `A stream that stops after ${several(reads.length, 'read', 'reads')} ends between two characters, and the decoder has nothing to say against it.`}`);", "captions: a harmless stop is told after all reads")
C12 = "  push('practice', `Practice variation: a byte that is no UTF-8 should not cost the customer the rest of the reply. As the file ships, the stream named ${practice.name} ${failed(practice.shipped)"
each(C12, [("${failed(practice.shipped)", "${!failed(practice.shipped)", "captions: a practice stream that raises is told as texts")])
C13 = "    ? `raises UnicodeDecodeError, ${reasonOf(practice.shipped)}` : `comes as ${shown(practice.shipped)}`}. With the change it comes as ${shown(practice.answer)}.`);"
each(C13, [("With the change it comes as ${shown(practice.answer)}", "With the change it comes as ${shown(practice.answer.slice(0, -1))}", "captions: the answer is told without its last text"), ("`comes as ${shown(practice.shipped)}`", "`comes as ${shown(practice.answer)}`", "captions: the answer is told as what ships"),
           ("${reasonOf(practice.shipped)}`", "${reasonOf(trace.early.result)}`", "captions: the practice stream has the reason of the early stop")])

# ---------------------------------------------------------------- the scene
GR = "export const CELLS = { room: 40, from: 90, cell: 20, reply: 84, bytes: 104, read: 124, shipped: 166, rule: 208, top: 92, foot: 130, box: 12, inset: 3, waited: 214, stop: 220, note: 252 };"
each(GR, [("room: 40,", "room: 39,", "cells: room for thirty nine bytes"), ("from: 90,", "from: 92,", "cells: the cells begin further right"), ("cell: 20,", "cell: 19,", "cells: narrower cells"), ("reply: 84,", "reply: 86,", "cells: the reply stands lower"), ("bytes: 104,", "bytes: 102,", "cells: the bytes stand higher"),
          ("read: 124,", "read: 126,", "cells: the numbers of the reads stand lower"), ("shipped: 166,", "shipped: 164,", "cells: the row of what shipped stands higher"), ("rule: 208,", "rule: 210,", "cells: the row of the rule stands lower"), ("top: 92,", "top: 90,", "cells: the lines begin higher"),
          ("foot: 130,", "foot: 132,", "cells: the lines end lower"), ("box: 12,", "box: 10,", "cells: lower red boxes"), ("inset: 3,", "inset: 2,", "cells: wider boxes and bars"), ("waited: 214,", "waited: 216,", "cells: the bars of the bytes that waited stand lower"),
          ("stop: 220,", "stop: 222,", "cells: the bar of the early stop stands lower"), ("note: 252 }", "note: 250 }", "cells: the line of the early stop stands higher")])
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "cells: the texts at the left begin further right")
add("export const xOf = (byte) => CELLS.from + CELLS.cell * byte;", "export const xOf = (byte) => CELLS.from + CELLS.cell * (byte + 1);", "cells: every byte stands one cell to the right")
add("export const middle = (start, end) => CELLS.from + CELLS.cell * (start + end) / 2;", "export const middle = (start, end) => CELLS.from + CELLS.cell * start;", "cells: a character stands at the left edge of its first cell")
add("export const middle = (start, end) => CELLS.from + CELLS.cell * (start + end) / 2;", "export const middle = (start, end) => CELLS.from + CELLS.cell * end;", "cells: a character stands at the right edge of its last cell")
add("export const hex = (byte) => byte.toString(16).padStart(2, '0');", "export const hex = (byte) => byte.toString(16);", "cells: a small byte has one digit")
add("export const hex = (byte) => byte.toString(16).padStart(2, '0');", "export const hex = (byte) => byte.toString(16).toUpperCase().padStart(2, '0');", "cells: the digits of a byte in capital letters")
add("export const hex = (byte) => byte.toString(16).padStart(2, '0');", "export const hex = (byte) => byte.toString(10).padStart(2, '0');", "cells: a byte is written in tens")

add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not held at the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not held at the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat is still on at the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: after the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time of a beat is counted from the start of the animation")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the animation is never finished")
add("  const finished = t >= timeline.duration;", "  const finished = t >= timeline.duration - 1;", "scene: the animation is finished a second early")
STA = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STA, [("beatIndex > indexOf_(kind) ? 1 :", "beatIndex > indexOf_(kind) ? 0 :", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0));", "ramp(local, from, duration) : 1));", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, 0, duration)", "scene: a part comes at the start of its beat")])
SI = "  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);"
each(SI, [("beatIndex > indexOf_(kind) || ", "", "scene: a mark is gone after its beat"), ("local >= from);", "local >= 0);", "scene: a mark comes at the start of its beat")])
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part grows past its full strength")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part has less than nothing before its moment")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every part takes twice its time")
add("  const count = trace.reads.length;\n  return { t, beatIndex,", "  const count = 4;\n  return { t, beatIndex,", "scene: four reads whatever their number")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: every beat has the caption of the first")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time of the scene is not held inside the animation")
F1 = "    bytes: Math.ceil(state('reply', 0.4, 2.4) * trace.bytes.length),"
each(F1, [("Math.ceil(", "Math.floor(", "scene: a byte comes when its time is over, not when it begins"), ("0.4, 2.4)", "0.2, 2.4)", "scene: the bytes begin earlier"), ("0.4, 2.4)", "0.4, 2.0)", "scene: the bytes come faster"), ("0.4, 2.4)", "0.4, 2.8)", "scene: the bytes come slower"),
          ("* trace.bytes.length)", "* 40)", "scene: forty bytes whatever their number"), ("state('reply',", "state('reads',", "scene: the bytes come with the reads")])
F2 = "    reads: Math.ceil(state('reads', 0.4, 1.8) * count),"
each(F2, [("Math.ceil(", "Math.round(", "scene: a read comes in the middle of its time"), ("0.4, 1.8)", "0.6, 1.8)", "scene: the reads begin later"), ("0.4, 1.8)", "0.4, 1.5)", "scene: the reads come faster"), ("0.4, 1.8)", "0.4, 2.1)", "scene: the reads come slower"), ("state('reads',", "state('reply',", "scene: the reads come with the bytes")])
F3 = "    shipped: Math.ceil(state('shipped', 0.4, 1.8) * count),"
each(F3, [("Math.ceil(", "Math.floor(", "scene: the text of a read as shipped comes when its time is over"), ("0.4, 1.8)", "0.2, 1.8)", "scene: what shipped begins earlier"), ("0.4, 1.8)", "0.4, 1.5)", "scene: what shipped comes faster"), ("0.4, 1.8)", "0.4, 2.1)", "scene: what shipped comes slower"),
          ("state('shipped',", "state('reads',", "scene: what shipped comes with the reads")])
F4 = "    shippedLine: state('shipped', 2.8, 0.5),"
each(F4, [("2.8, 0.5)", "2.6, 0.5)", "scene: the result as shipped comes earlier"), ("2.8, 0.5)", "2.8, 0.7)", "scene: the result as shipped fades in slower"), ("2.8, 0.5)", "2.8, 0.3)", "scene: the result as shipped fades in faster"), ("state('shipped',", "state('step',", "scene: the result as shipped comes with the decoder")])
F5 = "    step: Math.ceil(state('step', 0.4, 2.4) * count),"
each(F5, [("Math.ceil(", "Math.floor(", "scene: the text of a read of the decoder comes when its time is over"), ("0.4, 2.4)", "0.6, 2.4)", "scene: the decoder begins later"), ("0.4, 2.4)", "0.4, 2.0)", "scene: the decoder goes faster"), ("0.4, 2.4)", "0.4, 2.8)", "scene: the decoder goes slower"),
          ("state('step',", "state('shipped',", "scene: the decoder comes with what shipped")])
add("    waited: since('rule', 0.4),", "    waited: since('rule', 0.2),", "scene: the bars of the bytes that waited come earlier")
add("    waited: since('rule', 0.4),", "    waited: since('rule', 0.6),", "scene: the bars of the bytes that waited come later")
add("    waited: since('rule', 0.4),", "    waited: since('step', 0.4),", "scene: the bars of the bytes that waited come with the decoder")
F6 = "    ruleLine: state('rule', 2.6, 0.5),"
each(F6, [("2.6, 0.5)", "2.4, 0.5)", "scene: the result of the rule comes earlier"), ("2.6, 0.5)", "2.6, 0.7)", "scene: the result of the rule fades in slower"), ("state('rule',", "state('early',", "scene: the result of the rule comes with the early stop")])
add("    stop: since('early', 0.4),", "    stop: since('early', 0.2),", "scene: the bar of the early stop comes earlier")
add("    stop: since('early', 0.4),", "    stop: since('early', 0.6),", "scene: the bar of the early stop comes later")
add("    stop: since('early', 0.4),", "    stop: since('rule', 0.4),", "scene: the bar of the early stop comes with the bars of the bytes that waited")
F7 = "    note: state('early', 1.6, 0.5),"
each(F7, [("1.6, 0.5)", "1.4, 0.5)", "scene: the line of the early stop comes earlier"), ("1.6, 0.5)", "1.6, 0.7)", "scene: the line of the early stop fades in slower"), ("state('early',", "state('practice',", "scene: the line of the early stop comes with the practice variation")])
F8 = "    practice: state('practice', 0.4, 0.5),"
each(F8, [("0.4, 0.5)", "0.2, 0.5)", "scene: the practice variation comes earlier"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the practice variation fades in slower"), ("state('practice',", "state('early',", "scene: the practice variation comes with the early stop")])
F9 = "    practiceLine: state('practice', 2.6, 0.5),"
each(F9, [("2.6, 0.5)", "2.4, 0.5)", "scene: the result of the practice variation comes earlier"), ("2.6, 0.5)", "2.6, 0.7)", "scene: the result of the practice variation fades in slower"), ("2.6, 0.5)", "2.6, 0.3)", "scene: the result of the practice variation fades in faster")])

# ---------------------------------------------------------------- the drawing
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1118';", "colors: another background")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf7', DIM = '#9aa5bd', BG = '#0d1119';", "colors: another white")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5be', BG = '#0d1119';", "colors: another grey")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98b', AMBER = '#f0b94b', RED = '#e2606c';", "colors: another green")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94c', RED = '#e2606c';", "colors: another amber")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606d';", "colors: another red")
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "letters: another font")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = INK, size = 10.5, align = 'left') {", "letters: a text is white when no color is given")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = DIM, size = 11, align = 'left') {", "letters: larger letters when no size is given")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'center') {", "letters: a text is centered when nothing is asked")
add("  ctx.font = `${size}px ${MONO}`;\n", "", "letters: the font is not set")
add("  ctx.textAlign = align;\n", "", "letters: the side of a text is not set")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);", "letters: the color of a text is not set")
add("  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y + 1);", "letters: every text stands a little lower")
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "picture: a faint context is not set right before the canvas is cleared")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillRect(0, 0, W, H);", "picture: the canvas is cleared in whatever color is set")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline", "  ctx.textBaseline", "picture: the canvas is not cleared")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline", "  ctx.fillRect(0, 0, W, H - 1);\n  ctx.textBaseline", "picture: the last line of the canvas is not cleared")
add("  ctx.textBaseline = 'alphabetic';\n", "", "picture: the line on which letters stand is not set")
add("  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'middle';", "picture: letters hang from their middle")
add("    if (alpha <= 0) return;\n", "", "picture: a text that has not come is drawn with no strength")
add("    if (alpha <= 0) return;", "    if (alpha < 1) return;", "picture: a text comes at once when its fading is over")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);", "    label_(ctx, text, x, y, color);", "picture: a text does not fade in")
add("    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;\n", "    label_(ctx, text, x, y, color);\n", "picture: what comes after a fading text fades with it")
add("  const bar = (x, y, wide_, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide_, high); };", "  const bar = (x, y, wide_, high, color) => { ctx.fillRect(x, y, wide_, high); };", "picture: a box has the color of what was drawn before it")
add("  const bar = (x, y, wide_, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide_, high); };", "  const bar = (x, y, wide_, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide_); };", "picture: a box has its width and its height swapped")
add("  const streams = readsOf(trace.bytes, trace.cuts);", "  const streams = readsOf(trace.bytes, []);", "picture: the stream is drawn as one read")
H1 = "  label_(ctx, `${several(trace.bytes.length, 'byte', 'bytes')} in ${several(reads.length, 'read', 'reads')}: as shipped ${several(trace.shipped.marks, 'mark', 'marks')} for bytes that could not be read, and with the rule ${trace.rule.marks}`, X_NOTE, 30, INK, 13);"
each(H1, [("several(trace.bytes.length, 'byte', 'bytes')", "several(trace.characters.length, 'byte', 'bytes')", "heading: the characters are counted as the bytes"), ("several(reads.length, 'read', 'reads')", "several(trace.cuts.length, 'read', 'reads')", "heading: the cuts are counted as the reads"),
          ("several(trace.shipped.marks, 'mark', 'marks')", "several(inside.length, 'mark', 'marks')", "heading: the cuts inside a character are counted as the marks"), ("with the rule ${trace.rule.marks}", "with the rule ${trace.shipped.marks}", "heading: the marks of what shipped under the rule"),
          ("X_NOTE, 30, INK, 13);", "X_NOTE, 32, INK, 13);", "heading: stands lower"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, DIM, 13);", "heading: in grey"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, INK, 12);", "heading: in smaller letters"), ("X_NOTE, 30, INK, 13);", "40, 30, INK, 13);", "heading: begins further right")])
H2 = "  label_(ctx, 'a cell is a byte; a character stands over the bytes that spell it, and a line is where a read from the network ends', X_NOTE, 50, DIM);"
each(H2, [("X_NOTE, 50, DIM);", "X_NOTE, 52, DIM);", "second line: stands lower"), ("X_NOTE, 50, DIM);", "X_NOTE, 50, INK);", "second line: in white"), ("a cell is a byte;", "a cell is a character;", "second line: a cell is told to be a character"), ("X_NOTE, 50, DIM);", "40, 50, DIM);", "second line: begins further right")])
for word, place, other, why in (("reply", "CELLS.reply", "CELLS.bytes", "the name of the reply stands on the line of the bytes"), ("bytes", "CELLS.bytes", "CELLS.read", "the name of the bytes stands on the line of the reads"), ("read", "CELLS.read", "CELLS.reply", "the name of the reads stands on the line of the reply")):
    line = f"  label_(ctx, '{word}', X_NOTE, {place});"
    add(line, line.replace(place, other), f"names: {why}")
    add(line, line.replace(f"'{word}'", f"'{word}s'" if word != "bytes" else "'byte'"), f"names: another word for {word}")
    add(line, line.replace(");", ", INK);"), f"names: {word} in white")
NS = "  label_(ctx, 'shipped', X_NOTE, CELLS.shipped, RED);"
each(NS, [("CELLS.shipped, RED);", "CELLS.shipped, GREEN);", "names: shipped in green"), ("CELLS.shipped, RED);", "CELLS.rule, RED);", "names: shipped stands on the line of the rule"), ("'shipped'", "'as shipped'", "names: other words for shipped"), ("X_NOTE, CELLS.shipped", "X_NOTE + 4, CELLS.shipped", "names: shipped begins further right")])
NR = "  label_(ctx, 'the rule', X_NOTE, CELLS.rule, GREEN);"
each(NR, [("CELLS.rule, GREEN);", "CELLS.rule, RED);", "names: the rule in red"), ("CELLS.rule, GREEN);", "CELLS.shipped, GREEN);", "names: the rule stands on the line of what shipped"), ("'the rule'", "'rule'", "names: another word for the rule")])
add(NR + "\n", "", "names: the row of the rule has no name")
CH = "  for (const [text, start, end] of trace.characters) if (end <= scene.bytes) label_(ctx, text, middle(start, end), CELLS.reply, INK, 10.5, 'center');"
each(CH, [("if (end <= scene.bytes) ", "", "reply: every character is there from the start"), ("end <= scene.bytes", "start < scene.bytes", "reply: a character comes with its first byte"), ("middle(start, end), CELLS.reply", "middle(start, start + 1), CELLS.reply", "reply: a character stands over its first byte alone"),
          ("CELLS.reply, INK, 10.5, 'center');", "CELLS.reply, DIM, 10.5, 'center');", "reply: its characters in grey"), ("CELLS.reply, INK, 10.5, 'center');", "CELLS.reply, INK, 10.5, 'left');", "reply: a character begins at the middle of its bytes"), ("middle(start, end), CELLS.reply", "middle(start, end), CELLS.bytes", "reply: its characters stand on the line of the bytes"),
          ("end <= scene.bytes", "end < scene.bytes", "reply: a character comes one byte after its last")])
BY = "  trace.bytes.slice(0, scene.bytes).forEach((byte, place) => label_(ctx, hex(byte), middle(place, place + 1), CELLS.bytes, byte > 0x7f ? INK : DIM, 10.5, 'center'));"
each(BY, [("trace.bytes.slice(0, scene.bytes)", "trace.bytes", "bytes: every byte is there from the start"), ("slice(0, scene.bytes)", "slice(0, scene.bytes + 1)", "bytes: one byte more than have come"), ("byte > 0x7f ? INK : DIM", "byte > 0x7f ? DIM : INK", "bytes: the plain bytes are bright"), ("byte > 0x7f ? INK : DIM", "DIM", "bytes: no byte is bright"),
          ("byte > 0x7f ? INK : DIM", "byte > 0xbf ? INK : DIM", "bytes: a byte that goes on with a character is not bright"), ("middle(place, place + 1), CELLS.bytes", "middle(place, place + 1), CELLS.reply", "bytes: the bytes stand on the line of the reply"), ("middle(place, place + 1)", "xOf(place)", "bytes: a byte stands at the left edge of its cell"),
          ("hex(byte)", "String(byte)", "bytes: a byte is written as a number of tens"), ("10.5, 'center'));", "10.5, 'left'));", "bytes: a byte begins at the middle of its cell")])
RD = "  reads.slice(0, scene.reads).forEach((read, place) => {"
each(RD, [("reads.slice(0, scene.reads)", "reads", "reads: every read is there from the start"), ("slice(0, scene.reads)", "slice(0, scene.reads + 1)", "reads: one read more than have come"), ("slice(0, scene.reads)", "slice(0, scene.shipped)", "reads: a read comes with its text as shipped")])
RN = "    label_(ctx, String(place + 1), middle(read.start, read.end), CELLS.read, DIM, 10.5, 'center');"
each(RN, [("String(place + 1)", "String(place)", "reads: numbered from 0"), ("middle(read.start, read.end), CELLS.read", "middle(read.start, read.start + 1), CELLS.read", "reads: the number stands under the first byte of the read"), ("CELLS.read, DIM, 10.5, 'center');", "CELLS.read, INK, 10.5, 'center');", "reads: the numbers in white"),
          ("middle(read.start, read.end), CELLS.read", "middle(read.start, read.end), CELLS.bytes", "reads: the number stands on the line of the bytes"), ("10.5, 'center');", "10.5, 'right');", "reads: the number ends at the middle of its read")])
RL2 = "    if (place > 0) bar(xOf(read.start), CELLS.top, 1, CELLS.foot - CELLS.top, cutCharacter(trace, read.start) === null ? DIM : INK);"
each(RL2, [("if (place > 0) ", "", "reads: a line stands before the first read"), ("xOf(read.start), CELLS.top", "xOf(read.end), CELLS.top", "reads: a line stands at the end of its read, not at its start"), ("1, CELLS.foot - CELLS.top", "2, CELLS.foot - CELLS.top", "reads: a thicker line"),
           ("1, CELLS.foot - CELLS.top", "1, CELLS.foot", "reads: a line that is too long"), ("cutCharacter(trace, read.start) === null ? DIM : INK", "cutCharacter(trace, read.start) === null ? INK : DIM", "reads: a line inside a character is grey and one between two is bright"),
           ("cutCharacter(trace, read.start) === null ? DIM : INK", "DIM", "reads: no line is bright"), ("cutCharacter(trace, read.start)", "cutCharacter(trace, read.end)", "reads: the color of a line is that of the next one"), ("xOf(read.start), CELLS.top", "xOf(read.start), CELLS.reply", "reads: a line begins on the line of the reply")])
SH = "  streams.slice(0, scene.shipped).forEach((read, place) => {"
each(SH, [("streams.slice(0, scene.shipped)", "streams", "shipped: every read is decoded from the start"), ("slice(0, scene.shipped)", "slice(0, scene.shipped + 1)", "shipped: one read more than have been decoded"), ("slice(0, scene.shipped)", "slice(0, scene.step)", "shipped: a read comes with the decoder")])
add("    for (const piece of scan(read, true).pieces) {", "    for (const piece of scan(read, false).pieces) {", "shipped: the bytes of an unfinished character at the end of a read leave no mark")
add("      const start = reads[place].start + piece.start, end = reads[place].start + piece.end;", "      const start = piece.start, end = piece.end;", "shipped: every read is drawn at the start of the row")
add("      const start = reads[place].start + piece.start, end = reads[place].start + piece.end;", "      const start = reads[place].start + piece.start, end = reads[place].start + piece.start + 1;", "shipped: a mark of several bytes is drawn over one")
SB = "      if (piece.reason) bar(xOf(start) + CELLS.inset, CELLS.shipped - CELLS.box + 2, CELLS.cell * (end - start) - 2 * CELLS.inset, CELLS.box, RED);"
each(SB, [("if (piece.reason)", "if (!piece.reason)", "shipped: the letters are boxes and the marks letters"), ("xOf(start) + CELLS.inset", "xOf(start)", "shipped: a box begins at the edge of its cell"), ("CELLS.shipped - CELLS.box + 2", "CELLS.shipped - CELLS.box", "shipped: a box stands higher than the letters"),
          ("CELLS.cell * (end - start) - 2 * CELLS.inset", "CELLS.cell - 2 * CELLS.inset", "shipped: a box is one cell wide whatever its bytes"), ("CELLS.box, RED);", "CELLS.box, DIM);", "shipped: the boxes in grey"), ("CELLS.box, RED);", "CELLS.box, GREEN);", "shipped: the boxes in green"),
          ("CELLS.cell * (end - start) - 2 * CELLS.inset, CELLS.box", "CELLS.cell * (end - start) - 2 * CELLS.inset, 2", "shipped: a box is a thin bar")])
SL = "      else label_(ctx, piece.text, middle(start, end), CELLS.shipped, DIM, 10.5, 'center');"
each(SL, [("CELLS.shipped, DIM, 10.5, 'center');", "CELLS.shipped, RED, 10.5, 'center');", "shipped: the letters in red"), ("middle(start, end), CELLS.shipped", "middle(start, end), CELLS.rule", "shipped: the letters stand on the line of the rule"), ("middle(start, end), CELLS.shipped", "xOf(start), CELLS.shipped", "shipped: a letter stands at the left edge of its cell"),
          ("CELLS.shipped, DIM, 10.5, 'center');", "CELLS.shipped, INK, 10.5, 'center');", "shipped: the letters in white")])
RU = "  stepped(streams).rows.slice(0, scene.step).forEach((row, place) => {"
each(RU, [("rows.slice(0, scene.step)", "rows", "rule: every read is decoded from the start"), ("slice(0, scene.step)", "slice(0, scene.step + 1)", "rule: one read more than have been decoded"), ("slice(0, scene.step)", "slice(0, scene.shipped)", "rule: a read comes with its text as shipped")])
RC = "    for (const piece of row.pieces) label_(ctx, piece.text, middle(piece.start, piece.end), CELLS.rule, GREEN, 10.5, 'center');"
each(RC, [("CELLS.rule, GREEN, 10.5, 'center');", "CELLS.rule, DIM, 10.5, 'center');", "rule: its characters in grey"), ("middle(piece.start, piece.end), CELLS.rule", "middle(piece.start, piece.end), CELLS.shipped", "rule: its characters stand on the line of what shipped"),
          ("middle(piece.start, piece.end), CELLS.rule", "middle(piece.start, piece.start + 1), CELLS.rule", "rule: a character stands over its first byte alone"), ("CELLS.rule, GREEN, 10.5, 'center');", "CELLS.rule, GREEN, 10.5, 'left');", "rule: a character begins at the middle of its bytes"),
          ("CELLS.rule, GREEN, 10.5, 'center');", "CELLS.rule, RED, 10.5, 'center');", "rule: its characters in red")])
RW = "    if (scene.waited) for (let byte = reads[place].end - row.kept; byte < reads[place].end; byte += 1) bar(xOf(byte) + CELLS.inset, CELLS.waited, CELLS.cell - 2 * CELLS.inset, 2, DIM);"
each(RW, [("if (scene.waited) ", "", "rule: the bars of the bytes that waited are there from the start"), ("byte = reads[place].end - row.kept;", "byte = reads[place].end - 1;", "rule: one bar, however many bytes waited"), ("byte < reads[place].end;", "byte <= reads[place].end;", "rule: a bar under the first byte of the next read too"),
          ("xOf(byte) + CELLS.inset, CELLS.waited", "xOf(byte), CELLS.waited", "rule: a bar begins at the edge of its cell"), ("CELLS.cell - 2 * CELLS.inset, 2, DIM);", "CELLS.cell - 2 * CELLS.inset, 4, DIM);", "rule: thicker bars"), ("2, DIM);", "2, GREEN);", "rule: the bars in green"),
          ("xOf(byte) + CELLS.inset, CELLS.waited", "xOf(byte) + CELLS.inset, CELLS.stop", "rule: the bars stand on the line of the early stop"), ("byte = reads[place].end - row.kept;", "byte = reads[place].start;", "rule: a bar under every byte of a read"), ("if (scene.waited) ", "if (scene.stop) ", "rule: the bars come with the early stop")])
SP1 = "  const stop = reads[trace.early.reads - 1].end, left = reads[trace.early.reads - 1].kept;"
each(SP1, [("stop = reads[trace.early.reads - 1].end", "stop = reads[trace.early.reads - 1].start", "early stop: drawn at the start of its last read"), ("left = reads[trace.early.reads - 1].kept", "left = reads[0].kept", "early stop: the bytes that wait after the first read are taken"),
           ("stop = reads[trace.early.reads - 1].end, left = reads[trace.early.reads - 1].kept", "stop = reads[reads.length - 1].end, left = reads[trace.early.reads - 1].kept", "early stop: drawn at the end of the stream")])
SP2 = "  if (scene.stop) bar(left ? xOf(stop - left) + CELLS.inset : xOf(stop) - 1, CELLS.stop, left ? CELLS.cell * left - 2 * CELLS.inset : 3, 3, left ? RED : GREEN);"
each(SP2, [("if (scene.stop) ", "", "early stop: its bar is there from the start"), ("if (scene.stop) ", "if (scene.waited) ", "early stop: its bar comes with the bars of the bytes that waited"), ("left ? xOf(stop - left) + CELLS.inset : xOf(stop) - 1", "xOf(stop) - 1", "early stop: its bar always stands between two cells"),
           ("left ? CELLS.cell * left - 2 * CELLS.inset : 3, 3,", "3, 3,", "early stop: its bar is always a small one"), ("left ? RED : GREEN", "left ? GREEN : RED", "early stop: an error is green and no error red"), ("left ? RED : GREEN", "RED", "early stop: a harmless stop is red too"),
           ("xOf(stop - left) + CELLS.inset", "xOf(stop - left)", "early stop: its bar begins at the edge of its cell"), ("CELLS.cell * left - 2 * CELLS.inset : 3, 3,", "CELLS.cell * left - 2 * CELLS.inset : 3, 5,", "early stop: a thicker bar"), ("CELLS.cell * left - 2 * CELLS.inset", "CELLS.cell - 2 * CELLS.inset", "early stop: its bar is under one byte, however many waited"),
           (": xOf(stop) - 1, CELLS.stop", ": xOf(stop), CELLS.stop", "early stop: the small bar stands to the right of the cut"), ("CELLS.stop, left ?", "CELLS.waited, left ?", "early stop: its bar stands on the line of the bytes that waited")])
NT = "  say(scene.note, `a stream that stops after ${several(trace.early.reads, 'read', 'reads')}: ${failed(trace.early.result) ? `UnicodeDecodeError, ${reasonOf(trace.early.result)}` : 'no error, since it ends between two characters'}`, X_NOTE, CELLS.note, INK);"
each(NT, [("say(scene.note,", "say(scene.practice,", "early stop: its line comes with the practice variation"), ("several(trace.early.reads, 'read', 'reads')", "several(reads.length, 'read', 'reads')", "early stop: its line counts all reads"), ("failed(trace.early.result) ?", "!failed(trace.early.result) ?", "early stop: its line tells an error as none"),
          ("X_NOTE, CELLS.note, INK);", "X_NOTE, CELLS.note, DIM);", "early stop: its line in grey"), ("X_NOTE, CELLS.note, INK);", "X_NOTE, 342, INK);", "early stop: its line stands on that of the practice variation"), ("${reasonOf(trace.early.result)}`", "${trace.early.result}`", "early stop: its line tells the name of the error twice")])
PR1 = "  say(scene.practice, `practice: the stream named ${practice.name}, as shipped: ${failed(practice.shipped) ? `UnicodeDecodeError, ${reasonOf(practice.shipped)}` : shown(practice.shipped)}`, X_NOTE, 342, AMBER);"
each(PR1, [("say(scene.practice, `practice: the stream named", "say(scene.practiceLine, `practice: the stream named", "practice: its first line comes with its result"), ("failed(practice.shipped) ?", "!failed(practice.shipped) ?", "practice: its first line tells an error as texts"), ("X_NOTE, 342, AMBER);", "X_NOTE, 342, INK);", "practice: its first line in white"),
           ("X_NOTE, 342, AMBER);", "X_NOTE, 344, AMBER);", "practice: its first line stands lower"), (": shown(practice.shipped)}`", ": shown(practice.answer)}`", "practice: its first line tells the answer as what ships"), ("the stream named ${practice.name},", "the stream,", "practice: its first line does not name the stream")])
PR2 = "  say(scene.practice, `practice: with the change: ${shown(practice.answer)}`, X_NOTE, 364, AMBER);"
each(PR2, [("say(scene.practice, `practice: with the change", "say(scene.practiceLine, `practice: with the change", "practice: its second line comes with its result"), ("${shown(practice.answer)}", "${shown(practice.answer.slice(0, -1))}", "practice: its second line leaves the last text out"), ("X_NOTE, 364, AMBER);", "X_NOTE, 364, GREEN);", "practice: its second line in green"),
           ("X_NOTE, 364, AMBER);", "X_NOTE, 362, AMBER);", "practice: its second line stands higher"), ("${shown(practice.answer)}", "${practice.answer.join(', ')}", "practice: its second line writes the texts as they are")])
L1 = "  say(scene.shippedLine, `as shipped: ${several(trace.shipped.marks, 'mark', 'marks')} in the text${inside.length ? `, since ${several(inside.length, 'cut falls', 'cuts fall')} inside a character` : ', since no cut falls inside a character'}`, X_NOTE, 386, RED);"
each(L1, [("say(scene.shippedLine,", "say(scene.ruleLine,", "results: the line of what shipped comes with that of the rule"), ("several(trace.shipped.marks, 'mark', 'marks')", "several(trace.rule.marks, 'mark', 'marks')", "results: the marks of the rule in the line of what shipped"), ("${inside.length ?", "${!inside.length ?", "results: cuts inside a character are told as none"),
          ("several(inside.length, 'cut falls', 'cuts fall')", "several(trace.cuts.length, 'cut falls', 'cuts fall')", "results: every cut is told to fall inside a character"), ("X_NOTE, 386, RED);", "X_NOTE, 386, GREEN);", "results: the line of what shipped in green"), ("X_NOTE, 386, RED);", "X_NOTE, 388, RED);", "results: the line of what shipped stands lower")])
L2 = "  say(scene.ruleLine, `with the rule: ${several(trace.rule.marks, 'mark', 'marks')}; the reply arrives as it was sent, and at most ${several(mostKept(trace), 'byte waits', 'bytes wait')} for the next read`, X_NOTE, 404, GREEN);"
each(L2, [("say(scene.ruleLine,", "say(scene.shippedLine,", "results: the line of the rule comes with that of what shipped"), ("several(trace.rule.marks, 'mark', 'marks')", "several(trace.shipped.marks, 'mark', 'marks')", "results: the marks of what shipped in the line of the rule"),
          ("several(mostKept(trace), 'byte waits', 'bytes wait')", "several(inside.length, 'byte waits', 'bytes wait')", "results: the cuts inside a character are told as the most bytes that wait"), ("X_NOTE, 404, GREEN);", "X_NOTE, 404, RED);", "results: the line of the rule in red"),
          ("X_NOTE, 404, GREEN);", "X_NOTE, 402, GREEN);", "results: the line of the rule stands higher"), ("'byte waits', 'bytes wait'", "'bytes wait', 'byte waits'", "results: waits and wait are swapped")])
L3 = "  say(scene.practiceLine, 'practice: a byte that cannot be read becomes one mark, and the rest of the reply arrives', X_NOTE, 422, AMBER);"
each(L3, [("say(scene.practiceLine,", "say(scene.practice,", "results: the line of the practice variation comes with its first line"), ("X_NOTE, 422, AMBER);", "X_NOTE, 422, RED);", "results: the line of the practice variation in red"), ("X_NOTE, 422, AMBER);", "X_NOTE, 420, AMBER);", "results: the line of the practice variation stands higher"),
          ("becomes one mark", "becomes a mark", "results: other words in the line of the practice variation")])
add("  bar(30, 443, 8, 8, RED);", "  bar(30, 443, 8, 8, DIM);", "key: its first box in grey")
add("  bar(30, 443, 8, 8, RED);", "  bar(30, 443, 18, 8, RED);", "key: its first box is no square")
add("  bar(30, 443, 8, 8, RED);", "  bar(32, 443, 8, 8, RED);", "key: its first box stands further right")
add("  bar(30, 443, 8, 8, RED);\n", "", "key: its first box is missing")
add("  label_(ctx, 'a mark for bytes that could not be read', 44, 451);", "  label_(ctx, 'a byte that could not be read', 44, 451);", "key: other words for a mark")
add("  label_(ctx, 'a mark for bytes that could not be read', 44, 451);", "  label_(ctx, 'a mark for bytes that could not be read', 46, 451);", "key: its first text stands further right")
add("  label_(ctx, 'a mark for bytes that could not be read', 44, 451);", "  label_(ctx, 'a mark for bytes that could not be read', 44, 453);", "key: its first text stands lower")
add("  bar(334, 446, 18, 2, DIM);", "  bar(334, 446, 18, 2, GREEN);", "key: the bar of a byte that waited in green")
add("  bar(334, 446, 18, 2, DIM);", "  bar(334, 446, 18, 4, DIM);", "key: the bar of a byte that waited is thicker")
add("  bar(334, 446, 18, 2, DIM);", "  bar(336, 446, 18, 2, DIM);", "key: the bar of a byte that waited stands further right")
add("  label_(ctx, 'a byte that waited for the next read', 359, 451);", "  label_(ctx, 'a byte that waited', 359, 451);", "key: other words for a byte that waited")
add("  label_(ctx, 'a byte that waited for the next read', 359, 451);", "  label_(ctx, 'a byte that waited for the next read', 361, 451);", "key: its second text stands further right")
add("  label_(ctx, 'a byte that waited for the next read', 359, 451);", "  label_(ctx, 'a byte that waited for the next read', 359, 451, INK);", "key: its second text in white")
add("  bar(628, 443, 8, 8, GREEN);", "  bar(628, 443, 8, 8, RED);", "key: the box of the rule in red")
add("  bar(628, 443, 8, 8, GREEN);", "  bar(628, 445, 8, 8, GREEN);", "key: the box of the rule stands lower")
add("  bar(628, 443, 8, 8, GREEN);", "  bar(628, 443, 8, 6, GREEN);", "key: the box of the rule is no square")
add("  label_(ctx, 'the rule', 642, 451);", "  label_(ctx, 'rule', 642, 451);", "key: other words for the rule")
add("  label_(ctx, 'the rule', 642, 451);", "  label_(ctx, 'the rule', 640, 451);", "key: the rule stands further left")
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
