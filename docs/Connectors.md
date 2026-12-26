# Read-only connectors in LumaTrail Agent

Open Settings → Connectors. Use a separate Chrome test profile. No app secrets,
provider tokens or account permissions are bundled. Reader has no connector code.

| Choice | Permitted read | What has been verified |
| --- | --- | --- |
| Public repository | One anonymous GET for a GitHub owner/repo. Shows the default branch and last push time. | Real GitHub API from the extension in Chrome for Testing. Scripted form submission. |
| Gmail | Up to five label names. The gmail.metadata scope also covers message headers. | Synthetic grant, cache removal and response tests. No live account read. |
| Drive | Names and dates for five recently modified files. drive.metadata.readonly covers metadata across Drive. | Synthetic reads and authorization errors. No live account read. |
| GitHub OAuth | Five recently updated public repos. The read:user scope grants profile access. | Synthetic device approval, slow-down and API checks. No live account read. |

The three account integrations are manual in Settings. They have no LLM tool,
silent retries of failed reads or automatic transfer to conversation history.
Each read needs an explicit checkbox and a passphrase. The extension restricts
the network request to a fixed service URL, rejects redirects and omits cookies.
Use separate test accounts with harmless labels and filenames. The OAuth scope
can be broader than the displayed rows. The user must trust the extension itself.

## Configure test access

- For GitHub, create an OAuth App under developer settings, enable device flow
  and enter the public client ID in Settings. Verify the app name and device
  code on github.com/login/device. Never send the device code in chat.
  Reenter the same public ID for a read. [Device flow documentation](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#device-flow).
- For Google, load the agent from a stable directory, note its Chrome extension
  ID and register a **Chrome Extension** OAuth client for that ID. Enable the
  Gmail and Drive APIs in your Google project, configure consent and add a test
  user. In browser/ run the command below with your public client ID. Reload
  dist/ from the same directory. Chrome Identity uses the Chrome profile account.
  [Chrome Identity reference](https://developer.chrome.com/docs/extensions/reference/api/identity).
  The default downloadable build omits identity and displays setup requirements.

```sh
LUMATRAIL_GOOGLE_CLIENT_ID='<registered-id>.apps.googleusercontent.com' corepack pnpm build
```

Only one exact scope is accepted per connector. If the provider returns a wider
grant, remove the earlier grant or use a dedicated test client. Tokens are sealed
with Web Crypto in chrome.storage.session. Each record authenticates service,
client ID, expiry and scope. The passphrase is never persisted by LumaTrail.
Local permission is bounded to 30 minutes and can end sooner. Token expiry or a
denied request requires a fresh decision. No refresh token is saved.
Local disconnect does not cancel a provider grant. Revoke it in the Google
account or GitHub Applications page. Do this when a test ends.

## Repeat the public check

From browser/ with Chrome for Testing installed, substitute any public repo.

```sh
corepack pnpm autorun public-connector --product-permissions --args '{"publicGitHub":true,"repo":"akashgoudsidduluri/LumaTrail"}'
```

This checks the shipped view with a developer test hook in a disposable profile.
It is independent of the final autonomous task benchmark. For signed-in proof,
record only provider, scope, consent outcome, row count and time. Verify refusal,
one allowed read, expiry, disconnect, and the absence of tokens and results from
chat, exports and model calls. Never publish OAuth codes or private screenshots.

## Optional public push watch

After verifying a public GitHub repository, choose **Watch pushes for 24 hours**.
One repository can be active at once. The agent checks its public push timestamp
hourly for up to 23 additional requests over 24 hours. The initial check is the
baseline. Site blocks and failed requests count toward the limit. Chrome can
delay alarms while sleeping. Missed checks are skipped. View the last known push,
change time and failure status in Connectors. Stop and delete removes the local
record and alarm. No model, private account or background page is involved.

### Alerts in 0.9.0

The panel's Alerts list stores up to 50 local events. Out-of-view task results
and watch updates use the same list and optional Chrome notifications. The
watch reports a changed push timestamp, the first failure in a series, and
recovery. If a recovered check also detects a change, only the change is sent.
Stopping or replacing a watch removes its alerts. Clearing alerts leaves the
watch running. Temporary approval prompts stay separate.

Chrome can delay or suppress desktop delivery. Use the panel to see recorded
results. No delivery guarantee is made if the browser is closed, a worker
is interrupted during a write, or profile storage is unavailable. A change
in the public GitHub push timestamp does not identify commits or branches.
