export const narration = [
  {
    section: "brief",
    text: "Your assistant says Oak resolved ninety tickets this week. You open the report. Oak is there. So is the number ninety. Even the word resolved appears. Listen to the three rows. Record one says Oak resolved thirty. Record two says Elm resolved ninety. Record three says Oak opened ninety. Which row would you cite for the original claim? None of them. Every piece appears somewhere. The relationship is wrong.",
  },
  {
    section: "visual",
    text: "Compare one claim at a time with its cited row. The first claim matches all three fields. On the second, ninety is the right count for the wrong project. On the third, Oak and ninety agree, but opening a ticket and resolving it are different events. The last claim says Elm resolved ninety. That statement appears in record two, yet the assistant cited a fourth record that does not exist.",
  },
  {
    section: "solution",
    text: "Keep each fact together in an ordered group called a tuple. Use a dictionary to look up one tuple by its record identifier. The function starts with an empty list of verdicts. For each claim, the loop unpacks the identifier, project, metric and amount. Look up the identifier with get. If it is missing, the result is none. Append unknown to the list. Otherwise compare all three remaining fields at once. Append supported for an exact match and mismatch for any difference. Return the list after the loop. Running the example prints supported, mismatch, mismatch and unknown, then checks those answers in order.",
  },
  {
    section: "evidence",
    text: "Change only the final citation to record two. That claim now passes. Changing a citation can change the result even when the entire sentence stays the same. All statements here use one week and one unit. For reports spanning several weeks, include the week in your comparison.",
  },
  {
    section: "tradeoffs",
    text: "Looking for each field separately can catch a new name. It would let the original error through. For many claims, an index from complete facts to source identifiers can make further investigation faster. The index needs updating whenever the evidence changes.",
  },
  {
    section: "starter",
    text: "For the practice variation, visit only the branch for an absent identifier. See whether the complete tuple occurs among the values of the dictionary. If so, append wrong citation. Otherwise keep unknown. This separates a repairable reference from a statement you still need to investigate. A different source never silently approves the citation you were given.",
  },
  {
    section: "files",
    text: "The optional project tests every combination of the two projects, the two metrics and the two amounts against each available source. The example begins with typed fields. Reading those fields correctly from ordinary language is a separate task.",
  },
];
