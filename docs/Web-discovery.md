# Finding a source from a blank tab

In the agent, open **Settings → General → Web search**. Select Bing, DuckDuckGo or Google only if you are comfortable sending public terms to that engine. Start a new run in a disposable profile and ask a public question. For example, try “What does the Debian project distribute? Use its own website and quote the evidence.” Check the actual destination and the excerpt under the answer.

## How it works

Search starts off. The agent checks the engine again before sending the query. Changing the engine during a run disables that run's search tool. This setting governs the dedicated tool. Other browser navigation remains possible. Search terms may appear in browser history, model requests and local conversations. The query filter catches some obvious credentials, email addresses and long numbers. It cannot recognize all sensitive data.

The tool uses ordinary browser navigation. On the expected search origin it asks for up to twelve links ranked by words in their accessible names. It returns live references and an observation. The model chooses where to go. A label, rank or redirect is insufficient evidence that a destination is official. New-tab observations wait briefly for navigation to settle. Slow or blocked pages can still yield an unusable observation.

Test questions and answers are outside the product. The agent has a general tool loop. An optional local experiment in [bench](../bench/README.md#optional-public-research-trial) supplies a narrow research sequence to a small model. That adapter is excluded from both extension downloads. The example question above is a suggested task for the user's model.

## What happened in Chrome

[Trial record](discovery-trials-0.6.0.json) includes development attempts and repeats on public sites. The local Qwen3 0.6B Q8_0 model received the question with no destination URL. Tests started from a blank tab with text observations, no login and no automatic approvals. We reviewed the recorded answer, source and excerpt. A run counted only when a relevant quote from the requested source answered the question. All measurements used a test build during 0.6.0 development. The table separates changing protocols.

| Trials | Approach | Verified answers | Observation |
| --- | --- | --- | --- |
| a–l | Development of Bing link selection | 0/12 | Parsing failed on some observations. Two clicks initially left the model on the redirect. After a browser fix the destinations included a third-party editor and an access check. |
| m–o | Bing with one optional query revision | 0/3 | Python, Firefox and Git produced no usable unique link. Query quality and results varied. |
| p–r | Model-suggested homepage | 0/3 | The first host check rejected ordinary www redirects. GitLab was also the wrong source for Git. |
| s–v | Allow www and choose an excerpt by number | 0/4 | The model abstained even with useful text. Includes a Python diagnostic repeat. |
| w–y | Extract a verbatim quote on the same three subjects | 1/3 | Python succeeded. The LibreOffice read supplied no usable passage. The Wikipedia quote could not be verified. |
| za–zc | Unchanged quote adapter on three new subjects | 1/3 | Debian succeeded. Inkscape lacked a verifiable quote. The model supplied no accepted homepage for PostgreSQL. |

Two of six final homepage questions yielded verified answers. The adapter provided the action sequence, filtered proposed domains, checked for an exact quote and inserted the citation. The model chose the domain, keywords and wording. A match can still quote irrelevant text or the wrong site. These are small, selected development trials. They do not establish a general success rate for the shipped agent, another provider or authenticated work. Only Bing was exercised live as a search engine here.

For the next comparison, freeze the questions and scoring rules before running a general tool-calling model with the normal product prompt. Count wrong sites, blocked pages, unverified answers and user intervention separately. Keep the failed trials alongside successes.

## Scripted delivery check

From browser/ with Chrome for Testing installed, the following opt-in check sends the supplied public query to Bing in a disposable profile.

```sh
corepack pnpm autorun public-discovery --args '{"publicQuery":"python pathlib"}' --timeout 90
```

The test verifies navigation from a blank tab and live ranked references in the next provider request. A scripted provider supplies the query and returns partial. No claim about Python is evaluated here.

## Following a result into a new tab

The first live trials exposed a redirect race. Chrome had recorded the click and opened a new tab. The next model turn saw the search engine redirect URL before the source loaded. The extension now records the receipt, then checks the new shared tab’s load status and address for up to 22 observations spaced 180 ms apart. It waits for two consecutive matching complete observations after an initial settling period. Stop, new instructions, a closed tab or loss of sharing ends the wait. No further click is made. A stable address does not establish that the page is useful or trustworthy.

Two reruns reached the destination instead of stopping on the redirect. One destination was a third-party editor and the other displayed an access check. Both tasks remained partial.
