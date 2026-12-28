"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/decode-a-stream-without-breaking-a-character/python/src/stream_decode')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'REPLY = "Votre remboursement de 12 \\u20ac est pr\\u00eat."', 'REPLY = "Votre remboursement de 12 EUR est pret."', 'data: a reply in plain letters')
add(S, 'REPLY = "Votre remboursement de 12 \\u20ac est pr\\u00eat."', 'REPLY = "Votre remboursement de 12 \\u20ac est pr\\u00e8t."', 'data: another accent on the e')
add(S, 'CUTS = [10, 27, 37]', 'CUTS = [10, 26, 36]', 'data: the cuts fall between characters')
add(S, 'CUTS = [10, 27, 37]', 'CUTS = [10, 28, 37]', 'data: the second cut falls after two bytes of the euro sign')
add(S, 'CUTS = [10, 27, 37]', 'CUTS = [27, 37]', 'data: one read fewer')
add(S, 'MARK = "\\ufffd"', 'MARK = "?"', 'data: a question mark is taken for the mark')

# ---- the reads
R = '    reads = []\n    start = 0\n    for cut in cuts + [len(data)]:\n        reads.append(data[start:cut])\n        start = cut\n    return reads\n'
add(S, R, R.replace('for cut in cuts + [len(data)]:', 'for cut in cuts:'), 'reads: the bytes after the last cut are lost')
add(S, R, R.replace('data[start:cut]', 'data[start:cut + 1]'), 'reads: a read has the first byte of the next one too')
add(S, R, R.replace('        start = cut\n', ''), 'reads: every read begins at the start')
add(S, R, R.replace('    start = 0\n', '    start = 1\n'), 'reads: the first byte is lost')
add(S, R, R.replace('for cut in cuts + [len(data)]:', 'for cut in [len(data)] + cuts:'), 'reads: the end of the bytes is taken for the first cut')
add(S, R, R.replace('    for cut in cuts + [len(data)]:\n', '    cuts.append(len(data))\n    for cut in cuts:\n'), 'reads: the list of cuts is changed')
add(S, R, R.replace('data[start:cut]', 'data[:cut]'), 'reads: every read has all the bytes before its cut')
add(S, R, R.replace('        start = cut\n', '        start = cut + 1\n'), 'reads: the byte after a cut is lost')

# ---- each read alone
A = '    texts = []\n    for read in reads:\n        texts.append(read.decode("utf-8", errors="replace"))\n    return texts\n'
add(S, A, A.replace('errors="replace"', 'errors="ignore"'), 'alone: bytes that cannot be read vanish without a mark')
add(S, A, A.replace('read.decode("utf-8", errors="replace")', 'read.decode("utf-8")'), 'alone: a read that ends inside a character is an error')
add(S, A, A.replace('read.decode("utf-8", errors="replace")', 'read.decode("latin-1", errors="replace")'), 'alone: every byte is read as a letter of another encoding')
add(S, A, A.replace('read.decode("utf-8", errors="replace")', 'read.decode("ascii", errors="replace")'), 'alone: every byte of a character of more than one byte is a mark')
add(S, A, A.replace('        texts.append(read.decode', '        texts = [read.decode').replace('errors="replace"))', 'errors="replace")]'), 'alone: only the last read is kept')
add(S, A, A.replace('errors="replace")', 'errors="backslashreplace")'), 'alone: a byte that cannot be read is written as its number')

# ---- in step
D = '    decoder = codecs.getincrementaldecoder("utf-8")()\n    texts = []\n    for read in reads:\n        texts.append(decoder.decode(read))\n    decoder.decode(b"", final=True)\n    return texts\n\n\ndef marks'
add(S, D, D.replace('        texts.append(decoder.decode(read))\n', '        texts.append(read.decode("utf-8", errors="replace"))\n'), 'in step: each read is decoded alone after all')
add(S, D, D.replace('    decoder.decode(b"", final=True)\n', ''), 'in step: the decoder is not told that the stream is over')
add(S, D, D.replace('    decoder.decode(b"", final=True)\n', '    decoder.decode(b"", final=False)\n'), 'in step: the last call does not say that it is the last')
add(S, D, D.replace('codecs.getincrementaldecoder("utf-8")()', 'codecs.getincrementaldecoder("utf-8")(errors="replace")'), 'in step: a stream that ends inside a character gets a mark and no error')
add(S, D, D.replace('codecs.getincrementaldecoder("utf-8")()', 'codecs.getincrementaldecoder("utf-8")(errors="ignore")'), 'in step: bytes that cannot be read vanish')
add(S, D, D.replace('    decoder = codecs.getincrementaldecoder("utf-8")()\n    texts = []\n    for read in reads:\n', '    texts = []\n    for read in reads:\n        decoder = codecs.getincrementaldecoder("utf-8")()\n').replace('    decoder.decode(b"", final=True)\n', ''),
    'in step: a new decoder for every read')
add(S, D, D.replace('decoder.decode(read))', 'decoder.decode(read, final=True))'), 'in step: every read is taken for the last')
add(S, D, D.replace('codecs.getincrementaldecoder("utf-8")()', 'codecs.getincrementaldecoder("latin-1")()'), 'in step: another encoding')
add(S, D, D.replace('    return texts\n\n\ndef marks', '    return ["".join(texts)]\n\n\ndef marks'), 'in step: one text for the whole stream')
add(S, D, D.replace('        texts.append(decoder.decode(read))\n', '        texts.append(decoder.decode(read))\n        decoder.reset()\n'), 'in step: the decoder forgets what it kept after every read')

# ---- the marks
add(S, '    return "".join(texts).count(MARK)\n', '    return texts.count(MARK)\n', 'marks: only a text that is a mark and nothing else counts')
add(S, '    return "".join(texts).count(MARK)\n', '    return len("".join(texts))\n', 'marks: every character counts as a mark')
add(S, '    return "".join(texts).count(MARK)\n', '    return int(MARK in "".join(texts))\n', 'marks: several marks count as one')
add(S, '    return "".join(texts).count(MARK)\n', '    return texts[-1].count(MARK)\n', 'marks: only the last text is looked at')

# ---- what the file prints
add(S, 'print(f"{len(REPLY)} characters, {len(data)} bytes, and {len(reads)} reads from the network")', 'print(f"{len(data)} characters, {len(data)} bytes, and {len(reads)} reads from the network")', 'output: the bytes are counted as the characters')
add(S, 'print(f"{len(REPLY)} characters, {len(data)} bytes, and {len(reads)} reads from the network")', 'print(f"{len(REPLY)} characters, {len(data)} bytes, and {len(CUTS)} reads from the network")', 'output: the cuts are counted as the reads')
add(S, '    print()\n', '', 'output: no empty line under the first')
add(S, '    for read, text in zip(reads, alone, strict=True):\n        print(f"  {read!r:<28}{ascii(text)}")', '    for read, text in zip(reads, alone, strict=True):\n        print(f"  {read!r:<26}{ascii(text)}")', 'output: a narrower column for the bytes as shipped')
add(S, '    for read, text in zip(reads, alone, strict=True):\n        print(f"  {read!r:<28}{ascii(text)}")', '    for read, text in zip(reads, in_step, strict=True):\n        print(f"  {read!r:<28}{ascii(text)}")', 'output: what the rule gives is printed as what shipped')
add(S, '    for read, text in zip(reads, in_step, strict=True):\n        print(f"  {read!r:<28}{ascii(text)}")', '    for read, text in zip(reads, in_step, strict=True):\n        print(f"  {read!r:<28}{text!r}")', 'output: the text of the rule is printed as it is, not as ASCII')
add(S, '    for read, text in zip(reads, in_step, strict=True):\n        print(f"  {read!r:<28}{ascii(text)}")', '    for read, text in zip(reads, in_step, strict=True):\n        print(f"  {read:<28}{ascii(text)}")', 'output: the bytes are printed without their conversion')
add(S, 'print(f"  {marks(alone)} marks for bytes that could not be read")', 'print(f"  {len(alone)} marks for bytes that could not be read")', 'output: the reads are counted as the marks')
add(S, "and the text is the reply: {''.join(in_step) == REPLY}", "and the text is the reply: {''.join(alone) == REPLY}", 'output: what shipped is compared with the reply')
add(S, 'print(f"  {marks(in_step)} marks, and the text', 'print(f"  {marks(alone)} marks, and the text', 'output: the marks as shipped are printed for the rule')
add(S, '        decoded_in_step(reads[:3])\n', '        decoded_in_step(reads[:1])\n', 'output: the stream stops after one read')
add(S, '        decoded_in_step(reads[:3])\n', '        decoded_in_step(reads)\n', 'output: the stream does not stop early')
add(S, 'UnicodeDecodeError, {error.reason}")', 'UnicodeDecodeError, {error.encoding}")', 'output: the encoding is printed as the reason')
add(S, '    reads = reads_of(data, CUTS)\n', '    reads = reads_of(data, [])\n', 'output: the reply comes in one read')
add(S, '    data = REPLY.encode("utf-8")\n    reads', '    data = REPLY.encode("utf-16")\n    reads', 'output: the reply is sent in another encoding')

# ---- the answer of the practice variation
P = 'practice_answer.py'
K = '    decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")\n    texts = []\n    for read in reads:\n        texts.append(decoder.decode(read))\n    texts.append(decoder.decode(b"", final=True))\n    return texts\n'
add(P, K, K.replace('(errors="replace")', '(errors="ignore")'), 'answer file: a bad byte vanishes without a mark')
add(P, K, K.replace('(errors="replace")', '()'), 'answer file: a bad byte is an error')
add(P, K, K.replace('    texts.append(decoder.decode(b"", final=True))\n', '    texts.append("")\n'), 'answer file: the decoder is not told that the stream is over')
add(P, K, K.replace('    texts.append(decoder.decode(b"", final=True))\n', '    texts.append(decoder.decode(b"", final=False))\n'), 'answer file: the last call does not say that it is the last')
add(P, K, K.replace('    texts.append(decoder.decode(b"", final=True))\n', '    texts[-1] += decoder.decode(b"", final=True)\n'), 'answer file: the end of the stream goes into the last text')
add(P, K, K.replace('    texts.append(decoder.decode(b"", final=True))\n', '    decoder.decode(b"", final=True)\n'), 'answer file: what the end of the stream adds is thrown away')
add(P, K, K.replace('        texts.append(decoder.decode(read))\n', '        texts.append(read.decode("utf-8", errors="replace"))\n'), 'answer file: each read is decoded alone')
add(P, K, K.replace('    decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")\n    texts = []\n    for read in reads:\n', '    texts = []\n    for read in reads:\n        decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")\n'), 'answer file: a new decoder for every read')
add(P, K, K.replace('    return texts\n', '    return ["".join(texts[:-1]), texts[-1]]\n'), 'answer file: one text for all reads')
add(P, K, K.replace('(errors="replace")', '(errors="backslashreplace")'), 'answer file: a bad byte is written as its number')
add(P, '    "cut": [b"re\\xc3", b"\\xa7u envoy\\xc3", b"\\xa9"],', '    "cut": [b"re\\xc3\\xa7u envoy\\xc3", b"\\xa9"],', 'answer file: one cut fewer in the first stream')
add(P, '    "bad byte": [b"re\\xc3\\xa7u \\xff", b"envoy\\xc3\\xa9"],', '    "bad byte": [b"re\\xc3\\xa7u \\xfe", b"envoy\\xc3\\xa9"],', 'answer file: another bad byte')
add(P, '    "ends early": [b"re\\xc3\\xa7u envoy\\xc3"],', '    "ends early": [b"re\\xc3\\xa7u envoy"],', 'answer file: the third stream ends between two characters')
add(P, '        parts.append(ascii(text))\n', '        parts.append(repr(text))\n', 'answer file: the texts are printed as they are, not as ASCII')
add(P, '    return ", ".join(parts)\n', '    return " ".join(parts)\n', 'answer file: the texts of a stream without commas')
add(P, '        print(f"  {name:<12}{shown(relayed(reads))}")', '        print(f"  {name:<11}{shown(relayed(reads))}")', 'answer file: a narrower column for the name')
add(P, 'print(f"{len(STREAMS)} streams; a byte that cannot be read becomes one mark, "', 'print(f"{len(STREAMS)} streams: a byte that cannot be read becomes one mark, "', 'answer file: a colon in the first line')

# ---- the practice file as shipped
ST = 'starter.py'
B = '    decoder = codecs.getincrementaldecoder("utf-8")()\n    texts = []\n    for read in reads:\n        texts.append(decoder.decode(read))\n    decoder.decode(b"", final=True)\n    return texts\n'
add(ST, B, B.replace('("utf-8")()', '("utf-8")(errors="replace")'), 'starter: as shipped a bad byte becomes a mark')
add(ST, B, B.replace('    decoder.decode(b"", final=True)\n', ''), 'starter: as shipped the decoder is not told that the stream is over')
add(ST, B, B.replace('        texts.append(decoder.decode(read))\n', '        texts.append(read.decode("utf-8", errors="replace"))\n'), 'starter: as shipped each read is decoded alone')
add(ST, 'with one mark where the byte was")\n        sys.exit(1)', 'with one mark where the byte was")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"the customer gets the rest of the reply, with one mark where the byte was")', '"the customer gets the rest of the reply")', 'starter: a shorter message')
add(ST, '    except UnicodeDecodeError:\n        print("NOT OK: relayed raised', '    except LookupError:\n        print("NOT OK: relayed raised', 'starter: the first check does not catch the error of the decoder')
add(ST, '    if "".join(got) != "re\\u00e7u \\ufffdenvoy\\u00e9":\n', '    if len("".join(got)) < 5:\n', 'starter: the second check lets a reply without a mark pass')
add(ST, '    got = relayed(STREAMS["cut"])\n    if MARK in "".join(got):\n', '    got = relayed(STREAMS["cut"])\n    if "".join(got).count(MARK) > 4:\n', 'starter: the third check lets four marks pass')
add(ST, '    if "".join(got) != "re\\u00e7u envoy\\ufffd":\n', '    if not "".join(got).startswith("re\\u00e7u envoy"):\n', 'starter: the fourth check lets a stream without its last mark pass')
add(ST, '    if got != ["re", "\\u00e7u envoy", "\\u00e9", ""]:\n', '    if "".join(got) != "re\\u00e7u envoy\\u00e9":\n', 'starter: the fifth check looks at the joined text alone')
add(ST, '    got = relayed(STREAMS["ends early"])\n', '    got = relayed(STREAMS["cut"])\n', 'starter: the fourth check asks about the wrong stream')
add(ST, 'MARK = "\\ufffd"', 'MARK = "?"', 'starter: a question mark is taken for the mark')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
