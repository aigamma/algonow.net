"""Deliberate errors for the model of the figure of lesson 162: each is one change of the text of
titleWeightModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
BLANKS = r"const BLANKS = '\\t-\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';"
each(BLANKS, [(r"\\t-\\r", r"\\n-\\r", "blanks: a tab is no blank"), (r"\\x1c-\\x1f", r"\\x1c-\\x1e", "blanks: the last of the four separators is no blank"), (r"\\x1f \\x85", r"\\x1f\\x85", "blanks: a space is no blank"), (r" \\x85", " ", "blanks: the next line character is no blank"),
              (r"\\xa0", "", "blanks: a space that does not break is no blank"), (r"\\u2000-\\u200a", r"\\u2000-\\u2002", "blanks: the wide space of an em is no blank"), (r"\\u2000-\\u200a", r"\\u2000-\\u200b", "blanks: a space of no width is a blank"),
              (r"\\u3000';", r"\\u3000\\ufeff';", "blanks: the mark at the start of a file is a blank")])
add("const GAP = new RegExp(`[${BLANKS}]`);", "const GAP = new RegExp(' ');", "words: a text is split at spaces only")
WORDS = "export const wordsOf = (text) => text.toLowerCase().split(GAP).filter((word) => word !== '');"
each(WORDS, [(".filter((word) => word !== '')", "", "words: two blanks have an empty word between them"), ("text.toLowerCase().split(GAP)", "text.split(GAP)", "words: capitals are kept"), ("text.toLowerCase().split(GAP)", "text.toLowerCase().split(GAP).slice(1)", "words: the first word is left out"),
             ("text.toLowerCase()", "text.toUpperCase()", "words: the letters are made large")])
each("export function scores(query, texts, k = 1.2, b = 0.75) {", [("k = 1.2", "k = 1.5", "scores: k is 1.5 when none is given"), ("b = 0.75", "b = 0.5", "scores: b is 0.5 when none is given")])
add("  const lists = texts.map(wordsOf);", "  const lists = texts.map((text) => text.split(' '));", "scores: the texts keep their capitals and are parted at spaces only")
TOTAL = "  const total = lists.reduce((sum, words) => sum + words.length, 0);"
each(TOTAL, [("sum + words.length, 0", "sum + words.length, 1", "scores: the sum of the lengths is one too large"), ("sum + words.length", "sum + 1", "scores: the texts are counted and not their words")])
add("  const mean = total / lists.length;", "  const mean = total;", "scores: the mean is the sum")
add("  for (const word of wordsOf(query)) {", "  for (const word of query.split(' ')) {", "scores: the query keeps its capitals")
HAVING = "    const having = lists.filter((words) => words.includes(word)).length;"
each(HAVING, [("lists.filter((words) => words.includes(word)).length", "lists.length", "scores: every text counts as having the word"),
              ("lists.filter((words) => words.includes(word)).length", "lists.reduce((sum, words) => sum + words.filter((one) => one === word).length, 0)", "scores: a text that has the word twice counts as two texts")])
RARE = "    rare.set(word, Math.log(1 + (lists.length - having + 0.5) / (having + 0.5)));"
each(RARE, [("Math.log(1 + (lists", "Math.log((lists", "scores: the weight of a word without the one"), ("(lists.length - having + 0.5)", "(lists.length - having)", "scores: the half is left out above"), ("/ (having + 0.5)", "/ (having + 1)", "scores: one in place of the half below"),
            ("(lists.length - having + 0.5) / (having + 0.5)", "(having + 0.5) / (lists.length - having + 0.5)", "scores: a common word is worth more than a rare one"), ("Math.log(", "Math.log2(", "scores: the logarithm to the base two")])
add("    for (const [word, worth] of rare) {", "    for (const [word, worth] of [...rare].slice(0, 1)) {", "scores: only the first word of the query counts")
COUNT = "      const count = words.filter((one) => one === word).length;\n      if (count)"
each(COUNT, [("words.filter((one) => one === word).length", "(words.includes(word) ? 1 : 0)", "scores: a word counts once however often it comes"), ("one === word", "one.includes(word)", "scores: a word counts where it is part of another word")])
SCORE = "      if (count) score += worth * count * (k + 1) / (count + k * (1 - b + b * words.length / mean));"
each(SCORE, [("if (count) score +=", "score +=", "scores: a word that the text lacks is put into the formula"), ("if (count)", "if (count > 1)", "scores: a word that comes once adds nothing"), ("* (k + 1) /", "* k /", "scores: k in place of k and one above"), ("score +=", "score =", "scores: only the last word of the query counts"),
             ("(count + k * (1 - b + b * words.length / mean))", "(count + k)", "scores: the length of a text is not held against it"), ("b * words.length / mean", "b * mean / words.length", "scores: a long text is rewarded"), ("b * words.length / mean", "b * words.length", "scores: the length is not compared with the mean"),
             ("(count + k * (1 - b", "(count + (1 - b", "scores: k is left out below"), ("(1 - b + b", "(1 + b", "scores: b is not taken off first")])
add("    return score;\n  });", "    return Math.round(score * 100) / 100;\n  });", "scores: a score is rounded to two places")
COPIES = "  const count = typeof times === 'boolean' ? Number(times) : times;"
add(COPIES, "  const count = times;", "copies: a truth value is no number")
INT = """  if (!Number.isInteger(count)) throw named('TypeError', "can't multiply sequence by non-int");"""
add(INT + "\n", "", "copies: a number that is not whole is taken")
add(INT, INT.replace("'TypeError'", "'ValueError'"), "copies: a number that is not whole has the name of another error")
FILL = "  return Array(Math.max(0, count)).fill(text);"
each(FILL, [("Math.max(0, count)", "Math.max(1, count)", "copies: a weight of 0 gives one copy"), ("Math.max(0, count)", "Math.abs(count)", "copies: a weight below 0 gives copies")])
JOIN = "  if (parts.some((part) => typeof part !== 'string')) throw named('TypeError', 'sequence item: expected str instance');"
add(JOIN + "\n", "", "join: what is no text is joined too")
add(JOIN, JOIN.replace("'TypeError'", "'ValueError'"), "join: what is no text has the name of another error")
add("  return parts.join(' ');", "  return parts.join('');", "join: the parts are joined without a blank")
UNDER = "const under = (thing, key) => { if (!Object.hasOwn(thing, key)) throw named('KeyError', key); return thing[key]; };"
each(UNDER, [("if (!Object.hasOwn(thing, key)) throw named('KeyError', key); ", "", "under: a key that is not there gives nothing and no error"), ("!Object.hasOwn(thing, key)", "!(key in thing)", "under: what an object has from its kind counts as its own"),
             ("named('KeyError', key)", "named('KeyError', 'key')", "under: the error does not name the key"), ("named('KeyError', key)", "named('LookupError', key)", "under: a key that is not there has the name of another error")])
TITLE = "  const title = copies(under(page, 'title'), weight);"
each(TITLE, [("copies(under(page, 'title'), weight)", "copies(under(page, 'title'), 1)", "text_of: the title is written once whatever the weight"), ("copies(under(page, 'title'), weight)", "copies(under(page, 'title'), weight + 1)", "text_of: the title is written once too often"),
             ("under(page, 'title')", "under(page, 'title').toLowerCase()", "text_of: the title is written in small letters"), ("under(page, 'title')", "under(page, 'body')", "text_of: the body is written in place of the title")])
BODY = "  return joinAll([...title, under(page, 'body')]);"
each(BODY, [("[...title, under(page, 'body')]", "[under(page, 'body'), ...title]", "text_of: the body stands before the title"), ("[...title, under(page, 'body')]", "[...title]", "text_of: the body is left out"), ("under(page, 'body')", "(page.body ?? '')", "text_of: a page without a body is taken for one with an empty body")])
add(TITLE + "\n" + BODY, "  const body = under(page, 'body');\n" + TITLE + "\n  return joinAll([...title, body]);", "text_of: the body is asked for before the title")
PART = "  const part = (field) => { const text = under(page, field); return copies(text, under(weights, field)); };"
each(PART, [("copies(text, under(weights, field))", "copies(text, 1)", "shipped text: a field is written once whatever its weight"), ("under(weights, field)", "(weights[field] ?? 1)", "shipped text: a field without a weight is written once")])
BOTH = "  return joinAll([...part('title'), ...part('body')]);"
each(BOTH, [("[...part('title'), ...part('body')]", "[...part('body'), ...part('title')]", "shipped text: the body stands before the title"), ("...part('body')]", "under(page, 'body')]", "shipped text: the body is written once whatever its weight"),
            ("[...part('title'), ", "[under(page, 'title'), ", "shipped text: the title is written once whatever its weight")])
FIELDS = "  for (const [field, times] of Object.entries(weights)) parts.push(...copies(Object.hasOwn(page, field) ? page[field] : '', times));"
each(FIELDS, [("Object.hasOwn(page, field) ? page[field] : ''", "(page[field] ?? '')", "fields text: what an object has from its kind is taken for a field"), ("Object.hasOwn(page, field) ? page[field] : ''", "under(page, field)", "fields text: every page is asked for every field"),
              (", times));", ", 1));", "fields text: a field is written once whatever its weight"), ("Object.entries(weights)", "Object.entries(weights).slice(0, 2)", "fields text: only the first two fields are written"), ("page[field] : ''", "page[field] : field", "fields text: a page that lacks a field has its name in the text"),
              ("Object.entries(weights)", "Object.entries(weights).reverse()", "fields text: the fields are written in the other order")])
SCORED = "export const scored = (query, pages, weight) => scores(query, pages.map((page) => textOf(page, weight)));"
each(SCORED, [("textOf(page, weight)", "textOf(page, 1)", "scored: the title is always written once"), ("textOf(page, weight)", "under(page, 'body')", "scored: the title is left out"), ("textOf(page, weight)));", "textOf(page, weight)), 1.2, 0);", "scored: the length is switched off"),
              ("scores(query, ", "scores(wordsOf(query)[0], ", "scored: only the first word of the query is asked for")])
FOUND = "  for (const word of new Set(wordsOf(query))) found += words.filter((one) => one === word).length;"
each(FOUND, [("new Set(wordsOf(query))", "wordsOf(query)", "matches: a word that the query has twice is counted twice"), ("found += words.filter((one) => one === word).length", "found += words.includes(word) ? 1 : 0", "matches: a word is counted once however often it comes"),
             ("one === word", "one.includes(word)", "matches: a word is counted where it is part of another"), ("found +=", "found =", "matches: only the last word of the query is counted")])
PAIR = "  return [found, words.length];"
each(PAIR, [("[found, words.length]", "[words.length, found]", "matches: the two values are the other way round"), ("words.length", "text.length", "matches: the length is in characters"), ("words.length", "new Set(words).size", "matches: a word that comes twice counts once in the length")])
INDEX = "  if (values.length > pages.length) throw named('IndexError', 'list index out of range');"
add(INDEX + "\n", "", "ranked: more scores than pages is another error")
each(INDEX, [("'IndexError'", "'KeyError'", "ranked: more scores than pages has the name of another error"), ("'list index out of range'", "'index out of range'", "ranked: more scores than pages has other words"), ("values.length > pages.length", "values.length >= pages.length", "ranked: as many scores as pages are refused")])
SORT = "  const places = values.map((value, place) => place).sort((a, b) => values[b] - values[a]);"
each(SORT, [("values[b] - values[a]", "values[a] - values[b]", "ranked: the worst score comes first"), (".sort((a, b) => values[b] - values[a])", "", "ranked: the pages keep their order"), (".sort((a, b) => values[b] - values[a])", ".sort((a, b) => (values[b] - values[a]) || (b - a))", "ranked: of two pages with one score the later comes first"),
            ("values[b] - values[a]", "Math.round(values[b] * 10) - Math.round(values[a] * 10)", "ranked: scores that differ after the first place are taken for one score")])
add("  return places.map((place) => under(pages[place], 'title'));", "  return places.map((place) => pages[place].title);", "ranked: a page without a title gives nothing and no error")
add("  return places.map((place) => under(pages[place], 'title'));", "  return places.map((place) => under(pages[place], 'title').toLowerCase());", "ranked: the titles are in small letters")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(8));", "nine: a number is kept to eight digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toFixed(9));", "nine: a number is kept to nine decimals")
add("const lengthOf = (text) => [...text].length;", "const lengthOf = (text) => text.length;", "length: a text is as long as JavaScript counts it")
ROOM = "export const ROOM = { pages: 8, title: 17, query: 20, weight: 9, words: 999, fields: 3, field: 6 };"
each(ROOM, [("pages: 8", "pages: 9", "room: nine pages"), ("pages: 8", "pages: 7", "room: seven pages"), ("title: 17", "title: 18", "room: a title of eighteen characters"), ("title: 17", "title: 16", "room: a title of sixteen characters"), ("query: 20", "query: 21", "room: a query of twenty one characters"),
            ("query: 20", "query: 19", "room: a query of nineteen characters"), ("weight: 9", "weight: 10", "room: a weight of ten"), ("weight: 9", "weight: 8", "room: a weight of eight"), ("words: 999", "words: 1000", "room: a text of a thousand words"), ("words: 999", "words: 998", "room: a text of 998 words"),
            ("fields: 3", "fields: 4", "room: four fields"), ("fields: 3", "fields: 2", "room: two fields"), ("field: 6", "field: 7", "room: a field of seven characters"), ("field: 6", "field: 5", "room: a field of five characters")])

# ---------------------------------------------------------------- the trace
R1 = "  if (pages.length === 0 || pages.length > ROOM.pages) throw named('ValueError', `one to ${ROOM.pages} pages`);"
each(R1, [("pages.length === 0 || ", "", "trace: no page is taken"), (" || pages.length > ROOM.pages", "", "trace: nine pages are taken"), ("pages.length > ROOM.pages", "pages.length >= ROOM.pages", "trace: eight pages are refused"), ("'ValueError'", "'RangeError'", "trace: the wrong count of pages has the name of another error"),
          ("pages`", "rows`", "trace: the wrong count of pages has other words")])
R2 = "  if (!Number.isInteger(weight) || weight < 1 || weight > ROOM.weight) throw named('ValueError', `a weight is a whole number from 1 to ${ROOM.weight}`);"
each(R2, [("!Number.isInteger(weight) || ", "", "trace: a weight that is not whole is taken"), ("weight < 1 || ", "", "trace: a weight of 0 is taken"), (" || weight > ROOM.weight", "", "trace: a weight of ten is taken"), ("weight < 1", "weight < 2", "trace: a weight of 1 is refused"),
          ("weight > ROOM.weight", "weight >= ROOM.weight", "trace: a weight of 9 is refused"), ("'ValueError'", "'TypeError'", "trace: a wrong weight has the name of another error"), ("a whole number from 1 to", "a number from 1 to", "trace: a wrong weight has other words")])
R3 = "  if (wordsOf(query).length === 0 || lengthOf(query) > ROOM.query) throw named('ValueError', `a query has a word, and ${ROOM.query} characters at most`);"
each(R3, [("wordsOf(query).length === 0 || ", "", "trace: a query without a word is taken"), (" || lengthOf(query) > ROOM.query", "", "trace: a query of twenty one characters is taken"), ("lengthOf(query) > ROOM.query", "lengthOf(query) >= ROOM.query", "trace: a query of twenty characters is refused"),
          ("lengthOf(query)", "query.length", "trace: a query is as long as JavaScript counts it"), ("wordsOf(query).length === 0", "query.length === 0", "trace: a query of blanks is taken"), ("'ValueError'", "'KeyError'", "trace: a wrong query has the name of another error"),
          ("characters at most`", "letters at most`", "trace: a wrong query has other words")])
R4 = "  const titled = (list) => list.every((page) => typeof page.title === 'string' && lengthOf(page.title) > 0 && lengthOf(page.title) <= ROOM.title) && new Set(list.map((page) => page.title)).size === list.length;"
each(R4, [("typeof page.title === 'string' && ", "", "trace: a title that is no text is another error"), ("lengthOf(page.title) > 0 && ", "", "trace: an empty title is taken"), (" && lengthOf(page.title) <= ROOM.title", "", "trace: a title of eighteen characters is taken"),
          ("lengthOf(page.title) <= ROOM.title", "lengthOf(page.title) < ROOM.title", "trace: a title of seventeen characters is refused"), (" && new Set(list.map((page) => page.title)).size === list.length", "", "trace: two pages may have one title")])
R5 = "  if (!titled(pages) || !titled(practice.pages)) throw named('ValueError', `every page has a title of its own, of ${ROOM.title} characters at most`);"
each(R5, [("!titled(pages) || ", "", "trace: the titles of the lesson are not looked at"), (" || !titled(practice.pages)", "", "trace: the titles of the practice variation are not looked at"), ("'ValueError'", "'LookupError'", "trace: a wrong title has the name of another error"),
          ("a title of its own", "its own title", "trace: a wrong title has other words")])
add("  const shipped = scored(query, pages, 1);", "  const shipped = scored(query, pages, 0);", "trace: what shipped is scored without the title")
add("  const shipped = scored(query, pages, 1);", "  const shipped = scored(query, pages, 2);", "trace: what shipped is scored with the title twice")
add("  const counted = scored(query, pages, weight);", "  const counted = scored(query, pages, weight - 1);", "trace: the rule is scored with one copy fewer")
add("  const counted = scored(query, pages, weight);", "  const counted = scored(query, pages, weight + 1);", "trace: the rule is scored with one copy more")
R6 = "  if (Math.max(...shipped) <= 0) throw named('ValueError', 'a word of the query stands on a page');"
add(R6 + "\n", "", "trace: a query that no page answers is taken")
each(R6, [("<= 0", "< 0", "trace: a best score of 0 is taken"), ("'ValueError'", "'RuntimeError'", "trace: a query that no page answers has the name of another error"), ("stands on a page'", "is on a page'", "trace: a query that no page answers has other words")])
SIDE = "  const side = (asked, text, value) => { const [found, words] = matches(asked, text); return { matches: found, words, score: nine(value) }; };"
each(SIDE, [("{ matches: found, words, score", "{ matches: words, words: found, score", "trace: the matches and the words of a text are swapped"), ("score: nine(value)", "score: value", "trace: a score is kept whole"), ("score: nine(value)", "score: nine(-value)", "trace: a score is told with the other sign")])
ROWS_ = "  const rows = pages.map((page, place) => ({ title: page.title, shipped: side(query, textOf(page, 1), shipped[place]), rule: side(query, textOf(page, weight), counted[place]) }));"
each(ROWS_, [("side(query, textOf(page, 1), shipped[place])", "side(query, textOf(page, 0), shipped[place])", "trace: the matches as shipped are those of the body"), ("shipped[place])", "shipped[0])", "trace: every page is told with the first score as shipped"),
             ("side(query, textOf(page, weight), counted[place])", "side(query, textOf(page, 1), counted[place])", "trace: the matches of the rule are those of what shipped"), ("counted[place])", "shipped[place])", "trace: the score as shipped is told for the rule"),
             ("title: page.title", "title: page.title.toLowerCase()", "trace: the titles are told in small letters")])
R7 = "  if (rows.some((row) => row.rule.words > ROOM.words)) throw named('ValueError', `a text has ${ROOM.words} words at most`);"
add(R7 + "\n", "", "trace: a text of a thousand words is taken")
each(R7, [("row.rule.words > ROOM.words", "row.rule.words >= ROOM.words", "trace: a text of 999 words is refused"), ("row.rule.words", "row.shipped.words", "trace: the length of a text is looked at as shipped"), ("'ValueError'", "'OverflowError'", "trace: a long text has the name of another error"),
          ("words at most`", "words`", "trace: a long text has other words")])
R8 = "  if (practice.pages.length === 0 || fields.length === 0 || fields.length > ROOM.fields || fields.some(([field, times]) => lengthOf(field) === 0 || lengthOf(field) > ROOM.field || !Number.isInteger(times) || times < 0 || times > ROOM.weight)) {"
each(R8, [("practice.pages.length === 0 || ", "", "trace: a practice variation without a page is another error"), ("fields.length === 0 || ", "", "trace: a practice variation without a field is another error"), ("fields.length > ROOM.fields || ", "", "trace: four fields are taken"),
          ("fields.length > ROOM.fields", "fields.length >= ROOM.fields", "trace: three fields are refused"), ("lengthOf(field) === 0 || ", "", "trace: a field without a name is taken"), ("lengthOf(field) > ROOM.field || ", "", "trace: a field of seven characters is taken"),
          ("lengthOf(field) > ROOM.field", "lengthOf(field) >= ROOM.field", "trace: a field of six characters is refused"), ("lengthOf(field) > ROOM.field", "field.length > ROOM.field", "trace: the name of a field is as long as JavaScript counts it"),
          ("!Number.isInteger(times) || ", "", "trace: a weight of a field that is not whole is another error"), ("times < 0 || ", "", "trace: a weight of a field below 0 is taken"), (" || times > ROOM.weight", "", "trace: a weight of a field of ten is taken"),
          ("times > ROOM.weight", "times >= ROOM.weight", "trace: a weight of a field of 9 is refused"), ("times < 0", "times < 1", "trace: a weight of a field of 0 is refused")])
R9 = "    throw named('ValueError', `the practice variation has a page, and one to ${ROOM.fields} fields with a name of ${ROOM.field} characters at most and a weight from 0 to ${ROOM.weight}`);"
each(R9, [("'ValueError'", "'AssertionError'", "trace: a wrong practice variation has the name of another error"), ("a weight from 0 to", "a weight up to", "trace: a wrong practice variation has other words")])
add("  const last = practice.pages[practice.pages.length - 1];", "  const last = practice.pages[0];", "trace: the first page of the practice variation is followed")
ONE = "    const found = scores(practice.query, practice.pages.map((page) => write(page, practice.weights)));"
each(ONE, [("scores(practice.query, ", "scores(query, ", "trace: the practice variation is scored for the query of the lesson"), ("write(page, practice.weights)", "write(page, { title: 1, body: 1 })", "trace: the practice variation is scored with weights of 1"),
           ("practice.pages.map(", "pages.map(", "trace: the pages of the lesson are scored for the practice variation")])
add("    const order = ranked(practice.pages, found);", "    const order = ranked(practice.pages, found).reverse();", "trace: the order of the practice variation is turned around")
RET = "    return { scores: found.map(nine), order, place: order.indexOf(last.title) + 1, ...side(practice.query, write(last, practice.weights), found[found.length - 1]) };"
each(RET, [("scores: found.map(nine)", "scores: found", "trace: the scores of the practice variation are kept whole"), ("order.indexOf(last.title) + 1", "order.indexOf(last.title)", "trace: the place is counted from 0"), ("side(practice.query, ", "side(query, ", "trace: the matches of the practice variation are counted for the query of the lesson"),
           ("found[found.length - 1])", "found[0])", "trace: the page that is followed is told with the first score"), ("write(last, practice.weights)", "textOf(last, 1)", "trace: the matches of the page that is followed are those of its title and body")])
LOOP = "  for (let times = 1; times <= weight; times += 1) firsts.push(ranked(pages, scored(query, pages, times))[0]);"
each(LOOP, [("times = 1;", "times = 0;", "trace: the first pages begin with a weight of 0"), ("times <= weight", "times < weight", "trace: the first page of the weight of the lesson is left out"), ("[0]);", "[1]);", "trace: the second page is told as the first"),
            ("scored(query, pages, times)", "scored(query, pages, weight)", "trace: every weight is told with the first page of the rule")])
LAST = "  return { query, weight, pages: rows, shipped: ranked(pages, shipped), rule: ranked(pages, counted), firsts, practice: { weights: practice.weights, shipped: one(shippedText), answer: one(fieldsText) } };"
each(LAST, [("shipped: ranked(pages, shipped), rule: ranked(pages, counted)", "shipped: ranked(pages, counted), rule: ranked(pages, shipped)", "trace: the two orders are swapped"), ("shipped: one(shippedText), answer: one(fieldsText)", "shipped: one(fieldsText), answer: one(shippedText)", "trace: the two versions of the practice variation are swapped"),
            ("answer: one(fieldsText)", "answer: one(shippedText)", "trace: the answer of the practice variation is what ships"), ("weights: practice.weights", "weights: { ...practice.weights, title: 1 }", "trace: the weights of the practice variation are told with a title of 1"),
            ("rule: ranked(pages, counted)", "rule: ranked(pages, counted).slice(0, 3)", "trace: three pages are told in the order of the rule")])

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { pages: 4.2, shipped: 4.2, why: 4.4, rule: 4.2, counted: 4.4, dial: 4.4, practice: 4.2 };"
each(DUR, [("pages: 4.2", "pages: 4.4", "pace: the pages take longer"), ("shipped: 4.2", "shipped: 4.0", "pace: the scores as shipped are shorter"), ("why: 4.4", "why: 4.2", "pace: why is shorter"), ("rule: 4.2", "rule: 4.4", "pace: the counts of the rule take longer"),
           ("counted: 4.4", "counted: 4.6", "pace: the scores of the rule take longer"), ("dial: 4.4", "dial: 4.2", "pace: the dial is shorter"), ("practice: 4.2", "practice: 2.9", "pace: the practice variation is under three seconds")])
SEVERAL = "export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);"
each(SEVERAL, [("count === 1", "count <= 1", "words: nothing is said in the singular"), ("`1 ${single}`", "`one ${single}`", "words: one is written as a word"), ("`${count} ${many}`", "`${count} ${single}`", "words: many are said in the singular")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2", "items.length < 3", "words: two items are run together"), ("join(', ')} and", "join(', ')}, and", "words: a comma before and"), ("items.slice(0, -1)", "items.slice(1, -1)", "words: the first of several items is left out")])
SAID = "export const matchesSaid = (side) => `${side.matches === 0 ? 'no match' : several(side.matches, 'match', 'matches')} in ${several(side.words, 'word', 'words')}`;"
each(SAID, [("side.matches === 0 ? 'no match' : ", "", "words: no match is said as a number"), ("'no match'", "'no matches'", "words: no match is said in the plural"), ("several(side.words, 'word', 'words')", "`${side.words} words`", "words: one word is said in the plural"),
            ("several(side.matches, 'match', 'matches')", "`${side.matches} matches`", "words: one match is said in the plural"), ("} in ${", "} of ${", "words: matches of words")])
add("export const two = (value) => value.toFixed(2);", "export const two = (value) => value.toFixed(1);", "words: a score has one place")
add("export const two = (value) => value.toFixed(2);", "export const two = (value) => value.toFixed(3);", "words: a score has three places")
FIRSTS = "export const firstRows = (trace) => [trace.pages.find((row) => row.title === trace.shipped[0]), trace.pages.find((row) => row.title === trace.rule[0])];"
each(FIRSTS, [("trace.shipped[0]", "trace.shipped[1]", "words: the second page as shipped is taken for the first"), ("trace.rule[0]", "trace.rule[1]", "words: the second page of the rule is taken for the first"),
              ("row.title === trace.shipped[0]), trace.pages.find((row) => row.title === trace.rule[0])", "row.title === trace.rule[0]), trace.pages.find((row) => row.title === trace.shipped[0])", "words: the two first pages are swapped")])
CHANGES = "  const changes = firsts.filter((title, place) => place > 0 && title !== firsts[place - 1]).length;"
each(CHANGES, [("place > 0 && title !== firsts[place - 1]", "title !== firsts[0]", "dial: every weight with another first page than the first counts as a change"), ("place > 0 && ", "", "dial: the first weight counts as a change")])
D1 = "  if (weight === 1) return 'a weight of 1 is what shipped';"
add(D1 + "\n", "", "dial: a weight of 1 is said like any other")
each(D1, [("weight === 1", "weight <= 2", "dial: a weight of 2 is said to be what shipped"), ("is what shipped'", "is as shipped'", "dial: a weight of 1 has other words")])
D2 = "  if (changes === 0) return `up to a weight of ${weight} the first page is ${firsts[0]}`;"
add(D2 + "\n", "", "dial: a first page that never changes is said to change")
each(D2, [("the first page is ${firsts[0]}", "the first page is still ${firsts[0]}", "dial: a first page that never changes is still the first"), ("up to a weight of ${weight}", "up to a weight of ${weight - 1}", "dial: a first page that never changes is told one weight short")])
D3 = "  if (changes > 1) return `the first page changes ${changes} times between a weight of 1 and a weight of ${weight}`;"
each(D3, [("changes > 1", "changes > 2", "dial: two changes are said as one"), ("changes ${changes} times", "changes ${changes + 1} times", "dial: one change too many"), ("and a weight of ${weight}", "and ${weight}", "dial: several changes have other words")])
add("  const still = firsts.findIndex((title) => title !== firsts[0]);", "  const still = firsts.findIndex((title) => title !== firsts[0]) + 1;", "dial: the change is told one weight late")
D4 = "  return `up to a weight of ${still} the first page is still ${firsts[0]}; from ${still + 1} on it is ${firsts[still]}`;"
each(D4, [("from ${still + 1} on", "from ${still} on", "dial: the new first page is told one weight early"), ("it is ${firsts[still]}", "it is ${firsts[0]}", "dial: the old first page is named as the new one"), ("is still ${firsts[0]}", "is still ${firsts[still]}", "dial: the new first page is named as the old one"),
          ("the first page is still", "the first page stays", "dial: one change has other words")])
WSAID = "export const weightsSaid = (weights) => joined(Object.entries(weights).map(([field, times]) => `${field} ${times}`));"
each(WSAID, [("`${field} ${times}`", "`${times} ${field}`", "words: the weight before its field"), ("Object.entries(weights)", "Object.entries(weights).slice(0, 2)", "words: two weights are said")])
C1 = "  push('pages', `${several(pages.length, 'page', 'pages')} and the query \"${query}\". As shipped a page is one text: its title, and then its body. A match is a word of the query in that text: ${best.title} has ${matchesSaid(best.shipped)}${same ? '' : `, and ${"
each(C1, [("As shipped a page is one text", "As shipped a page is two texts", "caption 1: two texts"), ("has ${matchesSaid(best.shipped)}", "has ${matchesSaid(best.rule)}", "caption 1: the matches of the rule"), ("${best.title} has", "${first.title} has", "caption 1: the first page as shipped is named for the other"),
          ("several(pages.length, 'page', 'pages')", "several(pages.length - 1, 'page', 'pages')", "caption 1: one page fewer"), ("${same ? '' : `, and ${", "${!same ? '' : `, and ${", "caption 1: the second page is named when there is none")])
add("    first.title} ${matchesSaid(first.shipped)}`}.`);", "    first.title} ${matchesSaid(first.rule)}`}.`);", "caption 1: the matches of the rule for the first page as shipped")
C2 = "  push('shipped', `BM25 gives each text one score. A match counts for less each time the word comes again, and the length of a text is held against it: ${first.title} scores ${two(first.shipped.score)}${same ? '' : `, and ${best.title} ${"
each(C2, [("scores ${two(first.shipped.score)}", "scores ${two(first.rule.score)}", "caption 2: the score of the rule"), ("counts for less each time", "counts for more each time", "caption 2: a match counts for more"), ("${same ? '' : `, and ${best.title} ${", "${same ? '' : `, and ${first.title} ${", "caption 2: one page is named twice")])
add("    two(best.shipped.score)}`}.`);", "    two(best.rule.score)}`}.`);", "caption 2: the score of the rule for the second page")
C3 = "  push('why', `So ${first.title} comes first${same ? '' : `, before ${best.title}`}. In the one text the words of a title count like any other words, and a title cannot make up for a long body.`);"
each(C3, [("So ${first.title} comes first", "So ${best.title} comes first", "caption 3: the page of the rule is said to come first"), ("${same ? '' : `, before ${best.title}`}", "", "caption 3: the second page is not named"), ("count like any other words", "count for more than other words", "caption 3: the words of a title count for more")])
C4 = "  push('rule', `The rule writes the title into the text ${weight === 1 ? 'once, which is what shipped' : `${weight} times, so that a word of the title counts ${weight} times`}: ${best.title} has ${matchesSaid(best.rule)}${same ? '' : `, and ${first.title} ${"
each(C4, [("weight === 1 ? 'once, which is what shipped' : ", "", "caption 4: a weight of 1 is said as 1 times"), ("counts ${weight} times`}", "counts ${weight + 1} times`}", "caption 4: one time too many"), ("has ${matchesSaid(best.rule)}", "has ${matchesSaid(best.shipped)}", "caption 4: the matches as shipped"),
          ("The rule writes the title", "The rule writes the body", "caption 4: the body is written")])
add("    matchesSaid(first.rule)}`}.`);", "    matchesSaid(first.shipped)}`}.`);", "caption 4: the matches as shipped for the first page as shipped")
C5 = "  push('counted', `The same formula scores the new texts: ${best.title} ${two(best.rule.score)}${same ? `. ${best.title} is first, as before.` : `, and ${first.title} ${two(first.rule.score)}. ${"
each(C5, [("${best.title} ${two(best.rule.score)}", "${best.title} ${two(best.shipped.score)}", "caption 5: the score as shipped"), ("${two(first.rule.score)}. ${", "${two(first.shipped.score)}. ${", "caption 5: the score as shipped for the first page as shipped"),
          ("is first, as before.`", "is first again.`", "caption 5: other words for a first page that stays"), ("The same formula", "Another formula", "caption 5: another formula")])
add("    best.title} comes first, and one score still judges a page by its title and its body together.`}`);", "    first.title} comes first, and one score still judges a page by its title and its body together.`}`);", "caption 5: the first page as shipped is said to come first")
C6 = "  push('dial', `The weight is a dial: ${dialSaid(trace)}. However often a word comes, it adds less than a ceiling, so a title can lift a page and cannot count for everything.`);"
each(C6, [("${dialSaid(trace)}. ", "", "caption 6: the dial is not said"), ("it adds less than a ceiling", "it adds more each time", "caption 6: a word adds more each time")])
C7 = "  push('practice', `Practice variation: each field has a weight, ${weightsSaid(practice.weights)}. As shipped only the title and the body are read, and ${practice.shipped.order[practice.shipped.place - 1]} is number ${practice.shipped.place} of ${"
each(C7, [("practice.shipped.order[practice.shipped.place - 1]", "practice.shipped.order[0]", "caption 7: the first page of the practice variation is named"), ("is number ${practice.shipped.place} of", "is number ${practice.answer.place} of", "caption 7: the place of the answer is said for what ships"),
          ("${weightsSaid(practice.weights)}. ", "", "caption 7: the weights are not said")])
add("    last}; with every field that has a weight it is number ${practice.answer.place}.`);", "    last}; with every field that has a weight it is number ${practice.shipped.place}.`);", "caption 7: the place as shipped is said for the answer")
add("    last}; with every field that has a weight it is number ${practice.answer.place}.`);", "    last - 1}; with every field that has a weight it is number ${practice.answer.place}.`);", "caption 7: one page fewer")
add("  const last = practice.shipped.order.length;", "  const last = pages.length;", "caption 7: the pages of the lesson are counted for the practice variation")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "pace: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "pace: no marker at the start")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "pace: a gap between the beats")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part can be less than not there")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part can be more than all there")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) * duration);", "scene: a ramp is multiplied by its length")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: a ramp begins with its beat")
ROWS = "export const ROWS = { head: 86, first: 108, pitch: 20, page: 28, count: 164, bar: 236, rule: 490, ruleBar: 562, wide: 150, high: 9, letter: 7, lines: [276, 294, 312] };"
each(ROWS, [("head: 86", "head: 88", "places: the heads are lower"), ("first: 108", "first: 110", "places: the first row is lower"), ("pitch: 20", "pitch: 18", "places: the rows are closer"), ("page: 28", "page: 30", "places: the titles begin further right"), ("count: 164", "count: 160", "places: the counts as shipped begin further left"),
            ("bar: 236", "bar: 240", "places: the bars as shipped begin further right"), ("rule: 490", "rule: 486", "places: the counts of the rule begin further left"), ("ruleBar: 562", "ruleBar: 566", "places: the bars of the rule begin further right"), ("wide: 150", "wide: 160", "places: the longest bar is longer"),
            ("high: 9", "high: 10", "places: a bar is higher"), ("letter: 7", "letter: 6", "places: a character is narrower"), ("lines: [276, 294, 312]", "lines: [276, 294, 310]", "places: the line of the dial is higher"), ("lines: [276, 294, 312]", "lines: [278, 294, 312]", "places: the first line is lower"),
            ("lines: [276, 294, 312]", "lines: [276, 296, 312]", "places: the second line is lower")])
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "places: the lines of text begin further right")
add("export const yOf = (row) => ROWS.first + ROWS.pitch * row;", "export const yOf = (row) => ROWS.first + ROWS.pitch * (row + 1);", "places: the rows begin one row lower")
CSAID = "export const countSaid = (side) => `${String(side.matches).padStart(2)} of ${String(side.words).padStart(3)}`;"
each(CSAID, [("String(side.matches).padStart(2)", "String(side.matches).padStart(3)", "counts: the matches have a column of three"), ("String(side.words).padStart(3)", "String(side.words).padStart(2)", "counts: the words have a column of two"), ("} of ${", "} in ${", "counts: matches in words"),
             ("String(side.matches).padStart(2)", "String(side.words).padStart(2)", "counts: the words are written for the matches"), ("String(side.matches).padStart(2)", "String(side.matches)", "counts: the matches stand without a column")])
TOP = "export const topOf = (trace) => Math.max(...trace.pages.map((row) => Math.max(row.shipped.score, row.rule.score)));"
each(TOP, [("Math.max(row.shipped.score, row.rule.score)", "row.rule.score", "bars: the best score is looked for among the scores of the rule"), ("Math.max(row.shipped.score, row.rule.score)", "row.shipped.score", "bars: the best score is looked for among the scores as shipped"),
           ("Math.max(row.shipped.score, row.rule.score)", "Math.min(row.shipped.score, row.rule.score)", "bars: the lesser of the two scores of a page is taken")])
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not set to the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not set to the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat is still on at the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: at the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time of a beat is counted from the start of the figure")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the figure is never finished")
STATE = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STATE, [("beatIndex > indexOf_(kind) ? 1", "beatIndex > indexOf_(kind) ? 0", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0", "ramp(local, from, duration) : 1", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, from, duration * 2)", "scene: every part comes at half the pace")])
SINCE = "  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);"
each(SINCE, [("beatIndex > indexOf_(kind) || ", "", "scene: what is there from a moment on is gone after its beat"), (" && local >= from", "", "scene: what is there from a moment on is there with its beat")])
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: every beat has the first caption")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was asked")
F1 = "    rows: Math.ceil(state('pages', 0.4, 2.4) * trace.pages.length),"
each(F1, [("Math.ceil(", "Math.floor(", "scene: a row comes when its time is over"), ("Math.ceil(", "Math.round(", "scene: a row comes at half its time"), ("0.4, 2.4", "0.5, 2.4", "scene: the rows begin later"), ("0.4, 2.4", "0.4, 2.0", "scene: the rows come faster"), ("'pages'", "'shipped'", "scene: the rows come with the scores"),
          ("* trace.pages.length", "* (trace.pages.length - 1)", "scene: the last row never comes")])
F2 = "    shippedBars: state('shipped', 0.4, 1.6),"
each(F2, [("0.4, 1.6", "0.5, 1.6", "scene: the bars as shipped begin later"), ("0.4, 1.6", "0.4, 1.2", "scene: the bars as shipped grow faster"), ("'shipped'", "'pages'", "scene: the bars as shipped grow with the rows")])
F3 = "    shippedValues: since('shipped', 2.2),"
each(F3, [("2.2", "2.4", "scene: the scores as shipped come later"), ("2.2", "1.9", "scene: the scores as shipped come before the bars are full"), ("since('shipped', 2.2)", "since('why', 2.2)", "scene: the scores as shipped come a beat late")])
F4 = "    shippedFirst: since('why', 0.4),"
each(F4, [("0.4", "0.6", "scene: the first page as shipped is marked later"), ("0.4", "0.2", "scene: the first page as shipped is marked earlier"), ("since('why', 0.4)", "since('shipped', 0.4)", "scene: the first page as shipped is marked a beat early")])
F5 = "    shippedWhy: state('why', 1.0, 0.5),"
each(F5, [("1.0, 0.5", "1.2, 0.5", "scene: the line of what shipped comes later"), ("1.0, 0.5", "1.0, 0.9", "scene: the line of what shipped fades in more slowly"), ("state('why', 1.0, 0.5)", "state('shipped', 1.0, 0.5)", "scene: the line of what shipped comes a beat early")])
F6 = "    shippedLine: state('why', 2.6, 0.5),"
each(F6, [("2.6, 0.5", "2.8, 0.5", "scene: the result as shipped comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result as shipped fades in more slowly"), ("state('why', 2.6, 0.5)", "state('rule', 2.6, 0.5)", "scene: the result as shipped comes a beat late")])
F7 = "    ruleRows: Math.ceil(state('rule', 0.4, 2.4) * trace.pages.length),"
each(F7, [("Math.ceil(", "Math.floor(", "scene: a count of the rule comes when its time is over"), ("0.4, 2.4", "0.5, 2.4", "scene: the counts of the rule begin later"), ("0.4, 2.4", "0.4, 2.0", "scene: the counts of the rule come faster"), ("'rule'", "'counted'", "scene: the counts of the rule come a beat late"),
          ("* trace.pages.length", "* (trace.pages.length - 1)", "scene: the last count of the rule never comes")])
F8 = "    ruleBars: state('counted', 0.4, 1.6),"
each(F8, [("0.4, 1.6", "0.5, 1.6", "scene: the bars of the rule begin later"), ("0.4, 1.6", "0.4, 1.2", "scene: the bars of the rule grow faster"), ("'counted'", "'rule'", "scene: the bars of the rule grow a beat early")])
F9 = "    ruleValues: since('counted', 2.2),"
each(F9, [("2.2", "2.4", "scene: the scores of the rule come later"), ("2.2", "1.9", "scene: the scores of the rule come before the bars are full"), ("since('counted', 2.2)", "since('dial', 2.2)", "scene: the scores of the rule come a beat late")])
F10 = "    ruleFirst: since('counted', 2.6),"
each(F10, [("2.6", "2.8", "scene: the first page of the rule is marked later"), ("2.6", "2.3", "scene: the first page of the rule is marked earlier"), ("since('counted', 2.6)", "since('rule', 2.6)", "scene: the first page of the rule is marked a beat early")])
F11 = "    ruleWhy: state('counted', 2.8, 0.5),"
each(F11, [("2.8, 0.5", "3.0, 0.5", "scene: the line of the rule comes later"), ("2.8, 0.5", "2.8, 0.9", "scene: the line of the rule fades in more slowly"), ("state('counted', 2.8, 0.5)", "state('rule', 2.8, 0.5)", "scene: the line of the rule comes a beat early")])
F12 = "    ruleLine: state('counted', 3.4, 0.5),"
each(F12, [("3.4, 0.5", "3.6, 0.5", "scene: the result of the rule comes later"), ("3.4, 0.5", "3.4, 0.9", "scene: the result of the rule fades in more slowly"), ("state('counted', 3.4, 0.5)", "state('dial', 3.4, 0.5)", "scene: the result of the rule comes a beat late")])
F13 = "    dial: state('dial', 0.6, 0.5),"
each(F13, [("0.6, 0.5", "0.8, 0.5", "scene: the line of the dial comes later"), ("0.6, 0.5", "0.6, 0.9", "scene: the line of the dial fades in more slowly"), ("state('dial', 0.6, 0.5)", "state('counted', 0.6, 0.5)", "scene: the line of the dial comes a beat early")])
F14 = "    practice: state('practice', 0.4, 0.5),"
each(F14, [("0.4, 0.5", "0.6, 0.5", "scene: the practice variation comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the practice variation fades in more slowly"), ("state('practice', 0.4, 0.5)", "state('dial', 0.4, 0.5)", "scene: the practice variation comes a beat early")])
F15 = "    practiceLine: state('practice', 2.6, 0.5),"
each(F15, [("2.6, 0.5", "2.8, 0.5", "scene: the result of the practice variation comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result of the practice variation fades in more slowly"), ("state('practice', 2.6, 0.5)", "state('dial', 2.6, 0.5)", "scene: the result of the practice variation comes a beat early")])

# ---------------------------------------------------------------- the drawing
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1118';", "colors: another ground")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf7', DIM = '#9aa5bd', BG = '#0d1119';", "colors: another white")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5be', BG = '#0d1119';", "colors: another grey")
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
add("  const same = first === best;\n  const top = topOf(trace);", "  const same = false;\n  const top = topOf(trace);", "drawing: the two first pages are never taken for one")
HEADING = "  label_(ctx, `as shipped ${first.title} is first for \"${query}\"${same ? ', and with the rule as well' : `; with the rule, ${best.title}`}`, X_NOTE, 30, INK, 13);"
each(HEADING, [("as shipped ${first.title} is first", "as shipped ${best.title} is first", "heading: the page of the rule is named as the first as shipped"), ("with the rule, ${best.title}", "with the rule, ${first.title}", "heading: the page as shipped is named for the rule"),
               ("', and with the rule as well'", "''", "heading: nothing is said of the rule when the first page stays"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 12", "heading: a smaller heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 32, INK, 13", "heading: a lower heading"),
               ("X_NOTE, 30, INK, 13", "X_NOTE, 30, DIM, 13", "heading: a grey heading"), ('for "${query}"', 'for ${query}', "heading: the query without its marks")])
SECOND = "  label_(ctx, 'one score for a page: BM25 counts the words of the query in its text and holds the length of the text against it', X_NOTE, 50, DIM);"
each(SECOND, [("X_NOTE, 50, DIM", "X_NOTE, 52, DIM", "heading: the second line is lower"), ("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "heading: the second line is white"), ("holds the length of the text against it", "holds its length against it", "heading: other words in the second line")])
add("  label_(ctx, 'page', ROWS.page, ROWS.head);", "  label_(ctx, 'pages', ROWS.page, ROWS.head);", "heads: the first head in the plural")
add("  label_(ctx, 'page', ROWS.page, ROWS.head);", "  label_(ctx, 'page', ROWS.page, ROWS.head, INK);", "heads: the first head is white")
H2 = "  label_(ctx, 'as shipped: matches, and score', ROWS.count, ROWS.head, RED);"
each(H2, [("ROWS.count, ROWS.head, RED", "ROWS.bar, ROWS.head, RED", "heads: the head of what shipped stands over the bars"), ("ROWS.head, RED", "ROWS.head, DIM", "heads: the head of what shipped is grey"), ("matches, and score", "matches and score", "heads: the head of what shipped has no comma")])
H3 = "  if (scene.ruleRows > 0) label_(ctx, `the title ${several(weight, 'time', 'times')}: matches, and score`, ROWS.rule, ROWS.head, GREEN);"
each(H3, [("if (scene.ruleRows > 0) ", "", "heads: the head of the rule is there from the start"), ("scene.ruleRows > 0", "scene.ruleBars > 0", "heads: the head of the rule comes with its bars"), ("ROWS.rule, ROWS.head, GREEN", "ROWS.ruleBar, ROWS.head, GREEN", "heads: the head of the rule stands over its bars"),
          ("ROWS.head, GREEN", "ROWS.head, RED", "heads: the head of the rule is red"), ("several(weight, 'time', 'times')", "`${weight} times`", "heads: a weight of 1 is said in the plural")])
W1 = "    const wide = ROWS.wide * side.score / top;"
each(W1, [("ROWS.wide * side.score / top", "ROWS.wide * side.score", "bars: a bar is as long as its score times the longest"), ("side.score / top", "top / side.score", "bars: a lesser score has a longer bar")])
W2 = "    if (grown > 0 && wide > 0) bar(x, yOf(row) - ROWS.high + 1, wide * grown, ROWS.high, color);"
each(W2, [("grown > 0 && wide > 0", "wide > 0", "bars: a bar that has not begun to grow is drawn"), ("grown > 0 && wide > 0", "grown > 0", "bars: a page without a score has a bar"), ("yOf(row) - ROWS.high + 1", "yOf(row) - ROWS.high", "bars: a bar ends on the line of its row"),
          ("wide * grown", "wide", "bars: a bar is full at once"), ("ROWS.high, color", "ROWS.high - 1, color", "bars: a bar is one lower in height")])
W3 = "    if (values) label_(ctx, two(side.score), x + wide + 6, yOf(row), side.score > 0 ? INK : DIM);"
each(W3, [("if (values) ", "", "bars: the scores are written from the start"), ("x + wide + 6", "x + wide + 8", "bars: a score stands further from its bar"), ("x + wide + 6", "x + 6", "bars: every score stands at the start of its bar"), ("side.score > 0 ? INK : DIM", "INK", "bars: a score of nothing is white"),
          ("two(side.score)", "String(side.score)", "bars: a score is written with all its places"), ("yOf(row), side.score", "yOf(row + 1), side.score", "bars: a score stands one row lower")])
W4 = "    if (isFirst) label_(ctx, 'first', x + wide + 12 + ROWS.letter * two(side.score).length, yOf(row), color);"
each(W4, [("if (isFirst) ", "", "bars: every page is marked as the first"), ("'first'", "'1st'", "bars: the first page is marked with another word"), ("x + wide + 12", "x + wide + 10", "bars: the word first stands nearer"), ("ROWS.letter * two(side.score).length", "ROWS.letter * 4", "bars: the word first stands after four characters whatever the score"),
          ("yOf(row), color", "yOf(row), INK", "bars: the word first is white")])
P1 = "  pages.slice(0, scene.rows).forEach((row, place) => {"
add(P1, "  pages.forEach((row, place) => {", "rows: every row is there from the start")
add("    label_(ctx, row.title, ROWS.page, yOf(place), INK);", "    label_(ctx, row.title, ROWS.page, yOf(place));", "rows: the titles are grey")
add("    label_(ctx, row.title, ROWS.page, yOf(place), INK);", "    label_(ctx, row.title.toLowerCase(), ROWS.page, yOf(place), INK);", "rows: the titles are in small letters")
P2 = "    label_(ctx, countSaid(row.shipped), ROWS.count, yOf(place), row.shipped.matches > 0 ? INK : DIM);"
each(P2, [("countSaid(row.shipped)", "countSaid(row.rule)", "rows: the counts of the rule stand on the side of what shipped"), ("row.shipped.matches > 0 ? INK : DIM", "INK", "rows: a count of no match is white"), ("row.shipped.matches > 0 ? INK : DIM", "row.shipped.matches > 1 ? INK : DIM", "rows: a count of one match is grey"),
          ("ROWS.count, yOf(place)", "ROWS.count, yOf(place) + 1", "rows: the counts as shipped are one lower")])
P3 = "    scoreOf(row.shipped, place, ROWS.bar, scene.shippedBars, scene.shippedValues, scene.shippedFirst && row === first, RED);"
each(P3, [("scoreOf(row.shipped,", "scoreOf(row.rule,", "rows: the scores of the rule stand on the side of what shipped"), ("scene.shippedBars, scene.shippedValues", "scene.ruleBars, scene.shippedValues", "rows: the bars as shipped grow with those of the rule"),
          ("scene.shippedValues, scene.shippedFirst", "scene.ruleValues, scene.shippedFirst", "rows: the scores as shipped come with those of the rule"), ("scene.shippedFirst && row === first", "scene.shippedFirst && row === best", "rows: the page of the rule is marked on the side of what shipped"),
          ("scene.shippedFirst && row === first", "row === first", "rows: the first page as shipped is marked from the start"), ("row === first, RED", "row === first, GREEN", "rows: the side of what shipped is green"), ("ROWS.bar, scene", "ROWS.ruleBar, scene", "rows: the bars as shipped stand on the side of the rule")])
P4 = "  pages.slice(0, scene.ruleRows).forEach((row, place) => {"
add(P4, "  pages.slice(0, scene.rows).forEach((row, place) => {", "rows: the side of the rule comes with the rows")
P5 = "    label_(ctx, countSaid(row.rule), ROWS.rule, yOf(place), row.rule.matches > 0 ? INK : DIM);"
each(P5, [("countSaid(row.rule)", "countSaid(row.shipped)", "rows: the counts as shipped stand on the side of the rule"), ("row.rule.matches > 0 ? INK : DIM", "DIM", "rows: every count of the rule is grey"), ("ROWS.rule, yOf(place)", "ROWS.rule + 2, yOf(place)", "rows: the counts of the rule are two to the right")])
P6 = "    scoreOf(row.rule, place, ROWS.ruleBar, scene.ruleBars, scene.ruleValues, scene.ruleFirst && row === best, GREEN);"
each(P6, [("scoreOf(row.rule,", "scoreOf(row.shipped,", "rows: the scores as shipped stand on the side of the rule"), ("scene.ruleBars, scene.ruleValues", "scene.shippedBars, scene.ruleValues", "rows: the bars of the rule are full when they come"), ("scene.ruleValues, scene.ruleFirst", "scene.ruleFirst, scene.ruleFirst", "rows: the scores of the rule come with the word first"),
          ("scene.ruleFirst && row === best", "scene.ruleFirst && row === first", "rows: the page as shipped is marked on the side of the rule"), ("scene.ruleFirst && row === best", "scene.ruleValues && row === best", "rows: the first page of the rule is marked with the scores"),
          ("row === best, GREEN", "row === best, RED", "rows: the side of the rule is red")])
L1 = "  say(scene.shippedWhy, `as shipped ${first.title} is first: ${matchesSaid(first.shipped)}${same ? '' : `; ${best.title} has ${matchesSaid(best.shipped)}`}`, X_NOTE, ROWS.lines[0], RED);"
each(L1, [("say(scene.shippedWhy,", "say(scene.shippedLine,", "lines: the line of what shipped comes with its result"), ("matchesSaid(first.shipped)}${same", "matchesSaid(first.rule)}${same", "lines: the matches of the rule in the line of what shipped"), ("has ${matchesSaid(best.shipped)}", "has ${matchesSaid(best.rule)}", "lines: the matches of the rule for the second page of what shipped"),
          ("${same ? '' : `; ${best.title} has", "${!same ? '' : `; ${best.title} has", "lines: the second page as shipped is named when there is none"), ("ROWS.lines[0], RED", "ROWS.lines[1], RED", "lines: the line of what shipped stands on the second line"), ("ROWS.lines[0], RED", "ROWS.lines[0], GREEN", "lines: the line of what shipped is green"),
          ("as shipped ${first.title} is first:", "as shipped ${first.title} comes first:", "lines: other words in the line of what shipped")])
L2 = "  say(scene.ruleWhy, `with the title ${several(weight, 'time', 'times')} ${best.title} is first: ${matchesSaid(best.rule)}${same ? '' : `; ${first.title} has ${matchesSaid(first.rule)}`}`, X_NOTE, ROWS.lines[1], GREEN);"
each(L2, [("say(scene.ruleWhy,", "say(scene.ruleLine,", "lines: the line of the rule comes with its result"), ("matchesSaid(best.rule)}${same", "matchesSaid(best.shipped)}${same", "lines: the matches as shipped in the line of the rule"), ("has ${matchesSaid(first.rule)}", "has ${matchesSaid(first.shipped)}", "lines: the matches as shipped for the second page of the rule"),
          ("ROWS.lines[1], GREEN", "ROWS.lines[2], GREEN", "lines: the line of the rule stands on the third line"), ("ROWS.lines[1], GREEN", "ROWS.lines[1], RED", "lines: the line of the rule is red"), ("several(weight, 'time', 'times')} ${best.title}", "several(weight, 'time', 'times')} ${first.title}", "lines: the page as shipped is named in the line of the rule"),
          ("`with the title ${several(weight, 'time', 'times')} ${best.title}", "`with the title ${weight} times ${best.title}", "lines: a weight of 1 is said in the plural in the line of the rule")])
L3 = "  say(scene.dial, dialSaid(trace), X_NOTE, ROWS.lines[2], DIM);"
each(L3, [("say(scene.dial,", "say(scene.practice,", "lines: the line of the dial comes with the practice variation"), ("ROWS.lines[2], DIM", "ROWS.lines[2], INK", "lines: the line of the dial is white"), ("X_NOTE, ROWS.lines[2]", "X_NOTE + 2, ROWS.lines[2]", "lines: the line of the dial is two to the right")])
add("  const followed = practice.shipped.order[practice.shipped.place - 1];", "  const followed = practice.shipped.order[0];", "practice: the first page is named as the one that is followed")
HITS = "  const hits = (side) => (side.matches === 0 ? 'no match' : several(side.matches, 'match', 'matches'));"
each(HITS, [("side.matches === 0 ? 'no match' : ", "", "practice: no match is said as a number"), ("several(side.matches, 'match', 'matches')", "`${side.matches} matches`", "practice: one match is said in the plural")])
A1 = "  say(scene.practice, `practice: a weight for each field: ${weightsSaid(practice.weights)}; as shipped only the title and the body are read`, X_NOTE, 342, AMBER);"
each(A1, [("say(scene.practice, `practice: a weight", "say(scene.practiceLine, `practice: a weight", "practice: the first line comes with the result"), ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green"),
          ("only the title and the body are read", "the tags are not read", "practice: other words in the first line")])
A2 = "  say(scene.practice, `practice: ${followed}: ${hits(practice.shipped)}, number ${practice.shipped.place} of ${practice.shipped.order.length} as shipped; ${hits(practice.answer)}, number ${practice.answer.place} with every field written`, X_NOTE, 364, AMBER);"
each(A2, [("say(scene.practice, `practice: ${followed}", "say(scene.practiceLine, `practice: ${followed}", "practice: the second line comes with the result"), ("${hits(practice.shipped)}, number", "${hits(practice.answer)}, number", "practice: the matches of the answer are said for what ships"),
          ("number ${practice.shipped.place} of", "number ${practice.answer.place} of", "practice: the place of the answer is said for what ships"), ("${hits(practice.answer)}, number ${practice.answer.place}", "${hits(practice.answer)}, number ${practice.shipped.place}", "practice: the place as shipped is said for the answer"),
          ("of ${practice.shipped.order.length} as", "of ${practice.shipped.order.length - 1} as", "practice: one page fewer"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"), ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red")])
S1 = "  say(scene.shippedLine, `as shipped: the title counts once, and the first page is ${first.title}`, X_NOTE, 386, RED);"
each(S1, [("say(scene.shippedLine,", "say(scene.shippedWhy,", "results: the result as shipped comes with its line"), ("the first page is ${first.title}", "the first page is ${best.title}", "results: the page of the rule is named in the result as shipped"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result is lower"),
          ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green"), ("the title counts once", "the title counts one time", "results: other words in the first result")])
S2 = "  say(scene.ruleLine, `with the rule: the title counts ${several(weight, 'time', 'times')}, and the first page is ${best.title}`, X_NOTE, 404, GREEN);"
each(S2, [("say(scene.ruleLine,", "say(scene.ruleWhy,", "results: the result of the rule comes with its line"), ("the first page is ${best.title}", "the first page is ${first.title}", "results: the page as shipped is named in the result of the rule"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result is lower"),
          ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red"), ("several(weight, 'time', 'times')", "`${weight} times`", "results: a weight of 1 is said in the plural")])
S3 = "  say(scene.practiceLine, 'practice: every field that has a weight is written into the text, as often as its weight says', X_NOTE, 422, AMBER);"
each(S3, [("say(scene.practiceLine,", "say(scene.practice,", "results: the result of the practice variation comes with its lines"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the third result is lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the third result is green"),
          ("as often as its weight says", "as often as the weight says", "results: other words in the third result")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the first mark is green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 447, 18, 2, RED);", "key: the first mark is lower")
add("  label_(ctx, 'as shipped: the title once', 55, 451);", "  label_(ctx, 'as shipped', 55, 451);", "key: the first label is shorter")
add("  label_(ctx, 'as shipped: the title once', 55, 451);", "  label_(ctx, 'as shipped: the title once', 57, 451);", "key: the first label is further right")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, AMBER);", "key: the second mark is amber")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 20, 2, GREEN);", "key: the second mark is longer")
add("  label_(ctx, 'the rule: the title several times', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: the second label is shorter")
add("  label_(ctx, 'the rule: the title several times', 355, 451);", "  label_(ctx, 'the rule: the title several times', 355, 452);", "key: the second label is lower")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, RED);", "key: the third mark is red")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(776, 446, 18, 2, AMBER);", "key: the third mark is further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice variation', 803, 451);", "key: the third label is longer")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: the third label is amber")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E
