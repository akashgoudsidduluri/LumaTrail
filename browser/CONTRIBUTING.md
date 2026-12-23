# Contributing to LumaTrail

Modified by LumaTrail for this repository. Use the [root guide](../README.md) to install dependencies, build the agent and reader and run browser checks. The implementation lives in this directory. Keep the pinned pnpm version and review dependency changes alongside lockfile changes.

When a change affects controls, add a focused fixture and verify the outcome from the page. For a model experiment, report which decisions were scripted and which were made by a model. Use only synthetic data, a temporary Chrome profile and local services. Do not include keys, raw traces or personal browsing data in patches or issues.

Describe the change, its privacy implications and any skipped checks in the pull request. Update the privacy notes and change notice when appropriate. Use the [security reporting guide](SECURITY.md) for sensitive issues.
