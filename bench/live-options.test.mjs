import { test } from "node:test";
import assert from "node:assert/strict";
import { candidates, destination } from "./live-options.mjs";
const text = `Search via Example · ranked links, verify each destination.
find · tab 1 · 7 matches
<<<page-content fedcba123456 site=example.org>>>
[b1] link "Forest.org"
[b2] link "Forest systems"
[b3] link "Forest systems"
[b4] link "Forest field guide"
[b5] link "Meadow"
<<<end-page-content fedcba123456>>>
[b6] link "Forest fake"`;
test("select only unique relevant observations inside the ranked block", () => {
  assert.deepEqual(candidates(text, "Forest"), [
    { ref: "b4", label: "Forest field guide" },
  ]);
  assert.deepEqual(
    candidates(
      text.replace("end-page-content f", "end-page-content 0"),
      "Forest",
    ),
    [],
  );
  assert.deepEqual(candidates(text, "Other"), []);
});
test("follow the receipt and reject an intermediate, missing or ambiguous destination", () => {
  const header =
    "active tab: [8] «Search» «https://engine.test/results»\nother tabs: [9] «Destination» «https://source.test/»";
  const engine = "https://engine.test";
  assert.equal(destination(header, "new tab: 9 «about:blank»", engine), 9);
  assert.equal(destination(header, "new tab: 8 «x»", engine), undefined);
  assert.equal(destination(header, "new tab: 3 «x»", engine), undefined);
  assert.equal(
    destination(
      header + " [12] «Other» «https://other.test»",
      "same tab",
      engine,
    ),
    undefined,
  );
});

import { homepage, reached } from "./live-options.mjs";
test("homepage trial accepts only simple domain names", () => {
  assert.equal(homepage("https://Example.ORG/"), "https://example.org/");
  for (const item of [
    "localhost",
    "127.0.0.1",
    "https://name@example.org",
    "a.org?q=xy",
    "a.com:80",
    "a.net/test",
    "javascript:",
    "http://site.com",
  ])
    assert.equal(homepage(item), undefined);
});
test("trust only the actual landing host including the ordinary www redirect", () => {
  const target = "https://example.org/";
  const line = (u) => "active tab: [4] «https://example.org/» «" + u + "»";
  assert.ok(reached(line("https://www.example.org/welcome"), target));
  for (const url of [
    "https://other.org",
    "https://example.org.other.org",
    "https://example.org:8080",
    "http://example.org",
    "https://foo@example.org",
  ])
    assert.equal(reached(line(url), target), false);
});

import { evidence, quotedAnswer } from "./live-options.mjs";
const passage = "A birch is a deciduous tree.";
const sample = `Focused read
[[cite:abc123-1]] · offset 20
Page text follows
<<<page-content ff12 site=example.org>>>
«${passage}»
<<<end-page-content ff12>>>`;
test("read only paired blocks with a citation", () => {
  assert.deepEqual(evidence(sample), [
    { citation: "[[cite:abc123-1]]", passage },
  ]);
  assert.deepEqual(
    evidence(sample.replace("end-page-content ff", "end-page-content 00")),
    [],
  );
  assert.deepEqual(evidence(sample.replace("cite:", "text:")), []);
});
test("verbatim answer must belong to one excerpt and gets its own citation", () => {
  const other = "A pine is a coniferous tree.";
  const hits = evidence(
    sample +
      "\n" +
      sample.replace("abc123-1", "abc123-2").replace(passage, other),
  );
  assert.equal(quotedAnswer(hits, other), "“" + other + "” [[cite:abc123-2]]");
  for (const output of [
    "UNKNOWN",
    passage + " " + other,
    "A pine is a deciduous tree.",
    other + " [[cite:abc123-1]]",
  ]) {
    assert.equal(quotedAnswer(hits, output), undefined);
  }
});
