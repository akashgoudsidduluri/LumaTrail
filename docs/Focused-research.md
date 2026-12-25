# Focused research in LumaTrail 0.4.0

Use the full Chrome extension with a tool-capable model, a separate profile, public data and **Ask** enabled. Open [Python’s pathlib reference](https://docs.python.org/3/library/pathlib.html) and try the following prompt.

> Use a focused read to explain how pure paths differ from concrete paths. Cite the supporting passage and save a short Markdown report. Tell me if the evidence is incomplete.

Check the file preview and compare the answer with the page. The separate local Reader still searches without a model. It does not produce agent reports.

## Decision

Keep a single agent in charge of the task. The model can choose a site, change search terms, inspect another part of the page or stop. Put excerpt selection and reference checks inside the extension so those checks apply to every provider. This avoids a second model request for ranking and a separate database of browsing content. The tradeoff is lexical matching. A model may need to rephrase a query to find synonyms.

| Approach considered | Benefit | Constraint |
| --- | --- | --- |
| Give the model a larger page dump | More surrounding text | Greater disclosure and cost. The existing result cap is 8,000 characters. |
| Persistent semantic index | Can recall similar material later | Requires retention, deletion, scope isolation and an embedding model. |
| Bounded local ranking during the run | Can surface a late passage while retaining the existing browser permissions | Can miss paraphrases, images, off-page facts and context. |

The earlier [public tests](Live-check.md) showed that a fluent summary can still omit the decisive fact. The paths example needs a claim about filesystem I/O. A source excerpt makes that claim easier to check.

## Request flow

```mermaid
flowchart TD
  A[User question and shared tabs] --> B[Agent chooses a page and focus terms]
  B --> C[Browser captures accessible text and masks known secrets]
  C --> D[Extension ranks passages locally]
  D --> E{Relevant evidence?}
  E -->|Missing| F[Change terms, check a primary source or stop partial]
  F -->|Continue| B
  E -->|Candidate passages| G[Model receives bounded excerpts as untrusted data]
  G --> H[Model cites a passage in its answer or report]
  H --> I{Citation belongs to this run?}
  I -->|No| F
  I -->|Yes| J[Extension adds the source excerpts]
  J --> K[Answer in chat]
  J --> L[Existing file approval and Chrome download]
  L --> M{Download completed?}
  M -->|No| N[Report incomplete]
  M -->|Yes| O[Return the save receipt]
```

1. The model may add `focus` to `read`. The [agent](../browser/src/agent/loop.ts) handles that parameter. The [browser layer](../browser/src/browser-control/core/tools/observe.ts) still runs a normal read with the same scope and permission checks. The layer reports the containing document origin, tab and partial-capture state from that observation.
2. The [ranker](../browser/src/agent/evidence.ts) uses up to 12 distinct terms, phrase matches and co-occurrence within sentences. It searches 60,000 characters by default, bounded by the existing 200,000-character read limit. It favors nearby word and sentence boundaries and keeps up to four excerpts per read. The agent can use the reported continuation offset or change its terms.
3. Each excerpt gets a run-local handle. The model sees the handle outside a quoted, untrusted page block. The focused tool result drops the full read before it enters the agent journal. At most 64 handles are registered per loop. Multiple tabs can supply passages.
4. Use the returned tokens in `done.summary` or `save_file.content` for Markdown and plain text. The extension resolves tokens, numbers distinct references in order and appends up to 12 quoted excerpts. A repeated token produces one excerpt. Unknown or expired handles are refused. A focused task needs evidence to finish successfully unless a cited file already completed. After a restart, repeat the focused read to obtain fresh handles.
5. File rendering happens before the existing file checks, preview and save. A failed or discarded save blocks a subsequent success claim until a save succeeds. A focused excerpt cannot clear an outstanding page action. A read of another tab cannot verify that action either.

## Boundaries

- A valid handle proves the excerpt was returned in this loop. It cannot prove the claim follows, that the document is correct or that the source is current. A model can still write unsupported prose. Ordinary reads and arbitrary URLs do not receive citation validation.
- Source entries use the top-level origin, transient tab number and a character offset in rendered, masked text. This avoids automatically copying URL paths and query strings into reports. It cannot identify a specific frame, reopen a document or reproduce a page after its text changes. Selected text can contain URLs, private values or page instructions. Excerpts normalize whitespace and neutralize boundary markers and code delimiters.
- A focused result limits this tool’s output. Browser state, other reads, earlier messages and screenshots can share additional content with the chosen provider. Selected excerpts may persist in chat history, exports and downloaded files. The agent has broad Chrome permissions and lacks an encrypted credential vault. Do not enter credentials.
- The feature is an option the model can choose. No keyword rule forces all conversations through research. An unavailable source is a reason to qualify an answer.

## Verification

- Type checking, lint and both builds passed. The unit suite recorded 972 passes and six skips. All 18 selected Chrome scenarios passed. The broader extension checks covered the panel, permissions, provider settings, downloads and restart handling. Three standalone benchmark tests also passed.
- In the [long-page fixture](../browser/fixtures/pages/focused-read.html), the selected excerpt began at text offset 17,696. The focused tool response excluded hidden text, an unrelated marker and the test query string. The test uses a real Chrome capture and a scripted query.
- The [agent tests](../browser/src/agent/__tests__/completion.test.ts) exercise the model tool schema, refusal paths, tab-specific verification and the final content reaching the save handler. [Evidence tests](../browser/src/agent/__tests__/evidence.test.ts) cover multiple sources, duplicate and expired handles, page markers and ranking. Multi-source merging was tested with synthetic pages.
- A separate public check used the production extension and Python’s pathlib reference. The tester opened the page and approved the save. A temporary local adapter chose the read and save tools, limited the task to this site and inserted the handle for the model’s selection. Qwen3 0.6B supplied keywords, chose one of four excerpts and wrote the sentence. Neither the adapter nor the weights ship in the extension.
- Early attempts used a stale extension worker, then a test adapter that could not parse multiline results. After reloading the extension and correcting the adapter, a fixed character window still cut off the I/O distinction. The final ranking prioritized the complete definition. Chrome saved a 601-byte Markdown file. Reading the file back confirmed that both the sentence and the excerpt included the distinction. This single assisted run does not establish autonomous research accuracy.
