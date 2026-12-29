import CodeBlock from '../../src/components/CodeBlock.jsx';
import StreamDecodeViz from './visuals/StreamDecodeViz.jsx';
import solutionSource from './python/src/stream_decode/solution.py?raw';
import starterSource from './python/src/stream_decode/starter.py?raw';
import answerSource from './python/src/stream_decode/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import streamFixture from './python/fixtures/stream.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's gateway passes the reply of the model on to the browser while it
        arrives. What arrives is bytes, and a read from the network ends where
        it ends. The gateway that shipped turned each read into text on its own.
        A euro sign is three bytes and an e with a circumflex is two. When a
        read ended inside one of them, the customer saw marks for bytes that
        could not be read, where the sign had been. Replies in English were
        never touched, so nobody at Orbit saw it. In the measurement below, 479
        of 1,000 replies with accents arrived damaged.
      </p>
      <p>
        <strong>The action to practice:</strong> decode a stream without
        breaking a character. The rule fits in three sentences:
      </p>
      <ul>
        <li>One decoder serves the whole stream, not one read.</li>
        <li>It gives back the characters that are complete, and keeps the bytes of an unfinished one until the next read.</li>
        <li>When the stream is over the decoder is told so, and a stream that ended inside a character is an error that is seen.</li>
      </ul>
      <p>
        <strong>Input.</strong> One reply in French, "Your refund of 12 euros is
        ready", with a euro sign and an e with a circumflex: 37 characters in 40
        bytes. Three cuts make four reads. All of it is inline:
      </p>
      <table>
        <thead><tr><th>read</th><th>its bytes</th><th>where it ends</th></tr></thead>
        <tbody>
          <tr><td>1</td><td><code>b'Votre remb'</code></td><td>between two letters</td></tr>
          <tr><td>2</td><td><code>b'oursement de 12 \xe2'</code></td><td>after the first of three bytes of the euro sign</td></tr>
          <tr><td>3</td><td><code>b'\x82\xac est pr\xc3'</code></td><td>after the first of two bytes of the e</td></tr>
          <tr><td>4</td><td><code>b'\xaat.'</code></td><td>at the end of the reply</td></tr>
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
        Change one behavior. The worked example raises{' '}
        <code>UnicodeDecodeError</code> when a stream has a byte that is no
        UTF-8 at all, or ends inside a character. For a file that is loaded,
        that is right. For a reply that a customer is reading, it means that the
        rest of the reply is lost. Change <code>relayed</code> so that a byte
        that cannot be read becomes one mark and the rest arrives, while a
        character that is cut by a read still arrives whole.{' '}
        <code>relayed</code> gives one text for each read, as it arrives, and
        one more for the end of the stream: a mark when the stream ended inside
        a character, and an empty text otherwise. The file below has three
        streams, <code>relayed</code> as shipped, and five checks at the bottom;
        as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> <code>bad byte    're\xe7u \ufffd', 'envoy\xe9', ''</code>
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>errors="replace"</code> goes to the decoder when it is made, in
          the second pair of parentheses. The decoder still keeps the bytes of
          an unfinished character, and writes a mark only for bytes that can
          never become one. The last call returns what the end of the stream
          adds, so its result is kept as a text of its own, where the worked
          example threw it away. In the measurement, a byte that is no UTF-8
          was put between two characters of each of 3,000 replies. With the
          answer every reply arrived with one mark in that place. As the
          starter ships, all 3,000 were lost. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stream_decode/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own reply and three cuts. Runs alone.' },
    { path: 'python/src/stream_decode/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a byte that cannot be read becomes a mark.' },
    { path: 'python/src/stream_decode/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the reply of the lesson and on small streams made for one purpose each, and checks the practice variation with five wrong versions of it. The same functions on 3,000 seeded replies are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/stream.json', role: 'fixture', language: 'json', source: streamFixture,
      description: 'The reply and the cuts as the file defines them, and the streams of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        with the rule the text is the reply and has no mark; that as shipped it
        has five; that a euro sign is three bytes and an e with a circumflex
        two; that after the second read one byte waits and the euro sign comes
        with the third; that the reply arrives whole wherever one cut is put, at
        each of 39 places; and one example from the documentation of Python.
        Run your copy and compare its output with the expected output above;
        they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is to treat a read as a text. A read
        is a piece of a stream of bytes, and it can end after the first byte of
        a character. Decoded alone, that byte is a mark, and the bytes of the
        same character in the next read are marks too. The same code with
        errors that are raised loses the whole reply, and with errors ignored
        it drops the letter without a trace.
      </p>
      <p>
        <strong>What shipped, on the same reply.</strong> The four reads give
        five marks: one at the end of the second read, two at the start of the
        third and one at its end, and one at the start of the fourth. With the
        rule one byte waits after the second read and one after the third, and
        the text is the reply.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 3,000 seeded
        replies of 20 to 60 words, cut into reads of 4 to 32 bytes. A third of
        them are in plain letters, a third have words with accents and euro
        signs, and a third have words in characters of three or four bytes. The
        words are real, and the replies and the lengths of the reads are made
        up. As shipped, no plain reply was damaged, 479 of 1,000 with accents
        were, and 912 of 1,000 wide ones: 8,254 marks in all. With the rule all
        3,000 arrived as they were sent. Bytes waited after 3,347 of 38,108
        reads, exactly those that ended inside a character, and never more than
        three. Of 3,000 streams that were stopped at a seeded byte, 246 stopped
        inside a character, and the decoder raised for those 246 and for no
        other. With reads of 1 to 8 bytes, the size of a token, 913 and 998 of
        1,000 were damaged as shipped.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the reply and the cuts,{' '}
        <code>reads_of</code>, <code>decoded_alone</code>,{' '}
        <code>decoded_in_step</code>, <code>marks</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>"\u20ac"</code> and <code>"\u00ea"</code>.</strong> A
          character written as its number, so that the file is plain ASCII and
          looks the same in every editor.
        </li>
        <li>
          <strong><code>REPLY.encode("utf-8")</code></strong> makes bytes of a
          text. <code>len</code> counts characters in the one and bytes in the
          other: 37 and 40.
        </li>
        <li>
          <strong><code>data[start:cut]</code> and <code>cuts + [len(data)]</code>.</strong>{' '}
          A slice of bytes is bytes, and <code>+</code> makes a new list with
          one more item, so the caller's list is left as it was.
        </li>
        <li>
          <strong><code>read.decode("utf-8", errors="replace")</code></strong>{' '}
          makes a text of bytes, with the mark <code>"\ufffd"</code> for bytes
          that cannot be read.
        </li>
        <li>
          <strong><code>codecs.getincrementaldecoder("utf-8")()</code>.</strong>{' '}
          The first call looks up a kind of decoder, and the second pair of
          parentheses makes one decoder of that kind, with a memory of its own.
        </li>
        <li>
          <strong><code>decoder.decode(read)</code> and{' '}
          <code>decoder.decode(b"", final=True)</code>.</strong> The first gives
          the characters that are complete now. The second says that no bytes
          will follow.
        </li>
        <li>
          <strong><code>except UnicodeDecodeError as error</code></strong> gives
          the error a name, and <code>error.reason</code> is its reason in
          words.
        </li>
        <li>
          <strong><code>{'{read!r:<28}'}</code> and <code>ascii(text)</code>.</strong>{' '}
          <code>!r</code> prints a value the way Python would write it in code,
          and <code>ascii</code> does the same with every character outside
          ASCII as its number, so the output prints on any terminal.
        </li>
      </ol>
      <p><strong>Trace the four reads</strong> through both ways.</p>
      <table>
        <thead><tr><th>read</th><th>decoded alone</th><th>one decoder</th><th>bytes that wait</th></tr></thead>
        <tbody>
          <tr><td>1</td><td><code>'Votre remb'</code></td><td><code>'Votre remb'</code></td><td>0</td></tr>
          <tr><td>2</td><td><code>'oursement de 12 \ufffd'</code></td><td><code>'oursement de 12 '</code></td><td>1</td></tr>
          <tr><td>3</td><td><code>'\ufffd\ufffd est pr\ufffd'</code></td><td><code>'\u20ac est pr'</code></td><td>1</td></tr>
          <tr><td>4</td><td><code>'\ufffdt.'</code></td><td><code>'\xeat.'</code></td><td>0</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The decoder is made once for the
        stream, since its memory is the point: made anew for every read, it
        would forget the bytes that it kept. The worked example makes it
        strict, so a byte that is no UTF-8 and a stream that stops inside a
        character are errors and not marks. The last call with{' '}
        <code>final=True</code> is what turns a stream that was cut short into
        an error. Without it the last character would vanish and nobody would
        know. Never decode a read alone with errors ignored: the customer then
        loses letters with no mark to show for it.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Bytes that arrive in
        pieces are decoded by one object that lives as long as the stream. The
        limits: a decoder belongs to one stream, and two streams that share one
        would mix their bytes. It is told the encoding, and it cannot find out
        that the sender used another. It knows about characters and not about
        what a reader takes for one letter: an accent can be a character of its
        own that follows its letter, and an emoji can be several characters, so
        a text can still be cut between them. And a stream that is made of
        lines or events has a second cut to mind, since a read can end inside a
        line as well.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StreamDecodeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Forty cells stand for the forty bytes of the
          reply, each with its byte as two hexadecimal digits, and over them the
          characters, each over the bytes that spell it. Lines then show where
          the four reads end, bright where a read ends inside a character. The
          row of what shipped fills read by read, with a red box for every mark.
          The row of the rule fills read by read in green, and a bar shows each
          byte that waited for the next read. A line then shows a stream that
          stops after three reads, which the decoder reports as an error. Amber
          shows the practice variation. Three lines give the results. In
          motion, each byte drops into its cell as it comes, and each character
          with its last byte; the line where a read ends grows down from its
          top; the pieces of each read drop in one after another; a bar grows
          from its left; and rings close on the parts that make each point: the
          bytes of the euro sign and of the e, each character a cut falls
          inside, its marks as shipped, the byte that waits and then the
          character it completes, and in the practice variation the error and
          then the mark. Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Decode each read alone (what shipped)',
      preferWhen: 'Each read is known to be a whole message, because the sender frames them and the frames were put together as bytes first. Never for raw reads from a network.',
      cost: 'On the seeded replies 479 of 1,000 with accents and 912 of 1,000 wide ones reached the customer with marks in them.',
    },
    {
      name: 'One decoder for the whole stream (this lesson)',
      preferWhen: 'Bytes arrive in pieces of any size: a reply that is streamed, a file read in blocks, the output of another program.',
      cost: 'Up to three bytes wait for the next read. The decoder has a memory, so each stream needs its own, and the end of the stream has to be told to it.',
    },
    {
      name: 'Collect all the bytes, then decode once',
      preferWhen: 'Nothing is shown before the reply is complete: a batch job, or a small document that is parsed whole.',
      cost: 'The customer sees nothing until the end, which is what streaming was for, and the whole reply is held in memory.',
    },
  ],
};
