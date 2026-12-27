// The spoken form of the retry budget lesson, written for the ear.
// Authored by Claude Fable 5.2 in the main thread. Every number is spelled
// out, every result was produced by running the lesson files, and no line of
// code is read aloud: the narration explains what each construct does and why.

export const narration = [
  {
    section: 'brief',
    text:
      'Give retries a budget that failures use up. Here is the setting. Orbit has a gateway in front of its model backend. When a call fails, the gateway tries it again, up to three times in all. For one call that fails by chance, that is right. But when the backend goes down, every request is tried three times. The gateway sends three times the load to a backend that is already failing, and that load keeps it down. The action to practice is to give retries a budget that failures use up. The rule fits in three sentences. Keep a count of tokens. A call that fails takes one token away, and a call that is answered gives half a token back, up to a maximum. Send a retry only while the count is over half of the maximum. And count every call, first tries and retries alike. The input is small and lives inside the file. It is twenty requests in order, and a stand in for the backend, which is down for eight of them and fails once by chance for two. There are three tries at the most, and a budget of four tokens. Running the solution file first prints the result as shipped: thirty eight calls for twenty requests, and twenty four of them for the eight requests of the outage. Then it prints the result with the rule: twenty two calls, and nine of them in the outage. One request that failed by chance after the outage was not tried again. Then the file prints the word OK.',
  },
  {
    section: 'solution',
    text:
      'Read the file top to bottom: three numbers, the requests, a stand in for the backend, a function that settles the budget after a call, a function that says whether a retry may be sent, the gateway as it shipped, the gateway with the rule, a function that sums up a list of calls, and a demonstration. Here is its Python, construct by construct, in words rather than code. First, numbers with names. The most tries, the most tokens, and what an answered call gives back stand at the top, and are used by name. Second, two functions that keep a number in a range. One gives the smaller of two numbers, so the budget never goes over its maximum. The other gives the larger, so it never goes under zero. Third, a comparison as the result of a function. It is true or false. Fourth, a loop over a range with a break, which counts the tries and leaves when a call is answered. Fifth, a loop that runs until a break. The rule has three reasons to stop, so the loop runs until one of them holds. Sixth, the words or and not, which put the three reasons in one condition. Seventh, a tuple for each call: the request, the try, whether it was answered, and the budget after it. Eighth, a test for whether a request is in a list. And last, a function that prints, and assert with a message.',
  },
  {
    section: 'solution',
    text:
      'Now trace the budget through the outage. Before it, the budget is full, at four. The first call of the outage fails, and the budget is three. Three is over half, so a retry is sent. The retry fails too, and the budget is two. Two is half, and not over half, so no more retry is sent. The next request fails once, and the budget is one. The one after it takes the budget to zero, and there it stays until the outage is over. Then three answered calls bring it to one and a half. The next call fails by chance, and it is not tried again. Why these decisions? One budget for all requests, because a limit for each request cannot see that most calls are failing. A failed call costs twice what an answered call gives back. So the budget fills only while fewer than a third of the calls fail. Every call counts, because a retry that fails is as much a sign of trouble as a first try. And retries stop at half, and not at zero, so that the budget closes early. The pattern is worth keeping. A limit for each request cannot see what all requests see together. A count that they share can. A widely used library for remote calls documents this rule as retry throttling. It has limits. The budget comes back slowly. It does not make a backend well, it only stops the gateway from adding load. And each process of the gateway has a budget of its own.',
  },
  {
    section: 'visual',
    text:
      'The figure really runs the functions in the browser, at a reading pace, about thirty seconds in all. There are two rows of boxes, one box for each call, in the order in which the calls were made. A low box is a retry, and a red box is a call that fails. The upper row is the gateway as it shipped. In the outage, every request has three red boxes. The lower row is the gateway with the rule, and under it a bar shows the budget after each call. The bar is green while the budget is over half, and gray when it is not. In the outage the budget is at half after two calls, and from there each request has one box. After the outage the bars grow by half a token a call. A last line gives the practice variation. You can step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site header can slow it or stop it. Every result comes from the same functions in the browser, and is compared with the Python run.',
  },
  {
    section: 'evidence',
    text:
      'What does the file check before it prints OK? That as shipped every request of the outage is called three times. That with the rule one retry goes into the outage. That a call that fails by chance is still tried again. That the price is one retry that would have helped. That the budget stays in its range. And that a retry needs a budget over half, and not at half. Run your copy and compare its output with the expected output, line for line. The failure case looks like care. Every failed call gets a second and a third chance. But the calls that fail when a backend is down are not unlucky, and the retries are the load that keeps it down. How was this checked? The measurement is a seeded backend with a queue. For five minutes, about eighty requests a second come in. The backend serves one hundred calls a second, and thirty a second for half a minute. The gateway gives up on a call after a second, and the call stays in the queue. All of it is made up. As shipped, the backend did not get well again in the rest of the run. In the last minute the gateway sent two hundred forty three calls a second, and none was answered in time. With the rule it sent about one call for each request, the queue emptied, and the backend was well seventy four seconds after the slow half minute. In five minutes with no slow half minute, retries as shipped turned two hundred forty failures by chance into none, and the rule into one.',
  },
  {
    section: 'tradeoffs',
    text:
      'There are three ways to treat a call that fails. The first is what shipped: retry every failed call, up to three times. Prefer it when failures are rare and do not come together. Its cost showed in the measurement. A backend that was slow for half a minute got three times the calls, and answered none in time for the rest of the run. The second is no retry at all. Prefer it when the caller will try again anyway, or when a call must not be made twice. Its cost is that every failure by chance stays a failure: two hundred forty in five quiet minutes. The third is this lesson: a budget that failures use up. Prefer it when retries help in quiet times and must stop in an outage. Its cost is one more number to keep for each backend, and a budget that comes back slowly after an outage.',
  },
  {
    section: 'starter',
    text:
      'There is one optional practice variation, and it changes one behavior. The backend can now say that a request is refused. It is too long, or it has no text. Such a request is wrong in itself, and no retry will change that. As the practice file is written, a refusal counts like any failed call. It takes a token, and it may be tried again. So refused requests use the budget up, and then a call that fails by chance is not tried again. Change the function that makes the calls, so that a refused request is not tried again, and leaves the budget as it is. The practice file has twelve requests, four of them refused, the function as shipped, and three checks at the bottom. As shipped it prints NOT OK and stops. The expected result: eight of the eight requests that can be answered are answered, in fourteen calls. Look at the answer. Two lines change. The budget is settled only when the backend did not refuse, and the loop goes on only after a call that failed. The mistake to look for is to make half of the change. A refused request that is not tried again, but still takes a token, empties the budget as before.',
  },
  {
    section: 'files',
    text:
      'Everything you need is in one file. The solution holds its own twenty requests and a stand in for the backend, and runs by itself with a recent Python, with nothing to install. The practice file is just as self contained. If you want more, the optional project download adds the practice answer and the tests behind this page.',
  },
];
