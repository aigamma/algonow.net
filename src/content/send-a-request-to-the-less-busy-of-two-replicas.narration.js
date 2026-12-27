// The spoken form of the two choices lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Send a request to the less busy of two replicas. Here is the setting. Orbit runs its model on several replicas, behind balancers that share one report of the loads. The report says how many requests each replica holds, and it is written again every few seconds. Every balancer sent every request to the replica that the report called the least busy. So until the next report, all of them sent everything to the same replica. It drowned, while the others stood idle. The action to practice is to send a request to the less busy of two replicas. The rule fits in three sentences. For each request, pick two replicas at random. Send it to the one of the two that the report calls the less busy. The first of the two wins a tie, and the report is used as it is. The input is small and lives inside the file. It is a report of four replicas, and a burst of eight requests that come in before the next report. By the report, replica one holds two requests, replica two holds none, replica three holds three, and replica four holds one. Running the solution file first prints the result as shipped. All eight requests go to replica two, and it ends with eight. Then the file prints the result with the rule, request by request: the two replicas that were drawn, and the one that gets the request. After the burst, replica one and replica two hold five each, and the busiest replica holds five. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: the report, the burst, a seed, the pick that shipped, the draw of two replicas, the rule, the burst both ways, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, the smallest with a key. The function walks over the names of the dictionary and gives the one whose count is the smallest. The first one wins a tie. Second, a generator with a seed. With the same seed it gives the same numbers again. Each number lies between zero and one, so the number times the length of a list, cut to a whole number, is a place in that list. Third, two results from one function. The function returns a pair, and the caller takes the pair apart into two names. Fourth, an empty list counts as false. That is how the draw sees that a replica is alone, and then it picks that replica twice. Fifth, the names of a dictionary in order, and a copy of a dictionary that can be changed alone. Sixth, the largest of the values of a dictionary, which is what the busiest replica holds. And last, a list times a number, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace the burst with the rule. The report does not change while the burst comes in. For the first request, replica two and replica one are drawn. The report gives them none and two, so the request goes to replica two. For the second, replica three and replica one are drawn, with three and two, and it goes to replica one. So it goes on. Replica two wins every time it is drawn, which is five times of eight. Replica three, with the most in the report, is drawn four times and gets nothing. Why these decisions? Two, and neither one nor all. One replica at random uses no report. All of them lets the report decide alone, and an old report then decides wrongly for every balancer at once. With two, the report still counts, and a replica gets no more than the requests that drew it. The pattern is worth keeping. A little chance keeps many deciders from agreeing on one mistake. It has limits. The rule does not make the report true. With two replicas the rule is what shipped, since both are always drawn. The draws can all fall on one replica. And a balancer that is alone has something better. It knows every send, so it can add its sends to the report and take the least busy of all.',
  },
  {
    section: 'visual',
    text:
      'The figure really sends the burst both ways in the browser, at a reading pace, about thirty seconds in all. It has two halves, and each half has a column of boxes for each of the four replicas. A gray box is a request of the report, and a box with a number is a request of the burst. The left half is as shipped. The eight requests stack on replica two, one after another, until its column holds eight. The right half is with the rule. For each request a bar marks the two replicas that were drawn, and the box goes on the less busy of the two. In the end a number stands over every column. With the rule the columns hold five, five, three, and one. Three lines give the results, and a last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, with the numbers of the seeded generator, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? That the report is as it was written. That as shipped every request goes to one replica. That the rule leaves the busiest replica with fewer requests. That no request is lost. That the same seed gives the same draws. That the first of two wins a tie. That the two replicas of a pair are different ones. And that a replica that is alone is picked twice. Run your copy and compare its output with the expected output, line for line. The failure case is a balancer that does what it was told with what it knows. The report was right when it was written. What went wrong is that every balancer asked the same old report the same question, and got the same answer until the next report. How was this checked? The measurement is a seeded run of eight replicas behind four balancers, with a report that is written every ten ticks. All of it is made up. With the least busy of all, a request waited about twenty ticks in the mean. With the less busy of two, it waited about two. A replica picked blindly at random gave under eight ticks, so the pick that shipped was worse than no report at all. With a report that is written every tick, the two ways are alike.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to pick a replica from a report. The first is what shipped: the least busy of all. Prefer it when the report is fresh, written again before many requests come in. Its cost is that every balancer picks the same replica until the next report. The second is this lesson: the less busy of two picked at random. Prefer it when several balancers share a report that is seconds old, and none of them sees what the others send. Its cost is that it leans on the old report all the same. The least busy replica of the report gets twice its share of the requests. The third is the least busy of all, with the sends of the balancer counted on top of the report. Prefer it when one balancer sends everything. It was the best of all in the measurement when it was alone. Its cost is that it is blind to what the other balancers send. Among sixteen balancers it waited six times as long as the less busy of two.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. A balancer knows one thing that the report does not: what it has sent since the report was written. As the practice file is written, the rule looks at the report alone. Change it so that a replica counts for what the report says, plus what this balancer has sent it since. The first of the two still wins a tie. And the comparison must change neither the report nor the count of the sends. The practice file has the report, the burst, the rule as shipped, a loop that counts the sends, and four checks at the bottom. As shipped it prints NOT OK and stops. The expected result: after the burst three replicas hold four requests each, and the busiest holds four. Look at the answer. One line changes: each side of the comparison is now a sum. The mistake to look for is to add the sends into the report. Then the report says something that nobody wrote, and the next comparison counts the sends twice.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own report and its own burst, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
