"""Deliberate errors for the model of the figure of lesson 160: each is one change of the text of
movedSpansModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
add("export const lettersOf = (text) => [...text];", "export const lettersOf = (text) => text.split('');", "letters: a character that JavaScript counts as two is two characters")
BLANKS = "const BLANKS = '\\\\t-\\\\r\\\\x1c-\\\\x1f \\\\x85\\\\xa0\\\\u1680\\\\u2000-\\\\u200a\\\\u2028\\\\u2029\\\\u202f\\\\u205f\\\\u3000';"
each(BLANKS, [("\\\\t-\\\\r", "\\\\t\\\\n\\\\r", "blanks: a vertical tab and a form feed are no blanks"), ("\\\\t-\\\\r", "\\\\n-\\\\r", "blanks: a tab is no blank"), ("\\\\t-\\\\r", "\\\\t-\\\\x0c", "blanks: a carriage return is no blank"),
              ("\\\\x1c-\\\\x1f", "\\\\x1c-\\\\x1e", "blanks: the last of the four separators is no blank"), ("\\\\x1c-\\\\x1f", "\\\\x1d-\\\\x1f", "blanks: the first of the four separators is no blank"), ("\\\\x1c-\\\\x1f", "\\\\x1b-\\\\x1f", "blanks: the escape character is a blank"),
              ("\\\\x1f \\\\x85", "\\\\x1f\\\\x85", "blanks: a space is no blank"), (" \\\\x85", " ", "blanks: the next line character is no blank"), ("\\\\xa0", "", "blanks: a space that does not break is no blank"), ("\\\\u1680", "", "blanks: the ogham space is no blank"),
              ("\\\\u2000-\\\\u200a", "\\\\u2001-\\\\u200a", "blanks: the first of the wide spaces is no blank"), ("\\\\u2000-\\\\u200a", "\\\\u2000-\\\\u2009", "blanks: the hair space is no blank"), ("\\\\u2000-\\\\u200a", "\\\\u2000-\\\\u200b", "blanks: a space of no width is a blank"),
              ("\\\\u2028", "", "blanks: the line separator is no blank"), ("\\\\u2029", "", "blanks: the paragraph separator is no blank"), ("\\\\u202f", "", "blanks: the narrow space is no blank"), ("\\\\u205f", "", "blanks: the mathematical space is no blank"),
              ("\\\\u3000';", "\\\\u3000\\\\ufeff';", "blanks: the mark at the start of a file is a blank"), ("\\\\u3000';", "';", "blanks: the wide space of East Asia is no blank"), ("\\\\u3000';", "\\\\u3000\\\\u180e';", "blanks: the Mongolian vowel separator is a blank"),
              ("\\\\u3000';", "\\\\u3000\\\\u2060';", "blanks: the word joiner is a blank"), ("\\\\u3000';", "\\\\u3000\\\\x7f';", "blanks: the delete character is a blank")])
add("const BLANK = new RegExp(`^[${BLANKS}]$`);", "const BLANK = new RegExp(`^[${BLANKS}]`);", "blanks: a text that begins with a blank is held to be one")
add("const BLANK = new RegExp(`^[${BLANKS}]$`);", "const BLANK = new RegExp(`[${BLANKS}]$`);", "blanks: a text that ends with a blank is held to be one")
add("const BLANK = new RegExp(`^[${BLANKS}]$`);", "const BLANK = new RegExp(`^[${BLANKS}]+$`);", "blanks: two blanks together are held to be one")
add("const GAP = new RegExp(`[${BLANKS}]`);", "const GAP = new RegExp(' ');", "tidy: a text is split at spaces only")
TIDY = "export const tidy = (text) => text.split(GAP).filter((word) => word !== '').join(' ');"
each(TIDY, [(".filter((word) => word !== '')", "", "tidy: a run of blanks stays as many spaces"), (".join(' ')", ".join('')", "tidy: the words are joined with nothing between them"), ("text.split(GAP)", "text.trim().split(GAP)", "tidy: the text is trimmed the way JavaScript does it first"),
            (".join(' ')", ".join(' ').toLowerCase()", "tidy: the text in small letters")])
add("  const out = lettersOf(drop);\n", "  const out = [];\n", "cleaned: nothing is left out")
add("  const out = lettersOf(drop);\n", "  const out = drop.split('');\n", "cleaned: a character to leave out that JavaScript counts as two is never found")
add("    if (out.includes(letter)) return;\n", "", "cleaned: the characters to leave out are kept")
BLOCK = "    if (out.includes(letter)) return;\n    if (isBlank(letter)) {\n      if (letters.length > 0 && letters[letters.length - 1] !== ' ') { letters.push(' '); kept.push(place); }\n      return;\n    }\n"
add(BLOCK, BLOCK.replace("    if (out.includes(letter)) return;\n", "") + "    if (out.includes(letter)) return;\n", "cleaned: a blank that is to be left out is kept as a space")
add("    if (out.includes(letter)) return;\n", "    if (out.includes(letter)) { kept.push(place); return; }\n", "cleaned: a character that is left out keeps its place")
add("    if (out.includes(letter)) return;\n", "    if (out.includes(letter)) { letters.push(' '); kept.push(place); return; }\n", "cleaned: a character that is left out becomes a space")
RUN = "      if (letters.length > 0 && letters[letters.length - 1] !== ' ') { letters.push(' '); kept.push(place); }"
each(RUN, [("letters.length > 0 && ", "", "cleaned: a blank at the start is kept"), (" && letters[letters.length - 1] !== ' '", "", "cleaned: every blank is kept as a space"), ("letters.push(' ');", "letters.push(letter);", "cleaned: the first blank of a run is kept as it is"),
           (" kept.push(place);", "", "cleaned: a space has no place"), ("kept.push(place);", "kept.push(place + 1);", "cleaned: a space has the place after its own"), ("letters[letters.length - 1] !== ' '", "letters[0] !== ' '", "cleaned: the first kept character decides whether a space is kept")])
add("      return;\n    }\n    letters.push(letter);", "    }\n    letters.push(letter);", "cleaned: a blank is kept as a letter as well")
add("    letters.push(letter);\n    kept.push(place);\n  });", "    letters.push(letter);\n    kept.push(place + 1);\n  });", "cleaned: the places of the letters are counted from 1")
add("    letters.push(letter);\n    kept.push(place);\n  });", "    letters.push(letter);\n    kept.push(kept.length);\n  });", "cleaned: a letter has its place in the cleaned text")
add("    letters.push(letter);\n    kept.push(place);\n  });", "    letters.push(letter.toUpperCase());\n    kept.push(place);\n  });", "cleaned: the letters in capitals")
END = "  if (letters.length > 0 && letters[letters.length - 1] === ' ') { letters.pop(); kept.pop(); }"
add(END + "\n", "", "cleaned: a blank at the end is kept")
each(END, [(" kept.pop();", "", "cleaned: the place of a blank at the end stays"), (" letters.pop();", "", "cleaned: a blank at the end stays without a place"), ("letters.length > 0 && letters[letters.length - 1] === ' '", "letters.length > 0", "cleaned: the last character is taken off, whatever it is")])
add("  return [letters.join(''), kept];", "  return [letters.join(' '), kept];", "cleaned: a space between all characters")
add("  return [letters.join(''), kept];", "  return [letters.join(''), kept.map((place, index) => index)];", "cleaned: the places are those of the cleaned text")
add("  let low = 0;\n", "  let low = 1;\n", "bisect: the first item is never counted")
add("  let high = sorted.length;\n", "  let high = sorted.length - 1;\n", "bisect: the last item is never counted")
add("    if (sorted[middle] < value) low = middle + 1; else high = middle;", "    if (sorted[middle] <= value) low = middle + 1; else high = middle;", "bisect: an item that equals the value is counted as under it")
add("    if (sorted[middle] < value) low = middle + 1; else high = middle;", "    if (sorted[middle] < value - 1) low = middle + 1; else high = middle;", "bisect: an item just under the value is not counted")
add("    if (sorted[middle] < value) low = middle + 1; else high = middle;", "    if (middle < value) low = middle + 1; else high = middle;", "bisect: the place of an item is taken for the item")
add("  return low;\n}", "  return low + 1;\n}", "bisect: one more than the count")
MOVED = "export const moved = ([start, end, label], kept) => [bisectLeft(kept, start), bisectLeft(kept, end), label];"
each(MOVED, [("[bisectLeft(kept, start),", "[start,", "moved: the start stays where it was"), ("bisectLeft(kept, end), label]", "end, label]", "moved: the end stays where it was"), ("bisectLeft(kept, end), label]", "bisectLeft(kept, start) + end - start, label]", "moved: a span keeps its length"),
             ("[bisectLeft(kept, start), bisectLeft(kept, end)", "[bisectLeft(kept, end), bisectLeft(kept, start)", "moved: the start and the end are swapped"), (", label];", ", 'span'];", "moved: the label is lost"), ("bisectLeft(kept, end), label]", "bisectLeft(kept, end + 1), label]", "moved: a span takes the character at its end along"),
             ("[bisectLeft(kept, start),", "[bisectLeft(kept, start + 1),", "moved: a span that begins at a kept character begins after it"), ("[bisectLeft(kept, start),", "[bisectLeft(kept, start - 1),", "moved: the kept characters before the place before the start are counted")])
MARKED = "export const marked = (text, [start, end]) => lettersOf(text).slice(start, end).join('');"
each(MARKED, [("lettersOf(text).slice(start, end).join('')", "text.slice(start, end)", "marked: the places count what JavaScript counts"), ("slice(start, end)", "slice(start, end + 1)", "marked: one character more"), ("slice(start, end)", "slice(start + 1, end)", "marked: the first character is left out"),
              ("slice(start, end)", "slice(start)", "marked: all the text from the start"), (".join('')", ".join('').trim()", "marked: the blanks at the ends of a piece are cut"), ("slice(start, end)", "slice(Math.max(0, start), Math.max(0, end))", "marked: a place under 0 is held at the start")])
UNSEEN = "export const unseen = (text, drop) => lettersOf(text).filter((letter) => lettersOf(drop).includes(letter)).length;"
each(UNSEEN, [("lettersOf(drop).includes(letter)", "!lettersOf(drop).includes(letter)", "unseen: the characters that can be seen are counted"), ("lettersOf(text).filter(", "text.split('').filter(", "unseen: a character that JavaScript counts as two is not found"),
              (".includes(letter)).length", ".includes(letter)).length + 1", "unseen: one more than there are"), ("lettersOf(drop).includes(letter)", "drop[0] === letter", "unseen: only the first kind is counted")])
RUNS = "    if (runs.length > 0 && runs[runs.length - 1][1] === place - 1) runs[runs.length - 1][1] = place; else runs.push([place, place]);"
each(RUNS, [("runs[runs.length - 1][1] === place - 1", "runs[runs.length - 1][1] <= place", "runs: every place goes on with the run before it"), ("runs.length > 0 && runs[runs.length - 1][1] === place - 1", "false", "runs: every place is a run of its own"),
            ("else runs.push([place, place])", "else runs.push([place, place + 1])", "runs: a new run is one place too long"), ("runs[runs.length - 1][1] = place;", "runs[runs.length - 1][1] = place - 1;", "runs: a run never grows"),
            ("=== place - 1)", "=== place - 2)", "runs: a run goes on after a gap of one place only")])

# ---------------------------------------------------------------- the trace
COUNT = "  if (count === 0 || count > ROWS.room) throw named('ValueError', `a ticket of one to ${ROWS.room} characters`);"
each(COUNT, [("count === 0 || ", "", "trace: an empty ticket is taken"), (" || count > ROWS.room", "", "trace: a ticket of 80 characters is taken"), ("count > ROWS.room", "count >= ROWS.room", "trace: a ticket of 79 characters is refused"), ("'ValueError'", "'RangeError'", "trace: a ticket of the wrong length has the name of another error"),
             ("`a ticket of one to ${ROWS.room} characters`", "`a ticket of up to ${ROWS.room} characters`", "trace: a ticket of the wrong length has other words")])
add("  const count = lettersOf(text).length;\n  // The picture has room", "  const count = text.length;\n  // The picture has room", "trace: the length of the ticket is what JavaScript counts")
SPANS = "  if (spans.length === 0 || spans.length > 3) throw named('ValueError', 'one to three spans');"
each(SPANS, [("spans.length === 0 || ", "", "trace: no span is taken"), (" || spans.length > 3", "", "trace: four spans are taken"), ("spans.length > 3", "spans.length > 2", "trace: three spans are refused"), ("'ValueError'", "'TypeError'", "trace: the wrong count of spans has the name of another error"),
             ("'one to three spans'", "'one to 3 spans'", "trace: the wrong count of spans has other words")])
LIE = "    if (!Number.isInteger(start) || !Number.isInteger(end) || start < before || end <= start || end > count) throw named('ValueError', 'the spans lie in the ticket, one after another');"
each(LIE, [("!Number.isInteger(start) || ", "", "trace: a start between two places is taken"), ("!Number.isInteger(end) || ", "", "trace: an end between two places is taken"), ("start < before || ", "", "trace: spans in the wrong order are taken"),
           ("start < before", "start <= before", "trace: a span that begins where the one before ends is refused"), ("end <= start || ", "", "trace: a span that ends before it begins is taken"), ("end <= start", "end < start", "trace: an empty span is taken"),
           (" || end > count", "", "trace: a span past the end of the ticket is taken"), ("end > count", "end >= count", "trace: a span that ends with the ticket is refused"), ("'ValueError'", "'IndexError'", "trace: a span that does not lie right has the name of another error"),
           ("one after another'", "one after the other'", "trace: a span that does not lie right has other words")])
add("    before = end;\n", "", "trace: spans that overlap are taken")
add("    before = end;\n", "    before = start;\n", "trace: a span may begin inside the one before it")
add("  const [clean, kept] = cleaned(text);\n  const shipped", "  const [clean, kept] = cleaned(text, practice_drop);\n  const shipped".replace("practice_drop", "data.practice.drop"), "trace: the ticket of the lesson is cleaned as the practice answer cleans")
add("  const shipped = tidy(text);", "  const shipped = text;", "trace: what shipped is the ticket as it came")
add("  const shipped = tidy(text);", "  const shipped = text.trim();", "trace: what shipped has its ends cut and no more")
WIDE = "    if (!fits(label, newEnd - newStart)) throw named('ValueError', 'a span is wide enough for its name, also after cleaning');"
add(WIDE + "\n", "", "trace: a span too narrow for its name is taken")
each(WIDE, [("newEnd - newStart", "end - start", "trace: the width of a span is that before cleaning"), ("'ValueError'", "'OverflowError'", "trace: a span too narrow has the name of another error"), ("also after cleaning'", "after cleaning'", "trace: a span too narrow has other words")])
TOLD = "    return { label, start, end, marked: marked(text, span), shipped: marked(shipped, span), moved: [newStart, newEnd], now: marked(clean, [newStart, newEnd]) };"
each(TOLD, [("marked: marked(text, span)", "marked: marked(clean, span)", "trace: what was marked is read in the cleaned text"), ("shipped: marked(shipped, span)", "shipped: marked(text, span)", "trace: what shipped marks is read in the ticket as it came"),
            ("moved: [newStart, newEnd]", "moved: [start, end]", "trace: the spans are told where they were"), ("now: marked(clean, [newStart, newEnd])", "now: marked(clean, span)", "trace: what a moved span marks is read at its old places"),
            ("now: marked(clean, [newStart, newEnd])", "now: marked(text, [newStart, newEnd])", "trace: what a moved span marks is read in the ticket as it came"), ("{ label, start, end,", "{ label: label.toUpperCase(), start, end,", "trace: the labels in capitals"),
            ("moved: [newStart, newEnd]", "moved: [newStart, newEnd, label]", "trace: a moved span is told with its label")])
ONE = "    const [neat, places] = cleaned(practice.text, drop);"
each(ONE, [("cleaned(practice.text, drop)", "cleaned(practice.text)", "trace: both versions of the practice variation keep the characters"), ("cleaned(practice.text, drop)", "cleaned(text, drop)", "trace: the practice variation cleans the ticket of the lesson"),
           ("cleaned(practice.text, drop)", "cleaned(practice.text, practice.drop)", "trace: both versions of the practice variation leave the characters out")])
PRACT = "    return { clean: neat, kept: places, marked: practice.spans.map((span) => marked(neat, moved(span, places))) };"
each(PRACT, [("practice.spans.map(", "spans.map(", "trace: the practice variation moves the spans of the lesson"), ("marked(neat, moved(span, places))", "marked(neat, span)", "trace: the practice variation reads the old places"),
             ("marked(neat, moved(span, places))", "marked(practice.text, span)", "trace: the practice variation reads the ticket as it came"), ("kept: places,", "kept: places.slice(1),", "trace: the practice variation loses its first place")])
LAST = "  return { text, shipped, clean, kept, spans: told, practice: { text: practice.text, unseen: unseen(practice.text, practice.drop), shipped: one(''), answer: one(practice.drop) } };"
each(LAST, [("unseen: unseen(practice.text, practice.drop)", "unseen: unseen(text, practice.drop)", "trace: the characters that cannot be seen are counted in the ticket of the lesson"), ("shipped: one(''), answer: one(practice.drop)", "shipped: one(practice.drop), answer: one('')", "trace: the two versions of the practice variation are swapped"),
            ("text: practice.text,", "text,", "trace: the practice variation is told with the ticket of the lesson"), ("{ text, shipped, clean, kept,", "{ text, shipped: clean, clean: shipped, kept: kept.slice(), spans_: 0,", "trace: a part too many is told")])

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { ticket: 4.4, out: 4.2, shipped: 4.4, silent: 4.2, kept: 4.4, moved: 4.2, practice: 4.2 };"
each(DUR, [("ticket: 4.4", "ticket: 4.2", "pace: the ticket is shorter"), ("out: 4.2", "out: 4.4", "pace: what is taken out takes longer"), ("shipped: 4.4", "shipped: 4.6", "pace: what shipped takes longer"), ("silent: 4.2", "silent: 4.0", "pace: why nothing failed is shorter"),
           ("kept: 4.4", "kept: 4.2", "pace: the kept places are shorter"), ("moved: 4.2", "moved: 4.4", "pace: the spans moved take longer"), ("practice: 4.2", "practice: 4.0", "pace: the practice variation is shorter")])
SEVERAL = "export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);"
each(SEVERAL, [("count === 1", "count <= 1", "several: none is said in the singular"), ("`1 ${single}`", "`one ${single}`", "several: one is written as a word"), ("`${count} ${many}`", "`${count} ${single}s`", "several: the plural is made with an s")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2 ? items.join('') : ", "", "joined: one item is said after and"), ("join(', ')} and", "join(', ')}, and", "joined: a comma before and"), ("join(', ')} and", "join(' ')} and", "joined: no commas between the items"),
              ("items[items.length - 1]", "items[0]", "joined: the first item is said again at the end"), ("items.slice(0, -1)", "items.slice(0, 1)", "joined: only the first and the last item are said"), ("} and ${", "} or ${", "joined: or in the place of and")])
add("export const quoted = (piece) => `'${piece}'`;", "export const quoted = (piece) => `\"${piece}\"`;", "quoted: double quotes")
add("export const quoted = (piece) => `'${piece}'`;", "export const quoted = (piece) => `'${piece.trim()}'`;", "quoted: the blanks at the ends of a piece are not shown")
add("export const places = (start, end) => `${start}:${end}`;", "export const places = (start, end) => `${start}-${end}`;", "places: a hyphen between the two places")
add("export const places = (start, end) => `${start}:${end}`;", "export const places = (start, end) => `${end}:${start}`;", "places: the end is said first")
OUT = "export const takenOut = (trace) => lettersOf(trace.text).map((letter, place) => place).filter((place) => !trace.kept.includes(place));"
each(OUT, [("!trace.kept.includes(place)", "trace.kept.includes(place)", "taken out: the places that were kept"), ("lettersOf(trace.text).map(", "trace.text.split('').map(", "taken out: a character that JavaScript counts as two has two places"),
           (".filter((place) => !trace.kept.includes(place))", ".filter((place) => !trace.kept.includes(place)).slice(1)", "taken out: the first place is forgotten")])
add("export const still = (trace) => trace.spans.filter((span) => span.shipped === span.marked);", "export const still = (trace) => trace.spans.filter((span) => span.now === span.marked);", "still: the spans that the rule gets right are counted for what shipped")
add("export const still = (trace) => trace.spans.filter((span) => span.shipped === span.marked);", "export const still = (trace) => trace.spans.filter((span) => span.moved[0] === span.start);", "still: a span that begins where it began is held to be right")
add("export const off = (trace) => trace.spans.filter((span) => span.shipped !== span.marked);", "export const off = (trace) => trace.spans.filter((span) => span.shipped === span.marked);", "off: the spans that are still right")
add("export const off = (trace) => trace.spans.filter((span) => span.shipped !== span.marked);", "export const off = (trace) => trace.spans.filter((span) => span.shipped !== span.marked).slice(0, 1);", "off: only the first wrong span")
FINE = "export const fine = (trace) => trace.spans.filter((span) => span.now === tidy(span.marked));"
each(FINE, [("span.now === tidy(span.marked)", "span.now === span.marked", "fine: a span with a run of blanks inside is held to be wrong"), ("span.now === tidy(span.marked)", "tidy(span.now) === tidy(span.marked)", "fine: a span that ends in a blank is held to be right"),
            ("span.now === tidy(span.marked)", "span.shipped === tidy(span.marked)", "fine: the spans that are right as shipped")])
ALL = "export const lengthOfAll = (pieces) => pieces.reduce((sum, piece) => sum + lettersOf(piece).length, 0);"
each(ALL, [("lettersOf(piece).length", "piece.length", "length: a character that JavaScript counts as two counts twice"), ("lettersOf(piece).length, 0)", "lettersOf(piece).length, 1)", "length: one more than there are"), ("sum + lettersOf(piece).length", "sum + 1", "length: the pieces are counted")])
CAME = "export const cameWith = (count) => `this ticket came with ${several(count, 'character', 'characters')} that cannot be seen`;"
each(CAME, [("several(count, 'character', 'characters')", "`${count} characters`", "came with: one character is said in the plural"), ("that cannot be seen", "that are not seen", "came with: other words")])
KEPT = "export const areKept = (count) => `${count === 1 ? 'it is' : 'they are'} kept`;"
each(KEPT, [("count === 1 ? 'it is' : 'they are'", "'they are'", "are kept: one character is said in the plural"), ("count === 1", "count <= 1", "are kept: none is said in the singular")])
STILL = "export const stillSaid = (right, count) => `${right} of ${several(count, 'span', 'spans')} still ${right === 1 ? 'marks its' : 'mark their'} text`;"
each(STILL, [("several(count, 'span', 'spans')", "`${count} spans`", "still said: one span is said in the plural"), ("right === 1 ? 'marks its' : 'mark their'", "'mark their'", "still said: one right span is said in the plural"), ("right === 1 ?", "count === 1 ?", "still said: the verb goes by the count of all spans"),
             ("`${right} of ${several", "`${count} of ${several", "still said: every span is said to be right")])
SAID = "export const runsSaid = (kept) => joined(runsOf(kept).map(([first, last]) => (first === last ? `${first}` : `${first} to ${last}`)));"
each(SAID, [("first === last ? `${first}` : ", "", "runs said: a place that stands alone is said as a run"), ("`${first} to ${last}`", "`${first}-${last}`", "runs said: a hyphen in a run"), ("`${first} to ${last}`", "`${first} to ${last + 1}`", "runs said: a run is said one place too long")])
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "timeline: a gap after every beat")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { t += DURATION[kind]; beats.push({ kind, caption, start: t, duration: DURATION[kind] }); };", "timeline: a beat starts where it ends")
add("  const count = lettersOf(trace.text).length;\n  const left = lettersOf(trace.clean).length;\n  const right = still(trace).length;\n  const wrong", "  const count = trace.text.length;\n  const left = lettersOf(trace.clean).length;\n  const right = still(trace).length;\n  const wrong", "captions: the length of the ticket is what JavaScript counts")
add("  const left = lettersOf(trace.clean).length;\n  const right = still(trace).length;\n  const wrong", "  const left = trace.kept.length - 1;\n  const right = still(trace).length;\n  const wrong", "captions: the cleaned text is said one character short")
FAR = "  const far = spans.filter((span) => span.moved[1] !== span.end);"
each(FAR, [("span.moved[1] !== span.end", "span.moved[0] !== span.start", "captions: a span whose end alone moves is said to stay"), ("span.moved[1] !== span.end", "true", "captions: every span is said to move"), ("span.moved[1] !== span.end", "span.moved[1] === span.end", "captions: the spans that stay are said to move")])
SHOWN = "  const shown = far.length > 0 ? far[0] : spans[spans.length - 1];"
each(SHOWN, [("far.length > 0 ? far[0] : spans[spans.length - 1]", "spans[spans.length - 1]", "captions: the count is shown for the last span"), ("far.length > 0 ? far[0] : spans[spans.length - 1]", "far.length > 0 ? far[far.length - 1] : spans[spans.length - 1]", "captions: the count is shown for the last span that moves"),
             (": spans[spans.length - 1]", ": spans[0]", "captions: when no span moves the count is shown for the first")])
C1 = "  push('ticket', `A ticket of ${several(count, 'character', 'characters')}, as it came. People marked ${several(spans.length, 'piece', 'pieces')} of it: ${joined(spans.map((span) => `the ${span.label}`))}. A mark is a span: the place where a piece starts and the place where it ends, counted in characters from 0.`);"
each(C1, [("several(count, 'character', 'characters')", "`${count} characters`", "caption 1: a ticket of one character is said in the plural"), ("several(spans.length, 'piece', 'pieces')", "`${spans.length} pieces`", "caption 1: one piece is said in the plural"),
          ("`the ${span.label}`", "span.label", "caption 1: the names of the pieces without the"), ("counted in characters from 0", "counted in characters from 1", "caption 1: the places are said to be counted from 1"), ("push('ticket'", "push('text'", "caption 1: the beat has another name"),
          ("several(count, 'character'", "several(left, 'character'", "caption 1: the ticket is said as long as the cleaned text")])
C2 = "  push('out', `Cleaning makes one space of every run of blanks, and leaves none at the ends of the text. Here it takes out ${several(count - left, 'character', 'characters')}: the text is ${several(left, 'character', 'characters')} long afterwards, and what stood after a gap has moved to the left.`);"
each(C2, [("several(count - left, 'character', 'characters')", "`${count - left} characters`", "caption 2: one character taken out is said in the plural"), ("several(count - left,", "several(count,", "caption 2: every character is said to be taken out"),
          ("several(left, 'character', 'characters')} long", "`${left} characters`} long", "caption 2: a cleaned text of one character is said in the plural"), ("several(left, 'character', 'characters')} long", "several(count, 'character', 'characters')} long", "caption 2: the cleaned text is said as long as the ticket"),
          ("moved to the left", "moved to the right", "caption 2: the text is said to move to the right")])
C3 = "  push('shipped', `What shipped cleaned the text and left the spans as they were. A span is two numbers, and they point at the same places as before: ${stillSaid(right, spans.length)}.`);"
each(C3, [("stillSaid(right, spans.length)", "stillSaid(wrong.length, spans.length)", "caption 3: the wrong spans are counted as right"), ("stillSaid(right, spans.length)", "stillSaid(right, right)", "caption 3: the right spans are counted of themselves"), ("A span is two numbers", "A span is three numbers", "caption 3: other words")])
C4 = "  push('silent', `${wrong.length === 0 ? 'Here every span still marks its text, since nothing was taken out before any of them.' : `The old places of ${joined(wrong.map((span) => `the ${span.label}`))} now mark ${joined(wrong.map((span) => quoted(span.shipped)))}.`} No line failed: a slice of a string gives what is there, and never an error.`);"
each(C4, [("wrong.length === 0 ? 'Here every span still marks its text, since nothing was taken out before any of them.' : ", "", "caption 4: wrong spans are named when there are none"), ("wrong.length === 0 ?", "right === 0 ?", "caption 4: the words go by the right spans"),
          ("joined(wrong.map((span) => `the ${span.label}`))", "joined(spans.map((span) => `the ${span.label}`))", "caption 4: every span is named as wrong"), ("quoted(span.shipped)", "quoted(span.marked)", "caption 4: the wrong spans are said to mark what was marked"),
          ("quoted(span.shipped)", "span.shipped", "caption 4: what the old places mark without quotes"), ("No line failed:", "Nothing failed:", "caption 4: other words")])
C5 = "  push('kept', `The rule cleans the text one character at a time and writes down the place of every character that it keeps: ${runsSaid(trace.kept)}. A span moves by counting: before place ${shown.start} stand ${shown.moved[0]} kept characters, and before place ${shown.end} stand ${shown.moved[1]}.`);"
each(C5, [("runsSaid(trace.kept)", "runsSaid(takenOut(trace))", "caption 5: the places that were taken out are said as kept"), ("before place ${shown.start} stand ${shown.moved[0]}", "before place ${shown.moved[0]} stand ${shown.start}", "caption 5: the place and the count of the start are swapped"),
          ("before place ${shown.end} stand ${shown.moved[1]}", "before place ${shown.end} stand ${shown.moved[0]}", "caption 5: the count before the end is that before the start"), ("before place ${shown.end} stand", "before place ${shown.start} stand", "caption 5: the end is said at the place of the start"),
          ("one character at a time", "one word at a time", "caption 5: other words")])
C6 = "  push('moved', `${far.length === 0 ? 'So every span stays where it is.' : `So ${joined(far.map((span) => `the ${span.label} moves from ${places(span.start, span.end)} to ${places(span.moved[0], span.moved[1])}`))}.`} ${fine(trace).length === spans.length ? `${spans.length === 1 ? 'The span marks its text' : `All ${spans.length} spans mark their text`} again.` : `The spans now mark ${joined(spans.map((span) => quoted(span.now)))}.`}`);"
each(C6, [("far.length === 0 ? 'So every span stays where it is.' : ", "", "caption 6: nothing is said when no span moves"), ("joined(far.map(", "joined(spans.map(", "caption 6: every span is said to move"), ("places(span.start, span.end)} to ${places(span.moved[0], span.moved[1])}", "places(span.moved[0], span.moved[1])} to ${places(span.start, span.end)}", "caption 6: from and to are swapped"),
          ("fine(trace).length === spans.length ?", "still(trace).length === spans.length ?", "caption 6: the words go by what shipped"), ("spans.length === 1 ? 'The span marks its text' : ", "", "caption 6: one span is said as all"), ("quoted(span.now)", "quoted(span.marked)", "caption 6: the spans are said to mark what was marked"),
          ("`All ${spans.length} spans mark their text`", "`All spans mark their text`", "caption 6: the count of spans is left out")])
C7 = "  push('practice', `Practice variation: ${cameWith(practice.unseen)}. As shipped ${areKept(practice.unseen)}, and the spans mark ${several(lengthOfAll(practice.shipped.marked), 'character', 'characters')}. Left out, with every place still that of the ticket as it came, they mark ${"
each(C7, [("cameWith(practice.unseen)", "cameWith(spans.length)", "caption 7: the count of spans is said for the characters"), ("areKept(practice.unseen)", "areKept(spans.length)", "caption 7: are kept goes by the count of spans"), ("lengthOfAll(practice.shipped.marked)", "lengthOfAll(practice.answer.marked)", "caption 7: what shipped is said to mark what the answer marks"),
          ("several(lengthOfAll(practice.shipped.marked), 'character', 'characters')", "`${lengthOfAll(practice.shipped.marked)} characters`", "caption 7: one marked character is said in the plural"), ("Practice variation:", "Practice:", "caption 7: other words")])
add("    lengthOfAll(practice.answer.marked)}: ${joined(practice.answer.marked)}.`);", "    lengthOfAll(practice.shipped.marked)}: ${joined(practice.answer.marked)}.`);", "caption 7: the answer is said to mark as many characters as what shipped")
add("    lengthOfAll(practice.answer.marked)}: ${joined(practice.answer.marked)}.`);", "    lengthOfAll(practice.answer.marked)}: ${joined(practice.shipped.marked)}.`);", "caption 7: the pieces are those of what shipped")
add("    lengthOfAll(practice.answer.marked)}: ${joined(practice.answer.marked)}.`);", "    lengthOfAll(practice.answer.marked)}: ${practice.answer.marked.join(', ')}.`);", "caption 7: the pieces with commas only")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "timeline: no marker at the start")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a ramp goes past its end")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a ramp is under 0 before its start")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every ramp takes twice as long")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: every ramp begins with its beat")
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "layout: the left edge is further right")
ROWS = "export const ROWS = { room: 79, pitch: 11, wide: 6.3 * 1.1, head: [76, 144, 212], cells: [96, 164, 232], line: 5, name: 20, runs: 284, counts: 302 };"
each(ROWS, [("room: 79", "room: 78", "layout: room for 78 characters"), ("room: 79", "room: 80", "layout: room for 80 characters"), ("pitch: 11", "pitch: 10", "layout: narrower cells"), ("wide: 6.3 * 1.1", "wide: 6.3", "layout: a character is held to be narrower"), ("wide: 6.3 * 1.1", "wide: 6.3 * 1.2", "layout: a character is held to be wider"),
            ("head: [76, 144, 212]", "head: [78, 144, 212]", "layout: the first line of words stands lower"), ("head: [76, 144, 212]", "head: [76, 142, 212]", "layout: the second line of words stands higher"), ("head: [76, 144, 212]", "head: [76, 144, 214]", "layout: the third line of words stands lower"),
            ("cells: [96, 164, 232]", "cells: [98, 164, 232]", "layout: the first row stands lower"), ("cells: [96, 164, 232]", "cells: [96, 162, 232]", "layout: the second row stands higher"), ("cells: [96, 164, 232]", "cells: [96, 164, 234]", "layout: the third row stands lower"),
            ("line: 5", "line: 4", "layout: the lines of the spans stand higher"), ("name: 20", "name: 22", "layout: the names stand lower"), ("runs: 284", "runs: 286", "layout: the kept places stand lower"), ("counts: 302", "counts: 300", "layout: the counts stand higher")])
add("export const xOf = (place) => X_NOTE + ROWS.pitch * place;", "export const xOf = (place) => X_NOTE + ROWS.pitch * (place + 1);", "layout: the cells begin one cell further right")
FITS = "export const fits = (label, cells) => lettersOf(label).length * ROWS.wide <= cells * ROWS.pitch;"
each(FITS, [("lettersOf(label).length * ROWS.wide <= cells * ROWS.pitch", "lettersOf(label).length * ROWS.wide < cells * ROWS.pitch", "fits: a name as wide as nothing does not fit a span of nothing"), ("lettersOf(label).length", "label.length", "fits: a character that JavaScript counts as two is held to be two wide"),
            ("<= cells * ROWS.pitch", "<= (cells + 1) * ROWS.pitch", "fits: a name may be a cell wider than its span"), ("<= cells * ROWS.pitch", "<= (cells - 1) * ROWS.pitch", "fits: a name has to be a cell narrower than its span")])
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
add("  const count = lettersOf(trace.text).length;\n  const left = lettersOf(trace.clean).length;\n  return { t,", "  const count = lettersOf(trace.text).length - 1;\n  const left = lettersOf(trace.clean).length;\n  return { t,", "scene: the last character of the ticket never comes")
add("  const left = lettersOf(trace.clean).length;\n  return { t,", "  const left = lettersOf(trace.clean).length - 1;\n  return { t,", "scene: the last character of the cleaned text never comes")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: the caption is always the first")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was given")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex: beatIndex + 1, beat: beat.kind, caption: beat.caption, trace,", "scene: the beats are counted from 1")
S1 = "    letters: Math.ceil(state('ticket', 0.3, 1.6) * count),"
each(S1, [("0.3, 1.6", "0.5, 1.6", "scene: the characters of the ticket come later"), ("0.3, 1.6", "0.3, 1.2", "scene: the characters of the ticket come faster"), ("Math.ceil(", "Math.floor(", "scene: a character of the ticket comes when its time is over"), ("* count)", "* left)", "scene: as many characters of the ticket come as the cleaned text has")])
S2 = "    spans: Math.ceil(state('ticket', 2.2, 1.2) * trace.spans.length),"
each(S2, [("2.2, 1.2", "2.0, 1.2", "scene: the spans of the ticket come earlier"), ("2.2, 1.2", "2.2, 1.6", "scene: the spans of the ticket come slower"), ("Math.ceil(", "Math.round(", "scene: a span of the ticket comes at half its time"), ("state('ticket', 2.2", "state('out', 2.2", "scene: the spans of the ticket come a beat late")])
S3 = "    out: Math.ceil(state('out', 0.4, 2.0) * (count - left)),"
each(S3, [("0.4, 2.0", "0.6, 2.0", "scene: the boxes come later"), ("0.4, 2.0", "0.4, 1.6", "scene: the boxes come faster"), ("Math.ceil(", "Math.floor(", "scene: a box comes when its time is over"), ("* (count - left))", "* count)", "scene: a box is counted for every character"),
          ("state('out'", "state('ticket'", "scene: the boxes come with the ticket")])
add("    shippedHead: since('shipped', 0.3),", "    shippedHead: since('shipped', 0.5),", "scene: the second line of words comes later")
add("    shippedHead: since('shipped', 0.3),", "    shippedHead: since('out', 0.3),", "scene: the second line of words comes a beat early")
S4 = "    shippedLetters: Math.ceil(state('shipped', 0.3, 1.6) * left),"
each(S4, [("0.3, 1.6", "0.5, 1.6", "scene: the second row comes later"), ("0.3, 1.6", "0.3, 2.0", "scene: the second row comes slower"), ("Math.ceil(", "Math.floor(", "scene: a character of the second row comes when its time is over"), ("* left)", "* count)", "scene: the second row is counted as long as the ticket")])
S5 = "    shippedSpans: Math.ceil(state('shipped', 2.2, 1.2) * trace.spans.length),"
each(S5, [("2.2, 1.2", "2.4, 1.2", "scene: the spans of what shipped come later"), ("2.2, 1.2", "2.2, 0.8", "scene: the spans of what shipped come faster"), ("Math.ceil(", "Math.round(", "scene: a span of what shipped comes at half its time"), ("state('shipped', 2.2", "state('silent', 2.2", "scene: the spans of what shipped come a beat late")])
add("    shippedLine: state('silent', 0.6, 0.5),", "    shippedLine: state('silent', 0.8, 0.5),", "scene: the result of what shipped comes later")
add("    shippedLine: state('silent', 0.6, 0.5),", "    shippedLine: state('silent', 0.6, 0.3),", "scene: the result of what shipped comes faster")
add("    shippedLine: state('silent', 0.6, 0.5),", "    shippedLine: state('shipped', 0.6, 0.5),", "scene: the result of what shipped comes a beat early")
add("    keptHead: since('kept', 0.3),", "    keptHead: since('kept', 0.1),", "scene: the third line of words comes earlier")
add("    keptHead: since('kept', 0.3),", "    keptHead: since('moved', 0.3),", "scene: the third line of words comes a beat late")
S6 = "    keptLetters: Math.ceil(state('kept', 0.3, 1.6) * left),"
each(S6, [("0.3, 1.6", "0.1, 1.6", "scene: the third row comes earlier"), ("0.3, 1.6", "0.3, 1.2", "scene: the third row comes faster"), ("Math.ceil(", "Math.round(", "scene: a character of the third row comes at half its time"), ("state('kept'", "state('silent'", "scene: the third row comes a beat early")])
add("    runs: state('kept', 2.4, 0.5),", "    runs: state('kept', 2.2, 0.5),", "scene: the kept places come earlier")
add("    runs: state('kept', 2.4, 0.5),", "    runs: state('kept', 2.4, 0.7),", "scene: the kept places come slower")
add("    counts: state('moved', 0.3, 0.5),", "    counts: state('moved', 0.5, 0.5),", "scene: the counts come later")
add("    counts: state('moved', 0.3, 0.5),", "    counts: state('moved', 0.3, 0.3),", "scene: the counts come faster")
add("    counts: state('moved', 0.3, 0.5),", "    counts: state('kept', 0.3, 0.5),", "scene: the counts come a beat early")
S7 = "    movedSpans: Math.ceil(state('moved', 1.0, 1.4) * trace.spans.length),"
each(S7, [("1.0, 1.4", "0.8, 1.4", "scene: the moved spans come earlier"), ("1.0, 1.4", "1.0, 1.8", "scene: the moved spans come slower"), ("Math.ceil(", "Math.floor(", "scene: a moved span comes when its time is over"), ("state('moved', 1.0", "state('practice', 1.0", "scene: the moved spans come a beat late")])
add("    ruleLine: state('moved', 3.0, 0.5),", "    ruleLine: state('moved', 2.8, 0.5),", "scene: the result of the rule comes earlier")
add("    ruleLine: state('moved', 3.0, 0.5),", "    ruleLine: state('moved', 3.0, 0.3),", "scene: the result of the rule comes faster")
add("    practice: state('practice', 0.4, 0.5),", "    practice: state('practice', 0.6, 0.5),", "scene: the practice variation comes later")
add("    practice: state('practice', 0.4, 0.5),", "    practice: state('practice', 0.4, 0.7),", "scene: the practice variation comes slower")
add("    practice: state('practice', 0.4, 0.5),", "    practice: state('moved', 0.4, 0.5),", "scene: the practice variation comes a beat early")
add("    practiceLine: state('practice', 2.6, 0.5),", "    practiceLine: state('practice', 2.4, 0.5),", "scene: the result of the practice variation comes earlier")
add("    practiceLine: state('practice', 2.6, 0.5),", "    practiceLine: state('practice', 2.6, 0.3),", "scene: the result of the practice variation comes faster")
add("    finished };", "    finished: true };", "scene: the animation is finished from the start")

# ---------------------------------------------------------------- the drawing
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf7', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "colors: another white")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf6', DIM = '#9aa5be', BG = '#0d1119', TRACK = '#33405c';", "colors: another grey")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d111a', TRACK = '#33405c';", "colors: another background")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405d';", "colors: another dark box")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98b', AMBER = '#f0b94b', RED = '#e2606c';", "colors: another green")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94c', RED = '#e2606c';", "colors: another amber")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606d';", "colors: another red")
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "font: another font")
add("  ctx.font = `${size}px ${MONO}`;", "  ctx.font = `${size + 1}px ${MONO}`;", "font: every text is larger")
add("  ctx.textAlign = align;", "  ctx.textAlign = 'left';", "font: every text begins at its place")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);", "font: a text has the color of what was drawn before")
add("  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y + 1);", "font: every text stands lower")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = INK, size = 10.5, align = 'left') {", "font: a text without a color is white")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'center') {", "font: a text without a side stands around its place")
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
add("  const raw = lettersOf(trace.text);\n  const clean = lettersOf(trace.clean);\n  const gone", "  const raw = lettersOf(trace.clean);\n  const clean = lettersOf(trace.clean);\n  const gone", "drawing: the first row is the cleaned text")
add("  const clean = lettersOf(trace.clean);\n  const gone", "  const clean = lettersOf(trace.text);\n  const gone", "drawing: the cleaned rows are the ticket as it came")
add("  const raw = lettersOf(trace.text);\n  const clean = lettersOf(trace.clean);\n  const gone", "  const raw = trace.text.split('');\n  const clean = lettersOf(trace.clean);\n  const gone", "drawing: a character that JavaScript counts as two has two cells")
add("  const right = still(trace).length;\n  const moved_", "  const right = off(trace).length;\n  const moved_", "drawing: the wrong spans are counted as right")
add("  const moved_ = fine(trace).length;", "  const moved_ = spans.length;", "drawing: every span is held to mark its text with the rule")
TITLE = "  label_(ctx, `after cleaning, ${stillSaid(right, spans.length)} as shipped, and ${moved_} of ${spans.length} with the rule`, X_NOTE, 30, INK, 13);"
each(TITLE, [("stillSaid(right, spans.length)", "stillSaid(moved_, spans.length)", "title: what shipped is said to get right what the rule gets right"), ("and ${moved_} of ${spans.length}", "and ${right} of ${spans.length}", "title: the rule is said to get right what shipped gets right"),
             ("of ${spans.length} with the rule", "of ${moved_} with the rule", "title: the rule is counted of itself"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 32, INK, 13);", "title: stands lower"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, DIM, 13);", "title: in grey"),
             ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, INK, 12);", "title: smaller"), ("`after cleaning,", "`After cleaning,", "title: begins with a capital")])
SECOND = "  label_(ctx, 'a span is where a marked piece of the text starts and where it ends; cleaning takes blanks out, so these places move', X_NOTE, 50, DIM);"
each(SECOND, [("so these places move", "so the places move", "second line: other words"), ("X_NOTE, 50, DIM);", "X_NOTE, 52, DIM);", "second line: stands lower"), ("X_NOTE, 50, DIM);", "X_NOTE, 50, INK);", "second line: in white"), ("X_NOTE, 50, DIM);", "X_NOTE + 2, 50, DIM);", "second line: stands further right")])
add("  const row = (letters, shown, y) => letters.slice(0, shown).forEach((letter, place) => {", "  const row = (letters, shown, y) => letters.forEach((letter, place) => {", "rows: every character is there from the start")
add("  const row = (letters, shown, y) => letters.slice(0, shown).forEach((letter, place) => {", "  const row = (letters, shown, y) => letters.slice(0, shown - 1).forEach((letter, place) => {", "rows: the last character never comes")
CELL = "    if (isBlank(letter)) bar(xOf(place) + 2, y - 4, 2, 2, DIM); else label_(ctx, letter, xOf(place), y, INK);"
each(CELL, [("if (isBlank(letter)) bar(xOf(place) + 2, y - 4, 2, 2, DIM); else ", "", "rows: a blank is written as a character"), ("isBlank(letter)", "letter === ' '", "rows: only a space is a dot"), ("xOf(place) + 2, y - 4", "xOf(place) + 3, y - 4", "rows: a dot stands further right"),
            ("y - 4, 2, 2, DIM", "y - 5, 2, 2, DIM", "rows: a dot stands higher"), ("y - 4, 2, 2, DIM", "y - 4, 3, 3, DIM", "rows: a dot is larger"), ("2, 2, DIM);", "2, 2, INK);", "rows: a dot in white"), ("letter, xOf(place), y, INK);", "letter, xOf(place), y);", "rows: the characters in grey"),
            ("letter, xOf(place), y, INK);", "letter, xOf(place) + 1, y, INK);", "rows: the characters stand a point further right"), ("letter, xOf(place), y, INK);", "letter.toLowerCase(), xOf(place), y, INK);", "rows: the characters in small letters"),
            ("letter, xOf(place), y, INK);", "letter, xOf(place), y, INK, 10.5, 'center');", "rows: a character stands around the start of its cell")])
LINE = "    bar(xOf(start) - 1, y + ROWS.line, (end - start) * ROWS.pitch - 3, 3, color);"
each(LINE, [("xOf(start) - 1", "xOf(start)", "spans: a line begins a point further right"), ("(end - start) * ROWS.pitch - 3", "(end - start) * ROWS.pitch", "spans: a line reaches into the next cell"), ("(end - start) * ROWS.pitch - 3", "(end - start - 1) * ROWS.pitch - 3", "spans: a line is a cell short"),
            ("- 3, 3, color);", "- 3, 2, color);", "spans: a line is thinner"), ("3, color);", "3, INK);", "spans: every line in white"), ("y + ROWS.line", "y - ROWS.line", "spans: a line runs through its characters")])
NAME = "    label_(ctx, name, xOf(start) + ((end - start) * ROWS.pitch - 5) / 2, y + ROWS.name, color, 10.5, 'center');"
each(NAME, [("((end - start) * ROWS.pitch - 5) / 2", "((end - start) * ROWS.pitch) / 2", "spans: a name stands right of the middle of its line"), ("xOf(start) + ((end - start) * ROWS.pitch - 5) / 2", "xOf(start)", "spans: a name stands around the start of its line"), ("color, 10.5, 'center'", "color, 10.5, 'left'", "spans: a name begins at the middle of its line"),
            ("y + ROWS.name, color", "y + ROWS.name, DIM", "spans: every name in grey"), ("name, xOf(start)", "name.toUpperCase(), xOf(start)", "spans: the names in capitals"), ("color, 10.5, 'center'", "color, 11, 'center'", "spans: the names are larger")])
HEAD0 = "  label_(ctx, `the ticket as it came: ${several(raw.length, 'character', 'characters')}, with ${several(spans.length, 'span', 'spans')} at ${joined(spans.map((span) => places(span.start, span.end)))}`, X_NOTE, ROWS.head[0]);"
each(HEAD0, [("several(raw.length, 'character', 'characters')", "`${raw.length} characters`", "first line: a ticket of one character is said in the plural"), ("several(raw.length,", "several(clean.length,", "first line: the ticket is said as long as the cleaned text"),
             ("several(spans.length, 'span', 'spans')", "`${spans.length} spans`", "first line: one span is said in the plural"), ("places(span.start, span.end)", "places(span.moved[0], span.moved[1])", "first line: the spans are said where they move to"), ("X_NOTE, ROWS.head[0]);", "X_NOTE, ROWS.head[0], INK);", "first line: in white"),
             ("X_NOTE, ROWS.head[0]);", "X_NOTE + 2, ROWS.head[0]);", "first line: stands further right"), ("`the ticket as it came:", "`the ticket:", "first line: other words")])
GONE = "  gone.slice(0, scene.out).forEach((place) => bar(xOf(place) - 2, ROWS.cells[0] - 10, ROWS.pitch - 1, 13, TRACK));"
each(GONE, [("gone.slice(0, scene.out)", "gone", "boxes: every box is there from the start"), ("gone.slice(0, scene.out)", "gone.slice(0, scene.out - 1)", "boxes: the last box never comes"), ("xOf(place) - 2", "xOf(place) - 1", "boxes: a box stands a point further right"), ("ROWS.cells[0] - 10", "ROWS.cells[0] - 9", "boxes: a box stands lower"),
            ("ROWS.pitch - 1, 13", "ROWS.pitch, 13", "boxes: a box is as wide as its cell"), ("ROWS.pitch - 1, 13", "ROWS.pitch - 1, 12", "boxes: a box is lower"), ("13, TRACK));", "13, DIM));", "boxes: a box in grey"), ("ROWS.cells[0] - 10", "ROWS.cells[1] - 10", "boxes: the boxes stand in the second row")])
add("  row(raw, scene.letters, ROWS.cells[0]);", "  row(raw, scene.letters, ROWS.cells[1]);", "rows: the ticket stands in the second row")
add("  row(raw, scene.letters, ROWS.cells[0]);", "  row(raw, scene.shippedLetters, ROWS.cells[0]);", "rows: the ticket comes with the second row")
RAW = "  spans.slice(0, scene.spans).forEach((span) => under(span.start, span.end, span.label, ROWS.cells[0], INK));"
each(RAW, [("spans.slice(0, scene.spans)", "spans", "spans: the spans of the ticket are there from the start"), ("under(span.start, span.end,", "under(span.moved[0], span.moved[1],", "spans: the spans of the ticket are drawn where they move to"), ("ROWS.cells[0], INK));", "ROWS.cells[0], DIM));", "spans: the spans of the ticket in grey"),
           ("span.label, ROWS.cells[0]", "span.marked, ROWS.cells[0]", "spans: the spans of the ticket are named by what they mark"), ("spans.slice(0, scene.spans)", "spans.slice(0, scene.shippedSpans)", "spans: the spans of the ticket come with those of what shipped")])
HEAD1 = "  if (scene.shippedHead) label_(ctx, `as shipped: the cleaned text, ${several(clean.length, 'character', 'characters')}, and the spans where they were`, X_NOTE, ROWS.head[1], RED);"
each(HEAD1, [("if (scene.shippedHead) ", "", "second line of words: there from the start"), ("scene.shippedHead", "scene.keptHead", "second line of words: comes with the third"), ("several(clean.length, 'character', 'characters')", "`${clean.length} characters`", "second line of words: a cleaned text of one character is said in the plural"),
             ("several(clean.length,", "several(raw.length,", "second line of words: the cleaned text is said as long as the ticket"), ("ROWS.head[1], RED);", "ROWS.head[1], GREEN);", "second line of words: in green"), ("ROWS.head[1], RED);", "ROWS.head[1]);", "second line of words: in grey"),
             ("and the spans where they were", "and the spans as they were", "second line of words: other words")])
add("  row(clean, scene.shippedLetters, ROWS.cells[1]);", "  row(raw, scene.shippedLetters, ROWS.cells[1]);", "rows: the second row is the ticket as it came")
add("  row(clean, scene.shippedLetters, ROWS.cells[1]);", "  row(clean, scene.keptLetters, ROWS.cells[1]);", "rows: the second row comes with the third")
SHIP = "  spans.slice(0, scene.shippedSpans).forEach((span) => under(span.start, span.end, span.label, ROWS.cells[1], RED));"
each(SHIP, [("spans.slice(0, scene.shippedSpans)", "spans", "spans: the spans of what shipped are there from the start"), ("under(span.start, span.end,", "under(span.moved[0], span.moved[1],", "spans: what shipped is drawn with the spans moved"), ("ROWS.cells[1], RED));", "ROWS.cells[1], GREEN));", "spans: the spans of what shipped in green"),
            ("ROWS.cells[1], RED));", "ROWS.cells[2], RED));", "spans: the spans of what shipped stand in the third row"), ("spans.slice(0, scene.shippedSpans)", "spans.slice(0, scene.movedSpans)", "spans: the spans of what shipped come with those of the rule")])
HEAD2 = "  if (scene.keptHead) label_(ctx, `the rule: the cleaned text, and the spans at ${joined(spans.map((span) => places(span.moved[0], span.moved[1])))}`, X_NOTE, ROWS.head[2], GREEN);"
each(HEAD2, [("if (scene.keptHead) ", "", "third line of words: there from the start"), ("scene.keptHead", "scene.shippedHead", "third line of words: comes with the second"), ("places(span.moved[0], span.moved[1])", "places(span.start, span.end)", "third line of words: the spans are said where they were"),
             ("ROWS.head[2], GREEN);", "ROWS.head[2], RED);", "third line of words: in red"), ("`the rule: the cleaned text,", "`the rule: the same text,", "third line of words: other words"), ("joined(spans.map(", "(spans.map(", "third line of words: the places with commas and no blanks")])
add("  row(clean, scene.keptLetters, ROWS.cells[2]);", "  row(clean, scene.shippedLetters, ROWS.cells[2]);", "rows: the third row comes with the second")
add("  row(clean, scene.keptLetters, ROWS.cells[2]);", "  row(raw, scene.keptLetters, ROWS.cells[2]);", "rows: the third row is the ticket as it came")
MOVE = "  spans.slice(0, scene.movedSpans).forEach((span) => under(span.moved[0], span.moved[1], span.label, ROWS.cells[2], GREEN));"
each(MOVE, [("spans.slice(0, scene.movedSpans)", "spans", "spans: the moved spans are there from the start"), ("under(span.moved[0], span.moved[1],", "under(span.start, span.end,", "spans: the rule is drawn with the spans where they were"), ("under(span.moved[0], span.moved[1],", "under(span.moved[0], span.moved[0] + span.end - span.start,", "spans: a moved span is drawn as long as it was"),
            ("ROWS.cells[2], GREEN));", "ROWS.cells[2], RED));", "spans: the moved spans in red"), ("span.label, ROWS.cells[2]", "span.now, ROWS.cells[2]", "spans: the moved spans are named by what they mark")])
RUNSL = "  say(scene.runs, `the places of the characters that are kept: ${runsSaid(trace.kept)}`, X_NOTE, ROWS.runs, INK);"
each(RUNSL, [("scene.runs,", "scene.counts,", "kept places: come with the counts"), ("runsSaid(trace.kept)", "runsSaid(gone)", "kept places: the places that were taken out"), ("runsSaid(trace.kept)", "trace.kept.length", "kept places: only their count"), ("ROWS.runs, INK);", "ROWS.runs, DIM);", "kept places: in grey"),
             ("`the places of the characters that are kept:", "`the places that are kept:", "kept places: other words"), ("X_NOTE, ROWS.runs", "X_NOTE, ROWS.counts", "kept places: stand where the counts stand")])
CNT = "  say(scene.counts, `kept characters before the start of a span: ${joined(spans.map((span) => `${span.moved[0]} before place ${span.start}`))}`, X_NOTE, ROWS.counts, DIM);"
each(CNT, [("scene.counts,", "scene.runs,", "counts: come with the kept places"), ("`${span.moved[0]} before place ${span.start}`", "`${span.start} before place ${span.moved[0]}`", "counts: the count and the place are swapped"), ("`${span.moved[0]} before place ${span.start}`", "`${span.moved[1]} before place ${span.end}`", "counts: the ends are said"),
           ("ROWS.counts, DIM);", "ROWS.counts, INK);", "counts: in white"), ("joined(spans.map(", "joined(spans.slice(1).map(", "counts: the first span is left out"), ("`kept characters before the start of a span:", "`kept characters before a span:", "counts: other words")])
P1 = "  say(scene.practice, `practice: ${cameWith(practice.unseen)}; as shipped ${areKept(practice.unseen)}, and the spans mark ${several(lengthOfAll(practice.shipped.marked), 'character', 'characters')}`, X_NOTE, 342, AMBER);"
each(P1, [("cameWith(practice.unseen)", "cameWith(gone.length)", "practice: the characters that cannot be seen are counted as the blanks taken out"), ("areKept(practice.unseen)", "areKept(gone.length)", "practice: are kept goes by the blanks taken out"),
          ("lengthOfAll(practice.shipped.marked)", "lengthOfAll(practice.answer.marked)", "practice: what shipped is said to mark what the answer marks"), ("several(lengthOfAll(practice.shipped.marked), 'character', 'characters')", "`${lengthOfAll(practice.shipped.marked)} characters`", "practice: one marked character is said in the plural"),
          ("X_NOTE, 342, AMBER);", "X_NOTE, 344, AMBER);", "practice: the first line stands lower"), ("X_NOTE, 342, AMBER);", "X_NOTE, 342, GREEN);", "practice: the first line in green"), ("scene.practice, `practice: ${cameWith", "scene.practiceLine, `practice: ${cameWith", "practice: the first line comes with the result"),
          ("`practice: ${cameWith", "`Practice: ${cameWith", "practice: the first line begins with a capital")])
P2 = "  say(scene.practice, `practice: left out, with every place still that of the ticket as it came, they mark ${lengthOfAll(practice.answer.marked)}: ${joined(practice.answer.marked)}`, X_NOTE, 364, AMBER);"
each(P2, [("they mark ${lengthOfAll(practice.answer.marked)}", "they mark ${lengthOfAll(practice.shipped.marked)}", "practice: the answer is said to mark as many characters as what shipped"), ("joined(practice.answer.marked)", "joined(practice.shipped.marked)", "practice: the pieces are those of what shipped"),
          ("joined(practice.answer.marked)", "practice.answer.marked.join(', ')", "practice: the pieces with commas only"), ("X_NOTE, 364, AMBER);", "X_NOTE, 362, AMBER);", "practice: the second line stands higher"), ("X_NOTE, 364, AMBER);", "X_NOTE, 364, RED);", "practice: the second line in red"),
          ("scene.practice, `practice: left out", "scene.ruleLine, `practice: left out", "practice: the second line comes with the result of the rule")])
R1 = "  say(scene.shippedLine, `as shipped: ${stillSaid(right, spans.length)}${off(trace).length === 0 ? '' : `; the old places mark ${joined(off(trace).map((span) => quoted(span.shipped)))}`}, and no line failed`, X_NOTE, 386, RED);"
each(R1, [("stillSaid(right, spans.length)", "stillSaid(moved_, spans.length)", "result 1: the count is that of the rule"), ("${off(trace).length === 0 ? '' : `; the old places mark ${joined(off(trace).map((span) => quoted(span.shipped)))}`}", "", "result 1: what the old places mark is not said"),
          ("off(trace).length === 0 ? ''", "right === 0 ? ''", "result 1: what the old places mark goes by the right spans"), ("quoted(span.shipped)", "quoted(span.now)", "result 1: the old places are said to mark what the rule marks"), ("off(trace).map((span) => quoted", "spans.map((span) => quoted", "result 1: every span is listed as wrong"),
          ("X_NOTE, 386, RED);", "X_NOTE, 388, RED);", "result 1: stands lower"), ("X_NOTE, 386, RED);", "X_NOTE, 386, AMBER);", "result 1: in amber"), ("scene.shippedLine,", "scene.ruleLine,", "result 1: comes with the result of the rule"), (", and no line failed`", "`", "result 1: that no line failed is not said")])
R2 = "  say(scene.ruleLine, `with the rule: ${moved_} of ${several(spans.length, 'span marks its text', 'spans mark their text')}; each moved as many places to the left as characters were taken out before it`, X_NOTE, 404, GREEN);"
each(R2, [("${moved_} of ${several", "${right} of ${several", "result 2: the count is that of what shipped"), ("several(spans.length, 'span marks its text', 'spans mark their text')", "`${spans.length} spans mark their text`", "result 2: one span is said in the plural"), ("to the left as characters", "to the right as characters", "result 2: the spans are said to move to the right"),
          ("X_NOTE, 404, GREEN);", "X_NOTE, 402, GREEN);", "result 2: stands higher"), ("X_NOTE, 404, GREEN);", "X_NOTE, 404, RED);", "result 2: in red"), ("scene.ruleLine, `with the rule", "scene.practice, `with the rule", "result 2: comes with the practice variation")])
R3 = "  say(scene.practiceLine, 'practice: the list of places works for anything that is taken out, as long as each kept character has its own place', X_NOTE, 422, AMBER);"
each(R3, [("scene.practiceLine,", "scene.practice,", "result 3: comes with the practice variation"), ("as long as each kept character has its own place", "as long as each character has a place", "result 3: other words"), ("X_NOTE, 422, AMBER);", "X_NOTE, 424, AMBER);", "result 3: stands lower"),
          ("X_NOTE, 422, AMBER);", "X_NOTE, 422, GREEN);", "result 3: in green"), ("X_NOTE, 422, AMBER);", "X_NOTE + 2, 422, AMBER);", "result 3: stands further right")])
add("  bar(30, 441, 10, 13, TRACK);", "  bar(30, 441, 10, 13, DIM);", "key: the box in grey")
add("  bar(30, 441, 10, 13, TRACK);", "  bar(30, 443, 10, 13, TRACK);", "key: the box stands lower")
add("  bar(30, 441, 10, 13, TRACK);", "  bar(30, 441, 12, 13, TRACK);", "key: the box is wider")
add("  bar(34, 447, 2, 2, DIM);", "  bar(34, 447, 2, 2, INK);", "key: the dot in white")
add("  bar(34, 447, 2, 2, DIM);", "  bar(36, 447, 2, 2, DIM);", "key: the dot stands further right")
add("  bar(34, 447, 2, 2, DIM);\n", "", "key: the dot is missing")
add("  label_(ctx, 'a blank that cleaning takes out', 48, 451);", "  label_(ctx, 'a blank that is taken out', 48, 451);", "key: other words for the box")
add("  label_(ctx, 'a blank that cleaning takes out', 48, 451);", "  label_(ctx, 'a blank that cleaning takes out', 50, 451);", "key: its first text stands further right")
add("  label_(ctx, 'a blank that cleaning takes out', 48, 451);", "  label_(ctx, 'a blank that cleaning takes out', 48, 451, INK);", "key: its first text in white")
add("  bar(330, 446, 18, 2, RED);", "  bar(330, 446, 18, 2, GREEN);", "key: the line of what shipped in green")
add("  bar(330, 446, 18, 2, RED);", "  bar(330, 446, 18, 4, RED);", "key: the line of what shipped is thicker")
add("  bar(330, 446, 18, 2, RED);", "  bar(332, 446, 18, 2, RED);", "key: the line of what shipped stands further right")
add("  label_(ctx, 'as shipped', 355, 451);", "  label_(ctx, 'shipped', 355, 451);", "key: other words for what shipped")
add("  label_(ctx, 'as shipped', 355, 451);", "  label_(ctx, 'as shipped', 355, 453);", "key: as shipped stands lower")
add("  bar(520, 446, 18, 2, GREEN);", "  bar(520, 446, 18, 2, RED);", "key: the line of the rule in red")
add("  bar(520, 446, 18, 2, GREEN);", "  bar(520, 444, 18, 2, GREEN);", "key: the line of the rule stands higher")
add("  bar(520, 446, 18, 2, GREEN);", "  bar(518, 446, 18, 2, GREEN);", "key: the line of the rule stands further left")
add("  label_(ctx, 'the rule', 545, 451);", "  label_(ctx, 'rule', 545, 451);", "key: other words for the rule")
add("  label_(ctx, 'the rule', 545, 451);", "  label_(ctx, 'the rule', 543, 451);", "key: the rule stands further left")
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
