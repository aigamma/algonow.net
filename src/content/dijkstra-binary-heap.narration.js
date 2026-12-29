// The spoken lesson for puzzle seven, written for the ear.

export const narration = [
  {
    section: 'puzzle',
    text:
      'Puzzle seven: Dijkstra’s algorithm, paired with a binary heap priority queue, for shortest paths from a single source. Here is the puzzle. You are given a directed graph whose edges carry weights, and all of those weights are zero or greater. You are given one starting vertex. Your task is to return the shortest total distance from that start to every vertex you can reach. The constraint is the one assumption that matters: no edge may have a negative weight. That assumption is not a technicality. It is the thing that licenses the entire method, and if you drop it the algorithm can return a wrong number and tell you nothing is amiss.',
  },
  {
    section: 'origins',
    text:
      'Edsger Dijkstra designed this in nineteen fifty six, in roughly twenty minutes, sitting at a cafe terrace in Amsterdam while out shopping with his fiancee. He said later that one of the reasons it turned out so simple was that he designed it without pencil and paper, which forced him to avoid anything avoidable. He published it three years later in a paper of about three pages. And here is the detail that makes this unit worth its time: the published version has no priority queue at all. Each round it scans every unsettled vertex to find the nearest one, which costs work proportional to the number of vertices squared. The heap came later. The algorithm did not change. Only the container did, and that is the entire difference between a classroom example and something that routes a continent.',
  },
  {
    section: 'pair',
    text:
      'The control structure owns the proof. Settle the nearest unsettled vertex, and its distance is final forever. Why? Follow any competing route to its first unsettled vertex. The route has already cost at least the smallest tentative distance in the queue, because we checked the edge into that vertex when we settled its predecessor. No remaining edge can reduce that cost. Distance only accumulates. So the nearest unsettled vertex cannot be improved by anything you have not looked at yet. That single sentence is the algorithm. Everything else is bookkeeping. The heuristic, the guiding rule, answers exactly one question quickly: which unsettled vertex is nearest right now? A binary heap answers in time proportional to the logarithm of the number of vertices instead of scanning all of them, which drops the total from vertices squared down to edges times that logarithm. Notice what the heap does not do. It does not change a single distance. It never affects the answer. It only changes the price.',
  },
  {
    section: 'picture',
    text:
      'Picture pouring water into a physical model of a road network, at one town, with water flowing down every road at the same speed. The moment water arrives at a town, the route it arrived by is the shortest route to that town, and you need no argument to believe it, because the water tried every path simultaneously and this one got there first. Dijkstra’s method is that flood, performed one town at a time. And the priority queue is nothing more than the clipboard that tells you which town the water is about to reach next, so that you do not have to walk the entire map checking every town to find out.',
  },
  {
    section: 'run',
    text:
      'Here is the loop. First, seed it: distance zero at the source, distance unknown everywhere else, and push the source onto the heap. Second, pop the smallest key from the heap. If that vertex has already been settled, or the key you popped is stale because a better one was pushed later, throw it away and pop again. Third, settle the vertex. Its distance is now final and will never be revised, which is precisely the claim that non negative weights buy you. Fourth, relax each of its outgoing edges: if travelling through this vertex reaches a neighbour more cheaply than any route found so far, record the shorter distance and push that neighbour onto the heap under its new key. Fifth, repeat until the heap is empty. Any vertex that was never pushed was never reachable. One implementation note worth carrying: this version uses lazy deletion. Rather than reaching into the heap to decrease a key in place, it simply pushes the improved key and ignores the stale one when it surfaces. That is why the heap can hold more entries than there are vertices, and why the loop checks whether the popped key is out of date.',
  },
  {
    section: 'signals',
    text:
      'Three signals tell you this is the right pair. Every edge weight is zero or greater, so a settled vertex can never be improved later. You want distances from one source to many destinations, rather than between one specific pair, which is what makes settling everything worthwhile. And the graph is sparse, meaning it has far fewer edges than the square of its vertex count, which is where the heap earns its keep. Road networks, dependency graphs, and social graphs are all sparse. The baseline is the nineteen fifty nine scan, and it is not a straw man: it can win on dense graphs.',
  },
  {
    section: 'tradeoffs',
    text:
      'The proof depends on which vertex you settle next. Whether a scan or a heap found it makes no difference to the distances, provided all the weights are nonnegative. One negative edge can make a settled distance obsolete. In the example here the algorithm returns a wrong number without raising an error.',
  },
  {
    section: 'tradeoffs',
    text:
      'Here are the measured numbers, on one shared graph: nine hundred vertices arranged in a grid, three thousand four hundred eighty weighted edges, computing all distances from vertex zero. For the heap and the scan we count queue operations or vertex inspections, plus edges examined. Bellman Ford counts attempted relaxations. These counters illustrate where the work goes. They do not measure elapsed time. The heap implementation counted five thousand six hundred eighty seven operations, against eight hundred fourteen thousand three hundred eighty for the scan, a ratio of about one hundred forty three to one. Both returned the same distances as Bellman Ford, which tried seventeen thousand four hundred relaxations. Breadth first search popped nine hundred vertices. Its counter omits the edges it examined, and its distances are wrong here because it counts hops.',
  },
  {
    section: 'tradeoffs',
    text:
      'Now the part that stops this from being a simple ranking. On a dense graph of two hundred fifty vertices, where nearly every pair is connected, the same comparison narrows to sixty three thousand four hundred ninety seven for the heap against one hundred twenty five thousand for the scan. Now the ratio is only about two to one. Both versions spend much of their time looking at the same edges. Each heap operation can involve several comparisons, so on a dense graph it is worth timing the scan as well.',
  },
  {
    section: 'tradeoffs',
    text:
      'To see when breadth first search would give the right answer, imagine every edge takes one minute. Visiting towns in order of hop count also visits them in order of travel time. Let one road take an hour and those orders can disagree. One negative edge in the worked example shows why we kept Bellman Ford. It gives the correct distance of minus four to vertex three, where Dijkstra reports two. Look at the order in which the vertices settle. Vertex one settles at a cost of one, and the next edge puts vertex three at two. Only later does the route through vertex two bring the cost of reaching vertex one down to minus five. The algorithm never follows that last edge to vertex three again.',
  },
  {
    section: 'tradeoffs',
    text:
      'Floyd Warshall solves a larger problem. It computes distances between every pair of vertices. For the nine hundred vertex grid, that means a matrix of eight hundred ten thousand entries and about seven hundred twenty nine million checks in the usual three nested loops. We need just one row of that matrix. If the graph is dense and you need all the rows, Floyd Warshall is worth considering.',
  },
  {
    section: 'code',
    text:
      'The Python solution carries all four methods so the contest is reproducible rather than quoted. The heap version uses the heap q module, storing tuples of distance and vertex so ordering falls out of tuple comparison. A settled set plus a staleness check discards the duplicate entries lazy deletion creates. The scan version is the nineteen fifty nine formulation, kept honest rather than crippled. Bellman Ford relaxes every edge repeatedly and stops early when a full pass changes nothing. And breadth first search is there to be wrong in an instructive way. The self test checks five things: that the heap version agrees with both the scan and Bellman Ford across twelve random graphs, that every edge in the result satisfies the shortest path bound, that Dijkstra really is fooled by the negative edge instance while Bellman Ford is not, that breadth first search matches exactly when all weights are one, and finally that the published contest numbers come out in the order the page claims. The tests check the distances and the ordering of the work counters. Running the script gives you the counts.',
  },
];
