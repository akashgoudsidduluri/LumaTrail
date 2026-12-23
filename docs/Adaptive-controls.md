# Adaptive controls in LumaTrail

## Where judgment belongs

The model decides what the user means, which live control is relevant, what evidence is missing and whether a different interaction could work. Chrome supplies facts and the extension limits what may run. A model's confidence cannot grant access, override a denial or make a stale control safe.

```mermaid
flowchart TD
    U[User goal and shared tabs] --> O[Observe page structure and state]
    O --> M[Model proposes the next tool and target]
    M --> G{Scope, permissions and live target valid?}
    G -- Missing evidence --> O
    G -- Needs consent --> A[Ask or hand over]
    A -- Approved --> V[Revalidate target]
    A -- Declined --> H[Stop this action]
    G -- Allowed --> V
    V -- Changed --> O
    V -- Same --> X[Execute through Chrome]
    X --> R{Observed effect}
    R -- Uncertain delivery --> L[Lock further changes and inspect]
    R -- Unmet or unexpected --> O
    R -- Goal verified --> D[Report evidence]
    R -- More steps --> M
    L --> P[Report partial completion]
```

This diagram summarizes intended decisions. Some judgments, such as whether a read proves the user's goal, still rely on the model. A fresh snapshot is evidence of visible state. A completed transaction requires a separate receipt.

## How a page becomes a decision

1. **Observe.** Chrome's debugger supplies accessibility roles, names, states and layout information. The inherited control layer tracks frames, tabs and live references. A reference like `a17` is an address for an observed node. Web text is untrusted and cannot issue permissions.
2. **Compare.** The model weighs the requested outcome against headings, labels, role, current value and nearby content. For a product search it should distinguish product and help fields even when their order changes. When labels are identical, inspect the surrounding region or ask the user. A visual model can request a screenshot only when that capability is enabled for the run. Images can contain sensitive data.
3. **Bind.** Validate the current target and permission before dispatch. A replacement node with the same name needs a new observation. An overlay covering a button or another control inside it can change the effect of a click. A changed target invalidates the old choice.
4. **Act and check.** A native range can expose min, max, orientation and step. A custom slider might be focusable without a numeric step. The model can try an appropriate bounded keyboard change and inspect the value. Never assume every slider implements the same key direction or step. For a search, the text in the field proves only what was entered. Inspect the results for the requested item.
5. **Recover.** Typed errors trigger different guidance for detached, ambiguous, obscured and non-editable controls. An unmet postcondition interrupts queued actions. When a tracked page action explicitly reports unknown dispatch, further mutations and file saves in that run are blocked. Reads can continue. A success claim is downgraded to partial. This covers a reported unknown result, not every crash between a request and a remote acknowledgement. Starting another run is not a safe retry mechanism.

The controls remain general-purpose. There is no product-specific selector in the execution code. Hard-coded field labels and expected outputs belong to test pages and their independent graders. A custom canvas, inaccessible cross-origin frame or unlabeled drag control can still require the user.

## Implementation map

| Concern | Code |
| --- | --- |
| Observation, range attributes and outline | [perception](../browser/src/browser-control/core/perception/) |
| Model instructions and tool choices | [prompt](../browser/src/agent/prompt.ts), [tool catalog](../browser/src/agent/tools.ts) |
| Error-specific hints and stop rules | [adapt](../browser/src/agent/adapt.ts), [loop](../browser/src/agent/loop.ts) |
| Model resolution and screenshot capability | [models](../browser/src/extension/models.ts), [run manager](../browser/src/extension/run-manager.ts) |
| Separate model-free path | [reader](../browser/src/reader/), [build definitions](../browser/wxt.config.ts) |
| Controlled Chrome scenarios | [mechanical tests](../browser/src/background/scenarios/lumatrail.ts), [task graders](../browser/src/background/checks/eval-tasks.ts) |

## Version 0.3.1 verification

The [latest measurements](test-results-0.3.1.json) cover 961 passing unit tests, six skipped tests, 16 Chrome scenarios and five additional checks covering onboarding, approval cards, history, shortcuts and restart recovery. The constrained local model completed all four lookup tasks again. The extension now uses LumaTrail in notifications, tab groups, exported chats and settings. Existing saved shortcuts and conversation note markers remain readable.

For the visual test, the production panel used a local LM Studio compatible test endpoint. The narrow Qwen3 adapter did not pass the generic onboarding tool probe. It was added through provider settings for the controlled field-selection tasks. It is not a general tool-calling model recommendation. The slider and approval tests used scripted tool calls in a real browser. Declining the mock send left the local submission counter at zero. No real account was involved.

## Earlier 0.3.0 evidence

Chrome for Testing 159.0.8154.112 ran on Linux with temporary profiles and synthetic data. See the [sanitized results](test-results.json), [scorecard](scorecard.csv) and [repeatable commands](../scripts/check-browser.sh). The selected suites are not an exhaustive test of the upstream project.

| Check | Observed outcome |
| --- | --- |
| TypeScript, ESLint and both builds | Passed. Production welcome and Reader pages loaded using the built manifests. |
| Vitest | 960 passed and 6 skipped across 78 files. Separate Node adapter checks passed 3 of 3. |
| Chrome scenarios | 16 passed. Product search, both slider types, stale target, reader, frames, overlays, approvals, changed rows and file uploads were exercised. |
| Other Chrome checks | 17 passed across two suites. These include chat, stop, steering, history, restart simulation, permission warnings, attachments, save, shortcuts, model settings, custom instructions, compaction, screenshot opt-in and a synthetic microphone. |
| Live model diagnostic | Qwen3 0.6B scored 0/4 with a five-action schema. With a constrained field choice and a separate read it scored 4/4 twice on the same four goals. No hosted model charges or real accounts were used. See the [protocol](../bench/README.md). |

The scripted control test found the desk lamp, kept the support field empty, set the native slider to 65 and changed a keyboard-driven custom rating from 3 to 4. Reusing the replaced field reference returned NODE_DETACHED and left the replacement empty. Reader reported Friday at 16:00 UTC, Atlas in row 2 and Cedar in row 4 with 11 hours total, no synthetic canaries and zero button effects. The common extraction code was tested under the development extension. Loading the separate popup did not exercise a physical toolbar click and its entire permission lifecycle.

The first reader run failed on an invalid DOM table collection. It now enumerates actual table elements. A chat queue check failed to observe its transient state during a concurrent test run and passed on an isolated rerun. The failing intermediate model runs remain in the measurements. No false successes or handoffs were recorded on the final lookup tasks. The edit history tracked the fixture controls, not all possible browser side effects. Network disclosures were not independently measured.

## Remaining privacy work

Use the standalone reader for a restricted permission set. Its isolated-world function reads the active top-level document on request, matches text locally, treats row one as the header and omits totals for mixed or nonnumeric cells. Version 0.3.2 reports omitted tables and shortened passages, so merged or nested tables no longer block unrelated prose. It does not support arbitrary page questions, CSV export or a universal sensitive-content detector. Clear invalidates the UI snapshot. Chrome controls the activeTab grant.

The full agent's chat history, custom instructions and summary of an ongoing conversation are distinct. Instructions can be included across chats. The build has no autonomous durable personal memory. Endpoint display and blocking missing model selections reduce mistakes. They cannot enforce destination and data grants across all providers. An independent policy broker, OS-protected secrets, suspended observation during sign-in, an availability-only calendar connector and bounded scheduling remain future work. Keep credentials out of chat. Do not deploy on personal accounts or allow unattended consequential actions.

The baseline score is **16/24** and the later-phase score is **1/12** under the kit's conservative acceptance rubric. These track evidence coverage, not a probability of task success. A second checkout of the staged files used fresh dependencies from the offline pnpm store on the same host. Both ZIP hashes matched. No cross-platform reproducibility claim is made.
