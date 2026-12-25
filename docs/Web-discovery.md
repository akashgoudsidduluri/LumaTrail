# Discovery from a blank tab

In the Agent extension, choose **Settings → General → Web search** and select an engine. Start a new task in an empty tab. For example, ask “Find a primary source for how browser extensions handle permissions. Quote the relevant sentence.” The selected model needs tool calling. Leave the option off to hide this tool. Ordinary navigation remains available either way.

The model supplies public search terms. LumaTrail encodes them as one query for the engine selected when the run began, rechecks that setting and navigates through the existing browser session. A changed setting prevents the next search in the current run. No separate search API or backend is involved. The provider and the browser can retain queries. Read the [privacy notes](../browser/PRIVACY.md) first.

When a search returns a page on the chosen origin, the agent requests up to 12 live links ranked by their accessible names. Ranking compares words, phrases and partial matches after Unicode normalization. It preserves Chrome references and uses page order for ties. The model can also call find with a role and rank keywords on unfamiliar pages. Ranking does not click, validate a website’s identity or prove relevance. The next action requires a new model reply. A redirected or blocked search may lack results.

## Scripted delivery check

From browser/ with Chrome for Testing installed, the following opt-in check sends the supplied public query to Bing in a disposable profile.

```sh
corepack pnpm autorun public-discovery --args '{"publicQuery":"python pathlib"}' --timeout 90
```

The test verifies navigation from a blank tab and live ranked references in the next provider request. A scripted provider supplies the query and returns partial. No claim about Python is evaluated here.

## Following a result into a new tab

The first live trials exposed a redirect race. Chrome had recorded the click and opened a new tab. The next model turn saw the search engine redirect URL before the source loaded. The extension now records the receipt, then checks the new shared tab’s load status and address for up to 22 observations spaced 180 ms apart. It waits for two consecutive matching complete observations after an initial settling period. Stop, new instructions, a closed tab or loss of sharing ends the wait. No further click is made. A stable address does not establish that the page is useful or trustworthy.

Two reruns reached the destination instead of stopping on the redirect. One destination was a third-party editor and the other displayed an access check. Both tasks remained partial.
