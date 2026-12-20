# Retrieval over the AlgoNow atlas

Semantic search answers a concrete learner question: which cataloged algorithm
fits a problem described in ordinary language? It searches all committed atlas
entries, including aliases, heuristics, problem labels and taxonomy. These are
catalog records, not newly authored lessons. Existing local lookup, random picks,
prerendered pages and preserved narration remain available independently.

The atlas has an explicit "search by meaning" form. Opening the page, opening the
form and typing do not invoke retrieval. A submitted search uses the selected
category and tier. Service failure leaves local filtering available. Results link
to existing catalog pages and do not synthesize an answer.

## Direct lookup for published names

The site build writes a compact index of current atlas records for the search
function. An exact algorithm or alias match respects the category, topic and
tier filters and returns `catalog_exact` without requesting an embedding.
The response identifies the lookup method. Readers can still choose to
search by meaning with the same words. Requests with `mode=semantic` always
exercise the dense retrieval path. Use that path to check vector freshness.
A successful direct lookup says nothing about the active vector generation.

Netlify's function configuration requests a limit of 30 searches per minute
per IP and domain. It applies to both paths. Provider enforcement can lag
the threshold.

## Shared provider allowance

Public search and authenticated provenance retrieval share a second limit
across callers, credentials and production instances. The site admits at most
30 Voyage attempts in a minute, 180 in an hour and 720 in 24 hours. An
embedding and a rerank each need an admission. Exact lookups and reads from
Qdrant use none. The operator's catalog ingestion keeps its separate budget.

The counter uses the Mathlimit admission module in `netlify/retrieval/`.
It reads a private Netlify Blobs store with strong consistency and checks a
conditional write before each model request. Production uses a site store
and previews use deploy stores. Ten-second buckets may keep a request in
the rolling window for up to nine extra seconds. A failed request still
counts. If the counter cannot confirm a reservation, the call stops. If
only reranking is unavailable, the existing dense results remain usable.

`GET /api/agent-health` reads the counter without making a search. A 503
means the counter could not be checked. On a successful read,
`initialized: false` means no counter has been written yet. In the last
hour, `sustained` requires ten or more admissions across at least five
distinct clock minutes. `repeatedBlocks` requires at least three quota
blocks. `partial` flags any outstanding or incomplete usage report and
can clear when a pending response arrives. Public output excludes counts
and credentials.
These checks bound request frequency. Token usage and dollar cost vary by
call. The playback report at `/api/desk` does not measure retrieval spend.

## Architecture and provider choice

Qdrant is deployed as a separate Fly service with a persistent volume. Category,
topic, tier and problem payload filters map directly to the catalog's structure.
This follows the owner's Rust/Qdrant preference and existing Fly operating model.
No existing Pinecone or Supabase data is migrated. A separate service keeps this
catalog operationally independent of other conference exhibits.

Voyage `voyage-context-4` embeds each existing joined entry as one prechunked
document at 1024 dimensions. Queries use the same model and query input type.
Both call `/v1/contextualizedembeddings`, with automatic chunking disabled. The
response has document and chunk indices, which the client validates explicitly.
Qdrant returns up to 50 cosine candidates; `rerank-2.5` selects up to 12. When
reranking fails, bounded dense results carry an explicit ranking indicator.
These choices are implementation decisions, not a measured quality superiority
claim. Source: https://docs.voyageai.com/docs/contextualized-chunk-embeddings.

The Netlify search function has only a read-only Qdrant credential and the Voyage
credential. Neither credential reaches the browser. The write credential is held
by the operator and never installed in the search function. No signer, BLAKE3
operation, capture archive or provenance dependency is on ordinary search paths.

## Ingestion and continued development

`node scripts/embed-atlas.mjs` is a free dry run. It joins the existing authored
JSON, excludes the three non-entry registries, checks total coverage and unique
point IDs, and writes `build/atlas-records.json`. It authors no teaching content.

An authorized live run adds `--i-am-paying`. Explicit `--max-records` and
`--max-tokens` bounds can be raised for a reviewed larger run; they are operational
spend bounds, not limits on the catalog. Calls are sequential, at most 64 short
records and 28,000 UTF-8 text bytes per embedding request. Actual token usage and
all attempts are retained in `build/ingestion-*.json`. An ambiguous paid request
is not automatically retried. Successful vectors are cached before upsert.

Each full generation has a deterministic SHA-256 identifier and its own Qdrant
collection. Unchanged text vectors are reused from a retained generation or the
local embedding cache. Payloads include exact embedded text, full text SHA-256,
source-file path and hash, source commit, embedding model, and generation.
Every upsert receives an exact payload readback, followed by an exact total count.
Only then does one atomic alias update activate the complete generation. Removed
entries disappear from current search through the new generation; older
collections remain retained for review and rollback. A local exclusive lock
serializes this operator; it is not a distributed writer lock.

This permits ongoing corpus growth while an empirical campaign pins its specific
generation and preserves captures. Retention must be managed deliberately:
old campaign generations are not automatically deleted by ingestion.

## How much work needs a new vector?

After a production deploy, the [Netlify event handler](https://docs.netlify.com/build/functions/trigger-on-events/)
compares a manifest from the exact lookup build to the active Qdrant alias.
It uses only the site's existing read-only database access. It checks 128 IDs
per request, at most three requests at once, and stops on partial failure or
a generation switch. It never invokes Voyage or changes a point or alias.
The [deployment store](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)
keeps the date and counts for that deployment. GET /api/atlas-coverage reads
only this summary. A missing report returns 503. The endpoint cannot run a
comparison. The date is the check time. An alias change after that time
requires another check.

The inventory and the paid search share the index format and HTTP transport.
Only the search imports the provider client. The public report reader imports
a data validator and the deployment store. A bundle test checks that neither
monitor handler imports the paid client and that the public reader also
contains no database host or credential reference.

Run `node scripts/embed-atlas.mjs --verify-reuse` with the read-only settings
for the documented service to repeat the comparison. No paid flag, local cache
or write access is needed. A usable point matches the entry ID, SHA-256 of
the retained text, model and finite nonzero 1024-dimensional vector shape.
A different text hash means a revised entry. Missing and unusable points have
their own counts. This tests suitability for reuse, not semantic quality or
a rederivation of the numeric vector. The token planning allowance for each
entry uses the existing UTF-8 byte count plus 128. No invoice is inferred.

For an approved incremental run, pass both `--max-embeddings` and
`--max-new-tokens` with the reviewed counts alongside the full catalog limits.
These smaller ceilings cause the operator to repeat the comparison before
any collection write. Unusable vectors or an overrun stop the run. The paid
path also checks the remaining budget before each embedding request. Local
cache hits can reduce work. The production function has no writer credential.
Only the operator's protected environment should perform activation.

## Verification and release

September 7 implementation checks: full dry run covers 3,257 records; five new
retrieval checks cover corpus coverage, response ordering and dimensions, filters,
rerank fallback, and requests rejected before vendor calls. `npm run build` and
`npm run check` pass, including all 66 tests and existing page-size budgets.
Deployment and actual provider-call evidence are recorded separately when run.

Repeat ingestion was verified against the live generation: all 3,257 records
were read back, with zero vector writes and zero embedding tokens. Existing
generation records retain their original source commit and payload; unexpected
record drift fails closed rather than rewriting archived evidence.
