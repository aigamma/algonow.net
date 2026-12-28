// The spoken form of the planned looks lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Plan the looks before the first look. Here is the setting. Orbit compares a new prompt with the one in use, on tickets that are graded as they come in. The team looked at the result after every fifty tickets. They stopped at the first look at which the two prompts were further apart than one point nine six, which is the bound for one look. That was the third look, and the new prompt shipped. After five hundred tickets nothing was left of the difference. The action to practice is to plan the looks before the first look. The rule fits in three sentences. Decide before the first look how many looks there will be. Share the one chance of a false alarm among them, which gives every look a higher bound. And when no look is beyond its bound, the evaluation runs to its end, and no prompt is called better. The input is small and lives inside the file. It is ten looks at one evaluation. Each look has the tickets so far, how many of them only the first prompt got right, and how many only the second prompt got right. Running the solution file first prints what shipped. The bound is one point nine six, and the third look, after one hundred fifty tickets, is beyond it, so the new prompt ships. Then the file prints the rule. Ten looks share one chance of a false alarm in twenty, which gives each look a bound of two point eight one. No look is beyond it. The last look, after five hundred tickets, is at zero point four one, and no prompt is called better. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: the looks, a function that says how far apart the prompts are, a function for the bound, a function that finds the first look beyond a bound, two small functions for the lines of the output, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, a triple taken apart in the line of a loop, beside a place that is counted from one. Second, the normal curve from the statistics module of the standard library. It can be asked for the value that a number of that curve stays under with a given chance. Third, the function abs, which gives a distance without its sign. So a look at which the old prompt is far ahead ends the evaluation as well. Fourth, a return inside a loop, and None. The function ends at the first look that fits. When the loop ends without one, None comes back, and the caller asks whether the result is None. Fifth, three values as one result, taken apart by the caller. Sixth, an index of minus one, which is the last item of a list. And last, a number printed with two decimals, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace the looks against both bounds. At the first look the prompts are one point one five apart, and at the second a little under one point nine. Both are under the bound for one look, and the evaluation goes on. At the third look they are two point one two apart. As shipped, that ends the evaluation, and the new prompt ships. The seven other looks are never taken. With the rule the bound is two point eight one, so the third look is under it, and the evaluation goes on. The distance comes down look by look, and at the tenth look it is zero point four one. Why these decisions? The distance counts only the tickets that one prompt got right and the other did not, because the others say nothing about which is better. The chance is shared by dividing it by the number of looks. That holds whatever the looks have in common, and it is simple enough to do before the first look. The pattern is worth keeping. A chance of a false alarm is spent once, however often you look. It has limits. The higher bound finds less. Equal shares spend less than they have. And the rule cannot be applied afterwards, because a team that has looked already has spent its chance.',
  },
  {
    section: 'visual',
    text:
      'The figure really computes in the browser, at a reading pace, about thirty seconds in all. A red line stands at the bound for one look. Three squares come in, one for each look, as high as the prompts are apart. The third square is above the red line. As shipped the evaluation ends there, and the square turns red. Then a green line appears higher up, at the bound that ten looks share. The seven other squares come in, and none reaches the green line. They come down, and the last one is close to the line of nothing. Amber marks show the bounds of the practice variation, which go down from look to look. Three lines give the results, and a last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? The bound for one look and for ten. That as shipped the third look ends the evaluation. That with the rule no look is beyond the bound. How far apart the prompts are at the last look. And that more looks give a higher bound. Run your copy and compare its output with the expected output, line for line. The failure case is a look that is counted as the only one. Each look alone keeps its promise: of two equal prompts, one look in twenty is beyond the bound. Ten looks are ten tries at it, and the evaluation ends at the first try that succeeds. How was this checked? The measurement is two thousand seeded evaluations of five hundred tickets, and all of it is made up. With two equally good prompts, stopping at the first look beyond the bound called a winner in ninety three evaluations with one look. With ten looks it was three hundred sixty six, which is nearly one in five. With the shared bound it was forty nine. The rule has a price. When the new prompt was better by five points, one look at the end found it in eight hundred sixty two evaluations, and the shared bound in four hundred forty four. And it has a gain. When the new prompt was better by ten points, the evaluations with the shared bound used three hundred tickets on average, where one look at the end uses five hundred.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to look at a running comparison. The first is what shipped: stop at the first look beyond the bound for one look. It is never right for a decision, because that bound is made for one look and for no more. Its cost is that two equally good prompts are told apart far too often. The second is this lesson: plan the looks and share the chance. Prefer it when tickets are slow or costly to grade, and a large difference should end the evaluation early. Its cost is a higher bound at every look, so that a small difference is found about half as often. The third is one look at the end. Prefer it when the tickets are graded anyway and the difference that matters is small, because then the whole chance goes to the look with the most tickets. Its cost is that nothing ends early.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. The looks need not share the chance of a false alarm in equal parts. An early look has few tickets, so little is lost by giving it a small share, and the last look can have the largest. As the practice file is written, every look gets the same share, and no look of its evaluation is beyond its bound. Change the function so that the share of a look is in proportion to its number. Of ten looks, the first gets one part in fifty five, and the last gets ten parts. The practice file has another evaluation, the bounds as shipped, and four checks at the bottom. As shipped it prints NOT OK and stops. The expected result is that the tenth look is beyond its bound. Look at the answer. The numbers from one to ten add up to fifty five, so the shares together are the whole chance. The bounds go down from look to look, and the last one is lower than the bound of equal shares.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own ten looks, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
