// The spoken form of the ask twice lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Ask the teacher twice for a floor on its errors. Here is the setting. Orbit distills a ticket classifier from a large teacher model, and the teacher does not always give the same answer. Before the labels of a whole run were bought, the teacher was asked twice about twenty tickets. It gave the same label twice for seventeen of them, and the plan said that eighty five percent of its labels are right. Checked by hand, the first asking was right for seventy percent. A label that comes twice can be wrong twice. The action to practice is to ask the teacher twice, and to read what differs as a floor under its errors. The rule fits in three sentences. Count the tickets whose two labels differ. Where two labels differ, at least one of them is wrong, so that count, of all labels of both askings, is a floor under the share of wrong labels. Where the two labels are the same, nothing is known, and that part is checked by hand. The input is small and lives inside the file. It is twenty tickets, with the label of the first asking, the label of the second asking, and a label that a support lead wrote by hand afterwards. Running the solution file first prints the reading that shipped: the same label twice for seventeen of twenty tickets, taken for eighty five percent right. Then it prints the rule. Three tickets differ, so at least three of the forty labels are wrong, which is seven and a half percent or more. It names the pairs of labels between which the teacher wavers. Then it prints what the labels by hand show. Eleven of the forty labels are wrong, and eight of them are in tickets with the same label twice. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: the labels, a count of the tickets that differ, the reading that shipped, the floor of the rule, the pairs, two counts against the labels by hand, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, zip in the line of a loop. It walks two lists together and gives the two labels of one ticket at a time. With the word strict it refuses lists of two lengths, where plain zip ends quietly with the shorter one. Second, a count in a loop: where the two labels differ, the count goes up by one. Third, a pair in one order as a key. Sorted puts the two labels in order, and tuple makes of them a value that can be a key of a dictionary. So billing with refund, and refund with billing, are one pair. Fourth, counting with get, which begins at nothing for a pair that is new. Fifth, sorted with a key function. The key gives the count with a minus sign and then the pair, so the largest count comes first, and equal counts come by name. Sixth, a pair inside a pair, taken apart in the line of a loop. And last, a share printed as a percentage with one decimal, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace the count. For the sixth ticket the first asking said billing and the second said refund. One of the two is wrong, and two askings cannot say which. By hand it is a refund, so the first was wrong. The eighth and the eighteenth ticket differ in the same way. The third ticket got billing twice, and two askings say nothing about it. By hand it is a refund, so both labels are wrong. Why these decisions? The floor is counted in the labels of both askings, three of forty, because the rule cannot say which of two labels is the wrong one. It is a floor and not an estimate, because it holds whatever the right labels are. The lists are walked strictly, because one missing label would move every later label to another ticket. And the pairs are kept because they say what to do next. The labels that the teacher confuses are the ones to define in its prompt, and to check by hand first. The pattern is worth keeping. What two runs of one thing disagree on is a floor under its errors. It has limits. The floor shows no habit. A teacher that gives the same answer every time has a floor of nothing, and may still be wrong. The floor is of both askings together, and not of one. And on few tickets it scatters.',
  },
  {
    section: 'visual',
    text:
      'The figure really counts in the browser, at a reading pace, about thirty seconds in all. Each of the twenty columns is a ticket, with the label of the first asking and the label of the second. A red mark appears under the seventeen tickets with the same label twice, which shipped as right. A green mark appears under the three that differ, of which one label is wrong at the least. Then the labels by hand come in under them, and the cells of the wrong labels go dark. Four tickets with a red mark have two dark cells. Three bars on one scale compare the share of wrong labels: as the plan has it, at the least, and by hand. Three lines give the results, and a last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? That three of twenty tickets got two labels. The share that the plan took for right. The floor. The two pairs. That by hand the first asking is wrong six times, and both askings eleven times. That the floor holds. And that four tickets got the same wrong label twice. Run your copy and compare its output with the expected output, line for line. The failure case is a habit. A teacher that files a refund under billing does so at every asking. The two labels are the same, the plan counts them as right, and no further asking shows the mistake. How was this checked? The measurement is a seeded teacher and six thousand tickets of four labels. The teacher is sure of most tickets, torn between two labels for some, and of a wrong habit for others, and all of it is made up. Two askings differ for four hundred ninety eight tickets, so the floor is a little over four percent of the labels. Nearly thirteen percent are wrong, and two of three wrong labels are in tickets that got the same label twice. Read as the plan read it, the same two askings say about eight percent. For a teacher that errs by chance alone that reading says too much, eleven percent where under eight are wrong. For a teacher that errs by habit alone it says far too little, four percent where fourteen are wrong. The floor held for every pair of askings.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to read a teacher before its labels are bought. The first is what shipped: read what agrees as what is right. It is a first look at whether a teacher is steady, and never the share of its labels that are right. Its cost is that it errs in both directions. The second is this lesson: halve what differs for a floor. Prefer it when no label by hand is there yet and a run is about to be bought. A floor above what the student can bear stops the run. Its cost is a second asking of the sample, and that it shows no habit. Even nine askings left the floor under five percent. The third is labels by hand on a sample. Prefer it when the real share of wrong labels decides something, such as whether to distill from this teacher at all. Its cost is that a person reads every ticket of the sample. And the sample has to hold tickets with the same label twice, because that is where most of the wrong labels were.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. The teacher was asked a third time about the same twenty tickets. As the practice file is written, the count looks at the first two askings and at nothing else. Change it so that it counts for any number of askings. Of the labels that one ticket got, at most the most frequent one is right, so all the others are wrong. The practice file has the three askings, the count of the worked example, the count as shipped, and four checks at the bottom. As shipped it prints NOT OK and stops. The expected result is that at least five of the sixty labels are wrong. Look at the answer. A star in the call of zip hands over the lists one by one, so the loop gets the labels of one ticket at a time. The count of a label says how often it is among them, and the largest count is kept. Whatever the right label is, no more labels of the ticket than that can be right.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own twenty tickets, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
