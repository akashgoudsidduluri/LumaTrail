# LumaTrail privacy notes

LumaTrail 0.9.0 · See NOTICE.txt in the extension package for source attribution.

## Reader

Reader searches passages, short labels and table cells on your device after you select Read current tab.
It flags skipped tables, label limits and shortened passages. Merged, nested or oversized tables
are excluded as units. Very large pages can still exceed the document budget.
It uses the active HTTP(S) document, checks its identity again and displays a local snapshot.
It has no model, analytics, export, chat history or server. Clear erases the displayed
results and query. The view also clears on tab switches, observed navigation and expiry.
Page changes can make a snapshot stale. A single-page app can change without navigation.
Chrome may retain its temporary activeTab grant after Clear until navigation or tab close.

The separate Reader extension requests activeTab and scripting. Its extension pages block
outbound connections with a content security policy. The same reader inside the agent
shares the agent's much broader permissions. Other running agent tasks and the website's
own network activity are independent of Reader.

The reader excludes forms, common edit controls, frames and many hidden elements.
It refuses pages with recognized authentication and card fields. Detection cannot
identify every custom login, hidden string, medical detail or other sensitive passage.
Do not use this development build on private accounts.

## Agent

Web search starts off. Selecting an engine lets the model send public queries to it
in the current tab. The query can reach the configured model, browser history, chat
history and the search provider. Signed-in cookies may apply. Input checks only catch
some sensitive patterns. Use public information in a fresh profile. Turning this tool
off leaves ordinary website navigation available. It cannot recall a sent request.

Task plans include goals, approaches and progress in conversation history and model
context. When a target cannot be resolved before input is dispatched, the agent can
automatically read nearby controls again up to twice per run. A refresh checks the tab
and URL and may send the text of controls to your configured provider. This feature
does not request screenshots or repeat an edit.

Focused reads rank masked text in memory. The selected excerpts enter tool history and can
reach the configured provider. A citation adds a quoted excerpt and the containing page
origin to the answer or text report. Other tools, browser headers and the excerpts themselves
can include private details and URLs. Use only public pages in a separate profile.

Use a clean, separate Chrome profile with public or synthetic data. This extension requests
debugger and broad host permissions. It can observe and change sites. Ask is the default.
Some actions may proceed without prompting. Stop the agent before signing in. Do not
put passwords, one-time codes, private keys or payment details in chat or files.

The configured model service may receive prompts, page text, URLs, tool outputs, prior
chat, saved instructions and attachments. The side panel shows the chat provider origin
or service, not every downstream processor. A proxy or local server may forward requests.
Check its privacy terms. Local execution of the extension does not guarantee local inference.
Voice transcription can use a separate provider. Model discovery and connection testing
also contact services. Model-requested screenshots are off by default for new runs.
When turned off, prior agent screenshot images are also excluded from new model context.
Explicitly attached images are separate. Text that describes a prior image may remain in history.

Each agent run and standalone model summary asks first. The card lists the first recipient,
model and data categories. Approval covers this run only, for up to 30 minutes, including
steering, retries and automatic summaries. Stop to withdraw the current permission.
Every new model request checks that the provider, endpoint, model availability and
screenshot setting are unchanged. The model picker selects the next run. A permission
change cannot recall data already sent. A declined new message stays in local chat and
exports. It is withheld from later model requests unless you explicitly retry or edit
it and approve that run. The card does not govern voice, Settings probes or web requests
made by the sites you visit. Use HTTPS endpoints or a loopback server for agent runs.

Keys and history are kept in Chrome profile storage without a separate encrypted vault.
Run records can include tool arguments and page data. Removing local records cannot erase
anything already sent to a provider. For an isolated trial, remove the test profile after use.
The release configuration disables upstream analytics and the uninstall survey.
This build has no independent data-loss prevention service or audited credential store.

## Local controls and connectors in the Agent build

Settings → Memory stores preference profiles as plain local copies. Applying one
replaces active custom instructions across chats. Clear active separately.
Locked logins are an experimental manual test store. Web Crypto encrypts origin,
username and password with a separate passphrase per record. Entry IDs and counts
remain visible. No autofill, recovery or model tool has access. Use a browser
password manager for real credentials. A detected sensitive sign-in screen blocks
agent screenshots. Detection can miss fields and pages can change during capture.
A secret-field handover releases that tab from its run. Check the address bar
yourself. The agent can see page content again when you give the tab back.

Settings → Connectors contacts providers only on your request. A public repository
check sends the repository name to api.github.com. A GitHub device login uses
github.com. Configured Google builds use Chrome Identity and the Gmail and Drive
APIs. Each connector has separate consent and a new encrypted browser-session
entry. Local access lasts up to 30 minutes. Encrypted data can remain in the session
after expiry until Settings is opened again. Results stay in the current view.
Local disconnect and Delete everything do not revoke provider permissions. Revoke
those separately with the provider. No model receives these results automatically.
The standalone Reader includes none of these controls.

A separate opt-in watch repeats a public GitHub repository check hourly for up
to 24 hours. Its name, push timestamp and check status are stored locally until
you stop and delete it. No signed-in connector runs on a schedule.

The Agent keeps up to 50 alert records in local profile storage. Each contains
a status, time, read flag and local identifiers. Optional Chrome notifications
for these events omit site names, prompts, results and repository names.
Clear alerts in the panel, delete the related conversation or watch, or use
Delete everything. The operating system may keep its own notification history.
