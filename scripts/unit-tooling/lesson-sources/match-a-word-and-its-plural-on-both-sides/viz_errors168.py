"""Deliberate errors for the model of the figure of lesson 168: each is one change of the text of
pluralMatchModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
PLAIN = "export const plain = (text) => text.toLowerCase().split(/\\s+/).filter((word) => word.length > 0);"
each(PLAIN, [(".toLowerCase()", "", "plain: capital letters stay"), ("split(/\\s+/)", "split(' ')", "plain: only a blank cuts, and no tab"), (".filter((word) => word.length > 0)", "", "plain: a blank at the start gives a word of nothing"),
             ("word.length > 0", "word.length > 1", "plain: a word of one letter is dropped"), (".toLowerCase()", ".toUpperCase()", "plain: capital letters")])
S0 = "export function stem(word, answer = false) {"
each(S0, [("answer = false", "answer = true", "stem: the answer is the default")])
S1 = "  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;"
each(S1, [("word.length > 4", "word.length > 3", "stem: ties gives ty"), ("word.length > 4", "word.length > 5", "stem: flies gives flie"), ("word.length > 4 && ", "", "stem: the three letters ies give y"), ("endsWith('ies')", "endsWith('es')", "stem: every ending es gives y"),
          ("slice(0, -3)", "slice(0, -2)", "stem: policies gives policiy"), ("}y`", "}ie`", "stem: policies gives policie")])
S2 = "  if (answer && word.length > 4 && (word.endsWith('sses') || word.endsWith('xes'))) return word.slice(0, -2);"
each(S2, [("answer && ", "", "stem: the worked example cuts es after ss too"), ("word.length > 4 && (", "word.length > 3 && (", "stem: with the answer sses gives ss"), ("word.length > 4 && (", "word.length > 5 && (", "stem: with the answer boxes gives boxe"),
          ("endsWith('sses')", "endsWith('ses')", "stem: with the answer cases gives cas"), ("endsWith('xes')", "endsWith('es')", "stem: with the answer every es is cut"), (" || word.endsWith('xes')", "", "stem: with the answer boxes keeps its e"),
          ("(word.endsWith('sses') || ", "(", "stem: with the answer addresses keeps its e"), ("return word.slice(0, -2);", "return word.slice(0, -1);", "stem: the answer cuts one letter")])
S3 = "  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);"
each(S3, [("word.length > 3", "word.length > 2", "stem: gas gives ga"), ("word.length > 3", "word.length > 4", "stem: news stays"), (" && !word.endsWith('ss')", "", "stem: address gives addres"), (" && !word.endsWith('us')", "", "stem: status gives statu"),
          ("word.endsWith('s') && ", "", "stem: every long word loses its last letter"), ("slice(0, -1)", "slice(0, -2)", "stem: two letters are cut for an s")])
STEMMED = "export const stemmed = (text, answer = false) => plain(text).map((word) => stem(word, answer));"
each(STEMMED, [("stem(word, answer)", "stem(word)", "stemmed: the answer is not handed on"), ("plain(text).map", "text.split(' ').map", "stemmed: capital letters stay"), ("answer = false", "answer = true", "stemmed: the answer is the default")])
C1 = "  const wanted = new Set(words(query));"
each(C1, [("words(query)", "plain(query)", "counted: the query is always read as written")])
C2 = "  return pages.map(([name, text]) => [name, new Set(words(text).filter((word) => wanted.has(word))).size]);"
each(C2, [("new Set(words(text).filter((word) => wanted.has(word))).size", "words(text).filter((word) => wanted.has(word)).length", "counted: a word that a page has twice counts twice"), ("wanted.has(word)", "!wanted.has(word)", "counted: the words that the query lacks are counted"),
          ("[name, new Set", "[text, new Set", "counted: the text of the page is given and not its name"), ("words(text)", "plain(text)", "counted: the pages are always read as written")])
B1 = "  let top = [null, 0];"
each(B1, [("[null, 0]", "[null, -1]", "best: without any word the first page is found"), ("[null, 0]", "['', 0]", "best: nothing has an empty name")])
B2 = "  for (const pair of counted(query, pages, words)) if (pair[1] > top[1]) top = pair;"
each(B2, [("pair[1] > top[1]", "pair[1] >= top[1]", "best: of pages with as many words the last is found"), ("counted(query, pages, words)", "counted(query, pages.slice(1), words)", "best: the first page is not looked at"),
          ("pair[1] > top[1]", "pair[1] > top[1] + 1", "best: a page with one word is not enough")])
TOLD = "export const told = ([name, count]) => (name === null ? 'nothing' : `${name} (${count} word${count === 1 ? '' : 's'})`);"
each(TOLD, [("name === null", "count === 1", "told: a page with one word is nothing"), ("'nothing'", "'none'", "told: another word for nothing"), ("count === 1 ? '' : 's'", "count === 1 ? 's' : ''", "told: one words and two word"),
            ("count === 1 ? '' : 's'", "count < 2 ? '' : 's'", "told: nought word"), ("${name} (${count} word", "${name}: (${count} word", "told: a colon after the name"), ("([name, count])", "([count, name])", "told: the name and the number are swapped")])

# ---------------------------------------------------------------- the room of the picture
IS = "const isText = (text, most) => typeof text === 'string' && text.length >= 1 && text.length <= most && [...text].every((sign) => (sign >= 'a' && sign <= 'z') || sign === ' ') && !text.startsWith(' ') && !text.endsWith(' ') && !text.includes('  ');"
each(IS, [("typeof text === 'string' && ", "", "room: what is no text is not refused by name"), ("text.length >= 1 && ", "", "room: an empty text passes"), ("text.length <= most", "text.length < most", "room: a text of the full length is refused"),
          ("text.length <= most && ", "", "room: a longer text passes"), ("sign >= 'a'", "sign > 'a'", "room: the letter a is refused"), ("sign <= 'z'", "sign < 'z'", "room: the letter z is refused"),
          ("(sign >= 'a' && sign <= 'z') || sign === ' '", "(sign >= 'a' && sign <= 'z')", "room: a blank is refused"), ("[...text].every(", "[...text].some(", "room: one small letter is enough"), (" && !text.startsWith(' ')", "", "room: a blank at the start passes"),
          (" && !text.endsWith(' ')", "", "room: a blank at the end passes"), (" && !text.includes('  ')", "", "room: two blanks pass")])
IW = "const isWord = (word, most) => isText(word, most) && !word.includes(' ');"
each(IW, [(" && !word.includes(' ')", "", "room: a name of two words passes")])
ROOM = "export const ROOM = { pages: [2, 4], name: 8, text: 40, queries: [1, 4], query: 25, words: [1, 6], word: 12 };"
each(ROOM, [("pages: [2, 4]", "pages: [2, 5]", "room: five pages"), ("pages: [2, 4]", "pages: [3, 4]", "room: three pages at least"), ("name: 8", "name: 9", "room: names of nine letters"), ("text: 40", "text: 41", "room: texts of 41"),
            ("queries: [1, 4]", "queries: [1, 5]", "room: five queries"), ("queries: [1, 4]", "queries: [2, 4]", "room: two queries at least"), ("query: 25", "query: 26", "room: queries of 26"), ("words: [1, 6]", "words: [1, 7]", "room: seven words"),
            ("words: [1, 6]", "words: [2, 6]", "room: the message says two words at least"), ("word: 12", "word: 13", "room: words of thirteen letters")])
PG = "  if (pages.length < ROOM.pages[0] || pages.length > ROOM.pages[1] || !pages.every(([name, text]) => isWord(name, ROOM.name) && isText(text, ROOM.text)) || new Set(pages.map((page) => page[0])).size !== pages.length) {"
each(PG, [("pages.length < ROOM.pages[0] || ", "", "room: one page passes"), ("pages.length > ROOM.pages[1] || ", "", "room: five pages pass"), ("isWord(name, ROOM.name) && ", "", "room: any name passes"), (" && isText(text, ROOM.text)", "", "room: any text passes"),
          ("isWord(name, ROOM.name)", "isText(name, ROOM.name)", "room: a name may have a blank"), ("isText(text, ROOM.text)", "isWord(text, ROOM.text)", "room: a text of two words is refused"), ("isWord(name, ROOM.name)", "isWord(name, ROOM.text)", "room: a name may be as long as a text"),
          ("isText(text, ROOM.text)", "isText(text, ROOM.query)", "room: a text may be as long as a query only"), (" || new Set(pages.map((page) => page[0])).size !== pages.length", "", "room: a name twice passes"),
          ("ROOM.pages[0] ||", "ROOM.pages[1] ||", "room: fewer than four pages are refused"), ("page[0])).size", "page[1])).size", "room: the texts must differ and not the names")])
PM = "    throw named('ValueError', `${ROOM.pages[0]} to ${ROOM.pages[1]} pages, each with a name of ${ROOM.name} small letters at most, once, and a text of ${ROOM.text} small letters and single blanks at most`);"
each(PM, [("named('ValueError', `${ROOM.pages[0]}", "named('TypeError', `${ROOM.pages[0]}", "room: the pages are refused with another error"), ("small letters at most, once", "letters at most, once", "room: the message about the pages has other words"),
          ("${ROOM.pages[0]} to ${ROOM.pages[1]} pages", "${ROOM.pages[1]} to ${ROOM.pages[0]} pages", "room: the message about the pages has its numbers swapped"), ("a name of ${ROOM.name}", "a name of ${ROOM.text}", "room: the message gives a name the length of a text"),
          ("a text of ${ROOM.text}", "a text of ${ROOM.name}", "room: the message gives a text the length of a name")])
QG = "  if (queries.length < ROOM.queries[0] || queries.length > ROOM.queries[1] || !queries.every(([text, wanted]) => isText(text, ROOM.query) && pages.some((page) => page[0] === wanted))) {"
each(QG, [("queries.length < ROOM.queries[0] || ", "", "room: no query passes"), ("queries.length > ROOM.queries[1] || ", "", "room: five queries pass"), ("isText(text, ROOM.query) && ", "", "room: any query passes"),
          (" && pages.some((page) => page[0] === wanted)", "", "room: a query for a page that is not there passes"), ("isText(text, ROOM.query)", "isText(text, ROOM.text)", "room: a query may be as long as a text"),
          ("isText(text, ROOM.query)", "isWord(text, ROOM.query)", "room: a query of two words is refused"), ("page[0] === wanted", "page[1] === wanted", "room: a query must be for the text of a page")])
QM = "    throw named('ValueError', `${ROOM.queries[0]} to ${ROOM.queries[1]} queries of ${ROOM.query} small letters and single blanks at most, each for one of the pages`);"
each(QM, [("named('ValueError', `${ROOM.queries[0]}", "named('KeyError', `${ROOM.queries[0]}", "room: the queries are refused with another error"), ("each for one of the pages", "each for a page", "room: the message about the queries has other words"),
          ("queries of ${ROOM.query}", "queries of ${ROOM.text}", "room: the message gives a query the length of a text"), ("${ROOM.queries[0]} to ${ROOM.queries[1]} queries", "${ROOM.queries[1]} to ${ROOM.queries[0]} queries", "room: the message about the queries has its numbers swapped")])
RG = "  if (!isText(practice.query, ROOM.query) || practice.words.length > ROOM.words[1] || !practice.words.every((word) => isWord(word, ROOM.word)) || !practice.words.some((word) => stem(word) !== stem(word, true))) {"
each(RG, [("!isText(practice.query, ROOM.query) || ", "", "room: any query of the practice variation passes"), ("practice.words.length > ROOM.words[1] || ", "", "room: seven words pass"),
          ("!practice.words.every((word) => isWord(word, ROOM.word)) || ", "", "room: any word of the practice variation passes"), (" || !practice.words.some((word) => stem(word) !== stem(word, true))", "", "room: words that the answer cuts as the worked example does pass"),
          ("isWord(word, ROOM.word)", "isText(word, ROOM.word)", "room: a word of the practice variation may have a blank"), ("isWord(word, ROOM.word)", "isWord(word, ROOM.text)", "room: a word of the practice variation may be as long as a text"),
          ("isText(practice.query, ROOM.query)", "isText(practice.query, ROOM.text)", "room: the query of the practice variation may be as long as a text"), ("stem(word) !== stem(word, true)", "stem(word) === stem(word, true)", "room: one word that the answer leaves alone is enough"),
          ("practice.words.some(", "practice.words.every(", "room: the answer must cut every word another way")])
RM = "    throw named('ValueError', `for the practice variation a query of ${ROOM.query} at most and ${ROOM.words[0]} to ${ROOM.words[1]} words of ${ROOM.word} small letters at most, of which the answer cuts one another way`);"
each(RM, [("named('ValueError', `for the practice", "named('IndexError', `for the practice", "room: the practice variation is refused with another error"), ("of which the answer cuts one another way", "of which the answer cuts one", "room: the message about the practice variation has other words"),
          ("${ROOM.words[0]} to ${ROOM.words[1]} words", "${ROOM.words[1]} to ${ROOM.words[0]} words", "room: the message about the practice variation has its numbers swapped"), ("words of ${ROOM.word}", "words of ${ROOM.name}", "room: the message gives a word the length of a name"),
          ("a query of ${ROOM.query}", "a query of ${ROOM.text}", "room: the message gives the practice query the length of a text")])

# ---------------------------------------------------------------- the trace
each("  const found = { shipped: 0, rule: 0 };", [("shipped: 0, rule: 0", "shipped: 1, rule: 0", "trace: the count as shipped starts at one"), ("shipped: 0, rule: 0", "shipped: 0, rule: 1", "trace: the count of the rule starts at one")])
each("  let most = 0;", [("let most = 0;", "let most = 1;", "trace: the most words are one at least")])
T3 = "    [['shipped', plain], ['rule', (line) => stemmed(line)]].forEach(([way, words]) => {"
each(T3, [("['shipped', plain]", "['shipped', (line) => stemmed(line)]", "trace: as shipped the rule reads the words"), ("['rule', (line) => stemmed(line)]", "['rule', plain]", "trace: the rule reads the words as written"),
          ("stemmed(line)]]", "stemmed(line, true)]]", "trace: the rule is the answer of the practice variation")])
each("      const top = best(text, pages, words);", [("best(text, pages, words)", "best(text, pages.slice().reverse(), words)", "trace: the pages are looked at from the last on")])
T5 = "      found[way] += top[0] === wanted ? 1 : 0;"
each(T5, [("top[0] === wanted ? 1 : 0", "top[0] !== wanted ? 1 : 0", "trace: the queries that miss their page are counted"), ("top[0] === wanted ? 1 : 0", "top[0] !== null ? 1 : 0", "trace: every query that finds a page is counted"),
          ("found[way] += ", "found[way] = ", "trace: only the last query is counted")])
T6 = "      ways[way] = { words: words(text), counts: counted(text, pages, words), best: top, told: told(top) };"
each(T6, [("words: words(text)", "words: plain(text)", "trace: the words of a query are kept as written"), ("counts: counted(text, pages, words)", "counts: counted(text, pages, plain)", "trace: the counts are those as written"),
          ("told: told(top)", "told: String(top[0])", "trace: what is found is told by the name alone")])
T7 = "    most = Math.max(most, ways.shipped.best[1]);"
each(T7, [("ways.shipped.best[1]", "ways.rule.best[1]", "trace: the most words are those of the rule"), ("Math.max(most,", "Math.min(most,", "trace: the fewest words are kept")])
each("    return { text, wanted, ...ways };", [("{ text, wanted, ...ways }", "{ text, wanted: text, ...ways }", "trace: a query is for itself")])
T9 = "  return { pages: pages.map(([name, text]) => ({ name, text, plain: plain(text), rule: stemmed(text) })), queries: asked, found, most,"
each(T9, [("plain: plain(text), rule: stemmed(text)", "plain: plain(text), rule: plain(text)", "trace: the pages are not read by the rule"), ("plain: plain(text), rule: stemmed(text)", "plain: stemmed(text), rule: stemmed(text)", "trace: the pages as written are read by the rule"),
          ("rule: stemmed(text) }))", "rule: stemmed(text, true) }))", "trace: the pages are read by the answer")])
T10 = "    practice: { query: practice.query, words: practice.words, shipped: { stems: practice.words.map((word) => stem(word)), best: best(practice.query, pages, (line) => stemmed(line)) },"
each(T10, [("stems: practice.words.map((word) => stem(word))", "stems: practice.words.map((word) => stem(word, true))", "trace: as shipped the practice words are cut by the answer"),
           ("best(practice.query, pages, (line) => stemmed(line)) }", "best(practice.query, pages, (line) => stemmed(line, true)) }", "trace: as shipped the practice query is read by the answer"),
           ("best(practice.query, pages, (line) => stemmed(line)) }", "best(practice.query, pages, plain) }", "trace: as shipped the practice query is read as written")])
T11 = "      answer: { stems: practice.words.map((word) => stem(word, true)), best: best(practice.query, pages, (line) => stemmed(line, true)) } } };"
each(T11, [("stems: practice.words.map((word) => stem(word, true))", "stems: practice.words.map((word) => stem(word))", "trace: with the answer the practice words are cut as shipped"),
           ("best(practice.query, pages, (line) => stemmed(line, true))", "best(practice.query, pages, (line) => stemmed(line))", "trace: with the answer the practice query is read as shipped")])

# ---------------------------------------------------------------- the timeline
D = "const DURATION = { pages: 4.2, plain: 4.2, miss: 4.4, stems: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };"
each(D, [("pages: 4.2", "pages: 4.4", "timeline: a longer first beat"), ("plain: 4.2", "plain: 4.4", "timeline: a longer second beat"), ("miss: 4.4", "miss: 4.2", "timeline: a shorter third beat"), ("stems: 4.4", "stems: 4.2", "timeline: a shorter fourth beat"),
         ("rule: 4.4", "rule: 4.2", "timeline: a shorter fifth beat"), ("both: 4.2", "both: 4.4", "timeline: a longer sixth beat"), ("practice: 4.2", "practice: 4.4", "timeline: a longer last beat")])
J = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(J, [("items.length < 2", "items.length < 3", "joined: two items stand without and"), ("items.length < 2", "items.length < 1", "joined: one item stands after and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"),
         ("join(', ')", "join(' ')", "joined: no commas"), ("items.slice(0, -1)", "items.slice(0, -2)", "joined: the item before the last is left out"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last")])
WS = "export const wordsSaid = (count) => `${count} ${count === 1 ? 'word' : 'words'}`;"
each(WS, [("count === 1 ? 'word' : 'words'", "count === 1 ? 'words' : 'word'", "words: 1 words"), ("count === 1", "count <= 1", "words: 0 word")])
F = "export const findings = (trace, way) => joined(trace.queries.map((query) => `\"${query.text}\" finds ${query[way].told}`));"
each(F, [("query[way].told", "query.shipped.told", "findings: the rule is told by what shipped finds"), ("\"${query.text}\" finds", "${query.text} finds", "findings: a query stands without its marks"), ("finds ${", "gives ${", "findings: gives and not finds")])
EX = "export const example = (trace) => trace.queries.find((query) => query.rule.words.join(' ') !== query.shipped.words.join(' ')) ?? trace.queries[0];"
each(EX, [("!== query.shipped.words.join(' ')", "=== query.shipped.words.join(' ')", "example: a query that the rule reads as it is written"), (" ?? trace.queries[0]", "", "example: no query when the rule changes none")])
CH1 = "  const place = trace.practice.words.findIndex((word, at) => trace.practice.shipped.stems[at] !== trace.practice.answer.stems[at]);"
each(CH1, [("!== trace.practice.answer.stems[at]", "=== trace.practice.answer.stems[at]", "changed: a word that the answer cuts as the worked example does"), ("findIndex", "findLastIndex", "changed: the last such word")])
CH2 = "  return [trace.practice.words[place], trace.practice.shipped.stems[place], trace.practice.answer.stems[place]];"
each(CH2, [("trace.practice.shipped.stems[place], trace.practice.answer.stems[place]]", "trace.practice.answer.stems[place], trace.practice.shipped.stems[place]]", "changed: the two stems are swapped"), ("[trace.practice.words[place],", "[trace.practice.words[0],", "changed: the first word is named")])
PUSH = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PUSH, [("start: t,", "start: t + 0.1,", "timeline: a beat starts late"), ("t += DURATION[kind];", "t += DURATION[kind] + 0.1;", "timeline: a pause between the beats")])
add("  const size = trace.queries.length;\n  const shown = example(trace);", "  const size = trace.pages.length;\n  const shown = example(trace);", "caption: the pages are counted as queries")
CP1 = "  push('pages', `${trace.pages.length} help pages, each with a short text. The search cuts a text into words, in small letters: the page ${trace.pages[0].name} has ${wordsSaid(trace.pages[0].plain.length)}.`);"
each(CP1, [("${trace.pages.length} help pages", "${trace.queries.length} help pages", "caption: the queries are counted as pages"), ("trace.pages[0].name} has", "trace.pages[1].name} has", "caption: the second page is named"),
           ("wordsSaid(trace.pages[0].plain.length)", "wordsSaid(trace.pages[1].plain.length)", "caption: the words of the second page are counted"), ("in small letters: the page", "in capital letters: the page", "caption: capital letters")])
CP2 = "  push('plain', `As shipped a query finds the page that has the most of its words, as they are written. ${findings(trace, 'shipped')}.`);"
each(CP2, [("findings(trace, 'shipped')", "findings(trace, 'rule')", "caption: the second beat tells what the rule finds"), ("the most of its words", "the fewest of its words", "caption: the fewest words")])
CP3 = "  push('miss', `So the right page is found for ${trace.found.shipped} of ${size} queries, by ${wordsSaid(trace.most)} at most. A word and its plural are two words to this search.`);"
each(CP3, [("${trace.found.shipped} of ${size} queries, by", "${trace.found.rule} of ${size} queries, by", "caption: the third beat counts the finds of the rule"), ("${trace.found.shipped} of ${size} queries, by", "${size} of ${trace.found.shipped} queries, by", "caption: the two numbers of the third beat are swapped"),
           ("wordsSaid(trace.most)", "wordsSaid(trace.found.shipped)", "caption: the number of finds stands for the most words"), ("two words to this search", "one word to this search", "caption: one word to this search")])
CP4 = "  push('stems', `The rule cuts a plural ending from every word, of the pages and of the queries alike: \"${shown.text}\" is read as ${shown.rule.words.join(' ')}.`);"
each(CP4, [("shown.rule.words.join(' ')", "shown.shipped.words.join(' ')", "caption: the example is read as written"), ("shown.rule.words.join(' ')", "shown.rule.words.join(', ')", "caption: the words of the example have commas"),
           ("\"${shown.text}\" is read", "\"${trace.queries[trace.queries.length - 1].text}\" is read", "caption: the last query is the example")])
each("  push('rule', `With the rule on both sides: ${findings(trace, 'rule')}.`);", [("findings(trace, 'rule')", "findings(trace, 'shipped')", "caption: the fifth beat tells what shipped finds")])
CP6 = "  push('both', `As written, the right page is found for ${trace.found.shipped} of ${size} queries; with the rule, for ${trace.found.rule} of ${size}. The rule has to read both sides: cut on one side alone, a word and its plural are still two words.`);"
each(CP6, [("for ${trace.found.shipped} of ${size} queries; with the rule, for ${trace.found.rule} of", "for ${trace.found.rule} of ${size} queries; with the rule, for ${trace.found.shipped} of", "caption: the two numbers of finds are swapped"),
           ("cut on one side alone", "cut on both sides", "caption: cut on both sides")])
CP7 = "  push('practice', `Practice variation: as shipped ${word} gives ${old}, and with the answer ${fresh}. The answer cuts es after ss and after x, and \"${trace.practice.query}\" finds ${told(trace.practice.answer.best)} where it found ${told(trace.practice.shipped.best)}.`);"
each(CP7, [("gives ${old}, and with the answer ${fresh}", "gives ${fresh}, and with the answer ${old}", "caption: the two stems of the practice variation are swapped"),
           ("finds ${told(trace.practice.answer.best)} where it found ${told(trace.practice.shipped.best)}", "finds ${told(trace.practice.shipped.best)} where it found ${told(trace.practice.answer.best)}", "caption: the two finds of the practice variation are swapped"),
           ("as shipped ${word} gives", "as shipped ${trace.practice.words[1]} gives", "caption: the second word of the practice variation is named")])
TL = "  return { beats, duration: t, markers: beats.map((beat) => beat.start) };"
each(TL, [("beats.map((beat) => beat.start)", "beats.map((beat) => beat.start + beat.duration)", "timeline: a marker at the end of every beat"), ("duration: t,", "duration: t + 1,", "timeline: a second after the last beat")])

# ---------------------------------------------------------------- the scene
each("const clamp01 = (v) => Math.max(0, Math.min(1, v));", [("Math.max(0, Math.min(1, v))", "Math.min(1, v)", "ramp: a part is less than nothing before its moment"), ("Math.max(0, Math.min(1, v))", "Math.max(0, v)", "ramp: a part is more than all of it after its moment")])
each("const ramp = (t, from, duration) => clamp01((t - from) / duration);", [("(t - from) / duration", "(t - from) * duration", "ramp: a longer fade is a faster one"), ("(t - from)", "(t + from)", "ramp: a part comes before its moment")])
each("export const X_NOTE = 28;", [("28", "30", "layout: the left edge is at 30")])
PL = "export const PAGES = { head: 72, top: 88, pitch: 15, text: 110, rule: 480 };"
each(PL, [("head: 72", "head: 74", "layout: the headings of the pages are lower"), ("top: 88", "top: 90", "layout: the pages are lower"), ("pitch: 15", "pitch: 16", "layout: the pages are farther apart"), ("text: 110", "text: 112", "layout: the words of a page are farther right"),
          ("rule: 480", "rule: 482", "layout: the words with the rule are farther right")])
GL = "export const GRID = { head: 164, top: 184, pitch: 34, found: 250, left: 440, wide: 105, rule: 14, box: 6, boxLeft: 12, boxUp: 7, under: 19, underLeft: 14, underWide: 44 };"
each(GL, [("head: 164", "head: 166", "layout: the headings of the queries are lower"), ("top: 184", "top: 186", "layout: the queries are lower"), ("pitch: 34", "pitch: 35", "layout: the queries are farther apart"), ("found: 250", "found: 252", "layout: what is found is farther right"),
          ("left: 440", "left: 442", "layout: the counts are farther right"), ("wide: 105", "wide: 106", "layout: the counts are farther apart"), ("rule: 14,", "rule: 15,", "layout: the line of the rule is lower"), ("box: 6,", "box: 7,", "layout: a larger box"),
          ("boxLeft: 12", "boxLeft: 13", "layout: the box is farther left"), ("boxUp: 7", "boxUp: 8", "layout: the box is higher"), ("under: 19", "under: 20", "layout: the line of the wanted page is lower"), ("underLeft: 14", "underLeft: 15", "layout: the line of the wanted page is farther left"),
          ("underWide: 44", "underWide: 45", "layout: the line of the wanted page is longer")])
each("export const columnX = (place) => GRID.left + GRID.wide * place;", [("GRID.wide * place", "GRID.wide * (place + 1)", "layout: the columns start one to the right"), ("GRID.wide * place", "GRID.pitch * place", "layout: the columns are as far apart as the lines")])
each("export const rowY = (place) => GRID.top + GRID.pitch * place;", [("GRID.top + GRID.pitch * place", "GRID.head + GRID.pitch * place", "layout: the first query stands on the headings"), ("GRID.pitch * place", "GRID.rule * place", "layout: the queries are as far apart as the two lines of one")])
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
HEAD = "  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,"
each(HEAD, [("caption: beat.caption", "caption: timeline.beats[0].caption", "scene: the caption of the first beat stays"), ("beat: beat.kind", "beat: beat.caption", "scene: the beat is named by its caption"), ("{ t, beatIndex,", "{ t: elapsed, beatIndex,", "scene: the time is given as it came")])
L1 = "    pages: Math.ceil(state('pages', 0.45, 2.4) * trace.pages.length),"
each(L1, [("0.45, 2.4)", "0.55, 2.4)", "scene: the pages come later"), ("0.45, 2.4)", "0.45, 2.0)", "scene: the pages come faster"), ("state('pages',", "state('plain',", "scene: the pages come in the second beat"), ("Math.ceil(", "Math.floor(", "scene: a page comes when its turn is over"),
          ("* trace.pages.length", "* trace.queries.length", "scene: as many pages come as there are queries")])
L2 = "    asked: Math.ceil(state('plain', 0.45, 2.4) * trace.queries.length),"
each(L2, [("0.45, 2.4)", "0.55, 2.4)", "scene: the queries come later"), ("0.45, 2.4)", "0.45, 2.0)", "scene: the queries come faster"), ("state('plain',", "state('pages',", "scene: the queries come in the first beat"), ("Math.ceil(", "Math.floor(", "scene: a query comes when its turn is over"),
          ("* trace.queries.length", "* trace.pages.length", "scene: as many queries come as there are pages")])
each("    wanted: state('miss', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the lines of the wanted pages come later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the lines of the wanted pages come slower"), ("state('miss',", "state('plain',", "scene: the lines of the wanted pages come in the second beat")])
each("    oldResult: state('miss', 1.6, 0.5),", [("1.6, 0.5)", "1.7, 0.5)", "scene: the first result comes later"), ("1.6, 0.5)", "1.6, 0.7)", "scene: the first result comes slower"), ("state('miss',", "state('stems',", "scene: the first result comes in the fourth beat")])
L5 = "    cutPages: Math.ceil(state('stems', 0.45, 1.6) * trace.pages.length),"
each(L5, [("0.45, 1.6)", "0.55, 1.6)", "scene: the rule reads the pages later"), ("0.45, 1.6)", "0.45, 2.0)", "scene: the rule reads the pages slower"), ("state('stems',", "state('rule',", "scene: the rule reads the pages in the fifth beat"),
          ("Math.ceil(", "Math.floor(", "scene: a page is read when its turn is over"), ("* trace.pages.length", "* trace.queries.length", "scene: as many pages are read as there are queries")])
L6 = "    cutQueries: Math.ceil(state('stems', 2.35, 1.6) * trace.queries.length),"
each(L6, [("2.35, 1.6)", "2.45, 1.6)", "scene: the rule reads the queries later"), ("2.35, 1.6)", "2.35, 2.0)", "scene: the rule reads the queries slower"), ("state('stems',", "state('rule',", "scene: the rule reads the queries in the fifth beat"),
          ("Math.ceil(", "Math.floor(", "scene: a query is read when its turn is over"), ("* trace.queries.length", "* trace.pages.length", "scene: as many queries are read as there are pages")])
L7 = "    again: Math.ceil(state('rule', 0.45, 2.4) * trace.queries.length),"
each(L7, [("0.45, 2.4)", "0.55, 2.4)", "scene: the queries are searched again later"), ("0.45, 2.4)", "0.45, 2.0)", "scene: the queries are searched again faster"), ("state('rule',", "state('stems',", "scene: the queries are searched again in the fourth beat"),
          ("Math.ceil(", "Math.floor(", "scene: a query is searched again when its turn is over"), ("* trace.queries.length", "* trace.pages.length", "scene: as many queries are searched again as there are pages")])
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
each(BAR, [("ctx.fillStyle = color; ", "", "bar: a box has the color of the text before it"), ("ctx.fillRect(x, y, wide, high)", "ctx.fillRect(x, y, high, wide)", "bar: the two sizes of a box are swapped")])
add("  const size = trace.queries.length;\n  const [word, old, fresh] = changed(trace);\n  label_(ctx", "  const size = trace.pages.length;\n  const [word, old, fresh] = changed(trace);\n  label_(ctx", "title: the pages are counted as queries")
TI = "  label_(ctx, `the right page for ${trace.found.shipped} of ${size} queries as written, and for ${trace.found.rule} of ${size} without the plural endings`, X_NOTE, 30, INK, 13);"
each(TI, [("for ${trace.found.shipped} of ${size} queries as written, and for ${trace.found.rule} of", "for ${trace.found.rule} of ${size} queries as written, and for ${trace.found.shipped} of", "title: the two numbers are swapped"), ("X_NOTE, 30, INK, 13)", "X_NOTE, 32, INK, 13)", "title: lower"),
          ("30, INK, 13)", "30, DIM, 13)", "title: dim"), ("INK, 13)", "INK, 12)", "title: smaller"), ("without the plural endings", "with the plural endings", "title: with the plural endings")])
SUB = "  label_(ctx, 'a query finds the page that has the most of its words; one rule reads the query and the pages', X_NOTE, 50, DIM);"
each(SUB, [("X_NOTE, 50, DIM)", "X_NOTE, 52, DIM)", "subtitle: lower"), ("X_NOTE, 50, DIM)", "X_NOTE, 50, INK)", "subtitle: ink"), ("one rule reads", "a rule reads", "subtitle: other words")])
each("  label_(ctx, 'page', X_NOTE, PAGES.head);", [("'page', X_NOTE", "'pages', X_NOTE", "pages: another first heading"), ("X_NOTE, PAGES.head", "X_NOTE, PAGES.top", "pages: the first heading stands on the first page")])
each("  label_(ctx, 'its words as written', PAGES.text, PAGES.head);", [("PAGES.text, PAGES.head", "PAGES.rule, PAGES.head", "pages: the second heading stands over the words with the rule"), ("'its words as written'", "'its words'", "pages: another second heading")])
PB3 = "  if (scene.cutPages > 0) label_(ctx, 'its words with the rule', PAGES.rule, PAGES.head);"
each(PB3, [("if (scene.cutPages > 0) ", "", "pages: the heading of the rule is there from the start"), ("scene.cutPages > 0", "scene.cutPages > 1", "pages: the heading of the rule comes with the second page"), ("PAGES.rule, PAGES.head", "PAGES.rule, PAGES.top", "pages: the heading of the rule stands on the first page"),
           ("'its words with the rule'", "'with the rule'", "pages: another third heading")])
PB4 = "  trace.pages.slice(0, scene.pages).forEach((page, place) => {"
each(PB4, [("slice(0, scene.pages)", "slice(0, scene.pages + 1)", "pages: a page comes before its turn"), ("trace.pages.slice(0, scene.pages).forEach", "trace.pages.forEach", "pages: all pages are there at once")])
each("    const y = PAGES.top + PAGES.pitch * place;", [("PAGES.pitch * place", "PAGES.pitch * (place + 1)", "pages: the first page stands a line lower")])
each("    label_(ctx, page.name, X_NOTE, y, INK);", [("X_NOTE, y, INK", "X_NOTE, y", "pages: the names are dim"), ("page.name", "page.text", "pages: the text stands for the name")])
each("    label_(ctx, page.plain.join(' '), PAGES.text, y);", [("page.plain.join(' ')", "page.rule.join(' ')", "pages: the words as written are those of the rule"), ("PAGES.text, y);", "PAGES.text, y, INK);", "pages: the words are ink")])
PB8 = "    if (place < scene.cutPages) label_(ctx, page.rule.join(' '), PAGES.rule, y, GREEN);"
each(PB8, [("if (place < scene.cutPages) ", "", "pages: the words with the rule are there from the start"), ("place < scene.cutPages", "place <= scene.cutPages", "pages: the rule reads a page before its turn"), ("page.rule.join(' ')", "page.plain.join(' ')", "pages: the words with the rule are those as written"),
           ("PAGES.rule, y, GREEN", "PAGES.rule, y, RED", "pages: the words with the rule are red"), ("PAGES.rule, y, GREEN", "PAGES.rule, y + 1, GREEN", "pages: the words with the rule stand lower")])
each("  if (scene.asked > 0) {", [("scene.asked > 0", "scene.asked >= 0", "queries: the headings are there from the start"), ("scene.asked > 0", "scene.asked > 1", "queries: the headings come with the second query")])
each("    label_(ctx, 'query', X_NOTE, GRID.head);", [("'query'", "'queries'", "queries: another first heading"), ("X_NOTE, GRID.head", "X_NOTE, GRID.top", "queries: the first heading stands on the first query")])
each("    label_(ctx, 'finds', GRID.found, GRID.head);", [("'finds'", "'found'", "queries: another second heading"), ("GRID.found, GRID.head", "GRID.left, GRID.head", "queries: the second heading stands over the first count")])
QB3 = "    trace.pages.forEach((page, place) => label_(ctx, page.name, columnX(place), GRID.head, INK));"
each(QB3, [("columnX(place), GRID.head, INK", "columnX(place), GRID.head, DIM", "queries: the names of the pages are dim"), ("page.name, columnX(place)", "page.name, columnX(place + 1)", "queries: the names stand a column to the right"),
           ("trace.pages.forEach((page, place) => label_(ctx, page.name", "trace.pages.slice(1).forEach((page, place) => label_(ctx, page.name", "queries: the first page has no column")])
QB4 = "  trace.queries.slice(0, scene.asked).forEach((query, row) => {"
each(QB4, [("slice(0, scene.asked)", "slice(0, scene.asked + 1)", "queries: a query comes before its turn"), ("trace.queries.slice(0, scene.asked).forEach", "trace.queries.forEach", "queries: all queries are there at once")])
each("    const y = rowY(row);", [("rowY(row)", "rowY(row + 1)", "queries: the first query stands a line lower")])
each("    label_(ctx, query.text, X_NOTE, y, INK);", [("query.text, X_NOTE, y, INK", "query.text, X_NOTE, y, DIM", "queries: the queries are dim"), ("query.text, X_NOTE", "query.wanted, X_NOTE", "queries: the wanted page stands for the query")])
QB7 = "    label_(ctx, query.shipped.told, GRID.found, y, RED);"
each(QB7, [("query.shipped.told", "query.rule.told", "queries: what the rule finds stands in the line as shipped"), ("GRID.found, y, RED", "GRID.found, y, GREEN", "queries: what is found as shipped is green"), ("GRID.found, y, RED", "GRID.found, y + 1, RED", "queries: what is found as shipped stands lower")])
each("    query.shipped.counts.forEach(([name, count], place) => {", [("query.shipped.counts", "query.rule.counts", "queries: the counts as shipped are those of the rule")])
QB9 = "      label_(ctx, String(count), columnX(place), y, RED);"
each(QB9, [("columnX(place), y, RED", "columnX(place), y, DIM", "queries: the counts as shipped are dim"), ("String(count)", "String(count + 1)", "queries: the counts as shipped are one too many"), ("columnX(place), y, RED", "columnX(place) + 1, y, RED", "queries: the counts as shipped stand farther right")])
QB10 = "      if (name === query.shipped.best[0]) bar(columnX(place) - GRID.boxLeft, y - GRID.boxUp, GRID.box, GRID.box, RED);"
each(QB10, [("name === query.shipped.best[0]", "name === query.wanted", "queries: the red box marks the page that the query is for"), ("name === query.shipped.best[0]", "count > 0", "queries: a red box before every page that has a word"),
            ("name === query.shipped.best[0]", "name === query.rule.best[0]", "queries: the red box marks what the rule finds"), ("columnX(place) - GRID.boxLeft", "columnX(place) + GRID.boxLeft", "queries: the red box stands after the count"),
            ("y - GRID.boxUp", "y + GRID.boxUp", "queries: the red box stands under the line"), ("GRID.box, GRID.box, RED", "GRID.box, GRID.box, GREEN", "queries: the box as shipped is green"), ("GRID.box, GRID.box, RED", "GRID.box, 1, RED", "queries: the red box is a line")])
QB11 = "    if (row < scene.cutQueries) label_(ctx, query.rule.words.join(' '), X_NOTE, y + GRID.rule, GREEN);"
each(QB11, [("if (row < scene.cutQueries) ", "", "queries: the words with the rule are there from the start"), ("row < scene.cutQueries", "row <= scene.cutQueries", "queries: the rule reads a query before its turn"),
            ("row < scene.cutQueries", "row < scene.cutPages", "queries: the words of the queries come with those of the pages"), ("query.rule.words.join(' ')", "query.shipped.words.join(' ')", "queries: the words with the rule are those as written"),
            ("X_NOTE, y + GRID.rule, GREEN", "X_NOTE, y + GRID.rule, RED", "queries: the words with the rule are red"), ("X_NOTE, y + GRID.rule, GREEN", "X_NOTE, y, GREEN", "queries: the words with the rule stand on the query")])
each("    if (row < scene.again) {", [("row < scene.again", "row <= scene.again", "queries: a query is searched again before its turn"), ("row < scene.again", "row < scene.cutQueries", "queries: a query is searched again as soon as the rule has read it")])
QB13 = "      label_(ctx, query.rule.told, GRID.found, y + GRID.rule, GREEN);"
each(QB13, [("query.rule.told", "query.shipped.told", "queries: what is found as shipped stands in the line of the rule"), ("GRID.found, y + GRID.rule, GREEN", "GRID.found, y + GRID.rule, RED", "queries: what the rule finds is red"),
            ("GRID.found, y + GRID.rule, GREEN", "GRID.found, y, GREEN", "queries: what the rule finds stands on what is found as shipped")])
each("      query.rule.counts.forEach(([name, count], place) => {", [("query.rule.counts", "query.shipped.counts", "queries: the counts of the rule are those as shipped")])
QB15 = "        label_(ctx, String(count), columnX(place), y + GRID.rule, GREEN);"
each(QB15, [("columnX(place), y + GRID.rule, GREEN", "columnX(place), y + GRID.rule, RED", "queries: the counts of the rule are red"), ("String(count)", "String(count - 1)", "queries: the counts of the rule are one too few"),
            ("columnX(place), y + GRID.rule, GREEN", "columnX(place), y, GREEN", "queries: the counts of the rule stand on those as shipped")])
QB16 = "        if (name === query.rule.best[0]) bar(columnX(place) - GRID.boxLeft, y + GRID.rule - GRID.boxUp, GRID.box, GRID.box, GREEN);"
each(QB16, [("name === query.rule.best[0]", "name === query.wanted", "queries: the green box marks the page that the query is for"), ("name === query.rule.best[0]", "name === query.shipped.best[0]", "queries: the green box marks what is found as shipped"),
            ("name === query.rule.best[0]", "count > 0", "queries: a green box before every page that has a word"), ("y + GRID.rule - GRID.boxUp", "y - GRID.boxUp", "queries: the green box stands on the red one"),
            ("GRID.box, GRID.box, GREEN", "GRID.box, GRID.box, RED", "queries: the box of the rule is red"), ("columnX(place) - GRID.boxLeft", "columnX(place)", "queries: the green box stands on the count")])
WL = "  faded(scene.wanted, () => trace.queries.forEach((query, row) => bar(columnX(trace.pages.findIndex((page) => page.name === query.wanted)) - GRID.underLeft, rowY(row) + GRID.under, GRID.underWide, 1, DIM)));"
each(WL, [("faded(scene.wanted, () =>", "faded(scene.oldResult, () =>", "wanted: the lines come with the first result"), ("page.name === query.wanted", "page.name === query.shipped.best[0]", "wanted: the line stands under the page that is found as shipped"),
          ("page.name === query.wanted", "page.name === query.rule.best[0]", "wanted: the line stands under the page that the rule finds"), ("- GRID.underLeft", "+ GRID.underLeft", "wanted: the line starts after the count"),
          ("rowY(row) + GRID.under", "rowY(row) - GRID.under", "wanted: the line stands over the query"), ("GRID.underWide, 1, DIM", "GRID.underWide, 2, DIM", "wanted: a thicker line"), ("GRID.underWide, 1, DIM", "GRID.underWide, 1, INK", "wanted: an ink line")])
PR1 = "  say(scene.practiceLine, `practice: as shipped ${word} gives ${old}; with the answer it gives ${fresh}`, X_NOTE, 342, AMBER);"
each(PR1, [("say(scene.practiceLine, `practice: as shipped", "say(scene.practiceResult, `practice: as shipped", "practice: the first line comes with the result"), ("gives ${old}; with the answer it gives ${fresh}", "gives ${fresh}; with the answer it gives ${old}", "practice: the two stems are swapped"),
           ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line stands lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green")])
PR2 = "  say(scene.practiceLine, `practice: \"${trace.practice.query}\" finds ${told(trace.practice.shipped.best)} as shipped, and ${told(trace.practice.answer.best)} with the answer`, X_NOTE, 364, AMBER);"
each(PR2, [("say(scene.practiceLine, `practice: \"", "say(scene.practiceResult, `practice: \"", "practice: the second line comes with the result"),
           ("${told(trace.practice.shipped.best)} as shipped, and ${told(trace.practice.answer.best)} with", "${told(trace.practice.answer.best)} as shipped, and ${told(trace.practice.shipped.best)} with", "practice: the two finds are swapped"),
           ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line stands lower"), ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red")])
RO = "  say(scene.oldResult, `as written: the right page for ${trace.found.shipped} of ${size} queries, by ${wordsSaid(trace.most)} at most`, X_NOTE, 386, RED);"
each(RO, [("say(scene.oldResult,", "say(scene.wanted,", "results: the first result comes with the lines"), ("${trace.found.shipped} of ${size} queries, by", "${trace.found.rule} of ${size} queries, by", "results: the first result counts the finds of the rule"),
          ("wordsSaid(trace.most)", "wordsSaid(trace.found.shipped)", "results: the number of finds stands for the most words"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result stands lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green")])
RN = "  say(scene.newResult, `with the rule on both sides: the right page for ${trace.found.rule} of ${size} queries`, X_NOTE, 404, GREEN);"
each(RN, [("say(scene.newResult,", "say(scene.oldResult,", "results: the second result comes with the first"), ("${trace.found.rule} of ${size} queries`", "${trace.found.shipped} of ${size} queries`", "results: the second result counts the finds as shipped"),
          ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result stands lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red")])
RP = "  say(scene.practiceResult, 'practice: the ending es is cut after ss and after x', X_NOTE, 422, AMBER);"
each(RP, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the practice result comes with the practice lines"), ("after ss and after x'", "after ss'", "results: the practice result has other words"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the practice result stands lower"),
          ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the practice result is green")])
each("  bar(30, 446, 18, 2, RED);", [("bar(30, 446", "bar(32, 446", "key: the first mark stands farther right"), ("18, 2, RED", "18, 2, GREEN", "key: the first mark is green"), ("18, 2, RED", "18, 3, RED", "key: the first mark is thicker")])
each("  label_(ctx, 'as shipped: the words as written', 55, 451);", [("55, 451)", "57, 451)", "key: the first label stands farther right"), ("'as shipped: the words as written'", "'as shipped'", "key: another first label"), ("55, 451)", "55, 451, RED)", "key: the first label is red")])
each("  bar(330, 446, 18, 2, GREEN);", [("bar(330, 446", "bar(332, 446", "key: the second mark stands farther right"), ("18, 2, GREEN", "18, 2, RED", "key: the second mark is red")])
each("  label_(ctx, 'the rule: without plural endings', 355, 451);", [("355, 451)", "357, 451)", "key: the second label stands farther right"), ("'the rule: without plural endings'", "'the rule'", "key: another second label")])
each("  bar(778, 446, 18, 2, AMBER);", [("bar(778, 446", "bar(780, 446", "key: the third mark stands farther right"), ("18, 2, AMBER", "18, 2, GREEN", "key: the third mark is green")])
each("  label_(ctx, 'practice', 803, 451);", [("803, 451)", "805, 451)", "key: the third label stands farther right"), ("803, 451)", "803, 451, AMBER)", "key: the third label is amber"), ("'practice'", "'the practice'", "key: another third label")])
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
