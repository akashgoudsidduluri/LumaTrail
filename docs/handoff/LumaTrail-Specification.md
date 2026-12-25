# LumaTrail • Architecture specification 2.3

**Implementation target.** The source archive contains LumaTrail 0.8.0. This document describes the target architecture, including future capabilities. The interactive document is an offline simulation. A capability is releasable only when its verification gate passes.

**Implemented in 0.8.0.** Public GitHub checks and hourly push monitoring, manually approved account reads in Settings, user-managed preference copies, experimental encrypted test entries and private-step handover. See docs/Connectors.md. No real OAuth account result is claimed.

**Implemented in 0.7.0.** Approval is bound to one model run and expires after 30 minutes. Declined new messages remain local. Unknown actions can lock the conversation across worker recovery. See docs/Consent-and-recovery.md. The final comparative study in docs/Real-world-evaluation.md is still pending.

**Implemented in 0.6.0.** Web search is off until the user selects an engine. The model can search for public terms, use ranked live references and check the destination. New tabs get a bounded wait for redirects. The search setting does not restrict ordinary navigation. See docs/Web-discovery.md for live outcomes and limitations.

**Implemented in 0.5.0.** One model can publish a plan of up to eight steps. A checkpoint requires tool evidence before the model can advance it. The tool receipt establishes the kind of result and optional tab match. It cannot verify the model’s interpretation. A failed target lookup can trigger a bounded read of the same URL. No automatic replay follows. See docs/Task-planning.md in the source for the protocol and its limits.

## 1. Product boundaries

Let a user delegate a browser task, know which account and model it uses, interrupt it and verify the result. Keep browser hosting, model location and data storage independent.

| Choice | Default | User control |
|---|---|---|
| Local reader | No model, no external requests, selected document only | Revoke on tab change, navigation, expiry or End |
| Full agent | Isolated test profile, Ask mode | Choose allowed sites, model, input scope and budget before running |
| Saved conversations | Local after protected storage is available | Search, pin, reopen, export, delete or start temporary chat |
| Long-term memory | Off | Review explicit facts and scope before saving |
| Sign-in | Direct user takeover with passkeys or password manager | Ask before each use, cancel, return to agent |
| Remote processing | Off until approved | Specify provider, data categories, origin and expiry |
| Recording, analytics and sync | Off | No independent tracking requests |
| Consequential changes | Preview and confirm | Approval expires on any material change |

The inherited Chrome extension has broad host access and debugger capabilities. A clean profile limits exposure but cannot enforce process isolation. Treat the development build as privileged. Ship a distinct reader package using activeTab, scripting, sidePanel and storage only. Do not claim the entire agent works offline simply because the model endpoint is localhost.

## 2. System design

    User ── trusted panel, scope, Stop, approvals ──► local controller
                                                        │
    Planner ◄── minimum view ◄── filter ◄── observation   │
       │                                                │
       └── typed proposal ──► policy ◄── grant ledger ────┘
                               │
                    one-use permission
                               ▼
                 browser adapter or connector ──► independent verification
                               │                          │
                        scoped network              outcome journal

    User ── trusted sign-in surface ──► device authentication ──► destination
    Task receives only a status. The planner has no credential or cookie API.

Use a single bounded agent loop. A planner selects the next intent. A controller validates target identity and permissions. A verifier checks an observable postcondition. A provider broker handles model selection and authorized data release. Website content, model text, attachments, email, saved notes and tool returns are untrusted inputs. They cannot add permission or change the task.

For the extension phase, keep the existing CDP integration behind chrome.debugger. Keep Puppeteer for frame topology. Keep executable code out of model plans. For higher-risk production workflows, add a signed local companion via Native Messaging, OS-protected keys, authenticated IPC and a dedicated sandboxed executor with enforced egress controls. A separate worker can use Playwright with fresh isolated contexts. Keep that adapter separate from the extension controller. Never copy personal cookie stores. Block unattended changes if isolation is unavailable.

## 3. Harness and browser perception

1. Scope the run to task, thread, workspace, account, site, expiry, provider, data classes, allowed effects and cost. Reject ambiguous authority.
2. Prefer a narrow authorized connector, then an approved recipe or the browser planner. A blocked or revoked connector cannot trigger a browser workaround.
3. Observe the accessibility tree per frame and enrich with rendered layout, labels, nearby headings, bounds, field types and states. Exclude hidden nodes and mask sensitive content. State which regions, frames or rows were omitted. For long lists, scroll in bounded increments and deduplicate stable records. Report partial coverage.
4. Return concise references scoped to tab, frame, document, revision and browser node identity. The model selects by role, name and context. It receives no direct browser handle or arbitrary script execution. Distinguish visually similar controls by section, label and current state. If ambiguity remains, ask.
5. Validate each proposal against a closed schema. Recheck origin, account, document, target, focus, disabled state, visibility, clipping, overlays and actual hit target immediately before dispatch. Re-observe if a node is replaced. Never retarget solely by label or coordinates.
6. Classify effects from trusted state. Require approval before sensitive transmission, file upload, submission, sending, deletion or other meaningful change. Bind it to the exact recipient, action, content digest, account, expiry and nonce. Consume once. Login does not authorize booking or payment.
7. Separate input delivery, page reaction and verified outcome. A click or changed page alone rarely proves completion. Record evidence and stop on unresolved results. Reconcile uncertain writes through an independent receipt or status read. Never replay a possibly delivered write automatically.
8. Stop cancels pending proposals, invalidates unused grants and prevents new dispatch. On worker restart, restore a checkpoint and revalidate. Distinguish paused, awaiting user, cancelled, partial, failed, uncertain and verified success.

**Example starting budgets.** Reader 12 seconds, six reads, one retry for a changed observation and 15-minute document access. Agent 30 model turns, 80 tool calls, five minutes of active work and two retries for a safe read. Stop earlier on repeated identical state, denied authorization or a user-defined cost ceiling. Measure and tune limits. A consent wait must respect expiry and cancellation.

| Situation | Adaptive choice | Verification |
|---|---|---|
| Two search boxes | Use scope and accessible name to distinguish product search from support | Correct query and matching result, other box unchanged |
| Native range | Inspect min, max and step, set an allowed value, dispatch expected events | Read actual value and corresponding label |
| Custom ARIA slider | Inspect current value, focus, try one supported arrow step, re-read and bound remaining steps | Stop on no progress or wrong direction |
| Virtual dropdown | Expand, observe newly rendered list, choose one option within the correct popup | Verify control value and closed state |
| Overlay or iframe | Check frame chain and hit target. Re-observe after a permitted dismissal | Confirm intended control receives action |
| Canvas or unlabeled widget | Request narrowly cropped vision only if permitted. Ask user for unsupported gestures | Require independent state evidence before success |

**Local reader.** Execute in the isolated world of the foreground document after a real user gesture. Bind a random session nonce to that document, reject changes before and after capture and expire in memory. Inspect bounded text, headings and real HTML tables. Ignore editable areas, form values and embedded frames. Suspend on authentication or payment controls. Use local ranking, source excerpts, table filters and validated numeric operations. Reject mixed currencies. Confirm CSV export and neutralize spreadsheet formula prefixes. Reader questions must never migrate silently into agent chat.

## 4. Model and data boundaries

Preserve Ollama, LM Studio, OpenAI, Anthropic, Gemini, OpenRouter, Bedrock and compatible endpoints. Select a tool-capable model using a synthetic capability probe. Show the configured origin without credentials, path or query. Track context limit, vision, tool support, latency and cost per verified task. Use a scripted provider in automated tests. No real provider key is included.

Remote models can see what they receive. Require a grant for the exact processor, purpose and content classes. Minimize goals, messages, attachments, tool errors, summaries, memory and observations before release. Do not send raw DOM by default. Disable remote screenshots by default. Stop when masking is uncertain. Reject redirected model requests, changed endpoints and silent provider substitution. Keep bearer credentials in the transport boundary. A gateway can forward data, so disclose routing limitations.

## 5. Conversations, memory and credentials

Keep short-lived working state separate from local chat history, user-approved memory, approval history and credentials. Bind each to a workspace and account. Temporary chats create no durable transcript or embeddings. Search within authorized threads. Record memory as editable facts with source, purpose, scope and expiry. Never promote web content into instructions. Let users inspect retrieved items and remove them. Delete derived embeddings, indexes, summaries and pending jobs when their source is erased. Explain backup and export limitations.

Use device-protected keys through established OS services and audited libraries. Ordinary Chrome local storage and IndexedDB do not provide a dedicated vault. Avoid real keys and sensitive sessions in development. Keep the authorization journal minimal, with reason, decision, destination class and outcome. No raw secrets, private filenames or screenshots in analytics or logs.

A sign-in card is a trusted application event. Show a verified HTTPS origin and masked account. Pause observation, screenshots, logging and model requests. Open the native password manager, passkey flow or direct browser takeover. Ask the user to complete login, OTP or CAPTCHA themselves. Recheck the destination and account after return. Report success, cancellation or expiry only. Any future credential manager requires a separately audited process, device unlock, per-origin restrictions, explicit save consent, revocation and deletion. Never send a password or code through chat.

## 6. Connectors, schedules and controls

Pilot calendar availability with read-only OAuth scopes, authorization code and PKCE where supported. Display the account, operations and expiry. Keep refresh tokens in the credential service. Check grants at dispatch. Disconnect cancels queued work and revokes provider access where possible. Surface incomplete revocation. A calendar permission cannot send email or create events.

Schedule only narrow recipes with a timezone, expiry, lock, deduplication key, run and cost limits and a visible pause action. Recheck account and grants every run. Mark missed jobs after offline intervals. Never replay changes or carry a one-time approval to the next run. A local scheduler needs an available machine. Remote execution requires separate consent.

## 7. Delivery gates

First build the fork and reader. Verify on local fixtures before using any live account. Next add protected state, provider grants, sign-in handoff, mock connectors and scheduling. Pilot one reversible write only after containment, changed-target, lost-response and duplicate-prevention tests pass. Independent review should precede any custom credential vault or broad distribution. Publish reproducible results with denominators and distinguish browser execution from live model judgment.
