# LumaTrail 0.8.0 · Development handoff

Upload LumaTrail-Muse-Kit.zip and use LumaTrail-Muse-Prompt.txt. The kit includes the current source, two local test pages, the target architecture, a blank scorecard and the acceptance tests. All sample content is fictional. The design document illustrates intended decisions. Check the source and test records to see what works today.

## Start with the running build

Extract LumaTrail-Source.zip into a new directory. Inside it, README.md explains setup and lists the production ZIPs. The browser directory contains both extension builds, including the shared reader code. Keep browser/LICENSE and browser/public/NOTICE.txt with the source. Make changes in a fresh checkout and retain the original dependencies and notices.

Use Node 24.22.1 or newer, Corepack, pnpm 10.34.7, Python 3 and a clean Chrome 125+ profile. A model key is unnecessary for the synthetic tests. From the extracted kit directory run the following in a Unix shell.

```sh
sha256sum -c SHA256SUMS
unzip LumaTrail-Source.zip -d project
cd project/browser
corepack pnpm install --frozen-lockfile
corepack pnpm type-check
corepack pnpm lint
corepack pnpm test
corepack pnpm build
WXT_LUMATRAIL_READER=1 corepack pnpm build
corepack pnpm install-chrome
cd ..
python3 scripts/package.py
bash scripts/check-browser.sh
```

Run the temporary fixture service only from a directory containing the test pages. See ACCEPTANCE.md for manual tasks. Never load an autorun test extension into a personal browser profile. Keep raw screenshots and tool traces private.

## Changes in 0.8.0

Read project/docs/Connectors.md. Preserve per-read approval, service-bound encrypted session tokens, public-only scheduled checks, and the standalone Reader permissions. Keep real secrets out of the experimental locked-login view. See project/docs/test-results-0.8.0.json for verified outcomes and development retries. Google account access needs an extension client ID at build time. Real account tests remain pending.

## Changes in 0.7.0

Review project/docs/Consent-and-recovery.md before running the agent. Preserve the model permission card, filtering of declined messages and user review of uncertain changes. The final evaluation in project/docs/Real-world-evaluation.md is deferred. Keep its questions separate from development fixtures.

## Changes in 0.6.0

Start with project/docs/Web-discovery.md. The Agent can use a search engine you select, rank link names and wait for a newly opened tab to settle. Test with public terms in a new profile. The optional local research adapter is a separate evaluation tool. Review the partial results before using the example goals as a baseline.

## Changes in 0.5.0

Run `corepack pnpm autorun panel-plan,panel-recovery --timeout 90` from the extracted source's browser directory for a short scripted check. Both checks also run in the standard Chrome suite. See project/docs/Task-planning.md for the exact evidence rules. The public documentation check is separate and opt-in.

## What to preserve and improve

| Area | Code under browser/src | Next check |
| --- | --- | --- |
| Browser tasks | agent, browser-control, extension | Let the model choose from live evidence. Reject changed targets, verify visible effects and avoid replaying uncertain writes. |
| Model connections | llm, options, extension | Bind each data grant to the exact destination and scope. Block silent provider changes. |
| Local reader | reader | Check the active document, evidence citations, expiry, hidden values and sensitive-field refusal. |
| History and memory | store, side-panel | Keep instructions separate from conversation summaries. Add protected storage before using real secrets. |
| Later work | See the specification | Trusted sign-in handoff, service grants, read-only calendar availability and bounded scheduling require separate verification. |

Use the same fixtures, test prompts and Chrome version for each comparison. Report the observable end state, unintended changes and unsupported cases. Keep live-model measurements separate from scripted tool execution. The current evidence in project/docs provides a starting point for the new scorecard.
