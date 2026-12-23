# Local model experiment

This optional diagnostic uses synthetic data on Linux x64. Never point it at real browsing sessions. It logs decisions and serves an unauthenticated loopback endpoint until stopped. Its dependencies and model weights are separate from the extension. It accepts only the test model ID `lumatrail-bench`. No weights are packaged.

## Protocol

A Chrome fixture exposes two search fields, two sliders and a button. The two goal descriptions specify the intended destination and quote the value. The page reverses the fields for the second pair. The four tasks are two variations each of two examples on one page. This is a small development set with no held-out cases.

The agent runs in Ask mode through its LM Studio compatible transport with the local adapter. The adapter reads the user and tool messages, replaces the general system prompt with its own and constrains decoding. This measures two ways of structuring a local model task. It does not measure the stock product's tool calling, production prompt, vision or broad web navigation.

| Condition | Model decides | Adapter supplies | Graded success |
| --- | --- | --- | --- |
| Five-action grammar | Action, reference and argument | JSON schema and tool encoding | 0/4 |
| Field choice, initial | Field label | Quoted query and result check | 0/4 |
| Field choice, fixed | Field label or abstain | Query, one set, a fresh read and a result check | 4/4, then 4/4 on a repeat |

Initial field selection worked, but changes to the same field appeared a second time in the tool result. Parsing the accumulated trace as a fresh candidate list caused the adapter to stop. Adding a read alone still gave 0/4. The corrected version extracts labels from the initial observation only. It stops for duplicate labels or missing arguments. Its lightweight text check can be fooled by a page that echoes the query. The independent Chrome grader requires the expected output text, reported success and an edit trail containing only the intended field. The edit trail was extended after the first runs to include slider and replacement actions. The grader is specific to the synthetic page and does not establish that a real service accepted a change.

## Reproduce

Use the official [Qwen3 0.6B Q8_0 GGUF](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/blob/main/Qwen3-0.6B-Q8_0.gguf). The file tested had SHA-256 `9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031`. Run the extension installation and Chrome setup from the root README first.

```sh
cd bench
corepack pnpm install --frozen-lockfile --ignore-scripts
node choices.test.mjs
node local.mjs /path/to/Qwen3-0.6B-Q8_0.gguf --choices
```

In another shell from the project root run the following.

```sh
cd browser
corepack pnpm autorun eval --args '{"kind":"lmstudio","model":"lumatrail-bench","baseUrl":"http://127.0.0.1:18235/v1","tools":"short","offline":true,"turnCap":3,"tasks":["lt-products-a","lt-products-b","lt-support-a","lt-support-b"]}' --timeout 230
```

Stop the adapter with Ctrl+C. For the five-action condition omit `--choices` and change the port to 18234 in the evaluation command. CPU inference used two threads, greedy decoding and node-llama-cpp 3.22.5. Timing depends on the machine. Inspect `reports[0].result.success` in the generated evaluation JSON. The console line PASS eval only confirms that the runner finished. Historical intermediate versions are described here for transparency. Only the baseline and corrected field conditions are present in this source.
