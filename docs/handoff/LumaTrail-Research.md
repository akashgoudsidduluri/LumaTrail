# LumaTrail · Source and design notes

The included LumaTrail-Source.zip is the baseline. Keep the Apache-2.0 license and the source attribution in browser/public/NOTICE.txt. The projects listed below are design references. Verify licensing at a specific revision before importing code.

## Inspect the baseline

- browser/src/agent/loop.ts and tools.ts contain the action loop, observations, typed tools and stopping conditions.
- browser/src/browser-control/core/perception combines per-frame accessibility capture, layout, interactive roles, masking, enrichment and diffs. Surface any page regions that were skipped.
- browser/src/browser-control/core/interaction handles actionability, permissions and evidence. A matching label can belong to a new node after a page update.
- browser/src/llm/providers.ts and browser/src/extension/run-manager.ts connect models to tasks. Verify which destination receives each turn, including changes to existing providers.
- browser/PRIVACY.md describes what can leave the browser. Check key storage, attachments and screenshot exposure before deploying.

## Other references

| Official source | Design question for LumaTrail |
|---|---|
| [browser-use](https://github.com/browser-use/browser-use) | How should the loop bound steps, preserve context and report partial completion? |
| [Skyvern](https://github.com/Skyvern-AI/skyvern) | How can a workflow pause, resume and use visual context without retaining sensitive screenshots? |
| [Stagehand](https://github.com/browserbase/stagehand) | Which operations should be observation, extraction or action? Check cached targets against current page state. |
| [agent-browser](https://github.com/vercel-labs/agent-browser) | Can compact references reduce model context while preserving document identity? |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) | How can structured page snapshots support targeted actions? Expose only a restricted tool set. |
| [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) | Which debugging capabilities should stay development-only? |
| [Steel browser](https://github.com/steel-dev/steel-browser) and [Browserbase](https://docs.browserbase.com/) | What does outsourcing the browser reveal to a session host? Keep this optional. |
| [OpenAI ChatGPT agent](https://openai.com/index/introducing-chatgpt-agent/) | Compare takeover and confirmation UX. Do not infer private backend details. |
| [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) and [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting) | Grant access to the chosen document after a gesture and impose a stricter expiry. |
| [Chrome debugger](https://developer.chrome.com/docs/extensions/reference/api/debugger) and [storage](https://developer.chrome.com/docs/extensions/reference/api/storage) | Explain privileges and distinguish local persistence from an encrypted vault. |

Other product references include [Comet](https://www.perplexity.ai/comet), [Dia](https://www.diabrowser.com/), [Fellou](https://fellou.ai/) and [Manus](https://manus.im/). Use public behavior for design inspiration only. Muse-inspired UX requirements include sign-in cards, per-account approvals, connector permissions, scheduled tasks, editable memory and separate chat threads. The UI by itself cannot establish encryption or process isolation. No private screenshots are included.

Compare builds with identical fixtures and scripted models before judging live reasoning. Model branding, repository popularity and promotional videos do not establish reliability.
