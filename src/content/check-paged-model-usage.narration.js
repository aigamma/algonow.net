export const narration = [
  {
    section: "brief",
    text: "A usage report shows twenty cents. Your separate receipt says fifty. The first two charges, twelve and eight cents, are both correct. The catch is the service only sends two charges at a time. In this example, an ordered list stands in for the service. There are two more charges, twenty two cents and eight cents. How many calls will it take to know you have finished?",
  },
  {
    section: "visual",
    text: "Start at offset zero. Read A and B, for a running total of twenty cents. Move two places and read C and D. Now you have fifty cents. The amounts agree, yet that second page is full. There could still be a fifth charge. Ask once more at offset four. The empty page settles the question.",
  },
  {
    section: "solution",
    text: "Keep the total in integer cents. Check that the page size is positive, because moving forward by zero would leave the loop stuck. Use a Python slice to read from the current offset up to, but excluding, the offset plus the page size. A loop unpacks each pair into a row identifier and a charge. Add the charge to the running total. A short page lets you break out of the loop. Otherwise, advance the offset and read again. When the loop ends, compare the sum with the separate receipt. A disagreement raises a value error. The example prints each offset, the final sum and a confirmation after checking the answer.",
  },
  {
    section: "evidence",
    text: "Try a page size of three. One full page and one short page are enough. The amount stays the same. Then change the receipt to twenty cents. That would have agreed with the first page, yet the complete read correctly raises an error.",
  },
  {
    section: "tradeoffs",
    text: "The short page rule depends on a promise from the service. Some providers send partial pages with a continuation token. For those, follow the token. You also need a stable view of the records. A moving list can shift an entry across a page boundary.",
  },
  {
    section: "starter",
    text: "For practice, replace D with another copy of B. The total still matches. Each of those rows costs eight cents. Make one empty set before you start reading. Check every row identifier against that set before adding its charge. On the first sighting, remember the identifier. On the second, raise a value error that says repeated row. The practice file checks for that message. Creating a fresh set on every page would miss this particular duplicate.",
  },
  {
    section: "files",
    text: "The optional download includes the practice answer. It also checks empty reports and positive page sizes that divide the number of charges exactly.",
  },
];
