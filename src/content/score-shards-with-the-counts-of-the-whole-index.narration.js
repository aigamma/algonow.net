// The spoken form of the whole counts lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Score shards with the counts of the whole index. Here is the setting. The help center search at Orbit keeps its documents in two shards, one for each product. A word of the query weighs more the fewer documents have it, and every shard counted in its own documents. Nearly every billing page says invoice, so the word weighed little there. It weighed much in the shard of the programming interface, where one page has it. For the query download invoice, two pages of that shard with one of the words came before every billing page that has both. The action to practice is to score every shard with the counts of the whole index. The rule fits in three sentences. First ask every shard in how many of its documents each word of the query is, and add the counts up. Then score every shard with those same counts. Compare only scores that were made with the same counts. The input is small and lives inside the file. It is ten documents in two shards, each document a set of three words, and a query of two words. Running the solution file first prints the search as shipped. The billing shard counts download in four of its five documents and invoice in all five. The other shard counts each word in one of its five. The best three are two pages with one word each, and then a billing page with both. Then the file prints the search with the rule. The whole index counts ten documents, download in five and invoice in six. The best three are three billing pages, and all of them have both words. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: the index, the counts of a shard, the score of a document, the best of a list, the search as shipped, the counts of the whole index, the search of the rule, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, a set written with braces. It holds each word once, and the word in asks whether one is there. Empty braces are a dictionary and not a set. Second, a dictionary of dictionaries: the shards, and in each shard its documents. Third, two values from one function, taken apart where the function is called. Fourth, the logarithm from the math module. A word that every document has weighs little, and a word that one document in five has weighs much more. Fifth, counts added up with get, which begins at nothing for a word that is new. Sixth, a minus sign and a sort of pairs. Pairs sort by their first part and then by their second, so a minus sign before the score puts the highest score first, and equal scores come by name. A slice keeps the first few. And last, update, which puts the documents of a shard into one dictionary of all, a number printed with two decimals, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace two documents through both searches. The first is a page of the programming interface that says download and not invoice. In its own shard one document in five says download, so the word weighs much, and the page scores one point seven nine. The second is a billing page with both words. In its shard both words are nearly everywhere, so both weigh little, and the page scores one point five. The page with one word wins. With the counts of the whole index, download is in five of ten documents and invoice in six. The page with one word scores one point one, and the page with both scores two point zero eight. Why these decisions? The counts are gathered for the words of one query, so a shard sends a few numbers and no document. They are gathered before any score is made, because a score cannot be corrected afterwards without the counts that made it. The pattern is worth keeping. Numbers are compared only when they were made the same way. It has limits. The rule costs one more exchange with every shard before the search. Where documents are spread over the shards at random, each shard counts nearly what the whole index counts, and the exchange buys nothing. And the score here leaves out how often a word is in a document, and how long the document is.',
  },
  {
    section: 'visual',
    text:
      'The figure really scores in the browser, at a reading pace, about thirty seconds in all. The ten documents come in under their shards, each with the words of the query that it has. Then each shard gets its own counts. Red bars grow for the scores as shipped. Two pages with one word each have the longest bars, and a billing page with both words is third. Then the counts of the whole index appear, and green bars grow for the scores of the rule. Now the four billing pages with both words have the longest bars. A line compares one page of each kind both ways. Three lines give the results, and a last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? The counts of each shard and of the whole index. The line of the best three as shipped. That one of them has every word of the query, and all three with the rule. The score of one page with the counts of its shard, and with those of the index. And that the search gives the same for two shards as for one shard with every document. Run your copy and compare its output with the expected output, line for line. The failure case is a comparison. The scores of each shard are right among its own documents. The mistake is to put the scores of two shards into one list, when the shards gave the same word different weights. How was this checked? The measurement is a seeded index of twelve hundred documents of four products in four shards, and four hundred queries of two words. All of it is made up. A word of a product is in about eighty documents of its own shard, and in three or four of each other shard. As shipped, the first result had both words for two hundred fifty nine of the four hundred queries. With the counts of the whole index it is all four hundred, and that side is right by construction: with one set of weights, a document with every word cannot be beaten. The same documents spread at random into four shards gave a document with both words first for every query, both ways.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to score an index. The first is what shipped: every shard scores with its own counts. Prefer it when documents are spread over the shards at random, so that every shard counts nearly what the index counts. Its cost shows where shards are filled by a rule, such as by product. Then the weights differ from shard to shard, and pages with one word come before pages with both. The second is this lesson: gather the counts first. Prefer it when shards are filled by a rule, or when several indexes are searched as one. Its cost is one more exchange with every shard before each search. The third is one shard for everything. Prefer it when the index is small enough for one machine, because then there is one set of counts and nothing to gather. Its cost is that it does not grow. Once the documents no longer fit, the index is split, and the choice between the first two ways comes back.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. A shard does not send every document that it has. It sends its best ones, and what the shards send is put together. As the practice file is written, the search shares the number of results out among the shards. So for the best four, each of the two shards sends two, and two billing pages with both words are left out for two pages with one word. Change the search so that it gives the best of the whole index, and no shard sends more than was asked for. The practice file has the index, a function for what one shard sends, the search as shipped, and three checks at the bottom. As shipped it prints NOT OK and stops. The expected result is the four billing pages with both words. Look at the answer. A shard cannot know how many of the best results are its own, because all of them can be in one shard. So every shard sends as many as were asked for, and what was sent is put in order again.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own ten documents, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
