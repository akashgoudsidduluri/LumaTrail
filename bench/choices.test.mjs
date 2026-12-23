import test from "node:test";
import assert from "node:assert/strict";
import { candidates, choose } from "./choices.mjs";
const page =
  'Find "map" in articles\n[a1] searchbox "Videos"\n[a5] searchbox "Articles"\n<<<end-page-content abc>>>';
const tool = (content) => ({ role: "tool", content });
test("only the model chooses the label, the argument comes from the user", async () => {
  assert.deepEqual(await choose([], page, async () => "Articles"), [
    "set",
    { target: { ref: "a5" }, value: "map" },
  ]);
  assert.equal(
    (await choose([], page, async () => "unknown"))[1].outcome,
    "partial",
  );
});
test("ambiguous labels produce no action", () => {
  assert.equal(candidates(page.replace("Videos", "Articles")), null);
});
test("separate changed field from original options and require a read after setting", async () => {
  const data = page + '\n~ [a5] searchbox "Articles" = "map"';
  assert.deepEqual(await choose([tool("expect: met")], data), [
    "read",
    { format: "text" },
  ]);
  assert.equal((await choose([tool("uncertain")], data))[1].outcome, "partial");
  assert.equal(
    (await choose([tool("met"), tool("no results")], data))[1].outcome,
    "partial",
  );
});
