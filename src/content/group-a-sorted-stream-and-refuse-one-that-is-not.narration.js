// The spoken form of the sorted groups lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Group a sorted stream, and refuse one that is not. Here is the setting. Orbit bills its customers by the tokens they used in a day. The job reads the usage records of the day, which come sorted by customer, and adds up the tokens in one pass. When the customer changes, it writes the total of the one before. One day the records came as two files, each sorted, and the job read one after the other. A customer in both files got two totals, and the table kept the last one. Nothing failed, and customers were billed for a part of what they used. The action to practice is to group a sorted stream, and to refuse one that is not. The rule fits in three sentences. Keep the customer whose group is open, and write its total when the customer changes. A customer that comes after a later one means that the stream is not sorted: stop there, and say where. Write no total of a stream that was refused, because it may be half of the truth. The input is small and lives inside the file. It is eight usage records in the order they were read: five of a first file, and three of a second. Running the solution file first prints the result as shipped. Six totals are written for four customers, and the table keeps the last of each. Four thousand three hundred tokens are billed, of six thousand eight hundred that were used. Then the file prints the result with the rule. The job stops at the sixth record, and says so. With the records in order, every customer gets one total, and all the tokens are billed. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: the records, the pass as it shipped, the pass with the rule, two small helpers, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, a pair taken apart in the line of a loop, beside a place that is counted from one. Second, the value None, which stands for no group being open before the first record. Third, once more after the loop. A group is closed by the customer that follows it, and nothing follows the last one, so its total is written after the loop. Leaving that out is the usual mistake of this pattern. Fourth, the less than sign on text. Text is compared letter by letter, and a capital letter comes before every small one. Fifth, raise, try, and except. Raise stops the function with a message, and nothing is returned. Except takes the error up where the function was called. Sixth, a dictionary made from a list of pairs. It keeps the last value of a key, and here that is the table, and the mistake. And last, a sorted list of pairs, a sum, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace the pass over the records as they were read. The first two records are of the first customer, and the group grows. The third record is of another customer, so the total of the first is written. So it goes on to the fifth record. The sixth record is of the first customer again, who comes before the customer of the group that is open. As shipped, the pass writes on, and that customer gets a second total. With the rule, the job stops here. Why these decisions? One pass with one open group is what lets the stream be larger than memory. The job holds one name and one number. It is right only for a sorted stream, so it checks the one thing it depends on, at the cost of one comparison for each record. It stops at the first record out of place and repairs nothing, because by then a total has been closed that should not have been. The pattern is worth keeping. A job that needs its input in order checks the order itself. It has limits. The rule asks for more than it needs. A stream in which every customer comes in one run would give right totals, and is refused all the same when the runs come in another order. The rule finds a record out of place only when it reads it, so no total may be given out before the pass has ended. And a refusal is not a repair. Someone has to bring the files into order.',
  },
  {
    section: 'visual',
    text:
      'The figure really adds the records up in the browser, at a reading pace, about thirty seconds in all. The upper row has a box for each of the eight records, in the order they were read. Under it a red box appears for every total that is written as shipped, as wide as the records it adds up. There are six of them for four customers. A line then gives the table that keeps the last total of a customer, with two of them in red. A green bar marks the sixth record, where the rule stops. The lower row has the same records in order, and under it a green box for each of the four customers. Three lines give the results, and a last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? That the stream is as it was read. That as shipped two customers got two totals, and the table kept the last of them. The totals of the records in order. That no record and one record work. That the last group is written too. And that on a sorted stream the two passes agree. Run your copy and compare its output with the expected output, line for line. The failure case is silent twice over. The pass writes more totals than there are customers, and nobody counts them. Then the table, which has one row for a customer, takes each new total for a correction of the one before. How was this checked? The measurement is a seeded day of two thousand customers, written by four regions into four files, each sorted by customer. All of it is made up. Read one file after the other, the job gave a wrong total to one thousand six hundred twenty five customers, and billed thirty eight percent of the tokens. The rule stopped at the first record of the second file. With the files read in their common order, one pass gave every customer what it used. And one record moved to the end of the stream was enough to bill its customer about a thirtieth of what it used.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to add up the day. The first is what shipped: one pass that trusts the order. Prefer it when the stream comes from one sorted source that cannot be read out of order. Its cost is that a stream which is not sorted gives several totals for a customer, and a table that keeps the last one. The second is this lesson: one pass that checks the order. Prefer it when the records are sorted by agreement, and there are more customers than fit in memory. Its cost is that it stops and repairs nothing, and that it refuses a stream that is grouped in another order. The third is to add up in a dictionary, in any order. Prefer it when the customers fit in memory. Its cost is that a total for every customer is held until the end, where one pass holds one. And nothing can be written before the last record is read.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. The records of the day come as two files, each sorted by customer. As the practice file is written, the records of the first file are read, and then those of the second, and the job stops at the first record of the second file. Change the reading so that it gives the records of both files in their common order. Then the job can add them up in one pass. Every record must be there once, and the two lists must stay as they are. The standard library has a merge for sorted lists, and it takes a key. The practice file has the two files, the pass with the rule, the reading as shipped, and three checks at the bottom. As shipped it prints NOT OK and stops. The expected result is one total for each of the four customers. Look at the answer. The merge looks at the first waiting record of each file, and gives the one whose key is smaller, again and again. So it never holds more than one record of a file. The key is a function that is handed over by its name, and the merge calls it for every record.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own eight records, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
