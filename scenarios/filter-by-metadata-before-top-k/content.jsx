import CodeBlock from '../../src/components/CodeBlock.jsx';
import FilterViz from './visuals/FilterViz.jsx';
import solutionSource from './python/src/filtered_search/solution.py?raw';
import starterSource from './python/src/filtered_search/starter.py?raw';
import answerSource from './python/src/filtered_search/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit keeps the documents of every customer workspace in one shared index. A search may only return chunks
        from the workspace that asked. What shipped took the best 3 chunks of the whole index first and dropped the
        other workspaces afterwards. A workspace whose chunks ranked fourth and eighth got nothing back, and the
        assistant told that customer it had found no documents.
      </p>
      <p>
        <strong>The action to practice:</strong> filter a shared index by workspace before taking the top k. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Keep only the chunks whose workspace is the one that asked.</li>
        <li>Rank those by score, highest first, with equal scores ordered by id.</li>
        <li>Take the first k. The filter has to come before the cut, because the cut throws chunks away for good.</li>
      </ul>
      <p>
        <strong>Input.</strong> One query&apos;s score for each of ten chunks in three workspaces, inline, and{' '}
        <code>K = 3</code>. The ids start with the first letter of the workspace only to make the output easy to
        read.
      </p>
      <table>
        <thead><tr><th>workspace</th><th>chunks and scores</th></tr></thead>
        <tbody>
          <tr><td>acme</td><td>a1 0.66, a2 0.84, a3 0.45, a4 0.77</td></tr>
          <tr><td>globex</td><td>g1 0.88, g2 0.30, g3 0.91, g4 0.71</td></tr>
          <tr><td>initech</td><td>i1 0.52, i2 0.80</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. Some indexes cannot filter first: they return the best chunks of everything, and the
        filter has to run afterwards. The usual workaround is to fetch more than is needed. Write{' '}
        <code>overfetch_then_filter</code>: it takes the best <code>k * factor</code> chunks of the whole index,
        keeps the workspace&apos;s chunks, and returns at most <code>k</code> of them. The file below is the worked
        solution with a version of that function that still does what shipped and a check at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>top_k</code> can be asked for any number of chunks, so ask it for{' '}
        <code>k * factor</code>. Pass the result to <code>in_workspace</code>. Fetching more can find more than{' '}
        <code>k</code> chunks of the workspace, so cut the list back with a slice: <code>[:k]</code>.
      </p>
      <p>
        <strong>Expected result.</strong> For acme, twice as many fetched returns a2 a4, one short; three times as
        many returns a2 a4 a1. The smallest factor that matches filtering first for every workspace here is 3.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The last line reads from the inside out: fetch, filter, cut. A factor of 1 is exactly what shipped, and
          a factor large enough to fetch the whole index is exactly filtering first. In between, the factor is a
          guess. Here 2 is not enough and 3 is, but only because the chunks still missing happen to rank seventh
          and eighth. The tests build an index of sixty chunks where one workspace&apos;s only chunk ranks last:
          there the factor has to be 20, which fetches everything. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/filtered_search/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten chunks with their workspaces and scores, in_workspace (the filter), top_k (the ranking and the cut), filter_then_rank, rank_then_filter (what shipped), and a demonstration that prints the ranking, what each order returns for three workspaces, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/filtered_search/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data and functions with an overfetch_then_filter that still does what shipped and a check for it. Prints NOT OK until the function fetches k times the factor, filters, and keeps at most k.' },
    { path: 'python/src/filtered_search/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the ranking, the filter, and both orders on the lesson index against an independent selection of the best chunks, the rejected input, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/index.json', role: 'fixture', language: 'json',
      description: 'The ten chunks, k, the three workspaces, and the practice factors exactly as the lesson files use them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further indexes that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further index; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: for every workspace, filtering
        first returns as many chunks as it can, which is 3, or all of them when the workspace holds fewer, and
        what shipped returns fewer than that; and for initech, filtering first returns i2 and i1 where what shipped
        returns an empty list. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> A <code>k</code> below 1 raises a <code>ValueError</code>, and the
        demonstration prints the rejected call. A workspace with no chunks is not an error: both orders return an
        empty list.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> It returns one chunk of three for acme, two of three
        for globex, and none of two for initech: three chunks where eight were there to be returned. Neither order
        ever returns a chunk of another workspace, so this failure is silent: nothing leaks, results just go
        missing. And however many workspaces ask, what shipped hands out at most <code>k</code> chunks in all,
        because every search is cut from the same best three.
      </p>
      <p>
        <strong>How it was checked.</strong> Every result is compared with an independent ranking that picks the
        best remaining chunk <code>k</code> times. On three hundred seeded random indexes of five to thirty chunks
        in three workspaces, filtering first always returns every chunk it can, and what shipped is always the
        front of that list: never a wrong chunk, only too few. On three hundred more, with a <code>k</code> of 3,
        864 searches had something to find, and what shipped came back short in 781 of them and empty in 255.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: ten records and a constant, a filter, a ranking with a cut, the two orders
        of those steps, a helper that prints ids, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each chunk is a small record with three keys, and{' '}
          <code>chunk[&quot;workspace&quot;]</code> reads one of them.
        </li>
        <li>
          <strong>A filter loop.</strong> <code>in_workspace</code> starts an empty list, appends every chunk that
          passes the <code>if</code>, and returns the new list. The input keeps its order and its contents.
        </li>
        <li>
          <strong>Sorting by a key.</strong> <code>sorted</code> returns a new list ordered by what the{' '}
          <code>key</code> function returns for each item. The key here is a tuple: the score with a minus sign,
          so the highest comes first, and then the id, which settles equal scores. The result is the same
          whatever order the index happens to be in.
        </li>
        <li>
          <strong>A slice for the top k.</strong> <code>ranked[:k]</code> is the first <code>k</code> items, or
          all of them when there are fewer. It never raises for a short list.
        </li>
        <li>
          <strong>A guard.</strong> <code>k</code> below 1 raises a <code>ValueError</code> before sorting.
        </li>
        <li>
          <strong>The same two calls, in the other order.</strong> A nested call reads from the inside out.{' '}
          <code>top_k(in_workspace(chunks, workspace), k)</code> filters and then ranks.{' '}
          <code>in_workspace(top_k(chunks, k), workspace)</code> ranks and then filters. Nothing else differs
          between the fix and what shipped.
        </li>
        <li>
          <strong>Join, with a fallback.</strong> <code>&quot; &quot;.join(names)</code> glues the ids together
          with spaces. An empty string counts as false, so <code>or &quot;(none)&quot;</code> supplies the text
          for an empty result.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>enumerate(..., start=1)</code> numbers the ranks from 1. In an
          f-string, <code>:&lt;11</code> left-aligns a value in a column eleven characters wide, and{' '}
          <code>:&gt;4</code> right-aligns it in a column of four.
        </li>
      </ol>
      <p><strong>Trace both orders for acme.</strong> The two steps are the same; what each one is given differs:</p>
      <table>
        <thead><tr><th></th><th>what shipped: rank, then filter</th><th>this lesson: filter, then rank</th></tr></thead>
        <tbody>
          <tr><td>after the first step</td><td>g3, g1, a2: the best 3 of everything</td><td>a1, a2, a3, a4: every chunk of acme</td></tr>
          <tr><td>after the second step</td><td>a2: the one of those that is acme&apos;s</td><td>a2, a4, a1: the best 3 of those</td></tr>
          <tr><td>returned</td><td>1 of 3</td><td>3 of 3</td></tr>
        </tbody>
      </table>
      <p>
        For initech the first step of what shipped already holds none of its chunks, because they rank fourth and
        eighth, so the filter has nothing to keep.
      </p>
      <p>
        <strong>Why these decisions.</strong> The filter compares the whole workspace name with <code>==</code>,
        because a name that merely starts the same way is another customer. Equal scores are ordered by id so
        that two runs, or two replicas, return the same chunks. Both steps return new lists, so the index can be
        searched again for the next workspace.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When one step of a pipeline throws data away, the steps that
        decide what is eligible have to run before it. The same pattern puts a permission check before
        pagination, and deduplication before sampling. Our file scans every chunk and takes the scores as given. A production search computes the scores and may use an approximate index to avoid scanning everything. Check whether it can restrict the search to one workspace before choosing the top <code>k</code>. Even an exact search can return fewer than <code>k</code> results if the workspace itself has fewer than <code>k</code> chunks.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FilterViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ten chunks at a reading pace: a little under half a minute
          in all. On the left, the whole index is ranked for the query, each chunk sliding in with its
          workspace and a score bar that grows. First what shipped: an amber box grows down over the best 3 of
          everything, then red strikes sweep across the two chunks of another workspace, and the one chunk left
          flies to its slot on the right, one of three. Then the other order: the filter runs first, so a scan
          goes down the list and each chunk of another workspace fades as it passes, and the best 3 of what is
          left are outlined in green and fly to fill all three slots. A table then shows both orders for every
          workspace, with the empty result for initech in red. The last step states the practice variation.
          Step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Rank, then filter (what shipped)',
      preferWhen: 'The filter removes almost nothing, as in an index that holds one workspace, or a filter nearly every chunk passes. It needs nothing from the index beyond a plain search.',
      cost: 'A rare value starves. Here it returned one chunk of three for acme and nothing for initech, and across three workspaces it handed out three chunks where eight were available.',
    },
    {
      name: 'Filter, then rank (this lesson)',
      preferWhen: 'Every workspace has to get its own best k, however small its share of the index. It returns every chunk it can, and never one that belongs to someone else.',
      cost: 'The index has to apply the filter as part of its search. With an approximate index, a filter that passes very few chunks can make the search slower, or force a scan of the allowed chunks.',
    },
    {
      name: 'Fetch more, then filter (practice)',
      preferWhen: 'The index cannot filter first, and the filter passes a fair share of the chunks, so a modest factor usually finds enough.',
      cost: 'The factor is a guess. Here 2 was not enough and 3 was; a workspace with one chunk ranked last of sixty needs a factor of 20. And every search pays to fetch chunks it throws away.',
    },
  ],
};
