# Working through a longer task

Try asking “Compare the two open documentation pages, then save a Markdown summary. Show your plan and check each source.” Use public pages for testing. The model may also answer simple questions without starting a plan.

The side panel shows up to eight checkpoints. The model chooses the next action from the current page. It can revise how it will reach a checkpoint while keeping the goal and required check intact. A plan grants no permission to use a site, share information or download a file.

| Check | Result the agent must review before advancing |
| --- | --- |
| Inspect | A nonempty snapshot, reading or search match |
| Confirm | A successful action condition or a conditional wait that succeeded. Sleeping is insufficient. |
| Save | A completed host download |

An optional tab ID binds a browser check to that tab. A later model reply must request advancement. Once a plan starts, open steps prevent a success report. The agent can still report partial progress. Plan state travels with run checkpoints across context compression and recovery.

A matching result establishes that an operation returned evidence. The model still has to judge whether the evidence answers the question. For important work, check the sources and saved file yourself. Keep secrets out of goals and approach descriptions, which travel in model context and chat history.

Run `corepack pnpm autorun panel-plan --timeout 90` from `browser/` with Chrome for Testing. This uses a scripted provider and a local page to test a premature advance, a revised reading strategy, confirmation and the rendered checklist.
