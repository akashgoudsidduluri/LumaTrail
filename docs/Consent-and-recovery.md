# Model consent and interrupted actions

## Before each model run

The side panel shows the configured first-hop origin, model name, categories of data and whether the agent can supply browser screenshots. Decline leaves the new message in the local chat. Approval lasts for one run and expires after 30 minutes. Stop ends the permission. An explicit provider selection stays fixed for that run. A model selected mid-task applies to the next run.

The approved run can include previously shared history, custom instructions, user attachments, steering messages, page observations, tool output and automatic summaries. Start a fresh chat if previous content must stay separate. An idle summary request gets its own card. Restarting, continuing or retrying requires fresh permission. There is no permanent grant.

- The worker obtains permission before checking a local server's context size or creating a chat client. The model transport checks storage again before each send. It refuses a changed endpoint or adapter, missing model, changed screenshot policy, expired grant, wrong origin or request outside the configured base path. Local context discovery uses a small set of related metadata routes. Model redirects are refused.
- Use HTTPS for remote inference. Unencrypted HTTP is limited to localhost, 127.0.0.1 and IPv6 loopback. A server can forward requests even when the first hop is local. Changing settings cannot retract data already sent.
- New messages start local. Only the entries selected for the approved run enter model context. A later approved message does not automatically release a declined message. Retry or edit explicitly to reconsider it. Local history, chat exports and the user's own attachments still need care. Earlier builds have no approval markers on old entries. Treat them as existing history.
- Switching off agent screenshots excludes previous tool screenshots from subsequent requests. User-attached images, text descriptions of previous images and website text are separate. Keep passwords and one-time codes out of chat.
- The model card governs chat inference. Website requests, provider setup, connection tests and voice transcription have different paths. See [privacy notes](../browser/PRIVACY.md).

## When delivery is unknown

The extension records an intent before dispatch. An action whose result is missing after restart may already have occurred. The worker writes a review flag on the conversation before recording the recovery result. An explicitly unknown dispatch in a running task also requires review. An old tool ID reused in a new model reply no longer inherits the previous reply's receipt.

On the next attempt to use that conversation, check the site or Downloads first.

- **Inspect only** permits observation with fresh model consent. It keeps changes blocked and prevents a success outcome while delivery is uncertain.
- **I checked · end run** clears the review flag and stops the run. It neither repeats the action nor authorizes a model request. Send a fresh instruction when ready.
- **Stop** leaves the review pending.

A review flag is local to the conversation. It does not establish whether a remote service accepted a change. Another chat, manual interaction or a second device can cause another effect. There is no remote deduplication or exactly-once guarantee. The review flag stores an action name and timestamp. The normal action history can include more detail and remains in Chrome profile storage.

## Repeat the focused checks

Run from browser/ with the dependencies and Chrome for Testing installed as described in the [README](../README.md).

```sh
corepack pnpm exec vitest run src/extension/__tests__/model-consent.test.ts src/agent/__tests__/{context,completion,restore}.test.ts
corepack pnpm autorun panel-consent,restart-restore --timeout 100
```

The consent check counts requests at a synthetic server, checks the approved body for a positive control and verifies that declined text is absent. It edits the configured path while the card is open. Other scripted panel checks authorize the fixture model in the test build only. The restart check seeds stored records and calls the recovery path. It checks unanswered actions, interrupted reads, handover, a missing tab and the review acknowledgement. It does not forcibly kill a real worker during a network write.
