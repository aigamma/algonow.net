export const narration = [
  {
    section: "brief",
    text: "Imagine an oral history search engine returns exactly the sentence you asked for. You press play. The speaker draws breath, and the clip ends. How can a correct quotation do that? Try a synthetic example. The sentence begins twelve seconds into an interview and ends at eighteen. Your player stops as soon as it reaches the end of a clip. The first link plays from six to twelve. It ends at the instant the sentence begins.",
  },
  {
    section: "visual",
    text: "Watch the same sentence stay in place as the player window moves. Six to twelve misses entirely. Nine to fifteen plays from twelve to fifteen, three seconds of a six second sentence. Twelve to eighteen covers it exactly. Eight to twenty gives you the whole thought with room on either side. Eighteen to twenty two misses again. At either boundary, merely touching the sentence gives you no time to hear it.",
  },
  {
    section: "solution",
    text: "In Python a tuple can hold the two timestamps together. Assigning that pair to two names unpacks it in order. First check that both intervals run forward. If either has zero or negative duration, raise a value error so you can investigate the timestamp. To find what the listener hears, take the later of the two starts. Take the earlier of the two ends. Subtract. Zero or less means a miss. A difference equal to the length of the sentence means the whole sentence plays. The remaining possibility is a partial match. The example makes an empty list. A loop appends one verdict for each clip, then an assertion checks the order of the five labels.",
  },
  {
    section: "evidence",
    text: "Move the first window forward one second and it catches the first second of speech. Keep extending the end until the clip covers the whole sentence. The quotation in the search result never changed. That is why the words and their location need separate checks.",
  },
  {
    section: "tradeoffs",
    text: "A start time alone cannot tell you if the last word survives. Checking both ends still assumes one recording and one reliable clock. If the transcript and the player link share the same offset, the arithmetic may pass. Listening to the audio can catch that.",
  },
  {
    section: "starter",
    text: "Try adding one second of context before the first word. Leave the misses and partial clips alone. Of the two complete windows, the exact one starts too late for that extra context. Label it no lead in. The wider clip still passes. Make the change inside the branch that already knows the whole cue is present.",
  },
  {
    section: "files",
    text: "The optional project includes a second way of testing the arithmetic. It counts individual seconds shared by small time windows and compares those counts with the function. You can run the short solution without downloading the project.",
  },
];
