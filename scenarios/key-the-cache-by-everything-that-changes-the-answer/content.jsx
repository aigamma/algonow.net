import CodeBlock from '../../src/components/CodeBlock.jsx';
import CacheKeyViz from './visuals/CacheKeyViz.jsx';
import solutionSource from './python/src/cache_key/solution.py?raw';
import starterSource from './python/src/cache_key/starter.py?raw';
import answerSource from './python/src/cache_key/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import requestsFixture from './python/fixtures/requests.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's gateway keeps the answers of the model in a cache, under
        the prompt, so that a question that was asked before costs no
        second call. That was right while there was one customer, one
        model and one system prompt. Then a second customer came, a new
        model took a share of the traffic, the system prompt got a second
        version, and some requests asked for a shorter answer. The prompt
        was the same in all of them, so the cache gave each one the answer
        that was made for the first. Nothing failed. In the measurement
        below, 15,041 of 20,000 requests got an answer that was made for
        other settings.
      </p>
      <p>
        <strong>The action to practice:</strong> key the cache by
        everything that changes the answer. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>The key is made of every field that changes the answer, and of no other.</li>
        <li>The fields are written in one fixed form, so that the same request always gives the same key.</li>
        <li>A request that lacks one of the fields is refused, and not given a key with a hole in it.</li>
      </ul>
      <p>
        <strong>Input.</strong> Nine requests. Each has a tenant, a
        model, a version of the system prompt, params with a temperature
        and a limit of the answer, and a prompt. The first asks the prompt
        refund time? for acme, the model m1, the system prompt s1 and 200
        tokens. All of it is inline.
      </p>
      <table>
        <thead><tr><th>request</th><th>against the first, it changes</th></tr></thead>
        <tbody>
          <tr><td>2</td><td>nothing; its params are named in another order</td></tr>
          <tr><td>3, 4, 5, 6</td><td>the tenant, the model, the system prompt, the limit: one each</td></tr>
          <tr><td>7</td><td>the tenant and the prompt</td></tr>
          <tr><td>8, 9</td><td>what request 3 and request 5 changed</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed.
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. A request can ask the model to vary its
        answers: with a temperature above zero every call gives another
        answer, and that is what the caller wants. As shipped the cache
        keeps the first of them and gives it to everybody who asks the
        same. Change <code>cacheable</code> so that a request with a
        temperature above zero is answered by a call every time, and its
        answer is not kept. A request that names no temperature counts as
        zero. The file below has four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 2 from the cache, 5 calls of the model
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>request["params"].get("temperature", 0)</code> reads the
          temperature and gives 0 when none is named, where square
          brackets would stop the file. <code>== 0</code> is true for 0
          and for 0.0, since Python compares the numbers and not the way
          they are written. The cache asks <code>cacheable</code> before
          it looks a key up, so a request that may not be kept is a call
          that leaves nothing behind. On a seeded day on which 4,056 of
          20,000 requests asked for answers that vary, the practice file
          as shipped answered 1,932 of them from the cache, each with an
          answer that somebody else had already got. With the answer it
          was none of them, and the model was called 10,057 times where
          it had been called 8,125 times: one call more for each of those
          requests. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/cache_key/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own nine requests. Runs alone.' },
    { path: 'python/src/cache_key/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until cacheable keeps a request with a temperature above zero out of the cache.' },
    { path: 'python/src/cache_key/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on requests made for one purpose each, holds the key of the rule against the text it is made of and against a second way to make a key, and checks the practice variation with four wrong versions of it and three right ones written another way. The same functions on a seeded day of 20,000 requests are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The fields of the key, the nine requests as the file defines them, and the seven requests of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped seven requests come from the cache and six of them get
        an answer made for other settings, and that with the rule three
        come from the cache and each gets its own; that the first two
        requests, which have the same content in another order, give one
        key, and that another limit gives another; that a key has 64
        signs; that as shipped the request for the new model has the key
        of the first; that the third request gets the answer of acme as
        shipped, and the eighth gets its own with the rule; and that the
        input is as it was. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a cache that works. Its hit
        rate goes up, the bill goes down, and every answer is a real
        answer of the model, well formed and on the topic. It was only
        made for somebody else: under another policy, by another model,
        or cut at another length. No test of the cache finds that, since
        the cache gives back exactly what was put in.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> With the prompt
        as the key, 7 of the 9 requests are answered from the cache, and 6
        of them with the answer that was made for the first request: for
        another tenant twice, another system prompt twice, the other model
        once and another limit once. The model is called 2 times. With the
        rule 3 of 9 are answered from the cache, none with an answer made
        for other settings, and the model is called 6 times.
      </p>
      <p>
        <strong>How it was checked.</strong> On a seeded day of 20,000
        requests. They ask 2,357 different questions, some of them far
        more often than others; three tenants send them; in the second
        half of the day one request in ten goes to a new model; the
        system prompt changes once; and 15 in 100 ask for a short answer.
        The requests are made up. With the prompt as the key 17,643
        requests came from the cache, and 15,041 of them with an answer
        that was made for other settings: 11,345 for another tenant, 7,439
        for the other system prompt, 5,084 for the other limit and 994 for
        the other model. With the rule 12,986 came from the cache, and
        none with such an answer. A second way to make the key, without
        JSON and without a hash, served every request the same.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the fields and the nine requests,{' '}
        <code>by_prompt</code>, <code>by_all</code>, <code>made_for</code>,{' '}
        <code>serve</code>, <code>told</code>, <code>counted</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>for number, tenant, model, system, params, prompt in ROWS</code></strong>{' '}
          takes a row of six apart in the line of the loop, and{' '}
          <code>REQUESTS.append({'{...}'})</code> builds a dictionary from
          it. The requests are written as a table and used as records.
        </li>
        <li>
          <strong><code>kept[name] = request[name]</code></strong> in a
          loop over <code>FIELDS</code> copies the chosen fields. Square
          brackets stop the file with a <code>KeyError</code> when a field
          is not there, and here that is wanted.
        </li>
        <li>
          <strong><code>json.dumps(kept, sort_keys=True, separators=(",", ":"))</code></strong>{' '}
          writes a dictionary as one text. With <code>sort_keys</code> the
          names come in sorted order, also inside the params, and the
          separators leave the blanks out.
        </li>
        <li>
          <strong><code>text.encode("utf-8")</code></strong> turns a text
          into bytes, which is what a hash takes.
        </li>
        <li>
          <strong><code>hashlib.sha256(...).hexdigest()</code></strong>{' '}
          gives 64 letters and digits, whatever the length of the text.
        </li>
        <li>
          <strong><code>serve(REQUESTS, by_all)</code></strong> hands the
          function that makes the key over as a value. Inside,{' '}
          <code>key(request)</code> calls whichever one was given.
        </li>
        <li>
          <strong><code>if name in cache</code></strong> and{' '}
          <code>cache[name] = ...</code>: a dictionary is the whole cache.
        </li>
        <li>
          <strong><code>served.append((True, cache[name]))</code></strong>{' '}
          puts a pair into a list, and <code>cached, settings = pair</code>{' '}
          takes one apart.
        </li>
        <li>
          <strong><code>for request, (cached, settings) in zip(requests, served, strict=True)</code></strong>{' '}
          walks two lists side by side and takes the pair apart in the
          same line. With <code>strict</code>, lists of unequal length are
          refused.
        </li>
        <li>
          <strong><code>{"{request['id']:>2}"}</code></strong> inside an
          f-string reads a field of a dictionary and pads it to a width.
        </li>
      </ol>
      <p><strong>Trace the third request both ways.</strong> It asks the prompt of the first request, for the tenant bolt.</p>
      <table>
        <thead><tr><th></th><th>its key</th><th>in the cache</th><th>what it gets</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>refund time?</td><td>yes, since request 1</td><td>the answer made for acme m1 s1 200</td></tr>
          <tr><td>with the rule</td><td>the hash of its five fields, bolt among them</td><td>no</td><td>a call, made for bolt m1 s1 200</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A key is a claim that two
        requests have the same answer, so everything the answer depends
        on belongs in it, and nothing else. With the id of the request in
        the key, none of the 20,000 requests came from the cache. The
        names are sorted since two clients write the same params in
        another order, as the second request does; unsorted, that is a
        second call and no wrong answer. The hash gives a key of one
        length for a store outside the process; in a dictionary the text
        itself would do. A missing field is refused and not left empty,
        since a hole would let requests share a key that should not. And
        the rule has a price: the model was called 7,014 times where it
        had been called 2,357 times. The calls that were saved before
        were the wrong answers.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever changes
        the answer is part of the question. Emptying the cache at every
        deploy does not replace that: with the prompt as the key 12,359
        requests still got an answer made for other settings, since
        tenants differ all day and two models serve side by side during a
        rollout. Keeping an answer only for a hundredth of the day left
        6,529 such answers and cost 11,243 calls. The limits: the key
        knows only what the request carries. An answer that depends on
        the day, on documents that were looked up, or on who is asking
        needs those in the request, or must not be kept. A temperature of
        0 and one of 0.0 are written differently in the text, so they
        give two keys: a call more, and no wrong answer. A capital letter
        or a second blank in the prompt is another key too. And the
        requests of the measurement are made up.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CacheKeyViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each request has a line: its id, its
          prompt, and the settings that it asks for. In red, as shipped,
          the key is the prompt alone: the column shows a call, or the
          cache, and where the answer from the cache was made for other
          settings it names them, with a red box. A second column then
          says in which setting the answer was made for something else.
          Under the requests stands the text that the rule makes its key
          of. Then the rule, in green: three requests come from the
          cache, each with a green box. Amber shows the practice
          variation, requests whose answers are meant to vary. Three lines
          give the results. In motion, each request drops into its line,
          and so does each call. An answer from the cache glides down from
          the line whose answer was kept under its key: as shipped the
          first request with its prompt, with the rule the earlier request
          that asks the same in every field. Rings close on what each step
          points at: white on what a request asks for and on the calls of
          the model, red on the setting that an answer was made for instead
          and on how many such answers there are as shipped, green on the
          fields of the key and on what the rule answers from the cache, and
          amber on the practice variation. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The prompt as the key (what shipped)',
      preferWhen: 'There is one tenant, one model, one system prompt and one set of params, and none of them will ever change.',
      cost: 'On the seeded day 15,041 of 20,000 requests got an answer that was made for other settings, and nothing in the cache or in the logs showed it.',
    },
    {
      name: 'Every field that changes the answer in the key (this lesson)',
      preferWhen: 'Tenants, models, system prompts or params differ between requests: 12,986 of 20,000 requests came from the cache, and none with an answer made for other settings.',
      cost: 'The model was called 7,014 times where it had been called 2,357 times, and a field that is forgotten, or added to the requests later, is a wrong answer again.',
    },
    {
      name: 'Emptying the cache at every deploy',
      preferWhen: 'Only a deploy changes what an answer is, and all traffic moves to the new version at one moment.',
      cost: 'With the prompt as the key 12,359 requests still got an answer made for other settings, and with the tenant in the key as well 4,687, since two models served side by side and requests asked for two limits.',
    },
  ],
};
