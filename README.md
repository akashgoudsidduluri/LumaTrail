# LumaTrail

LumaTrail 0.9.0 is a Chrome extension that uses your chosen model to work with web pages. A separate local reader can search text and tables without a model.

**Use a fresh Chrome profile and public or synthetic data.** The agent has debugger and all-site access. Chrome profile storage holds provider keys and history without separate vault encryption. Keep personal accounts, passwords, one-time codes and payment details out of this build. [Privacy notes](browser/PRIVACY.md)

| Download | What it does | Permissions |
| --- | --- | --- |
| [LumaTrail Reader](docs/downloads/LumaTrail-Reader.zip) | Search passages, filter table rows and total simple numbers locally. No model, history or account. | activeTab and scripting |
| [LumaTrail Agent](docs/downloads/LumaTrail-Chrome.zip) | Use a model to observe shared pages, choose tools and check results. Also includes Local reader. | Debugger, all sites and [other Chrome permissions](browser/src/ui/manifest-permissions.ts) |

## Try the builds

1. Download the ZIP for one build, extract it and open Chrome 125 or later in a separate profile. In `chrome://extensions`, enable Developer mode, click **Load unpacked** and choose the extracted folder containing `manifest.json`. Pin the extension. These are unsigned development builds.
2. For the reader, open an ordinary web page and click its toolbar icon. In the agent you can select **Local reader** while idle. Enter a phrase such as `overdue`, then click **Read current tab**. Reader only searches selected text blocks, visible labels and simple HTML tables. The standalone version gives Chrome fewer permissions.
3. For the agent, use **Settings → Providers**. Configure an endpoint and choose a tool-capable model. Examples include a local Ollama server or LM Studio. The fork also inherits OpenAI, Anthropic, Gemini, OpenRouter, Bedrock and OpenAI-compatible adapters. No model or API credits are bundled. A local endpoint can forward data elsewhere. Keep **Ask** enabled. Review the model and data categories before allowing each run. The grant expires after 30 minutes.
4. Try a controlled page first. From the repository root run the following in a Unix shell, then visit http://127.0.0.1:8765/fixture.html for Reader or http://127.0.0.1:8765/controls.html for the agent.

```sh
fixtures=$(mktemp -d)
cp browser/fixtures/pages/{fixture,controls}.html "$fixtures/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$fixtures"
```

Try “Find lamp in the product catalog. Leave support unchanged. Set maximum price to 65 and rating to 4. Tell me what changed.” This is a challenge for your selected model. The browser mechanics and model evidence are reported separately.

## Build from source

Use Node 24.22.1 or newer, Corepack, pnpm 10.34.7, and Python 3. The two builds use the same reader code. No API key is needed to build or run synthetic tests.

```sh
cd browser
corepack pnpm install --frozen-lockfile
corepack pnpm type-check
corepack pnpm lint
corepack pnpm test
corepack pnpm build
WXT_LUMATRAIL_READER=1 corepack pnpm build
cd ..
python3 scripts/package.py
node bench/choices.test.mjs
```

Full build output is in `browser/dist`, Reader in `browser/.output/reader`, ZIPs in `artifacts/`. Packaging checks manifests, notices, ZIP integrity and specific developer or analytics strings. These checks are limited in scope. The checked-in ZIPs are snapshots of this milestone. See [hashes](docs/downloads/SHA256SUMS).

To run browser tests, install Chrome for Testing with `cd browser && corepack pnpm install-chrome` in a separate shell, then run `bash scripts/check-browser.sh` from the root. Autorun creates a disposable profile and synthetic services. Keep its builds out of personal profiles. The test harness enables additional permissions. Raw local reports can contain screenshots and stay outside Git.

## Follow a task across pages

Ask “Show a plan, compare these two public reference pages and save a Markdown summary.” When your model starts a plan, the panel shows the current goal, completed steps and changes in approach. Each step needs a matching tool result and a later review. The model decides whether the result answers the question.

When a control moves or a description matches several fields, the agent can refresh nearby controls up to twice per run. It preserves the original error and leaves the next choice to the model. A closed tab with an outstanding check leads to a partial result. [Task planning, recovery and limits](docs/Task-planning.md)

## Research with citations

In the full agent, open a public reference page and ask “Use a focused read to explain the key distinction on this page. Cite the supporting passage and save a short Markdown report.” The extension checks the references it issues and appends the selected excerpts. Review the claims against those excerpts before relying on them. [Architecture and limits](docs/Focused-research.md)

## Latest checks

[Version 0.9.0](docs/test-results-0.9.0.json) adds a shared local inbox for out-of-view task results and [public GitHub watch alerts](docs/Connectors.md). Desktop notifications are optional. Settings now checks whether the worker confirmed deletion. This development build remains limited to public or synthetic data.

[Version 0.8.0](docs/test-results-0.8.0.json) adds [manual connector reads and an optional hourly public GitHub watch](docs/Connectors.md), local preference profiles, experimental encrypted test entries, and refusal of screenshots on detected sign-in views. A scripted Chrome check read a real public repository and verified creation and removal of its alarm. Only test data was used for the signed-in APIs. The default ZIP requires a registered client and a rebuild for Google.

The regression run passed 1,039 unit tests, nine benchmark helper tests, 18 Chrome scenarios and 20 extension checks. Six live-provider tests were skipped. Both release ZIPs matched on a second build. These checks do not measure autonomous live task completion.

[Version 0.7.0](docs/test-results-0.7.0.json) introduces [model consent and interrupted-action review](docs/Consent-and-recovery.md). 1,009 unit tests passed with six live-provider checks skipped. Nine benchmark unit tests, 18 scripted Chrome scenarios and 20 extension checks passed. A second build produced matching ZIPs. The [final real-world evaluation](docs/Real-world-evaluation.md) is deferred.

[Version 0.6.0](docs/test-results-0.6.0.json) adds opt-in web search, link ranking and a bounded wait for new tabs. 989 unit tests passed with six live-provider checks skipped. Nine benchmark tests, 18 Chrome scenarios and 19 extension checks passed. Both packaged builds matched a second build byte for byte.

[Live research trials](docs/Web-discovery.md) used a separate local model adapter to supply the sequence of tools. Two of six final homepage questions produced relevant, verified quotes. The last three Bing attempts yielded no verified answer. See [all 28 attempts](docs/discovery-trials-0.6.0.json), including earlier development failures.

[Version 0.5.0](docs/test-results-0.5.0.json) passed 982 unit tests with six live-provider checks skipped, 18 selected Chrome scenarios and 19 extension checks. Both production ZIPs matched on a repeat build. The public Python documentation check verified a live citation with a scripted plan. Separately, a constrained local model chose the correct search field in four synthetic trials. [How to repeat the checks](docs/Task-planning.md)

Version 0.4.0 passed 972 unit tests with six skips and all 18 selected Chrome scenarios. An assisted public documentation test produced a cited Markdown file. [Test details](docs/Focused-research.md#verification)

[Public website checks](docs/Live-check.md) cover GitHub, Python documentation, a product page, a rail route and a movie listing. Version 0.3.2 adds card labels and flags partial reads.

[Version 0.3.1 results](docs/test-results-0.3.1.json) include 16 Chrome scenarios and four constrained local-model lookup tasks. The [development handoff](docs/handoff/START-HERE.md) describes the source included in the Muse kit. Build numbers refer to the extension. The numbered architecture specification describes longer-term goals.

## What changed

- [Adaptive control design and test evidence](docs/Adaptive-controls.md) covers how the model selects controls, what Chrome verifies, the tests that failed during development and which results repeated.
- [Milestone scorecard](docs/scorecard.csv) tracks what is proven and what is missing. The [Muse kit](docs/LumaTrail-Muse-Kit.zip) and [prompt](docs/LumaTrail-Muse-Prompt.txt) describe the larger target.
- [Model experiment](bench/README.md) documents a narrow local field-selection benchmark. It is separate from the general-purpose agent.

The fork inherits the side panel, agent loop, browser-control layer, history, custom instructions, attachments, shortcuts, provider adapters, approvals and restart handling. LumaTrail adds the isolated reader package, model destination display, new screenshot and telemetry defaults, slider hints, recovery guidance and an uncertain-delivery lock. Version 0.8.0 also checks cited numbers and direct quotes, lets a model insert a prerequisite inspection, and releases a tab during a secret-field handover. These checks cannot establish that a conclusion follows from its citations. Saved preferences require manual activation. Autonomous cross-chat memory, agent access to passwords, private-account background reads and general-purpose job scheduling remain outside this build.

## License

Apache 2.0. See [license](browser/LICENSE) and [attribution and modifications](browser/public/NOTICE.txt).
