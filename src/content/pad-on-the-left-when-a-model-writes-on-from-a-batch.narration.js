// The spoken form of the left pad lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Pad on the left when a model writes on from a batch. Here is the setting. Orbit scores its fine tuned model during training. It gives the model the first words of held out answers, in batches, and compares what the model writes with what it should write. To make a batch, the shorter prompts are padded to the width of the longest. The pads went on the right, as they do in training. But the model writes on from the right end of a row, and there it found a pad, which it has never seen in that place. Every prompt but the longest of its batch got an empty answer, and the score said that the fine tune had failed. The action to practice is to pad on the left when a model writes on from a batch. The rule fits in three sentences. When the model is to write on from a batch of prompts, put the pads on the left. Then every row ends with the last token of its prompt. And a prompt must get in a batch what it gets alone, so check that it does. The input is small and lives inside the file. It is three prompts of two, one, and three tokens, and a small table that stands in for the model. Running the solution file first prints the batch as shipped, with the pads on the right. Two rows end with a pad and get nothing, and only the longest prompt gets its word. Then the file prints the batch with the pads on the left, and every prompt gets what it gets alone. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: the pad and end tokens, a limit, a table that stands in for the model, three prompts, the stand in itself, the padding, the writing, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, a list times a number, which repeats the list, and a plus sign between two lists, which gives a new list with the first one in front. That is the whole of padding: a list of pads before the row, or after it. Second, the last item of a list, which is asked for with an index of minus one. Third, a lookup with a fallback. The stand in looks up the last token of a row in its table, and gives the end token when the table does not have it. Fourth, a function handed to a function. The writing loop is given the model as a value, so the tests can hand it another model the same way. Fifth, a copy of a list, so that a row can grow while the batch stays as it was, and a break that leaves the loop at the end token. Sixth, an empty text counts as false, so the word nothing can stand in for an empty answer. And last, a width in a formatted string, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace the batch with the pads on each side. The first prompt has two tokens, refunds and take. With the pads on the right its row ends with a pad. With the pads on the left it ends with the word take. The second prompt is the single word exports. On the right side its row ends with two pads, and on the left side it ends with the word exports. The third prompt is the longest. It needs no pad, so it is the same on both sides. Why these decisions? The model adds its tokens at the right end of a row. So that end has to be the end of the prompt, and whatever fills a row has to go on the other side. What a prompt gets alone is the answer to compare with, because alone it needs no pad at all. The pattern is worth keeping. What a model reads last counts most, so add and remove at the other end. It has limits. This is for writing on from a prompt. In training the answer is in the row already, and pads on the right are fine there. A real model also needs to be told which tokens are pads, whichever side they are on. And the stand in is a small table, so the numbers say how many prompts are harmed, and not what a real model writes after a pad.',
  },
  {
    section: 'visual',
    text:
      'The figure really pads the batch and writes on from it in the browser, at a reading pace, about thirty seconds in all. First comes what each prompt gets when it is asked alone. Then the batch appears as rows of cells, one cell for each token. In the left half the pads are on the right, as shipped. Two rows end with a pad, and the word nothing stands after them in red. Only the third row gets its word. In the right half the pads are on the left. Every row ends with the last token of its prompt, and green cells are added, one for every row at a time, until each prompt has what it gets alone. A bar stands where the model writes on. Three lines give the results, and a last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? That the prompts are as they were. What each prompt gets alone. That as shipped only the longest prompt gets its answer. That with the pads on the left every prompt gets what it gets alone. Where the pads of each side stand. That a batch of one row needs no pad. And that the limit ends a row. Run your copy and compare its output with the expected output, line for line. The failure case looks like a bad model. Nothing crashes, every batch comes back, and the answers are short or empty. The same model, asked one prompt at a time, answers well. That is the sign to look for: a score that depends on how the prompts were put into batches. How was this checked? The measurement is two hundred seeded prompts, and a stand in for the model that goes by the last two tokens of a row. All of it is made up. Asked alone, the stand in writes the held out words for forty four of the two hundred prompts. In batches of eight with the pads on the right, only fifty one prompts got what they get alone, and the score was fifteen. In batches of sixteen it was thirteen. With the pads on the left, every prompt got in a batch what it gets alone, at every batch size, and the score was forty four.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to make the batch. The first is what shipped: pads on the right. Prefer it when the rows are for training, where the answer is in the row and the labels of the pads are ignored. Its cost comes when the model writes on from the batch. Every row but the longest ends with a pad, and a score of forty four was reported as fifteen. The second is this lesson: pads on the left. Prefer it when the model is to write on from prompts of different lengths in one batch. Its cost is that the setting must differ between training and writing on. The third is to use no pad at all: one prompt at a time, or batches of prompts of one length. Prefer it when there are few prompts, or when they can be put in the order of their lengths first. Its cost is more steps. One prompt at a time took more than four times the steps of batches of eight.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. The model takes in only so many tokens of a prompt, and a prompt that is longer must be cut. As the practice file is written, a long prompt is cut at its end, and keeps its first tokens. But the model writes on from the end of a row. With the end cut off, it writes on from the middle of the prompt. Change the function so that a long prompt is cut at its start, and keeps its last tokens. A prompt that fits is not cut, and the list that the function is given is not changed. The practice file has three prompts, a context of two tokens, the function as shipped, and three checks at the bottom. As shipped it prints NOT OK and stops. The expected result: all three prompts get what the whole prompt gets alone. Look at the answer. It is one slice with a negative start, which counts from the end. A slice is a new list, so the prompt that was given stays whole.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own prompts and its own stand in for the model, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
