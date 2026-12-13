export const narration = [
  {
    section: "brief",
    text: "Suppose your gateway logged four attempts to run a model. The model server logged four as well. Each report contains the same three request identifiers. Can you put the reports away? Read them aloud. At the gateway you have A, B, A, C. At the server you have C, B, A, B. The second A is the clue. A retry kept the same name. Counting distinct names would erase the retry. Both lists here are synthetic, and we assume they cover the same minute and count attempts in the same way.",
  },
  {
    section: "visual",
    text: "Watch the three balances. The gateway adds one for A, one for B, another one for A, and one for C. The server takes one away from C. C is settled. Then it takes one from B and one from A. On the final B, watch the balance cross below zero. Now one positive count and one negative count cancel in the total.",
  },
  {
    section: "solution",
    text: "The Python pattern is a dictionary of signed counts. Start with an empty dictionary called balance. A for loop gives you one key at a time, including repeats. Reading the current value with get lets you choose a default for a new name. Use zero. Add one and store the result under that same name. On the second A you read one, so you write two. Loop over the other list and subtract one each time. Starting an unfamiliar server name at zero means even an attempt seen only by the server survives. Return the dictionary. The last few lines run the example when the file is opened as a program. They print the dictionary, check its contents with an assertion, and print okay.",
  },
  {
    section: "evidence",
    text: "Read the result as one extra A at the gateway, one extra B at the server, and zero for C. Replace the last B on the server with A and run it again. Every balance goes to zero. The counts and the sets of names agree in both versions. Only the number of occurrences of each name can tell the versions apart.",
  },
  {
    section: "tradeoffs",
    text: "Counting all traffic is useful when planning capacity. To trace a particular retry, ask whether both systems recorded a unique attempt identifier. Even a zero balance can hide two different attempts that reused a name. And if a record arrives late, a real mismatch in these two reports might disappear when you extend the time window.",
  },
  {
    section: "starter",
    text: "For practice, keep only the names worth investigating. Make a second dictionary. Loop through the names in the first one. When a balance differs from zero, copy that entry across. A and B survive with opposite signs. C disappears. Replace the unfinished section of the practice file to see the shorter result.",
  },
  {
    section: "files",
    text: "The solution runs on its own. The optional project includes the practice answer and tests for one-sided logs, empty inputs and short lists with repeated names.",
  },
];
