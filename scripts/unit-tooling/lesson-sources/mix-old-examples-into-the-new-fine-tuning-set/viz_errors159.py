"""Deliberate errors for the model of the figure of lesson 159: each is one change of the text of
oldAndNewModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
WORDS = "export const wordsOf = (text) => text.split(/[\\t-\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]/).filter((word) => word !== '');"
each(WORDS, [(".filter((word) => word !== '')", "", "words: a blank at the start or the end makes an empty word"), ("\\t-\\r", "\\t\\n\\r", "words: a vertical tab and a form feed are no blanks"),
             ("\\t-\\r", "\\n-\\r", "words: a tab is no blank"), ("\\x1c-\\x1f", "\\x1c-\\x1e", "words: the last of the four separators is no blank"), ("\\x1c-\\x1f", "\\x1d-\\x1f", "words: the first of the four separators is no blank"),
             ("\\x1c-\\x1f", "\\x1b-\\x1f", "words: the escape character is a blank"), ("\\x1f \\x85", "\\x1f\\x85", "words: a space is no blank"), (" \\x85", " ", "words: the next line character is no blank"), ("\\xa0", "", "words: a space that does not break is no blank"),
             ("\\u1680", "", "words: the ogham space is no blank"), ("\\u2000-\\u200a", "\\u2001-\\u200a", "words: the first of the wide spaces is no blank"), ("\\u2000-\\u200a", "\\u2000-\\u2009", "words: the hair space is no blank"),
             ("\\u2000-\\u200a", "\\u2000-\\u200b", "words: a space of no width is a blank"), ("\\u2028", "", "words: the line separator is no blank"), ("\\u2029", "", "words: the paragraph separator is no blank"), ("\\u202f", "", "words: the narrow space is no blank"),
             ("\\u205f", "", "words: the mathematical space is no blank"), ("\\u3000]", "\\u3000\\ufeff]", "words: the mark at the start of a file is a blank"), ("\\u3000]", "]", "words: the wide space of East Asia is no blank"),
             ("text.split(/[", "text.toLowerCase().split(/["  , "words: capital letters are made small")])
WHOLE = "export const whole = (count, by) => { if (by === 0) throw named('ZeroDivisionError', 'integer division or modulo by zero'); return Math.floor(count / by); };"
each(WHOLE, [("if (by === 0) throw named('ZeroDivisionError', 'integer division or modulo by zero'); ", "", "whole: a division by nothing is no error"), ("'ZeroDivisionError'", "'ValueError'", "whole: a division by nothing has the name of another error"),
             ("'integer division or modulo by zero'", "'integer modulo by zero'", "whole: a division by nothing has the words of the remainder"), ("Math.floor(count / by)", "Math.trunc(count / by)", "whole: a quotient under 0 is cut toward 0"),
             ("Math.floor(count / by)", "Math.ceil(count / by)", "whole: the quotient is rounded up"), ("Math.floor(count / by)", "Math.round(count / by)", "whole: the quotient is rounded to the nearest")])
REST = "export const rest = (count, by) => { if (by === 0) throw named('ZeroDivisionError', 'integer modulo by zero'); return ((count % by) + by) % by; };"
each(REST, [("if (by === 0) throw named('ZeroDivisionError', 'integer modulo by zero'); ", "", "rest: a remainder by nothing is no error"), ("'ZeroDivisionError'", "'ArithmeticError'", "rest: a remainder by nothing has the name of another error"),
            ("'integer modulo by zero'", "'division by zero'", "rest: a remainder by nothing has other words"), ("((count % by) + by) % by", "count % by", "rest: the remainder of a number under 0 is under 0"),
            ("((count % by) + by) % by", "(count % by) + by", "rest: the remainder is never 0"), ("((count % by) + by) % by", "((count % by) + by) % (by + 1)", "rest: the remainder is taken by one more")])
add("  let total = weights.get('') ?? 0;", "  let total = 0;", "score: the weight that every ticket has is left out")
add("  let total = weights.get('') ?? 0;", "  let total = weights.get('') ?? 1;", "score: a model with no weight for every ticket begins at 1")
add("  let total = weights.get('') ?? 0;", "  let total = weights.get(' ') ?? 0;", "score: the weight of every ticket is looked for under a blank")
SCORE = "  for (const word of wordsOf(text)) total += weights.get(word) ?? 0;"
each(SCORE, [("total += weights.get(word) ?? 0", "total += weights.get(word) ?? 1", "score: a word that the model has not seen weighs 1"), ("total += weights.get(word) ?? 0", "total = weights.get(word) ?? 0", "score: only the last word counts"),
             ("total += weights.get(word) ?? 0", "total -= weights.get(word) ?? 0", "score: the weights of the words are taken away"), ("of wordsOf(text)", "of new Set(wordsOf(text))", "score: a word that stands twice counts once"),
             ("of wordsOf(text)", "of wordsOf(text).slice(1)", "score: the first word is left out"), ("of wordsOf(text)", "of text.split(' ')", "score: the words are split at single spaces")])
add("  const after = new Map(weights);", "  const after = weights;", "trained: the weights that were given are changed")
add("  const after = new Map(weights);", "  const after = new Map();", "trained: training begins from nothing")
add("  for (let round = 0; round < rounds; round += 1) {", "  for (let round = 0; round <= rounds; round += 1) {", "trained: one round more")
add("  for (let round = 0; round < rounds; round += 1) {", "  for (let round = 1; round < rounds; round += 1) {", "trained: one round fewer")
OFF = "      const off = label - 1 / (1 + Math.exp(-score(after, text)));"
each(OFF, [("label - 1 / (1", "1 / (1", "trained: the label is left out of how far the model was off"), ("label - 1 / (1", "1 / (1 - label", "trained: the label is under the line"), ("Math.exp(-score(after, text))", "Math.exp(score(after, text))", "trained: the score has the other sign"),
           ("Math.exp(-score(after, text))", "Math.exp(-score(weights, text))", "trained: the score is that of the weights that were given"), ("1 / (1 + Math.exp", "1 / (2 + Math.exp", "trained: a score of 0 is a third"),
           ("label - 1 / (1 + Math.exp(-score(after, text)))", "label - (score(after, text) > 0 ? 1 : 0)", "trained: the model is off by a whole or by nothing"), ("label - 1 / (1 +", "1 - label - 1 / (1 +", "trained: the labels are turned around")])
SET = "      for (const word of ['', ...wordsOf(text)]) after.set(word, (after.get(word) ?? 0) + rate * off);"
each(SET, [("['', ...wordsOf(text)]", "wordsOf(text)", "trained: the weight of every ticket is not moved"), ("['', ...wordsOf(text)]", "[...wordsOf(text), '']", "trained: the weight of every ticket is put last"),
           ("['', ...wordsOf(text)]", "['', ...new Set(wordsOf(text))]", "trained: a word that stands twice is moved once"), ("+ rate * off", "- rate * off", "trained: the weights move the other way"), ("+ rate * off", "+ off", "trained: the rate is left out"),
           ("(after.get(word) ?? 0) + rate * off", "rate * off", "trained: a weight is what the last ticket made of it"), ("(after.get(word) ?? 0)", "(after.get(word) ?? 1)", "trained: a new word begins at 1"), ("+ rate * off", "+ rate * off * 2", "trained: twice the rate")])
MISREAD = "export const misread = (weights, examples) => examples.filter(([text, label]) => (score(weights, text) > 0) !== (label === 1)).map(([text]) => text);"
each(MISREAD, [("> 0) !==", ">= 0) !==", "misread: a score of 0 is read as billing"), ("> 0) !== (label", "> 0) === (label", "misread: the tickets that are read rightly"), ("(label === 1)", "(label === 0)", "misread: the labels are turned around"),
               (".map(([text]) => text)", "", "misread: the tickets with their labels"), ("(score(weights, text) > 0)", "(score(weights, text) > 0.5)", "misread: a ticket is billing from a score of one half"),
               (".map(([text]) => text)", ".map(([text]) => text).reverse()", "misread: the tickets in the other order")])
MIX = "    if (rest(index + 1, every) === 0) examples.push(old[rest(start + whole(index + 1, every) - 1, old.length)]);"
each(MIX, [("rest(index + 1, every) === 0", "rest(index, every) === 0", "mixed: an old example comes before the first new one"), ("rest(index + 1, every) === 0", "rest(index + 1, every) === 1", "mixed: an old example comes one place late"),
           ("rest(index + 1, every) === 0", "rest(index + 2, every) === 0", "mixed: an old example comes one place early"), ("whole(index + 1, every) - 1", "whole(index + 1, every)", "mixed: the old examples begin with the second"),
           ("whole(index + 1, every) - 1", "whole(index, every)", "mixed: the place of the old example is counted from the place before"), ("start + whole", "whole", "mixed: the start is not used"), ("start + whole", "2 * start + whole", "mixed: the start counts twice"),
           ("start + whole", "start * whole", "mixed: the start is multiplied in"), ("old[rest(start + whole(index + 1, every) - 1, old.length)]", "old[start + whole(index + 1, every) - 1]", "mixed: after the last old example comes nothing"),
           ("old[rest(start + whole(index + 1, every) - 1, old.length)]", "old[Math.min(start + whole(index + 1, every) - 1, old.length - 1)]", "mixed: after the last old example the last comes again"),
           ("old[rest(", "fresh[rest(", "mixed: a new example is mixed in where an old one belongs"), ("old.length)]", "old.length - 1)]", "mixed: the last old example is never taken"),
           ("examples.push(old[", "examples.unshift(old[", "mixed: the old examples are put at the front")])
add("    examples.push(example);\n", "", "mixed: the new examples are left out")
add("export function mixed(fresh, old, every, start = 0) {", "export function mixed(fresh, old, every, start = 1) {", "mixed: without a start the old examples begin with the second")
add("  const taken = whole(fresh.length, every);\n  let after", "  const taken = whole(fresh.length, every) + 1;\n  let after", "tuned: a round is held to take one old example more")
add("  const taken = whole(fresh.length, every);\n  let after", "  const taken = fresh.length;\n  let after", "tuned: a round is held to take as many old examples as there are new ones")
add("  let after = weights;", "  let after = new Map(weights);", "tuned: with no round a copy is given back")
TUNED = "  for (let round = 0; round < rounds; round += 1) after = trained(after, mixed(fresh, old, every, how === 'shipped' ? 0 : round * taken), 1, rate);"
each(TUNED, [("round < rounds", "round <= rounds", "tuned: one round more"), ("let round = 0", "let round = 1", "tuned: one round fewer"), ("how === 'shipped' ? 0 : round * taken", "round * taken", "tuned: as shipped the old examples are taken in turn too"),
             ("how === 'shipped' ? 0 : round * taken", "0", "tuned: the answer mixes in the same old examples every round"), ("round * taken", "round", "tuned: each round begins one old example later"), ("round * taken", "(round + 1) * taken", "tuned: the first round skips what it should take"),
             ("trained(after, mixed", "trained(weights, mixed", "tuned: every round begins from the weights that were given"), ("), 1, rate);", "), 2, rate);", "tuned: every mix is trained on twice"), ("), 1, rate);", "), 1, rate / 2);", "tuned: half the rate"),
             ("mixed(fresh, old, every, how", "mixed(fresh, old, 1, how", "tuned: an old example after every new one"), ("how === 'shipped' ? 0", "how === 'answer' ? 0", "tuned: the two versions are swapped")])
SAME = "const same = (one, other) => one[0] === other[0] && one[1] === other[1];"
each(SAME, [(" && one[1] === other[1]", "", "same: tickets with the same text and another kind are the same"), ("one[0] === other[0] && ", "", "same: tickets of the same kind are the same")])
add("export const placeIn = (examples, example) => examples.findIndex((other) => same(example, other));", "export const placeIn = (examples, example) => examples.findLastIndex((other) => same(example, other));", "place: the last of two tickets that are the same is found")
add("export const placeIn = (examples, example) => examples.findIndex((other) => same(example, other));", "export const placeIn = (examples, example) => examples.indexOf(example);", "place: a ticket is found only when it is the very same list")
NUMBERS = "export const numbers = (examples, old) => examples.map((example) => placeIn(old, example)).filter((place) => place >= 0).map((place) => place + 1);"
each(NUMBERS, [(".filter((place) => place >= 0)", "", "numbers: a new ticket has the number 0"), (".filter((place) => place >= 0)", ".filter((place) => place > 0)", "numbers: the first old ticket is left out"), (".map((place) => place + 1)", "", "numbers: the old tickets are counted from 0"),
               (".map((place) => place + 1)", ".map((place) => place + 1).sort((one, other) => one - other)", "numbers: the numbers are put in order")])
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(8));", "nine: a number is kept to eight digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toFixed(9));", "nine: a number is kept to nine decimals")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => value;", "nine: a number is kept whole")

# ---------------------------------------------------------------- the trace
OLDS = "  if (old.length === 0 || old.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} old tickets`);"
each(OLDS, [("old.length === 0 || ", "", "trace: no old ticket is taken"), ("old.length > ROWS.room", "old.length >= ROWS.room", "trace: six old tickets are refused"), (" || old.length > ROWS.room", "", "trace: seven old tickets are taken"),
            ("'ValueError'", "'RangeError'", "trace: the wrong count of old tickets has the name of another error"), ("old tickets`", "tickets`", "trace: the wrong count of old tickets has other words")])
NEWS = "  if (fresh.length === 0 || fresh.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} new tickets`);"
each(NEWS, [("fresh.length === 0 || ", "", "trace: no new ticket is taken"), ("fresh.length > ROWS.room", "fresh.length >= ROWS.room", "trace: six new tickets are refused"), (" || fresh.length > ROWS.room", "", "trace: seven new tickets are taken"),
            ("'ValueError'", "'TypeError'", "trace: the wrong count of new tickets has the name of another error"), ("one to", "zero to", "trace: the wrong count of new tickets has other words")])
KINDS = "  if ([...old, ...fresh].some(([text, label]) => label !== 0 && label !== 1)) throw named('ValueError', 'a ticket is about billing, 1, or about shipping, 0');"
each(KINDS, [("[...old, ...fresh]", "old", "trace: a new ticket of a third kind is taken"), ("[...old, ...fresh]", "fresh", "trace: an old ticket of a third kind is taken"), ("label !== 0 && label !== 1", "label != 0 && label != 1", "trace: a truth value is taken for a kind"),
             ("label !== 0 && label !== 1", "label < 0 || label > 1", "trace: a kind is only held to be from 0 to 1"), ("'a ticket is about billing, 1, or about shipping, 0'", "'a ticket is about billing or about shipping'", "trace: a third kind has other words"),
             ("throw named('ValueError', 'a ticket is about", "throw named('KeyError', 'a ticket is about", "trace: a third kind has the name of another error")])
BOTH = "  if (fresh.some((example) => placeIn(old, example) >= 0)) throw named('ValueError', 'a ticket is old or new, not both');"
add(BOTH + "\n", "", "trace: a ticket that is old and new is taken")
each(BOTH, [("'ValueError'", "'LookupError'", "trace: a ticket that is old and new has the name of another error"), ("not both'", "and not both'", "trace: a ticket that is old and new has other words"), (">= 0))", "> 0))", "trace: the first old ticket may be a new one too")])
EVERY = "  if (!Number.isInteger(every) || every < 1 || every > fresh.length) throw named('ValueError', 'an old ticket comes after every one, two or more new ones, and no more than there are');"
each(EVERY, [("!Number.isInteger(every) || ", "", "trace: a step of one and a half is taken"), ("every < 1 || ", "", "trace: a step of nothing is taken for the picture"), ("every < 1", "every < 2", "trace: a step of one is refused"),
             (" || every > fresh.length", "", "trace: a step longer than the new tickets is taken"), ("every > fresh.length", "every >= fresh.length", "trace: a step as long as the new tickets is refused"), ("'ValueError'", "'IndexError'", "trace: a wrong step has the name of another error"),
             ("and no more than there are'", "and not more than there are'", "trace: a wrong step has other words")])
ROUNDS = "  if (!Number.isInteger(rounds) || rounds < 0) throw named('ValueError', 'a model is trained for a whole number of rounds');"
each(ROUNDS, [("!Number.isInteger(rounds) || ", "", "trace: two and a half rounds are taken"), (" || rounds < 0", "", "trace: rounds under 0 are taken"), ("rounds < 0", "rounds < 1", "trace: no round is refused"), ("'ValueError'", "'OverflowError'", "trace: wrong rounds have the name of another error"),
              ("whole number of rounds'", "number of rounds'", "trace: wrong rounds have other words")])
TOLD = "  const told = (name, weights, examples) => ({ name, scores: [...old, ...fresh].map(([text]) => nine(score(weights, text))), old: misread(weights, old), new: misread(weights, fresh), weight: nine(weights.get(word) ?? 0), examples });"
each(TOLD, [("[...old, ...fresh].map(([text]) =>", "[...fresh, ...old].map(([text]) =>", "trace: the scores of the new tickets come first"), ("nine(score(weights, text))", "score(weights, text)", "trace: the scores are kept whole"),
            ("old: misread(weights, old), new: misread(weights, fresh)", "old: misread(weights, fresh), new: misread(weights, old)", "trace: the misread old and new tickets are swapped"), ("weight: nine(weights.get(word) ?? 0)", "weight: weights.get(word) ?? 0", "trace: the weight is kept whole"),
            ("weights.get(word) ?? 0)", "weights.get(word) ?? 1)", "trace: a word that the model has not seen weighs 1"), ("weights.get(word) ?? 0)", "weights.get('') ?? 0)", "trace: the weight is that of every ticket"), ("{ name, scores", "{ name: name.toUpperCase(), scores", "trace: the names in capitals")])
add("  const before = trained(new Map(), old, rounds, rate);", "  const before = trained(new Map(), old, rounds + 1, rate);", "trace: the first model has one round more")
add("  const before = trained(new Map(), old, rounds, rate);", "  const before = trained(new Map(), [...old].reverse(), rounds, rate);", "trace: the first model is trained on the old tickets from the last")
add("  const before = trained(new Map(), old, rounds, rate);", "  const before = trained(new Map(), old, rounds, rate * 1.01);", "trace: the first model has a rate a hundredth higher")
FIRST = "  if (misread(before, old).length > 0) throw named('ValueError', 'the first model has to read every old ticket');"
add(FIRST + "\n", "", "trace: a first model that misreads an old ticket is taken")
each(FIRST, [("length > 0)", "length > 1)", "trace: a first model that misreads one old ticket is taken"), ("'ValueError'", "'RuntimeError'", "trace: a first model that misreads has the name of another error"), ("every old ticket'", "each old ticket'", "trace: a first model that misreads has other words")])
add("  const mix = mixed(fresh, old, every);", "  const mix = mixed(fresh, old, every, 1);", "trace: the mix begins with the second old ticket")
add("  const mix = mixed(fresh, old, every);", "  const mix = mixed(fresh, old, every + 1);", "trace: the step of the mix is one longer")
PROOM = "  if (practice.old.length > 2 * ROWS.room) throw named('ValueError', `the practice variation has room for ${2 * ROWS.room} old tickets`);"
add(PROOM + "\n", "", "trace: thirteen old tickets are taken for the practice variation")
each(PROOM, [("practice.old.length > 2 * ROWS.room", "practice.old.length >= 2 * ROWS.room", "trace: the twelve old tickets of the practice variation are refused"), ("'ValueError'", "'MemoryError'", "trace: too many old tickets of the practice variation have the name of another error"),
             ("has room for ${2 * ROWS.room}", "has room for ${ROWS.room}", "trace: too many old tickets of the practice variation have another number in the words")])
PEVERY = "  if (!Number.isInteger(practice.every) || practice.every < 1 || practice.every > practice.new.length) throw named('ValueError', 'in the practice variation, too, an old ticket comes after every one, two or more new ones, and no more than there are');"
each(PEVERY, [("!Number.isInteger(practice.every) || ", "", "trace: a step of one and a half is taken for the practice variation"), ("practice.every < 1 || ", "", "trace: a step of nothing is taken for the practice variation"),
              (" || practice.every > practice.new.length", "", "trace: a step longer than the new tickets is taken for the practice variation"), ("practice.every > practice.new.length", "practice.every >= practice.new.length", "trace: a step as long as the new tickets is refused for the practice variation"),
              ("'ValueError'", "'AssertionError'", "trace: a wrong step of the practice variation has the name of another error"), ("'in the practice variation, too, an", "'in the practice variation an", "trace: a wrong step of the practice variation has other words")])
add("  const taken = whole(practice.new.length, practice.every);\n  if (!Number", "  const taken = whole(practice.new.length, practice.every) + 1;\n  if (!Number", "trace: a round of the practice variation is held to take one old ticket more")
add("  const taken = whole(practice.new.length, practice.every);\n  if (!Number", "  const taken = whole(practice.old.length, practice.every);\n  if (!Number", "trace: a round of the practice variation is counted from the old tickets")
PSHOWN = "  if (!Number.isInteger(practice.shown) || practice.shown < 1 || practice.shown * taken > 2 * ROWS.room) throw named('ValueError', `the practice variation shows one round or more, and ${2 * ROWS.room} numbers of old tickets at most`);"
each(PSHOWN, [("!Number.isInteger(practice.shown) || ", "", "trace: one and a half rounds are shown"), ("practice.shown < 1 || ", "", "trace: no round is shown"), (" || practice.shown * taken > 2 * ROWS.room", "", "trace: eighteen numbers are shown"),
              ("practice.shown * taken > 2 * ROWS.room", "practice.shown * taken >= 2 * ROWS.room", "trace: twelve numbers are refused"), ("practice.shown * taken > 2 * ROWS.room", "practice.shown > 4", "trace: only the count of rounds is held to four"),
              ("'ValueError'", "'BufferError'", "trace: too many rounds have the name of another error"), ("numbers of old tickets at most`", "old tickets at most`", "trace: too many rounds have other words")])
add("  const big = trained(new Map(), practice.old, practice.rounds, practice.rate);", "  const big = trained(new Map(), practice.old, rounds, practice.rate);", "trace: the model of the practice variation is trained for the rounds of the lesson")
add("  const big = trained(new Map(), practice.old, practice.rounds, practice.rate);", "  const big = trained(new Map(), practice.old, practice.rounds, rate);", "trace: the model of the practice variation is trained at the rate of the lesson")
add("  const big = trained(new Map(), practice.old, practice.rounds, practice.rate);", "  const big = trained(new Map(), old, practice.rounds, practice.rate);", "trace: the model of the practice variation is trained on the old tickets of the lesson")
ONE = "    const model = tuned(big, practice.new, practice.old, practice.rounds, practice.rate, practice.every, how);"
each(ONE, [("tuned(big,", "tuned(new Map(),", "trace: the practice variation trains from nothing"), ("practice.new, practice.old, practice.rounds", "fresh, practice.old, practice.rounds", "trace: the practice variation trains on the new tickets of the lesson"),
           ("practice.new, practice.old, practice.rounds", "practice.new, old, practice.rounds", "trace: the practice variation mixes in the old tickets of the lesson"), ("practice.rounds, practice.rate", "rounds, practice.rate", "trace: the practice variation trains for the rounds of the lesson"),
           ("practice.rounds, practice.rate", "practice.rounds, rate", "trace: the practice variation trains at the rate of the lesson"), ("practice.every, how", "every, how", "trace: the practice variation has the step of the lesson"),
           ("practice.every, how", "practice.every, 'answer'", "trace: both versions of the practice variation are the answer")])
SHOWN = "    return { rounds: Array.from({ length: practice.shown }, (unused, round) => numbers(mixed(practice.new, practice.old, practice.every, how === 'shipped' ? 0 : round * taken), practice.old)), old: misread(model, practice.old), new: misread(model, practice.new) };"
each(SHOWN, [("{ length: practice.shown }", "{ length: practice.shown - 1 }", "trace: one round fewer is shown"), ("how === 'shipped' ? 0 : round * taken", "round * taken", "trace: as shipped the rounds are shown in turn"),
             ("how === 'shipped' ? 0 : round * taken", "0", "trace: the answer is shown with the same old tickets every round"), ("round * taken), practice.old))", "round * taken), practice.new))", "trace: the numbers are those of the new tickets"),
             ("old: misread(model, practice.old), new: misread(model, practice.new)", "old: misread(model, practice.new), new: misread(model, practice.old)", "trace: the misread tickets of the practice variation are swapped"),
             ("old: misread(model, practice.old)", "old: misread(big, practice.old)", "trace: the old tickets of the practice variation are read by the model before"), ("mixed(practice.new, practice.old, practice.every, how", "mixed(practice.new, practice.old, every, how", "trace: the rounds are shown with the step of the lesson"),
             ("mixed(practice.new, practice.old, practice.every, how", "mixed(fresh, practice.old, practice.every, how", "trace: the rounds are shown with the new tickets of the lesson")])
MODELS = "    models: [told('before', before, old.length), told('alone', trained(before, fresh, rounds, rate), fresh.length), told('mixed', trained(before, mix, rounds, rate), mix.length)],"
each(MODELS, [("told('before', before, old.length)", "told('before', before, fresh.length)", "trace: the first round is counted from the new tickets"), ("trained(before, fresh, rounds, rate), fresh.length", "trained(new Map(), fresh, rounds, rate), fresh.length", "trace: what shipped is trained from nothing"),
              ("trained(before, fresh, rounds, rate), fresh.length", "trained(before, fresh, rounds, rate), mix.length", "trace: the round of what shipped is as long as the mix"), ("trained(before, mix, rounds, rate), mix.length", "trained(before, mix, rounds, rate), fresh.length", "trace: the round of the mix is as long as the new tickets"),
              ("trained(before, mix, rounds, rate)", "trained(before, [...old, ...fresh], rounds, rate)", "trace: the rule trains on the old tickets and then the new ones"), ("trained(before, mix, rounds, rate)", "trained(new Map(), mix, rounds, rate)", "trace: the rule trains from nothing"),
              ("told('alone'", "told('new'", "trace: what shipped has another name"), ("trained(before, fresh, rounds, rate)", "trained(before, fresh, rounds, rate / 2)", "trace: what shipped is trained at half the rate"),
              ("trained(before, mix, rounds, rate)", "trained(before, mix, rounds - 1, rate)", "trace: the rule trains one round fewer")])
MIXES = "    mix: mix.map((example) => (placeIn(old, example) >= 0 ? ['old', placeIn(old, example)] : ['new', placeIn(fresh, example)])),"
each(MIXES, [("placeIn(old, example) >= 0 ?", "placeIn(old, example) > 0 ?", "trace: the first old ticket of the mix is held to be new"), ("['old', placeIn(old, example)]", "['old', placeIn(old, example) + 1]", "trace: the old tickets of the mix are counted from 1"),
             ("['new', placeIn(fresh, example)]", "['new', placeIn(old, example)]", "trace: the new tickets of the mix have no place"), ("['old', placeIn", "['kept', placeIn", "trace: an old ticket of the mix has another name")])
PRACTICE = "    practice: { old: practice.old.length, new: practice.new.length, trained: practice.rounds, shipped: one('shipped'), answer: one('answer') } };"
each(PRACTICE, [("old: practice.old.length", "old: old.length", "trace: the practice variation counts the old tickets of the lesson"), ("new: practice.new.length", "new: practice.old.length", "trace: the practice variation counts its old tickets as new"),
                ("trained: practice.rounds", "trained: practice.shown", "trace: the rounds of the practice variation are those that are shown"), ("shipped: one('shipped'), answer: one('answer')", "shipped: one('answer'), answer: one('shipped')", "trace: the two versions of the practice variation are swapped")])
add("  return { old, new: fresh, rounds, rate, every, word,", "  return { old, new: fresh, rounds, rate, every: every + 1, word,", "trace: the step is told as one more")
add("  return { old, new: fresh, rounds, rate, every, word,", "  return { old: [...old].reverse(), new: fresh, rounds, rate, every, word,", "trace: the old tickets are told from the last")

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { tickets: 4.2, before: 4.2, shipped: 4.4, lost: 4.4, mix: 4.2, rule: 4.4, practice: 4.2 };"
each(DUR, [("tickets: 4.2", "tickets: 4.4", "pace: the tickets take longer"), ("before: 4.2", "before: 4.0", "pace: the first model is shorter"), ("shipped: 4.4", "shipped: 4.2", "pace: what shipped is shorter"), ("lost: 4.4", "lost: 4.6", "pace: what it lost takes longer"),
           ("mix: 4.2", "mix: 4.4", "pace: the mix takes longer"), ("rule: 4.4", "rule: 4.2", "pace: the rule is shorter"), ("practice: 4.2", "practice: 4.0", "pace: the practice variation is shorter")])
SEVERAL = "export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);"
each(SEVERAL, [("count === 1", "count <= 1", "several: none is said in the singular"), ("`1 ${single}`", "`one ${single}`", "several: one is written as a word"), ("`${count} ${many}`", "`${count} ${single}s`", "several: the plural is made with an s")])
SIGNED = "export const signed = (value) => `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(2)}`;"
each(SIGNED, [("value < 0 ? '-' : '+'", "value < 0 ? '-' : ''", "signed: a weight over 0 has no sign"), ("value < 0", "value <= 0", "signed: nothing has a minus"), ("Math.abs(value).toFixed(2)", "value.toFixed(2)", "signed: a weight under 0 has two signs"),
              ("toFixed(2)", "toFixed(1)", "signed: one decimal"), ("toFixed(2)", "toFixed(3)", "signed: three decimals"), ("'-' : '+'", "'+' : '-'", "signed: the signs are swapped")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2 ? items.join('') : ", "", "joined: one item is said after and"), ("join(', ')} and", "join(', ')}, and", "joined: a comma before and"), ("join(', ')} and", "join(' ')} and", "joined: no commas between the items"),
              ("items[items.length - 1]", "items[0]", "joined: the first item is said again at the end"), ("items.slice(0, -1)", "items.slice(0, 1)", "joined: only the first and the last item are said"), ("} and ${", "} or ${", "joined: or in the place of and")])
add("export const right = (examples, wrong) => examples.length - wrong.length;", "export const right = (examples, wrong) => wrong.length;", "right: the tickets that are misread are counted")
add("export const right = (examples, wrong) => examples.length - wrong.length;", "export const right = (examples, wrong) => examples.length;", "right: every ticket is held to be read rightly")
WITH = "export const withWord = (examples, word, label) => examples.filter(([text, kind]) => kind === label && wordsOf(text).includes(word)).length;"
each(WITH, [("kind === label && ", "", "with the word: tickets of both kinds are counted"), ("kind === label", "kind !== label", "with the word: the tickets of the other kind are counted"), ("wordsOf(text).includes(word)", "text.includes(word)", "with the word: a word that is part of another counts"),
            (" && wordsOf(text).includes(word)", "", "with the word: every ticket of the kind is counted"), ("wordsOf(text).includes(word)", "wordsOf(text)[0] === word", "with the word: only a first word counts")])
LOST = "export const lost = (wrong) => (wrong.length === 0 ? 'no old ticket' : joined(wrong));"
each(LOST, [("wrong.length === 0 ? 'no old ticket' : ", "", "lost: nothing is said when no old ticket is misread"), ("'no old ticket'", "'no ticket'", "lost: other words for none"), ("joined(wrong)", "wrong[0]", "lost: only the first misread ticket is said"),
            ("joined(wrong)", "wrong.join(', ')", "lost: the misread tickets with commas only")])
MOVED = "export const moved = (before, after) => (signed(before) === signed(after) ? `stayed at ${signed(before)}` : `went from ${signed(before)} to ${signed(after)}`);"
each(MOVED, [("signed(before) === signed(after) ? `stayed at ${signed(before)}` : ", "", "moved: a weight that stayed is said to have gone"), ("signed(before) === signed(after)", "before === after", "moved: a weight that is written the same way is said to have gone"),
             ("`stayed at ${signed(before)}`", "`stayed at ${signed(before)}`.toUpperCase()", "moved: stayed in capitals"), ("`went from ${signed(before)} to ${signed(after)}`", "`went from ${signed(after)} to ${signed(before)}`", "moved: before and after are swapped"),
             ("`went from ${signed(before)} to ${signed(after)}`", "`went to ${signed(after)}`", "moved: where the weight was is left out"), ("`stayed at ${signed(before)}`", "`stayed`", "moved: where the weight stayed is left out")])
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "timeline: a gap after every beat")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { t += DURATION[kind]; beats.push({ kind, caption, start: t, duration: DURATION[kind] }); };", "timeline: a beat starts where it ends")
COUNT = "  const count = (model) => `${right(old, model.old)} of ${several(old.length, 'old ticket', 'old tickets')} and ${right(fresh, model.new)} of ${several(fresh.length, 'new one', 'new ones')}`;"
each(COUNT, [("right(old, model.old)", "right(old, model.new)", "caption: the old tickets are counted from the new ones that are misread"), ("right(fresh, model.new)", "right(fresh, model.old)", "caption: the new tickets are counted from the old ones that are misread"),
             ("several(old.length, 'old ticket', 'old tickets')", "several(fresh.length, 'old ticket', 'old tickets')", "caption: the count of old tickets is that of the new ones"), ("'new one', 'new ones'", "'new ones', 'new ones'", "caption: one new ticket is said in the plural"),
             ("'old ticket', 'old tickets')} and", "'old tickets', 'old tickets')} and", "caption: one old ticket is said in the plural in a count")])
C1 = "  push('tickets', `Orbit has ${several(old.length, 'old ticket', 'old tickets')} and ${several(fresh.length, 'ticket', 'tickets')} of a new product, each about billing or about shipping. The word ${word} stands in ${withWord(old, word, 1)} of the old tickets about billing and in ${"
each(C1, [("several(old.length, 'old ticket', 'old tickets')", "several(fresh.length, 'old ticket', 'old tickets')", "caption 1: the count of old tickets is that of the new ones"), ("several(fresh.length, 'ticket', 'tickets')", "several(old.length, 'ticket', 'tickets')", "caption 1: the count of new tickets is that of the old ones"),
          ("'ticket', 'tickets')} of a new", "'tickets', 'tickets')} of a new", "caption 1: one new ticket is said in the plural"), ("withWord(old, word, 1)", "withWord(old, word, 0)", "caption 1: the old tickets about shipping are counted as billing"),
          ("withWord(old, word, 1)", "withWord(fresh, word, 1)", "caption 1: the new tickets are counted as old"), ("The word ${word} stands", "The word refund stands", "caption 1: the word is always refund"), ("Orbit has", "There are", "caption 1: other words")])
C1B = "    withWord(old, word, 0)} about shipping; in the new tickets it stands in ${withWord(fresh, word, 1)} about billing and in ${withWord(fresh, word, 0)} about shipping.`);"
each(C1B, [("withWord(old, word, 0)", "withWord(old, word, 1)", "caption 1: the old tickets about billing are counted as shipping"), ("withWord(fresh, word, 1)", "withWord(fresh, word, 0)", "caption 1: the new tickets about shipping are counted as billing"),
           ("withWord(fresh, word, 0)", "withWord(old, word, 0)", "caption 1: the old tickets about shipping are counted as new"), ("about shipping.`", "about shipping`", "caption 1: no full stop")])
C2 = "  push('before', `A model of words is trained on the old tickets. A bar is the score that it gives a ticket: to the right of the line the ticket is read as billing, to the left as shipping. This model reads ${count(before)} rightly.`);"
each(C2, [("count(before)", "count(alone)", "caption 2: the count is that of what shipped"), ("count(before)", "count(both)", "caption 2: the count is that of the rule"), ("to the right of the line the ticket is read as billing, to the left as shipping", "to the left of the line the ticket is read as billing, to the right as shipping", "caption 2: the sides are swapped"),
          ("push('before'", "push('first'", "caption 2: the beat has another name")])
C3 = "  push('shipped', `What shipped trained that model further on the new tickets alone: ${several(trace.rounds, 'round', 'rounds')} of ${several(alone.examples, 'example', 'examples')}. It now reads ${right(fresh, alone.new)} of the ${several(fresh.length, 'new ticket', 'new tickets')} rightly.`);"
each(C3, [("several(trace.rounds, 'round', 'rounds')", "`${trace.rounds} rounds`", "caption 3: one round is said in the plural"), ("several(alone.examples, 'example', 'examples')", "`${alone.examples} examples`", "caption 3: one example is said in the plural"),
          ("several(alone.examples,", "several(both.examples,", "caption 3: the examples are those of the mix"), ("right(fresh, alone.new)", "right(fresh, before.new)", "caption 3: the new tickets are counted for the first model"),
          ("right(fresh, alone.new)", "right(fresh, alone.old)", "caption 3: the new tickets are counted from the old ones that are misread"), ("several(fresh.length, 'new ticket', 'new tickets')", "`${fresh.length} new tickets`", "caption 3: one new ticket is said in the plural"),
          ("several(trace.rounds,", "several(trace.every,", "caption 3: the rounds are the step")])
C4 = "  push('lost', `${alone.old.length === 0 ? 'Here it still reads every old ticket.' : `But it has forgotten: it misreads ${joined(alone.old)}.`} The weight of the word ${word} ${moved(before.weight, alone.weight)}.`);"
each(C4, [("alone.old.length === 0 ? 'Here it still reads every old ticket.' : ", "", "caption 4: forgetting is said when nothing is forgotten"), ("alone.old.length === 0", "both.old.length === 0", "caption 4: forgetting is decided by the rule"),
          ("joined(alone.old)", "joined(both.old)", "caption 4: the forgotten tickets are those of the rule"), ("joined(alone.old)", "joined(alone.new)", "caption 4: the forgotten tickets are the new ones that are misread"),
          ("moved(before.weight, alone.weight)", "moved(before.weight, both.weight)", "caption 4: the weight goes to that of the rule"), ("moved(before.weight, alone.weight)", "moved(alone.weight, before.weight)", "caption 4: the weight goes the other way"),
          ("'Here it still reads every old ticket.'", "'It still reads every old ticket.'", "caption 4: other words when nothing is forgotten"), ("But it has forgotten: it misreads", "It has forgotten", "caption 4: other words for forgetting")])
C5 = "  push('mix', `The rule mixes old tickets into the new set: after every ${several(trace.every, 'new ticket', 'new tickets')} comes one old ticket, and the old ones are taken in turn. A round has ${both.examples} examples, not ${alone.examples}.`);"
each(C5, [("several(trace.every, 'new ticket', 'new tickets')", "`${trace.every} new tickets`", "caption 5: a step of one is said in the plural"), ("several(trace.every,", "several(trace.rounds,", "caption 5: the step is the rounds"),
          ("${both.examples} examples, not ${alone.examples}", "${alone.examples} examples, not ${both.examples}", "caption 5: the two lengths of a round are swapped"), ("not ${alone.examples}.", "not ${before.examples}.", "caption 5: the round before is that of the first model"),
          ("push('mix'", "push('mixed'", "caption 5: the beat has another name")])
C6 = "  push('rule', `Trained on the mix, the model reads ${count(both)} rightly${both.old.length === 0 ? '' : `: it misreads ${joined(both.old)}`}. The weight of ${word} is ${signed(both.weight)}.`);"
each(C6, [("count(both)", "count(alone)", "caption 6: the count is that of what shipped"), ("${both.old.length === 0 ? '' : `: it misreads ${joined(both.old)}`}", "", "caption 6: what the rule misreads is not said"), ("both.old.length === 0 ? ''", "alone.old.length === 0 ? ''", "caption 6: what the rule misreads is decided by what shipped"),
          ("joined(both.old)", "joined(alone.old)", "caption 6: the misread tickets are those of what shipped"), ("signed(both.weight)", "signed(alone.weight)", "caption 6: the weight is that of what shipped"), ("signed(both.weight)", "both.weight.toFixed(2)", "caption 6: the weight has no sign"),
          ("The weight of ${word} is", "The weight of refund is", "caption 6: the word is always refund")])
add("  const first = practice.shipped.rounds[0];", "  const first = practice.answer.rounds[practice.answer.rounds.length - 1];", "caption 7: the same tickets are those of the last round of the answer")
C7 = "  push('practice', `Practice variation: with ${several(practice.old, 'old ticket', 'old tickets')}, every round as shipped mixes in the same ${first.length === 1 ? 'one' : 'ones'}, ${joined(first.map(String))}, and the model misreads ${lost(practice.shipped.old)}. Taken in turn from round to round, it misreads ${"
each(C7, [("several(practice.old, 'old ticket', 'old tickets')", "several(practice.new, 'old ticket', 'old tickets')", "caption 7: the count of old tickets is that of the new ones"), ("first.length === 1 ? 'one' : 'ones'", "'ones'", "caption 7: one old ticket is said in the plural"),
          ("first.length === 1 ? 'one' : 'ones'", "first.length === 1 ? 'ones' : 'one'", "caption 7: the singular and the plural are swapped"), ("joined(first.map(String))", "first.join(', ')", "caption 7: the numbers with commas only"),
          ("lost(practice.shipped.old)", "lost(practice.answer.old)", "caption 7: what shipped is said to misread what the answer misreads"), ("lost(practice.shipped.old)", "lost(practice.shipped.new)", "caption 7: what shipped is said to misread its new tickets"),
          ("Practice variation: with", "Practice: with", "caption 7: other words")])
add("    lost(practice.answer.old)}.`);", "    lost(practice.shipped.old)}.`);", "caption 7: the answer is said to misread what shipped misreads")
add("    lost(practice.answer.old)}.`);", "    joined(practice.answer.old)}.`);", "caption 7: nothing is said when the answer misreads no old ticket")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "timeline: no marker at the start")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a ramp goes past its end")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a ramp is under 0 before its start")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every ramp takes twice as long")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: every ramp begins with its beat")
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "layout: the left edge is further right")
ROWS = "export const ROWS = { room: 6, text: 60, kind: 232, letters: 24, name: 66, count: 80, side: 96, first: 114, pitch: 16, zero: [380, 570, 760], unit: 12, most: 5, high: 8, wrong: 66, strip: 300, box: 8, gap: 3, weight: 324 };"
each(ROWS, [("room: 6", "room: 5", "layout: room for five tickets"), ("room: 6", "room: 7", "layout: room for seven tickets"), ("text: 60", "text: 62", "layout: the texts stand further right"), ("kind: 232", "kind: 230", "layout: the kinds stand further left"),
            ("letters: 24", "letters: 23", "layout: a text of 24 letters is cut"), ("letters: 24", "letters: 25", "layout: a text of 25 letters is not cut"), ("name: 66", "name: 64", "layout: the names stand higher"), ("count: 80", "count: 82", "layout: the counts stand lower"),
            ("side: 96", "side: 94", "layout: the sides stand higher"), ("first: 114", "first: 116", "layout: the first row stands lower"), ("pitch: 16", "pitch: 15", "layout: the rows stand closer"), ("zero: [380, 570, 760]", "zero: [382, 570, 760]", "layout: the first line stands further right"),
            ("zero: [380, 570, 760]", "zero: [380, 568, 760]", "layout: the second line stands further left"), ("zero: [380, 570, 760]", "zero: [380, 570, 762]", "layout: the third line stands further right"), ("unit: 12", "unit: 11", "layout: a score of 1 is 11 long"),
            ("most: 5", "most: 6", "layout: a score of 6 has room"), ("most: 5", "most: 4", "layout: a score of 4 is the longest"), ("high: 8", "high: 7", "layout: the bars are lower"), ("wrong: 66", "wrong: 64", "layout: the word wrong stands closer to its line"),
            ("strip: 300", "strip: 302", "layout: the boxes of a round stand lower"), ("box: 8", "box: 7", "layout: the boxes of a round are smaller"), ("gap: 3", "gap: 2", "layout: the boxes of a round stand closer"), ("weight: 324", "weight: 326", "layout: the weights stand lower")])
add("export const yOf = (row) => ROWS.first + ROWS.pitch * row;", "export const yOf = (row) => ROWS.first + ROWS.pitch * (row + 1);", "layout: the rows begin one row lower")
LENGTH = "export const lengthOf = (value) => Math.round(ROWS.unit * Math.max(-ROWS.most, Math.min(ROWS.most, value)));"
each(LENGTH, [("Math.round(", "Math.floor(", "length: a bar is rounded down"), ("Math.round(", "Math.ceil(", "length: a bar is rounded up"), ("Math.max(-ROWS.most, Math.min(ROWS.most, value))", "Math.min(ROWS.most, value)", "length: a score far under 0 is not cut"),
              ("Math.max(-ROWS.most, Math.min(ROWS.most, value))", "Math.max(-ROWS.most, value)", "length: a score far over 0 is not cut"), ("Math.max(-ROWS.most,", "Math.max(0,", "length: a score under 0 has no bar"), ("ROWS.unit * Math.max", "ROWS.unit * 2 * Math.max", "length: the bars are twice as long")])
SHORT = "export const short = (text) => (text.length > ROWS.letters ? `${text.slice(0, ROWS.letters - 3).trimEnd()}...` : text);"
each(SHORT, [("text.length > ROWS.letters ? `${text.slice(0, ROWS.letters - 3).trimEnd()}...` : text", "text", "short: a long text is not cut"), ("text.length > ROWS.letters", "text.length >= ROWS.letters", "short: a text that just fits is cut"),
             (".trimEnd()", "", "short: a blank stands before the three points"), ("ROWS.letters - 3)", "ROWS.letters)", "short: a cut text is longer than its place"), ("}...`", "}..`", "short: two points where a text was cut"), ("text.slice(0, ROWS.letters - 3)", "text.slice(3, ROWS.letters)", "short: a text is cut at its start")])
STRIP = "export const stripFrom = (column, count) => ROWS.zero[column] - Math.round((count * ROWS.box + (count - 1) * ROWS.gap) / 2);"
each(STRIP, [("Math.round(", "Math.floor(", "strip: half a point is rounded down"), ("(count - 1) * ROWS.gap", "count * ROWS.gap", "strip: a gap is counted after the last box"), ("ROWS.zero[column] - ", "ROWS.zero[column] + ", "strip: the boxes begin right of the middle"),
             ("count * ROWS.box + ", "", "strip: the boxes are not counted"), (") / 2);", ") / 3);", "strip: the boxes begin a third left of the middle"), ("ROWS.zero[column]", "ROWS.zero[0]", "strip: every round stands under the first column")])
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
add("  const count = trace.old.length + trace.new.length;", "  const count = trace.old.length;", "scene: only the old tickets are counted")
add("  const count = trace.old.length + trace.new.length;", "  const count = trace.old.length + trace.new.length + 1;", "scene: one ticket more is counted")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: the caption is always the first")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was given")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex: beatIndex + 1, beat: beat.kind, caption: beat.caption, trace,", "scene: the beats are counted from 1")
S1 = "    tickets: Math.ceil(state('tickets', 0.4, 2.4) * count),"
each(S1, [("0.4, 2.4", "0.6, 2.4", "scene: the tickets come later"), ("0.4, 2.4", "0.4, 2.0", "scene: the tickets come faster"), ("Math.ceil(", "Math.floor(", "scene: a ticket comes when its time is over"), ("* count)", "* trace.old.length)", "scene: only the old tickets come")])
S2 = "    before: Math.ceil(state('before', 0.4, 2.4) * count),"
each(S2, [("0.4, 2.4", "0.2, 2.4", "scene: the bars of the first model come earlier"), ("0.4, 2.4", "0.4, 2.8", "scene: the bars of the first model come slower"), ("Math.ceil(", "Math.round(", "scene: a bar of the first model comes at half its time"), ("state('before'", "state('tickets'", "scene: the bars of the first model come with the tickets")])
add("    round: since('shipped', 0.4),", "    round: since('shipped', 0.6),", "scene: the round of what shipped comes later")
add("    round: since('shipped', 0.4),", "    round: since('before', 0.4),", "scene: the round of what shipped comes with the first model")
S3 = "    shipped: Math.ceil(state('shipped', 1.0, 2.4) * count),"
each(S3, [("1.0, 2.4", "0.8, 2.4", "scene: the bars of what shipped come earlier"), ("1.0, 2.4", "1.0, 2.0", "scene: the bars of what shipped come faster"), ("Math.ceil(", "Math.floor(", "scene: a bar of what shipped comes when its time is over"), ("state('shipped'", "state('lost'", "scene: the bars of what shipped come a beat late")])
add("    weights: state('lost', 0.4, 0.5),", "    weights: state('lost', 0.6, 0.5),", "scene: the weights come later")
add("    weights: state('lost', 0.4, 0.5),", "    weights: state('lost', 0.4, 0.3),", "scene: the weights come faster")
add("    weights: state('lost', 0.4, 0.5),", "    weights: state('shipped', 0.4, 0.5),", "scene: the weights come a beat early")
add("    shippedLine: state('lost', 2.6, 0.5),", "    shippedLine: state('lost', 2.4, 0.5),", "scene: the result of what shipped comes earlier")
add("    shippedLine: state('lost', 2.6, 0.5),", "    shippedLine: state('lost', 2.6, 0.7),", "scene: the result of what shipped comes slower")
S4 = "    mix: Math.ceil(state('mix', 0.4, 2.4) * trace.mix.length),"
each(S4, [("0.4, 2.4", "0.6, 2.4", "scene: the boxes of the mix come later"), ("0.4, 2.4", "0.4, 2.0", "scene: the boxes of the mix come faster"), ("Math.ceil(", "Math.floor(", "scene: a box of the mix comes when its time is over"), ("* trace.mix.length)", "* count)", "scene: as many boxes as tickets are counted for the mix"),
          ("state('mix'", "state('rule'", "scene: the boxes of the mix come a beat late")])
S5 = "    rule: Math.ceil(state('rule', 0.4, 2.4) * count),"
each(S5, [("0.4, 2.4", "0.2, 2.4", "scene: the bars of the rule come earlier"), ("0.4, 2.4", "0.4, 2.8", "scene: the bars of the rule come slower"), ("Math.ceil(", "Math.round(", "scene: a bar of the rule comes at half its time"), ("state('rule'", "state('mix'", "scene: the bars of the rule come a beat early")])
add("    ruleLine: state('rule', 3.2, 0.5),", "    ruleLine: state('rule', 3.0, 0.5),", "scene: the result of the rule comes earlier")
add("    ruleLine: state('rule', 3.2, 0.5),", "    ruleLine: state('rule', 3.2, 0.3),", "scene: the result of the rule comes faster")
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
HEADS = "const HEADS = ['trained on the old', 'as shipped: new alone', 'the rule: mixed'];"
each(HEADS, [("'trained on the old'", "'trained on old'", "heads: other words for the first model"), ("'as shipped: new alone'", "'as shipped'", "heads: other words for what shipped"), ("'the rule: mixed'", "'the rule'", "heads: other words for the rule"),
             ("'as shipped: new alone', 'the rule: mixed'", "'the rule: mixed', 'as shipped: new alone'", "heads: the names of the second and the third column are swapped")])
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
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color, 10.5, align);", "    label_(ctx, text, x, y, color, 10.5, align);", "drawing: what fades in is there at once")
add("    label_(ctx, text, x, y, color, 10.5, align);\n    ctx.globalAlpha = 1;", "    label_(ctx, text, x, y, color, 10.5, align);", "drawing: the strength is not set back")
add("    label_(ctx, text, x, y, color, 10.5, align);", "    label_(ctx, text, x, y, color, 10.5);", "drawing: what fades in begins at its place")
add("    label_(ctx, text, x, y, color, 10.5, align);", "    label_(ctx, text, x, y, color, 11, align);", "drawing: what fades in is larger")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillRect(x, y, wide, high); };", "drawing: a bar has the color of what was drawn before")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide); };", "drawing: a bar is turned on its side")
add("  const tickets = [...old, ...fresh];", "  const tickets = [...fresh, ...old];", "drawing: the new tickets stand first")
add("  const [before, alone, both] = trace.models;\n  label_(ctx, `${several(old.length", "  const [before, both, alone] = trace.models;\n  label_(ctx, `${several(old.length", "drawing: the second and the third model are swapped")
TITLE = "  label_(ctx, `${several(old.length, 'old ticket', 'old tickets')} and ${several(fresh.length, 'new one', 'new ones')}: as shipped ${several(alone.old.length, 'old ticket is', 'old tickets are')} misread, and with the rule ${both.old.length}`, X_NOTE, 30, INK, 13);"
each(TITLE, [("several(old.length, 'old ticket', 'old tickets')", "several(fresh.length, 'old ticket', 'old tickets')", "title: the count of old tickets is that of the new ones"), ("several(fresh.length, 'new one', 'new ones')", "several(old.length, 'new one', 'new ones')", "title: the count of new tickets is that of the old ones"),
             ("several(alone.old.length, 'old ticket is', 'old tickets are')", "several(alone.new.length, 'old ticket is', 'old tickets are')", "title: the misread tickets are the new ones"), ("'old ticket is', 'old tickets are'", "'old tickets are', 'old tickets are'", "title: one misread ticket is said in the plural"),
             ("with the rule ${both.old.length}", "with the rule ${alone.old.length}", "title: the rule is said to misread what shipped misreads"), ("with the rule ${both.old.length}", "with the rule ${both.new.length}", "title: the rule is counted from its new tickets"),
             ("X_NOTE, 30, INK, 13);", "X_NOTE, 32, INK, 13);", "title: stands lower"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, DIM, 13);", "title: in grey"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, INK, 12);", "title: smaller"),
             ("'new one', 'new ones')}: as shipped", "'new ones', 'new ones')}: as shipped", "title: one new ticket is said in the plural"), ("'old ticket', 'old tickets')} and", "'old tickets', 'old tickets')} and", "title: one old ticket is said in the plural")])
SECOND = "  label_(ctx, 'a bar is the score that a model gives a ticket: right of its line the ticket is read as billing, left of it as shipping', X_NOTE, 50, DIM);"
each(SECOND, [("right of its line the ticket is read as billing, left of it as shipping", "left of its line the ticket is read as billing, right of it as shipping", "second line: the sides are swapped"), ("X_NOTE, 50, DIM);", "X_NOTE, 52, DIM);", "second line: stands lower"),
              ("X_NOTE, 50, DIM);", "X_NOTE, 50, INK);", "second line: in white"), ("X_NOTE, 50, DIM);", "X_NOTE + 2, 50, DIM);", "second line: stands further right")])
add("  label_(ctx, 'ticket', ROWS.text, ROWS.count);", "  label_(ctx, 'tickets', ROWS.text, ROWS.count);", "table: another head for the tickets")
add("  label_(ctx, 'ticket', ROWS.text, ROWS.count);", "  label_(ctx, 'ticket', X_NOTE, ROWS.count);", "table: the head of the tickets stands at the left edge")
add("  label_(ctx, 'ticket', ROWS.text, ROWS.count);", "  label_(ctx, 'ticket', ROWS.text, ROWS.count, INK);", "table: the head of the tickets in white")
add("  label_(ctx, 'kind', ROWS.kind, ROWS.count);", "  label_(ctx, 'label', ROWS.kind, ROWS.count);", "table: another head for the kinds")
add("  label_(ctx, 'kind', ROWS.kind, ROWS.count);", "  label_(ctx, 'kind', ROWS.kind, ROWS.side);", "table: the head of the kinds stands lower")
add("  tickets.slice(0, scene.tickets).forEach(([text, label], row) => {\n    label_(ctx, row < old.length", "  tickets.forEach(([text, label], row) => {\n    label_(ctx, row < old.length", "table: every ticket is there from the start")
add("  tickets.slice(0, scene.tickets).forEach(([text, label], row) => {\n    label_(ctx, row < old.length", "  tickets.slice(0, scene.tickets - 1).forEach(([text, label], row) => {\n    label_(ctx, row < old.length", "table: the last ticket never comes")
AGE = "    label_(ctx, row < old.length ? 'old' : 'new', X_NOTE, yOf(row));"
each(AGE, [("row < old.length", "row <= old.length", "table: the first new ticket is said to be old"), ("row < old.length", "row < fresh.length", "table: old and new are told apart by the count of new tickets"), ("? 'old' : 'new'", "? 'new' : 'old'", "table: old and new are swapped"),
           ("X_NOTE, yOf(row));", "X_NOTE, yOf(row), INK);", "table: old and new in white"), ("X_NOTE, yOf(row));", "X_NOTE, yOf(row) + 1);", "table: old and new stand lower")])
TEXT = "    label_(ctx, short(text), ROWS.text, yOf(row), INK);"
each(TEXT, [("short(text)", "text", "table: a long ticket is not cut"), ("yOf(row), INK);", "yOf(row));", "table: the tickets in grey"), ("ROWS.text, yOf(row)", "ROWS.text, yOf(row + 1)", "table: the texts stand one row lower"), ("short(text)", "short(text).toUpperCase()", "table: the tickets in capitals")])
KIND = "    label_(ctx, label === 1 ? 'billing' : 'shipping', ROWS.kind, yOf(row));"
each(KIND, [("label === 1 ? 'billing' : 'shipping'", "label === 1 ? 'shipping' : 'billing'", "table: the kinds are swapped"), ("label === 1", "label === 0", "table: the kinds are read the other way"), ("ROWS.kind, yOf(row));", "ROWS.kind, yOf(row), INK);", "table: the kinds in white"),
            ("ROWS.kind, yOf(row));", "ROWS.kind + 2, yOf(row));", "table: the kinds stand further right"), ("'billing' : 'shipping'", "'billing' : 'delivery'", "table: another word for shipping")])
COLUMNS = "  const columns = [[before, scene.before, DIM, scene.before > 0], [alone, scene.shipped, RED, scene.round], [both, scene.rule, GREEN, scene.mix > 0]];"
each(COLUMNS, [("[before, scene.before, DIM, scene.before > 0]", "[before, scene.before, DIM, true]", "columns: the first column is there from the start"), ("[before, scene.before, DIM, scene.before > 0]", "[before, scene.before, INK, scene.before > 0]", "columns: the bars of the first model in white"),
               ("[before, scene.before, DIM,", "[before, scene.tickets, DIM,", "columns: the bars of the first model come with the tickets"), ("[alone, scene.shipped, RED, scene.round]", "[alone, scene.shipped, RED, scene.shipped > 0]", "columns: the second column begins with its first bar"),
               ("[alone, scene.shipped, RED,", "[alone, scene.shipped, AMBER,", "columns: what shipped in amber"), ("[alone, scene.shipped, RED,", "[before, scene.shipped, RED,", "columns: the second column shows the first model"),
               ("[alone, scene.shipped, RED,", "[alone, scene.before, RED,", "columns: the bars of what shipped come with those of the first model"), ("[both, scene.rule, GREEN, scene.mix > 0]", "[both, scene.rule, GREEN, scene.rule > 0]", "columns: the third column begins with its first bar"),
               ("[both, scene.rule, GREEN,", "[both, scene.rule, RED,", "columns: the rule in red"), ("[both, scene.rule, GREEN,", "[alone, scene.rule, GREEN,", "columns: the third column shows what shipped"), ("[both, scene.rule, GREEN,", "[both, scene.shipped, GREEN,", "columns: the bars of the rule come with those of what shipped")])
add("    if (!begun) return;\n", "", "columns: every column is there from the start")
add("    const zero = ROWS.zero[column];", "    const zero = ROWS.zero[column] + 1;", "columns: every column stands a point further right")
NAME = "    label_(ctx, HEADS[column], zero, ROWS.name, color === DIM ? INK : color, 10.5, 'center');"
each(NAME, [("color === DIM ? INK : color, 10.5, 'center'", "color, 10.5, 'center'", "columns: the name of the first column in grey"), ("color === DIM ? INK : color, 10.5, 'center'", "INK, 10.5, 'center'", "columns: every name in white"), ("10.5, 'center');", "10.5, 'left');", "columns: the names begin at the line"),
            ("HEADS[column]", "HEADS[0]", "columns: every column has the first name"), ("zero, ROWS.name,", "zero, ROWS.count,", "columns: the names stand where the counts stand"), ("color, 10.5, 'center');", "color, 11, 'center');", "columns: the names are larger")])
LEFT = "    label_(ctx, 'shipping', zero - 6, ROWS.side, DIM, 10.5, 'right');"
each(LEFT, [("'shipping', zero - 6", "'billing', zero - 6", "columns: billing stands on both sides"), ("zero - 6", "zero - 8", "columns: shipping stands further from the line"), ("DIM, 10.5, 'right'", "DIM, 10.5, 'left'", "columns: shipping begins at the line"),
            ("DIM, 10.5, 'right'", "INK, 10.5, 'right'", "columns: shipping in white"), ("ROWS.side, DIM", "ROWS.side + 2, DIM", "columns: shipping stands lower")])
RIGHT = "    label_(ctx, 'billing', zero + 6, ROWS.side);"
each(RIGHT, [("'billing', zero + 6", "'shipping', zero + 6", "columns: shipping stands on both sides"), ("zero + 6", "zero + 4", "columns: billing stands closer to the line"), ("ROWS.side);", "ROWS.side, INK);", "columns: billing in white"), ("ROWS.side);", "ROWS.side, DIM, 10.5, 'right');", "columns: billing ends at its place")])
LINE = "    bar(zero, ROWS.side + 6, 1, yOf(tickets.length - 1) - ROWS.side - 2, DIM);"
each(LINE, [("bar(zero, ROWS.side + 6", "bar(zero - 1, ROWS.side + 6", "columns: the line stands a point further left"), ("ROWS.side + 6, 1,", "ROWS.side + 4, 1,", "columns: the line begins higher"), ("+ 6, 1, yOf", "+ 6, 2, yOf", "columns: the line is thicker"),
            ("yOf(tickets.length - 1) - ROWS.side - 2", "yOf(tickets.length) - ROWS.side - 2", "columns: the line is a row longer"), ("yOf(tickets.length - 1) - ROWS.side - 2", "yOf(tickets.length - 1) - ROWS.side", "columns: the line ends lower"), ("- 2, DIM);", "- 2, INK);", "columns: the line in white"),
            ("yOf(tickets.length - 1)", "yOf(old.length - 1)", "columns: the line ends with the old tickets")])
COUNTED = "    if (shown === tickets.length) label_(ctx, `old ${right(old, model.old)} of ${old.length}, new ${right(fresh, model.new)} of ${fresh.length}`, zero, ROWS.count, INK, 10.5, 'center');"
each(COUNTED, [("if (shown === tickets.length) ", "", "columns: the count is there before the last bar"), ("shown === tickets.length", "shown >= old.length", "columns: the count comes with the last old ticket"), ("right(old, model.old)", "right(old, model.new)", "columns: the old tickets are counted from the new ones"),
               ("right(fresh, model.new)", "right(fresh, model.old)", "columns: the new tickets are counted from the old ones"), ("of ${old.length}, new", "of ${fresh.length}, new", "columns: the old tickets are counted of the new ones"), ("of ${fresh.length}`", "of ${old.length}`", "columns: the new tickets are counted of the old ones"),
               ("zero, ROWS.count, INK, 10.5, 'center'", "zero, ROWS.count, DIM, 10.5, 'center'", "columns: the counts in grey"), ("zero, ROWS.count, INK, 10.5, 'center'", "zero, ROWS.count, INK, 10.5, 'left'", "columns: the counts begin at the line"),
               ("zero, ROWS.count, INK", "zero, ROWS.name, INK", "columns: the counts stand where the names stand"), ("`old ${right", "`${right", "columns: the count does not say old")])
add("    tickets.slice(0, shown).forEach(([text, label], row) => {\n      const length", "    tickets.forEach(([text, label], row) => {\n      const length", "columns: every bar is there with its column")
add("    tickets.slice(0, shown).forEach(([text, label], row) => {\n      const length", "    tickets.slice(0, shown - 1).forEach(([text, label], row) => {\n      const length", "columns: the last bar never comes")
add("      const length = lengthOf(model.scores[row]);", "      const length = lengthOf(before.scores[row]);", "columns: every bar is that of the first model")
add("      const length = lengthOf(model.scores[row]);", "      const length = lengthOf(-model.scores[row]);", "columns: the bars go to the other side")
add("      const length = lengthOf(model.scores[row]);", "      const length = lengthOf(model.scores[tickets.length - 1 - row]);", "columns: the bars are those of the tickets from the last")
BAR = "      bar(length < 0 ? zero + length : zero + 1, yOf(row) - ROWS.high, Math.abs(length), ROWS.high, color);"
each(BAR, [("length < 0 ? zero + length : zero + 1", "zero + 1", "columns: a bar to the left begins at the line"), ("length < 0 ? zero + length : zero + 1", "length < 0 ? zero + length : zero", "columns: a bar to the right covers the line"),
           ("length < 0 ? zero + length : zero + 1", "length < 0 ? zero + length - 1 : zero + 1", "columns: a bar to the left ends before the line"), ("length < 0 ?", "length <= 0 ?", "columns: a bar of no length begins at the line"), ("yOf(row) - ROWS.high,", "yOf(row),", "columns: the bars hang under their rows"),
           ("Math.abs(length), ROWS.high", "length, ROWS.high", "columns: a bar to the left has a length under 0"), ("Math.abs(length), ROWS.high, color", "Math.abs(length), ROWS.high - 1, color", "columns: the bars are lower than the boxes"),
           ("ROWS.high, color);", "ROWS.high, DIM);", "columns: every bar in grey")])
WRONG = "      if ((model.scores[row] > 0) !== (label === 1)) label_(ctx, 'wrong', zero + ROWS.wrong, yOf(row), color === DIM ? INK : color);"
each(WRONG, [("(model.scores[row] > 0) !== (label === 1)", "(model.scores[row] > 0) === (label === 1)", "columns: the word wrong stands beside the tickets that are read rightly"), ("model.scores[row] > 0)", "model.scores[row] >= 0)", "columns: a score of 0 is read as billing in the picture"),
             ("(label === 1)) label_", "(label === 0)) label_", "columns: the word wrong reads the labels the other way"), ("'wrong', zero + ROWS.wrong", "'misread', zero + ROWS.wrong", "columns: another word for wrong"), ("zero + ROWS.wrong", "zero - ROWS.wrong", "columns: the word wrong stands left of its line"),
             ("color === DIM ? INK : color);", "INK);", "columns: the word wrong is always white"), ("color === DIM ? INK : color);", "color);", "columns: the word wrong is grey in the first column"), ("yOf(row), color", "yOf(row) - 1, color", "columns: the word wrong stands higher"),
             ("model.scores[row] > 0)", "before.scores[row] > 0)", "columns: the word wrong is decided by the first model")])
ROUNDED = "  const rounds = [[old.map(() => 'old'), scene.before > 0 ? old.length : 0, DIM], [fresh.map(() => 'new'), scene.round ? fresh.length : 0, RED], [trace.mix.map(([from]) => from), scene.mix, GREEN]];"
each(ROUNDED, [("scene.before > 0 ? old.length : 0", "old.length", "rounds: the boxes of the first round are there from the start"), ("scene.before > 0 ? old.length : 0", "scene.before > 0 ? fresh.length : 0", "rounds: the first round has as many boxes as there are new tickets"),
               ("[old.map(() => 'old'),", "[fresh.map(() => 'old'),", "rounds: the first round is as long as the new tickets"), ("scene.round ? fresh.length : 0", "fresh.length", "rounds: the boxes of the second round are there from the start"),
               ("scene.round ? fresh.length : 0", "scene.shipped > 0 ? fresh.length : 0", "rounds: the boxes of the second round come with its first bar"), ("[fresh.map(() => 'new'),", "[fresh.map(() => 'old'),", "rounds: the boxes of the second round in grey"),
               ("[fresh.map(() => 'new'),", "[old.map(() => 'new'),", "rounds: the second round is as long as the old tickets"), ("fresh.length : 0, RED]", "fresh.length : 0, GREEN]", "rounds: the boxes of the second round in green"),
               ("trace.mix.map(([from]) => from), scene.mix, GREEN]", "trace.mix.map(([from]) => from), trace.mix.length, GREEN]", "rounds: the boxes of the mix are there from the start"), ("trace.mix.map(([from]) => from), scene.mix, GREEN]", "trace.mix.map(([from]) => from), scene.mix, RED]", "rounds: the new boxes of the mix in red"),
               ("trace.mix.map(([from]) => from)", "trace.mix.map(() => 'new')", "rounds: every box of the mix is a new ticket"), ("trace.mix.map(([from]) => from)", "trace.mix.map(([from]) => (from === 'old' ? 'new' : 'old'))", "rounds: old and new are swapped in the mix")])
NOTE = "  if (scene.before > 0) label_(ctx, 'a round of training', X_NOTE, ROWS.strip + ROWS.box);"
each(NOTE, [("if (scene.before > 0) ", "", "rounds: the name of the boxes is there from the start"), ("scene.before > 0", "scene.round", "rounds: the name of the boxes comes with the second round"), ("'a round of training'", "'one round'", "rounds: other words for the boxes"),
            ("ROWS.strip + ROWS.box);", "ROWS.strip);", "rounds: the name of the boxes stands higher"), ("X_NOTE, ROWS.strip + ROWS.box);", "X_NOTE, ROWS.strip + ROWS.box, INK);", "rounds: the name of the boxes in white")])
BOXES = "    examples.slice(0, shown).forEach((from, place) => bar(stripFrom(column, examples.length) + place * (ROWS.box + ROWS.gap), ROWS.strip, ROWS.box, ROWS.box, from === 'old' ? DIM : color));"
each(BOXES, [("examples.slice(0, shown)", "examples", "rounds: every box is there from the start"), ("stripFrom(column, examples.length)", "stripFrom(column, shown)", "rounds: the boxes move as they come"), ("place * (ROWS.box + ROWS.gap)", "place * ROWS.box", "rounds: the boxes touch"),
             ("ROWS.strip, ROWS.box, ROWS.box,", "ROWS.strip, ROWS.box, ROWS.high - 2,", "rounds: the boxes are no squares"), ("from === 'old' ? DIM : color", "color", "rounds: an old ticket of the mix has the color of its column"), ("from === 'old' ? DIM : color", "from === 'new' ? DIM : color", "rounds: the colors of old and new are swapped"),
             ("from === 'old' ? DIM : color", "from === 'old' ? INK : color", "rounds: an old ticket in white"), ("ROWS.strip, ROWS.box, ROWS.box,", "ROWS.strip - 1, ROWS.box, ROWS.box,", "rounds: the boxes stand a point higher")])
W0 = "  say(scene.weights, `the weight of ${word}`, X_NOTE, ROWS.weight, DIM);"
each(W0, [("scene.weights,", "scene.shippedLine,", "weights: the name comes with the result of what shipped"), ("`the weight of ${word}`", "`the weight of refund`", "weights: the word is always refund"), ("`the weight of ${word}`", "`weight of ${word}`", "weights: other words"),
          ("ROWS.weight, DIM);", "ROWS.weight, INK);", "weights: the name in white"), ("X_NOTE, ROWS.weight", "X_NOTE + 2, ROWS.weight", "weights: the name stands further right")])
W1 = "  say(scene.weights, signed(before.weight), ROWS.zero[0], ROWS.weight, INK, 'center');"
each(W1, [("signed(before.weight)", "signed(alone.weight)", "weights: the first weight is that of what shipped"), ("signed(before.weight)", "before.weight.toFixed(2)", "weights: the first weight has no sign"), ("ROWS.weight, INK, 'center'", "ROWS.weight, DIM, 'center'", "weights: the first weight in grey"),
          ("INK, 'center');", "INK);", "weights: the first weight begins at its line"), ("ROWS.zero[0], ROWS.weight", "ROWS.zero[0], ROWS.weight + 1", "weights: the first weight stands lower"), ("scene.weights,", "scene.ruleLine,", "weights: the first weight comes with the result of the rule")])
W2 = "  say(scene.weights, signed(alone.weight), ROWS.zero[1], ROWS.weight, RED, 'center');"
each(W2, [("signed(alone.weight)", "signed(both.weight)", "weights: the second weight is that of the rule"), ("ROWS.weight, RED, 'center'", "ROWS.weight, INK, 'center'", "weights: the second weight in white"), ("ROWS.zero[1]", "ROWS.zero[2]", "weights: the second weight stands under the third column"),
          ("RED, 'center');", "RED, 'right');", "weights: the second weight ends at its line"), ("scene.weights,", "scene.shippedLine,", "weights: the second weight comes with the result of what shipped")])
W3 = "  say(scene.ruleLine, signed(both.weight), ROWS.zero[2], ROWS.weight, GREEN, 'center');"
each(W3, [("signed(both.weight)", "signed(before.weight)", "weights: the third weight is that of the first model"), ("ROWS.weight, GREEN, 'center'", "ROWS.weight, RED, 'center'", "weights: the third weight in red"), ("scene.ruleLine,", "scene.weights,", "weights: the third weight comes with the others"),
          ("GREEN, 'center');", "GREEN, 'left');", "weights: the third weight begins at its line"), ("ROWS.zero[2], ROWS.weight", "ROWS.zero[2], ROWS.strip", "weights: the third weight stands on the boxes")])
P1 = "  say(scene.practice, `practice: ${several(practice.old, 'old ticket', 'old tickets')}; as shipped every round mixes in ${joined(practice.shipped.rounds[0].map(String))}, and the model misreads ${practice.shipped.old.length}`, X_NOTE, 342, AMBER);"
each(P1, [("several(practice.old, 'old ticket', 'old tickets')", "several(practice.new, 'old ticket', 'old tickets')", "practice: the count of old tickets is that of the new ones"), ("joined(practice.shipped.rounds[0].map(String))", "practice.shipped.rounds[0].join(' ')", "practice: the numbers of what shipped with blanks only"),
          ("practice.shipped.rounds[0].map(String)", "practice.answer.rounds[1].map(String)", "practice: what shipped is said to mix in the second round of the answer"), ("misreads ${practice.shipped.old.length}", "misreads ${practice.answer.old.length}", "practice: what shipped is said to misread what the answer misreads"),
          ("misreads ${practice.shipped.old.length}", "misreads ${practice.shipped.new.length}", "practice: what shipped is counted from its new tickets"), ("X_NOTE, 342, AMBER);", "X_NOTE, 344, AMBER);", "practice: the first line stands lower"),
          ("X_NOTE, 342, AMBER);", "X_NOTE, 342, GREEN);", "practice: the first line in green"), ("scene.practice, `practice: ${several", "scene.practiceLine, `practice: ${several", "practice: the first line comes with the result"),
          ("`practice: ${several", "`Practice: ${several", "practice: the first line begins with a capital")])
P2 = "  say(scene.practice, `practice: in turn, the rounds mix in ${practice.answer.rounds.map((round) => round.join(' ')).join(', then ')}; the model misreads ${practice.answer.old.length}`, X_NOTE, 364, AMBER);"
each(P2, [("practice.answer.rounds.map((round) => round.join(' '))", "practice.shipped.rounds.map((round) => round.join(' '))", "practice: the rounds in turn are those of what shipped"), ("round.join(' ')", "round.join(', ')", "practice: the numbers of a round with commas"),
          (".join(', then ')", ".join(', ')", "practice: the rounds with commas only"), ("misreads ${practice.answer.old.length}", "misreads ${practice.shipped.old.length}", "practice: the answer is said to misread what shipped misreads"),
          ("X_NOTE, 364, AMBER);", "X_NOTE, 362, AMBER);", "practice: the second line stands higher"), ("X_NOTE, 364, AMBER);", "X_NOTE, 364, RED);", "practice: the second line in red"), ("practice.answer.rounds.map(", "practice.answer.rounds.slice(0, 3).map(", "practice: the last round is not said"),
          ("scene.practice, `practice: in turn", "scene.ruleLine, `practice: in turn", "practice: the second line comes with the result of the rule")])
R1 = "  say(scene.shippedLine, `as shipped: ${right(old, alone.old)} of ${several(old.length, 'old ticket', 'old tickets')} read rightly; the weight of ${word} ${moved(before.weight, alone.weight)}`, X_NOTE, 386, RED);"
each(R1, [("right(old, alone.old)", "right(old, both.old)", "result 1: the count is that of the rule"), ("right(old, alone.old)", "alone.old.length", "result 1: the misread tickets are counted as read"), ("several(old.length, 'old ticket', 'old tickets')", "`${old.length} old tickets`", "result 1: one old ticket is said in the plural"),
          ("moved(before.weight, alone.weight)", "moved(before.weight, both.weight)", "result 1: the weight goes to that of the rule"), ("the weight of ${word} ${moved", "the weight of refund ${moved", "result 1: the word is always refund"), ("X_NOTE, 386, RED);", "X_NOTE, 388, RED);", "result 1: stands lower"),
          ("X_NOTE, 386, RED);", "X_NOTE, 386, AMBER);", "result 1: in amber"), ("scene.shippedLine,", "scene.weights,", "result 1: comes with the weights")])
R2 = "  say(scene.ruleLine, `with the rule: ${right(old, both.old)} of ${several(old.length, 'old ticket', 'old tickets')} and ${right(fresh, both.new)} of ${several(fresh.length, 'new one', 'new ones')} read rightly, for ${both.examples} examples a round where there ${alone.examples === 1 ? 'was' : 'were'} ${alone.examples}`, X_NOTE, 404, GREEN);"
each(R2, [("right(old, both.old)", "right(old, alone.old)", "result 2: the old tickets are counted for what shipped"), ("right(fresh, both.new)", "right(fresh, before.new)", "result 2: the new tickets are counted for the first model"), ("several(old.length, 'old ticket', 'old tickets')", "`${old.length} old tickets`", "result 2: one old ticket is said in the plural"),
          ("several(fresh.length, 'new one', 'new ones')", "`${fresh.length} new ones`", "result 2: one new ticket is said in the plural"), ("for ${both.examples} examples", "for ${alone.examples} examples", "result 2: the round of the rule is as long as that of what shipped"),
          ("alone.examples === 1 ? 'was' : 'were'", "'were'", "result 2: one example is said with were"), ("alone.examples === 1 ? 'was' : 'were'", "alone.examples === 1 ? 'were' : 'was'", "result 2: was and were are swapped"), ("'were'} ${alone.examples}`", "'were'} ${before.examples}`", "result 2: the round before is that of the first model"),
          ("X_NOTE, 404, GREEN);", "X_NOTE, 402, GREEN);", "result 2: stands higher"), ("X_NOTE, 404, GREEN);", "X_NOTE, 404, RED);", "result 2: in red"), ("scene.ruleLine, `with the rule", "scene.practice, `with the rule", "result 2: comes with the practice variation")])
R3 = "  say(scene.practiceLine, 'practice: each round takes up the old tickets where the last one stopped, so that every old ticket has its turn', X_NOTE, 422, AMBER);"
each(R3, [("scene.practiceLine,", "scene.practice,", "result 3: comes with the practice variation"), ("so that every old ticket has its turn", "so every old ticket has its turn", "result 3: other words"), ("X_NOTE, 422, AMBER);", "X_NOTE, 424, AMBER);", "result 3: stands lower"),
          ("X_NOTE, 422, AMBER);", "X_NOTE, 422, GREEN);", "result 3: in green"), ("X_NOTE, 422, AMBER);", "X_NOTE + 2, 422, AMBER);", "result 3: stands further right")])
add("  bar(30, 443, 18, 8, DIM);", "  bar(30, 443, 18, 8, INK);", "key: the box of a score in white")
add("  bar(30, 443, 18, 8, DIM);", "  bar(30, 445, 18, 8, DIM);", "key: the box of a score stands lower")
add("  bar(30, 443, 18, 8, DIM);", "  bar(30, 443, 16, 8, DIM);", "key: the box of a score is shorter")
add("  label_(ctx, 'the score of a ticket, and an old ticket in a round', 54, 451);", "  label_(ctx, 'the score of a ticket', 54, 451);", "key: other words for a score")
add("  label_(ctx, 'the score of a ticket, and an old ticket in a round', 54, 451);", "  label_(ctx, 'the score of a ticket, and an old ticket in a round', 56, 451);", "key: its first text stands further right")
add("  label_(ctx, 'the score of a ticket, and an old ticket in a round', 54, 451);", "  label_(ctx, 'the score of a ticket, and an old ticket in a round', 54, 451, INK);", "key: its first text in white")
add("  bar(430, 446, 18, 2, RED);", "  bar(430, 446, 18, 2, GREEN);", "key: the line of what shipped in green")
add("  bar(430, 446, 18, 2, RED);", "  bar(430, 446, 18, 4, RED);", "key: the line of what shipped is thicker")
add("  bar(430, 446, 18, 2, RED);", "  bar(432, 446, 18, 2, RED);", "key: the line of what shipped stands further right")
add("  label_(ctx, 'as shipped', 455, 451);", "  label_(ctx, 'shipped', 455, 451);", "key: other words for what shipped")
add("  label_(ctx, 'as shipped', 455, 451);", "  label_(ctx, 'as shipped', 455, 453);", "key: as shipped stands lower")
add("  bar(560, 443, 18, 8, GREEN);", "  bar(560, 443, 18, 8, RED);", "key: the box of the rule in red")
add("  bar(560, 443, 18, 8, GREEN);", "  bar(560, 443, 18, 6, GREEN);", "key: the box of the rule is lower")
add("  bar(560, 443, 18, 8, GREEN);", "  bar(558, 443, 18, 8, GREEN);", "key: the box of the rule stands further left")
add("  label_(ctx, 'the rule', 585, 451);", "  label_(ctx, 'rule', 585, 451);", "key: other words for the rule")
add("  label_(ctx, 'the rule', 585, 451);", "  label_(ctx, 'the rule', 583, 451);", "key: the rule stands further left")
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
