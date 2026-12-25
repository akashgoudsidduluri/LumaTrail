# Working through a longer task

Try asking “Compare the two open documentation pages, then save a Markdown summary. Show your plan and check each source.” Use public pages for testing. The model may also answer simple questions without starting a plan.

The side panel shows up to eight checkpoints. The model chooses the next action from the current page. It can revise how it will reach a checkpoint while keeping the goal and required check intact. A plan grants no permission to use a site, share information or download a file.

| Check | Result the agent must review before advancing |
| --- | --- |
| Inspect | A nonempty snapshot, reading or search match |
| Confirm | A successful action condition or a conditional wait that succeeded. Sleeping is insufficient. |
| Save | A completed host download |

The model can insert a prerequisite inspection before an open step, within the eight-step cap. Earlier evidence stays attached to its original step. Remaining turn hints help it decide when to stop. The citation checker compares numbers, units, currencies and longer direct quotes with the referenced passages. It can flag paraphrases or derived calculations. A passing check does not establish that a source supports the meaning of a claim.

An optional tab ID binds a browser check to that tab. A later model reply must request advancement. Once a plan starts, open steps prevent a success report. The agent can still report partial progress. Plan state travels with run checkpoints across context compression and recovery.

A matching result establishes that an operation returned evidence. The model still has to judge whether the evidence answers the question. For important work, check the sources and saved file yourself. Keep secrets out of goals and approach descriptions, which travel in model context and chat history.

Run `corepack pnpm autorun panel-plan --timeout 90` from `browser/` with Chrome for Testing. This uses a scripted provider and a local page to test a premature advance, a revised reading strategy, confirmation and the rendered checklist.

## Recovering from a missed control

If an edit or click fails before dispatch because its target moved, disappeared, became obscured or matched several controls, the agent can take a fresh interactive snapshot. It checks the tab and exact URL, respects the tool allowlist and skips recovery while a browser prompt or user correction is pending. It limits extra reads to two per run and sends at most about 3,000 characters of each outline, with the page-content boundary intact. The observation can reach the configured model and local tool history.

The original failure remains in the record. The model chooses whether to change approach, ask for help or stop. A refresh cannot complete a checkpoint, verify a previous action or replay input. Unknown delivery locks further changes for that run. A closed tab with an unverified action makes a success report partial. New user instructions interrupt the next queued batch step. Inputs already dispatched cannot be recalled.

Run `corepack pnpm autorun panel-recovery --timeout 90` from `browser/`. A scripted provider deliberately requests an ambiguous edit on a local two-field page. The test inspects the next model request for both names, then checks Chrome directly for an empty support field, the product query and the matching result. It tests the recovery mechanism. Measuring a specific model's judgment requires separate goal-only trials.

## What 0.5.0 verified

The [results](test-results-0.5.0.json) distinguish three kinds of evidence.

- The standard suite used real Chrome with local pages and scripted model replies. All 18 selected scenarios and 19 extension checks passed. Type checking, lint, three standalone benchmark tests and 982 extension unit tests passed. Six live-provider tests were skipped. Two builds in the same checkout produced identical Agent and Reader ZIPs.
- The [local benchmark](../bench/README.md) passed four out of four synthetic tasks with Qwen3 0.6B. A constrained adapter asked the model to choose a search field on two layouts, supplied the input and requested verification. This evaluates field selection only.
- A separate read-only Chrome check opened the public [Python pathlib reference](https://docs.python.org/3/library/pathlib.html). A script supplied the plan and answer, selected a current citation from a focused read and checked for the I/O distinction on the page. The panel rendered two completed checkpoints and the source excerpt. Initially Chrome rejected the network proxy certificate. The successful run used the environment's trusted CA in an isolated test home with certificate validation enabled. The public page and its wording can change.

To repeat the optional public check, run this in `browser/` with Chrome for Testing and trusted HTTPS access. The check uses a fresh browser profile and a local scripted provider. It contacts Python's documentation site and sends page observations to the local fixture server. The standard suite does not run this check.

```sh
corepack pnpm autorun public-plan --args '{"publicDocs":true}' --timeout 75
```

These results leave open how consistently a general model creates a useful plan, chooses the right replacement control, or judges a result without hints. Compare models separately using the same tasks, pages, budgets and independent outcome checks.
